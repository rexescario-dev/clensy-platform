// Stable report identifiers, declared locally (not imported from
// @clensy/client) to keep @clensy/web free of the GraphQL client, the
// `LaundryOrderStatus` precedent. apps/web pins them to the generated types.
export type ReportGranularity = 'DAY' | 'MONTH' | 'WEEK';
export type ReportRankingOrder = 'MONEY_KEPT' | 'ORDERS';
export type ReportUsageKind = 'ADD_ON' | 'SERVICE';
export type ReportPaymentMethod = 'BANK_TRANSFER' | 'CARD' | 'CASH' | 'GCASH' | 'MAYA' | 'OTHER';
// The receivables report leaves VOID out (spec §4.5).
export type ReportInvoicePaymentStatus = 'OVERPAID' | 'PAID' | 'PARTIALLY_PAID' | 'REFUNDED' | 'UNPAID';
export type ReportLogisticsDirection = 'COLLECTION' | 'RETURN_DELIVERY';

// In the order the controls offer them.
export const REPORT_GRANULARITIES: readonly ReportGranularity[] = ['DAY', 'WEEK', 'MONTH'];
export const REPORT_RANKING_ORDERS: readonly ReportRankingOrder[] = ['MONEY_KEPT', 'ORDERS'];

// Keys in the `reports` namespace. Mapped types, not Record: each entry must
// name its own value's key, so a swapped key does not compile.
export const REPORT_GRANULARITY_LABEL_KEYS: { readonly [G in ReportGranularity]: `granularity.${G}` } = {
  DAY: 'granularity.DAY',
  MONTH: 'granularity.MONTH',
  WEEK: 'granularity.WEEK',
};

export const REPORT_RANKING_ORDER_LABEL_KEYS: { readonly [O in ReportRankingOrder]: `rankingOrder.${O}` } = {
  MONEY_KEPT: 'rankingOrder.MONEY_KEPT',
  ORDERS: 'rankingOrder.ORDERS',
};

// The usage row's `kind` is a String in the schema, so look it up with care.
export const REPORT_USAGE_KIND_LABEL_KEYS: { readonly [K in ReportUsageKind]: `usageKind.${K}` } = {
  ADD_ON: 'usageKind.ADD_ON',
  SERVICE: 'usageKind.SERVICE',
};

// The next three are keys in the `laundry` namespace, which already has them.
export const REPORT_INVOICE_PAYMENT_STATUS_LABEL_KEYS: {
  readonly [S in ReportInvoicePaymentStatus]: `invoicePaymentStatus.${S}`;
} = {
  OVERPAID: 'invoicePaymentStatus.OVERPAID',
  PAID: 'invoicePaymentStatus.PAID',
  PARTIALLY_PAID: 'invoicePaymentStatus.PARTIALLY_PAID',
  REFUNDED: 'invoicePaymentStatus.REFUNDED',
  UNPAID: 'invoicePaymentStatus.UNPAID',
};

export const REPORT_LOGISTICS_DIRECTION_LABEL_KEYS: {
  readonly [D in ReportLogisticsDirection]: `logistics.direction.${D}`;
} = {
  COLLECTION: 'logistics.direction.COLLECTION',
  RETURN_DELIVERY: 'logistics.direction.RETURN_DELIVERY',
};

export const REPORT_PAYMENT_METHOD_LABEL_KEYS: { readonly [M in ReportPaymentMethod]: `payments.method.${M}` } = {
  BANK_TRANSFER: 'payments.method.BANK_TRANSFER',
  CARD: 'payments.method.CARD',
  CASH: 'payments.method.CASH',
  GCASH: 'payments.method.GCASH',
  MAYA: 'payments.method.MAYA',
  OTHER: 'payments.method.OTHER',
};
