import {
  BadRequestException,
  ConflictException,
  HttpException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource, Not, QueryFailedError } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { InvoiceLineKind } from '../src/modules/billing/domain/invoice-line-kind';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceLineEntity } from '../src/modules/billing/infrastructure/persistence/invoice-line.entity';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { LaundryLogisticsService } from '../src/modules/logistics/application/services/laundry-logistics.service';
import { RawAddress } from '../src/modules/logistics/domain/laundry-logistics-address';
import { LaundryLogisticsDirection } from '../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../src/modules/logistics/domain/laundry-logistics-event-type';
import { LaundryLogisticsStatus } from '../src/modules/logistics/domain/laundry-logistics-status';
import { LaundryLogisticsEventEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics.entity';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import {
  holdLaundryOrderRowLock,
  waitForLockWaiters,
} from './helpers/row-lock-holder';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Laundry Logistics (#42 Task 10): atomicity (spec §4.7, plan decision w)
// and concurrency (spec §4.5, §4.8 fee lock, §4.10; plan decision x)
// against real Postgres, through the application services.
//
// Every group here is a characterization test (plan "Characterization
// tests"): Tasks 4–9 implemented the behavior first; each group's break run
// is recorded in the M6 record.
//
// Ordered cases hold the laundry order row (`holdLaundryOrderRowLock`),
// start call X, wait until it is queued, start call Y, wait until both are
// queued, then release: PostgreSQL grants one tuple lock first come, first
// served (#222 decision f), so X runs first.
//
// One fresh test tenant, removed by `removeTestTenants`. Writes invoices and
// laundry/logistics rows, so it holds the billing advisory lock, then the
// laundry one (plan decision u).
const D = LaundryLogisticsDirection;
const E = LaundryLogisticsEventType;
const K = InvoiceLineKind;
const O = LaundryOrderStatus;
const S = LaundryLogisticsStatus;

const ADDRESS: RawAddress = {
  accessNotes: null,
  addressLabel: 'Home',
  addressLine1: '12 Mabini St',
  addressLine2: null,
  city: 'Makati',
  postalCode: '1200',
  region: 'Metro Manila',
};

const T1 = new Date('2026-12-13T01:00:00.000Z');
const T2 = new Date('2026-12-14T06:30:00.000Z');
const FINAL_CANCELLED =
  'Laundry order is CANCELLED; its logistics legs can no longer change';
const FEE_LOCK =
  'This order has an active invoice; void it before changing a logistics fee';
const RETURN_LEG_EXISTS = 'This order already has a return delivery';
const INVOICE_EXISTS = 'An invoice already exists for this laundry order';
const FORCED_FAILURE = 'test_fail_order_update: forced order-update failure';

describe('Laundry logistics atomicity and concurrency (real Postgres)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let billingLock: BillingDbTestLock;
  let laundryLock: LaundryDbTestLock;
  let laundry: LaundryOrdersService;
  let logistics: LaundryLogisticsService;
  let invoices: InvoicesService;

  const run = randomUUID().slice(0, 8);
  let tenantId: string;
  let owner: SeededAdmin;
  let scheduler: SeededAdmin;
  let finance: SeededAdmin;
  let customerId: string;
  let serviceId: string;
  let addOnId: string;

  const as = (staff: SeededAdmin = scheduler) => ({
    actorId: staff.id,
    tenantId,
  });

  // A collection order (`AWAITING_COLLECTION`) received through the real
  // intake, with its collection leg `SCHEDULED` at T1.
  async function collectionOrder(): Promise<{
    orderId: string;
    legId: string;
  }> {
    const order = await laundry.receive({
      actorId: owner.id,
      customerId,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      collection: { address: ADDRESS, feeMinorUnits: 3000, scheduledAt: T1 },
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.COLLECTION,
    });
    const leg = await dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ laundryOrderId: order.id, direction: D.COLLECTION });
    return { legId: leg.id, orderId: order.id };
  }

  // A priced order (base PER_ITEM 3 x 500 + FLAT add-on 200), received as a
  // `DELIVERY` intake with a return leg carrying `returnFee`.
  async function pricedDeliveryOrder(returnFee: number): Promise<{
    orderId: string;
    legId: string;
  }> {
    const order = await laundry.receive({
      actorId: owner.id,
      customerId,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.DELIVERY,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
      returnDelivery: { address: ADDRESS, feeMinorUnits: returnFee },
    });
    await laundry.weigh({
      actorId: owner.id,
      orderId: order.id,
      tenantId,
      weightGrams: 3000,
    });
    await laundry.price({
      actorId: owner.id,
      baseServiceId: serviceId,
      orderId: order.id,
      tenantId,
      addOns: [{ addOnId }],
      baseQuantity: 3,
    });
    const leg = await dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ laundryOrderId: order.id });
    return { legId: leg.id, orderId: order.id };
  }

  function generate(laundryOrderId: string) {
    return invoices.generateFromOrder({
      actorId: finance.id,
      laundryOrderId,
      tenantId,
      paymentTerms: InvoicePaymentTerms.PAY_NOW,
    });
  }

  function legRow(legId: string) {
    return dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ id: legId });
  }

  function eventsOf(legId: string) {
    return dataSource
      .getRepository(LaundryLogisticsEventEntity)
      .find({ order: { sequence: 'ASC' }, where: { legId } });
  }

  async function legAuditIds(legId: string): Promise<string[]> {
    const rows = await dataSource
      .getRepository(AuditEventEntity)
      .findBy({ entityId: legId, entityType: 'laundry_logistics' });
    return rows.map((r) => r.id).sort();
  }

  function orderAuditCount(orderId: string): Promise<number> {
    return dataSource
      .getRepository(AuditEventEntity)
      .countBy({ entityId: orderId, entityType: 'laundry_order' });
  }

  async function orderStatus(orderId: string): Promise<LaundryOrderStatus> {
    return (
      await dataSource
        .getRepository(LaundryOrderEntity)
        .findOneByOrFail({ id: orderId })
    ).status;
  }

  async function counterValue(): Promise<number> {
    const rows: { lastValue: string }[] = await dataSource.query(
      `SELECT "lastValue" FROM "invoice_number_counter" WHERE "tenantId" = $1`,
      [tenantId],
    );
    return rows.length === 0 ? 0 : Number(rows[0].lastValue);
  }

  // Decision x: hold the order row, start `first`, wait until it is queued,
  // start `second`, wait until both are queued, then release.
  async function inOrder<A, B>(
    orderId: string,
    first: () => Promise<A>,
    second: () => Promise<B>,
  ): Promise<[PromiseSettledResult<A>, PromiseSettledResult<B>]> {
    const lock = await holdLaundryOrderRowLock(dataSource, orderId);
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

  // Decision w: a temporary trigger that fails exactly this order's update
  // to `RECEIVED`, the order write that follows the leg write. Dropped in
  // `finally`.
  async function withForcedOrderUpdateFailure(
    orderId: string,
    body: () => Promise<void>,
  ): Promise<void> {
    await dataSource.query(
      `CREATE OR REPLACE FUNCTION test_fail_order_update() RETURNS trigger
         LANGUAGE plpgsql AS $$
         BEGIN
           RAISE EXCEPTION '${FORCED_FAILURE}';
         END
       $$`,
    );
    await dataSource.query(
      `CREATE TRIGGER test_fail_order_update
         BEFORE UPDATE ON "laundry_order_entity"
         FOR EACH ROW
         WHEN (NEW."id" = '${orderId}' AND NEW."status" = 'RECEIVED')
         EXECUTE FUNCTION test_fail_order_update()`,
    );
    try {
      await body();
    } finally {
      await dataSource.query(
        'DROP TRIGGER IF EXISTS test_fail_order_update ON "laundry_order_entity"',
      );
      await dataSource.query(
        'DROP FUNCTION IF EXISTS test_fail_order_update()',
      );
    }
  }

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();
    dataSource = moduleRef.get(DataSource);
    billingLock = await acquireBillingDbTestLock(dataSource);
    laundryLock = await acquireLaundryDbTestLock(dataSource);
    laundry = moduleRef.get(LaundryOrdersService);
    logistics = moduleRef.get(LaundryLogisticsService);
    invoices = moduleRef.get(InvoicesService);

    tenantId = await createTestTenant(dataSource);
    owner = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantId);
    scheduler = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantId);
    finance = await seedTenantAdmin(dataSource, Role.FINANCE, tenantId);

    const service = await moduleRef.get(ServicesService).createService({
      actorId: owner.id,
      tenantId,
      durationMinutes: 1,
      name: `Race Press ${run}`,
    });
    serviceId = service.id;
    const pricing = moduleRef.get(PricingRulesService);
    await pricing.createPricingRule({
      actorId: owner.id,
      serviceId,
      tenantId,
      priceMinorUnits: 500,
      unit: PricingUnit.PER_ITEM,
    });
    const addOn = await moduleRef.get(AddOnsService).createAddOn({
      actorId: owner.id,
      tenantId,
      name: `Race Fold ${run}`,
      priceMinorUnits: 999,
    });
    addOnId = addOn.id;
    await pricing.createPricingRule({
      actorId: owner.id,
      addOnId,
      tenantId,
      priceMinorUnits: 200,
      unit: PricingUnit.FLAT,
    });
    const customers = dataSource.getRepository(CustomerEntity);
    customerId = (
      await customers.save(
        customers.create({
          tenantId,
          email: uniqueEmail('logistics-race'),
          fullName: `Race Customer ${run}`,
          notes: null,
          phone: '555-0342',
        }),
      )
    ).id;
  }, 60_000);

  afterAll(async () => {
    try {
      await dataSource.query(
        'DROP TRIGGER IF EXISTS test_fail_order_update ON "laundry_order_entity"',
      );
      await dataSource.query(
        'DROP FUNCTION IF EXISTS test_fail_order_update()',
      );
      await removeTestTenants(dataSource, [tenantId]);
    } finally {
      await laundryLock?.release();
      await billingLock?.release();
      await moduleRef.close();
    }
  });

  // Spec §4.7 "Atomicity", §7; plan decision w.
  describe('atomicity: a failed order transition rolls the leg command back', () => {
    async function expectUnchanged(
      legId: string,
      orderId: string,
      act: () => Promise<unknown>,
    ): Promise<void> {
      const before = await legRow(legId);
      const eventsBefore = (await eventsOf(legId)).length;
      const auditsBefore = await legAuditIds(legId);
      const orderAuditsBefore = await orderAuditCount(orderId);

      await withForcedOrderUpdateFailure(orderId, async () => {
        const error: unknown = await act().then(
          () => null,
          (e: unknown) => e,
        );
        // A 500-class error: the database failure, not an HTTP exception.
        expect(error).toBeInstanceOf(QueryFailedError);
        expect(error).not.toBeInstanceOf(HttpException);
        expect((error as Error).message).toBe(FORCED_FAILURE);
      });

      const after = await legRow(legId);
      expect(after).toEqual(before);
      expect(after.status).toBe(before.status);
      expect(after.completedAt).toEqual(before.completedAt);
      expect(await eventsOf(legId)).toHaveLength(eventsBefore);
      expect(await legAuditIds(legId)).toEqual(auditsBefore);
      expect(await orderAuditCount(orderId)).toBe(orderAuditsBefore);
      expect(await orderStatus(orderId)).toBe(O.AWAITING_COLLECTION);
    }

    it('A1. cancelling a collection leg: the forced order-update failure leaves the leg, its events and its audit rows unchanged, and the order AWAITING_COLLECTION', async () => {
      const { legId, orderId } = await collectionOrder();

      await expectUnchanged(legId, orderId, () =>
        logistics.cancel({ ...as(), legId, reason: 'Customer not home' }),
      );

      expect((await legRow(legId)).status).toBe(S.SCHEDULED);
    });

    it('A2. completing a collection leg: the forced order-update failure leaves the leg (status, completedAt), its events and its audit rows unchanged, and the order AWAITING_COLLECTION', async () => {
      const { legId, orderId } = await collectionOrder();
      await logistics.start({ ...as(), legId });

      await expectUnchanged(legId, orderId, () =>
        logistics.complete({ ...as(), legId }),
      );

      const leg = await legRow(legId);
      expect(leg.status).toBe(S.EN_ROUTE);
      expect(leg.completedAt).toBeNull();
    });
  });

  // Spec §4.10; plan decision x.
  describe('concurrency', () => {
    it('1a. cancel order first, then complete the collection leg: the completion is refused with the final-order message and the leg is unchanged', async () => {
      const { legId, orderId } = await collectionOrder();
      await logistics.start({ ...as(), legId });
      const before = await legRow(legId);
      const eventCount = (await eventsOf(legId)).length;

      const [cancelled, completed] = await inOrder(
        orderId,
        () => laundry.cancel({ actorId: owner.id, orderId, tenantId }),
        () => logistics.complete({ ...as(), legId }),
      );

      expect(cancelled.status).toBe('fulfilled');
      expect(completed.status).toBe('rejected');
      expect((completed as PromiseRejectedResult).reason).toEqual(
        new BadRequestException(FINAL_CANCELLED),
      );
      expect(await legRow(legId)).toEqual(before);
      expect(await eventsOf(legId)).toHaveLength(eventCount);
      expect(await orderStatus(orderId)).toBe(O.CANCELLED);
    });

    it('1b. complete the collection leg first, then cancel the order: the order is RECEIVED with a COMPLETED leg, and the cancel then succeeds; the order ends CANCELLED and the leg stays COMPLETED', async () => {
      const { legId, orderId } = await collectionOrder();
      await logistics.start({ ...as(), legId });
      const statusSeenByCancel: LaundryOrderStatus[] = [];

      const [completed, cancelled] = await inOrder(
        orderId,
        () => logistics.complete({ ...as(), legId }),
        async () => {
          const order = await laundry.cancel({
            actorId: owner.id,
            orderId,
            tenantId,
          });
          statusSeenByCancel.push(order.status);
          return order;
        },
      );

      expect(completed.status).toBe('fulfilled');
      expect(
        (completed as PromiseFulfilledResult<LaundryLogisticsEntity>).value,
      ).toMatchObject({ id: legId, status: S.COMPLETED });
      expect(cancelled.status).toBe('fulfilled');
      expect(statusSeenByCancel).toEqual([O.CANCELLED]);

      // The completion committed RECEIVED (audit `laundry_order.collected`),
      // and the cancel then moved RECEIVED → CANCELLED.
      const transitions = await dataSource
        .getRepository(AuditEventEntity)
        .find({
          order: { occurredAt: 'ASC' },
          where: {
            action: Not('laundry_order.received'),
            entityId: orderId,
            entityType: 'laundry_order',
          },
        });
      expect(transitions.map((a) => a.action)).toEqual([
        'laundry_order.collected',
        'laundry_order.cancelled',
      ]);
      expect(await orderStatus(orderId)).toBe(O.CANCELLED);
      const leg = await legRow(legId);
      expect(leg.status).toBe(S.COMPLETED);
      expect(leg.completedAt).not.toBeNull();
      expect((await eventsOf(legId)).map((e) => e.type).slice(-1)).toEqual([
        E.COMPLETED,
      ]);
    });

    it('2. fail and schedule issued together on one SCHEDULED leg (fail first): both succeed, exactly two new events FAILED then RESCHEDULED, sequences distinct and gap-free', async () => {
      const { legId, orderId } = await collectionOrder();
      const eventsBefore = await eventsOf(legId);
      expect(eventsBefore.map((e) => e.type)).toEqual([E.CREATED, E.SCHEDULED]);

      const [failed, scheduled] = await inOrder(
        orderId,
        () => logistics.fail({ ...as(), legId, reason: 'Gate locked' }),
        () => logistics.schedule({ ...as(), legId, scheduledAt: T2 }),
      );

      // A rejection is shown by its message, so a failure names its cause.
      expect(
        [failed, scheduled].map((r) =>
          r.status === 'fulfilled' ? r.status : String(r.reason),
        ),
      ).toEqual(['fulfilled', 'fulfilled']);
      const events = await eventsOf(legId);
      expect(events).toHaveLength(eventsBefore.length + 2);
      expect(events.slice(eventsBefore.length).map((e) => e.type)).toEqual([
        E.FAILED,
        E.RESCHEDULED,
      ]);
      expect(events.map((e) => e.sequence)).toEqual([1, 2, 3, 4]);
      const leg = await legRow(legId);
      expect(leg.status).toBe(S.SCHEDULED);
      expect(leg.scheduledAt).toEqual(T2);
      expect(leg.lastFailureReason).toBe('Gate locked');
    });

    it('3. two concurrent createLaundryReturnDeliveryLeg for one order: exactly one leg; the other call gets ConflictException', async () => {
      // A `DELIVERY` order with no return leg (the shape of an order
      // received before this slice).
      const order = await laundry.receive({
        actorId: owner.id,
        customerId,
        tenantId,
        actorRole: Role.TENANT_OWNER,
        fulfillmentType: LaundryFulfillmentType.PICKUP,
        intakeMethod: LaundryIntakeMethod.DROP_OFF,
      });
      await dataSource
        .getRepository(LaundryOrderEntity)
        .update(
          { id: order.id, tenantId },
          { fulfillmentType: LaundryFulfillmentType.DELIVERY },
        );
      const create = (fee: number) => () =>
        logistics.createReturnDeliveryLeg({
          ...as(),
          address: ADDRESS,
          feeMinorUnits: fee,
          laundryOrderId: order.id,
        });

      const results = await inOrder(order.id, create(4000), create(4500));

      expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
      expect((results[1] as PromiseRejectedResult).reason).toEqual(
        new ConflictException(RETURN_LEG_EXISTS),
      );
      const legs = await dataSource
        .getRepository(LaundryLogisticsEntity)
        .findBy({ laundryOrderId: order.id });
      expect(legs).toHaveLength(1);
      expect(legs[0]).toMatchObject({
        direction: D.RETURN_DELIVERY,
        feeMinorUnits: 4000,
      });
      expect(
        (results[0] as PromiseFulfilledResult<LaundryLogisticsEntity>).value.id,
      ).toBe(legs[0].id);
      expect(await eventsOf(legs[0].id)).toHaveLength(1);
    });

    it('4a. fee change first, then generation: the invoice line carries the new fee', async () => {
      const { legId, orderId } = await pricedDeliveryOrder(5000);

      const [changed, generated] = await inOrder(
        orderId,
        () => logistics.changeFee({ ...as(owner), feeMinorUnits: 6500, legId }),
        () => generate(orderId),
      );

      expect(changed.status).toBe('fulfilled');
      expect(generated.status).toBe('fulfilled');
      const invoice = (generated as PromiseFulfilledResult<InvoiceEntity>)
        .value;
      const feeLines = await dataSource
        .getRepository(InvoiceLineEntity)
        .findBy({ invoiceId: invoice.id, kind: K.RETURN_DELIVERY_FEE });
      expect(feeLines.map((l) => l.amountMinorUnits)).toEqual([6500]);
      expect(invoice.totalMinorUnits).toBe(1700 + 6500);
      expect((await legRow(legId)).feeMinorUnits).toBe(6500);
    });

    it('4b. generation first, then fee change: the fee change gets ConflictException and the invoice keeps the old fee', async () => {
      const { legId, orderId } = await pricedDeliveryOrder(5000);
      const eventCount = (await eventsOf(legId)).length;

      const [generated, changed] = await inOrder(
        orderId,
        () => generate(orderId),
        () => logistics.changeFee({ ...as(owner), feeMinorUnits: 6500, legId }),
      );

      expect(generated.status).toBe('fulfilled');
      expect(changed.status).toBe('rejected');
      expect((changed as PromiseRejectedResult).reason).toEqual(
        new ConflictException(FEE_LOCK),
      );
      const invoice = (generated as PromiseFulfilledResult<InvoiceEntity>)
        .value;
      const feeLines = await dataSource
        .getRepository(InvoiceLineEntity)
        .findBy({ invoiceId: invoice.id, kind: K.RETURN_DELIVERY_FEE });
      expect(feeLines.map((l) => l.amountMinorUnits)).toEqual([5000]);
      expect((await legRow(legId)).feeMinorUnits).toBe(5000);
      expect(await eventsOf(legId)).toHaveLength(eventCount);
    });

    it('5. two concurrent generations for one order with a fee: one active invoice with one fee line; the other call gets ConflictException', async () => {
      const { orderId } = await pricedDeliveryOrder(5000);
      await generate((await pricedDeliveryOrder(0)).orderId); // counter row exists
      const counterBefore = await counterValue();

      const results = await inOrder(
        orderId,
        () => generate(orderId),
        () => generate(orderId),
      );

      expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
      expect((results[1] as PromiseRejectedResult).reason).toEqual(
        new ConflictException(INVOICE_EXISTS),
      );
      const rows = await dataSource
        .getRepository(InvoiceEntity)
        .findBy({ laundryOrderId: orderId });
      expect(rows).toHaveLength(1);
      expect(rows[0].paymentStatus).not.toBe(InvoicePaymentStatus.VOID);
      const feeLines = await dataSource
        .getRepository(InvoiceLineEntity)
        .findBy({ invoiceId: rows[0].id, kind: K.RETURN_DELIVERY_FEE });
      expect(feeLines.map((l) => l.amountMinorUnits)).toEqual([5000]);
      expect(await counterValue()).toBe(counterBefore + 1);
    });
  });
});
