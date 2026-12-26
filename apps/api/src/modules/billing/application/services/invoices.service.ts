import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Not, Repository } from 'typeorm';
import { AUDIT_LOGGER } from '../../../../platform/audit/application/audit-logger.port';
import type { AuditLogger } from '../../../../platform/audit/application/audit-logger.port';
import { runAuditInTransaction } from '../../../../platform/audit/infrastructure/audit-logger.service';
import { badRequestWithReason } from '../../../../platform/errors/bad-request-with-reason';
import { AddOnsService } from '../../../catalog/application/services/add-ons.service';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { LaundryOrdersService } from '../../../laundry/application/services/laundry-orders.service';
import type {
  OrderForInvoicing,
  OrderForInvoicingLine,
} from '../../../laundry/application/services/order-for-invoicing';
import {
  LaundryLogisticsReader,
  LegFeeForInvoicing,
} from '../../../logistics/application/services/laundry-logistics-reader';
import { LaundryLogisticsDirection } from '../../../logistics/domain/laundry-logistics-direction';
import { PricingUnit } from '../../../catalog/domain/pricing-unit';
import { AppliedDiscountReader } from '../../../promotions/application/services/applied-discount-reader';
import { Invoice } from '../../domain/invoice';
import { InvoiceLineKind } from '../../domain/invoice-line-kind';
import { MAX_INVOICE_MINOR_UNITS } from '../../domain/invoice-limits';
import { INVOICE_TOTAL_TOO_LARGE } from '../../domain/invoice-refusal-reasons';
import { computeInvoiceTotals } from '../../domain/invoice-totals';
import {
  formatInvoiceNumber,
  resolveManilaYear,
} from '../../domain/invoice-number';
import { InvoicePaymentStatus } from '../../domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../../domain/invoice-payment-terms';
import { InvoiceEntity } from '../../infrastructure/persistence/invoice.entity';
import { allocateInvoiceNumber } from '../../infrastructure/persistence/invoice-number-counter';
import { InvoiceLineEntity } from '../../infrastructure/persistence/invoice-line.entity';
import { orderBillability } from '../../domain/invoice-billability';
import { normalizeVoidReason, voidRejection } from '../../domain/invoice-void';
import { GenerateInvoiceFromOrderCommand } from '../commands/generate-invoice-from-order.command';
import { VoidInvoiceCommand } from '../commands/void-invoice.command';
import { InvoicePaymentWriter } from './invoice-payment-writer';
import { InvoiceVoidWriter } from './invoice-void-writer';
import { isInvoiceGenerationConflict } from './invoice-generation-conflict';
import { tenantAuditTags } from '../../../../platform/audit/application/audit-tags';

const ENTITY_TYPE = 'invoice';

// One invoice line per logistics leg with a fee above zero (Laundry
// Logistics spec §4.8; Amendment #42, §11.1 item 2). The description is
// frozen English text, as service-line names are.
const FEE_LINE: Readonly<
  Record<
    LaundryLogisticsDirection,
    { kind: InvoiceLineKind; description: string }
  >
> = {
  [LaundryLogisticsDirection.COLLECTION]: {
    description: 'Collection',
    kind: InvoiceLineKind.COLLECTION_FEE,
  },
  [LaundryLogisticsDirection.RETURN_DELIVERY]: {
    description: 'Return delivery',
    kind: InvoiceLineKind.RETURN_DELIVERY_FEE,
  },
};

interface InvoiceLinePayload {
  kind: InvoiceLineKind;
  description: string;
  quantity: number;
  unit: PricingUnit;
  rateMinorUnits: number;
  amountMinorUnits: number;
}

// Fee lines in the reader's order (collection first). A zero fee adds no
// line; quantity 1, FLAT, rate = amount = the leg's fee.
function feeLinePayloads(fees: LegFeeForInvoicing[]): InvoiceLinePayload[] {
  return fees
    .filter((fee) => fee.feeMinorUnits > 0)
    .map((fee) => ({
      ...FEE_LINE[fee.direction],
      amountMinorUnits: fee.feeMinorUnits,
      quantity: 1,
      rateMinorUnits: fee.feeMinorUnits,
      unit: PricingUnit.FLAT,
    }));
}

// Integer-only peso formatting for the B3 message (#222 planning decision
// c; the payments `formatPesos` shape). B3 fires only when net paid > 0.
// Duplicated on purpose, not imported: billing imports nothing from
// `modules/payments` (Invoice Voiding spec §4.1; #222 M7 observation 5).
function formatPesos(minorUnits: number): string {
  return `₱${Math.trunc(minorUnits / 100)}.${String(minorUnits % 100).padStart(2, '0')}`;
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(InvoiceEntity)
    private readonly invoiceRepository: Repository<InvoiceEntity>,
    private readonly laundryOrdersService: LaundryOrdersService,
    private readonly logisticsReader: LaundryLogisticsReader,
    private readonly discountReader: AppliedDiscountReader,
    private readonly servicesService: ServicesService,
    private readonly addOnsService: AddOnsService,
    @Inject(AUDIT_LOGGER) private readonly auditLogger: AuditLogger,
    private readonly paymentWriter: InvoicePaymentWriter,
    private readonly voidWriter: InvoiceVoidWriter,
  ) {}

  // The generation of an immutable invoice from a priced laundry order
  // (spec §4.3, §4.4, §4.6; Amendment #42, §11.1 items 2–8). The whole body
  // runs inside one transaction (#42 plan decision y), in this order: lock
  // the order row → eligibility → active check → applied discount read →
  // predecessor lookup → catalog resolution → logistics fee read → totals →
  // number allocation → saves → audit. Every refusal (not found, ineligible,
  // active invoice, unresolvable catalog id, invoice total above
  // MAX_INVOICE_MINOR_UNITS: a 400 raised before number allocation) is
  // thrown inside the callback, so the transaction rolls back and nothing is
  // written; no invoice number is consumed because the counter increment
  // rolls back with it.
  //
  // Correctness mechanisms:
  // - The ORDER LOCK (`lockOrderForInvoicing`, `pessimistic_write`) is taken
  //   first. A logistics fee change takes the same lock before its fee-lock
  //   read (`hasActiveInvoice`), so a fee change and a generation for one
  //   order serialize: the invoice copies the new fee, or the fee change is
  //   refused (Laundry Logistics spec §4.8). The legs are read unlocked,
  //   under the order lock. Applying or removing a promotion takes the same
  //   lock before its active-invoice check, so the invoice carries the
  //   order's in-effect applied discount as committed, or the change is
  //   refused (Laundry Promotions spec §4.5, §4.7, §4.8).
  // - The ACTIVE INDEX `uq_invoice_active_laundry_order` is the concurrency
  //   mechanism for one active (non-VOID) invoice per order (Invoice Voiding
  //   spec §4.5); the in-transaction check gives the plain message first.
  //   `uq_invoice_replaces_invoice` makes a second replacement of the same
  //   void invoice lose. Both map to `ConflictException`
  //   (`isInvoiceGenerationConflict`).
  // - The FEE-KIND INDEX `uq_invoice_line_fee_kind` allows at most one line
  //   of each fee kind per invoice. Generation never writes two (an order
  //   has at most one leg per direction), so a violation is a programming
  //   error and is rethrown unchanged (a 500).
  //
  // Discount (Laundry Promotions spec §4.8, D1; #40 plan P4): the applied
  // row's snapshot discount, never re-checked for eligibility, is the
  // invoice's `discountMinorUnits`, with `discountDescription` and
  // `appliedPromotionId`. It was computed on the order's own total, so fee
  // lines are never discounted and `0 <= discount <= subtotal` holds
  // (`computeInvoiceTotals` guards it). With no applied promotion the
  // discount is 0 and both fields null, exactly as before #40. The
  // invoice ceiling checks are unchanged.
  //
  // Replacement (Invoice Voiding spec §4.5, §4.6 guarantees 4–6): after the
  // in-transaction active check, and never before it, the server reads the
  // order's void invoice that no invoice replaces yet and links the new
  // invoice to it (`replacesInvoiceId`). A replacement copies the order's
  // current fees (Amendment #42, §11.1 item 6).
  //
  // Tenancy (#87 slice decisions 6, 9, 11): the order is locked in the
  // caller's tenant; the invoice, its number, the fee read and the audit
  // event take the scoped order row's tenant.
  async generateFromOrder(
    command: GenerateInvoiceFromOrderCommand,
  ): Promise<Invoice> {
    const issueDate = new Date();
    const dueDate =
      command.paymentTerms === InvoicePaymentTerms.PAY_NOW ? issueDate : null;

    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const order = await this.laundryOrdersService.lockOrderForInvoicing(
          manager,
          command.laundryOrderId,
          command.tenantId,
        );
        if (!order) {
          throw new NotFoundException(
            `Laundry order ${command.laundryOrderId} not found`,
          );
        }
        this.assertEligible(order);

        const active = await manager.findOneBy(InvoiceEntity, {
          laundryOrderId: order.id,
          tenantId: order.tenantId,
          paymentStatus: Not(InvoicePaymentStatus.VOID),
        });
        if (active) {
          throw new ConflictException(
            'An invoice already exists for this laundry order',
          );
        }
        const applied = await this.discountReader.findForInvoicing(
          manager,
          order.id,
          order.tenantId,
        );
        const replacesInvoiceId = await this.findReplaceablePredecessor(
          manager,
          order.tenantId,
          order.id,
        );

        const orderLines = await this.buildLinePayloads(
          manager,
          order.lines,
          command.tenantId,
        );
        const fees = await this.logisticsReader.listFeesForInvoicing(
          manager,
          order.id,
          order.tenantId,
        );
        const linePayloads = [...orderLines, ...feeLinePayloads(fees)];
        const discountMinorUnits = applied?.discountMinorUnits ?? 0;
        const { subtotalMinorUnits, totalMinorUnits } = computeInvoiceTotals({
          discountMinorUnits,
          lineAmountsMinorUnits: linePayloads.map((l) => l.amountMinorUnits),
        });

        // Order lines plus fee lines can pass the int4 column bound; refuse
        // here, before a number is allocated, rather than fail as 22003.
        if (
          subtotalMinorUnits > MAX_INVOICE_MINOR_UNITS ||
          totalMinorUnits > MAX_INVOICE_MINOR_UNITS
        ) {
          throw badRequestWithReason(
            'Invoice total exceeds the maximum of ₱21,474,836.47',
            INVOICE_TOTAL_TOO_LARGE,
          );
        }

        const invoiceNumber = formatInvoiceNumber(
          await allocateInvoiceNumber(manager, order.tenantId),
          resolveManilaYear(issueDate),
        );

        const invoice = manager.create(InvoiceEntity, {
          appliedPromotionId: applied?.appliedPromotionId ?? null,
          customerId: order.customerId,
          laundryOrderId: order.id,
          replacesInvoiceId,
          tenantId: order.tenantId,
          amountPaidMinorUnits: 0,
          discountDescription: applied?.description ?? null,
          discountMinorUnits,
          dueDate,
          invoiceNumber,
          issueDate,
          paymentStatus: InvoicePaymentStatus.UNPAID,
          paymentTerms: command.paymentTerms,
          subtotalMinorUnits,
          totalMinorUnits,
        });
        await this.saveInvoice(manager, invoice);

        // Order lines first, then the fee lines (collection first); the
        // `Invoice.lines` default sort reads them back by `kind`.
        for (const payload of linePayloads) {
          const line = manager.create(InvoiceLineEntity, {
            invoiceId: invoice.id,
            ...payload,
          });
          await manager.save(line);
        }

        await this.auditLogger.log({
          actorId: command.actorId,
          entityId: invoice.id,
          action: 'invoice.generated',
          entityType: ENTITY_TYPE,
          ...(replacesInvoiceId === null
            ? {}
            : { metadata: { replacesInvoiceId } }),
          ...tenantAuditTags(invoice.tenantId),
        });

        return manager.findOneByOrFail(InvoiceEntity, {
          id: invoice.id,
          tenantId: invoice.tenantId,
        });
      }),
    );
  }

  // Tenant in the same query as the id (#87 slice decision 5). A null
  // tenant (a platform principal) reads nothing.
  async getInvoice(
    id: string,
    tenantId: string | null,
  ): Promise<Invoice | null> {
    if (tenantId === null) {
      return null;
    }
    return this.invoiceRepository.findOneBy({ id, tenantId });
  }

  // The fee lock read (Laundry Logistics spec §4.8, D10; #42 plan decision
  // z): does the order have an active (non-VOID) invoice? Runs on the
  // caller's manager, inside its transaction and after it took the laundry
  // order row lock, so a fee change and a generation for the same order
  // serialize on that lock. Scoped by `{ laundryOrderId, tenantId }`.
  hasActiveInvoice(
    manager: EntityManager,
    laundryOrderId: string,
    tenantId: string,
  ): Promise<boolean> {
    return manager.exists(InvoiceEntity, {
      where: {
        laundryOrderId,
        paymentStatus: Not(InvoicePaymentStatus.VOID),
        tenantId,
      },
    });
  }

  // Voids an invoice that holds no money (Invoice Voiding spec §4.4, §4.6).
  // The reason checks (A1, A2) run before the transaction. Everything else
  // runs under the #39 invoice lock (`lockForPayment`), so a payment or
  // refund and a void on the same invoice serialize: the row checks (B1–B3)
  // read the locked row, the write and the `invoice.voided` audit commit or
  // roll back together, and the order (`modules/laundry`) is never touched.
  // First failure wins; there is no idempotency key — a repeat is B2.
  async voidInvoice(command: VoidInvoiceCommand): Promise<Invoice> {
    const normalized = normalizeVoidReason(command.reason);
    if (!normalized.ok) {
      throw new BadRequestException(
        normalized.error === 'empty'
          ? 'A void reason is required'
          : 'The void reason must be at most 500 characters',
      );
    }
    const { reason } = normalized;

    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const invoice = await this.paymentWriter.lockForPayment(
          manager,
          command.invoiceId,
          command.tenantId,
        );
        if (!invoice) {
          throw new NotFoundException(`Invoice ${command.invoiceId} not found`);
        }
        const rejection = voidRejection(invoice);
        if (rejection === 'alreadyVoid') {
          throw new BadRequestException('Invoice is already void');
        }
        if (rejection === 'moneyHeld') {
          throw new BadRequestException(
            `Invoice still holds ${formatPesos(invoice.amountPaidMinorUnits)} in payments. Refund every payment before voiding it`,
          );
        }

        await this.voidWriter.applyVoid(
          manager,
          { id: invoice.id, tenantId: invoice.tenantId },
          { voidedByStaffId: command.actorId, voidReason: reason },
        );

        await this.auditLogger.log({
          actorId: command.actorId,
          entityId: invoice.id,
          action: 'invoice.voided',
          entityType: ENTITY_TYPE,
          metadata: {
            invoiceNumber: invoice.invoiceNumber,
            previousPaymentStatus: invoice.paymentStatus,
            reason,
          },
          ...tenantAuditTags(invoice.tenantId),
        });

        return manager.findOneByOrFail(InvoiceEntity, {
          id: invoice.id,
          tenantId: invoice.tenantId,
        });
      }),
    );
  }

  private assertEligible(order: OrderForInvoicing): void {
    const billability = orderBillability(order.status, order.totalMinorUnits);
    if (billability === 'NOT_PRICED') {
      throw new BadRequestException(
        'Laundry order is not priced — no invoice can be generated',
      );
    }
    if (billability === 'EXCLUDED_STATUS') {
      throw new BadRequestException(
        `Cannot generate an invoice for a laundry order in status ${order.status}`,
      );
    }
    if (order.lines.length === 0) {
      throw new BadRequestException('Laundry order has no priced lines');
    }
  }

  private async buildLinePayloads(
    manager: EntityManager,
    lines: OrderForInvoicingLine[],
    tenantId: string,
  ): Promise<InvoiceLinePayload[]> {
    const serviceIds = lines
      .map((l) => l.serviceId)
      .filter((id): id is string => id !== null);
    const addOnIds = lines
      .map((l) => l.addOnId)
      .filter((id): id is string => id !== null);

    // Application-level same-tenant check (#84 slice decision 9): a line
    // whose catalog row belongs to another tenant does not resolve here and
    // falls through to the existing "could not be resolved" 400 below.
    // Both reads run on the transaction manager, one after the other (a
    // transaction's connection runs one query at a time), so generation
    // never takes a second pool connection while it holds the order lock.
    const services = await this.servicesService.getServicesByIds(
      serviceIds,
      tenantId,
      manager,
    );
    const addOns = await this.addOnsService.getAddOnsByIds(
      addOnIds,
      tenantId,
      manager,
    );
    const serviceName = new Map(services.map((s) => [s.id, s.name]));
    const addOnName = new Map(addOns.map((a) => [a.id, a.name]));

    return lines.map((line) => {
      const { quantity, unit, rateMinorUnits, amountMinorUnits } =
        line.pricingSnapshot;
      let description: string;
      if (line.serviceId !== null) {
        const name = serviceName.get(line.serviceId);
        if (name === undefined) {
          throw new BadRequestException(
            `Service ${line.serviceId} could not be resolved`,
          );
        }
        description = name;
      } else {
        const name = addOnName.get(line.addOnId as string);
        if (name === undefined) {
          throw new BadRequestException(
            `Add-on ${line.addOnId as string} could not be resolved`,
          );
        }
        description = `${name} (add-on)`;
      }
      return {
        amountMinorUnits,
        description,
        kind: InvoiceLineKind.ORDER_LINE,
        quantity,
        rateMinorUnits,
        unit,
      };
    });
  }

  // The order's void invoice that no invoice replaces yet (#222 planning
  // decision d). Each replacement names the newest void invoice and only
  // one invoice can name it, so at most one such row exists; more than one
  // is an integrity failure, never resolved by picking one.
  private async findReplaceablePredecessor(
    manager: EntityManager,
    tenantId: string,
    laundryOrderId: string,
  ): Promise<string | null> {
    const rows: { id: string }[] = await manager.query(
      `SELECT i."id" FROM "invoice_entity" i
        WHERE i."tenantId" = $1 AND i."laundryOrderId" = $2 AND i."paymentStatus" = 'VOID'
          AND NOT EXISTS (SELECT 1 FROM "invoice_entity" r WHERE r."replacesInvoiceId" = i."id")`,
      [tenantId, laundryOrderId],
    );
    if (rows.length > 1) {
      throw new Error(
        `Laundry order ${laundryOrderId} has ${rows.length} unreplaced void invoices; expected at most one predecessor`,
      );
    }
    return rows[0]?.id ?? null;
  }

  private async saveInvoice(
    manager: EntityManager,
    invoice: InvoiceEntity,
  ): Promise<void> {
    try {
      await manager.save(invoice);
    } catch (error) {
      if (isInvoiceGenerationConflict(error)) {
        throw new ConflictException(
          'An invoice already exists for this laundry order',
        );
      }
      // `uq_invoice_tenant_number` and anything else: an integrity failure,
      // never a business conflict — rethrow unchanged (spec §4.6).
      throw error;
    }
  }
}
