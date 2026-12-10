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
import { AddOnsService } from '../../../catalog/application/services/add-ons.service';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { LaundryOrdersService } from '../../../laundry/application/services/laundry-orders.service';
import type {
  OrderForInvoicing,
  OrderForInvoicingLine,
} from '../../../laundry/application/services/order-for-invoicing';
import { LaundryOrderStatus } from '../../../laundry/domain/laundry-order-status';
import { Invoice } from '../../domain/invoice';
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
import { normalizeVoidReason, voidRejection } from '../../domain/invoice-void';
import { GenerateInvoiceFromOrderCommand } from '../commands/generate-invoice-from-order.command';
import { VoidInvoiceCommand } from '../commands/void-invoice.command';
import { InvoicePaymentWriter } from './invoice-payment-writer';
import { InvoiceVoidWriter } from './invoice-void-writer';
import { isInvoiceGenerationConflict } from './invoice-generation-conflict';
import { tenantAuditTags } from '../../../../platform/audit/application/audit-tags';

const ENTITY_TYPE = 'invoice';

// spec §4.3: an order is billable iff its pricing is frozen
// (`totalMinorUnits !== null`, the authoritative #37 signal for "passed
// PRICED") AND its status is not one of the exceptional exits. Those two
// conditions together admit exactly the ordinary-fulfilment range
// PRICED..COMPLETED. The excluded set is explicit so a new #37 exceptional
// state forces this spec to be revisited rather than silently becoming
// billable.
const EXCLUDED_STATUSES: ReadonlySet<LaundryOrderStatus> = new Set([
  LaundryOrderStatus.CANCELLED,
  LaundryOrderStatus.REJECTED,
  LaundryOrderStatus.LOST,
  LaundryOrderStatus.DAMAGED,
  LaundryOrderStatus.REFUNDED,
]);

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
    private readonly servicesService: ServicesService,
    private readonly addOnsService: AddOnsService,
    @Inject(AUDIT_LOGGER) private readonly auditLogger: AuditLogger,
    private readonly paymentWriter: InvoicePaymentWriter,
    private readonly voidWriter: InvoiceVoidWriter,
  ) {}

  // The generation of an immutable invoice from a priced laundry order
  // (spec §4.3, §4.4, §4.6). All eligibility and catalog-resolution checks
  // run BEFORE the write transaction. "Already invoiced" means an ACTIVE
  // (non-VOID) invoice exists (Invoice Voiding spec §4.5); the partial
  // unique index `uq_invoice_active_laundry_order` — not the pre-check — is
  // the concurrency correctness mechanism for one active invoice per order.
  //
  // Replacement (Invoice Voiding spec §4.5, §4.6 guarantees 4–6): after the
  // in-transaction active check, and never before it, the server reads the
  // order's void invoice that no invoice replaces yet and links the new
  // invoice to it (`replacesInvoiceId`). `uq_invoice_replaces_invoice` makes
  // a second replacement of the same void invoice lose, like the active
  // index; both map to `ConflictException` (`isInvoiceGenerationConflict`).
  //
  // Tenancy (#87 slice decisions 6, 9, 11): the order is read in the
  // caller's tenant; the invoice, its number and its audit event take the
  // scoped order row's tenant. Allocation, the invoice/line saves and the
  // audit run on the one transaction manager, and a conflict loser's
  // `ConflictException` is raised inside the callback, so TypeORM rolls the
  // counter increment back before the caller sees it.
  async generateFromOrder(
    command: GenerateInvoiceFromOrderCommand,
  ): Promise<Invoice> {
    const issueDate = new Date();

    const order = await this.laundryOrdersService.getOrderForInvoicing(
      command.laundryOrderId,
      command.tenantId,
    );
    if (!order) {
      throw new NotFoundException(
        `Laundry order ${command.laundryOrderId} not found`,
      );
    }
    this.assertEligible(order);

    const existing = await this.invoiceRepository.findOneBy({
      laundryOrderId: order.id,
      tenantId: order.tenantId,
      paymentStatus: Not(InvoicePaymentStatus.VOID),
    });
    if (existing) {
      throw new ConflictException(
        'An invoice already exists for this laundry order',
      );
    }

    const linePayloads = await this.buildLinePayloads(
      order.lines,
      command.tenantId,
    );
    const { subtotalMinorUnits, totalMinorUnits } = computeInvoiceTotals({
      discountMinorUnits: 0,
      lineAmountsMinorUnits: linePayloads.map((l) => l.amountMinorUnits),
    });
    const dueDate =
      command.paymentTerms === InvoicePaymentTerms.PAY_NOW ? issueDate : null;

    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const raced = await manager.findOneBy(InvoiceEntity, {
          laundryOrderId: order.id,
          tenantId: order.tenantId,
          paymentStatus: Not(InvoicePaymentStatus.VOID),
        });
        if (raced) {
          throw new ConflictException(
            'An invoice already exists for this laundry order',
          );
        }
        const replacesInvoiceId = await this.findReplaceablePredecessor(
          manager,
          order.tenantId,
          order.id,
        );

        const invoiceNumber = formatInvoiceNumber(
          await allocateInvoiceNumber(manager, order.tenantId),
          resolveManilaYear(issueDate),
        );

        const invoice = manager.create(InvoiceEntity, {
          customerId: order.customerId,
          laundryOrderId: order.id,
          replacesInvoiceId,
          tenantId: order.tenantId,
          amountPaidMinorUnits: 0,
          discountMinorUnits: 0,
          dueDate,
          invoiceNumber,
          issueDate,
          paymentStatus: InvoicePaymentStatus.UNPAID,
          paymentTerms: command.paymentTerms,
          subtotalMinorUnits,
          totalMinorUnits,
        });
        await this.saveInvoice(manager, invoice);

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
    if (order.totalMinorUnits === null) {
      throw new BadRequestException(
        'Laundry order is not priced — no invoice can be generated',
      );
    }
    if (EXCLUDED_STATUSES.has(order.status)) {
      throw new BadRequestException(
        `Cannot generate an invoice for a laundry order in status ${order.status}`,
      );
    }
    if (order.lines.length === 0) {
      throw new BadRequestException('Laundry order has no priced lines');
    }
  }

  private async buildLinePayloads(
    lines: OrderForInvoicingLine[],
    tenantId: string,
  ): Promise<
    Array<{
      description: string;
      quantity: number;
      unit: OrderForInvoicingLine['pricingSnapshot']['unit'];
      rateMinorUnits: number;
      amountMinorUnits: number;
    }>
  > {
    const serviceIds = lines
      .map((l) => l.serviceId)
      .filter((id): id is string => id !== null);
    const addOnIds = lines
      .map((l) => l.addOnId)
      .filter((id): id is string => id !== null);

    // Application-level same-tenant check (#84 slice decision 9): a line
    // whose catalog row belongs to another tenant does not resolve here and
    // falls through to the existing "could not be resolved" 400 below.
    const [services, addOns] = await Promise.all([
      this.servicesService.getServicesByIds(serviceIds, tenantId),
      this.addOnsService.getAddOnsByIds(addOnIds, tenantId),
    ]);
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
      return { amountMinorUnits, description, quantity, rateMinorUnits, unit };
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
