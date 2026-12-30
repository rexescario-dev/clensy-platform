import { Figures, gqlCall, Probe } from '../probe';
import { REPORT_DAY, type TenantWorld } from '../two-tenant-world';

// Laundry Reporting §4.9 (#43 plan P11): one probe per laundry report. Each
// reads `REPORT_DAY` and expects its own tenant's exact figures, so one row
// of the other tenant changes a number. Only numbers are selected: the
// outcome rule refuses any other leaf.
//
// The figures are worked out by hand from `REPORT_DAY_ORDERS` and the spec's
// §3 and §4 definitions. Do not calculate them here or copy them from a
// report. The orders, all created and priced on the day:
//
//   A1  customer 1   10,000   5,000 g  trip 500    10 % off  paid  4,000
//   B1  customer 1   70,000  35,000 g  trip 1,300  10 % off  paid 20,000
//   B2  customer 2   24,000  12,000 g  no trip     no promo  paid 24,000
//   B3  customer 3    6,000   3,000 g  no trip     not invoiced
//   B4  customer 1    2,000   1,000 g  trip 900    not invoiced
//
// Net = order + trip fee - discount:
//   A1  10,000 +   500 - 1,000 =  9,500   due  9,500 -  4,000 =  5,500
//   B1  70,000 + 1,300 - 7,000 = 64,300   due 64,300 - 20,000 = 44,300
//   B2  24,000                 = 24,000   due 24,000 - 24,000 =      0

type FiguresByTenant = Readonly<Record<TenantWorld['name'], Figures>>;

const PERIOD = `invoiceCount grossMinorUnits feesMinorUnits subtotalMinorUnits
  discountMinorUnits netMinorUnits receivedMinorUnits refundedMinorUnits
  keptMinorUnits orderCount weightGrams`;
const MOVED = 'receivedMinorUnits refundedMinorUnits keptMinorUnits';

const PERIOD_A: Figures = {
  discountMinorUnits: 1000,
  feesMinorUnits: 500,
  grossMinorUnits: 10_000,
  invoiceCount: 1,
  keptMinorUnits: 4000,
  netMinorUnits: 9500,
  orderCount: 1,
  receivedMinorUnits: 4000,
  refundedMinorUnits: 0,
  subtotalMinorUnits: 10_500, // 10,000 + 500
  weightGrams: 5000,
};
// B1 and B2 are invoiced; all four orders are priced.
const PERIOD_B: Figures = {
  discountMinorUnits: 7000,
  feesMinorUnits: 1300,
  grossMinorUnits: 94_000, // 70,000 + 24,000
  invoiceCount: 2,
  keptMinorUnits: 44_000,
  netMinorUnits: 88_300, // 64,300 + 24,000
  orderCount: 4,
  receivedMinorUnits: 44_000, // 20,000 + 24,000
  refundedMinorUnits: 0,
  subtotalMinorUnits: 95_300, // 94,000 + 1,300
  weightGrams: 51_000, // 35,000 + 12,000 + 3,000 + 1,000
};

const NOTHING_MOVED: Figures = {
  keptMinorUnits: 0,
  receivedMinorUnits: 0,
  refundedMinorUnits: 0,
};
const NO_INVOICE: Figures = {
  amountPaidMinorUnits: 0,
  invoiceCount: 0,
  netMinorUnits: 0,
};

// `{ a: 1 }` under `rows.0` is `{ 'rows.0.a': 1 }`.
function under(path: string, figures: Figures): Figures {
  return Object.fromEntries(
    Object.entries(figures).map(([key, value]) => [`${path}.${key}`, value]),
  );
}

function reportProbe(options: {
  args?: string;
  field: string;
  figures: FiguresByTenant;
  selection: string;
}): Probe {
  const { args = '', field, figures, selection } = options;
  const document = `query Gate($day: String!) { ${field}(startDate: $day, endDate: $day${args}) { ${selection} } }`;
  return {
    crossTenant: [],
    key: `Query.${field}`,
    noCrossTenantInput:
      'takes only dates, an order and a page; the tenant is the principal’s, and the exact figures of the report day show any foreign row',
    ok: { figures: ({ own }) => figures[own.name], kind: 'figures' },
    sameTenant: () => gqlCall(field, document, { day: REPORT_DAY }),
  };
}

export const REPORT_PROBES: readonly Probe[] = [
  reportProbe({
    args: ', granularity: DAY',
    field: 'laundryPeriodSummary',
    // One day is one bucket, equal to the totals.
    figures: {
      A: { ...under('buckets.0', PERIOD_A), ...under('totals', PERIOD_A) },
      B: { ...under('buckets.0', PERIOD_B), ...under('totals', PERIOD_B) },
    },
    selection: `totals { ${PERIOD} } buckets { ${PERIOD} }`,
  }),
  reportProbe({
    field: 'laundryPaymentReport',
    // Every payment is in cash, the first of the six methods.
    figures: {
      A: {
        keptMinorUnits: 4000,
        'methods.0.keptMinorUnits': 4000,
        'methods.0.receivedMinorUnits': 4000,
        'methods.0.refundedMinorUnits': 0,
        ...under('methods.1', NOTHING_MOVED),
        ...under('methods.2', NOTHING_MOVED),
        ...under('methods.3', NOTHING_MOVED),
        ...under('methods.4', NOTHING_MOVED),
        ...under('methods.5', NOTHING_MOVED),
        receivedMinorUnits: 4000,
        refundedMinorUnits: 0,
      },
      // 20,000 + 24,000 = 44,000
      B: {
        keptMinorUnits: 44_000,
        'methods.0.keptMinorUnits': 44_000,
        'methods.0.receivedMinorUnits': 44_000,
        'methods.0.refundedMinorUnits': 0,
        ...under('methods.1', NOTHING_MOVED),
        ...under('methods.2', NOTHING_MOVED),
        ...under('methods.3', NOTHING_MOVED),
        ...under('methods.4', NOTHING_MOVED),
        ...under('methods.5', NOTHING_MOVED),
        receivedMinorUnits: 44_000,
        refundedMinorUnits: 0,
      },
    },
    selection: `${MOVED} methods { ${MOVED} }`,
  }),
  reportProbe({
    field: 'laundryReceivablesReport',
    // In order: UNPAID, PARTIALLY_PAID, PAID, OVERPAID, REFUNDED.
    figures: {
      // A1 is partially paid.
      A: {
        creditMinorUnits: 0,
        outstandingMinorUnits: 5500,
        ...under('statuses.0', NO_INVOICE),
        'statuses.1.amountPaidMinorUnits': 4000,
        'statuses.1.invoiceCount': 1,
        'statuses.1.netMinorUnits': 9500,
        ...under('statuses.2', NO_INVOICE),
        ...under('statuses.3', NO_INVOICE),
        ...under('statuses.4', NO_INVOICE),
      },
      // B1 is partially paid and B2 is paid.
      B: {
        creditMinorUnits: 0,
        outstandingMinorUnits: 44_300, // 44,300 + 0
        ...under('statuses.0', NO_INVOICE),
        'statuses.1.amountPaidMinorUnits': 20_000,
        'statuses.1.invoiceCount': 1,
        'statuses.1.netMinorUnits': 64_300,
        'statuses.2.amountPaidMinorUnits': 24_000,
        'statuses.2.invoiceCount': 1,
        'statuses.2.netMinorUnits': 24_000,
        ...under('statuses.3', NO_INVOICE),
        ...under('statuses.4', NO_INVOICE),
      },
    },
    selection:
      'outstandingMinorUnits creditMinorUnits statuses { invoiceCount netMinorUnits amountPaidMinorUnits }',
  }),
  reportProbe({
    field: 'laundryServiceUsageReport',
    // Every order has one PER_KG line of the one world service.
    figures: {
      A: {
        'nodes.0.itemCount': 0,
        'nodes.0.lineAmountMinorUnits': 10_000,
        'nodes.0.orderCount': 1,
        'nodes.0.weightGrams': 5000,
        totalCount: 1,
      },
      B: {
        'nodes.0.itemCount': 0,
        'nodes.0.lineAmountMinorUnits': 102_000, // 70,000 + 24,000 + 6,000 + 2,000
        'nodes.0.orderCount': 4,
        'nodes.0.weightGrams': 51_000, // 35,000 + 12,000 + 3,000 + 1,000
        totalCount: 1,
      },
    },
    selection:
      'totalCount nodes { orderCount weightGrams itemCount lineAmountMinorUnits }',
  }),
  reportProbe({
    field: 'laundryPromotionUsageReport',
    // One discounted invoice in each tenant: 10 % of 10,000 and of 70,000.
    figures: {
      A: {
        'nodes.0.customerCount': 1,
        'nodes.0.discountMinorUnits': 1000,
        'nodes.0.invoiceCount': 1,
        totalCount: 1,
      },
      B: {
        'nodes.0.customerCount': 1,
        'nodes.0.discountMinorUnits': 7000,
        'nodes.0.invoiceCount': 1,
        totalCount: 1,
      },
    },
    selection:
      'totalCount nodes { invoiceCount customerCount discountMinorUnits }',
  }),
  reportProbe({
    field: 'laundryCustomerActivity',
    figures: {
      A: {
        createdOrderCount: 1,
        customersWhoPaidCount: 1,
        customersWithOrdersCount: 1,
      },
      B: {
        createdOrderCount: 4, // B1 to B4
        customersWhoPaidCount: 2, // customers 1 and 2
        customersWithOrdersCount: 3,
      },
    },
    selection:
      'customersWithOrdersCount customersWhoPaidCount createdOrderCount',
  }),
  reportProbe({
    field: 'laundryCustomerRanking',
    // By money kept, highest first.
    figures: {
      A: {
        'nodes.0.keptMinorUnits': 4000,
        'nodes.0.orderCount': 1,
        'nodes.0.receivedMinorUnits': 4000,
        'nodes.0.refundedMinorUnits': 0,
        totalCount: 1,
      },
      B: {
        // Customer 2: B2.
        'nodes.0.keptMinorUnits': 24_000,
        'nodes.0.orderCount': 1,
        'nodes.0.receivedMinorUnits': 24_000,
        'nodes.0.refundedMinorUnits': 0,
        // Customer 1: B1 and B4.
        'nodes.1.keptMinorUnits': 20_000,
        'nodes.1.orderCount': 2,
        'nodes.1.receivedMinorUnits': 20_000,
        'nodes.1.refundedMinorUnits': 0,
        // Customer 3: B3, never paid.
        'nodes.2.keptMinorUnits': 0,
        'nodes.2.orderCount': 1,
        'nodes.2.receivedMinorUnits': 0,
        'nodes.2.refundedMinorUnits': 0,
        totalCount: 3,
      },
    },
    selection: `totalCount nodes { ${MOVED} orderCount }`,
  }),
  reportProbe({
    field: 'laundryDeliveryReport',
    // Collection first, then return delivery, which has no trip. A trip
    // counts when requested; its fee counts only once invoiced.
    figures: {
      A: {
        'directions.0.cancelledCount': 0,
        'directions.0.completedCount': 0,
        'directions.0.failedCount': 0,
        'directions.0.feesBilledMinorUnits': 500,
        'directions.0.requestedCount': 1,
        'directions.1.cancelledCount': 0,
        'directions.1.completedCount': 0,
        'directions.1.failedCount': 0,
        'directions.1.feesBilledMinorUnits': 0,
        'directions.1.requestedCount': 0,
      },
      B: {
        'directions.0.cancelledCount': 0,
        'directions.0.completedCount': 0,
        'directions.0.failedCount': 0,
        'directions.0.feesBilledMinorUnits': 1300, // B1 only
        'directions.0.requestedCount': 2, // B1 and B4
        'directions.1.cancelledCount': 0,
        'directions.1.completedCount': 0,
        'directions.1.failedCount': 0,
        'directions.1.feesBilledMinorUnits': 0,
        'directions.1.requestedCount': 0,
      },
    },
    selection:
      'directions { requestedCount completedCount failedCount cancelledCount feesBilledMinorUnits }',
  }),
];
