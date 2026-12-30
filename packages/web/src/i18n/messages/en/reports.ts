// Default `en` messages for the laundry reports (#43 spec §4.11). Keys under
// `granularity`, `preset`, `rankingOrder` and `usageKind` are the stable
// values, reached through the REPORT_*_LABEL_KEYS maps; `rangeError` keys come
// from `reportRangeError`. Payment method, payment status and direction labels
// are the `laundry` namespace's.
//
// Money billed and money received are never both called one name: use gross,
// fees, subtotal, discount and net, or received, refunded and kept (§4.2
// rule 5).
export const reports = {
  activity: {
    createdOrders: 'Orders created',
    title: 'Customer activity',
    whoPaid: 'Customers who paid',
    withOrders: 'Customers with an order',
  },
  columns: {
    cancelled: 'Cancelled',
    code: 'Code',
    completed: 'Completed',
    createdOrders: 'Orders created',
    customer: 'Customer',
    customers: 'Customers',
    direction: 'Direction',
    discount: 'Discount',
    failed: 'Failed',
    fees: 'Fees',
    feesBilled: 'Fees billed',
    gross: 'Gross',
    invoices: 'Invoices',
    item: 'Item',
    items: 'Items',
    kept: 'Kept',
    kind: 'Type',
    lineAmount: 'Line amount',
    method: 'Payment method',
    net: 'Net',
    orders: 'Orders',
    paidToDate: 'Paid to date',
    paymentStatus: 'Payment status',
    period: 'Period',
    promotion: 'Promotion',
    received: 'Received',
    refunded: 'Refunded',
    requested: 'Requested',
    subtotal: 'Subtotal',
    weight: 'Weight',
  },
  deliveries: {
    note: 'A trip requested in these dates may finish outside them, so the counts do not have to balance.',
    title: 'Deliveries',
  },
  granularity: {
    DAY: 'Day',
    MONTH: 'Month',
    WEEK: 'Week',
  },
  page: {
    asRecordedNow:
      'Figures are as recorded now. Voids, cancellations, rejections, payments and refunds recorded later can change a past period.',
    showing: 'Showing {dates}',
    title: 'Reports',
  },
  payments: {
    note: 'Money received and refunded in these dates, whenever it was billed.',
    title: 'Payment methods',
  },
  preset: {
    LAST_MONTH: 'Last month',
    THIS_MONTH: 'This month',
    THIS_WEEK: 'This week',
    TODAY: 'Today',
  },
  promotions: {
    noCode: 'No code',
    note: 'Discounts on the invoices billed in these dates. The number of uses on the Promotions page can differ.',
    title: 'Promotions',
  },
  range: {
    apply: 'Apply dates',
    dates: '{start} to {end}',
    end: 'To',
    presets: 'Quick ranges',
    start: 'From',
  },
  rangeError: {
    invalidDate: 'Enter a valid date.',
    outOfBounds: 'Use dates from 2000-01-01 to 2099-12-31.',
    startAfterEnd: 'The start date must not be after the end date.',
    tooLong: 'A report covers at most 366 days.',
  },
  ranking: {
    order: 'Rank by',
    title: 'Customer ranking',
  },
  rankingOrder: {
    MONEY_KEPT: 'Money kept',
    ORDERS: 'Orders created',
  },
  receivables: {
    credit: 'Credit',
    note: 'How these invoices stand now. The paid amount can include money received outside these dates.',
    outstanding: 'Outstanding',
    title: 'Paid and unpaid',
  },
  section: {
    empty: 'Nothing recorded in these dates.',
    error: 'This report could not be loaded.',
    firstPage: 'Go to first page',
    loading: 'Loading {section}…',
    pages: '{section} pages',
    pastEnd: 'This page is past the end of the list.',
  },
  summary: {
    billed: 'Billed',
    byPeriod: 'By period',
    granularity: 'Group by',
    received: 'Money received',
    title: 'Summary',
    volume: 'Volume',
  },
  table: {
    scroll: 'Scroll {table}',
  },
  usage: {
    note: 'Work priced in these dates, before fees and discounts. It can differ from the gross amount billed.',
    otherKind: 'Other',
    title: 'Services and add-ons',
  },
  usageKind: {
    ADD_ON: 'Add-on',
    SERVICE: 'Service',
  },
};
