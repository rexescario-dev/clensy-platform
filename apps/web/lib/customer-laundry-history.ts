import type { InvoicePaymentStatus } from '@clensy/client';
import { amountDueView, type AmountDueView } from './invoice-payments';

// Pure rules for the customer drawer's laundry history (Customer History &
// Loyalty spec §4.7).

export interface HistoryInvoice {
  laundryOrderId: string;
  amountDueMinorUnits: number;
  paymentStatus: InvoicePaymentStatus;
  totalMinorUnits: number;
}

export interface HistoryOrder {
  id: string;
  totalMinorUnits: number | null;
}

// The page's invoices as one state: `ready` only from a finished, error-free
// result, so an unknown is never read as "no invoice".
export type HistoryInvoices =
  | { invoices: readonly HistoryInvoice[]; kind: 'ready' }
  | { kind: 'loading' }
  | { kind: 'unavailable' };

// The invoice-derived cells (payment, total, due). While the invoices are
// loading or unavailable no figure is given, not even the order's own total,
// which can differ because an invoice adds logistics fees.
export type HistoryRowView =
  | { due: AmountDueView; kind: 'invoiced'; paymentStatus: InvoicePaymentStatus; totalMinorUnits: number }
  | { kind: 'loading' }
  | { kind: 'notInvoiced'; totalMinorUnits: number | null }
  | { kind: 'unavailable' };

export function laundryHistoryRow(order: HistoryOrder, state: HistoryInvoices): HistoryRowView {
  if (state.kind !== 'ready') return { kind: state.kind };
  // An order has at most one active (non-VOID) invoice (#222).
  const active = state.invoices.find(
    (invoice) => invoice.laundryOrderId === order.id && invoice.paymentStatus !== 'VOID',
  );
  if (!active) return { kind: 'notInvoiced', totalMinorUnits: order.totalMinorUnits };
  return {
    due: historyDueView(active),
    kind: 'invoiced',
    paymentStatus: active.paymentStatus,
    totalMinorUnits: active.totalMinorUnits,
  };
}

// A fully refunded invoice shows no due here, to match the balance, which
// leaves it out. Presentation only: billing's amount and its page are
// unchanged (spec §5.1 call 6).
function historyDueView(invoice: HistoryInvoice): AmountDueView {
  if (invoice.paymentStatus === 'REFUNDED') return { kind: 'none' };
  return amountDueView(invoice.amountDueMinorUnits, invoice.paymentStatus);
}
