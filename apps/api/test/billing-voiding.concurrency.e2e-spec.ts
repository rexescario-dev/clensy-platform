import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { InvoiceLineEntity } from '../src/modules/billing/infrastructure/persistence/invoice-line.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { PaymentsService } from '../src/modules/payments/application/services/payments.service';
import { PaymentMethod } from '../src/modules/payments/domain/payment-method';
import { PaymentEntity } from '../src/modules/payments/infrastructure/persistence/payment.entity';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  holdInvoiceNumberCounterLock,
  holdInvoiceRowLock,
  waitForLockWaiters,
} from './helpers/row-lock-holder';
import {
  createTestTenant,
  removeTestTenants,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Voiding under concurrency (#222; Invoice Voiding spec §4.6 guarantees 1–6,
// §7) against the real database through the application services. Ordered
// cases use a test-held invoice row lock (planning decision f): the test
// holds `FOR UPDATE` on the invoice, starts call X and waits until it is
// queued, starts call Y and waits until both are queued, then releases.
// PostgreSQL grants a tuple lock to its waiters first come, first served, so
// X runs before Y. Holds the billing advisory lock.
describe('Invoice voiding concurrency (real Postgres)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let dbLock: BillingDbTestLock;
  let invoices: InvoicesService;
  let payments: PaymentsService;
  let laundryOrders: LaundryOrdersService;
  let tenantId: string;
  let actorId: string;
  let fixture: { addOnId: string; customerId: string; serviceId: string };

  const B3_MESSAGE =
    'Payments cannot be recorded or refunded on a void invoice.';

  async function freshInvoice(): Promise<{
    invoiceId: string;
    orderId: string;
  }> {
    const order = await laundryOrders.receive({
      actorId,
      customerId: fixture.customerId,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    await laundryOrders.weigh({
      actorId,
      orderId: order.id,
      tenantId,
      weightGrams: 3000,
    });
    await laundryOrders.price({
      actorId,
      baseServiceId: fixture.serviceId,
      orderId: order.id,
      tenantId,
      addOns: [{ addOnId: fixture.addOnId }],
      baseQuantity: 3,
    });
    const invoice = await generate(order.id);
    return { invoiceId: invoice.id, orderId: order.id };
  }

  function generate(laundryOrderId: string) {
    return invoices.generateFromOrder({
      actorId,
      laundryOrderId,
      tenantId,
      paymentTerms: InvoicePaymentTerms.PAY_NOW,
    });
  }

  function voidInvoice(invoiceId: string) {
    return invoices.voidInvoice({
      actorId,
      invoiceId,
      tenantId,
      reason: 'Concurrency',
    });
  }

  function recordPayment(invoiceId: string, amountMinorUnits: number) {
    return payments.record({
      actorId,
      invoiceId,
      tenantId,
      amountMinorUnits,
      idempotencyKey: randomUUID(),
      method: PaymentMethod.CASH,
    });
  }

  function invoiceRow(id: string): Promise<InvoiceEntity> {
    return dataSource.getRepository(InvoiceEntity).findOneByOrFail({ id });
  }

  function voidedAudits(invoiceId: string): Promise<number> {
    return dataSource
      .getRepository(AuditEventEntity)
      .countBy({ action: 'invoice.voided', entityId: invoiceId });
  }

  async function counterValue(): Promise<number> {
    const rows: { lastValue: string }[] = await dataSource.query(
      `SELECT "lastValue" FROM "invoice_number_counter" WHERE "tenantId" = $1`,
      [tenantId],
    );
    return Number(rows[0]?.lastValue ?? 0);
  }

  // Starts `first`, waits until it is queued on the held row lock, starts
  // `second`, waits until both are queued, then releases the lock.
  async function inOrder<A, B>(
    invoiceId: string,
    first: () => Promise<A>,
    second: () => Promise<B>,
  ): Promise<[PromiseSettledResult<A>, PromiseSettledResult<B>]> {
    const lock = await holdInvoiceRowLock(dataSource, invoiceId);
    let x: Promise<A> | undefined;
    let y: Promise<B> | undefined;
    try {
      x = first();
      await waitForLockWaiters(dataSource, 1);
      y = second();
      await waitForLockWaiters(dataSource, 2);
    } finally {
      await lock.release();
    }
    return Promise.all([
      Promise.allSettled([x]).then(([r]) => r),
      Promise.allSettled([y]).then(([r]) => r),
    ]);
  }

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();
    dataSource = moduleRef.get(DataSource);
    invoices = moduleRef.get(InvoicesService);
    payments = moduleRef.get(PaymentsService);
    laundryOrders = moduleRef.get(LaundryOrdersService);
    dbLock = await acquireBillingDbTestLock(dataSource);

    tenantId = await createTestTenant(dataSource);
    actorId = (await seedTenantAdmin(dataSource, Role.FINANCE, tenantId)).id;
    const run = randomUUID().slice(0, 8);
    const service = await moduleRef.get(ServicesService).createService({
      actorId,
      tenantId,
      durationMinutes: 1,
      name: `Void Race Press ${run}`,
    });
    const pricingRules = moduleRef.get(PricingRulesService);
    await pricingRules.createPricingRule({
      actorId,
      serviceId: service.id,
      tenantId,
      priceMinorUnits: 500,
      unit: PricingUnit.PER_ITEM,
    });
    const addOn = await moduleRef.get(AddOnsService).createAddOn({
      actorId,
      tenantId,
      name: `Void Race Fold ${run}`,
      priceMinorUnits: 999,
    });
    await pricingRules.createPricingRule({
      actorId,
      addOnId: addOn.id,
      tenantId,
      priceMinorUnits: 200,
      unit: PricingUnit.FLAT,
    });
    const customers = dataSource.getRepository(CustomerEntity);
    const customer = await customers.save(
      customers.create({
        tenantId,
        email: uniqueEmail('voiding-race'),
        fullName: `Void Race Customer ${run}`,
        notes: null,
        phone: '555-0222',
      }),
    );
    fixture = {
      addOnId: addOn.id,
      customerId: customer.id,
      serviceId: service.id,
    };
  }, 60_000);

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, [tenantId]);
    } finally {
      await dbLock?.release();
      await moduleRef.close();
    }
  });

  it('1. payment then void: the payment commits; the void is refused with the amount held and writes nothing', async () => {
    const { invoiceId } = await freshInvoice();

    const [payment, voided] = await inOrder(
      invoiceId,
      () => recordPayment(invoiceId, 100),
      () => voidInvoice(invoiceId),
    );

    expect(payment.status).toBe('fulfilled');
    expect(voided.status).toBe('rejected');
    const reason = (voided as PromiseRejectedResult).reason as Error;
    expect(reason).toBeInstanceOf(BadRequestException);
    expect(reason.message).toContain('₱1.00');
    const row = await invoiceRow(invoiceId);
    expect(row.paymentStatus).toBe(InvoicePaymentStatus.PARTIALLY_PAID);
    expect(row.voidedAt).toBeNull();
    expect(await voidedAudits(invoiceId)).toBe(0);
  }, 30_000);

  it('2. void then payment: the void commits; the payment is refused by #39 B3 and writes nothing', async () => {
    const { invoiceId } = await freshInvoice();

    const [voided, payment] = await inOrder(
      invoiceId,
      () => voidInvoice(invoiceId),
      () => recordPayment(invoiceId, 100),
    );

    expect(voided.status).toBe('fulfilled');
    expect(payment.status).toBe('rejected');
    expect(((payment as PromiseRejectedResult).reason as Error).message).toBe(
      B3_MESSAGE,
    );
    expect(
      await dataSource.getRepository(PaymentEntity).countBy({ invoiceId }),
    ).toBe(0);
    expect((await invoiceRow(invoiceId)).paymentStatus).toBe(
      InvoicePaymentStatus.VOID,
    );
  }, 30_000);

  it('3. two voids: exactly one commits; the other is "already void"; one audit event', async () => {
    const { invoiceId } = await freshInvoice();

    const results = await inOrder(
      invoiceId,
      () => voidInvoice(invoiceId),
      () => voidInvoice(invoiceId),
    );

    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    const rejected = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect((rejected.reason as Error).message).toBe('Invoice is already void');
    expect(await voidedAudits(invoiceId)).toBe(1);
  }, 30_000);

  it('4. two replacement generations: one wins, linked to the void invoice; the other conflicts and consumes no number', async () => {
    const { invoiceId: voidId, orderId } = await freshInvoice();
    await voidInvoice(voidId);
    const counterBefore = await counterValue();

    const results = await Promise.allSettled([
      generate(orderId),
      generate(orderId),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    const rejected = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(ConflictException);

    const rows = await dataSource
      .getRepository(InvoiceEntity)
      .findBy({ laundryOrderId: orderId });
    expect(rows).toHaveLength(2);
    const active = rows.filter(
      (r) => r.paymentStatus !== InvoicePaymentStatus.VOID,
    );
    expect(active).toHaveLength(1);
    expect(active[0].replacesInvoiceId).toBe(voidId);

    const lines = await dataSource
      .getRepository(InvoiceLineEntity)
      .findBy(rows.map((r) => ({ invoiceId: r.id })));
    expect(lines.map((l) => l.invoiceId).sort()).toEqual(
      [voidId, voidId, active[0].id, active[0].id].sort(),
    );
    const generated = await dataSource
      .getRepository(AuditEventEntity)
      .findBy({ action: 'invoice.generated', entityId: active[0].id });
    expect(generated).toHaveLength(1);
    expect(await counterValue()).toBe(counterBefore + 1);
  }, 30_000);

  it('5. a void still queued on the lock: generation conflicts; once the void commits, generation links to it', async () => {
    const { invoiceId: p, orderId } = await freshInvoice();

    const lock = await holdInvoiceRowLock(dataSource, p);
    let voiding: Promise<unknown> | undefined;
    try {
      voiding = voidInvoice(p);
      await waitForLockWaiters(dataSource, 1);
      await expect(generate(orderId)).rejects.toBeInstanceOf(ConflictException);
    } finally {
      await lock.release();
    }
    await voiding;

    const replacement = await generate(orderId);
    expect(replacement.replacesInvoiceId).toBe(p);
    // Guarantee 6: no invoice after P was created unlinked while P was an
    // unreplaced void invoice.
    const rows = await dataSource
      .getRepository(InvoiceEntity)
      .findBy({ laundryOrderId: orderId });
    expect(rows).toHaveLength(2);
    expect(
      rows.filter((r) => r.id !== p).map((r) => r.replacesInvoiceId),
    ).toEqual([p]);
  }, 30_000);

  // #222 M7 observation 6: case 4 cannot show which check refused the loser.
  // Here both generations are held on the tenant's counter row, which
  // generation reaches only after both "no active invoice" checks and the
  // predecessor read. Both therefore pass every check, and the loser can only
  // be refused by a unique index on insert (spec §4.6 guarantee 4).
  it('6. two replacement generations past every check: the loser is refused by the unique index as a conflict', async () => {
    const { invoiceId: voidId, orderId } = await freshInvoice();
    await voidInvoice(voidId);
    const counterBefore = await counterValue();

    const lock = await holdInvoiceNumberCounterLock(dataSource, tenantId);
    let x: Promise<unknown> | undefined;
    let y: Promise<unknown> | undefined;
    try {
      x = generate(orderId);
      y = generate(orderId);
      await waitForLockWaiters(dataSource, 2);
    } finally {
      await lock.release();
    }
    const results = await Promise.allSettled([x, y]);

    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    const rejected = results.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(rejected.reason).toBeInstanceOf(ConflictException);

    const rows = await dataSource
      .getRepository(InvoiceEntity)
      .findBy({ laundryOrderId: orderId });
    const active = rows.filter(
      (r) => r.paymentStatus !== InvoicePaymentStatus.VOID,
    );
    expect(rows).toHaveLength(2);
    expect(active).toHaveLength(1);
    expect(active[0].replacesInvoiceId).toBe(voidId);
    // The loser's counter increment rolled back with it.
    expect(await counterValue()).toBe(counterBefore + 1);
  }, 30_000);
});
