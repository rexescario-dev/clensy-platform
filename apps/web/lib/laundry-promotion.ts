import { canApplyPromotions, type LaundryOrderStatus } from '@clensy/web';

// The order page's Promotion section (#40 spec §3, §4.12).

// Statuses #38 generation refuses (spec §3 "Billable order"). A copy for
// presentation of the API's EXCLUDED_STATUSES (billing
// `orderBillability`); the server decides.
const NOT_BILLABLE_STATUSES: ReadonlySet<LaundryOrderStatus> = new Set<LaundryOrderStatus>([
  'AWAITING_COLLECTION',
  'CANCELLED',
  'DAMAGED',
  'LOST',
  'REFUNDED',
  'REJECTED',
]);

export type LaundryPromotionView =
  | { canRemove: boolean; invoiceHint: boolean; kind: 'applied' }
  | { invoiceHint: boolean; kind: 'none' }
  | { kind: 'apply' }
  | { kind: 'error' }
  | { kind: 'loading' };

export interface LaundryPromotionViewInput {
  // The order has an active (non-void) invoice; `undefined` while the
  // invoices are unresolved (loading or failed).
  activeInvoice: boolean | undefined;
  applied: { discountMinorUnits: number } | null | undefined;
  appliedError: boolean;
  appliedLoading: boolean;
  role: string | undefined;
  status: LaundryOrderStatus;
  totalMinorUnits: number | null;
}

export function isBillableLaundryOrder(status: LaundryOrderStatus, totalMinorUnits: number | null): boolean {
  return totalMinorUnits !== null && !NOT_BILLABLE_STATUSES.has(status);
}

// Shown once the order is priced (spec §4.12).
export function laundryOrderShowsPromotion(order: { totalMinorUnits: number | null }): boolean {
  return order.totalMinorUnits !== null;
}

// In effect: the promotion, with Remove for an apply role while the order
// is changeable. None: the code field and the list for an apply role while
// the order is changeable; otherwise read-only. An active invoice adds the
// "void the invoice" hint. Unresolved invoices offer nothing.
export function laundryPromotionView(input: LaundryPromotionViewInput): LaundryPromotionView {
  if (input.appliedLoading) return { kind: 'loading' };
  if (input.appliedError) return { kind: 'error' };
  const billable = isBillableLaundryOrder(input.status, input.totalMinorUnits);
  const changeable = billable && input.activeInvoice === false;
  const invoiceHint = billable && input.activeInvoice === true;
  const mayApply = canApplyPromotions(input.role);
  if (input.applied) return { canRemove: changeable && mayApply, invoiceHint, kind: 'applied' };
  if (changeable && mayApply) return { kind: 'apply' };
  return { invoiceHint, kind: 'none' };
}
