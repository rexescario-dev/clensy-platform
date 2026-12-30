import {
  ExecutionContext,
  ForbiddenException,
  INestApplication,
  Logger,
} from '@nestjs/common';
import { GraphQLSchemaHost } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import {
  getNamedType,
  GraphQLObjectType,
  GraphQLSchema,
  isObjectType,
} from 'graphql';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AdminUserEntity } from '../src/modules/admins/infrastructure/persistence/admin-user.entity';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { LaundryActivityReader } from '../src/modules/laundry/application/services/laundry-activity-reader';
import { LaundryLogisticsDirection } from '../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../src/modules/logistics/domain/laundry-logistics-event-type';
import { PaymentMethod } from '../src/modules/payments/domain/payment-method';
import { ReportSnapshot } from '../src/modules/reporting/application/services/report-snapshot';
import { Role } from '../src/platform/auth/domain/role';
import { AuthGuard } from '../src/platform/auth/guards/auth.guard';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import { countSqlMentioning, withCapturedSql } from './helpers/capture-sql';
import {
  FixtureTenant,
  LaundryReportingFixture,
  manilaTime,
} from './helpers/laundry-reporting-fixture';
import {
  SeededAdmin,
  seedSuperAdmin,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import {
  discoverTenantTables,
  snapshotTenant,
} from './release-gate/tenant-snapshot';

// The laundry reports over real HTTP GraphQL (#43 plan Task 7: A1–A8). Every
// tenant uses the same month, so a figure that leaked from another one would
// change an exact expectation. `afterAll` removes the tenants. Holds the
// billing advisory lock: it writes invoices and payments.

const LOGIN = `mutation($i: LoginInput!){ login(loginInput:$i){ success } }`;

const PERIOD_FIGURES = `invoiceCount grossMinorUnits feesMinorUnits
  subtotalMinorUnits discountMinorUnits netMinorUnits receivedMinorUnits
  refundedMinorUnits keptMinorUnits orderCount weightGrams`;
const PAGE_FIELDS = `totalCount pageInfo { hasNextPage hasPreviousPage }`;

// Each query's whole selection, and its arguments beyond the range.
const REPORTS = {
  laundryCustomerActivity: {
    selection:
      'customersWithOrdersCount customersWhoPaidCount createdOrderCount',
  },
  laundryCustomerRanking: {
    selection: `${PAGE_FIELDS} nodes { customerId customerName
      receivedMinorUnits refundedMinorUnits keptMinorUnits orderCount }`,
  },
  laundryDeliveryReport: {
    selection: `directions { direction requestedCount completedCount
      failedCount cancelledCount feesBilledMinorUnits }`,
  },
  laundryPaymentReport: {
    selection: `receivedMinorUnits refundedMinorUnits keptMinorUnits
      methods { method receivedMinorUnits refundedMinorUnits keptMinorUnits }`,
  },
  laundryPeriodSummary: {
    args: ', granularity: MONTH',
    selection: `totals { ${PERIOD_FIGURES} }
      buckets { startDate endDate ${PERIOD_FIGURES} }`,
  },
  laundryPromotionUsageReport: {
    selection: `${PAGE_FIELDS} nodes { promotionId name code invoiceCount
      customerCount discountMinorUnits }`,
  },
  laundryReceivablesReport: {
    selection: `outstandingMinorUnits creditMinorUnits
      statuses { paymentStatus invoiceCount netMinorUnits amountPaidMinorUnits }`,
  },
  laundryServiceUsageReport: {
    selection: `${PAGE_FIELDS} nodes { kind itemId name orderCount weightGrams
      itemCount lineAmountMinorUnits }`,
  },
} as const;
type ReportName = keyof typeof REPORTS;
const REPORT_NAMES = Object.keys(REPORTS) as ReportName[];
const LISTS = [
  'laundryServiceUsageReport',
  'laundryPromotionUsageReport',
  'laundryCustomerRanking',
] as const;

type Range = readonly [startDate: string, endDate: string];
const NOVEMBER: Range = ['2026-11-01', '2026-11-30'];

const REPORT_TABLES = [
  'applied_promotion_entity',
  'customer_entity',
  'invoice_entity',
  'invoice_line_entity',
  'laundry_logistics_entity',
  'laundry_logistics_event_entity',
  'laundry_order_entity',
  'laundry_order_line_entity',
  'payment_entity',
];

const { ANALYST, FINANCE, OPS_MANAGER, TENANT_OWNER } = Role;
const ALLOWED: readonly Role[] = [TENANT_OWNER, OPS_MANAGER, FINANCE, ANALYST];

const { CANCELLED, COMPLETED, CREATED, EN_ROUTE, SCHEDULED } =
  LaundryLogisticsEventType;

interface GraphqlBody {
  data?: Record<string, any> | null;
  errors?: {
    extensions?: { code?: string };
    message: string;
    path?: (number | string)[];
  }[];
}

// One report as a root field. `args` follows the range.
function field(
  name: ReportName,
  options: { alias?: string; args?: string; range?: Range } = {},
): string {
  const { alias, range = NOVEMBER } = options;
  const report: { args?: string; selection: string } = REPORTS[name];
  const args = options.args ?? report.args ?? '';
  return `${alias ? `${alias}: ` : ''}${name}(startDate: "${range[0]}", endDate: "${range[1]}"${args}) { ${report.selection} }`;
}

function allReports(range: Range = NOVEMBER): string {
  return `{ ${REPORT_NAMES.map((name) => field(name, { range })).join('\n')} }`;
}

function errorCodes({ errors = [] }: GraphqlBody): Record<string, unknown> {
  return Object.fromEntries(
    errors.map(({ extensions, path }) => [path?.join('.'), extensions?.code]),
  );
}

function sumOf(rows: unknown, key: string): number {
  return (rows as Record<string, number>[]).reduce(
    (sum, row) => sum + row[key],
    0,
  );
}

describe('Laundry reporting GraphQL (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let dbLock: BillingDbTestLock;
  let fixture: LaundryReportingFixture;
  let superAdmin: SeededAdmin;
  // One session per role; the tenant roles belong to `shop`.
  const cookies = {} as Record<Role, string>;

  // `shop` holds the small month of `seedShop`, read by most tests and never
  // changed by them.
  let shop: FixtureTenant;
  let ids: Record<'ana' | 'ben' | 'fold' | 'promotion' | 'wash', string>;

  async function gql(cookie: string, query: string): Promise<GraphqlBody> {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .set('Cookie', cookie)
      .send({ query });
    return response.body as GraphqlBody;
  }

  async function login(admin: SeededAdmin): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: LOGIN,
        variables: { i: { email: admin.email, password: admin.password } },
      });
    const header = response.headers['set-cookie'] as unknown as
      string[] | undefined;
    if (!header?.length) throw new Error('Expected a Set-Cookie header');
    return header[0].split(';')[0];
  }

  async function dataOf(cookie: string, query: string) {
    const body = await gql(cookie, query);
    expect(body.errors).toBeUndefined();
    return body.data!;
  }

  // The SQL of one request. `withCapturedSql` leaves TypeORM's query logger
  // on (`setOptions` ignores `logging: false`), so it is put back here.
  async function capture<T>(run: () => Promise<T>) {
    const { logger } = dataSource;
    try {
      return await withCapturedSql(dataSource, run);
    } finally {
      dataSource.logger = logger;
    }
  }

  function reportTablesIn(queries: string[]): string[] {
    return REPORT_TABLES.filter(
      (table) => countSqlMentioning(queries, `"${table}"`) > 0,
    );
  }

  function countOf(queries: string[], start: string): number {
    return queries.filter((query) => query.startsWith(start)).length;
  }

  // Two customers in November. Ana's order has every kind of figure; Ben's
  // has an unpaid invoice and a cancelled return trip.
  async function seedShop(tenant: FixtureTenant) {
    const ana = await fixture.addCustomer(tenant, 'Ana Reyes');
    const ben = await fixture.addCustomer(tenant, 'Ben Cruz');
    const wash = await fixture.addService(tenant, 'Wash now');
    const fold = await fixture.addAddOn(tenant, 'Fold now');
    const promotion = 'aaaaaaaa-0000-4000-8000-000000000043';
    const at = manilaTime('2026-11-10');
    const line = (amountMinorUnits: number, quantity: number) => ({
      serviceId: wash,
      amountMinorUnits,
      description: 'Wash',
      quantity,
      unit: PricingUnit.PER_KG,
    });
    const first = await fixture.addOrder(tenant, {
      customerId: ana,
      createdAt: at,
      priced: {
        at,
        lines: [
          line(1000, 5000),
          {
            addOnId: fold,
            amountMinorUnits: 300,
            description: 'Fold',
            quantity: 3,
            unit: PricingUnit.PER_ITEM,
          },
        ],
      },
      weightGrams: 5000,
    });
    const invoiceId = await fixture.addInvoice(tenant, {
      appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
        promotionId: promotion,
        appliedAt: at,
        code: 'TEN',
        discountMinorUnits: 100,
        name: 'Ten off',
        order: first,
      }),
      collectionFeeMinorUnits: 50,
      discountMinorUnits: 100,
      issueDate: at,
      order: first,
      orderLineAmounts: [1000, 300],
      returnDeliveryFeeMinorUnits: 70,
    });
    const paymentId = await fixture.addPayment(tenant, {
      invoiceId,
      amountMinorUnits: 1320,
      paidAt: at,
    });
    await fixture.addPayment(tenant, {
      invoiceId,
      refundedPaymentId: paymentId,
      amountMinorUnits: 320,
      method: PaymentMethod.GCASH,
      paidAt: manilaTime('2026-11-12'),
    });
    await fixture.addLeg(tenant, {
      direction: LaundryLogisticsDirection.COLLECTION,
      events: [CREATED, SCHEDULED, EN_ROUTE, COMPLETED].map((type) => ({
        at,
        type,
      })),
      order: first,
    });

    const later = manilaTime('2026-11-20');
    const second = await fixture.addOrder(tenant, {
      customerId: ben,
      createdAt: later,
      priced: { at: later, lines: [line(400, 2000)] },
      weightGrams: 2000,
    });
    await fixture.addInvoice(tenant, {
      issueDate: later,
      order: second,
      orderLineAmounts: [400],
    });
    await fixture.addLeg(tenant, {
      direction: LaundryLogisticsDirection.RETURN_DELIVERY,
      events: [CREATED, CANCELLED].map((type) => ({ at: later, type })),
      order: second,
    });
    return { ana, ben, fold, promotion, wash };
  }

  const SHOP_PAYMENTS = {
    keptMinorUnits: 1000,
    receivedMinorUnits: 1320,
    refundedMinorUnits: 320,
  };
  const SHOP_PERIOD = {
    ...SHOP_PAYMENTS,
    discountMinorUnits: 100,
    feesMinorUnits: 120,
    grossMinorUnits: 1700,
    invoiceCount: 2,
    netMinorUnits: 1720,
    orderCount: 2,
    subtotalMinorUnits: 1820,
    weightGrams: 7000,
  };
  const ONLY_PAGE = { hasNextPage: false, hasPreviousPage: false };

  // Every report of `shop` for November, whole.
  function shopReports(): Record<ReportName, unknown> {
    const noMoney = {
      keptMinorUnits: 0,
      receivedMinorUnits: 0,
      refundedMinorUnits: 0,
    };
    const noInvoices = {
      amountPaidMinorUnits: 0,
      invoiceCount: 0,
      netMinorUnits: 0,
    };
    return {
      laundryCustomerActivity: {
        createdOrderCount: 2,
        customersWhoPaidCount: 1,
        customersWithOrdersCount: 2,
      },
      laundryCustomerRanking: {
        nodes: [
          {
            ...SHOP_PAYMENTS,
            customerId: ids.ana,
            customerName: 'Ana Reyes',
            orderCount: 1,
          },
          {
            ...noMoney,
            customerId: ids.ben,
            customerName: 'Ben Cruz',
            orderCount: 1,
          },
        ],
        pageInfo: ONLY_PAGE,
        totalCount: 2,
      },
      laundryDeliveryReport: {
        directions: [
          {
            cancelledCount: 0,
            completedCount: 1,
            direction: 'COLLECTION',
            failedCount: 0,
            feesBilledMinorUnits: 50,
            requestedCount: 1,
          },
          {
            cancelledCount: 1,
            completedCount: 0,
            direction: 'RETURN_DELIVERY',
            failedCount: 0,
            feesBilledMinorUnits: 70,
            requestedCount: 1,
          },
        ],
      },
      laundryPaymentReport: {
        ...SHOP_PAYMENTS,
        methods: [
          {
            keptMinorUnits: 1320,
            method: 'CASH',
            receivedMinorUnits: 1320,
            refundedMinorUnits: 0,
          },
          {
            keptMinorUnits: -320,
            method: 'GCASH',
            receivedMinorUnits: 0,
            refundedMinorUnits: 320,
          },
          ...['MAYA', 'BANK_TRANSFER', 'CARD', 'OTHER'].map((method) => ({
            ...noMoney,
            method,
          })),
        ],
      },
      laundryPeriodSummary: {
        buckets: [
          { ...SHOP_PERIOD, endDate: '2026-11-30', startDate: '2026-11-01' },
        ],
        totals: SHOP_PERIOD,
      },
      laundryPromotionUsageReport: {
        nodes: [
          {
            promotionId: ids.promotion,
            code: 'TEN',
            customerCount: 1,
            discountMinorUnits: 100,
            invoiceCount: 1,
            name: 'Ten off',
          },
        ],
        pageInfo: ONLY_PAGE,
        totalCount: 1,
      },
      laundryReceivablesReport: {
        creditMinorUnits: 0,
        outstandingMinorUnits: 720,
        statuses: [
          {
            amountPaidMinorUnits: 0,
            invoiceCount: 1,
            netMinorUnits: 400,
            paymentStatus: 'UNPAID',
          },
          {
            amountPaidMinorUnits: 1000,
            invoiceCount: 1,
            netMinorUnits: 1320,
            paymentStatus: 'PARTIALLY_PAID',
          },
          ...['PAID', 'OVERPAID', 'REFUNDED'].map((paymentStatus) => ({
            ...noInvoices,
            paymentStatus,
          })),
        ],
      },
      laundryServiceUsageReport: {
        nodes: [
          {
            itemId: ids.wash,
            itemCount: 0,
            kind: 'SERVICE',
            lineAmountMinorUnits: 1400,
            name: 'Wash',
            orderCount: 2,
            weightGrams: 7000,
          },
          {
            itemId: ids.fold,
            itemCount: 3,
            kind: 'ADD_ON',
            lineAmountMinorUnits: 300,
            name: 'Fold',
            orderCount: 1,
            weightGrams: 0,
          },
        ],
        pageInfo: ONLY_PAGE,
        totalCount: 2,
      },
    };
  }

  function withoutReport(name: ReportName): Record<string, unknown> {
    return { ...shopReports(), [name]: null };
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    applyPlatformPipes(app);
    // One listening server, so that concurrent requests share it.
    await app.listen(0, '127.0.0.1');
    dataSource = app.get(DataSource);
    dbLock = await acquireBillingDbTestLock(dataSource);
    fixture = new LaundryReportingFixture(dataSource);

    shop = await fixture.addTenant();
    ids = await seedShop(shop);
    for (const role of Object.values(Role)) {
      if (role === Role.SUPER_ADMIN) continue;
      cookies[role] = await login(
        await seedTenantAdmin(dataSource, role, shop.id),
      );
    }
    superAdmin = await seedSuperAdmin(dataSource);
    cookies[Role.SUPER_ADMIN] = await login(superAdmin);
  }, 60_000);

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    try {
      await fixture?.remove();
      if (superAdmin) {
        await dataSource
          .getRepository(AdminUserEntity)
          .delete({ id: superAdmin.id });
      }
    } finally {
      await dbLock?.release();
      await app?.close();
    }
  });

  describe('A1 roles', () => {
    it.each(REPORT_NAMES)('%s: exactly the four roles of D4', async (name) => {
      const roles = Object.values(Role);
      expect(roles).toHaveLength(7);
      for (const role of roles) {
        const { data, errors } = await gql(cookies[role], `{ ${field(name)} }`);
        expect({ codes: errorCodes({ errors }), data, role }).toEqual(
          ALLOWED.includes(role)
            ? { codes: {}, data: { [name]: shopReports()[name] }, role }
            : { codes: { [name]: 'FORBIDDEN' }, data: { [name]: null }, role },
        );
      }
    });
  });

  it('A2 tenancy: another tenant’s rows change no figure', async () => {
    const own = await fixture.addTenant();
    await seedShop(own);
    const ownCookie = await login(own.owner);
    const before = await dataOf(ownCookie, allReports());

    // Two more tenants with the same month, one with an extra payment.
    await seedShop(await fixture.addTenant());
    const other = await fixture.addTenant();
    await seedShop(other);
    const at = manilaTime('2026-11-15');
    await fixture.addPayment(other, {
      invoiceId: await fixture.addInvoice(other, {
        issueDate: at,
        order: await fixture.addOrder(other, {
          customerId: await fixture.addCustomer(other, 'Carla Diaz'),
          createdAt: at,
        }),
        orderLineAmounts: [900],
      }),
      amountMinorUnits: 900,
      paidAt: at,
    });
    expect(await dataOf(ownCookie, allReports())).toEqual(before);
    expect(before.laundryPeriodSummary.totals).toEqual(SHOP_PERIOD);

    const others = await dataOf(await login(other.owner), allReports());
    expect(others.laundryPeriodSummary.totals).toMatchObject({
      netMinorUnits: SHOP_PERIOD.netMinorUnits + 900,
      receivedMinorUnits: SHOP_PERIOD.receivedMinorUnits + 900,
    });
  });

  describe('A3 refusals', () => {
    it.each<[string, Range]>([
      ['a malformed date', ['2026-1-01', '2026-11-30']],
      ['a date with a time', ['2026-11-01T00:00', '2026-11-30']],
      ['a day that does not exist', ['2026-02-30', '2026-11-30']],
      ['29 February of a common year', ['2023-02-01', '2023-02-29']],
      ['a start after the end', ['2026-11-30', '2026-11-01']],
      ['367 days', ['2025-01-01', '2026-01-02']],
      ['a date before 2000', ['1999-12-31', '2000-01-01']],
      ['a date after 2099', ['2099-12-31', '2100-01-01']],
    ])('refuses %s with 400 before it reads anything', async (_case, range) => {
      const { queries, result } = await capture(() =>
        gql(cookies[TENANT_OWNER], allReports(range)),
      );
      expect(errorCodes(result)).toEqual(
        Object.fromEntries(REPORT_NAMES.map((name) => [name, 'BAD_REQUEST'])),
      );
      expect(result.data).toEqual(
        Object.fromEntries(REPORT_NAMES.map((name) => [name, null])),
      );
      expect(reportTablesIn(queries)).toEqual([]);
      expect(countOf(queries, 'START TRANSACTION')).toBe(0);
    });

    // Without this, the check above could look for the wrong names.
    it('sees every report table and the transaction when the range is accepted', async () => {
      const { queries } = await capture(() =>
        dataOf(cookies[TENANT_OWNER], allReports()),
      );
      expect(reportTablesIn(queries)).toEqual(REPORT_TABLES);
      expect(countOf(queries, 'START TRANSACTION')).toBe(1);
    });

    it('accepts one day, 29 February of a leap year and 366 days', async () => {
      for (const range of [
        ['2026-11-10', '2026-11-10'],
        ['2024-02-29', '2024-02-29'],
        ['2024-01-01', '2024-12-31'],
      ] as const) {
        await dataOf(
          cookies[TENANT_OWNER],
          `{ ${field('laundryCustomerActivity', { range })} }`,
        );
      }
    });
  });

  describe('A4 money and weight types', () => {
    it('returns sums above 32 bits exactly', async () => {
      const tenant = await fixture.addTenant();
      const customerId = await fixture.addCustomer(tenant, 'Large Sums');
      const serviceId = await fixture.addService(tenant, 'Bulk');
      const at = manilaTime('2026-11-10');
      const bulkOrder = () =>
        fixture.addOrder(tenant, {
          customerId,
          createdAt: at,
          priced: {
            at,
            lines: [
              {
                serviceId,
                amountMinorUnits: 2_000_000_001,
                description: 'Bulk',
                quantity: 2_000_000_003,
                unit: PricingUnit.PER_KG,
              },
            ],
          },
          weightGrams: 2_000_000_003,
        });
      // Three invoices with a discount and a payment, and three with fees
      // that nobody has paid.
      const promotionId = 'bbbbbbbb-0000-4000-8000-000000000043';
      for (let i = 0; i < 3; i++) {
        const order = await bulkOrder();
        const invoiceId = await fixture.addInvoice(tenant, {
          appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
            promotionId,
            appliedAt: at,
            discountMinorUnits: 1_100_000_001,
            name: 'Bulk discount',
            order,
          }),
          discountMinorUnits: 1_100_000_001,
          issueDate: at,
          order,
          orderLineAmounts: [2_000_000_001],
        });
        await fixture.addPayment(tenant, {
          invoiceId,
          amountMinorUnits: 900_000_000,
          paidAt: at,
        });
        await fixture.addInvoice(tenant, {
          collectionFeeMinorUnits: 1_000_000_001,
          issueDate: at,
          order: await bulkOrder(),
          returnDeliveryFeeMinorUnits: 1_000_000_003,
        });
      }

      const data = await dataOf(await login(tenant.owner), allReports());
      expect(data.laundryPeriodSummary.totals).toEqual({
        discountMinorUnits: 3_300_000_003,
        feesMinorUnits: 6_000_000_012,
        grossMinorUnits: 6_000_000_003,
        invoiceCount: 6,
        keptMinorUnits: 2_700_000_000,
        netMinorUnits: 8_700_000_012,
        orderCount: 6,
        receivedMinorUnits: 2_700_000_000,
        refundedMinorUnits: 0,
        subtotalMinorUnits: 12_000_000_015,
        weightGrams: 12_000_000_018,
      });
      expect(data.laundryPaymentReport.receivedMinorUnits).toBe(2_700_000_000);
      expect(data.laundryReceivablesReport.outstandingMinorUnits).toBe(
        6_000_000_012,
      );
      expect(data.laundryServiceUsageReport.nodes).toEqual([
        {
          itemId: serviceId,
          itemCount: 0,
          kind: 'SERVICE',
          lineAmountMinorUnits: 12_000_000_006,
          name: 'Bulk',
          orderCount: 6,
          weightGrams: 12_000_000_018,
        },
      ]);
      expect(data.laundryPromotionUsageReport.nodes[0].discountMinorUnits).toBe(
        3_300_000_003,
      );
      expect(data.laundryCustomerRanking.nodes[0].keptMinorUnits).toBe(
        2_700_000_000,
      );
      expect(
        data.laundryDeliveryReport.directions.map(
          (row: Record<string, number>) => row.feesBilledMinorUnits,
        ),
      ).toEqual([3_000_000_003, 3_000_000_009]);
    });

    it('returns an item count above 32 bits exactly', async () => {
      const tenant = await fixture.addTenant();
      const customerId = await fixture.addCustomer(tenant, 'Large Counts');
      const addOnId = await fixture.addAddOn(tenant, 'Hangers');
      const at = manilaTime('2026-11-10');
      for (let i = 0; i < 2; i++) {
        await fixture.addOrder(tenant, {
          customerId,
          createdAt: at,
          priced: {
            at,
            lines: [
              {
                addOnId,
                amountMinorUnits: 100,
                description: 'Hangers',
                quantity: 2_000_000_003,
                unit: PricingUnit.PER_ITEM,
              },
            ],
          },
        });
      }
      const data = await dataOf(
        await login(tenant.owner),
        `{ ${field('laundryServiceUsageReport', { range: NOVEMBER })} }`,
      );
      expect(data.laundryServiceUsageReport.nodes).toMatchObject([
        { itemCount: 4_000_000_006, itemId: addOnId },
      ]);
    });

    it('types every money and weight field as Float', () => {
      const fields = [...reportTypes()].flatMap((type) =>
        Object.values(type.getFields())
          .filter(({ name }) => /money|MinorUnits$|weight|grams/i.test(name))
          .map(({ name, type: fieldType }) => ({
            field: `${type.name}.${name}`,
            type: String(fieldType),
          })),
      );
      // 11 period figures less two counts, for totals and buckets alike.
      expect(fields).toHaveLength(9 * 2 + 3 + 3 + 2 + 2 + 1 + 2 + 1 + 3);
      expect(fields.filter(({ type }) => type !== 'Float!')).toEqual([]);
    });
  });

  describe('A5 paging', () => {
    const TOTAL = 105;
    let cookie: string;

    // 105 rows in every list: each customer has one order for a service of
    // its own, with a promotion of its own.
    beforeAll(async () => {
      const tenant = await fixture.addTenant();
      const at = manilaTime('2026-11-10');
      for (let i = 0; i < TOTAL; i++) {
        const order = await fixture.addOrder(tenant, {
          customerId: await fixture.addCustomer(tenant, `Customer ${i}`),
          createdAt: at,
          priced: {
            at,
            lines: [
              {
                serviceId: await fixture.addService(tenant, `Service ${i}`),
                amountMinorUnits: 1000 + (i % 7),
                description: `Service ${i}`,
                quantity: 1,
                unit: PricingUnit.FLAT,
              },
            ],
          },
        });
        await fixture.addInvoice(tenant, {
          appliedPromotionId: await fixture.addAppliedPromotion(tenant, {
            appliedAt: at,
            discountMinorUnits: 100 + (i % 7),
            name: `Promotion ${i}`,
            order,
          }),
          discountMinorUnits: 100 + (i % 7),
          issueDate: at,
          order,
          orderLineAmounts: [1000],
        });
      }
      cookie = await login(tenant.owner);
    }, 60_000);

    async function page(name: (typeof LISTS)[number], paging?: string) {
      const args = paging === undefined ? '' : `, paging: ${paging}`;
      const data = await dataOf(cookie, `{ ${field(name, { args })} }`);
      return data[name] as {
        nodes: Record<string, unknown>[];
        pageInfo: { hasNextPage: boolean; hasPreviousPage: boolean };
        totalCount: number;
      };
    }

    describe.each(LISTS)('%s', (name) => {
      let whole: Record<string, unknown>[];

      beforeAll(async () => {
        whole = [
          ...(await page(name, '{ limit: 60 }')).nodes,
          ...(await page(name, '{ limit: 60, offset: 60 }')).nodes,
        ];
      });

      it('has a whole list of distinct rows to page through', () => {
        expect(new Set(whole.map((row) => JSON.stringify(row))).size).toBe(
          TOTAL,
        );
      });

      it.each<[string, string | undefined, number, number, boolean, boolean]>([
        ['no paging: the first 20', undefined, 0, 20, true, false],
        ['only an offset: 20 rows', '{ offset: 20 }', 20, 40, true, true],
        ['a limit above 100: 100 rows', '{ limit: 1000 }', 0, 100, true, false],
        ['a middle page', '{ limit: 10, offset: 50 }', 50, 60, true, true],
        [
          'a last full page',
          '{ limit: 5, offset: 100 }',
          100,
          105,
          false,
          true,
        ],
        ['a last part page', '{ offset: 100 }', 100, 105, false, true],
        ['past the end', '{ offset: 200 }', 200, 220, false, true],
      ])('%s', async (_case, paging, from, to, next, previous) => {
        expect(await page(name, paging)).toEqual({
          nodes: whole.slice(from, to),
          pageInfo: { hasNextPage: next, hasPreviousPage: previous },
          totalCount: TOTAL,
        });
      });

      it('refuses a negative offset with 400 before it reads anything', async () => {
        const { queries, result } = await capture(() =>
          gql(
            cookie,
            `{ ${field(name, { args: ', paging: { offset: -1 }' })} }`,
          ),
        );
        expect(errorCodes(result)).toEqual({ [name]: 'BAD_REQUEST' });
        expect(result.data).toEqual({ [name]: null });
        expect(reportTablesIn(queries)).toEqual([]);
      });

      // The platform's behaviour today (plan P9).
      it('gives an empty page for a limit below 1', async () => {
        expect(await page(name, '{ limit: 0 }')).toEqual({
          nodes: [],
          pageInfo: ONLY_PAGE,
          totalCount: 0,
        });
      });

      it('gives an empty first page for a range with no data', async () => {
        const range = ['2026-10-01', '2026-10-31'] as const;
        expect(await dataOf(cookie, `{ ${field(name, { range })} }`)).toEqual({
          [name]: { nodes: [], pageInfo: ONLY_PAGE, totalCount: 0 },
        });
      });

      it('sends the same statements with and without totalCount', async () => {
        const query = (selection: string) =>
          `{ ${name}(startDate: "${NOVEMBER[0]}", endDate: "${NOVEMBER[1]}") { ${selection} } }`;
        const withCount = await capture(() =>
          dataOf(cookie, query('totalCount nodes { __typename }')),
        );
        const without = await capture(() =>
          dataOf(cookie, query('nodes { __typename }')),
        );
        expect(withCount.queries).toHaveLength(without.queries.length);
      });
    });

    it('orders the ranking by money kept, or by orders when asked', async () => {
      const tenant = await fixture.addTenant();
      const at = manilaTime('2026-11-10');
      const paying = await fixture.addCustomer(tenant, 'Pays most');
      const regular = await fixture.addCustomer(tenant, 'Orders most');
      await fixture.addOrder(tenant, { customerId: regular, createdAt: at });
      await fixture.addOrder(tenant, { customerId: regular, createdAt: at });
      await fixture.addPayment(tenant, {
        invoiceId: await fixture.addInvoice(tenant, {
          issueDate: at,
          order: await fixture.addOrder(tenant, {
            customerId: paying,
            createdAt: at,
          }),
          orderLineAmounts: [500],
        }),
        amountMinorUnits: 500,
        paidAt: at,
      });
      const names = async (args: string) =>
        (
          await dataOf(
            await login(tenant.owner),
            `{ ${field('laundryCustomerRanking', { args })} }`,
          )
        ).laundryCustomerRanking.nodes.map(
          (row: { customerName: string }) => row.customerName,
        );
      const byMoney = ['Pays most', 'Orders most'];
      expect(await names('')).toEqual(byMoney);
      expect(await names(', order: MONEY_KEPT')).toEqual(byMoney);
      expect(await names(', order: ORDERS')).toEqual([...byMoney].reverse());
    });
  });

  it('A6 writes nothing: every table of the tenant is the same afterwards', async () => {
    const tables = await discoverTenantTables(dataSource);
    const auditCount = async () => {
      const rows: { count: number }[] = await dataSource.query(
        `SELECT COUNT(*)::int AS "count" FROM "audit_event_entity"`,
      );
      return rows[0].count;
    };
    const before = {
      audit: await auditCount(),
      rows: await snapshotTenant(dataSource, tables, shop.id),
    };
    for (const table of REPORT_TABLES) {
      expect({ empty: before.rows[table].length === 0, table }).toEqual({
        empty: false,
        table,
      });
    }

    expect(await dataOf(cookies[TENANT_OWNER], allReports())).toEqual(
      shopReports(),
    );
    expect({
      audit: await auditCount(),
      rows: await snapshotTenant(dataSource, tables, shop.id),
    }).toEqual(before);
  });

  // The object types a client can reach from the eight queries.
  function reportTypes(): Set<GraphQLObjectType> {
    const schema: GraphQLSchema = app.get(GraphQLSchemaHost).schema;
    const queries = schema.getQueryType()!.getFields();
    const found = new Set<GraphQLObjectType>();
    const visit = (type: unknown): void => {
      if (!isObjectType(type) || found.has(type)) return;
      found.add(type);
      for (const { type: fieldType } of Object.values(type.getFields())) {
        visit(getNamedType(fieldType));
      }
    };
    for (const name of REPORT_NAMES) {
      expect({ live: name in queries, name }).toEqual({ live: true, name });
      visit(getNamedType(queries[name].type));
    }
    return found;
  }

  describe('A7 exposure', () => {
    it('gives a ranking row exactly the named fields, and no object', () => {
      const row = [...reportTypes()].find(
        ({ name }) => name === 'LaundryCustomerRankingRow',
      );
      expect(
        Object.fromEntries(
          Object.values(row?.getFields() ?? {}).map(({ name, type }) => [
            name,
            String(type),
          ]),
        ),
      ).toEqual({
        customerId: 'ID!',
        customerName: 'String!',
        keptMinorUnits: 'Float!',
        orderCount: 'Int!',
        receivedMinorUnits: 'Float!',
        refundedMinorUnits: 'Float!',
      });
    });

    it('reaches only the report types, none of which has a tenantId', () => {
      const types = [...reportTypes()];
      expect(types.map(({ name }) => name).sort()).toEqual([
        'LaundryCustomerActivity',
        'LaundryCustomerRankingConnection',
        'LaundryCustomerRankingRow',
        'LaundryDeliveryDirectionFigures',
        'LaundryDeliveryReport',
        'LaundryPaymentMethodFigures',
        'LaundryPaymentReport',
        'LaundryPeriodBucket',
        'LaundryPeriodFigures',
        'LaundryPeriodSummary',
        'LaundryPromotionUsageConnection',
        'LaundryPromotionUsageRow',
        'LaundryReceivablesReport',
        'LaundryReceivablesStatusFigures',
        'LaundryServiceUsageConnection',
        'LaundryServiceUsageRow',
        'OffsetPageInfo',
      ]);
      expect(types.filter((type) => 'tenantId' in type.getFields())).toEqual(
        [],
      );
    });
  });

  describe('A8 several reports in one document', () => {
    // All that a client learns of an unexpected failure: `extensions` is
    // given whole, so a stack trace or a cause would show.
    const HIDDEN_ERROR = {
      extensions: {
        code: 'INTERNAL_SERVER_ERROR',
        originalError: {
          error: 'Internal Server Error',
          message: 'The report could not be calculated',
          statusCode: 500,
        },
        status: 500,
      },
      message: 'The report could not be calculated',
    };

    function expectHidden({ errors = [] }: GraphqlBody): void {
      expect(errors).not.toEqual([]);
      for (const { extensions, message } of errors) {
        expect({ extensions, message }).toEqual(HIDDEN_ERROR);
      }
    }

    // What the API logs as an error, which it then does not print. Every
    // unexpected failure of a report must be there, since the client is not
    // told of it.
    function captureErrorLog() {
      const error = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      return () =>
        error.mock.calls.map((args: unknown[]) => {
          expect(args).toEqual([expect.any(Error)]);
          return args[0] as Error;
        });
    }

    // Transactions open in this database, other than this query's own. The
    // server ends a discarded one a moment after the client leaves.
    async function openTransactions(): Promise<number> {
      const deadline = Date.now() + 3000;
      for (;;) {
        const rows: { count: number }[] = await dataSource.query(
          `SELECT COUNT(*)::int AS "count" FROM pg_stat_activity
            WHERE datname = current_database()
              AND backend_type = 'client backend'
              AND pid <> pg_backend_pid()
              AND xact_start IS NOT NULL`,
        );
        if (rows[0].count === 0 || Date.now() > deadline) return rows[0].count;
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
    }

    // Connections in use, less the one that holds the billing lock.
    function connectionsInUse(): number {
      const { master } = dataSource.driver as unknown as {
        master: { idleCount: number; totalCount: number };
      };
      return master.totalCount - master.idleCount - 1;
    }

    async function expectAnswersAndHoldsNothing(): Promise<void> {
      expect(await openTransactions()).toBe(0);
      expect(connectionsInUse()).toBe(0);
      expect(await dataOf(cookies[ANALYST], allReports())).toEqual(
        shopReports(),
      );
    }

    it('runs all eight, an alias, a fragment and a skipped one in one transaction, and they reconcile', async () => {
      const [first, second, ...rest] = REPORT_NAMES;
      const { queries, result } = await capture(() =>
        gql(
          cookies[TENANT_OWNER],
          `query {
             ${field(first)}
             ...More
             ${field('laundryPaymentReport', { alias: 'again' })}
             ${field('laundryPaymentReport', { alias: 'october', range: ['2026-10-01', '2026-10-31'] })}
             skipped: laundryCustomerActivity(startDate: "bad", endDate: "bad") @skip(if: true) { createdOrderCount }
             ${rest.map((name) => field(name)).join('\n')}
           }
           fragment More on Query { ${field(second)} }`,
        ),
      );
      expect(result.errors).toBeUndefined();
      const { again, october, ...data } = result.data!;
      expect(data).toEqual(shopReports());
      expect(again).toEqual(data.laundryPaymentReport);
      expect(october.receivedMinorUnits).toBe(0);
      expect(countOf(queries, 'START TRANSACTION')).toBe(1);
      expect(countOf(queries, 'COMMIT')).toBe(1);
      // One for each report that ran.
      expect(countOf(queries, 'SAVEPOINT')).toBe(REPORT_NAMES.length + 2);

      const { totals } = data.laundryPeriodSummary;
      const payments = data.laundryPaymentReport;
      const ranking = data.laundryCustomerRanking.nodes;
      expect({
        discount: sumOf(
          data.laundryPromotionUsageReport.nodes,
          'discountMinorUnits',
        ),
        fees: sumOf(
          data.laundryDeliveryReport.directions,
          'feesBilledMinorUnits',
        ),
        kept: [
          payments.keptMinorUnits,
          sumOf(payments.methods, 'keptMinorUnits'),
          sumOf(ranking, 'keptMinorUnits'),
        ],
        net: sumOf(data.laundryReceivablesReport.statuses, 'netMinorUnits'),
        orders: sumOf(ranking, 'orderCount'),
      }).toEqual({
        discount: totals.discountMinorUnits,
        fees: totals.feesMinorUnits,
        kept: Array(3).fill(totals.keptMinorUnits),
        net: totals.netMinorUnits,
        orders: data.laundryCustomerActivity.createdOrderCount,
      });
    });

    it('fails only the promotion report on an untraceable discount', async () => {
      const tenant = await fixture.addTenant();
      await seedShop(tenant);
      const at = manilaTime('2026-11-15');
      const invoiceId = await fixture.addInvoice(tenant, {
        discountMinorUnits: 10,
        issueDate: at,
        order: await fixture.addOrder(tenant, {
          customerId: await fixture.addCustomer(tenant, 'Untraceable'),
          createdAt: at,
        }),
        orderLineAmounts: [500],
      });
      const cookie = await login(tenant.owner);
      const loggedErrors = captureErrorLog();
      const body = await gql(cookie, allReports());
      expect(loggedErrors().map(({ message }) => message)).toEqual([
        `The discount of invoice ${invoiceId} cannot be traced to a promotion`,
      ]);
      expect(errorCodes(body)).toEqual({
        laundryPromotionUsageReport: 'INTERNAL_SERVER_ERROR',
      });
      expectHidden(body);
      for (const name of REPORT_NAMES) {
        expect({ name, returned: body.data![name] !== null }).toEqual({
          name,
          returned: name !== 'laundryPromotionUsageReport',
        });
      }
    });

    it('fails only the report whose range is refused', async () => {
      const refused = field('laundryDeliveryReport', {
        range: ['2026-11-30', '2026-11-01'],
      });
      const rest = REPORT_NAMES.filter(
        (name) => name !== 'laundryDeliveryReport',
      );
      const { queries, result } = await capture(() =>
        gql(
          cookies[FINANCE],
          `{ ${refused} ${rest.map((name) => field(name)).join('\n')} }`,
        ),
      );
      expect(errorCodes(result)).toEqual({
        laundryDeliveryReport: 'BAD_REQUEST',
      });
      expect(result.data).toEqual(withoutReport('laundryDeliveryReport'));
      expect(countOf(queries, 'START TRANSACTION')).toBe(1);
    });

    // All eight share one role list, so the guard is made to refuse one.
    it('fails only the reports refused by their guard or their range', async () => {
      const original = Object.getOwnPropertyDescriptor(
        AuthGuard.prototype,
        'canActivate',
      )!.value as (context: ExecutionContext) => Promise<boolean>;
      jest
        .spyOn(AuthGuard.prototype, 'canActivate')
        .mockImplementation(function (this: AuthGuard, context) {
          return context.getHandler().name === 'laundryPaymentReport'
            ? Promise.reject(new ForbiddenException())
            : original.call(this, context);
        });
      const rest = REPORT_NAMES.filter(
        (name) => name !== 'laundryDeliveryReport',
      );
      const { queries, result } = await capture(() =>
        gql(
          cookies[FINANCE],
          `{ ${rest.map((name) => field(name)).join('\n')}
             ${field('laundryDeliveryReport', { range: ['bad', 'bad'] })} }`,
        ),
      );
      expect(errorCodes(result)).toEqual({
        laundryDeliveryReport: 'BAD_REQUEST',
        laundryPaymentReport: 'FORBIDDEN',
      });
      expect(result.data).toEqual({
        ...withoutReport('laundryDeliveryReport'),
        laundryPaymentReport: null,
      });
      expect(countOf(queries, 'START TRANSACTION')).toBe(1);
      expect(countOf(queries, 'SAVEPOINT')).toBe(6);
    });

    it('shows a client nothing of an SQL error, which it logs, and the other reports still answer', async () => {
      const loggedErrors = captureErrorLog();
      jest
        .spyOn(
          app.get(LaundryActivityReader, { strict: false }),
          'listLineUsage',
        )
        .mockImplementation((manager) =>
          manager.query(`SELECT "secret" FROM "laundry_order_entity"`),
        );
      const body = await gql(cookies[TENANT_OWNER], allReports());
      expect(loggedErrors().map(({ message }) => message)).toEqual([
        'column "secret" does not exist',
      ]);
      expect(body.data).toEqual(withoutReport('laundryServiceUsageReport'));
      expect(errorCodes(body)).toEqual({
        laundryServiceUsageReport: 'INTERNAL_SERVER_ERROR',
      });
      expectHidden(body);
    });

    it('shows a client nothing of a failure of the whole batch, which it logs once for each request', async () => {
      const loggedErrors = captureErrorLog();
      const failure = new Error('savepoint lost', {
        cause: new Error('relation "invoice_entity"'),
      });
      jest
        .spyOn(app.get(ReportSnapshot, { strict: false }), 'runAll')
        .mockRejectedValue(failure);
      for (const requests of [1, 2]) {
        const body = await gql(cookies[TENANT_OWNER], allReports());
        expect(errorCodes(body)).toEqual(
          Object.fromEntries(
            REPORT_NAMES.map((name) => [name, 'INTERNAL_SERVER_ERROR']),
          ),
        );
        expectHidden(body);
        const errors = loggedErrors();
        expect(errors).toHaveLength(requests);
        for (const error of errors) expect(error).toBe(failure);
      }
    });

    it('logs every different failure of one request', async () => {
      const loggedErrors = captureErrorLog();
      const activity = app.get(LaundryActivityReader, { strict: false });
      jest
        .spyOn(activity, 'listLineUsage')
        .mockRejectedValue(new Error('usage failed'));
      jest
        .spyOn(activity, 'listPricedByDate')
        .mockRejectedValue(new Error('volume failed'));
      const body = await gql(cookies[TENANT_OWNER], allReports());
      expect(errorCodes(body)).toEqual({
        laundryPeriodSummary: 'INTERNAL_SERVER_ERROR',
        laundryServiceUsageReport: 'INTERNAL_SERVER_ERROR',
      });
      expectHidden(body);
      expect(
        loggedErrors()
          .map(({ message }) => message)
          .sort(),
      ).toEqual(['usage failed', 'volume failed']);
    });

    it('holds nothing after 30 requests whose non-null sibling failed', async () => {
      const runAll = jest.spyOn(
        app.get(ReportSnapshot, { strict: false }),
        'runAll',
      );
      for (let i = 0; i < 30; i++) {
        const body = await gql(
          cookies[ANALYST],
          `{ admins { id } ${field('laundryPaymentReport')} ${field('laundryCustomerActivity')} }`,
        );
        expect(body.data).toBeNull();
        expect(errorCodes(body)).toEqual({ admins: 'FORBIDDEN' });
      }
      // The reports ran although their response had already failed.
      expect(runAll).toHaveBeenCalledTimes(30);
      const batches = await Promise.all(
        runAll.mock.results.map(
          ({ value }) => value as ReturnType<ReportSnapshot['runAll']>,
        ),
      );
      expect(batches.map((batch) => batch.map(({ status }) => status))).toEqual(
        Array(30).fill(['fulfilled', 'fulfilled']),
      );
      await expectAnswersAndHoldsNothing();
    }, 60_000);

    it('completes 30 concurrent requests that mix reports with another query', async () => {
      const query = `{
        ${field('laundryPeriodSummary')}
        customers { nodes { id properties { nodes { id } } } }
        ${field('laundryCustomerRanking')}
      }`;
      const bodies = await Promise.all(
        Array.from({ length: 30 }, () => gql(cookies[ANALYST], query)),
      );
      const { laundryCustomerRanking, laundryPeriodSummary } = shopReports();
      for (const { data, errors } of bodies) {
        expect(errors).toBeUndefined();
        expect(data).toMatchObject({
          laundryCustomerRanking,
          laundryPeriodSummary,
        });
        expect(
          data!.customers.nodes.map((row: { id: string }) => row.id).sort(),
        ).toEqual([ids.ana, ids.ben].sort());
      }
      await expectAnswersAndHoldsNothing();
    }, 60_000);
  });
});
