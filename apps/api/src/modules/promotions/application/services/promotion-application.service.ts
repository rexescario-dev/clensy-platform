import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, IsNull } from 'typeorm';
import { AUDIT_LOGGER } from '../../../../platform/audit/application/audit-logger.port';
import type { AuditLogger } from '../../../../platform/audit/application/audit-logger.port';
import { tenantAuditTags } from '../../../../platform/audit/application/audit-tags';
import { runAuditInTransaction } from '../../../../platform/audit/infrastructure/audit-logger.service';
import { badRequestWithReason } from '../../../../platform/errors/bad-request-with-reason';
import { InvoicesService } from '../../../billing/application/services/invoices.service';
import { orderBillability } from '../../../billing/domain/invoice-billability';
import { LaundryOrderForPromotion } from '../../../laundry/application/services/laundry-order-for-promotion';
import { LaundryOrdersService } from '../../../laundry/application/services/laundry-orders.service';
import { AppliedPromotion } from '../../domain/applied-promotion';
import { Promotion } from '../../domain/promotion';
import {
  checkPromotionEligibility,
  EligibilityContext,
  EligibilityOrder,
  EligibilityOutcome,
} from '../../domain/promotion-eligibility';
import {
  normalizePromotionCode,
  PROMOTION_APPLY_CODE_MAX_LENGTH,
} from '../../domain/promotion-fields';
import {
  PROMOTION_REFUSAL_MESSAGES,
  PromotionRefusalReason,
} from '../../domain/promotion-refusal-reasons';
import { AppliedPromotionEntity } from '../../infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../../infrastructure/persistence/promotion.entity';
import { ApplyPromotionCommand } from '../commands/apply-promotion.command';
import { RemovePromotionCommand } from '../commands/remove-promotion.command';

const ENTITY_TYPE = 'applied_promotion';
const PESSIMISTIC_WRITE = { mode: 'pessimistic_write' } as const;

// Invariant P1: the counter moves only by SQL arithmetic, in the transaction
// that inserts or removes the applied row, under the promotion row lock.
// Never a read-modify-write in TypeScript.
const INCREMENT_REDEMPTION_COUNT =
  'UPDATE "promotion_entity" SET "redemptionCount" = "redemptionCount" + 1 WHERE "id" = $1 AND "tenantId" = $2';
const DECREMENT_REDEMPTION_COUNT =
  'UPDATE "promotion_entity" SET "redemptionCount" = "redemptionCount" - 1 WHERE "id" = $1 AND "tenantId" = $2';

type ApplyLookup = { code: string } | { promotionId: string };

// Applying, removing and selecting promotions for a laundry order (Laundry
// Promotions spec §4.5–§4.7, §4.9, §4.11; plan P5–P7).
//
// Lock order, on every path: the order row (laundry's
// `lockOrderForPromotion`, the lock generation and logistics take), then the
// promotion row. Remove locks the in-effect applied row between the two;
// every access to an order's applied rows happens under that order's lock.
// Apply time is read once, after both locks. A refusal throws before any
// write, so the transaction writes nothing: no row, no counter change, no
// audit event. Eligibility is the pure rule array (P5); this service only
// gathers its context.
@Injectable()
export class PromotionApplicationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly laundryOrders: LaundryOrdersService,
    private readonly invoices: InvoicesService,
    @Inject(AUDIT_LOGGER) private readonly auditLogger: AuditLogger,
  ) {}

  // `applyPromotionToLaundryOrder` (§4.5, §4.6; P6). By code, the
  // promotion is found and locked in one statement on the normalized code,
  // so a concurrently edited code is judged as committed.
  async applyPromotionToLaundryOrder(
    c: ApplyPromotionCommand,
  ): Promise<AppliedPromotion> {
    const lookup = applyLookup(c);
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        // Rule 1: a missing or foreign order is laundry's NotFoundException.
        const order = await this.laundryOrders.lockOrderForPromotion(
          manager,
          c.laundryOrderId,
          c.tenantId,
        );
        const promotion = await manager.findOne(PromotionEntity, {
          lock: PESSIMISTIC_WRITE,
          where:
            'code' in lookup
              ? { tenantId: c.tenantId, code: lookup.code }
              : { id: lookup.promotionId, tenantId: c.tenantId },
        });
        const applyTime = new Date();

        const hasActiveInvoice = await this.invoices.hasActiveInvoice(
          manager,
          order.id,
          c.tenantId,
        );
        const hasInEffectPromotion = await manager.exists(
          AppliedPromotionEntity,
          {
            where: {
              laundryOrderId: order.id,
              tenantId: c.tenantId,
              removedAt: IsNull(),
            },
          },
        );
        const customerUseCount = promotion
          ? await manager.count(AppliedPromotionEntity, {
              where: {
                customerId: order.customerId,
                promotionId: promotion.id,
                tenantId: c.tenantId,
                removedAt: IsNull(),
              },
            })
          : 0;

        const result = checkPromotionEligibility({
          applyTime,
          customerUseCount,
          mode: 'code' in lookup ? 'CODE' : 'SELECTION',
          order: eligibilityOrder(
            order,
            hasActiveInvoice,
            hasInEffectPromotion,
          ),
          promotion,
        });
        if (!result.ok) {
          throw refusal(result.outcome, lookup);
        }
        // Rules 1–2 passed, so both exist; rule 4 passed, so it is priced.
        const found = promotion as PromotionEntity;

        const saved = await manager.save(
          manager.create(AppliedPromotionEntity, {
            customerId: order.customerId,
            laundryOrderId: order.id,
            promotionId: found.id,
            tenantId: c.tenantId,
            appliedAt: applyTime,
            appliedBy: c.actorId,
            code: found.code,
            discountBaseMinorUnits: order.totalMinorUnits as number,
            discountMinorUnits: result.discountMinorUnits,
            discountType: found.discountType,
            discountValue: found.discountValue,
            name: found.name,
            removedAt: null,
            removedBy: null,
          }),
        );
        await manager.query(INCREMENT_REDEMPTION_COUNT, [found.id, c.tenantId]);
        await this.audit(c.actorId, 'applied', saved);
        return saved;
      }),
    );
  }

  // `laundryOrderAppliedPromotion` (§4.9): the order's in-effect applied
  // promotion, or null. Tenant-scoped; fails closed with no tenant (#84).
  getLaundryOrderAppliedPromotion(
    laundryOrderId: string,
    tenantId: string | null,
  ): Promise<AppliedPromotion | null> {
    if (tenantId === null) {
      return Promise.resolve(null);
    }
    return this.dataSource.manager.findOne(AppliedPromotionEntity, {
      where: { laundryOrderId, tenantId, removedAt: IsNull() },
    });
  }

  // `removePromotionFromLaundryOrder` (§4.7; P7). Checks in order, first
  // failure decides: not found, ORDER_NOT_BILLABLE, ORDER_HAS_ACTIVE_INVOICE,
  // ORDER_HAS_NO_PROMOTION. Independent of the promotion's current state.
  removePromotionFromLaundryOrder(
    c: RemovePromotionCommand,
  ): Promise<AppliedPromotion> {
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const order = await this.laundryOrders.lockOrderForPromotion(
          manager,
          c.laundryOrderId,
          c.tenantId,
        );
        if (
          orderBillability(order.status, order.totalMinorUnits) !== 'BILLABLE'
        ) {
          throw reasonRefusal(PromotionRefusalReason.ORDER_NOT_BILLABLE);
        }
        if (
          await this.invoices.hasActiveInvoice(manager, order.id, c.tenantId)
        ) {
          throw reasonRefusal(PromotionRefusalReason.ORDER_HAS_ACTIVE_INVOICE);
        }
        const applied = await manager.findOne(AppliedPromotionEntity, {
          lock: PESSIMISTIC_WRITE,
          where: {
            laundryOrderId: order.id,
            tenantId: c.tenantId,
            removedAt: IsNull(),
          },
        });
        if (!applied) {
          throw reasonRefusal(PromotionRefusalReason.ORDER_HAS_NO_PROMOTION);
        }
        // Every row this slice writes sets `promotionId` (§4.2), and
        // promotions are never deleted, so a miss breaks P1: fail loudly.
        const promotion =
          applied.promotionId === null
            ? null
            : await manager.findOne(PromotionEntity, {
                lock: PESSIMISTIC_WRITE,
                where: { id: applied.promotionId, tenantId: c.tenantId },
              });
        if (!promotion) {
          throw new Error(
            `Applied promotion ${applied.id} has no promotion to release`,
          );
        }

        // Only the removal fields change (A1).
        const removal = { removedAt: new Date(), removedBy: c.actorId };
        await manager.update(
          AppliedPromotionEntity,
          { id: applied.id, tenantId: c.tenantId },
          removal,
        );
        await manager.query(DECREMENT_REDEMPTION_COUNT, [
          promotion.id,
          c.tenantId,
        ]);
        const removed = { ...applied, ...removal };
        await this.audit(c.actorId, 'removed', removed);
        return removed;
      }),
    );
  }

  // `selectablePromotionsForLaundryOrder` (§4.9; P5): the code-less
  // promotions that pass §4.6 by selection for this order now, sorted by
  // name ignoring case (then id). Unlocked reads: the answer is advisory, and apply re-checks
  // everything under the locks. An unchangeable order, or one with a
  // promotion, fails rules 4–6 for every promotion, so the list is empty.
  // A missing or foreign order (or no tenant) is null.
  async selectablePromotionsForLaundryOrder(
    laundryOrderId: string,
    tenantId: string | null,
  ): Promise<Promotion[] | null> {
    if (tenantId === null) {
      return null;
    }
    let order: LaundryOrderForPromotion;
    try {
      order = await this.laundryOrders.getOrderForPromotion(
        laundryOrderId,
        tenantId,
      );
    } catch (error) {
      if (error instanceof NotFoundException) return null;
      throw error;
    }

    const manager = this.dataSource.manager;
    const hasActiveInvoice = await this.invoices.hasActiveInvoice(
      manager,
      order.id,
      tenantId,
    );
    const hasInEffectPromotion = await manager.exists(AppliedPromotionEntity, {
      where: { laundryOrderId: order.id, tenantId, removedAt: IsNull() },
    });
    const eligibility = eligibilityOrder(
      order,
      hasActiveInvoice,
      hasInEffectPromotion,
    );
    if (
      !eligibility.orderBillable ||
      hasActiveInvoice ||
      hasInEffectPromotion
    ) {
      return [];
    }

    const candidates = await manager.find(PromotionEntity, {
      where: { tenantId, code: IsNull() },
    });
    const customerUses = await manager.find(AppliedPromotionEntity, {
      select: { promotionId: true },
      where: { customerId: order.customerId, tenantId, removedAt: IsNull() },
    });
    const usesByPromotion = new Map<string, number>();
    for (const { promotionId } of customerUses) {
      if (promotionId === null) continue;
      usesByPromotion.set(
        promotionId,
        (usesByPromotion.get(promotionId) ?? 0) + 1,
      );
    }

    const now = new Date();
    return candidates
      .filter(
        (promotion) =>
          checkPromotionEligibility({
            applyTime: now,
            customerUseCount: usesByPromotion.get(promotion.id) ?? 0,
            mode: 'SELECTION',
            order: eligibility,
            promotion,
          } satisfies EligibilityContext).ok,
      )
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
          compareText(a.id, b.id),
      );
  }

  // ---- private ----------------------------------------------------------

  // §4.11: `promotion.applied` / `promotion.removed` on the applied
  // promotion, with the order id, the promotion id and the discount.
  private async audit(
    actorId: string,
    verb: 'applied' | 'removed',
    applied: AppliedPromotion,
  ): Promise<void> {
    await this.auditLogger.log({
      actorId,
      entityId: applied.id,
      action: `promotion.${verb}`,
      entityType: ENTITY_TYPE,
      metadata: {
        discountMinorUnits: applied.discountMinorUnits,
        laundryOrderId: applied.laundryOrderId,
        promotionId: applied.promotionId,
      },
      ...tenantAuditTags(applied.tenantId),
    });
  }
}

// ---- module-private helpers ---------------------------------------------

// The apply input (P6, P10): exactly one of code or promotion id. The code
// is trimmed and upper-cased by the function that normalizes stored codes,
// and is never format-checked: any shape is a lookup, so a miss is
// PROMOTION_CODE_UNKNOWN. Empty, whitespace-only or too long is the plain
// validation 400 (the GraphQL input enforces the same, Task 9).
function applyLookup(c: ApplyPromotionCommand): ApplyLookup {
  const hasCode = c.code !== undefined && c.code !== null;
  const hasId = c.promotionId !== undefined && c.promotionId !== null;
  if (hasCode === hasId) {
    throw new BadRequestException([
      'Provide exactly one of code or promotionId',
    ]);
  }
  if (hasId) {
    return { promotionId: c.promotionId as string };
  }
  const trimmed = (c.code as string).trim();
  if (
    trimmed.length === 0 ||
    trimmed.length > PROMOTION_APPLY_CODE_MAX_LENGTH
  ) {
    throw new BadRequestException([
      `code must be 1-${PROMOTION_APPLY_CODE_MAX_LENGTH} characters`,
    ]);
  }
  return { code: normalizePromotionCode(trimmed) };
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// The order part of the eligibility context. "Billable" is billing's one
// definition (§3, P2): any refusal from `orderBillability` fails rule 4.
// A billable order is priced, so its total, weight and base-service line
// are set (pricing needs a weight and writes the base line first). For an
// order that is not billable, rule 4 refuses before any rule reads those
// figures, so their placeholders are never compared.
function eligibilityOrder(
  order: LaundryOrderForPromotion,
  hasActiveInvoice: boolean,
  hasInEffectPromotion: boolean,
): EligibilityOrder {
  const orderBillable =
    orderBillability(order.status, order.totalMinorUnits) === 'BILLABLE';
  if (
    orderBillable &&
    (order.weightGrams === null || order.baseServiceId === null)
  ) {
    throw new Error(
      `Laundry order ${order.id} is billable but has no weight or base service`,
    );
  }
  return {
    baseServiceId: order.baseServiceId ?? '',
    customerId: order.customerId,
    hasActiveInvoice,
    hasInEffectPromotion,
    orderBillable,
    totalMinorUnits: order.totalMinorUnits ?? 0,
    weightGrams: order.weightGrams ?? 0,
  };
}

function reasonRefusal(reason: PromotionRefusalReason): BadRequestException {
  return badRequestWithReason(PROMOTION_REFUSAL_MESSAGES[reason], reason);
}

// NOT_FOUND (rules 1–2) is a NotFoundException; every reason is a 400 with
// the reason (§4.10, #272 §5.2).
//
// NOT_FOUND here is always a selected promotion id. Rule 1 never fires, because
// `lockOrderForPromotion` has already thrown laundry's NotFoundException for
// a missing order. By code, rule 2 is PROMOTION_CODE_UNKNOWN. The lookup is
// the one `applyLookup` built, so `promotionId: null` is never mistaken for
// a selection.
function refusal(
  outcome: EligibilityOutcome,
  lookup: ApplyLookup,
): BadRequestException | NotFoundException {
  if (outcome !== 'NOT_FOUND') {
    return reasonRefusal(outcome);
  }
  const id = 'promotionId' in lookup ? ` ${lookup.promotionId}` : '';
  return new NotFoundException(`Promotion${id} not found`);
}
