import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource, IsNull } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { PromotionApplicationService } from '../src/modules/promotions/application/services/promotion-application.service';
import { PromotionsService } from '../src/modules/promotions/application/services/promotions.service';
import { Promotion } from '../src/modules/promotions/domain/promotion';
import { PromotionDiscountType } from '../src/modules/promotions/domain/promotion-discount-type';
import { PromotionRefusalReason as R } from '../src/modules/promotions/domain/promotion-refusal-reasons';
import { AppliedPromotionEntity } from '../src/modules/promotions/infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../src/modules/promotions/infrastructure/persistence/promotion.entity';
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
  holdPromotionRowLock,
  InvoiceRowLock,
  waitForLockWaiters,
} from './helpers/row-lock-holder';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Laundry Promotions concurrency (#40 Task 10; spec §4.3 "Concurrency",
// §4.7 consequences 1–8; plan tests K1–K10), against real Postgres,
// through the application services.
//
// Every test here is a characterization test (plan "Characterization
// tests"): Tasks 6–8 implemented the locking first; each test's break run
// is recorded in the M6 record (evidence/task10/k<N>-break.txt).
//
// Ordering is by lock holders, never by timing. A test holds the order row
// (`holdLaundryOrderRowLock`) or the promotion row (`holdPromotionRowLock`),
// starts call X, waits until it is queued, starts call Y, waits until both
// are queued, then releases. PostgreSQL grants one tuple lock first come,
// first served (#222 decision f), so X runs first.
//
// Each test sets up its own test tenant, orders and promotions; `afterAll`'s
// `removeTestTenants` deletes them all. Every test asserts the final rows,
// including P1: `redemptionCount` equals the number of in-effect applied
// rows of the promotion (spec §4.7 consequence 6). Writes invoices and
// laundry rows, so it holds the billing advisory lock, then the laundry one
// (the logistics-billing order).
//
// Orders are priced at base PER_ITEM 3 x 500 + FLAT add-on 200 = 1700, the
// discount base; 10% of it is 170. Promotions start long ago (plan P14).
const ORDER_TOTAL = 1700;
const TEN_PERCENT = 1000;
const TEN_PERCENT_DISCOUNT = 170;
const LONG_AGO = new Date('2020-01-01T00:00:00.000Z');
const TEST_TIMEOUT_MS = 60_000;

interface World {
  addOnId: string;
  customerId: string;
  otherCustomerId: string;
  owner: SeededAdmin;
  serviceId: string;
  tenantId: string;
}

describe('Promotions concurrency (real Postgres; K1–K10)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let billingLock: BillingDbTestLock;
  let laundryLock: LaundryDbTestLock;
  let laundryOrders: LaundryOrdersService;
  let invoices: InvoicesService;
  let promotions: PromotionsService;
  let application: PromotionApplicationService;

  const run = randomUUID().slice(0, 8).toUpperCase();
  const tenantIds: string[] = [];
  let seq = 0;

  // A fresh tenant with an owner, a priced catalog and two customers.
  async function newWorld(): Promise<World> {
    seq += 1;
    const label = `${run}-${seq}`;
    const tenantId = await createTestTenant(dataSource);
    tenantIds.push(tenantId);
    const owner = await seedTenantAdmin(
      dataSource,
      Role.TENANT_OWNER,
      tenantId,
    );
    const serviceId = (
      await moduleRef.get(ServicesService).createService({
        actorId: owner.id,
        tenantId,
        durationMinutes: 1,
        name: `Race Promo Press ${label}`,
      })
    ).id;
    const pricing = moduleRef.get(PricingRulesService);
    await pricing.createPricingRule({
      actorId: owner.id,
      serviceId,
      tenantId,
      priceMinorUnits: 500,
      unit: PricingUnit.PER_ITEM,
    });
    const addOnId = (
      await moduleRef.get(AddOnsService).createAddOn({
        actorId: owner.id,
        tenantId,
        name: `Race Promo Fold ${label}`,
        priceMinorUnits: 999,
      })
    ).id;
    await pricing.createPricingRule({
      actorId: owner.id,
      addOnId,
      tenantId,
      priceMinorUnits: 200,
      unit: PricingUnit.FLAT,
    });
    const customers = dataSource.getRepository(CustomerEntity);
    const customer = async (name: string): Promise<string> =>
      (
        await customers.save(
          customers.create({
            tenantId,
            email: uniqueEmail('promotions-race'),
            fullName: `${name} ${label}`,
            notes: null,
            phone: '555-0410',
          }),
        )
      ).id;
    return {
      addOnId,
      customerId: await customer('Race Customer'),
      otherCustomerId: await customer('Race Other Customer'),
      serviceId,
      tenantId,
      owner,
    };
  }

  // A PRICED order of ORDER_TOTAL with no fee, no promotion and no
  // invoice: changeable (spec §3).
  async function pricedOrder(
    w: World,
    customerId: string = w.customerId,
  ): Promise<string> {
    const order = await laundryOrders.receive({
      actorId: w.owner.id,
      customerId,
      tenantId: w.tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    await laundryOrders.weigh({
      actorId: w.owner.id,
      orderId: order.id,
      tenantId: w.tenantId,
      weightGrams: 3000,
    });
    await laundryOrders.price({
      actorId: w.owner.id,
      baseServiceId: w.serviceId,
      orderId: order.id,
      tenantId: w.tenantId,
      addOns: [{ addOnId: w.addOnId }],
      baseQuantity: 3,
    });
    return order.id;
  }

  // A 10% promotion, started long ago. Code-less unless a code is given.
  function createPromotion(
    w: World,
    fields: {
      code?: string;
      endsAt?: Date;
      nameSuffix?: string;
      perCustomerLimit?: number;
      usageLimit?: number;
    } = {},
  ): Promise<Promotion> {
    return promotions.createPromotion({
      actorId: w.owner.id,
      tenantId: w.tenantId,
      code: fields.code ?? null,
      discountType: PromotionDiscountType.PERCENTAGE,
      discountValue: TEN_PERCENT,
      endsAt: fields.endsAt ?? null,
      name: `Race Promo ${run} ${seq}${fields.nameSuffix ?? ''}`,
      perCustomerLimit: fields.perCustomerLimit ?? null,
      startsAt: LONG_AGO,
      usageLimit: fields.usageLimit ?? null,
    });
  }

  // By code when the promotion has one (rule 3), otherwise by selection.
  function apply(
    w: World,
    laundryOrderId: string,
    promotion: { code: string | null; id: string },
  ) {
    return application.applyPromotionToLaundryOrder({
      actorId: w.owner.id,
      laundryOrderId,
      tenantId: w.tenantId,
      ...(promotion.code === null
        ? { promotionId: promotion.id }
        : { code: promotion.code }),
    });
  }

  function applyByCode(w: World, laundryOrderId: string, code: string) {
    return application.applyPromotionToLaundryOrder({
      actorId: w.owner.id,
      laundryOrderId,
      tenantId: w.tenantId,
      code,
    });
  }

  function remove(w: World, laundryOrderId: string) {
    return application.removePromotionFromLaundryOrder({
      actorId: w.owner.id,
      laundryOrderId,
      tenantId: w.tenantId,
    });
  }

  function generate(w: World, laundryOrderId: string) {
    return invoices.generateFromOrder({
      actorId: w.owner.id,
      laundryOrderId,
      tenantId: w.tenantId,
      paymentTerms: InvoicePaymentTerms.PAY_NOW,
    });
  }

  // Hold the lock, start `first`, wait until it is queued, start `second`,
  // wait until both are queued, then release. Each call is settled as soon
  // as it starts, so a call that fails while the test is still waiting is
  // never an unhandled rejection.
  async function inOrder<A, B>(
    hold: () => Promise<InvoiceRowLock>,
    first: () => Promise<A>,
    second: () => Promise<B>,
  ): Promise<[PromiseSettledResult<A>, PromiseSettledResult<B>]> {
    const settle = <T>(call: () => Promise<T>) =>
      Promise.allSettled([call()]).then(([r]) => r);
    const lock = await hold();
    let x: Promise<PromiseSettledResult<A>> | undefined;
    let y: Promise<PromiseSettledResult<B>> | undefined;
    try {
      x = settle(first);
      await waitForLockWaiters(dataSource, 1);
      y = settle(second);
      await waitForLockWaiters(dataSource, 2);
    } finally {
      await lock.release();
      // Let a started call finish before a failure propagates.
      await Promise.all([x, y]);
    }
    if (x === undefined || y === undefined) {
      throw new Error('inOrder: both calls must have started');
    }
    return Promise.all([x, y]);
  }

  const onOrder = (orderId: string) => () =>
    holdLaundryOrderRowLock(dataSource, orderId);
  const onPromotion = (promotionId: string) => () =>
    holdPromotionRowLock(dataSource, promotionId);

  function expectFulfilled<T>(result: PromiseSettledResult<T>): T {
    if (result.status !== 'fulfilled') {
      throw new Error(
        `Expected success, got ${String((result.reason as Error)?.message ?? result.reason)}`,
      );
    }
    return result.value;
  }

  // A refusal with its #272 reason (`badRequestWithReason`).
  function expectRefused(
    result: PromiseSettledResult<unknown>,
    reason: R,
  ): void {
    expect(result.status).toBe('rejected');
    const error = (result as PromiseRejectedResult).reason as unknown;
    expect(error).toBeInstanceOf(BadRequestException);
    expect(
      ((error as BadRequestException).getResponse() as { reason?: string })
        .reason,
    ).toBe(reason);
  }

  async function storedPromotion(
    w: World,
    id: string,
  ): Promise<PromotionEntity> {
    return dataSource
      .getRepository(PromotionEntity)
      .findOneByOrFail({ id, tenantId: w.tenantId });
  }

  // P1 (spec §4.7 consequence 6): the stored counter equals the in-effect
  // applied rows of the promotion, and both equal `expected`.
  async function expectUses(
    w: World,
    promotionId: string,
    expected: number,
  ): Promise<void> {
    const { redemptionCount } = await storedPromotion(w, promotionId);
    const inEffect = await dataSource
      .getRepository(AppliedPromotionEntity)
      .countBy({ promotionId, tenantId: w.tenantId, removedAt: IsNull() });
    expect({ inEffect, redemptionCount }).toEqual({
      inEffect: expected,
      redemptionCount: expected,
    });
  }

  function inEffectOn(
    w: World,
    laundryOrderId: string,
  ): Promise<AppliedPromotionEntity[]> {
    return dataSource.getRepository(AppliedPromotionEntity).findBy({
      laundryOrderId,
      tenantId: w.tenantId,
      removedAt: IsNull(),
    });
  }

  function invoicesOf(
    w: World,
    laundryOrderId: string,
  ): Promise<InvoiceEntity[]> {
    return dataSource
      .getRepository(InvoiceEntity)
      .findBy({ laundryOrderId, tenantId: w.tenantId });
  }

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();
    dataSource = moduleRef.get(DataSource);
    billingLock = await acquireBillingDbTestLock(dataSource);
    laundryLock = await acquireLaundryDbTestLock(dataSource);
    laundryOrders = moduleRef.get(LaundryOrdersService);
    invoices = moduleRef.get(InvoicesService);
    promotions = moduleRef.get(PromotionsService);
    application = moduleRef.get(PromotionApplicationService);
  }, TEST_TIMEOUT_MS);

  afterAll(async () => {
    try {
      if (tenantIds.length > 0) {
        await removeTestTenants(dataSource, tenantIds);
      }
    } finally {
      await laundryLock?.release();
      await billingLock?.release();
      await moduleRef.close();
    }
  });

  // §4.7 consequence 1.
  it(
    'K1. two applies of one promotion with one use left, on two orders: exactly one succeeds, the other is PROMOTION_USAGE_LIMIT_REACHED, and the count stays at the limit',
    async () => {
      const w = await newWorld();
      const first = await pricedOrder(w);
      const second = await pricedOrder(w, w.otherCustomerId);
      const promotion = await createPromotion(w, { usageLimit: 1 });

      const [a, b] = await inOrder(
        onPromotion(promotion.id),
        () => apply(w, first, promotion),
        () => apply(w, second, promotion),
      );

      expect(expectFulfilled(a).laundryOrderId).toBe(first);
      expectRefused(b, R.PROMOTION_USAGE_LIMIT_REACHED);
      expect(await inEffectOn(w, first)).toHaveLength(1);
      expect(await inEffectOn(w, second)).toHaveLength(0);
      await expectUses(w, promotion.id, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 2.
  it(
    'K2. two applies of one promotion with one customer use left, on two orders of that customer: exactly one succeeds, the other is PROMOTION_CUSTOMER_LIMIT_REACHED',
    async () => {
      const w = await newWorld();
      const first = await pricedOrder(w);
      const second = await pricedOrder(w);
      const promotion = await createPromotion(w, { perCustomerLimit: 1 });

      const [a, b] = await inOrder(
        onPromotion(promotion.id),
        () => apply(w, first, promotion),
        () => apply(w, second, promotion),
      );

      expect(expectFulfilled(a).laundryOrderId).toBe(first);
      expectRefused(b, R.PROMOTION_CUSTOMER_LIMIT_REACHED);
      expect(await inEffectOn(w, first)).toHaveLength(1);
      expect(await inEffectOn(w, second)).toHaveLength(0);
      await expectUses(w, promotion.id, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 3, A2. Two different promotions, so the promotion lock
  // cannot serialize them: only the order lock does.
  it(
    'K3. two applies of two different promotions to one order: exactly one succeeds, the other is ORDER_HAS_PROMOTION',
    async () => {
      const w = await newWorld();
      const order = await pricedOrder(w);
      const p = await createPromotion(w, { nameSuffix: ' P' });
      const q = await createPromotion(w, { nameSuffix: ' Q' });

      const [a, b] = await inOrder(
        onOrder(order),
        () => apply(w, order, p),
        () => apply(w, order, q),
      );

      expect(expectFulfilled(a).promotionId).toBe(p.id);
      expectRefused(b, R.ORDER_HAS_PROMOTION);
      const rows = await inEffectOn(w, order);
      expect(rows.map((row) => row.promotionId)).toEqual([p.id]);
      await expectUses(w, p.id, 1);
      await expectUses(w, q.id, 0);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 4, generation first.
  it(
    'K4a. generation queued before an apply: the apply is ORDER_HAS_ACTIVE_INVOICE and the invoice has no discount',
    async () => {
      const w = await newWorld();
      const order = await pricedOrder(w);
      const promotion = await createPromotion(w);

      const [g, a] = await inOrder(
        onOrder(order),
        () => generate(w, order),
        () => apply(w, order, promotion),
      );

      const invoice = expectFulfilled(g);
      expectRefused(a, R.ORDER_HAS_ACTIVE_INVOICE);
      expect(await inEffectOn(w, order)).toHaveLength(0);
      const stored = await invoicesOf(w, order);
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({
        id: invoice.id,
        appliedPromotionId: null,
        discountDescription: null,
        discountMinorUnits: 0,
        totalMinorUnits: ORDER_TOTAL,
      });
      await expectUses(w, promotion.id, 0);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 4, apply first. The apply-first ordering is also
  // enforced by the composite foreign key's `FOR KEY SHARE` on the order
  // (the applied row references it), so "apply skips the order lock" cannot
  // fail this test. The break that does fail it is "generation reads the
  // discount before the order lock".
  it(
    'K4b. an apply queued before generation: the invoice carries the applied discount',
    async () => {
      const w = await newWorld();
      const order = await pricedOrder(w);
      const promotion = await createPromotion(w);

      const [a, g] = await inOrder(
        onOrder(order),
        () => apply(w, order, promotion),
        () => generate(w, order),
      );

      const applied = expectFulfilled(a);
      const invoice = expectFulfilled(g);
      const stored = await invoicesOf(w, order);
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({
        id: invoice.id,
        appliedPromotionId: applied.id,
        discountMinorUnits: TEN_PERCENT_DISCOUNT,
        totalMinorUnits: ORDER_TOTAL - TEN_PERCENT_DISCOUNT,
      });
      expect(await inEffectOn(w, order)).toHaveLength(1);
      await expectUses(w, promotion.id, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 5, removal first: it frees the use for the apply.
  it(
    'K5a. a removal queued before an apply elsewhere at the limit: both succeed, and the use moves to the other order',
    async () => {
      const w = await newWorld();
      const held = await pricedOrder(w);
      const other = await pricedOrder(w, w.otherCustomerId);
      const promotion = await createPromotion(w, { usageLimit: 1 });
      await apply(w, held, promotion);
      await expectUses(w, promotion.id, 1);

      const [r, a] = await inOrder(
        onPromotion(promotion.id),
        () => remove(w, held),
        () => apply(w, other, promotion),
      );

      expect(expectFulfilled(r).laundryOrderId).toBe(held);
      expect(expectFulfilled(a).laundryOrderId).toBe(other);
      expect(await inEffectOn(w, held)).toHaveLength(0);
      expect(await inEffectOn(w, other)).toHaveLength(1);
      await expectUses(w, promotion.id, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 5, apply first: the use is not yet free.
  it(
    'K5b. an apply at the limit queued before a removal elsewhere: the apply is PROMOTION_USAGE_LIMIT_REACHED and the removal succeeds',
    async () => {
      const w = await newWorld();
      const held = await pricedOrder(w);
      const other = await pricedOrder(w, w.otherCustomerId);
      const promotion = await createPromotion(w, { usageLimit: 1 });
      await apply(w, held, promotion);
      await expectUses(w, promotion.id, 1);

      const [a, r] = await inOrder(
        onPromotion(promotion.id),
        () => apply(w, other, promotion),
        () => remove(w, held),
      );

      expectRefused(a, R.PROMOTION_USAGE_LIMIT_REACHED);
      expect(expectFulfilled(r).laundryOrderId).toBe(held);
      expect(await inEffectOn(w, held)).toHaveLength(0);
      expect(await inEffectOn(w, other)).toHaveLength(0);
      await expectUses(w, promotion.id, 0);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 6 (P1): the counter moves only with an applied row, in
  // the same transaction. A refused apply leaves it as it was.
  it(
    'K6. P1 holds after a race and after refused applies: the count equals the in-effect rows',
    async () => {
      const w = await newWorld();
      const first = await pricedOrder(w);
      const second = await pricedOrder(w, w.otherCustomerId);
      const promotion = await createPromotion(w, { usageLimit: 1 });

      const [a, b] = await inOrder(
        onPromotion(promotion.id),
        () => apply(w, first, promotion),
        () => apply(w, second, promotion),
      );
      expectFulfilled(a);
      expectRefused(b, R.PROMOTION_USAGE_LIMIT_REACHED);
      await expectUses(w, promotion.id, 1);

      // Refused again, by the limit and by one promotion per order.
      const [limit, perOrder] = await Promise.allSettled([
        apply(w, second, promotion),
        apply(w, first, promotion),
      ]);
      expectRefused(limit, R.PROMOTION_USAGE_LIMIT_REACHED);
      expectRefused(perOrder, R.ORDER_HAS_PROMOTION);
      await expectUses(w, promotion.id, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 7, generation first.
  it(
    'K7a. generation queued before a removal: the removal is ORDER_HAS_ACTIVE_INVOICE and the invoice carries the discount',
    async () => {
      const w = await newWorld();
      const order = await pricedOrder(w);
      const promotion = await createPromotion(w);
      const applied = await apply(w, order, promotion);

      const [g, r] = await inOrder(
        onOrder(order),
        () => generate(w, order),
        () => remove(w, order),
      );

      const invoice = expectFulfilled(g);
      expectRefused(r, R.ORDER_HAS_ACTIVE_INVOICE);
      expect(await inEffectOn(w, order)).toHaveLength(1);
      const stored = await invoicesOf(w, order);
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({
        id: invoice.id,
        appliedPromotionId: applied.id,
        discountMinorUnits: TEN_PERCENT_DISCOUNT,
        totalMinorUnits: ORDER_TOTAL - TEN_PERCENT_DISCOUNT,
      });
      await expectUses(w, promotion.id, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 7, removal first.
  it(
    'K7b. a removal queued before generation: the invoice has no discount',
    async () => {
      const w = await newWorld();
      const order = await pricedOrder(w);
      const promotion = await createPromotion(w);
      await apply(w, order, promotion);

      const [r, g] = await inOrder(
        onOrder(order),
        () => remove(w, order),
        () => generate(w, order),
      );

      expectFulfilled(r);
      const invoice = expectFulfilled(g);
      expect(await inEffectOn(w, order)).toHaveLength(0);
      const stored = await invoicesOf(w, order);
      expect(stored).toHaveLength(1);
      expect(stored[0]).toMatchObject({
        id: invoice.id,
        appliedPromotionId: null,
        discountDescription: null,
        discountMinorUnits: 0,
        totalMinorUnits: ORDER_TOTAL,
      });
      await expectUses(w, promotion.id, 0);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 consequence 8, §4.3: the apply is judged entirely by the new terms.
  it(
    'K8. an update lowering the limit queued before an apply: the apply is PROMOTION_USAGE_LIMIT_REACHED and the count is unchanged',
    async () => {
      const w = await newWorld();
      const used = await pricedOrder(w);
      const order = await pricedOrder(w, w.otherCustomerId);
      const promotion = await createPromotion(w, { usageLimit: 5 });
      await apply(w, used, promotion);
      await expectUses(w, promotion.id, 1);

      const [u, a] = await inOrder(
        onPromotion(promotion.id),
        () =>
          promotions.updatePromotion({
            id: promotion.id,
            actorId: w.owner.id,
            tenantId: w.tenantId,
            usageLimit: 1,
          }),
        () => apply(w, order, promotion),
      );

      expect(expectFulfilled(u).usageLimit).toBe(1);
      expectRefused(a, R.PROMOTION_USAGE_LIMIT_REACHED);
      expect(await inEffectOn(w, order)).toHaveLength(0);
      expect((await storedPromotion(w, promotion.id)).usageLimit).toBe(1);
      await expectUses(w, promotion.id, 1);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.7 "Locks": by code, the promotion is found and locked together, so a
  // concurrently edited code is judged as committed.
  it(
    'K9. a code edit queued before an apply by the old code: the apply is PROMOTION_CODE_UNKNOWN and nothing is applied',
    async () => {
      const w = await newWorld();
      const order = await pricedOrder(w);
      const oldCode = `KOLD${run}`;
      const newCode = `KNEW${run}`;
      const promotion = await createPromotion(w, { code: oldCode });

      const [u, a] = await inOrder(
        onPromotion(promotion.id),
        () =>
          promotions.updatePromotion({
            id: promotion.id,
            actorId: w.owner.id,
            tenantId: w.tenantId,
            code: newCode,
          }),
        () => applyByCode(w, order, oldCode),
      );

      expect(expectFulfilled(u).code).toBe(newCode);
      expectRefused(a, R.PROMOTION_CODE_UNKNOWN);
      expect(await inEffectOn(w, order)).toHaveLength(0);
      expect((await storedPromotion(w, promotion.id)).code).toBe(newCode);
      await expectUses(w, promotion.id, 0);
    },
    TEST_TIMEOUT_MS,
  );

  // §4.3 "Concurrency": the combined row is validated after the lock.
  it(
    'K10. two partial updates that would cross startsAt and endsAt: the first commits, the second is the validation 400, and endsAt stays after startsAt',
    async () => {
      const w = await newWorld();
      const startsLater = new Date('2029-01-01T00:00:00.000Z');
      const originalEnd = new Date('2030-01-01T00:00:00.000Z');
      const endsEarlier = new Date('2025-01-01T00:00:00.000Z');
      const promotion = await createPromotion(w, { endsAt: originalEnd });

      const [first, second] = await inOrder(
        onPromotion(promotion.id),
        () =>
          promotions.updatePromotion({
            id: promotion.id,
            actorId: w.owner.id,
            tenantId: w.tenantId,
            startsAt: startsLater,
          }),
        () =>
          promotions.updatePromotion({
            id: promotion.id,
            actorId: w.owner.id,
            tenantId: w.tenantId,
            endsAt: endsEarlier,
          }),
      );

      expect(expectFulfilled(first).startsAt).toEqual(startsLater);
      // The plain validation 400 (§4.10): the message array, no reason.
      expect(second.status).toBe('rejected');
      const error = (second as PromiseRejectedResult).reason as unknown;
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getResponse()).toMatchObject({
        message: ['endsAt must be later than startsAt'],
        statusCode: 400,
      });
      expect(
        (error as BadRequestException).getResponse() as { reason?: string },
      ).not.toHaveProperty('reason');

      const stored = await storedPromotion(w, promotion.id);
      expect(stored.startsAt).toEqual(startsLater);
      expect(stored.endsAt).toEqual(originalEnd);
      expect((stored.endsAt as Date).getTime()).toBeGreaterThan(
        stored.startsAt.getTime(),
      );
      await expectUses(w, promotion.id, 0);
    },
    TEST_TIMEOUT_MS,
  );
});
