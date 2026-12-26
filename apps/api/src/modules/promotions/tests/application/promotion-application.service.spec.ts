import {
  BadRequestException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, FindOperator, IsNull } from 'typeorm';
import type {
  AuditLogEvent,
  AuditLogger,
} from '../../../../platform/audit/application/audit-logger.port';
import { InvoicesService } from '../../../billing/application/services/invoices.service';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { LaundryOrderForPromotion } from '../../../laundry/application/services/laundry-order-for-promotion';
import { LaundryOrdersService } from '../../../laundry/application/services/laundry-orders.service';
import { LaundryOrderStatus } from '../../../laundry/domain/laundry-order-status';
import { PromotionApplicationService } from '../../application/services/promotion-application.service';
import { PromotionsService } from '../../application/services/promotions.service';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import { PromotionStatus } from '../../domain/promotion-status';
import { AppliedPromotionEntity } from '../../infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../../infrastructure/persistence/promotion.entity';

// Apply, remove and selection (spec §4.5–§4.7, §4.9, §4.11; plan P5–P7).
// Unit tests S5–S8 over a stubbed transaction manager that keeps promotion
// and applied-promotion rows in memory and logs every lock and write in
// order. Real Postgres (row locks, the SQL counter arithmetic, the CHECKs)
// is covered by the e2e suites (E1–E3, K1–K10).

const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const ACTOR = 'actor-1';
const CUSTOMER = 'customer-1';
const OTHER_CUSTOMER = 'customer-2';
const ORDER_ID = 'order-1';
const SERVICE_ID = 'service-1';
const OTHER_SERVICE_ID = 'service-2';

const NOW = new Date('2027-01-15T00:00:00.000Z');
const LATER = new Date('2027-01-20T00:00:00.000Z');
const STARTS_AT = new Date('2027-01-01T00:00:00.000Z');
const ENDS_AT = new Date('2027-02-01T00:00:00.000Z');

type Where = Record<string, unknown>;

interface Setup {
  activeInvoices?: string[];
  applied?: AppliedPromotionEntity[];
  orders?: LaundryOrderForPromotion[];
  promotions?: PromotionEntity[];
  // Moves the clock while the promotion lock is taken (a lock wait).
  clockAfterPromotionLock?: Date;
}

type Harness = ReturnType<typeof harness>;

function appliedRow(
  overrides: Partial<AppliedPromotionEntity> = {},
): AppliedPromotionEntity {
  return {
    id: 'applied-existing',
    customerId: CUSTOMER,
    laundryOrderId: ORDER_ID,
    promotionId: 'promo-summer',
    tenantId: TENANT,
    appliedAt: new Date('2027-01-10T00:00:00.000Z'),
    appliedBy: ACTOR,
    code: 'SUMMER10',
    discountBaseMinorUnits: 50_000,
    discountMinorUnits: 5_000,
    discountType: PromotionDiscountType.PERCENTAGE,
    discountValue: 1000,
    name: 'Summer',
    removedAt: null,
    removedBy: null,
    ...overrides,
  } as AppliedPromotionEntity;
}

function expectNothingWritten(h: Harness, appliedBefore: number): void {
  expect(h.applied).toHaveLength(appliedBefore);
  expect(h.manager.save).not.toHaveBeenCalled();
  expect(h.manager.update).not.toHaveBeenCalled();
  expect(h.manager.query).not.toHaveBeenCalled();
  expect(h.events).toHaveLength(0);
}

function expectReason(error: unknown, reason: string): void {
  expect(error).toBeInstanceOf(BadRequestException);
  expect((error as BadRequestException).getResponse()).toEqual(
    expect.objectContaining({ reason, statusCode: 400 }),
  );
}

// The existing validation 400: no `reason`.
function expectValidation400(error: unknown): void {
  expect(error).toBeInstanceOf(BadRequestException);
  const body = (error as HttpException).getResponse();
  expect(body).not.toHaveProperty('reason');
}

function harness(setup: Setup = {}) {
  const promotions = (setup.promotions ?? [promotionRow(), walkInRow()]).map(
    (p) => ({ ...p }),
  );
  const applied = (setup.applied ?? []).map((a) => ({ ...a }));
  const orders = setup.orders ?? [orderRow()];
  const activeInvoices = new Set(setup.activeInvoices ?? []);
  const log: string[] = [];
  const queries: { params: unknown[]; sql: string }[] = [];
  const findOptions: { entity: string; options: unknown }[] = [];
  const events: AuditLogEvent[] = [];
  const auditInTransaction: boolean[] = [];
  let inTransaction = false;
  let nextApplied = 1;

  const storeFor = (cls: unknown): object[] => {
    if (cls === PromotionEntity) return promotions;
    if (cls === AppliedPromotionEntity) return applied;
    throw new Error(`unexpected entity ${String(cls)}`);
  };
  const nameOf = (cls: unknown) =>
    cls === PromotionEntity ? 'promotion' : 'applied';

  const manager = {
    count: jest.fn((cls: unknown, options: { where: Where }) => {
      log.push(`${nameOf(cls)}:count`);
      findOptions.push({ entity: nameOf(cls), options });
      return Promise.resolve(
        storeFor(cls).filter((row) => rowMatches(row, options.where)).length,
      );
    }),
    create: jest.fn((_cls: unknown, values: object) => ({ ...values })),
    exists: jest.fn((cls: unknown, options: { where: Where }) => {
      log.push(`${nameOf(cls)}:exists`);
      findOptions.push({ entity: nameOf(cls), options });
      return Promise.resolve(
        storeFor(cls).some((row) => rowMatches(row, options.where)),
      );
    }),
    find: jest.fn((cls: unknown, options: { where: Where }) => {
      log.push(`${nameOf(cls)}:find`);
      findOptions.push({ entity: nameOf(cls), options });
      return Promise.resolve(
        storeFor(cls)
          .filter((row) => rowMatches(row, options.where))
          .map((row) => ({ ...row })),
      );
    }),
    findOne: jest.fn(
      (cls: unknown, options: { lock?: unknown; where: Where }) => {
        log.push(`${nameOf(cls)}:${options.lock ? 'lock' : 'read'}`);
        findOptions.push({ entity: nameOf(cls), options });
        if (cls === PromotionEntity && setup.clockAfterPromotionLock) {
          jest.setSystemTime(setup.clockAfterPromotionLock);
        }
        const row = storeFor(cls).find((r) => rowMatches(r, options.where));
        return Promise.resolve(row ? { ...row } : null);
      },
    ),
    findOneBy: jest.fn((cls: unknown, where: Where) => {
      const row = storeFor(cls).find((r) => rowMatches(r, where));
      return Promise.resolve(row ? { ...row } : null);
    }),
    findOneByOrFail: jest.fn((cls: unknown, where: Where) => {
      const row = storeFor(cls).find((r) => rowMatches(r, where));
      return row
        ? Promise.resolve({ ...row })
        : Promise.reject(new Error('EntityNotFound'));
    }),
    query: jest.fn((sql: string, params: unknown[]) => {
      queries.push({ params, sql });
      const [id, tenantId] = params;
      const row = promotions.find(
        (p) => p.id === id && p.tenantId === tenantId,
      );
      if (!row) throw new Error('counter update missed the row');
      if (sql.includes('"redemptionCount" = "redemptionCount" + 1')) {
        log.push('promotion:increment');
        row.redemptionCount += 1;
      } else if (sql.includes('"redemptionCount" = "redemptionCount" - 1')) {
        log.push('promotion:decrement');
        row.redemptionCount -= 1;
      } else {
        throw new Error(`unexpected SQL ${sql}`);
      }
      return Promise.resolve([]);
    }),
    save: jest.fn((entity: Partial<AppliedPromotionEntity>) => {
      if (!('laundryOrderId' in entity)) {
        throw new Error('only applied promotions are saved here');
      }
      log.push('applied:insert');
      const row = {
        ...entity,
        id: `applied-${nextApplied++}`,
      } as AppliedPromotionEntity;
      applied.push(row);
      return Promise.resolve({ ...row });
    }),
    update: jest.fn((cls: unknown, where: Where, values: object) => {
      log.push(`${nameOf(cls)}:update`);
      const rows = storeFor(cls).filter((row) => rowMatches(row, where));
      if (rows.length !== 1) throw new Error('update missed the row');
      Object.assign(rows[0], values);
      return Promise.resolve({ affected: 1 });
    }),
  };

  const dataSource = {
    manager,
    transaction: jest.fn(
      async (run: (m: EntityManager) => Promise<unknown>): Promise<unknown> => {
        inTransaction = true;
        try {
          return await run(manager as unknown as EntityManager);
        } finally {
          inTransaction = false;
        }
      },
    ),
  } as unknown as DataSource;

  const findOrder = (id: string, tenantId: string) => {
    const order = orders.find((o) => o.id === id && o.tenantId === tenantId);
    if (!order) throw new NotFoundException(`Laundry order ${id} not found`);
    return { ...order };
  };
  const laundryOrders = {
    getOrderForPromotion: jest.fn((id: string, tenantId: string) => {
      log.push('order:read');
      try {
        return Promise.resolve(findOrder(id, tenantId));
      } catch (error) {
        return Promise.reject(error as Error);
      }
    }),
    lockOrderForPromotion: jest.fn(
      (m: unknown, id: string, tenantId: string) => {
        if (m !== manager) throw new Error('not the transaction manager');
        log.push('order:lock');
        try {
          return Promise.resolve(findOrder(id, tenantId));
        } catch (error) {
          return Promise.reject(error as Error);
        }
      },
    ),
  };
  const invoices = {
    hasActiveInvoice: jest.fn((m: unknown, orderId: string) => {
      if (m !== manager) throw new Error('not the given manager');
      log.push('invoice:active');
      return Promise.resolve(activeInvoices.has(orderId));
    }),
  };
  const auditLogger: AuditLogger = {
    log: jest.fn((event: AuditLogEvent) => {
      events.push(event);
      auditInTransaction.push(inTransaction);
      return Promise.resolve();
    }),
  };

  const service = new PromotionApplicationService(
    dataSource,
    laundryOrders as unknown as LaundryOrdersService,
    invoices as unknown as InvoicesService,
    auditLogger,
  );
  const management = new PromotionsService(
    dataSource,
    {
      getServicesByIds: jest.fn((ids: string[]) =>
        Promise.resolve(ids.map((id) => ({ id }))),
      ),
    } as unknown as ServicesService,
    auditLogger,
  );

  return {
    applied,
    auditInTransaction,
    events,
    findOptions,
    invoices,
    laundryOrders,
    log,
    management,
    manager,
    promotions,
    queries,
    service,
  };
}

function orderRow(
  overrides: Partial<LaundryOrderForPromotion> = {},
): LaundryOrderForPromotion {
  return {
    id: ORDER_ID,
    baseServiceId: SERVICE_ID,
    customerId: CUSTOMER,
    tenantId: TENANT,
    status: LaundryOrderStatus.PRICED,
    totalMinorUnits: 50_000,
    weightGrams: 5_000,
    ...overrides,
  };
}

function promotionRow(
  overrides: Partial<PromotionEntity> = {},
): PromotionEntity {
  return {
    id: 'promo-summer',
    serviceId: null,
    tenantId: TENANT,
    code: 'SUMMER10',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    discountType: PromotionDiscountType.PERCENTAGE,
    discountValue: 1000,
    endsAt: ENDS_AT,
    minOrderAmountMinorUnits: null,
    minWeightGrams: null,
    name: 'Summer',
    perCustomerLimit: null,
    redemptionCount: 0,
    startsAt: STARTS_AT,
    status: PromotionStatus.ACTIVE,
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    usageLimit: null,
    ...overrides,
  } as PromotionEntity;
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );
}

// TypeORM `where` semantics for the operators the service may use.
function rowMatches(row: object, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = (row as Record<string, unknown>)[key];
    if (expected instanceof FindOperator) {
      if (expected.type === 'isNull') return actual === null;
      throw new Error(`unsupported operator ${expected.type}`);
    }
    return actual === expected;
  });
}

// A code-less promotion: applied by selection only (spec §4.5).
function walkInRow(overrides: Partial<PromotionEntity> = {}): PromotionEntity {
  return promotionRow({
    id: 'promo-walkin',
    code: null,
    discountType: PromotionDiscountType.FIXED_AMOUNT,
    discountValue: 2000,
    name: 'Walk-in',
    ...overrides,
  });
}

const BY_CODE = {
  actorId: ACTOR,
  laundryOrderId: ORDER_ID,
  tenantId: TENANT,
  code: 'SUMMER10',
};
const BY_SELECTION = {
  actorId: ACTOR,
  laundryOrderId: ORDER_ID,
  promotionId: 'promo-walkin',
  tenantId: TENANT,
};

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('PromotionApplicationService — S5 apply', () => {
  it('by code: writes one row with the snapshot, increments the count and audits once', async () => {
    const h = harness();

    const result = await h.service.applyPromotionToLaundryOrder(BY_CODE);

    expect(h.applied).toHaveLength(1);
    const row = h.applied[0];
    expect(row).toEqual({
      id: result.id,
      customerId: CUSTOMER,
      laundryOrderId: ORDER_ID,
      promotionId: 'promo-summer',
      tenantId: TENANT,
      appliedAt: NOW,
      appliedBy: ACTOR,
      code: 'SUMMER10',
      discountBaseMinorUnits: 50_000,
      discountMinorUnits: 5_000,
      discountType: PromotionDiscountType.PERCENTAGE,
      discountValue: 1000,
      name: 'Summer',
      removedAt: null,
      removedBy: null,
    });
    expect(result).toEqual(row);

    expect(h.promotions[0].redemptionCount).toBe(1);
    expect(h.queries).toEqual([
      {
        params: ['promo-summer', TENANT],
        sql: 'UPDATE "promotion_entity" SET "redemptionCount" = "redemptionCount" + 1 WHERE "id" = $1 AND "tenantId" = $2',
      },
    ]);

    expect(h.events).toEqual([
      {
        actorId: ACTOR,
        entityId: result.id,
        tenantId: TENANT,
        action: 'promotion.applied',
        entityType: 'applied_promotion',
        metadata: {
          discountMinorUnits: 5_000,
          laundryOrderId: ORDER_ID,
          promotionId: 'promo-summer',
        },
        scope: 'TENANT',
      },
    ]);
    expect(h.auditInTransaction).toEqual([true]);
  });

  it('locks the order, then finds and locks the promotion by normalized code in one read, then reads the rest', async () => {
    const h = harness();

    await h.service.applyPromotionToLaundryOrder({
      ...BY_CODE,
      code: '  summer10 ',
    });

    expect(h.log.slice(0, 2)).toEqual(['order:lock', 'promotion:lock']);
    expect(h.log.filter((e) => e === 'promotion:lock')).toHaveLength(1);
    expect(h.findOptions[0]).toEqual({
      entity: 'promotion',
      options: {
        lock: { mode: 'pessimistic_write' },
        where: { tenantId: TENANT, code: 'SUMMER10' },
      },
    });
    // Reads after both locks, then the insert, then the counter.
    expect(h.log).toEqual([
      'order:lock',
      'promotion:lock',
      'invoice:active',
      'applied:exists',
      'applied:count',
      'applied:insert',
      'promotion:increment',
    ]);
  });

  it('by selection: locks the promotion by { id, tenantId } after the order', async () => {
    const h = harness();

    const result = await h.service.applyPromotionToLaundryOrder(BY_SELECTION);

    expect(h.log.slice(0, 2)).toEqual(['order:lock', 'promotion:lock']);
    expect(h.findOptions[0]).toEqual({
      entity: 'promotion',
      options: {
        lock: { mode: 'pessimistic_write' },
        where: { id: 'promo-walkin', tenantId: TENANT },
      },
    });
    expect(result.discountMinorUnits).toBe(2_000);
    expect(result.code).toBeNull();
    expect(h.promotions[1].redemptionCount).toBe(1);
  });

  it('reads apply time once, after both locks, and stores it as appliedAt', async () => {
    const h = harness({ clockAfterPromotionLock: LATER });

    const result = await h.service.applyPromotionToLaundryOrder(BY_CODE);

    expect(result.appliedAt).toEqual(LATER);
  });

  it('a lock wait that carries the apply past endsAt is PROMOTION_ENDED', async () => {
    const h = harness({
      clockAfterPromotionLock: ENDS_AT,
    });

    const error = await rejection(
      h.service.applyPromotionToLaundryOrder(BY_CODE),
    );

    expectReason(error, 'PROMOTION_ENDED');
    expectNothingWritten(h, 0);
  });

  it('counts the customer uses as their in-effect rows of this promotion in this tenant', async () => {
    const h = harness({
      applied: [
        appliedRow({ id: 'a1', laundryOrderId: 'order-x' }),
        appliedRow({
          id: 'a2',
          laundryOrderId: 'order-y',
          removedAt: NOW,
          removedBy: ACTOR,
        }),
        appliedRow({
          id: 'a3',
          customerId: OTHER_CUSTOMER,
          laundryOrderId: 'order-z',
        }),
      ],
      promotions: [promotionRow({ perCustomerLimit: 2, redemptionCount: 2 })],
    });

    await h.service.applyPromotionToLaundryOrder(BY_CODE);

    expect(h.manager.count).toHaveBeenCalledTimes(1);
    const where = (
      h.manager.count.mock.calls[0] as [unknown, { where: Where }]
    )[1].where;
    expect(where).toEqual(
      expect.objectContaining({
        customerId: CUSTOMER,
        promotionId: 'promo-summer',
        tenantId: TENANT,
      }),
    );
    expect(where.removedAt).toBeInstanceOf(FindOperator);
    expect(h.promotions[0].redemptionCount).toBe(3);
  });

  it('refuses at the customer limit and writes nothing', async () => {
    const h = harness({
      applied: [appliedRow({ id: 'a1', laundryOrderId: 'order-x' })],
      promotions: [promotionRow({ perCustomerLimit: 1, redemptionCount: 1 })],
    });

    const error = await rejection(
      h.service.applyPromotionToLaundryOrder(BY_CODE),
    );

    expectReason(error, 'PROMOTION_CUSTOMER_LIMIT_REACHED');
    expectNothingWritten(h, 1);
    expect(h.promotions[0].redemptionCount).toBe(1);
  });

  it('an unknown code of any shape is PROMOTION_CODE_UNKNOWN, not a validation error', async () => {
    for (const code of ['AB', 'nope', 'ß!*', 'x'.repeat(64)]) {
      const h = harness();
      const error = await rejection(
        h.service.applyPromotionToLaundryOrder({ ...BY_CODE, code }),
      );
      expectReason(error, 'PROMOTION_CODE_UNKNOWN');
      expectNothingWritten(h, 0);
    }
  });

  it('a null promotionId beside a code is absent: an unknown code is PROMOTION_CODE_UNKNOWN', async () => {
    const h = harness();

    const error = await rejection(
      h.service.applyPromotionToLaundryOrder({
        ...BY_CODE,
        code: 'NOPE',
        promotionId: null as unknown as string,
      }),
    );

    expectReason(error, 'PROMOTION_CODE_UNKNOWN');
    expectNothingWritten(h, 0);
  });

  it("another tenant's code is PROMOTION_CODE_UNKNOWN", async () => {
    const h = harness({
      promotions: [promotionRow({ tenantId: OTHER_TENANT })],
    });

    const error = await rejection(
      h.service.applyPromotionToLaundryOrder(BY_CODE),
    );

    expectReason(error, 'PROMOTION_CODE_UNKNOWN');
  });

  it('an empty, whitespace-only or too-long code is the validation 400, with no read', async () => {
    for (const code of ['', '   ', 'x'.repeat(65)]) {
      const h = harness();
      const error = await rejection(
        h.service.applyPromotionToLaundryOrder({ ...BY_CODE, code }),
      );
      expectValidation400(error);
      expect(h.log).toEqual([]);
    }
  });

  it('both or neither of code and promotionId is the validation 400', async () => {
    const h = harness();
    for (const command of [
      { ...BY_CODE, promotionId: 'promo-walkin' },
      { actorId: ACTOR, laundryOrderId: ORDER_ID, tenantId: TENANT },
    ]) {
      expectValidation400(
        await rejection(h.service.applyPromotionToLaundryOrder(command)),
      );
    }
    expect(h.log).toEqual([]);
  });

  it('a missing or foreign order is not found (rule 1)', async () => {
    const h = harness({ orders: [orderRow({ tenantId: OTHER_TENANT })] });

    const error = await rejection(
      h.service.applyPromotionToLaundryOrder(BY_CODE),
    );

    expect(error).toBeInstanceOf(NotFoundException);
    expectNothingWritten(h, 0);
    expect(h.log).toEqual(['order:lock']);
  });

  it('an unknown selected id is not found, even on a cancelled order (rule 2 before 4)', async () => {
    const h = harness({
      orders: [orderRow({ status: LaundryOrderStatus.CANCELLED })],
    });

    const error = await rejection(
      h.service.applyPromotionToLaundryOrder({
        ...BY_SELECTION,
        promotionId: 'promo-missing',
      }),
    );

    expect(error).toBeInstanceOf(NotFoundException);
    expectNothingWritten(h, 0);
  });

  it.each([
    [
      'ORDER_NOT_BILLABLE',
      'a cancelled order',
      { orders: [orderRow({ status: LaundryOrderStatus.CANCELLED })] },
      BY_CODE,
    ],
    [
      'ORDER_NOT_BILLABLE',
      'an unpriced order',
      {
        orders: [
          orderRow({
            baseServiceId: null,
            status: LaundryOrderStatus.WEIGHED,
            totalMinorUnits: null,
          }),
        ],
      },
      BY_CODE,
    ],
    [
      'ORDER_HAS_ACTIVE_INVOICE',
      'an invoiced order',
      { activeInvoices: [ORDER_ID] },
      BY_CODE,
    ],
    [
      'ORDER_HAS_PROMOTION',
      'an order with an in-effect promotion',
      { applied: [appliedRow({ promotionId: 'promo-walkin' })] },
      BY_CODE,
    ],
    [
      'PROMOTION_CODE_REQUIRED',
      'a coded promotion by selection',
      {},
      { ...BY_SELECTION, promotionId: 'promo-summer' },
    ],
    [
      'PROMOTION_INACTIVE',
      'an inactive promotion',
      { promotions: [promotionRow({ status: PromotionStatus.INACTIVE })] },
      BY_CODE,
    ],
    [
      'PROMOTION_SERVICE_MISMATCH',
      'another base service',
      { promotions: [promotionRow({ serviceId: OTHER_SERVICE_ID })] },
      BY_CODE,
    ],
    [
      'PROMOTION_USAGE_LIMIT_REACHED',
      'the total limit',
      { promotions: [promotionRow({ redemptionCount: 3, usageLimit: 3 })] },
      BY_CODE,
    ],
  ] as const)(
    'refuses with %s for %s and writes nothing',
    async (reason, _label, setup, command) => {
      const h = harness(setup as Setup);
      const before = h.applied.length;
      const counts = h.promotions.map((p) => p.redemptionCount);

      const error = await rejection(
        h.service.applyPromotionToLaundryOrder(command),
      );

      expectReason(error, reason);
      expectNothingWritten(h, before);
      expect(h.promotions.map((p) => p.redemptionCount)).toEqual(counts);
    },
  );

  it('a removed applied promotion does not block a new one (A2 counts in-effect rows)', async () => {
    const h = harness({
      applied: [appliedRow({ removedAt: NOW, removedBy: ACTOR })],
    });

    await h.service.applyPromotionToLaundryOrder(BY_CODE);

    expect(h.applied).toHaveLength(2);
  });

  it('reads the active invoice on the transaction manager, after the locks', async () => {
    const h = harness();

    await h.service.applyPromotionToLaundryOrder(BY_CODE);

    expect(h.invoices.hasActiveInvoice).toHaveBeenCalledWith(
      h.manager,
      ORDER_ID,
      TENANT,
    );
    expect(h.log.indexOf('invoice:active')).toBeGreaterThan(
      h.log.indexOf('promotion:lock'),
    );
  });
});

describe('PromotionApplicationService — S6 remove', () => {
  const REMOVE = { actorId: ACTOR, laundryOrderId: ORDER_ID, tenantId: TENANT };

  it('removes an inactive, ended promotion use: removal fields, decrement, one audit', async () => {
    const existing = appliedRow();
    const h = harness({
      applied: [existing],
      promotions: [
        promotionRow({
          endsAt: new Date('2027-01-12T00:00:00.000Z'),
          redemptionCount: 1,
          status: PromotionStatus.INACTIVE,
        }),
      ],
    });

    const result = await h.service.removePromotionFromLaundryOrder(REMOVE);

    expect(h.log).toEqual([
      'order:lock',
      'invoice:active',
      'applied:lock',
      'promotion:lock',
      'applied:update',
      'promotion:decrement',
    ]);
    expect(h.findOptions).toEqual([
      {
        entity: 'applied',
        options: {
          lock: { mode: 'pessimistic_write' },
          where: {
            laundryOrderId: ORDER_ID,
            tenantId: TENANT,
            removedAt: IsNull(),
          },
        },
      },
      {
        entity: 'promotion',
        options: {
          lock: { mode: 'pessimistic_write' },
          where: { id: 'promo-summer', tenantId: TENANT },
        },
      },
    ]);
    expect(
      (h.findOptions[0].options as { where: Where }).where.removedAt,
    ).toBeInstanceOf(FindOperator);

    // Only the removal fields change (A1).
    expect(h.applied[0]).toEqual({
      ...existing,
      removedAt: NOW,
      removedBy: ACTOR,
    });
    expect(result).toEqual(h.applied[0]);
    expect(h.manager.update).toHaveBeenCalledWith(
      AppliedPromotionEntity,
      { id: existing.id, tenantId: TENANT },
      { removedAt: NOW, removedBy: ACTOR },
    );

    expect(h.promotions[0].redemptionCount).toBe(0);
    expect(h.queries).toEqual([
      {
        params: ['promo-summer', TENANT],
        sql: 'UPDATE "promotion_entity" SET "redemptionCount" = "redemptionCount" - 1 WHERE "id" = $1 AND "tenantId" = $2',
      },
    ]);
    expect(h.events).toEqual([
      {
        actorId: ACTOR,
        entityId: existing.id,
        tenantId: TENANT,
        action: 'promotion.removed',
        entityType: 'applied_promotion',
        metadata: {
          discountMinorUnits: 5_000,
          laundryOrderId: ORDER_ID,
          promotionId: 'promo-summer',
        },
        scope: 'TENANT',
      },
    ]);
    expect(h.auditInTransaction).toEqual([true]);
  });

  it('a missing or foreign order is not found (check 1)', async () => {
    const h = harness({
      applied: [appliedRow()],
      orders: [orderRow({ tenantId: OTHER_TENANT })],
    });

    const error = await rejection(
      h.service.removePromotionFromLaundryOrder(REMOVE),
    );

    expect(error).toBeInstanceOf(NotFoundException);
    expectNothingWritten(h, 1);
  });

  it('a cancelled order with no promotion is ORDER_NOT_BILLABLE (check 2 before 4)', async () => {
    const h = harness({
      orders: [orderRow({ status: LaundryOrderStatus.CANCELLED })],
    });

    const error = await rejection(
      h.service.removePromotionFromLaundryOrder(REMOVE),
    );

    expectReason(error, 'ORDER_NOT_BILLABLE');
    expectNothingWritten(h, 0);
  });

  it('a cancelled order keeps its promotion and its redemption (D3)', async () => {
    const h = harness({
      applied: [appliedRow()],
      orders: [orderRow({ status: LaundryOrderStatus.CANCELLED })],
      promotions: [promotionRow({ redemptionCount: 1 })],
    });

    const error = await rejection(
      h.service.removePromotionFromLaundryOrder(REMOVE),
    );

    expectReason(error, 'ORDER_NOT_BILLABLE');
    expectNothingWritten(h, 1);
    expect(h.promotions[0].redemptionCount).toBe(1);
  });

  it('an invoiced order with no promotion is ORDER_HAS_ACTIVE_INVOICE (check 3 before 4)', async () => {
    const h = harness({ activeInvoices: [ORDER_ID] });

    const error = await rejection(
      h.service.removePromotionFromLaundryOrder(REMOVE),
    );

    expectReason(error, 'ORDER_HAS_ACTIVE_INVOICE');
    expectNothingWritten(h, 0);
  });

  it('a changeable order with no in-effect promotion is ORDER_HAS_NO_PROMOTION (check 4)', async () => {
    const h = harness({
      applied: [appliedRow({ removedAt: NOW, removedBy: ACTOR })],
    });

    const error = await rejection(
      h.service.removePromotionFromLaundryOrder(REMOVE),
    );

    expectReason(error, 'ORDER_HAS_NO_PROMOTION');
    expectNothingWritten(h, 1);
  });
});

describe('PromotionApplicationService — S7 selection', () => {
  it('returns the code-less promotions passing every rule, sorted by name', async () => {
    const h = harness({
      applied: [
        appliedRow({
          id: 'a1',
          laundryOrderId: 'order-x',
          promotionId: 'p-cust',
        }),
      ],
      promotions: [
        walkInRow({ id: 'p-zeta', name: 'Zeta' }),
        walkInRow({ id: 'p-alpha', name: 'Alpha' }),
        walkInRow({ id: 'p-mid', name: 'Mid' }),
        promotionRow({ id: 'p-coded', name: 'Coded' }),
        walkInRow({
          id: 'p-inactive',
          name: 'Inactive',
          status: PromotionStatus.INACTIVE,
        }),
        walkInRow({ id: 'p-ended', endsAt: NOW, name: 'Ended' }),
        walkInRow({
          id: 'p-future',
          endsAt: null,
          name: 'Future',
          startsAt: LATER,
        }),
        walkInRow({
          id: 'p-used',
          name: 'Used up',
          redemptionCount: 5,
          usageLimit: 5,
        }),
        walkInRow({
          id: 'p-cust',
          name: 'Customer limit',
          perCustomerLimit: 1,
        }),
        walkInRow({
          id: 'p-service',
          name: 'Other service',
          serviceId: OTHER_SERVICE_ID,
        }),
        walkInRow({
          id: 'p-foreign',
          name: 'Foreign',
          tenantId: OTHER_TENANT,
        }),
      ],
    });

    const result = await h.service.selectablePromotionsForLaundryOrder(
      ORDER_ID,
      TENANT,
    );

    expect(result?.map((p) => p.name)).toEqual(['Alpha', 'Mid', 'Zeta']);
    expect(h.laundryOrders.lockOrderForPromotion).not.toHaveBeenCalled();
    expect(h.manager.save).not.toHaveBeenCalled();
    expect(h.manager.query).not.toHaveBeenCalled();
  });

  it('sorts names ignoring case, then by id', async () => {
    const h = harness({
      promotions: [
        walkInRow({ id: 'p-3', name: 'Zeta' }),
        walkInRow({ id: 'p-2', name: 'alpha' }),
        walkInRow({ id: 'p-4', name: 'Beta' }),
        walkInRow({ id: 'p-1', name: 'ALPHA' }),
      ],
    });

    const result = await h.service.selectablePromotionsForLaundryOrder(
      ORDER_ID,
      TENANT,
    );

    expect(result?.map((p) => `${p.name}/${p.id}`)).toEqual([
      'ALPHA/p-1',
      'alpha/p-2',
      'Beta/p-4',
      'Zeta/p-3',
    ]);
  });

  it.each([
    [
      'a cancelled order',
      { orders: [orderRow({ status: LaundryOrderStatus.CANCELLED })] },
    ],
    ['an invoiced order', { activeInvoices: [ORDER_ID] }],
    [
      'an order that already has a promotion',
      { applied: [appliedRow({ promotionId: 'promo-summer' })] },
    ],
  ])('is empty for %s', async (_label, setup) => {
    const h = harness(setup);

    await expect(
      h.service.selectablePromotionsForLaundryOrder(ORDER_ID, TENANT),
    ).resolves.toEqual([]);
  });

  it('is null for a missing or foreign order, or no tenant', async () => {
    const h = harness({ orders: [orderRow({ tenantId: OTHER_TENANT })] });

    await expect(
      h.service.selectablePromotionsForLaundryOrder(ORDER_ID, TENANT),
    ).resolves.toBeNull();
    await expect(
      h.service.selectablePromotionsForLaundryOrder(ORDER_ID, null),
    ).resolves.toBeNull();
  });

  it('rethrows any other error from the order read', async () => {
    const h = harness();
    h.laundryOrders.getOrderForPromotion.mockRejectedValueOnce(
      new Error('boom'),
    );

    await expect(
      h.service.selectablePromotionsForLaundryOrder(ORDER_ID, TENANT),
    ).rejects.toThrow('boom');
  });
});

describe("PromotionApplicationService — the order's applied promotion", () => {
  it('returns the in-effect row, tenant-scoped, or null', async () => {
    const h = harness({
      applied: [
        appliedRow({ id: 'old', removedAt: NOW, removedBy: ACTOR }),
        appliedRow({ id: 'current' }),
      ],
    });

    await expect(
      h.service.getLaundryOrderAppliedPromotion(ORDER_ID, TENANT),
    ).resolves.toEqual(expect.objectContaining({ id: 'current' }));
    await expect(
      h.service.getLaundryOrderAppliedPromotion(ORDER_ID, OTHER_TENANT),
    ).resolves.toBeNull();
    await expect(
      h.service.getLaundryOrderAppliedPromotion(ORDER_ID, null),
    ).resolves.toBeNull();
    await expect(
      h.service.getLaundryOrderAppliedPromotion('order-none', TENANT),
    ).resolves.toBeNull();
  });
});

describe('PromotionApplicationService — S8 snapshot immutability (A1)', () => {
  it('editing every promotion field, then deactivating it, leaves the applied row unchanged', async () => {
    const h = harness();
    await h.service.applyPromotionToLaundryOrder(BY_CODE);
    const snapshot = { ...h.applied[0] };

    await h.management.updatePromotion({
      id: 'promo-summer',
      actorId: ACTOR,
      serviceId: OTHER_SERVICE_ID,
      tenantId: TENANT,
      code: 'WINTER20',
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 999,
      endsAt: new Date('2027-03-01T00:00:00.000Z'),
      minOrderAmountMinorUnits: 1,
      minWeightGrams: 1,
      name: 'Winter',
      perCustomerLimit: 7,
      startsAt: new Date('2026-12-15T00:00:00.000Z'),
      usageLimit: 9,
    });
    await h.management.deactivatePromotion({
      id: 'promo-summer',
      actorId: ACTOR,
      tenantId: TENANT,
    });
    expect(h.promotions[0]).toEqual(
      expect.objectContaining({
        code: 'WINTER20',
        name: 'Winter',
        status: PromotionStatus.INACTIVE,
      }),
    );

    const reread = await h.service.getLaundryOrderAppliedPromotion(
      ORDER_ID,
      TENANT,
    );
    expect(reread).toEqual(snapshot);
  });
});
