import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AUDIT_LOGGER } from '../../../../platform/audit/application/audit-logger.port';
import type { AuditLogger } from '../../../../platform/audit/application/audit-logger.port';
import { tenantAuditTags } from '../../../../platform/audit/application/audit-tags';
import type { JsonValue } from '../../../../platform/audit/domain/json-value';
import { runAuditInTransaction } from '../../../../platform/audit/infrastructure/audit-logger.service';
import { isPostgresUniqueViolation } from '../../../../platform/database/unique-violation';
import { badRequestWithReason } from '../../../../platform/errors/bad-request-with-reason';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { Promotion } from '../../domain/promotion';
import {
  PromotionFields,
  PromotionFieldsCandidate,
  validatePromotionFields,
} from '../../domain/promotion-fields';
import {
  PROMOTION_REFUSAL_MESSAGES,
  PromotionRefusalReason,
} from '../../domain/promotion-refusal-reasons';
import { PromotionStatus } from '../../domain/promotion-status';
import { PromotionEntity } from '../../infrastructure/persistence/promotion.entity';
import { CreatePromotionCommand } from '../commands/create-promotion.command';
import { PromotionStatusCommand } from '../commands/promotion-status.command';
import { UpdatePromotionCommand } from '../commands/update-promotion.command';

// The partial unique index on ("tenantId", code) WHERE code IS NOT NULL
// (plan P9). PostgreSQL reports the index name as the constraint.
const UQ_PROMOTION_TENANT_CODE = 'uq_promotion_tenant_code';
const ENTITY_TYPE = 'promotion';

// The editable §4.1 fields, in the order the audit metadata lists them.
// `status` has its own commands; `redemptionCount` is never written here.
const EDITABLE_FIELDS: readonly (keyof PromotionFields)[] = [
  'serviceId',
  'code',
  'discountType',
  'discountValue',
  'endsAt',
  'minOrderAmountMinorUnits',
  'minWeightGrams',
  'name',
  'perCustomerLimit',
  'startsAt',
  'usageLimit',
];

type PromotionAuditVerb = 'created' | 'deactivated' | 'reactivated' | 'updated';

// Promotion management (Laundry Promotions spec §4.3, §4.10, §4.11; plan
// P8). Every write runs in one `dataSource.transaction` wrapped in
// `runAuditInTransaction`, so the row and its audit event commit or roll
// back together (the logistics precedent). Update, deactivate and
// reactivate read the row `FOR UPDATE` by `{ id, tenantId }`, merge the
// input, validate the combined result, and write only the changed columns
// with `manager.update()`: never `redemptionCount`, which only apply and
// remove maintain (invariant P1). A write that changes nothing returns the
// row and audits nothing. None of these touches an applied promotion (A1).
@Injectable()
export class PromotionsService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly services: ServicesService,
    @Inject(AUDIT_LOGGER) private readonly auditLogger: AuditLogger,
  ) {}

  // `createPromotion`: status `ACTIVE`; `redemptionCount` takes the column
  // default, 0. Field rules run before the transaction (no database needed).
  async createPromotion(c: CreatePromotionCommand): Promise<Promotion> {
    const fields = this.validate(c);
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        await this.assertServiceKnown(manager, fields.serviceId, c.tenantId);
        const entity = manager.create(PromotionEntity, {
          ...fields,
          tenantId: c.tenantId,
          status: PromotionStatus.ACTIVE,
        });
        const saved = await this.translateCodeConflict(() =>
          manager.save(entity),
        );
        const created = await manager.findOneByOrFail(PromotionEntity, {
          id: saved.id,
          tenantId: c.tenantId,
        });
        await this.audit(c.actorId, 'created', created, auditFields(created));
        return created;
      }),
    );
  }

  deactivatePromotion(c: PromotionStatusCommand): Promise<Promotion> {
    return this.setStatus(c, PromotionStatus.INACTIVE, 'deactivated');
  }

  // Reads fail closed without a query when there is no tenant (#84).
  // Another tenant's promotion is indistinguishable from a missing one.
  getPromotion(id: string, tenantId: string | null): Promise<Promotion | null> {
    if (tenantId === null) {
      return Promise.resolve(null);
    }
    return this.dataSource.manager.findOneBy(PromotionEntity, { id, tenantId });
  }

  reactivatePromotion(c: PromotionStatusCommand): Promise<Promotion> {
    return this.setStatus(c, PromotionStatus.ACTIVE, 'reactivated');
  }

  // `updatePromotion`: allowed in any state and after redemptions. A limit
  // below the current counts is allowed (no further use is then possible).
  // The combined row is validated after the lock, so `endsAt > startsAt`
  // holds after concurrent partial updates (spec §4.3).
  updatePromotion(c: UpdatePromotionCommand): Promise<Promotion> {
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const current = await this.lock(manager, c.id, c.tenantId);
        const merged: PromotionFieldsCandidate = { ...current };
        for (const field of EDITABLE_FIELDS) {
          if (c[field] !== undefined) {
            Object.assign(merged, { [field]: c[field] });
          }
        }
        const fields = this.validate(merged);
        if (c.serviceId !== undefined) {
          await this.assertServiceKnown(manager, fields.serviceId, c.tenantId);
        }

        const changed = EDITABLE_FIELDS.filter(
          (field) => !sameValue(current[field], fields[field]),
        );
        if (changed.length === 0) {
          return current;
        }

        const changes: Partial<PromotionFields> = {};
        const metadata: Record<string, JsonValue> = {};
        for (const field of changed) {
          Object.assign(changes, { [field]: fields[field] });
          metadata[field] = {
            after: auditValue(fields[field]),
            before: auditValue(current[field]),
          };
        }
        await this.translateCodeConflict(() =>
          manager.update(
            PromotionEntity,
            { id: c.id, tenantId: c.tenantId },
            { ...changes, updatedAt: new Date() },
          ),
        );
        const updated = await manager.findOneByOrFail(PromotionEntity, {
          id: c.id,
          tenantId: c.tenantId,
        });
        await this.audit(c.actorId, 'updated', updated, metadata);
        return updated;
      }),
    );
  }

  // ---- private ----------------------------------------------------------

  // A `serviceId` that is missing or another tenant's is a 400 with
  // `PROMOTION_SERVICE_UNKNOWN`; an inactive service is accepted (spec
  // §4.3). Read through catalog's tenant-scoped service read, on this
  // transaction's manager.
  private async assertServiceKnown(
    manager: EntityManager,
    serviceId: string | null,
    tenantId: string,
  ): Promise<void> {
    if (serviceId === null) return;
    const found = await this.services.getServicesByIds(
      [serviceId],
      tenantId,
      manager,
    );
    if (found.length === 0) {
      throw refusal(PromotionRefusalReason.PROMOTION_SERVICE_UNKNOWN);
    }
  }

  private async audit(
    actorId: string,
    verb: PromotionAuditVerb,
    promotion: Pick<Promotion, 'id' | 'tenantId'>,
    metadata?: Record<string, JsonValue>,
  ): Promise<void> {
    await this.auditLogger.log({
      actorId,
      entityId: promotion.id,
      action: `promotion.${verb}`,
      entityType: ENTITY_TYPE,
      ...(metadata === undefined ? {} : { metadata }),
      ...tenantAuditTags(promotion.tenantId),
    });
  }

  private async lock(
    manager: EntityManager,
    id: string,
    tenantId: string,
  ): Promise<PromotionEntity> {
    const promotion = await manager.findOne(PromotionEntity, {
      lock: { mode: 'pessimistic_write' },
      where: { id, tenantId },
    });
    if (!promotion) {
      throw new NotFoundException(`Promotion ${id} not found`);
    }
    return promotion;
  }

  // Deactivate / reactivate (spec §4.3). Idempotent: the same status
  // returns the row unchanged, with no write and no audit event.
  private setStatus(
    c: PromotionStatusCommand,
    status: PromotionStatus,
    verb: 'deactivated' | 'reactivated',
  ): Promise<Promotion> {
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const current = await this.lock(manager, c.id, c.tenantId);
        if (current.status === status) {
          return current;
        }
        await manager.update(
          PromotionEntity,
          { id: c.id, tenantId: c.tenantId },
          { status, updatedAt: new Date() },
        );
        const updated = await manager.findOneByOrFail(PromotionEntity, {
          id: c.id,
          tenantId: c.tenantId,
        });
        await this.audit(c.actorId, verb, updated);
        return updated;
      }),
    );
  }

  // A violation of `uq_promotion_tenant_code` is the 409 with
  // `PROMOTION_CODE_TAKEN` (spec §4.10). Any other error is rethrown as-is.
  private async translateCodeConflict<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isPostgresUniqueViolation(error, UQ_PROMOTION_TENANT_CODE)) {
        throw conflictWithReason(PromotionRefusalReason.PROMOTION_CODE_TAKEN);
      }
      throw error;
    }
  }

  // Field rules (spec §4.1) are the plain validation 400 (§4.10): the
  // `message` array of the global ValidationPipe, with no reason.
  private validate(candidate: PromotionFieldsCandidate): PromotionFields {
    const result = validatePromotionFields(candidate);
    if (!result.ok) {
      throw new BadRequestException(
        result.violations.map((violation) => violation.message),
      );
    }
    return result.fields;
  }
}

// ---- module-private helpers ---------------------------------------------

// `promotion.created` metadata: the promotion's fields after creation.
function auditFields(promotion: Promotion): Record<string, JsonValue> {
  const metadata: Record<string, JsonValue> = {};
  for (const field of EDITABLE_FIELDS) {
    metadata[field] = auditValue(promotion[field]);
  }
  metadata.redemptionCount = promotion.redemptionCount;
  metadata.status = promotion.status;
  return metadata;
}

// Dates are ISO strings in audit metadata (plan P12).
function auditValue(value: Date | number | string | null): JsonValue {
  return value instanceof Date ? value.toISOString() : value;
}

// The 409 counterpart of `badRequestWithReason` (#272 §5.2): Nest's usual
// ConflictException body plus `reason`, so GraphQL clients read it at
// `extensions.originalError.reason`.
function conflictWithReason(reason: PromotionRefusalReason): ConflictException {
  return new ConflictException({
    error: 'Conflict',
    message: PROMOTION_REFUSAL_MESSAGES[reason],
    reason,
    statusCode: 409,
  });
}

function refusal(reason: PromotionRefusalReason): BadRequestException {
  return badRequestWithReason(PROMOTION_REFUSAL_MESSAGES[reason], reason);
}

function sameValue(
  a: Date | number | string | null,
  b: Date | number | string | null,
): boolean {
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  return a === b;
}
