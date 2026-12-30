import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { BilledAmountsReader } from '../src/modules/billing/application/services/billed-amounts-reader';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomerNamesReader } from '../src/modules/customers/application/services/customer-names-reader';
import { CustomersService } from '../src/modules/customers/application/services/customers.service';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryLogisticsService } from '../src/modules/logistics/application/services/laundry-logistics.service';
import { LaundryLogisticsDirection } from '../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../src/modules/logistics/domain/laundry-logistics-event-type';
import { PaymentsService } from '../src/modules/payments/application/services/payments.service';
import { PaymentMethod } from '../src/modules/payments/domain/payment-method';
import { PaymentRecordStatus } from '../src/modules/payments/domain/payment-record-status';
import { PromotionsService } from '../src/modules/promotions/application/services/promotions.service';
import { PromotionDiscountType } from '../src/modules/promotions/domain/promotion-discount-type';
import { LaundryListReportsService } from '../src/modules/reporting/application/services/laundry-list-reports.service';
import { LaundrySummaryReportsService } from '../src/modules/reporting/application/services/laundry-summary-reports.service';
import { ReportRequestBatch } from '../src/modules/reporting/application/services/report-request-batch';
import {
  ReportSnapshot,
  type ReportWork,
} from '../src/modules/reporting/application/services/report-snapshot';
import { LaundryCustomerRankingOrder } from '../src/modules/reporting/domain/customer-ranking';
import type { PeriodSummary } from '../src/modules/reporting/domain/period-summary';
import {
  LaundryReportGranularity,
  reportBuckets,
} from '../src/modules/reporting/domain/report-buckets';
import type {
  ReportList,
  ReportPage,
} from '../src/modules/reporting/domain/report-page';
import {
  parseReportRange,
  ReportRange,
} from '../src/modules/reporting/domain/report-range';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  FixtureLine,
  FixtureOrder,
  FixtureTenant,
  LaundryReportingFixture,
  manilaTime,
} from './helpers/laundry-reporting-fixture';
import { e2eConnectionOptions } from './support/e2e-connection';

// The laundry reports against the real database (#43 plan Tasks 4 and 5:
// S1–S6, L2–L5 and X1–X4). Every test has a tenant of its own, and the
// tenants share the same months, so a figure that leaked from another tenant
// would change an exact expectation. `afterAll` removes the tenants. Holds
// the billing advisory lock: it writes invoices and payments.
const NOVEMBER = parseReportRange('2026-11-01', '2026-11-30');
const DECEMBER = parseReportRange('2026-12-01', '2026-12-31');

// More rows than any test has, so a page holds a whole list.
const WHOLE_LIST = { limit: 1000, offset: 0 };
const EMPTY_LIST = { rows: [], totalCount: 0 };

const { DAY, MONTH, WEEK } = LaundryReportGranularity;
const { MONEY_KEPT, ORDERS } = LaundryCustomerRankingOrder;
const { COLLECTION, RETURN_DELIVERY } = LaundryLogisticsDirection;
const { OVERPAID, PAID, PARTIALLY_PAID, REFUNDED, UNPAID } =
  InvoicePaymentStatus;

const NO_REVENUE = {
  discountMinorUnits: 0,
  feesMinorUnits: 0,
  grossMinorUnits: 0,
  invoiceCount: 0,
  netMinorUnits: 0,
  subtotalMinorUnits: 0,
};
const NO_PAYMENTS = {
  keptMinorUnits: 0,
  receivedMinorUnits: 0,
  refundedMinorUnits: 0,
};
const NO_VOLUME = { orderCount: 0, weightGrams: 0 };
const NO_FIGURES = {
  payments: NO_PAYMENTS,
  revenue: NO_REVENUE,
  volume: NO_VOLUME,
};

type Methods = Partial<Record<PaymentMethod, typeof NO_PAYMENTS>>;
type Statuses = Partial<
  Record<
    InvoicePaymentStatus,
    {
      amountPaidMinorUnits: number;
      invoiceCount: number;
      netMinorUnits: number;
    }
  >
>;

// All six methods in their declared order, zero unless given.
function allMethods(given: Methods = {}) {
  return ['CASH', 'GCASH', 'MAYA', 'BANK_TRANSFER', 'CARD', 'OTHER'].map(
    (method) => ({
      ...(given[method as PaymentMethod] ?? NO_PAYMENTS),
      method,
    }),
  );
}

// All five statuses but VOID, zero unless given.
function allStatuses(given: Statuses = {}) {
  return [UNPAID, PARTIALLY_PAID, PAID, OVERPAID, REFUNDED].map(
    (paymentStatus) => ({
      ...(given[paymentStatus] ?? {
        amountPaidMinorUnits: 0,
        invoiceCount: 0,
        netMinorUnits: 0,
      }),
      paymentStatus,
    }),
  );
}

// A new id that always sorts at the same place among others made with other
// digits. The rest is random, so rows left by a stopped run cannot collide.
function idStarting(digit: string): string {
  return `${digit}${randomUUID().slice(1)}`;
}

function sumOf<T>(rows: readonly T[], pick: (row: T) => number): number {
  return rows.reduce((sum, row) => sum + pick(row), 0);
}

// Spec §4.3: each total equals the sum of its buckets.
function expectTotalsToSumBuckets({ buckets, totals }: PeriodSummary): void {
  for (const group of ['payments', 'revenue', 'volume'] as const) {
    for (const [name, total] of Object.entries(totals[group])) {
      expect([
        name,
        sumOf(
          buckets,
          (bucket) =>
            (bucket[group] as unknown as Record<string, number>)[name],
        ),
      ]).toEqual([name, total]);
    }
  }
}

// Customers with equal values, who therefore rank by id. Values not given
// are 0.
interface RankedGroup {
  names: string[];
  orders?: number;
  received?: number;
  refunded?: number;
}

// The whole ranking, first group first. `ids` holds each customer's id by
// name.
function rankingOf(ids: Record<string, string>, groups: RankedGroup[]) {
  const rows = groups.flatMap(
    ({ names, orders = 0, received = 0, refunded = 0 }) =>
      names
        .map((customerName) => ({
          customerId: ids[customerName],
          customerName,
          keptMinorUnits: received - refunded,
          orderCount: orders,
          receivedMinorUnits: received,
          refundedMinorUnits: refunded,
        }))
        .sort((a, b) => (a.customerId < b.customerId ? -1 : 1)),
  );
  return { rows, totalCount: rows.length };
}

// A copy of `reports` with numbers changed by the given amounts, so that one
// `toEqual` states both what moved and that nothing else did. A path names a
// list's row by any value in it: `payments.methods.CASH.keptMinorUnits`.
function withChanges<T>(reports: T, changes: Record<string, number>): T {
  const copy = structuredClone(reports);
  for (const [path, change] of Object.entries(changes)) {
    const keys = path.split('.');
    const last = keys.pop()!;
    let node: unknown = copy;
    for (const key of keys) {
      node = Array.isArray(node)
        ? node.find((row: object) => Object.values(row).includes(key))
        : (node as Record<string, unknown> | undefined)?.[key];
    }
    const target = node as Record<string, unknown> | undefined;
    if (typeof target?.[last] !== 'number') {
      throw new Error(`${path} is not a figure`);
    }
    target[last] += change;
  }
  return copy;
}

describe('Laundry reporting (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let dbLock: BillingDbTestLock;
  let fixture: LaundryReportingFixture;
  let lists: LaundryListReportsService;
  let reports: LaundrySummaryReportsService;
  let snapshot: ReportSnapshot;

  // Every report for one range, from one snapshot, with each list whole.
  async function readReports(
    tenant: FixtureTenant,
    range: ReportRange,
    granularity = MONTH,
  ) {
    const { id } = tenant;
    const [result] = await snapshot.runAll([
      async (manager) => ({
        activity: await reports.customerActivity(manager, range, id),
        delivery: await reports.deliveryReport(manager, range, id),
        payments: await reports.paymentReport(manager, range, id),
        promotions: await lists.promotionUsage(manager, range, WHOLE_LIST, id),
        rankingByMoney: await lists.customerRanking(
          manager,
          range,
          MONEY_KEPT,
          WHOLE_LIST,
          id,
        ),
        rankingByOrders: await lists.customerRanking(
          manager,
          range,
          ORDERS,
          WHOLE_LIST,
          id,
        ),
        receivables: await reports.receivablesReport(manager, range, id),
        summary: await reports.periodSummary(manager, range, granularity, id),
        usage: await lists.serviceUsage(manager, range, WHOLE_LIST, id),
      }),
    ]);
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  }

  // One report on its own, through the snapshot.
  async function readOne<T>(work: ReportWork<T>): Promise<T> {
    const [result] = await snapshot.runAll([work]);
    if (result.status === 'rejected') throw result.reason;
    return result.value;
  }

  // Every page of a list in turn, one after another, as a client reads them.
  async function readPages<Row>(
    limit: number,
    read: (
      manager: EntityManager,
      page: ReportPage,
    ) => Promise<ReportList<Row>>,
  ): Promise<ReportList<Row>[]> {
    const pages: ReportList<Row>[] = [];
    for (let offset = 0; ; offset += limit) {
      const page = await readOne((manager) => read(manager, { limit, offset }));
      if (page.rows.length === 0) return [...pages, page];
      pages.push(page);
    }
  }

  function flatLine(
    serviceId: string,
    amountMinorUnits: number,
    description = 'Wash',
  ): FixtureLine {
    return {
      serviceId,
      amountMinorUnits,
      description,
      quantity: 1,
      unit: PricingUnit.FLAT,
    };
  }

  // An order created and priced at one time, with one line.
  function pricedOrder(
    tenant: FixtureTenant,
    options: {
      customerId: string;
      serviceId: string;
      amountMinorUnits?: number;
      at: Date;
      weightGrams?: number;
    },
  ): Promise<FixtureOrder> {
    const { amountMinorUnits = 1000, at, customerId, serviceId } = options;
    return fixture.addOrder(tenant, {
      customerId,
      createdAt: at,
      priced: { at, lines: [flatLine(serviceId, amountMinorUnits)] },
      weightGrams: options.weightGrams,
    });
  }

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
    dbLock = await acquireBillingDbTestLock(dataSource);
    fixture = new LaundryReportingFixture(dataSource);
    lists = app.get(LaundryListReportsService, { strict: false });
    reports = app.get(LaundrySummaryReportsService, { strict: false });
    snapshot = app.get(ReportSnapshot, { strict: false });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    try {
      await fixture?.remove();
    } finally {
      await dbLock?.release();
      await app?.close();
    }
  });

  // The snapshot has a DataSource of its own here, with one connection: a
  // work that needed a second one, or a run after a leak, would wait forever.
  describe('S1 snapshot', () => {
    const APPLICATION = `reporting-snapshot-${randomUUID()}`;
    let ownSource: DataSource;
    let ownSnapshot: ReportSnapshot;
    let tenant: FixtureTenant;

    interface RawClient {
      connection: { stream: { destroy(): void } };
      query: (...args: unknown[]) => unknown;
    }

    function pool() {
      return (
        ownSource.driver as unknown as {
          master: {
            idleCount: number;
            totalCount: number;
            once(event: 'acquire', listener: (c: RawClient) => void): void;
          };
        }
      ).master;
    }

    // Makes the client refuse one statement without sending it. The server
    // still holds the transaction open, and the connection still works: the
    // case in which returning it to the pool would leak the transaction.
    function refuseStatement(client: RawClient, statement: string): void {
      const send = client.query.bind(client);
      client.query = (...args: unknown[]) =>
        args[0] === statement
          ? Promise.reject(new Error(`refused: ${statement}`))
          : send(...args);
    }

    function rawClient(manager: EntityManager): Promise<RawClient> {
      return manager.queryRunner!.connect() as Promise<RawClient>;
    }

    async function refuseCommit(manager: EntityManager): Promise<void> {
      refuseStatement(await rawClient(manager), 'COMMIT');
    }

    async function countCustomers(manager: EntityManager): Promise<number> {
      const rows: { count: number }[] = await manager.query(
        `SELECT COUNT(*)::int AS "count" FROM "customer_entity"
          WHERE "tenantId" = $1`,
        [tenant.id],
      );
      return rows[0].count;
    }

    async function backendPid(manager: EntityManager): Promise<number> {
      const rows: { pid: number }[] = await manager.query(
        'SELECT pg_backend_pid() AS "pid"',
      );
      return rows[0].pid;
    }

    // The server ends a discarded backend a moment after the client leaves.
    async function openTransactions(): Promise<number> {
      const deadline = Date.now() + 3000;
      for (;;) {
        const rows: { count: number }[] = await dataSource.query(
          `SELECT COUNT(*)::int AS "count" FROM pg_stat_activity
            WHERE datname = current_database()
              AND application_name = $1
              AND xact_start IS NOT NULL`,
          [APPLICATION],
        );
        if (rows[0].count === 0 || Date.now() > deadline) return rows[0].count;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    }

    async function expectNothingHeld(connections: 0 | 1): Promise<void> {
      expect(pool().totalCount - pool().idleCount).toBe(0);
      expect(pool().totalCount).toBe(connections);
      expect(await openTransactions()).toBe(0);
    }

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      ownSource = await new DataSource({
        ...e2eConnectionOptions(),
        applicationName: APPLICATION,
        entities: [],
        poolSize: 1,
      }).initialize();
      ownSnapshot = new ReportSnapshot(ownSource);
    });

    afterAll(async () => {
      await ownSource?.destroy();
    });

    it('does not see a row committed between two works; the next run does', async () => {
      const results = await ownSnapshot.runAll([
        countCustomers,
        async (manager) => {
          await fixture.addCustomer(tenant, 'Committed meanwhile');
          return countCustomers(manager);
        },
      ]);
      expect(results).toEqual([
        { status: 'fulfilled', value: 0 },
        { status: 'fulfilled', value: 0 },
      ]);
      expect(await ownSnapshot.runAll([countCustomers])).toEqual([
        { status: 'fulfilled', value: 1 },
      ]);
    });

    it('runs the works one after another on one connection, in order', async () => {
      const steps: string[] = [];
      const work = (name: string) => async (manager: EntityManager) => {
        steps.push(`${name} starts`);
        const pid = await backendPid(manager);
        steps.push(`${name} ends`);
        return pid;
      };
      const results = await ownSnapshot.runAll([work('first'), work('second')]);
      expect(steps).toEqual([
        'first starts',
        'first ends',
        'second starts',
        'second ends',
      ]);
      expect(results[0]).toEqual({
        status: 'fulfilled',
        value: expect.any(Number),
      });
      expect(results[1]).toEqual(results[0]);
    });

    it('refuses a write with PostgreSQL error 25006', async () => {
      const [result] = await ownSnapshot.runAll([
        (manager) =>
          manager.query(
            `UPDATE "customer_entity" SET "fullName" = "fullName"
              WHERE "tenantId" = $1`,
            [tenant.id],
          ),
      ]);
      expect(result).toMatchObject({
        reason: { driverError: { code: '25006' } },
        status: 'rejected',
      });
      await expectNothingHeld(1);
    });

    it('goes on in the same snapshot after a work fails with an SQL error', async () => {
      const [before, failed, after] = await ownSnapshot.runAll<unknown>([
        countCustomers,
        async (manager) => {
          await fixture.addCustomer(tenant, 'Committed before the failure');
          await manager.query('SELECT 1 / 0');
        },
        countCustomers,
      ]);
      expect(failed).toMatchObject({
        reason: { driverError: { code: '22012' } },
        status: 'rejected',
      });
      expect(before).toEqual({
        status: 'fulfilled',
        value: expect.any(Number),
      });
      expect(after).toEqual(before);
      await expectNothingHeld(1);
    });

    it('rejects a work that hid an SQL error, and goes on', async () => {
      const [hidden, after] = await ownSnapshot.runAll<unknown>([
        (manager) => manager.query('SELECT 1 / 0').catch(() => 'a figure'),
        backendPid,
      ]);
      expect(hidden).toMatchObject({
        reason: { driverError: { code: '25P02' } },
        status: 'rejected',
      });
      expect(after.status).toBe('fulfilled');
      await expectNothingHeld(1);
    });

    it('holds nothing after success', async () => {
      await ownSnapshot.runAll([countCustomers]);
      await expectNothingHeld(1);
    });

    it('rejects every work and discards the connection when COMMIT fails', async () => {
      let pid = 0;
      await expect(
        ownSnapshot.runAll<unknown>([
          countCustomers,
          async (manager) => {
            pid = await backendPid(manager);
            await refuseCommit(manager);
          },
        ]),
      ).rejects.toThrow('refused: COMMIT');
      await expectNothingHeld(0);

      const [next] = await ownSnapshot.runAll([backendPid]);
      expect(next).toEqual({ status: 'fulfilled', value: expect.any(Number) });
      expect(next).not.toEqual({ status: 'fulfilled', value: pid });
    });

    it('rejects every work and discards the connection when a savepoint cannot be rolled back', async () => {
      const later = jest.fn();
      await expect(
        ownSnapshot.runAll<unknown>([
          async (manager) => {
            refuseStatement(
              await rawClient(manager),
              'ROLLBACK TO SAVEPOINT typeorm_1',
            );
            await manager.query('SELECT 1 / 0');
          },
          later,
        ]),
      ).rejects.toMatchObject({
        cause: { driverError: { code: '22012' } },
        message: expect.stringContaining('refused: ROLLBACK TO SAVEPOINT'),
      });
      expect(later).not.toHaveBeenCalled();
      await expectNothingHeld(0);
    });

    it('rejects every work when the connection is lost, and keeps the first error', async () => {
      let lost: unknown;
      const error: unknown = await ownSnapshot
        .runAll<unknown>([
          countCustomers,
          async (manager) => {
            (await rawClient(manager)).connection.stream.destroy();
            return countCustomers(manager).catch((reason: unknown) => {
              lost = reason;
              throw reason;
            });
          },
        ])
        .catch((reason: unknown) => reason);
      expect(lost).toBeInstanceOf(QueryFailedError);
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).cause).toBe(lost);
      await expectNothingHeld(0);
      expect((await ownSnapshot.runAll([backendPid]))[0].status).toBe(
        'fulfilled',
      );
    });

    it('runs no work and holds nothing when the transaction cannot be opened', async () => {
      const work = jest.fn();
      pool().once('acquire', (client) =>
        refuseStatement(client, 'SET TRANSACTION READ ONLY'),
      );
      await expect(ownSnapshot.runAll([work])).rejects.toThrow(
        'refused: SET TRANSACTION READ ONLY',
      );
      expect(work).not.toHaveBeenCalled();
      await expectNothingHeld(0);
    });

    it('gives the reports of one request one snapshot, through the batch', async () => {
      const batch = app.get(ReportRequestBatch, { strict: false });
      const request = {};
      batch.begin(request);
      batch.begin(request);
      const [first, second] = await Promise.all([
        batch.run(request, countCustomers),
        batch.run(request, async (manager) => {
          await fixture.addCustomer(tenant, 'Committed during the batch');
          return countCustomers(manager);
        }),
      ]);
      batch.end(request);
      batch.end(request);
      expect(second).toBe(first);
    });
  });

  describe('S2 period summary', () => {
    // 5 November is a Thursday; the range crosses weeks, months and a year.
    const RANGE = parseReportRange('2026-11-05', '2027-01-10');
    let tenant: FixtureTenant;

    // A counted invoice, a payment of a tenth of it, and a priced order.
    async function addDay(at: Date, amount: number): Promise<void> {
      const customerId = await fixture.addCustomer(tenant, 'Ana');
      const serviceId = await fixture.addService(
        tenant,
        `Wash ${at.toISOString()}`,
      );
      const order = await pricedOrder(tenant, {
        customerId,
        serviceId,
        amountMinorUnits: amount,
        at,
        weightGrams: amount * 2,
      });
      const invoiceId = await fixture.addInvoice(tenant, {
        issueDate: at,
        order,
        orderLineAmounts: [amount],
      });
      await fixture.addPayment(tenant, {
        invoiceId,
        amountMinorUnits: amount / 10,
        paidAt: at,
      });
    }

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      // Outside, then the first and last minutes, a week's edge (Sunday and
      // Monday) and a month's edge.
      await addDay(manilaTime('2026-11-04', '23:59'), 1_000_000);
      await addDay(manilaTime('2026-11-05', '00:00'), 10);
      await addDay(manilaTime('2026-11-08', '23:59'), 20);
      await addDay(manilaTime('2026-11-09', '00:00'), 40);
      await addDay(manilaTime('2026-11-30', '23:59'), 80);
      await addDay(manilaTime('2026-12-01', '00:00'), 160);
      await addDay(manilaTime('2027-01-10', '23:59'), 320);
      await addDay(manilaTime('2027-01-11', '00:00'), 1_000_000);
    });

    it.each([
      [
        DAY,
        {
          '2026-11-05': 10,
          '2026-11-08': 20,
          '2026-11-09': 40,
          '2026-11-30': 80,
          '2026-12-01': 160,
          '2027-01-10': 320,
        },
      ],
      [
        WEEK,
        {
          '2026-11-05': 30,
          '2026-11-09': 40,
          '2026-11-30': 240,
          '2027-01-04': 320,
        },
      ],
      [MONTH, { '2026-11-05': 150, '2026-12-01': 160, '2027-01-01': 320 }],
    ])(
      '%s: every bucket is returned, and the totals are their sum',
      async (granularity, billedByStart: Record<string, number>) => {
        const { summary } = await readReports(tenant, RANGE, granularity);
        const buckets = reportBuckets(RANGE, granularity);
        expect(
          summary.buckets.map(({ endDate, startDate }) => ({
            endDate,
            startDate,
          })),
        ).toEqual(buckets);
        expect(
          Object.fromEntries(
            summary.buckets
              .filter((bucket) => bucket.revenue.netMinorUnits > 0)
              .map((bucket) => [
                bucket.startDate,
                bucket.revenue.netMinorUnits,
              ]),
          ),
        ).toEqual(billedByStart);
        for (const { payments, revenue, volume } of summary.buckets) {
          expect(payments.keptMinorUnits).toBe(revenue.netMinorUnits / 10);
          expect(volume.weightGrams).toBe(revenue.netMinorUnits * 2);
          expect(volume.orderCount).toBe(revenue.invoiceCount);
        }

        expect(summary.totals).toEqual({
          payments: {
            keptMinorUnits: 63,
            receivedMinorUnits: 63,
            refundedMinorUnits: 0,
          },
          revenue: {
            discountMinorUnits: 0,
            feesMinorUnits: 0,
            grossMinorUnits: 630,
            invoiceCount: 6,
            netMinorUnits: 630,
            subtotalMinorUnits: 630,
          },
          volume: { orderCount: 6, weightGrams: 1260 },
        });
        expectTotalsToSumBuckets(summary);
      },
    );
  });

  it('S3 payments: returns all six methods, and kept is received minus refunded', async () => {
    const tenant = await fixture.addTenant();
    const customerId = await fixture.addCustomer(tenant, 'Ana');
    const invoiceId = await fixture.addInvoice(tenant, {
      issueDate: manilaTime('2026-10-01'),
      order: await fixture.addOrder(tenant, {
        customerId,
        createdAt: manilaTime('2026-10-01'),
      }),
      orderLineAmounts: [10_000],
    });
    const cash = await fixture.addPayment(tenant, {
      invoiceId,
      amountMinorUnits: 900,
      method: PaymentMethod.CASH,
      paidAt: manilaTime('2026-11-02'),
    });
    await fixture.addPayment(tenant, {
      invoiceId,
      amountMinorUnits: 70,
      method: PaymentMethod.CARD,
      paidAt: manilaTime('2026-11-03'),
    });
    // A cash payment returned by card and by Maya.
    await fixture.addPayment(tenant, {
      invoiceId,
      refundedPaymentId: cash,
      amountMinorUnits: 200,
      method: PaymentMethod.CARD,
      paidAt: manilaTime('2026-11-04'),
    });
    await fixture.addPayment(tenant, {
      invoiceId,
      refundedPaymentId: cash,
      amountMinorUnits: 50,
      method: PaymentMethod.MAYA,
      paidAt: manilaTime('2026-11-05'),
    });

    expect((await readReports(tenant, NOVEMBER)).payments).toEqual({
      methods: allMethods({
        CARD: {
          keptMinorUnits: -130,
          receivedMinorUnits: 70,
          refundedMinorUnits: 200,
        },
        CASH: {
          keptMinorUnits: 900,
          receivedMinorUnits: 900,
          refundedMinorUnits: 0,
        },
        MAYA: {
          keptMinorUnits: -50,
          receivedMinorUnits: 0,
          refundedMinorUnits: 50,
        },
      }),
      totals: {
        keptMinorUnits: 720,
        receivedMinorUnits: 970,
        refundedMinorUnits: 250,
      },
    });
  });

  it('S4 receivables: returns all five statuses, and never nets credit against outstanding', async () => {
    const tenant = await fixture.addTenant();
    const customerId = await fixture.addCustomer(tenant, 'Ana');
    const serviceId = await fixture.addService(tenant, 'Wash');
    const at = manilaTime('2026-11-10');
    const invoice = async (amount: number, voidedAt?: Date) =>
      fixture.addInvoice(tenant, {
        issueDate: at,
        order: await pricedOrder(tenant, { customerId, serviceId, at }),
        orderLineAmounts: [amount],
        voidedAt,
      });
    await invoice(700);
    await invoice(99_999, at);
    const overpaid = await invoice(1000);
    await fixture.addPayment(tenant, {
      invoiceId: overpaid,
      amountMinorUnits: 1300,
      paidAt: manilaTime('2026-12-10'),
    });
    // REFUNDED: at its full net, but nothing is due on it.
    const refunded = await invoice(5000);
    const paymentId = await fixture.addPayment(tenant, {
      invoiceId: refunded,
      amountMinorUnits: 5000,
      paidAt: at,
    });
    await fixture.addPayment(tenant, {
      invoiceId: refunded,
      refundedPaymentId: paymentId,
      amountMinorUnits: 5000,
      paidAt: at,
    });

    expect((await readReports(tenant, NOVEMBER)).receivables).toEqual({
      creditMinorUnits: 300,
      outstandingMinorUnits: 700,
      statuses: allStatuses({
        OVERPAID: {
          amountPaidMinorUnits: 1300,
          invoiceCount: 1,
          netMinorUnits: 1000,
        },
        REFUNDED: {
          amountPaidMinorUnits: 0,
          invoiceCount: 1,
          netMinorUnits: 5000,
        },
        UNPAID: {
          amountPaidMinorUnits: 0,
          invoiceCount: 1,
          netMinorUnits: 700,
        },
      }),
    });
  });

  it('S5 activity: counts customers once, and a refund alone is not a payment', async () => {
    const tenant = await fixture.addTenant();
    const serviceId = await fixture.addService(tenant, 'Wash');
    const october = manilaTime('2026-10-10');
    const invoiceFor = async (customerId: string) =>
      fixture.addInvoice(tenant, {
        issueDate: october,
        order: await pricedOrder(tenant, {
          customerId,
          serviceId,
          at: october,
        }),
        orderLineAmounts: [1000],
      });

    // Ana pays twice, on two invoices, and has two orders in the range.
    const ana = await fixture.addCustomer(tenant, 'Ana');
    for (const day of ['2026-11-03', '2026-11-04']) {
      await fixture.addPayment(tenant, {
        invoiceId: await invoiceFor(ana),
        amountMinorUnits: 100,
        paidAt: manilaTime(day),
      });
      await fixture.addOrder(tenant, {
        customerId: ana,
        createdAt: manilaTime(day),
      });
    }
    // Ben's only movement in the range is a refund of an earlier payment.
    const ben = await fixture.addCustomer(tenant, 'Ben');
    const benInvoice = await invoiceFor(ben);
    const benPayment = await fixture.addPayment(tenant, {
      invoiceId: benInvoice,
      amountMinorUnits: 1000,
      paidAt: october,
    });
    await fixture.addPayment(tenant, {
      invoiceId: benInvoice,
      refundedPaymentId: benPayment,
      amountMinorUnits: 400,
      paidAt: manilaTime('2026-11-05'),
    });
    // Cy only orders.
    await fixture.addOrder(tenant, {
      customerId: await fixture.addCustomer(tenant, 'Cy'),
      createdAt: manilaTime('2026-11-06'),
    });

    expect((await readReports(tenant, NOVEMBER)).activity).toEqual({
      createdOrderCount: 3,
      customersWhoPaidCount: 1,
      customersWithOrdersCount: 2,
    });
  });

  it('S6 empty range: every report gives zeros, before and after a month with data', async () => {
    const tenant = await fixture.addTenant();
    await seedMixedMonth(tenant, {
      addOnId: await fixture.addAddOn(tenant, 'Softener'),
      serviceId: await fixture.addService(tenant, 'Wash'),
    });
    const noTrips = {
      cancelledCount: 0,
      completedCount: 0,
      failedCount: 0,
      feesBilledMinorUnits: 0,
      requestedCount: 0,
    };
    for (const [startDate, endDate] of [
      ['2026-10-01', '2026-10-31'],
      ['2026-12-01', '2026-12-31'],
    ]) {
      expect(
        await readReports(tenant, parseReportRange(startDate, endDate)),
      ).toEqual({
        activity: {
          createdOrderCount: 0,
          customersWhoPaidCount: 0,
          customersWithOrdersCount: 0,
        },
        delivery: {
          directions: [
            { ...noTrips, direction: COLLECTION },
            { ...noTrips, direction: RETURN_DELIVERY },
          ],
        },
        payments: { methods: allMethods(), totals: NO_PAYMENTS },
        promotions: EMPTY_LIST,
        rankingByMoney: EMPTY_LIST,
        rankingByOrders: EMPTY_LIST,
        receivables: {
          creditMinorUnits: 0,
          outstandingMinorUnits: 0,
          statuses: allStatuses(),
        },
        summary: {
          buckets: [{ ...NO_FIGURES, endDate, startDate }],
          totals: NO_FIGURES,
        },
        usage: EMPTY_LIST,
      });
    }
  });

  it('counts trips by event, for each direction', async () => {
    const tenant = await fixture.addTenant();
    const customerId = await fixture.addCustomer(tenant, 'Ana');
    const order = await fixture.addOrder(tenant, {
      customerId,
      createdAt: manilaTime('2026-10-31'),
    });
    const T = LaundryLogisticsEventType;
    // Requested in October; fails twice, then completes.
    await fixture.addLeg(tenant, {
      direction: COLLECTION,
      events: [
        { at: manilaTime('2026-10-31'), type: T.CREATED },
        { at: manilaTime('2026-11-01'), type: T.SCHEDULED },
        { at: manilaTime('2026-11-02'), type: T.FAILED },
        { at: manilaTime('2026-11-03'), type: T.RESCHEDULED },
        { at: manilaTime('2026-11-04'), type: T.FAILED },
        { at: manilaTime('2026-11-05'), type: T.RESCHEDULED },
        { at: manilaTime('2026-11-06'), type: T.EN_ROUTE },
        { at: manilaTime('2026-11-07'), type: T.COMPLETED },
      ],
      order,
    });
    await fixture.addLeg(tenant, {
      direction: RETURN_DELIVERY,
      events: [
        { at: manilaTime('2026-11-08'), type: T.CREATED },
        { at: manilaTime('2026-11-09'), type: T.CANCELLED },
      ],
      order,
    });
    expect((await readReports(tenant, NOVEMBER)).delivery).toEqual({
      directions: [
        {
          cancelledCount: 0,
          completedCount: 1,
          direction: COLLECTION,
          failedCount: 2,
          feesBilledMinorUnits: 0,
          requestedCount: 0,
        },
        {
          cancelledCount: 1,
          completedCount: 0,
          direction: RETURN_DELIVERY,
          failedCount: 0,
          feesBilledMinorUnits: 0,
          requestedCount: 1,
        },
      ],
    });
  });

  it('L2 usage: one row per item, named as it was last priced in the range', async () => {
    const tenant = await fixture.addTenant();
    const customerId = await fixture.addCustomer(tenant, 'Ana');
    // By id alone, the rows below would come in the opposite order.
    const wash = await fixture.addService(tenant, 'Live name', idStarting('f'));
    const fold = await fixture.addService(tenant, 'Fold', idStarting('7'));
    const softener = await fixture.addAddOn(
      tenant,
      'Softener',
      idStarting('0'),
    );
    const price = (
      day: string,
      lines: FixtureLine[],
      status?: LaundryOrderStatus,
    ) =>
      fixture.addOrder(tenant, {
        customerId,
        createdAt: manilaTime(day),
        priced: { at: manilaTime(day), lines },
        status,
      });
    const washLine = (
      description: string,
      grams: number,
      amountMinorUnits: number,
    ): FixtureLine => ({
      serviceId: wash,
      amountMinorUnits,
      description,
      quantity: grams,
      unit: PricingUnit.PER_KG,
    });
    // Renamed between two orders of the month, and once more after it.
    await price('2026-11-20', [
      washLine('Wash and dry', 2500, 500),
      flatLine(fold, 900, 'Fold'),
    ]);
    await price('2026-11-03', [
      washLine('Wash', 1500, 300),
      {
        addOnId: softener,
        amountMinorUnits: 900,
        description: 'Softener',
        quantity: 3,
        unit: PricingUnit.PER_ITEM,
      },
    ]);
    await price('2026-12-01', [washLine('December name', 9000, 9000)]);
    await price(
      '2026-11-25',
      [washLine('Cancelled name', 9000, 9000)],
      LaundryOrderStatus.CANCELLED,
    );

    const rows = [
      {
        itemId: wash,
        itemCount: 0,
        kind: 'SERVICE',
        lineAmountMinorUnits: 800,
        name: 'Wash and dry',
        orderCount: 2,
        weightGrams: 4000,
      },
      // Equal to the next row but for the kind.
      {
        itemId: fold,
        itemCount: 0,
        kind: 'SERVICE',
        lineAmountMinorUnits: 900,
        name: 'Fold',
        orderCount: 1,
        weightGrams: 0,
      },
      {
        itemId: softener,
        itemCount: 3,
        kind: 'ADD_ON',
        lineAmountMinorUnits: 900,
        name: 'Softener',
        orderCount: 1,
        weightGrams: 0,
      },
    ];
    expect((await readReports(tenant, NOVEMBER)).usage).toEqual({
      rows,
      totalCount: 3,
    });
    // Ordered before it is cut; a page past the end still has the count.
    const pages = await readPages(2, (manager, page) =>
      lists.serviceUsage(manager, NOVEMBER, page, tenant.id),
    );
    expect(pages).toEqual([
      { rows: rows.slice(0, 2), totalCount: 3 },
      { rows: rows.slice(2), totalCount: 3 },
      { rows: [], totalCount: 3 },
    ]);
  });

  describe('L3 promotions', () => {
    const AT = manilaTime('2026-11-10');
    let customerId: string;
    let serviceId: string;
    let tenant: FixtureTenant;

    interface Applied {
      id?: string;
      promotionId: string | null;
      appliedAt?: Date;
      code?: string;
      name: string;
    }

    function orderFor(customer: string): Promise<FixtureOrder> {
      return pricedOrder(tenant, { customerId: customer, serviceId, at: AT });
    }

    // An invoice with a discount from the given snapshot.
    async function discounted(
      customer: string,
      discountMinorUnits: number,
      applied: Applied,
    ): Promise<void> {
      const order = await orderFor(customer);
      await fixture.addInvoice(tenant, {
        appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
          appliedAt: AT,
          ...applied,
          discountMinorUnits,
          order,
        }),
        discountMinorUnits,
        issueDate: AT,
        order,
        orderLineAmounts: [1000],
      });
    }

    function readPromotions(page: ReportPage = WHOLE_LIST) {
      return readOne((manager) =>
        lists.promotionUsage(manager, NOVEMBER, page, tenant.id),
      );
    }

    beforeEach(async () => {
      tenant = await fixture.addTenant();
      customerId = await fixture.addCustomer(tenant, 'Ana');
      serviceId = await fixture.addService(tenant, 'Wash');
    });

    it('gives one row per promotion, with each customer counted once', async () => {
      const ben = await fixture.addCustomer(tenant, 'Ben');
      // By id alone, the rows below would come in the opposite order.
      const [summer, rainy, welcome] = ['0', '7', 'f'].map(idStarting);
      // Rainy day: Ana twice and Ben once; its name changed over time.
      await discounted(customerId, 100, {
        promotionId: rainy,
        appliedAt: manilaTime('2026-11-08'),
        code: 'NEW',
        name: 'Rainy day, newest',
      });
      await discounted(customerId, 50, {
        promotionId: rainy,
        appliedAt: manilaTime('2026-11-06'),
        code: 'OLD',
        name: 'Rainy day',
      });
      await discounted(ben, 30, {
        promotionId: rainy,
        appliedAt: manilaTime('2026-11-07'),
        name: 'Rainy day, no code',
      });
      // Summer: as much discount as Rainy day on fewer invoices. Two
      // snapshots of one time: the highest id names it.
      await discounted(customerId, 90, {
        id: idStarting('f'),
        promotionId: summer,
        code: 'HIGH',
        name: 'Summer, highest id',
      });
      await discounted(customerId, 90, {
        id: idStarting('0'),
        promotionId: summer,
        name: 'Summer, lowest id',
      });
      await discounted(ben, 200, { promotionId: welcome, name: 'Welcome' });
      // Neither of these is a counted invoice with a discount.
      await fixture.addInvoice(tenant, {
        discountMinorUnits: 700,
        issueDate: AT,
        order: await orderFor(ben),
        orderLineAmounts: [1000],
        voidedAt: AT,
      });
      await fixture.addInvoice(tenant, {
        issueDate: AT,
        order: await orderFor(ben),
        orderLineAmounts: [1000],
      });

      const rows = [
        {
          promotionId: welcome,
          code: null,
          customerCount: 1,
          discountMinorUnits: 200,
          invoiceCount: 1,
          name: 'Welcome',
        },
        {
          promotionId: rainy,
          code: 'NEW',
          customerCount: 2,
          discountMinorUnits: 180,
          invoiceCount: 3,
          name: 'Rainy day, newest',
        },
        {
          promotionId: summer,
          code: 'HIGH',
          customerCount: 1,
          discountMinorUnits: 180,
          invoiceCount: 2,
          name: 'Summer, highest id',
        },
      ];
      const { promotions, summary } = await readReports(tenant, NOVEMBER);
      expect(promotions).toEqual({ rows, totalCount: 3 });
      expect(summary.totals.revenue.discountMinorUnits).toBe(560);

      expect(await readPromotions({ limit: 1, offset: 1 })).toEqual({
        rows: [rows[1]],
        totalCount: 3,
      });
      expect(await readPromotions({ limit: 1, offset: 3 })).toEqual({
        rows: [],
        totalCount: 3,
      });
    });

    it.each([
      ['no applied promotion', () => Promise.resolve(null)],
      [
        'an applied promotion that does not exist',
        () => Promise.resolve(randomUUID()),
      ],
      [
        'an applied promotion with no promotion id',
        (order: FixtureOrder) =>
          fixture.addAppliedPromotion(tenant, {
            promotionId: null,
            appliedAt: AT,
            discountMinorUnits: 40,
            name: 'Untraceable',
            order,
          }),
      ],
    ])(
      'fails when a discounted invoice has %s',
      async (
        _case,
        pointer: (order: FixtureOrder) => Promise<string | null>,
      ) => {
        await discounted(customerId, 100, {
          promotionId: randomUUID(),
          name: 'Traceable',
        });
        expect((await readPromotions()).totalCount).toBe(1);

        const order = await orderFor(customerId);
        const invoiceId = await fixture.addInvoice(tenant, {
          appliedPromotionId: await pointer(order),
          discountMinorUnits: 40,
          issueDate: AT,
          order,
          orderLineAmounts: [1000],
        });
        // Whichever page is asked for: the whole report fails.
        for (const page of [WHOLE_LIST, { limit: 1, offset: 5 }]) {
          await expect(readPromotions(page)).rejects.toThrow(
            `The discount of invoice ${invoiceId} cannot be traced`,
          );
        }
      },
    );
  });

  describe('L4 ranking', () => {
    const OCTOBER = manilaTime('2026-10-10');
    let serviceId: string;
    let tenant: FixtureTenant;

    beforeEach(async () => {
      tenant = await fixture.addTenant();
      serviceId = await fixture.addService(tenant, 'Wash');
    });

    // An October invoice, so that only its payments fall in November.
    async function octoberInvoice(
      customerId: string,
      voidedAt?: Date,
    ): Promise<string> {
      return fixture.addInvoice(tenant, {
        issueDate: OCTOBER,
        order: await pricedOrder(tenant, {
          customerId,
          serviceId,
          at: OCTOBER,
        }),
        orderLineAmounts: [1000],
        voidedAt,
      });
    }

    // A payment, and a refund of part or all of it.
    async function pay(
      invoiceId: string,
      amountMinorUnits: number,
      day: string,
      refund?: { amountMinorUnits: number; day: string },
    ): Promise<void> {
      const paymentId = await fixture.addPayment(tenant, {
        invoiceId,
        amountMinorUnits,
        paidAt: manilaTime(day),
      });
      if (refund) {
        await fixture.addPayment(tenant, {
          invoiceId,
          refundedPaymentId: paymentId,
          amountMinorUnits: refund.amountMinorUnits,
          paidAt: manilaTime(refund.day),
        });
      }
    }

    async function order(
      customerId: string,
      count: number,
      status?: LaundryOrderStatus,
    ): Promise<void> {
      for (let index = 0; index < count; index += 1) {
        await fixture.addOrder(tenant, {
          customerId,
          createdAt: manilaTime('2026-11-15'),
          status,
        });
      }
    }

    it('ranks payments, refunds and orders, in both orders', async () => {
      const ids: Record<string, string> = {};
      for (const name of ['Ana', 'Ben', 'Cy', 'Dee', 'Eve', 'Fay', 'Gil']) {
        ids[name] = await fixture.addCustomer(tenant, name);
      }
      // Ana: two invoices, one refunded in part.
      await order(ids.Ana, 1);
      await pay(await octoberInvoice(ids.Ana), 600, '2026-11-03', {
        amountMinorUnits: 300,
        day: '2026-11-04',
      });
      await pay(await octoberInvoice(ids.Ana), 400, '2026-11-05');
      // Ben: refunded in full.
      await order(ids.Ben, 2);
      await pay(await octoberInvoice(ids.Ben), 500, '2026-11-03', {
        amountMinorUnits: 500,
        day: '2026-11-04',
      });
      // Cy: only a refund of an October payment.
      await pay(await octoberInvoice(ids.Cy), 1000, '2026-10-20', {
        amountMinorUnits: 400,
        day: '2026-11-04',
      });
      // Dee: only orders.
      await order(ids.Dee, 3);
      // Eve: only a payment, on an invoice refunded and voided in December.
      await pay(
        await octoberInvoice(ids.Eve, manilaTime('2026-12-03')),
        250,
        '2026-11-06',
        { amountMinorUnits: 250, day: '2026-12-02' },
      );
      // Fay's orders do not count, and Gil's payment is not completed.
      await order(ids.Fay, 1, LaundryOrderStatus.CANCELLED);
      await order(ids.Fay, 1, LaundryOrderStatus.REJECTED);
      await fixture.addPayment(tenant, {
        invoiceId: await octoberInvoice(ids.Gil),
        amountMinorUnits: 900,
        paidAt: manilaTime('2026-11-07'),
        status: PaymentRecordStatus.PENDING,
      });

      const ana = { names: ['Ana'], orders: 1, received: 1000, refunded: 300 };
      const ben = { names: ['Ben'], orders: 2, received: 500, refunded: 500 };
      const cy = { names: ['Cy'], refunded: 400 };
      const dee = { names: ['Dee'], orders: 3 };
      const eve = { names: ['Eve'], received: 250 };
      const { activity, payments, rankingByMoney, rankingByOrders } =
        await readReports(tenant, NOVEMBER);
      expect(rankingByMoney).toEqual(rankingOf(ids, [ana, eve, dee, ben, cy]));
      expect(rankingByOrders).toEqual(rankingOf(ids, [dee, ben, ana, eve, cy]));
      expect(sumOf(rankingByMoney.rows, (row) => row.keptMinorUnits)).toBe(
        payments.totals.keptMinorUnits,
      );
      expect(sumOf(rankingByMoney.rows, (row) => row.orderCount)).toBe(
        activity.createdOrderCount,
      );
    });

    it.each([MONEY_KEPT, ORDERS])(
      '%s: equal customers keep their places over all pages',
      async (rankingOrder) => {
        const ids: Record<string, string> = {};
        const tied = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
        for (const name of ['First', ...tied, 'Last']) {
          ids[name] = await fixture.addCustomer(tenant, name);
        }
        // The tied customers have only money that came and went, so they
        // reach the ranking in the order of their random invoice ids.
        for (const name of tied) {
          await pay(await octoberInvoice(ids[name]), 80, '2026-11-03', {
            amountMinorUnits: 80,
            day: '2026-11-04',
          });
        }
        await order(ids.First, 1);
        await pay(await octoberInvoice(ids.First), 10, '2026-11-03');
        await pay(await octoberInvoice(ids.Last), 5, '2026-10-20', {
          amountMinorUnits: 5,
          day: '2026-11-04',
        });

        const names = jest.spyOn(
          app.get(CustomerNamesReader, { strict: false }),
          'findNames',
        );
        const pages = await readPages(4, (manager, page) =>
          lists.customerRanking(
            manager,
            NOVEMBER,
            rankingOrder,
            page,
            tenant.id,
          ),
        );
        const namesRead = names.mock.calls.map(
          ([, customerIds]) => customerIds,
        );

        const byId = tied
          .map((name) => ids[name])
          .sort((a, b) => (a < b ? -1 : 1));
        const expected = [ids.First, ...byId, ids.Last];
        const read = pages.map(({ rows }) => rows.map((row) => row.customerId));
        expect(read).toEqual([
          expected.slice(0, 4),
          expected.slice(4, 8),
          expected.slice(8),
          [],
        ]);
        expect(pages.map((page) => page.totalCount)).toEqual([9, 9, 9, 9]);
        // Names are read for the rows of each page and no others.
        expect(namesRead).toEqual(read);
      },
    );
  });

  it('fails the ranking when a customer’s name cannot be found', async () => {
    const tenant = await fixture.addTenant();
    await fixture.addOrder(tenant, {
      customerId: await fixture.addCustomer(tenant, 'Ana'),
      createdAt: manilaTime('2026-11-15'),
    });
    // The database's foreign keys rule this out, so the reader is made to
    // miss.
    jest
      .spyOn(app.get(CustomerNamesReader, { strict: false }), 'findNames')
      .mockResolvedValueOnce(new Map());
    await expect(readReports(tenant, NOVEMBER)).rejects.toThrow(
      'was not found',
    );
  });

  it('fails the activity and the ranking when a payment’s customer cannot be found', async () => {
    const tenant = await fixture.addTenant();
    const at = manilaTime('2026-11-15');
    const invoiceId = await fixture.addInvoice(tenant, {
      issueDate: at,
      order: await pricedOrder(tenant, {
        customerId: await fixture.addCustomer(tenant, 'Ana'),
        serviceId: await fixture.addService(tenant, 'Wash'),
        at,
      }),
      orderLineAmounts: [1000],
    });
    await fixture.addPayment(tenant, {
      invoiceId,
      amountMinorUnits: 400,
      paidAt: at,
    });
    // The database's foreign keys rule this out, so the reader is made to
    // miss.
    jest
      .spyOn(
        app.get(BilledAmountsReader, { strict: false }),
        'customerIdsByInvoice',
      )
      .mockResolvedValue(new Map());
    for (const read of [
      (manager: EntityManager) =>
        reports.customerActivity(manager, NOVEMBER, tenant.id),
      (manager: EntityManager) =>
        lists.customerRanking(
          manager,
          NOVEMBER,
          MONEY_KEPT,
          WHOLE_LIST,
          tenant.id,
        ),
    ]) {
      await expect(readOne<unknown>(read)).rejects.toThrow(
        `Invoice ${invoiceId} has payments but no customer`,
      );
    }
  });

  it('L5 names: the ranking shows the current name after a rename', async () => {
    const tenant = await fixture.addTenant();
    const customerId = await fixture.addCustomer(tenant, 'Ana Cruz');
    await fixture.addOrder(tenant, {
      customerId,
      createdAt: manilaTime('2026-11-15'),
    });
    const before = await readReports(tenant, NOVEMBER);
    const ranking = (name: string) =>
      rankingOf({ [name]: customerId }, [{ names: [name], orders: 1 }]);
    expect(before.rankingByMoney).toEqual(ranking('Ana Cruz'));

    await app.get(CustomersService, { strict: false }).update(customerId, {
      actorId: tenant.owner.id,
      tenantId: tenant.id,
      fullName: 'Ana Reyes',
    });
    expect(await readReports(tenant, NOVEMBER)).toEqual({
      ...before,
      rankingByMoney: ranking('Ana Reyes'),
      rankingByOrders: ranking('Ana Reyes'),
    });
  });

  // Spec §4.12, in centavos. `asOf` is the day the reports are read: the
  // rows recorded on 5 December exist only on the 6th.
  describe('X1 worked example', () => {
    const NOVEMBER_30 = manilaTime('2026-11-30');
    const DECEMBER_5 = manilaTime('2026-12-05');

    async function seedExample(asOf: '4 December' | '6 December') {
      const tenant = await fixture.addTenant();
      const ana = await fixture.addCustomer(tenant, 'Ana');
      const ben = await fixture.addCustomer(tenant, 'Ben');
      const serviceId = await fixture.addService(tenant, 'Wash');
      const addOnId = await fixture.addAddOn(tenant, 'Softener');

      const anaOrder = await fixture.addOrder(tenant, {
        customerId: ana,
        createdAt: NOVEMBER_30,
        priced: {
          at: NOVEMBER_30,
          lines: [
            flatLine(serviceId, 80_000),
            {
              addOnId,
              amountMinorUnits: 20_000,
              description: 'Softener',
              quantity: 1,
              unit: PricingUnit.FLAT,
            },
          ],
        },
        weightGrams: 5000,
      });
      const anaInvoice = await fixture.addInvoice(tenant, {
        appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
          appliedAt: NOVEMBER_30,
          discountMinorUnits: 10_000,
          name: 'X',
          order: anaOrder,
        }),
        collectionFeeMinorUnits: 10_000,
        discountMinorUnits: 10_000,
        issueDate: NOVEMBER_30,
        order: anaOrder,
        orderLineAmounts: [80_000, 20_000],
      });
      const anaPayment = await fixture.addPayment(tenant, {
        invoiceId: anaInvoice,
        amountMinorUnits: 100_000,
        paidAt: NOVEMBER_30,
      });

      const benOrder = await pricedOrder(tenant, {
        customerId: ben,
        serviceId,
        amountMinorUnits: 100_000,
        at: NOVEMBER_30,
        weightGrams: 4000,
      });
      const later = asOf === '6 December';
      const benInvoice = await fixture.addInvoice(tenant, {
        issueDate: NOVEMBER_30,
        order: benOrder,
        orderLineAmounts: [100_000],
        voidedAt: later ? DECEMBER_5 : undefined,
      });
      if (later) {
        await fixture.addPayment(tenant, {
          invoiceId: anaInvoice,
          refundedPaymentId: anaPayment,
          amountMinorUnits: 30_000,
          paidAt: DECEMBER_5,
        });
        await fixture.addInvoice(tenant, {
          appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
            appliedAt: DECEMBER_5,
            discountMinorUnits: 20_000,
            name: 'Y',
            order: benOrder,
          }),
          replacesInvoiceId: benInvoice,
          discountMinorUnits: 20_000,
          issueDate: DECEMBER_5,
          order: benOrder,
          orderLineAmounts: [100_000],
        });
      }
      return {
        addOnId,
        serviceId,
        customerIds: { Ana: ana, Ben: ben },
        tenant,
      };
    }

    // The one row of a promotion used on one invoice.
    const usedOnce = (name: string, discountMinorUnits: number) => ({
      rows: [
        {
          promotionId: expect.any(String),
          code: null,
          customerCount: 1,
          discountMinorUnits,
          invoiceCount: 1,
          name,
        },
      ],
      totalCount: 1,
    });

    // Both orders are of 30 November, whatever happened to the invoices.
    function expectNovemberLists(
      november: Awaited<ReturnType<typeof readReports>>,
      seeded: Awaited<ReturnType<typeof seedExample>>,
    ): void {
      const { addOnId, customerIds, serviceId } = seeded;
      expect(november.promotions).toEqual(usedOnce('X', 10_000));
      // Ana ₱1,000 (1 order), Ben ₱0 (1 order).
      const ranking = rankingOf(customerIds, [
        { names: ['Ana'], orders: 1, received: 100_000 },
        { names: ['Ben'], orders: 1 },
      ]);
      expect(november.rankingByMoney).toEqual(ranking);
      expect(november.rankingByOrders).toEqual(ranking);
      expect(november.usage).toEqual({
        rows: [
          {
            itemId: serviceId,
            itemCount: 0,
            kind: 'SERVICE',
            lineAmountMinorUnits: 180_000,
            name: 'Wash',
            orderCount: 2,
            weightGrams: 0,
          },
          {
            itemId: addOnId,
            itemCount: 0,
            kind: 'ADD_ON',
            lineAmountMinorUnits: 20_000,
            name: 'Softener',
            orderCount: 1,
            weightGrams: 0,
          },
        ],
        totalCount: 2,
      });
    }

    const NOVEMBER_PAYMENTS = {
      keptMinorUnits: 100_000,
      receivedMinorUnits: 100_000,
      refundedMinorUnits: 0,
    };

    it('reads November and December as on 6 December', async () => {
      const seeded = await seedExample('6 December');
      const { customerIds, tenant } = seeded;

      const november = await readReports(tenant, NOVEMBER);
      expectNovemberLists(november, seeded);
      expect(november.summary.totals).toEqual({
        payments: NOVEMBER_PAYMENTS,
        revenue: {
          discountMinorUnits: 10_000,
          feesMinorUnits: 10_000,
          grossMinorUnits: 100_000,
          invoiceCount: 1,
          netMinorUnits: 100_000,
          subtotalMinorUnits: 110_000,
        },
        volume: { orderCount: 2, weightGrams: 9000 },
      });
      expect(november.payments).toEqual({
        methods: allMethods({ CASH: NOVEMBER_PAYMENTS }),
        totals: NOVEMBER_PAYMENTS,
      });
      expect(november.receivables).toEqual({
        creditMinorUnits: 0,
        outstandingMinorUnits: 30_000,
        statuses: allStatuses({
          PARTIALLY_PAID: {
            amountPaidMinorUnits: 70_000,
            invoiceCount: 1,
            netMinorUnits: 100_000,
          },
        }),
      });
      expect(november.activity).toEqual({
        createdOrderCount: 2,
        customersWhoPaidCount: 1,
        customersWithOrdersCount: 2,
      });
      expect(
        november.delivery.directions.map((d) => d.feesBilledMinorUnits),
      ).toEqual([10_000, 0]);

      const december = await readReports(tenant, DECEMBER);
      const decemberPayments = {
        keptMinorUnits: -30_000,
        receivedMinorUnits: 0,
        refundedMinorUnits: 30_000,
      };
      expect(december.summary.totals).toEqual({
        payments: decemberPayments,
        revenue: {
          discountMinorUnits: 20_000,
          feesMinorUnits: 0,
          grossMinorUnits: 100_000,
          invoiceCount: 1,
          netMinorUnits: 80_000,
          subtotalMinorUnits: 100_000,
        },
        volume: NO_VOLUME,
      });
      expect(december.payments).toEqual({
        methods: allMethods({ CASH: decemberPayments }),
        totals: decemberPayments,
      });
      expect(december.receivables).toEqual({
        creditMinorUnits: 0,
        outstandingMinorUnits: 80_000,
        statuses: allStatuses({
          UNPAID: {
            amountPaidMinorUnits: 0,
            invoiceCount: 1,
            netMinorUnits: 80_000,
          },
        }),
      });
      expect(december.activity).toEqual({
        createdOrderCount: 0,
        customersWhoPaidCount: 0,
        customersWithOrdersCount: 0,
      });
      expect(
        december.delivery.directions.map((d) => d.feesBilledMinorUnits),
      ).toEqual([0, 0]);
      expect(december.promotions).toEqual(usedOnce('Y', 20_000));
      // Ana −₱300 (0 orders), and nobody else.
      const ranking = rankingOf(customerIds, [
        { names: ['Ana'], refunded: 30_000 },
      ]);
      expect(december.rankingByMoney).toEqual(ranking);
      expect(december.rankingByOrders).toEqual(ranking);
      expect(december.usage).toEqual(EMPTY_LIST);
    });

    it('reads November as on 4 December, before Ben’s void', async () => {
      const seeded = await seedExample('4 December');
      const { tenant } = seeded;
      const november = await readReports(tenant, NOVEMBER);
      expectNovemberLists(november, seeded);
      expect(november.summary.totals).toEqual({
        payments: NOVEMBER_PAYMENTS,
        revenue: {
          discountMinorUnits: 10_000,
          feesMinorUnits: 10_000,
          grossMinorUnits: 200_000,
          invoiceCount: 2,
          netMinorUnits: 200_000,
          subtotalMinorUnits: 210_000,
        },
        volume: { orderCount: 2, weightGrams: 9000 },
      });
      expect(november.receivables).toEqual({
        creditMinorUnits: 0,
        outstandingMinorUnits: 100_000,
        statuses: allStatuses({
          PAID: {
            amountPaidMinorUnits: 100_000,
            invoiceCount: 1,
            netMinorUnits: 100_000,
          },
          UNPAID: {
            amountPaidMinorUnits: 0,
            invoiceCount: 1,
            netMinorUnits: 100_000,
          },
        }),
      });
      expect((await readReports(tenant, DECEMBER)).summary.totals).toEqual(
        NO_FIGURES,
      );
    });
  });

  // One month with every kind of row the reports treat differently, for X2
  // and X3. `promotionId` is the promotion the discount came from.
  async function seedMixedMonth(
    tenant: FixtureTenant,
    options: { addOnId: string; promotionId?: string; serviceId: string },
  ): Promise<void> {
    const { addOnId, promotionId, serviceId } = options;
    const ana = await fixture.addCustomer(tenant, 'Ana');
    const ben = await fixture.addCustomer(tenant, 'Ben');
    const T = LaundryLogisticsEventType;

    // Ana: both fees and a discount, overpaid in two ways, partly refunded.
    const at = manilaTime('2026-11-03');
    const anaOrder = await fixture.addOrder(tenant, {
      customerId: ana,
      createdAt: at,
      priced: {
        at,
        lines: [
          flatLine(serviceId, 700),
          {
            addOnId,
            amountMinorUnits: 300,
            description: 'Softener',
            quantity: 2,
            unit: PricingUnit.PER_ITEM,
          },
        ],
      },
      weightGrams: 2500,
    });
    const anaInvoice = await fixture.addInvoice(tenant, {
      appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
        promotionId,
        appliedAt: at,
        discountMinorUnits: 150,
        name: 'Rainy day',
        order: anaOrder,
      }),
      collectionFeeMinorUnits: 80,
      discountMinorUnits: 150,
      issueDate: at,
      order: anaOrder,
      orderLineAmounts: [700, 300],
      returnDeliveryFeeMinorUnits: 45,
    });
    const anaPayment = await fixture.addPayment(tenant, {
      invoiceId: anaInvoice,
      amountMinorUnits: 1100,
      method: PaymentMethod.GCASH,
      paidAt: manilaTime('2026-11-04'),
    });
    await fixture.addPayment(tenant, {
      invoiceId: anaInvoice,
      refundedPaymentId: anaPayment,
      amountMinorUnits: 60,
      method: PaymentMethod.CASH,
      paidAt: manilaTime('2026-11-20'),
    });
    await fixture.addPayment(tenant, {
      invoiceId: anaInvoice,
      amountMinorUnits: 9999,
      paidAt: manilaTime('2026-11-20'),
      status: PaymentRecordStatus.PENDING,
    });
    await fixture.addLeg(tenant, {
      direction: COLLECTION,
      events: [
        { at, type: T.CREATED },
        { at, type: T.SCHEDULED },
        { at, type: T.FAILED },
      ],
      feeMinorUnits: 80,
      order: anaOrder,
    });

    // Ben: an unpaid invoice with one fee; and one that was paid, refunded
    // in full the next day, then voided.
    const benAt = manilaTime('2026-11-17');
    await fixture.addInvoice(tenant, {
      issueDate: benAt,
      order: await pricedOrder(tenant, {
        customerId: ben,
        serviceId,
        amountMinorUnits: 2000,
        at: benAt,
      }),
      orderLineAmounts: [2000],
      returnDeliveryFeeMinorUnits: 55,
    });
    const voided = await fixture.addInvoice(tenant, {
      issueDate: benAt,
      order: await pricedOrder(tenant, {
        customerId: ben,
        serviceId,
        amountMinorUnits: 400,
        at: benAt,
      }),
      orderLineAmounts: [400],
      voidedAt: manilaTime('2026-11-19'),
    });
    const voidedPayment = await fixture.addPayment(tenant, {
      invoiceId: voided,
      amountMinorUnits: 400,
      method: PaymentMethod.CARD,
      paidAt: benAt,
    });
    await fixture.addPayment(tenant, {
      invoiceId: voided,
      refundedPaymentId: voidedPayment,
      amountMinorUnits: 400,
      method: PaymentMethod.CARD,
      paidAt: manilaTime('2026-11-18'),
    });
  }

  it('X2 reconciliation: every stated equality holds on one mixed month', async () => {
    const tenant = await fixture.addTenant();
    await seedMixedMonth(tenant, {
      addOnId: await fixture.addAddOn(tenant, 'Softener'),
      serviceId: await fixture.addService(tenant, 'Wash'),
    });
    const {
      activity,
      delivery,
      payments,
      promotions,
      rankingByMoney,
      rankingByOrders,
      receivables,
      summary,
    } = await readReports(tenant, NOVEMBER, DAY);
    const { revenue } = summary.totals;

    // §3 and §4.3: the invoice groups, against the invoice rows.
    expect(summary.buckets).toHaveLength(30);
    expectTotalsToSumBuckets(summary);
    expect(revenue.subtotalMinorUnits).toBe(
      revenue.grossMinorUnits + revenue.feesMinorUnits,
    );
    expect(revenue.netMinorUnits).toBe(
      revenue.subtotalMinorUnits - revenue.discountMinorUnits,
    );
    const [invoices]: Record<string, number>[] = await dataSource.query(
      `SELECT COUNT(*)::int AS "invoiceCount",
              SUM("subtotalMinorUnits")::int AS "subtotalMinorUnits",
              SUM("discountMinorUnits")::int AS "discountMinorUnits",
              SUM("totalMinorUnits")::int AS "netMinorUnits"
         FROM "invoice_entity"
        WHERE "tenantId" = $1 AND "paymentStatus" <> 'VOID'`,
      [tenant.id],
    );
    expect(revenue).toMatchObject(invoices);
    expect(revenue).toMatchObject({ invoiceCount: 2, netMinorUnits: 3030 });

    // §4.4: a raw sum over the payment rows, the methods and §4.3.
    const [moved]: Record<string, number>[] = await dataSource.query(
      `SELECT SUM("amountMinorUnits") FILTER (WHERE "type" = 'PAYMENT')::int
                AS "receivedMinorUnits",
              SUM("amountMinorUnits") FILTER (WHERE "type" = 'REFUND')::int
                AS "refundedMinorUnits"
         FROM "payment_entity"
        WHERE "tenantId" = $1 AND "status" = 'COMPLETED'`,
      [tenant.id],
    );
    expect(moved).toEqual({
      receivedMinorUnits: 1500,
      refundedMinorUnits: 460,
    });
    expect(payments.totals).toEqual({ ...moved, keptMinorUnits: 1040 });
    expect(summary.totals.payments).toEqual(payments.totals);
    for (const name of [
      'keptMinorUnits',
      'receivedMinorUnits',
      'refundedMinorUnits',
    ] as const) {
      expect(sumOf(payments.methods, (row) => row[name])).toBe(
        payments.totals[name],
      );
    }

    // §4.5: the statuses cover the counted invoices.
    expect(sumOf(receivables.statuses, (row) => row.netMinorUnits)).toBe(
      revenue.netMinorUnits,
    );
    expect(sumOf(receivables.statuses, (row) => row.invoiceCount)).toBe(
      revenue.invoiceCount,
    );
    expect(receivables).toMatchObject({
      creditMinorUnits: 65,
      outstandingMinorUnits: 2055,
    });

    // §4.7: the promotions make up the discount.
    expect(sumOf(promotions.rows, (row) => row.discountMinorUnits)).toBe(
      revenue.discountMinorUnits,
    );
    expect(revenue.discountMinorUnits).toBe(150);

    // §4.8: three created orders, and Ben paid although his invoice is void.
    expect(activity).toEqual({
      createdOrderCount: 3,
      customersWhoPaidCount: 2,
      customersWithOrdersCount: 2,
    });
    // Either order of the ranking adds up to the money kept and the orders.
    for (const { rows, totalCount } of [rankingByMoney, rankingByOrders]) {
      expect(totalCount).toBe(2);
      expect(sumOf(rows, (row) => row.keptMinorUnits)).toBe(
        payments.totals.keptMinorUnits,
      );
      expect(sumOf(rows, (row) => row.orderCount)).toBe(
        activity.createdOrderCount,
      );
    }

    // §4.9: the two directions make up the fees.
    expect(delivery.directions.map((row) => row.feesBilledMinorUnits)).toEqual([
      80, 100,
    ]);
    expect(revenue.feesMinorUnits).toBe(180);
  });

  it('X3 history does not change with the catalog, prices or promotions', async () => {
    const tenant = await fixture.addTenant();
    const actor = { actorId: tenant.owner.id, tenantId: tenant.id };
    const addOns = app.get(AddOnsService, { strict: false });
    const pricingRules = app.get(PricingRulesService, { strict: false });
    const promotions = app.get(PromotionsService, { strict: false });
    const services = app.get(ServicesService, { strict: false });

    const addOnId = await fixture.addAddOn(tenant, 'Softener');
    const serviceId = await fixture.addService(tenant, 'Wash');
    const promotion = await promotions.createPromotion({
      ...actor,
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 150,
      name: 'Rainy day',
      startsAt: manilaTime('2026-11-01'),
    });
    for (const target of [{ serviceId }, { addOnId }]) {
      await pricingRules.createPricingRule({
        ...actor,
        ...target,
        priceMinorUnits: 700,
      });
    }
    await seedMixedMonth(tenant, {
      addOnId,
      promotionId: promotion.id,
      serviceId,
    });
    const before = await readReports(tenant, NOVEMBER, DAY);
    expect(before.summary.totals.revenue.invoiceCount).toBe(2);
    expect(before.promotions.rows).toMatchObject([
      { promotionId: promotion.id, name: 'Rainy day' },
    ]);
    expect(before.usage.rows.map((row) => row.name)).toEqual([
      'Wash',
      'Softener',
    ]);
    expect(before.rankingByMoney.totalCount).toBe(2);

    const service = await services.updateService(serviceId, {
      ...actor,
      active: false,
      name: 'Wash, renamed',
    });
    const addOn = await addOns.updateAddOn(addOnId, {
      ...actor,
      name: 'Softener, renamed',
      priceMinorUnits: 12_345,
    });
    expect([service.name, addOn.name, addOn.priceMinorUnits]).toEqual([
      'Wash, renamed',
      'Softener, renamed',
      12_345,
    ]);
    for (const target of [{ serviceId }, { addOnId }]) {
      const rule = await pricingRules.createPricingRule({
        ...actor,
        ...target,
        priceMinorUnits: 99_900,
      });
      expect(rule.priceMinorUnits).toBe(99_900);
    }
    const edited = await promotions.updatePromotion({
      ...actor,
      id: promotion.id,
      code: 'RENAMED',
      discountValue: 777,
      name: 'Dry day',
    });
    expect(edited).toMatchObject({ discountValue: 777, name: 'Dry day' });
    const inactive = await promotions.deactivatePromotion({
      ...actor,
      id: promotion.id,
    });
    expect(inactive.status).toBe('INACTIVE');

    expect(await readReports(tenant, NOVEMBER, DAY)).toEqual(before);
  });

  // The §4.2 rule 8 table. Each later fact is recorded now, through its real
  // service, on a finished month. `withChanges` states every figure that
  // moves, and equality with the rest of the earlier reading that no other
  // does. With one MONTH bucket, a summary figure moves in both places.
  describe('X4 later facts', () => {
    interface FinishedMonth {
      newcomerInvoiceId: string;
      octoberInvoiceId: string;
      partlyPaidPaymentId: string;
      returnLegId: string;
      unpaidInvoiceId: string;
      welcomePromotionId: string;
      actor: { actorId: string; tenantId: string };
      before: Awaited<ReturnType<typeof readReports>>;
      customerIds: Record<string, string>;
      pricedOrder: FixtureOrder;
      tenant: FixtureTenant;
      unpricedOrder: FixtureOrder;
    }

    let month: FinishedMonth;
    let invoicesService: InvoicesService;
    let ordersService: LaundryOrdersService;
    let paymentsService: PaymentsService;

    function summaryChanges(
      changes: Record<string, number>,
    ): Record<string, number> {
      return Object.fromEntries(
        Object.entries(changes).flatMap(([path, change]) => [
          [`summary.totals.${path}`, change],
          [`summary.buckets.2026-11-01.${path}`, change],
        ]),
      );
    }

    // `movedLists` holds the lists that gain, lose or move a row, in full.
    async function expectChanges(
      changes: Record<string, number>,
      movedLists: Partial<FinishedMonth['before']> = {},
    ): Promise<void> {
      expect(await readReports(month.tenant, NOVEMBER)).toEqual({
        ...withChanges(month.before, changes),
        ...movedLists,
      });
    }

    // Both rankings. The two orders agree while every ranked customer has one
    // order of the month.
    function rankings(byMoney: RankedGroup[], byOrders = byMoney) {
      return {
        rankingByMoney: rankingOf(month.customerIds, byMoney),
        rankingByOrders: rankingOf(month.customerIds, byOrders),
      };
    }

    function recordPayment(
      invoiceId: string,
      amountMinorUnits: number,
      method: PaymentMethod,
      paidAt: Date,
    ) {
      return paymentsService.record({
        ...month.actor,
        invoiceId,
        amountMinorUnits,
        idempotencyKey: randomUUID(),
        method,
        paidAt,
      });
    }

    beforeAll(() => {
      invoicesService = app.get(InvoicesService, { strict: false });
      ordersService = app.get(LaundryOrdersService, { strict: false });
      paymentsService = app.get(PaymentsService, { strict: false });
    });

    beforeEach(async () => {
      const tenant = await fixture.addTenant();
      const serviceId = await fixture.addService(tenant, 'Wash');
      const addOnId = await fixture.addAddOn(tenant, 'Softener');
      const [ana, ben, cy, dee, eve] = await Promise.all(
        ['Ana', 'Ben', 'Cy', 'Dee', 'Eve'].map((name) =>
          fixture.addCustomer(tenant, name),
        ),
      );

      // Ana: an October invoice and an unpaid November one with a fee and a
      // discount.
      const october = manilaTime('2026-10-15');
      const octoberInvoiceId = await fixture.addInvoice(tenant, {
        issueDate: october,
        order: await pricedOrder(tenant, {
          customerId: ana,
          serviceId,
          amountMinorUnits: 5000,
          at: october,
        }),
        orderLineAmounts: [5000],
      });
      const anaAt = manilaTime('2026-11-10');
      const anaOrder = await pricedOrder(tenant, {
        customerId: ana,
        serviceId,
        amountMinorUnits: 9000,
        at: anaAt,
        weightGrams: 3000,
      });
      const unpaidInvoiceId = await fixture.addInvoice(tenant, {
        appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
          appliedAt: anaAt,
          discountMinorUnits: 700,
          name: 'Rainy day',
          order: anaOrder,
        }),
        collectionFeeMinorUnits: 400,
        discountMinorUnits: 700,
        issueDate: anaAt,
        order: anaOrder,
        orderLineAmounts: [9000],
      });

      // Ben: partly paid within the month, with a second item, another
      // promotion and a return trip requested.
      const benAt = manilaTime('2026-11-12');
      const benOrder = await fixture.addOrder(tenant, {
        customerId: ben,
        createdAt: benAt,
        priced: {
          at: benAt,
          lines: [
            flatLine(serviceId, 4500),
            {
              addOnId,
              amountMinorUnits: 1500,
              description: 'Softener',
              quantity: 3,
              unit: PricingUnit.PER_ITEM,
            },
          ],
        },
        weightGrams: 2000,
      });
      const welcomePromotionId = randomUUID();
      const partlyPaidInvoiceId = await fixture.addInvoice(tenant, {
        appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
          promotionId: welcomePromotionId,
          appliedAt: benAt,
          discountMinorUnits: 200,
          name: 'Welcome',
          order: benOrder,
        }),
        discountMinorUnits: 200,
        issueDate: benAt,
        order: benOrder,
        orderLineAmounts: [4500, 1500],
      });
      const partlyPaidPaymentId = await fixture.addPayment(tenant, {
        invoiceId: partlyPaidInvoiceId,
        amountMinorUnits: 2500,
        method: PaymentMethod.GCASH,
        paidAt: benAt,
      });
      const returnLegId = await fixture.addLeg(tenant, {
        direction: RETURN_DELIVERY,
        events: [{ at: benAt, type: LaundryLogisticsEventType.CREATED }],
        order: benOrder,
      });

      // Cy and Dee have one order each: priced and not invoiced, and not
      // priced.
      const cyOrder = await pricedOrder(tenant, {
        customerId: cy,
        serviceId,
        at: manilaTime('2026-11-14'),
        weightGrams: 1500,
      });
      const deeOrder = await fixture.addOrder(tenant, {
        customerId: dee,
        createdAt: manilaTime('2026-11-15'),
      });

      // Eve: only an October invoice, so November does not have this customer yet.
      const newcomerInvoiceId = await fixture.addInvoice(tenant, {
        issueDate: october,
        order: await pricedOrder(tenant, {
          customerId: eve,
          serviceId,
          amountMinorUnits: 5000,
          at: october,
        }),
        orderLineAmounts: [5000],
      });

      month = {
        newcomerInvoiceId,
        octoberInvoiceId,
        partlyPaidPaymentId,
        returnLegId,
        unpaidInvoiceId,
        welcomePromotionId,
        actor: { actorId: tenant.owner.id, tenantId: tenant.id },
        before: await readReports(tenant, NOVEMBER),
        customerIds: { Ana: ana, Ben: ben, Cy: cy, Dee: dee, Eve: eve },
        pricedOrder: cyOrder,
        tenant,
        unpricedOrder: deeOrder,
      };
      expect(month.before).toMatchObject(
        rankings([
          { names: ['Ben'], orders: 1, received: 2500 },
          { names: ['Ana', 'Cy', 'Dee'], orders: 1 },
        ]),
      );
      expect(
        [month.before.promotions, month.before.usage].map(({ rows }) =>
          rows.map(({ name }) => name),
        ),
      ).toEqual([
        ['Rainy day', 'Welcome'],
        ['Wash', 'Softener'],
      ]);
    });

    it('an invoice is voided: everything over counted invoices moves', async () => {
      await invoicesService.voidInvoice({
        ...month.actor,
        invoiceId: month.unpaidInvoiceId,
        reason: 'Wrong price',
      });
      await expectChanges(
        {
          ...summaryChanges({
            'revenue.discountMinorUnits': -700,
            'revenue.feesMinorUnits': -400,
            'revenue.grossMinorUnits': -9000,
            'revenue.invoiceCount': -1,
            'revenue.netMinorUnits': -8700,
            'revenue.subtotalMinorUnits': -9400,
          }),
          'delivery.directions.COLLECTION.feesBilledMinorUnits': -400,
          'receivables.outstandingMinorUnits': -8700,
          'receivables.statuses.UNPAID.invoiceCount': -1,
          'receivables.statuses.UNPAID.netMinorUnits': -8700,
        },
        {
          promotions: {
            rows: [
              {
                promotionId: month.welcomePromotionId,
                code: null,
                customerCount: 1,
                discountMinorUnits: 200,
                invoiceCount: 1,
                name: 'Welcome',
              },
            ],
            totalCount: 1,
          },
        },
      );
    });

    it('a priced order is cancelled: volume, usage, the created orders and who is ranked move', async () => {
      await ordersService.cancel({
        ...month.actor,
        orderId: month.pricedOrder.id,
      });
      await expectChanges(
        {
          ...summaryChanges({
            'volume.orderCount': -1,
            'volume.weightGrams': -1500,
          }),
          'activity.createdOrderCount': -1,
          'activity.customersWithOrdersCount': -1,
          'usage.rows.Wash.lineAmountMinorUnits': -1000,
          'usage.rows.Wash.orderCount': -1,
        },
        rankings([
          { names: ['Ben'], orders: 1, received: 2500 },
          { names: ['Ana', 'Dee'], orders: 1 },
        ]),
      );
    });

    it.each(['cancel', 'reject'] as const)(
      'an unpriced order gets %s: only the created orders and who is ranked move',
      async (verb) => {
        await ordersService[verb]({
          ...month.actor,
          orderId: month.unpricedOrder.id,
        });
        await expectChanges(
          {
            'activity.createdOrderCount': -1,
            'activity.customersWithOrdersCount': -1,
          },
          rankings([
            { names: ['Ben'], orders: 1, received: 2500 },
            { names: ['Ana', 'Cy'], orders: 1 },
          ]),
        );
      },
    );

    it('a back-dated payment, then refund, on another month’s invoice: money moved, who paid and the ranking', async () => {
      const payment = await recordPayment(
        month.octoberInvoiceId,
        3000,
        PaymentMethod.CASH,
        manilaTime('2026-11-20'),
      );
      const paid = {
        ...summaryChanges({
          'payments.keptMinorUnits': 3000,
          'payments.receivedMinorUnits': 3000,
        }),
        'activity.customersWhoPaidCount': 1,
        'payments.methods.CASH.keptMinorUnits': 3000,
        'payments.methods.CASH.receivedMinorUnits': 3000,
        'payments.totals.keptMinorUnits': 3000,
        'payments.totals.receivedMinorUnits': 3000,
      };
      await expectChanges(
        paid,
        rankings([
          { names: ['Ana'], orders: 1, received: 3000 },
          { names: ['Ben'], orders: 1, received: 2500 },
          { names: ['Cy', 'Dee'], orders: 1 },
        ]),
      );

      await paymentsService.refund({
        ...month.actor,
        paymentId: payment.id,
        amountMinorUnits: 1000,
        idempotencyKey: randomUUID(),
        method: PaymentMethod.MAYA,
        paidAt: manilaTime('2026-11-21'),
      });
      await expectChanges(
        {
          ...paid,
          ...summaryChanges({
            'payments.keptMinorUnits': 2000,
            'payments.receivedMinorUnits': 3000,
            'payments.refundedMinorUnits': 1000,
          }),
          'payments.methods.MAYA.keptMinorUnits': -1000,
          'payments.methods.MAYA.refundedMinorUnits': 1000,
          'payments.totals.keptMinorUnits': 2000,
          'payments.totals.refundedMinorUnits': 1000,
        },
        rankings([
          { names: ['Ben'], orders: 1, received: 2500 },
          { names: ['Ana'], orders: 1, received: 3000, refunded: 1000 },
          { names: ['Cy', 'Dee'], orders: 1 },
        ]),
      );
    });

    it('a back-dated payment by a customer the month did not have: money moved, who paid and a new ranking row', async () => {
      await recordPayment(
        month.newcomerInvoiceId,
        1500,
        PaymentMethod.CASH,
        manilaTime('2026-11-20'),
      );
      const ben = { names: ['Ben'], orders: 1, received: 2500 };
      const eve = { names: ['Eve'], received: 1500 };
      const others = { names: ['Ana', 'Cy', 'Dee'], orders: 1 };
      await expectChanges(
        {
          ...summaryChanges({
            'payments.keptMinorUnits': 1500,
            'payments.receivedMinorUnits': 1500,
          }),
          'activity.customersWhoPaidCount': 1,
          'payments.methods.CASH.keptMinorUnits': 1500,
          'payments.methods.CASH.receivedMinorUnits': 1500,
          'payments.totals.keptMinorUnits': 1500,
          'payments.totals.receivedMinorUnits': 1500,
        },
        rankings([ben, eve, others], [ben, others, eve]),
      );
    });

    it('a later payment, then refund, on an invoice of the month: only today’s standing', async () => {
      await recordPayment(
        month.unpaidInvoiceId,
        8700,
        PaymentMethod.CASH,
        manilaTime('2026-12-05'),
      );
      const paid = {
        'receivables.outstandingMinorUnits': -8700,
        'receivables.statuses.PAID.amountPaidMinorUnits': 8700,
        'receivables.statuses.PAID.invoiceCount': 1,
        'receivables.statuses.PAID.netMinorUnits': 8700,
        'receivables.statuses.UNPAID.invoiceCount': -1,
        'receivables.statuses.UNPAID.netMinorUnits': -8700,
      };
      await expectChanges(paid);

      await paymentsService.refund({
        ...month.actor,
        paymentId: month.partlyPaidPaymentId,
        amountMinorUnits: 500,
        idempotencyKey: randomUUID(),
        method: PaymentMethod.GCASH,
        paidAt: manilaTime('2026-12-06'),
      });
      await expectChanges({
        ...paid,
        'receivables.outstandingMinorUnits': -8200,
        'receivables.statuses.PARTIALLY_PAID.amountPaidMinorUnits': -500,
      });
    });

    it('a back-dated payment on an invoice of the same month: both sets move, trips do not', async () => {
      await recordPayment(
        month.unpaidInvoiceId,
        1700,
        PaymentMethod.CARD,
        manilaTime('2026-11-25'),
      );
      await expectChanges(
        {
          ...summaryChanges({
            'payments.keptMinorUnits': 1700,
            'payments.receivedMinorUnits': 1700,
          }),
          'activity.customersWhoPaidCount': 1,
          'payments.methods.CARD.keptMinorUnits': 1700,
          'payments.methods.CARD.receivedMinorUnits': 1700,
          'payments.totals.keptMinorUnits': 1700,
          'payments.totals.receivedMinorUnits': 1700,
          'receivables.outstandingMinorUnits': -1700,
          'receivables.statuses.PARTIALLY_PAID.amountPaidMinorUnits': 1700,
          'receivables.statuses.PARTIALLY_PAID.invoiceCount': 1,
          'receivables.statuses.PARTIALLY_PAID.netMinorUnits': 8700,
          'receivables.statuses.UNPAID.invoiceCount': -1,
          'receivables.statuses.UNPAID.netMinorUnits': -8700,
        },
        rankings([
          { names: ['Ben'], orders: 1, received: 2500 },
          { names: ['Ana'], orders: 1, received: 1700 },
          { names: ['Cy', 'Dee'], orders: 1 },
        ]),
      );
      expect(month.before.delivery.directions).toMatchObject([
        { direction: COLLECTION, requestedCount: 0 },
        { direction: RETURN_DELIVERY, requestedCount: 1 },
      ]);
    });

    it('a trip of the month is cancelled now: nothing moves', async () => {
      const leg = await app
        .get(LaundryLogisticsService, { strict: false })
        .cancel({
          ...month.actor,
          legId: month.returnLegId,
          reason: 'Will pick up',
        });
      expect(leg.status).toBe('CANCELLED');
      await expectChanges({});
    });
  });
});
