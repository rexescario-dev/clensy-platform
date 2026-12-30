import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { InvoicePaymentStatus } from '../../src/modules/billing/domain/invoice-payment-status';
import { InvoiceLineKind } from '../../src/modules/billing/domain/invoice-line-kind';
import { PricingUnit } from '../../src/modules/catalog/domain/pricing-unit';
import { LaundryOrderStatus } from '../../src/modules/laundry/domain/laundry-order-status';
import { LaundryLogisticsDirection } from '../../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../../src/modules/logistics/domain/laundry-logistics-event-type';
import { LaundryLogisticsStatus } from '../../src/modules/logistics/domain/laundry-logistics-status';
import {
  deriveInvoicePayment,
  PaymentRowForDerivation,
} from '../../src/modules/payments/domain/derive-invoice-payment';
import { PaymentMethod } from '../../src/modules/payments/domain/payment-method';
import { PaymentRecordStatus } from '../../src/modules/payments/domain/payment-record-status';
import { PaymentType } from '../../src/modules/payments/domain/payment-type';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedTenantAdmin,
} from './seed-tenant-admin';
import { uniqueEmail } from './unique-email';

// Initial rows for the laundry reporting suites (#43), inserted by SQL so
// that every date is the one the test names: the real services date an order,
// an invoice and an event at the time they run. Rows satisfy the database's
// constraints and agree with each other (an invoice's stored payment state
// is derived from its payment rows), so a test can record a later fact on
// them through the real services.
//
// One fixture holds any number of tenants; `remove()` deletes them all.

export interface FixtureTenant {
  id: string;
  // The tenant's owner, who also acts for every row that needs a staff id.
  owner: SeededAdmin;
}

export interface FixtureLine {
  id?: string;
  // Exactly one of the two.
  addOnId?: string;
  serviceId?: string;
  amountMinorUnits: number;
  // The frozen name.
  description: string;
  // Grams for PER_KG, items for PER_ITEM, otherwise 1.
  quantity: number;
  unit: PricingUnit;
}

export interface FixtureOrder {
  id: string;
  customerId: string;
}

type Row = Record<string, unknown>;

const EVENT_STATUS: Partial<
  Record<LaundryLogisticsEventType, LaundryLogisticsStatus>
> = {
  [LaundryLogisticsEventType.CANCELLED]: LaundryLogisticsStatus.CANCELLED,
  [LaundryLogisticsEventType.COMPLETED]: LaundryLogisticsStatus.COMPLETED,
  [LaundryLogisticsEventType.CREATED]: LaundryLogisticsStatus.UNSCHEDULED,
  [LaundryLogisticsEventType.EN_ROUTE]: LaundryLogisticsStatus.EN_ROUTE,
  [LaundryLogisticsEventType.FAILED]: LaundryLogisticsStatus.FAILED,
  [LaundryLogisticsEventType.RESCHEDULED]: LaundryLogisticsStatus.SCHEDULED,
  [LaundryLogisticsEventType.SCHEDULED]: LaundryLogisticsStatus.SCHEDULED,
};

// The instant of a Manila wall-clock time: manilaTime('2026-11-30', '09:30').
export function manilaTime(date: string, time = '12:00'): Date {
  return new Date(`${date}T${time}+08:00`);
}

export class LaundryReportingFixture {
  private invoiceSequence = 0;
  private readonly tenantIds: string[] = [];

  constructor(private readonly dataSource: DataSource) {}

  addAddOn(
    tenant: FixtureTenant,
    name: string,
    id: string = randomUUID(),
  ): Promise<string> {
    return this.insert('add_on_entity', {
      id,
      tenantId: tenant.id,
      name,
      priceMinorUnits: 100,
    });
  }

  // `promotionId` has no foreign key; it defaults to a random id.
  addAppliedPromotion(
    tenant: FixtureTenant,
    options: {
      id?: string;
      promotionId?: string | null;
      appliedAt: Date;
      code?: string | null;
      discountMinorUnits: number;
      name: string;
      order: FixtureOrder;
      removedAt?: Date;
    },
  ): Promise<string> {
    const { discountMinorUnits, order, removedAt } = options;
    return this.insert('applied_promotion_entity', {
      id: options.id ?? randomUUID(),
      customerId: order.customerId,
      laundryOrderId: order.id,
      promotionId:
        options.promotionId === undefined ? randomUUID() : options.promotionId,
      tenantId: tenant.id,
      appliedAt: options.appliedAt,
      appliedBy: tenant.owner.id,
      code: options.code ?? null,
      discountBaseMinorUnits: discountMinorUnits,
      discountMinorUnits,
      discountType: 'FIXED_AMOUNT',
      discountValue: discountMinorUnits,
      name: options.name,
      removedAt: removedAt ?? null,
      removedBy: removedAt ? tenant.owner.id : null,
    });
  }

  addCustomer(tenant: FixtureTenant, fullName: string): Promise<string> {
    return this.insert('customer_entity', {
      tenantId: tenant.id,
      email: uniqueEmail('reporting'),
      fullName,
      phone: '555-0143',
    });
  }

  // Unpaid, or void when `voidedAt` is given. `addPayment` moves its payment
  // state. The subtotal is every line, and the total is that minus the
  // discount.
  async addInvoice(
    tenant: FixtureTenant,
    options: {
      appliedPromotionId?: string | null;
      replacesInvoiceId?: string;
      collectionFeeMinorUnits?: number;
      discountMinorUnits?: number;
      issueDate: Date;
      order: FixtureOrder;
      // One ORDER_LINE for each amount.
      orderLineAmounts?: readonly number[];
      returnDeliveryFeeMinorUnits?: number;
      voidedAt?: Date;
    },
  ): Promise<string> {
    const { discountMinorUnits = 0, issueDate, order, voidedAt } = options;
    const lines = [
      ...(options.orderLineAmounts ?? []).map((amount) => ({
        amount,
        kind: InvoiceLineKind.ORDER_LINE,
      })),
      {
        amount: options.collectionFeeMinorUnits,
        kind: InvoiceLineKind.COLLECTION_FEE,
      },
      {
        amount: options.returnDeliveryFeeMinorUnits,
        kind: InvoiceLineKind.RETURN_DELIVERY_FEE,
      },
    ].filter(
      (line): line is { amount: number; kind: InvoiceLineKind } =>
        line.amount !== undefined,
    );
    const subtotalMinorUnits = lines.reduce((sum, l) => sum + l.amount, 0);
    this.invoiceSequence += 1;
    const invoiceId = await this.insert('invoice_entity', {
      appliedPromotionId: options.appliedPromotionId ?? null,
      customerId: order.customerId,
      laundryOrderId: order.id,
      replacesInvoiceId: options.replacesInvoiceId ?? null,
      tenantId: tenant.id,
      voidedByStaffId: voidedAt ? tenant.owner.id : null,
      amountPaidMinorUnits: 0,
      createdAt: issueDate,
      discountDescription: discountMinorUnits > 0 ? 'Fixture discount' : null,
      discountMinorUnits,
      // As generation does for PAY_NOW.
      dueDate: issueDate,
      invoiceNumber: `FIXTURE-${this.invoiceSequence}`,
      issueDate,
      paymentStatus: voidedAt
        ? InvoicePaymentStatus.VOID
        : InvoicePaymentStatus.UNPAID,
      paymentTerms: 'PAY_NOW',
      subtotalMinorUnits,
      totalMinorUnits: subtotalMinorUnits - discountMinorUnits,
      updatedAt: voidedAt ?? issueDate,
      voidedAt: voidedAt ?? null,
      voidReason: voidedAt ? 'Fixture void' : null,
    });
    for (const { amount, kind } of lines) {
      await this.insert('invoice_line_entity', {
        invoiceId,
        amountMinorUnits: amount,
        createdAt: issueDate,
        description: `Fixture ${kind}`,
        kind,
        quantity: 1,
        rateMinorUnits: amount,
        unit: PricingUnit.FLAT,
      });
    }
    return invoiceId;
  }

  // A trip and its history. The trip's own state is the one its last event
  // left it in.
  async addLeg(
    tenant: FixtureTenant,
    options: {
      direction: LaundryLogisticsDirection;
      events: readonly { at: Date; type: LaundryLogisticsEventType }[];
      feeMinorUnits?: number;
      order: FixtureOrder;
    },
  ): Promise<string> {
    const { direction, events, feeMinorUnits = 0, order } = options;
    let status = LaundryLogisticsStatus.UNSCHEDULED;
    let scheduledAt: Date | null = null;
    const history = events.map(({ at, type }) => {
      status = EVENT_STATUS[type] ?? status;
      if (
        status !== LaundryLogisticsStatus.UNSCHEDULED &&
        status !== LaundryLogisticsStatus.CANCELLED
      ) {
        scheduledAt ??= at;
      }
      return { at, scheduledAt, status, type };
    });
    const latest = history[history.length - 1];
    const legId = await this.insert('laundry_logistics_entity', {
      laundryOrderId: order.id,
      tenantId: tenant.id,
      addressLabel: 'Home',
      addressLine1: '1 Fixture Street',
      city: 'Makati',
      completedAt:
        latest.status === LaundryLogisticsStatus.COMPLETED ? latest.at : null,
      createdAt: history[0].at,
      direction,
      feeMinorUnits,
      postalCode: '1200',
      region: 'NCR',
      scheduledAt: latest.scheduledAt,
      status: latest.status,
      updatedAt: latest.at,
    });
    for (const [index, event] of history.entries()) {
      await this.insert('laundry_logistics_event_entity', {
        actorStaffId: tenant.owner.id,
        legId,
        tenantId: tenant.id,
        feeMinorUnits,
        occurredAt: event.at,
        scheduledAt: event.scheduledAt,
        sequence: index + 1,
        status: event.status,
        type: event.type,
      });
    }
    return legId;
  }

  // Unpriced unless `priced` is given; all of its lines share one pricing
  // time.
  async addOrder(
    tenant: FixtureTenant,
    options: {
      customerId: string;
      createdAt: Date;
      priced?: { at: Date; lines: readonly FixtureLine[] };
      status?: LaundryOrderStatus;
      weightGrams?: number;
    },
  ): Promise<FixtureOrder> {
    const { createdAt, customerId, priced } = options;
    const id = await this.insert('laundry_order_entity', {
      customerId,
      tenantId: tenant.id,
      createdAt,
      fulfillmentType: 'PICKUP',
      intakeMethod: 'DROP_OFF',
      status:
        options.status ??
        (priced ? LaundryOrderStatus.PRICED : LaundryOrderStatus.RECEIVED),
      totalMinorUnits: priced
        ? priced.lines.reduce((sum, line) => sum + line.amountMinorUnits, 0)
        : null,
      updatedAt: priced?.at ?? createdAt,
      weightGrams: options.weightGrams ?? (priced ? 1000 : null),
    });
    for (const line of priced?.lines ?? []) {
      await this.insert('laundry_order_line_entity', {
        id: line.id ?? randomUUID(),
        addOnId: line.addOnId ?? null,
        laundryOrderId: id,
        serviceId: line.serviceId ?? null,
        tenantId: tenant.id,
        createdAt: priced?.at,
        pricingSnapshotAmountMinorUnits: line.amountMinorUnits,
        pricingSnapshotDescription: line.description,
        pricingSnapshotMinimumChargeApplied: false,
        pricingSnapshotQuantity: line.quantity,
        pricingSnapshotRateMinorUnits: line.amountMinorUnits,
        pricingSnapshotUnit: line.unit,
      });
    }
    return { id, customerId };
  }

  // A refund names the payment it returns. The invoice's stored payment
  // state follows its rows, by the payments module's own rule; a void
  // invoice's does not change.
  async addPayment(
    tenant: FixtureTenant,
    options: {
      invoiceId: string;
      refundedPaymentId?: string;
      amountMinorUnits: number;
      method?: PaymentMethod;
      paidAt: Date;
      status?: PaymentRecordStatus;
    },
  ): Promise<string> {
    const { invoiceId, paidAt, refundedPaymentId } = options;
    const id = await this.insert('payment_entity', {
      invoiceId,
      recordedByStaffId: tenant.owner.id,
      refundedPaymentId: refundedPaymentId ?? null,
      tenantId: tenant.id,
      amountMinorUnits: options.amountMinorUnits,
      createdAt: paidAt,
      idempotencyKey: randomUUID(),
      method: options.method ?? PaymentMethod.CASH,
      paidAt,
      status: options.status ?? PaymentRecordStatus.COMPLETED,
      type: refundedPaymentId ? PaymentType.REFUND : PaymentType.PAYMENT,
    });
    await this.syncPaymentState(tenant, invoiceId);
    return id;
  }

  addService(
    tenant: FixtureTenant,
    name: string,
    id: string = randomUUID(),
  ): Promise<string> {
    return this.insert('service_entity', {
      id,
      tenantId: tenant.id,
      durationMinutes: 1,
      name,
    });
  }

  async addTenant(): Promise<FixtureTenant> {
    const id = await createTestTenant(this.dataSource);
    this.tenantIds.push(id);
    return { id, owner: await seedTenantAdmin(this.dataSource, undefined, id) };
  }

  // Call it from `afterAll`: it deletes every tenant this fixture made, with
  // all of their rows.
  remove(): Promise<void> {
    return removeTestTenants(this.dataSource, this.tenantIds);
  }

  private async insert(table: string, row: Row): Promise<string> {
    const columns = Object.keys(row);
    const inserted: { id: string }[] = await this.dataSource.query(
      `INSERT INTO "${table}" (${columns.map((c) => `"${c}"`).join(', ')})
       VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})
       RETURNING "id"`,
      Object.values(row),
    );
    return inserted[0].id;
  }

  private async syncPaymentState(
    tenant: FixtureTenant,
    invoiceId: string,
  ): Promise<void> {
    const [invoice]: {
      paymentStatus: InvoicePaymentStatus;
      totalMinorUnits: number;
    }[] = await this.dataSource.query(
      `SELECT "paymentStatus", "totalMinorUnits" FROM "invoice_entity"
        WHERE "id" = $1 AND "tenantId" = $2`,
      [invoiceId, tenant.id],
    );
    if (invoice.paymentStatus === InvoicePaymentStatus.VOID) return;
    const rows: PaymentRowForDerivation[] = await this.dataSource.query(
      `SELECT "type", "status", "amountMinorUnits" FROM "payment_entity"
        WHERE "invoiceId" = $1 AND "tenantId" = $2`,
      [invoiceId, tenant.id],
    );
    const derived = deriveInvoicePayment({
      currentStatus: invoice.paymentStatus,
      rows,
      totalMinorUnits: invoice.totalMinorUnits,
    });
    await this.dataSource.query(
      `UPDATE "invoice_entity"
          SET "amountPaidMinorUnits" = $3, "paymentStatus" = $4
        WHERE "id" = $1 AND "tenantId" = $2`,
      [
        invoiceId,
        tenant.id,
        derived.amountPaidMinorUnits,
        derived.paymentStatus,
      ],
    );
  }
}
