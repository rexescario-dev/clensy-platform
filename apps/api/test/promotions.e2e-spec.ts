import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AdminUserEntity } from '../src/modules/admins/infrastructure/persistence/admin-user.entity';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { PROMOTION_APPLY_CODE_MAX_LENGTH } from '../src/modules/promotions/domain/promotion-fields';
import { AppliedPromotionEntity } from '../src/modules/promotions/infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../src/modules/promotions/infrastructure/persistence/promotion.entity';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import {
  APPLIED_PROMOTION,
  APPLY_PROMOTION,
  CREATE_PROMOTION,
  dataOf,
  DEACTIVATE_PROMOTION,
  errorOf,
  gql,
  login,
  LONG_AGO,
  pricedOrder,
  PROMOTION,
  PROMOTION_ORDER_TOTAL,
  PromotionTenant,
  PROMOTIONS,
  REACTIVATE_PROMOTION,
  REMOVE_PROMOTION,
  SELECTABLE_PROMOTIONS,
  setUpPromotionTenant,
  TENANT_ROLES,
  UPDATE_PROMOTION,
} from './helpers/promotion-tenant';
import {
  removeTestTenants,
  SeededAdmin,
  seedSuperAdmin,
} from './helpers/seed-tenant-admin';

// Laundry promotions over real HTTP GraphQL (#40 plan Task 9; Laundry
// Promotions spec §4.3, §4.5–§4.7, §4.9–§4.11): E1–E3, E5, E6 and A1.
// E4 and E7 (invoices) are in `promotions-billing.e2e-spec.ts`, A2 in
// `promotions.tenant-isolation.e2e-spec.ts`, A3 in `malformed-ids`.
//
// Two fresh test tenants (B only owns promotions for E1 and E5); `afterAll`
// removes both. Holds the billing lock, then the laundry lock: it generates
// invoices and writes laundry orders. Promotions are dated clearly in the
// past or future (plan P14). Every order is priced at 1,700 and 3,000 g on
// the tenant's `serviceId`.
const FAR_FUTURE = '2099-01-01T00:00:00.000Z';
const ENDED_AT = '2021-01-01T00:00:00.000Z';
const GENERATE = `mutation($i: GenerateInvoiceFromOrderInput!){ generateInvoiceFromOrder(input:$i){ id discountMinorUnits } }`;
const CANCEL = `mutation($i: LaundryOrderRefInput!){ cancelLaundryOrder(input:$i){ id status } }`;

interface PromotionNode {
  id: string;
  code: string | null;
  derivedState: string;
  name: string;
  redemptionCount: number;
  status: string;
}

interface AppliedNode {
  id: string;
  discountMinorUnits: number;
  promotionId: string;
  removedAt: string | null;
}

describe('Laundry promotions over GraphQL (e2e; E1–E3, E5, E6, A1)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let billingLock: BillingDbTestLock;
  let laundryLock: LaundryDbTestLock;
  let a: PromotionTenant;
  let b: PromotionTenant;
  let superAdmin: SeededAdmin;
  let superAdminCookie: string;
  const run = randomUUID().slice(0, 8).toUpperCase();
  let sequence = 0;

  function next(): number {
    sequence += 1;
    return sequence;
  }

  function code(): string {
    return `P${run}-${next()}`;
  }

  function call(
    query: string,
    variables: Record<string, unknown> = {},
    role: Role = Role.TENANT_OWNER,
    tenant: PromotionTenant = a,
  ): Promise<request.Response> {
    const cookie =
      role === Role.SUPER_ADMIN ? superAdminCookie : tenant.cookies[role];
    return gql(app, cookie, query, variables);
  }

  async function createPromotion(
    fields: Record<string, unknown> = {},
    tenant: PromotionTenant = a,
  ): Promise<PromotionNode> {
    const data = dataOf<{ createPromotion: PromotionNode }>(
      await call(
        CREATE_PROMOTION,
        {
          i: {
            discountType: 'PERCENTAGE',
            discountValue: 1000,
            name: `Promo ${run} ${next()}`,
            startsAt: LONG_AGO,
            ...fields,
          },
        },
        Role.TENANT_OWNER,
        tenant,
      ),
    );
    return data.createPromotion;
  }

  function apply(
    laundryOrderId: string,
    by: { code: string } | { promotionId: string },
    tenant: PromotionTenant = a,
  ): Promise<request.Response> {
    return call(
      APPLY_PROMOTION,
      { i: { laundryOrderId, ...by } },
      Role.TENANT_OWNER,
      tenant,
    );
  }

  async function applied(
    laundryOrderId: string,
    by: { code: string } | { promotionId: string },
  ): Promise<AppliedNode> {
    return dataOf<{ applyPromotionToLaundryOrder: AppliedNode }>(
      await apply(laundryOrderId, by),
    ).applyPromotionToLaundryOrder;
  }

  function remove(laundryOrderId: string): Promise<request.Response> {
    return call(REMOVE_PROMOTION, { id: laundryOrderId });
  }

  async function read(id: string): Promise<PromotionNode> {
    return dataOf<{ promotion: PromotionNode }>(await call(PROMOTION, { id }))
      .promotion;
  }

  async function generate(laundryOrderId: string): Promise<void> {
    dataOf(
      await call(
        GENERATE,
        { i: { laundryOrderId, paymentTerms: 'PAY_NOW' } },
        Role.FINANCE,
      ),
    );
  }

  function setStatus(orderId: string, status: LaundryOrderStatus) {
    return dataSource
      .getRepository(LaundryOrderEntity)
      .update({ id: orderId, tenantId: a.tenantId }, { status });
  }

  // Everything a refusal must leave untouched (§4.5 "A refusal writes
  // nothing"): every applied row, every count and every audit event of A.
  async function writes(): Promise<string> {
    const appliedRows = await dataSource
      .getRepository(AppliedPromotionEntity)
      .find({ order: { id: 'ASC' }, where: { tenantId: a.tenantId } });
    const counts = await dataSource.getRepository(PromotionEntity).find({
      order: { id: 'ASC' },
      select: { id: true, redemptionCount: true, updatedAt: true },
      where: { tenantId: a.tenantId },
    });
    const audit = await dataSource
      .getRepository(AuditEventEntity)
      .countBy({ tenantId: a.tenantId });
    return JSON.stringify({ appliedRows, audit, counts });
  }

  // A 400 with `reason` at `extensions.originalError.reason` (#272 §5.2),
  // that wrote nothing.
  async function expectRefused(
    pending: () => Promise<request.Response>,
    reason: string,
  ): Promise<void> {
    const before = await writes();
    const error = errorOf(await pending());
    expect(error.extensions?.code).toBe('BAD_REQUEST');
    expect(error.extensions?.originalError?.statusCode).toBe(400);
    expect(error.extensions?.originalError?.reason).toBe(reason);
    expect(await writes()).toBe(before);
  }

  async function expectNotFound(
    pending: () => Promise<request.Response>,
  ): Promise<void> {
    const before = await writes();
    const error = errorOf(await pending());
    // The platform's existing 404 shape: the status is at
    // `extensions.status` and `extensions.originalError.statusCode`.
    expect(error.extensions?.status).toBe(404);
    expect(error.extensions?.originalError?.statusCode).toBe(404);
    expect(error.extensions?.originalError?.reason).toBeUndefined();
    expect(await writes()).toBe(before);
  }

  // The existing validation 400 (§4.10): no reason.
  async function expectValidation(
    pending: () => Promise<request.Response>,
  ): Promise<void> {
    const before = await writes();
    const error = errorOf(await pending());
    expect(error.extensions?.code).toBe('BAD_REQUEST');
    expect(error.extensions?.originalError?.statusCode).toBe(400);
    expect(error.extensions?.originalError?.reason).toBeUndefined();
    expect(await writes()).toBe(before);
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    applyPlatformPipes(app);
    await app.init();
    dataSource = moduleFixture.get(DataSource);
    billingLock = await acquireBillingDbTestLock(dataSource);
    laundryLock = await acquireLaundryDbTestLock(dataSource);
    a = await setUpPromotionTenant(app, dataSource, `${run}-A`);
    b = await setUpPromotionTenant(app, dataSource, `${run}-B`);
    superAdmin = await seedSuperAdmin(dataSource);
    superAdminCookie = await login(app, superAdmin);
  }, 120_000);

  afterAll(async () => {
    try {
      const tenants = [a?.tenantId, b?.tenantId].filter(
        (id): id is string => id !== undefined,
      );
      await removeTestTenants(dataSource, tenants);
      if (superAdmin) {
        await dataSource
          .getRepository(AdminUserEntity)
          .delete({ id: In([superAdmin.id]) });
      }
    } finally {
      await laundryLock?.release();
      await billingLock?.release();
      await app?.close();
    }
  });

  describe('E1. apply by code over HTTP', () => {
    it('an unknown code of any shape is PROMOTION_CODE_UNKNOWN', async () => {
      const orderId = await pricedOrder(app, a);
      for (const unknown of [
        `NOPE-${run}`,
        'AB',
        'not a code!',
        'x'.repeat(PROMOTION_APPLY_CODE_MAX_LENGTH),
      ]) {
        await expectRefused(
          () => apply(orderId, { code: unknown }),
          'PROMOTION_CODE_UNKNOWN',
        );
      }
    });

    it("another tenant's code is PROMOTION_CODE_UNKNOWN in the caller's tenant", async () => {
      const foreign = await createPromotion({ code: code() }, b);
      const orderId = await pricedOrder(app, a);
      await expectRefused(
        () => apply(orderId, { code: foreign.code as string }),
        'PROMOTION_CODE_UNKNOWN',
      );
      expect(
        (
          await dataSource
            .getRepository(PromotionEntity)
            .findOneByOrFail({ id: foreign.id })
        ).redemptionCount,
      ).toBe(0);
    });

    it('matches the code trimmed and ignoring case', async () => {
      const promotion = await createPromotion({ code: code() });
      const orderId = await pricedOrder(app, a);
      const result = await applied(orderId, {
        code: `  ${(promotion.code as string).toLowerCase()}  `,
      });
      expect(result).toMatchObject({
        discountMinorUnits: 170,
        promotionId: promotion.id,
        removedAt: null,
      });
      expect((await read(promotion.id)).redemptionCount).toBe(1);
    });
  });

  describe('E2. every §4.6 and §4.7 refusal over HTTP', () => {
    it('apply: a missing order and an unknown selected promotion are not found', async () => {
      const promotion = await createPromotion();
      await expectNotFound(() =>
        apply(randomUUID(), { promotionId: promotion.id }),
      );
      const orderId = await pricedOrder(app, a);
      await expectNotFound(() => apply(orderId, { promotionId: randomUUID() }));
      // Rule 2 runs before rule 4: a cancelled order with an unknown
      // selected id is not found, not ORDER_NOT_BILLABLE.
      await setStatus(orderId, LaundryOrderStatus.CANCELLED);
      await expectNotFound(() => apply(orderId, { promotionId: randomUUID() }));
    });

    it('rule 3: a coded promotion by selection is PROMOTION_CODE_REQUIRED', async () => {
      const promotion = await createPromotion({ code: code() });
      const orderId = await pricedOrder(app, a);
      await expectRefused(
        () => apply(orderId, { promotionId: promotion.id }),
        'PROMOTION_CODE_REQUIRED',
      );
    });

    it('rule 4: an order that is not billable is ORDER_NOT_BILLABLE', async () => {
      const promotion = await createPromotion();
      const cancelled = await pricedOrder(app, a);
      await setStatus(cancelled, LaundryOrderStatus.CANCELLED);
      await expectRefused(
        () => apply(cancelled, { promotionId: promotion.id }),
        'ORDER_NOT_BILLABLE',
      );
      const unpriced = await pricedOrder(app, a);
      await dataSource
        .getRepository(LaundryOrderEntity)
        .update(
          { id: unpriced, tenantId: a.tenantId },
          { status: LaundryOrderStatus.WEIGHED, totalMinorUnits: null },
        );
      await expectRefused(
        () => apply(unpriced, { promotionId: promotion.id }),
        'ORDER_NOT_BILLABLE',
      );
    });

    it('rule 5: an order with an active invoice is ORDER_HAS_ACTIVE_INVOICE', async () => {
      const promotion = await createPromotion();
      const orderId = await pricedOrder(app, a);
      await generate(orderId);
      await expectRefused(
        () => apply(orderId, { promotionId: promotion.id }),
        'ORDER_HAS_ACTIVE_INVOICE',
      );
    });

    it('rule 6: an order that already has a promotion is ORDER_HAS_PROMOTION', async () => {
      const first = await createPromotion();
      const second = await createPromotion();
      const orderId = await pricedOrder(app, a);
      await applied(orderId, { promotionId: first.id });
      await expectRefused(
        () => apply(orderId, { promotionId: second.id }),
        'ORDER_HAS_PROMOTION',
      );
    });

    it.each<[string, () => Promise<Record<string, unknown>>]>([
      ['PROMOTION_INACTIVE', () => Promise.resolve({})],
      [
        'PROMOTION_NOT_STARTED',
        () => Promise.resolve({ startsAt: FAR_FUTURE }),
      ],
      ['PROMOTION_ENDED', () => Promise.resolve({ endsAt: ENDED_AT })],
      [
        'PROMOTION_MINIMUM_NOT_MET',
        () =>
          Promise.resolve({
            minOrderAmountMinorUnits: PROMOTION_ORDER_TOTAL + 1,
          }),
      ],
      [
        'PROMOTION_MINIMUM_WEIGHT_NOT_MET',
        () => Promise.resolve({ minWeightGrams: 3001 }),
      ],
      [
        'PROMOTION_SERVICE_MISMATCH',
        () => Promise.resolve({ serviceId: a.otherServiceId }),
      ],
      // 1 bp of 1,700 rounds to 0 (§4.4).
      ['PROMOTION_NO_DISCOUNT', () => Promise.resolve({ discountValue: 1 })],
    ])('rules 7–13: %s', async (reason, fields) => {
      const promotion = await createPromotion(await fields());
      if (reason === 'PROMOTION_INACTIVE') {
        dataOf(await call(DEACTIVATE_PROMOTION, { id: promotion.id }));
      }
      const orderId = await pricedOrder(app, a);
      await expectRefused(
        () => apply(orderId, { promotionId: promotion.id }),
        reason,
      );
    });

    it('rule 14: the total limit reached is PROMOTION_USAGE_LIMIT_REACHED', async () => {
      const promotion = await createPromotion({ usageLimit: 1 });
      await applied(await pricedOrder(app, a), { promotionId: promotion.id });
      const second = await pricedOrder(app, a, a.otherCustomerId);
      await expectRefused(
        () => apply(second, { promotionId: promotion.id }),
        'PROMOTION_USAGE_LIMIT_REACHED',
      );
    });

    it('rule 15: the customer limit reached is PROMOTION_CUSTOMER_LIMIT_REACHED', async () => {
      const promotion = await createPromotion({ perCustomerLimit: 1 });
      await applied(await pricedOrder(app, a), { promotionId: promotion.id });
      const second = await pricedOrder(app, a);
      await expectRefused(
        () => apply(second, { promotionId: promotion.id }),
        'PROMOTION_CUSTOMER_LIMIT_REACHED',
      );
      // Another customer is not limited by it.
      await applied(await pricedOrder(app, a, a.otherCustomerId), {
        promotionId: promotion.id,
      });
    });

    it('§4.3: a missing serviceId is PROMOTION_SERVICE_UNKNOWN on create and update', async () => {
      await expectRefused(
        () =>
          call(CREATE_PROMOTION, {
            i: {
              serviceId: randomUUID(),
              discountType: 'PERCENTAGE',
              discountValue: 1000,
              name: `Unknown service ${run}`,
              startsAt: LONG_AGO,
            },
          }),
        'PROMOTION_SERVICE_UNKNOWN',
      );
      const promotion = await createPromotion();
      await expectRefused(
        () =>
          call(UPDATE_PROMOTION, {
            i: { serviceId: randomUUID() },
            id: promotion.id,
          }),
        'PROMOTION_SERVICE_UNKNOWN',
      );
    });

    it('remove, check 1: a missing order is not found', async () => {
      await expectNotFound(() => remove(randomUUID()));
    });

    it('remove, check 2: a cancelled order is ORDER_NOT_BILLABLE, with or without a promotion', async () => {
      const empty = await pricedOrder(app, a);
      await setStatus(empty, LaundryOrderStatus.CANCELLED);
      await expectRefused(() => remove(empty), 'ORDER_NOT_BILLABLE');

      const promotion = await createPromotion();
      const withPromotion = await pricedOrder(app, a);
      await applied(withPromotion, { promotionId: promotion.id });
      await setStatus(withPromotion, LaundryOrderStatus.CANCELLED);
      await expectRefused(() => remove(withPromotion), 'ORDER_NOT_BILLABLE');
    });

    it('remove, check 3: an invoiced order is ORDER_HAS_ACTIVE_INVOICE, with or without a promotion', async () => {
      const empty = await pricedOrder(app, a);
      await generate(empty);
      await expectRefused(() => remove(empty), 'ORDER_HAS_ACTIVE_INVOICE');

      const promotion = await createPromotion();
      const withPromotion = await pricedOrder(app, a);
      await applied(withPromotion, { promotionId: promotion.id });
      await generate(withPromotion);
      await expectRefused(
        () => remove(withPromotion),
        'ORDER_HAS_ACTIVE_INVOICE',
      );
    });

    it('remove, check 4: an order with no promotion is ORDER_HAS_NO_PROMOTION', async () => {
      const orderId = await pricedOrder(app, a);
      await expectRefused(() => remove(orderId), 'ORDER_HAS_NO_PROMOTION');
    });

    it('P10: the apply input takes exactly one of code or promotionId, and a code of 1–64 characters', async () => {
      const promotion = await createPromotion({ code: code() });
      const orderId = await pricedOrder(app, a);
      for (const input of [
        { code: promotion.code, promotionId: promotion.id },
        {},
        { code: '' },
        { code: '   ' },
        { code: 'x'.repeat(PROMOTION_APPLY_CODE_MAX_LENGTH + 1) },
        { code: '   ', promotionId: promotion.id },
      ]) {
        await expectValidation(() =>
          call(APPLY_PROMOTION, { i: { laundryOrderId: orderId, ...input } }),
        );
      }
    });

    it('§4.1: field validation is the existing 400, with no reason', async () => {
      const base = {
        discountType: 'PERCENTAGE',
        discountValue: 1000,
        name: `Valid ${run}`,
        startsAt: LONG_AGO,
      };
      for (const fields of [
        { name: '   ' },
        { name: 'n'.repeat(101) },
        { code: 'AB' },
        { code: 'BAD CODE' },
        { discountValue: 0 },
        { discountValue: 10001 },
        { endsAt: LONG_AGO },
        { usageLimit: 0 },
        { perCustomerLimit: 0 },
        { minWeightGrams: 0 },
        { minOrderAmountMinorUnits: 0 },
      ]) {
        await expectValidation(() =>
          call(CREATE_PROMOTION, { i: { ...base, ...fields } }),
        );
      }
      const promotion = await createPromotion();
      for (const fields of [
        { name: null },
        { discountType: null },
        { discountValue: null },
        { startsAt: null },
        { endsAt: LONG_AGO },
      ]) {
        await expectValidation(() =>
          call(UPDATE_PROMOTION, { i: fields, id: promotion.id }),
        );
      }
    });
  });

  describe('E3. removal releases a use; cancellation keeps it', () => {
    it('removing lowers the total count and the customer count', async () => {
      const promotion = await createPromotion({
        code: code(),
        perCustomerLimit: 1,
        usageLimit: 1,
      });
      const first = await pricedOrder(app, a);
      const result = await applied(first, { code: promotion.code as string });
      expect(await read(promotion.id)).toMatchObject({
        derivedState: 'USED_UP',
        redemptionCount: 1,
      });

      const removed = dataOf<{
        removePromotionFromLaundryOrder: AppliedNode;
      }>(await remove(first)).removePromotionFromLaundryOrder;
      expect(removed.id).toBe(result.id);
      expect(removed.removedAt).not.toBeNull();
      expect(await read(promotion.id)).toMatchObject({
        derivedState: 'RUNNING',
        redemptionCount: 0,
      });
      expect(
        dataOf<{ laundryOrderAppliedPromotion: AppliedNode | null }>(
          await call(APPLIED_PROMOTION, { id: first }),
        ).laundryOrderAppliedPromotion,
      ).toBeNull();
      // The row is kept, removed (§4.2).
      const row = await dataSource
        .getRepository(AppliedPromotionEntity)
        .findOneByOrFail({ id: result.id });
      expect(row.removedAt).not.toBeNull();
      expect(row.removedBy).toBe(a.owner.id);

      // The same customer may use it again: both counts fell.
      const second = await pricedOrder(app, a);
      await applied(second, { code: promotion.code as string });
      expect((await read(promotion.id)).redemptionCount).toBe(1);
    });

    it('cancelling an order keeps its promotion and its use', async () => {
      const promotion = await createPromotion();
      const orderId = await pricedOrder(app, a);
      const result = await applied(orderId, { promotionId: promotion.id });
      dataOf(await call(CANCEL, { i: { orderId } }));
      expect((await read(promotion.id)).redemptionCount).toBe(1);
      expect(
        dataOf<{ laundryOrderAppliedPromotion: AppliedNode | null }>(
          await call(APPLIED_PROMOTION, { id: orderId }),
        ).laundryOrderAppliedPromotion,
      ).toMatchObject({ id: result.id, removedAt: null });
    });
  });

  describe('E5. duplicate codes', () => {
    it('a duplicate code is a 409 with PROMOTION_CODE_TAKEN, on create and on update, ignoring case', async () => {
      const taken = code();
      const first = await createPromotion({ code: taken });
      const before = await writes();
      const created = errorOf(
        await call(CREATE_PROMOTION, {
          i: {
            code: taken.toLowerCase(),
            discountType: 'PERCENTAGE',
            discountValue: 500,
            name: `Duplicate ${run}`,
            startsAt: LONG_AGO,
          },
        }),
      );
      expect(created.extensions?.status).toBe(409);
      expect(created.extensions?.originalError).toEqual({
        error: 'Conflict',
        message: 'This promotion code is already in use',
        reason: 'PROMOTION_CODE_TAKEN',
        statusCode: 409,
      });
      expect(await writes()).toBe(before);

      const other = await createPromotion({ code: code() });
      const updated = errorOf(
        await call(UPDATE_PROMOTION, {
          i: { code: ` ${taken.toLowerCase()} ` },
          id: other.id,
        }),
      );
      expect(updated.extensions?.status).toBe(409);
      expect(updated.extensions?.originalError?.reason).toBe(
        'PROMOTION_CODE_TAKEN',
      );
      expect((await read(other.id)).code).toBe(other.code);
      expect((await read(first.id)).code).toBe(taken);
    });

    it('two tenants may use the same code', async () => {
      const shared = code();
      const inA = await createPromotion({ code: shared });
      const inB = await createPromotion({ code: shared }, b);
      expect(inA.code).toBe(shared);
      expect(inB.code).toBe(shared);
      expect(inB.id).not.toBe(inA.id);
    });
  });

  describe('E6. no-op writes create no audit rows', () => {
    async function auditActions(entityId: string): Promise<string[]> {
      const rows = await dataSource
        .getRepository(AuditEventEntity)
        .find({ order: { occurredAt: 'ASC' }, where: { entityId } });
      return rows.map((row) => row.action);
    }

    it('deactivate, reactivate and update that change nothing write no event', async () => {
      const promotion = await createPromotion({ code: code() });
      expect(await auditActions(promotion.id)).toEqual(['promotion.created']);

      // Reactivating an active promotion: a no-op.
      expect(
        dataOf<{ reactivatePromotion: PromotionNode }>(
          await call(REACTIVATE_PROMOTION, { id: promotion.id }),
        ).reactivatePromotion.status,
      ).toBe('ACTIVE');
      // An update to the same values (the code as typed, before
      // normalization): a no-op.
      dataOf(
        await call(UPDATE_PROMOTION, {
          i: {
            code: ` ${(promotion.code as string).toLowerCase()} `,
            discountValue: 1000,
            name: promotion.name,
            startsAt: LONG_AGO,
          },
          id: promotion.id,
        }),
      );
      expect(await auditActions(promotion.id)).toEqual(['promotion.created']);

      dataOf(await call(DEACTIVATE_PROMOTION, { id: promotion.id }));
      dataOf(await call(DEACTIVATE_PROMOTION, { id: promotion.id }));
      dataOf(await call(REACTIVATE_PROMOTION, { id: promotion.id }));
      dataOf(await call(REACTIVATE_PROMOTION, { id: promotion.id }));
      expect(await auditActions(promotion.id)).toEqual([
        'promotion.created',
        'promotion.deactivated',
        'promotion.reactivated',
      ]);
    });
  });

  describe('reads', () => {
    it('lists by name, code and stored status, sorted, with derivedState on the server clock', async () => {
      const tag = `List ${run}`;
      const running = await createPromotion({ name: `${tag} b` });
      const scheduled = await createPromotion({
        name: `${tag} a`,
        startsAt: FAR_FUTURE,
      });
      const ended = await createPromotion({
        code: code(),
        endsAt: ENDED_AT,
        name: `${tag} c`,
      });
      dataOf(await call(DEACTIVATE_PROMOTION, { id: ended.id }));

      const byName = dataOf<{
        promotions: { nodes: PromotionNode[]; totalCount: number };
      }>(
        await call(PROMOTIONS, {
          f: { name: { like: `${tag}%` } },
          s: [{ direction: 'ASC', field: 'name' }],
        }),
      ).promotions;
      expect(byName.totalCount).toBe(3);
      expect(byName.nodes.map((node) => [node.id, node.derivedState])).toEqual([
        [scheduled.id, 'SCHEDULED'],
        [running.id, 'RUNNING'],
        [ended.id, 'INACTIVE'],
      ]);

      const byStatus = dataOf<{
        promotions: { nodes: PromotionNode[]; totalCount: number };
      }>(
        await call(PROMOTIONS, {
          f: { name: { like: `${tag}%` }, status: { eq: 'INACTIVE' } },
        }),
      ).promotions;
      expect(byStatus.nodes.map((node) => node.id)).toEqual([ended.id]);

      const byCode = dataOf<{
        promotions: { nodes: PromotionNode[]; totalCount: number };
      }>(
        await call(PROMOTIONS, { f: { code: { eq: ended.code } } }),
      ).promotions;
      expect(byCode.nodes.map((node) => node.id)).toEqual([ended.id]);

      // Default sort: newest first.
      const recent = dataOf<{
        promotions: { nodes: PromotionNode[]; totalCount: number };
      }>(
        await call(PROMOTIONS, { f: { name: { like: `${tag}%` } } }),
      ).promotions;
      expect(recent.nodes.map((node) => node.id)).toEqual([
        ended.id,
        scheduled.id,
        running.id,
      ]);
    });

    it('sorts by startsAt in both directions, with the id as the tie-break', async () => {
      const tag = `Starts ${run}`;
      const latest = await createPromotion({
        name: `${tag} 1`,
        startsAt: FAR_FUTURE,
      });
      const tiedA = await createPromotion({
        name: `${tag} 2`,
        startsAt: ENDED_AT,
      });
      const tiedB = await createPromotion({
        name: `${tag} 3`,
        startsAt: ENDED_AT,
      });
      const earliest = await createPromotion({
        name: `${tag} 4`,
        startsAt: LONG_AGO,
      });
      const tied = [tiedA.id, tiedB.id].sort();

      const sorted = async (direction: 'ASC' | 'DESC') =>
        dataOf<{ promotions: { nodes: PromotionNode[] } }>(
          await call(PROMOTIONS, {
            f: { name: { like: `${tag}%` } },
            s: [
              { direction, field: 'startsAt' },
              { direction, field: 'id' },
            ],
          }),
        ).promotions.nodes.map((node) => node.id);

      expect(await sorted('ASC')).toEqual([earliest.id, ...tied, latest.id]);
      expect(await sorted('DESC')).toEqual([
        latest.id,
        ...[...tied].reverse(),
        earliest.id,
      ]);
    });

    it('a missing promotion and a missing order read as null', async () => {
      expect(
        dataOf<{ promotion: null }>(await call(PROMOTION, { id: randomUUID() }))
          .promotion,
      ).toBeNull();
      expect(
        dataOf<{ laundryOrderAppliedPromotion: null }>(
          await call(APPLIED_PROMOTION, { id: randomUUID() }),
        ).laundryOrderAppliedPromotion,
      ).toBeNull();
      expect(
        dataOf<{ selectablePromotionsForLaundryOrder: null }>(
          await call(SELECTABLE_PROMOTIONS, { id: randomUUID() }),
        ).selectablePromotionsForLaundryOrder,
      ).toBeNull();
    });

    it('the selection list holds the code-less promotions that would pass, sorted by name; empty once the order has one', async () => {
      const tag = `Select ${run}`;
      const second = await createPromotion({ name: `${tag} b` });
      const first = await createPromotion({ name: `${tag} A` });
      const coded = await createPromotion({ code: code(), name: `${tag} c` });
      const tooBig = await createPromotion({
        minOrderAmountMinorUnits: PROMOTION_ORDER_TOTAL + 1,
        name: `${tag} d`,
      });
      const orderId = await pricedOrder(app, a);
      const list = dataOf<{
        selectablePromotionsForLaundryOrder: PromotionNode[];
      }>(
        await call(SELECTABLE_PROMOTIONS, { id: orderId }, Role.SCHEDULER),
      ).selectablePromotionsForLaundryOrder;
      const ours = list.filter((node) => node.name.startsWith(tag));
      expect(ours.map((node) => node.id)).toEqual([first.id, second.id]);
      expect(list.map((node) => node.id)).not.toContain(coded.id);
      expect(list.map((node) => node.id)).not.toContain(tooBig.id);

      await applied(orderId, { promotionId: first.id });
      expect(
        dataOf<{ selectablePromotionsForLaundryOrder: PromotionNode[] }>(
          await call(SELECTABLE_PROMOTIONS, { id: orderId }),
        ).selectablePromotionsForLaundryOrder,
      ).toEqual([]);
    });
  });

  // A1 (spec §4.9): all seven roles on all ten operations. A role outside
  // the operation's set is FORBIDDEN; a role inside it succeeds on its own
  // fresh target. SUPER_ADMIN is refused everywhere.
  describe('A1. roles', () => {
    const MANAGE = [Role.TENANT_OWNER, Role.OPS_MANAGER];
    const APPLY = [
      Role.TENANT_OWNER,
      Role.OPS_MANAGER,
      Role.SCHEDULER,
      Role.FINANCE,
    ];
    const VIEW = [...TENANT_ROLES];

    const operations: [
      string,
      readonly Role[],
      () => Promise<[string, Record<string, unknown>]>,
    ][] = [
      ['promotions', VIEW, () => Promise.resolve([PROMOTIONS, {}])],
      [
        'promotion',
        VIEW,
        async () => [PROMOTION, { id: (await createPromotion()).id }],
      ],
      [
        'createPromotion',
        MANAGE,
        () =>
          Promise.resolve([
            CREATE_PROMOTION,
            {
              i: {
                discountType: 'FIXED_AMOUNT',
                discountValue: 100,
                name: `Role ${run} ${next()}`,
                startsAt: LONG_AGO,
              },
            },
          ]),
      ],
      [
        'updatePromotion',
        MANAGE,
        async () => [
          UPDATE_PROMOTION,
          {
            i: { name: `Renamed ${next()}` },
            id: (await createPromotion()).id,
          },
        ],
      ],
      [
        'deactivatePromotion',
        MANAGE,
        async () => [
          DEACTIVATE_PROMOTION,
          { id: (await createPromotion()).id },
        ],
      ],
      [
        'reactivatePromotion',
        MANAGE,
        async () => {
          const promotion = await createPromotion();
          dataOf(await call(DEACTIVATE_PROMOTION, { id: promotion.id }));
          return [REACTIVATE_PROMOTION, { id: promotion.id }];
        },
      ],
      [
        'selectablePromotionsForLaundryOrder',
        APPLY,
        async () => [SELECTABLE_PROMOTIONS, { id: await pricedOrder(app, a) }],
      ],
      [
        'laundryOrderAppliedPromotion',
        VIEW,
        async () => {
          const orderId = await pricedOrder(app, a);
          await applied(orderId, {
            promotionId: (await createPromotion()).id,
          });
          return [APPLIED_PROMOTION, { id: orderId }];
        },
      ],
      [
        'applyPromotionToLaundryOrder',
        APPLY,
        async () => [
          APPLY_PROMOTION,
          {
            i: {
              laundryOrderId: await pricedOrder(app, a),
              promotionId: (await createPromotion()).id,
            },
          },
        ],
      ],
      [
        'removePromotionFromLaundryOrder',
        APPLY,
        async () => {
          const orderId = await pricedOrder(app, a);
          await applied(orderId, {
            promotionId: (await createPromotion()).id,
          });
          return [REMOVE_PROMOTION, { id: orderId }];
        },
      ],
    ];

    it.each(operations)(
      '%s: allowed for exactly its roles; SUPER_ADMIN refused',
      async (field, allowed, prepare) => {
        const outcomes: Record<string, string> = {};
        for (const role of [...TENANT_ROLES, Role.SUPER_ADMIN]) {
          const [query, variables] = await prepare();
          const response = await call(query, variables, role);
          const errors = response.body.errors as
            { extensions?: { code?: string } }[] | undefined;
          outcomes[role] = errors
            ? (errors[0].extensions?.code ?? 'ERROR')
            : response.body.data?.[field] === undefined
              ? 'NO DATA'
              : 'OK';
        }
        expect(outcomes).toEqual(
          Object.fromEntries(
            [...TENANT_ROLES, Role.SUPER_ADMIN].map((role) => [
              role,
              allowed.includes(role) ? 'OK' : 'FORBIDDEN',
            ]),
          ),
        );
      },
      60_000,
    );

    it('a caller with no session is refused on every operation', async () => {
      for (const [field, , prepare] of operations) {
        const [query, variables] = await prepare();
        const response = await gql(app, null, query, variables);
        expect({ code: errorOf(response).extensions?.code, field }).toEqual({
          code: 'UNAUTHENTICATED',
          field,
        });
      }
    }, 60_000);
  });
});
