import { sumExact } from './exact-sum';
import {
  type MoneyMoved,
  type PaymentFigures,
  sumPaymentFigures,
} from './payment-figures';
import { compareIds } from './report-page';

export enum LaundryCustomerRankingOrder {
  MONEY_KEPT = 'MONEY_KEPT',
  ORDERS = 'ORDERS',
}

// One customer's money and created orders over the range (Laundry reporting
// spec §4.8). Kept is negative after a refund of an earlier payment.
export interface CustomerRankingFigures extends PaymentFigures {
  customerId: string;
  orderCount: number;
}

export interface CustomerRankingRow extends CustomerRankingFigures {
  // The customer's current name.
  customerName: string;
}

export interface CustomerOrderCount {
  customerId: string;
  orderCount: number;
}

export interface CustomerRankingSources {
  customerIdsByInvoice: ReadonlyMap<string, string>;
  moved: readonly (MoneyMoved & { invoiceId: string })[];
  orders: readonly CustomerOrderCount[];
}

// One row for each customer with an order or a payment row, in no order.
// Throws when an invoice's customer is not known: the report fails rather
// than leave money out.
export function buildCustomerRanking({
  customerIdsByInvoice,
  moved,
  orders,
}: CustomerRankingSources): CustomerRankingFigures[] {
  const customers = new Map<
    string,
    { moved: MoneyMoved[]; orders: CustomerOrderCount[] }
  >();
  const entryOf = (customerId: string) => {
    const entry = customers.get(customerId) ?? { moved: [], orders: [] };
    customers.set(customerId, entry);
    return entry;
  };
  for (const row of orders) {
    entryOf(row.customerId).orders.push(row);
  }
  for (const row of moved) {
    entryOf(
      paidInvoiceCustomerId(customerIdsByInvoice, row.invoiceId),
    ).moved.push(row);
  }
  return [...customers].map(([customerId, entry]) => ({
    ...sumPaymentFigures(entry.moved),
    customerId,
    orderCount: sumExact(entry.orders, 'orderCount'),
  }));
}

// The chosen value first and then the other one, both highest first, then
// customer id.
export function compareCustomerRanking(
  order: LaundryCustomerRankingOrder,
): (a: CustomerRankingFigures, b: CustomerRankingFigures) => number {
  return (a, b) => {
    const byKept = b.keptMinorUnits - a.keptMinorUnits;
    const byOrders = b.orderCount - a.orderCount;
    const byValues =
      order === LaundryCustomerRankingOrder.ORDERS
        ? byOrders || byKept
        : byKept || byOrders;
    return byValues || compareIds(a.customerId, b.customerId);
  };
}

// The customer of an invoice that has payments. Throws when it is not known,
// so that no report leaves its money or its customer out.
export function paidInvoiceCustomerId(
  customerIdsByInvoice: ReadonlyMap<string, string>,
  invoiceId: string,
): string {
  const customerId = customerIdsByInvoice.get(invoiceId);
  if (customerId === undefined) {
    throw new Error(`Invoice ${invoiceId} has payments but no customer`);
  }
  return customerId;
}
