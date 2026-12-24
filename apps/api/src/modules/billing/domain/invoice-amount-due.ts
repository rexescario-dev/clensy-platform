import type { Invoice } from './invoice';

// Billing's one amount-due rule: total minus net paid, negative when the
// invoice is overpaid. `Invoice.amountDueMinorUnits` and the customer
// balance (Customer History & Loyalty spec §4.3) both use it, so the two
// can never disagree.
export function amountDueMinorUnits(
  invoice: Pick<Invoice, 'amountPaidMinorUnits' | 'totalMinorUnits'>,
): number {
  return invoice.totalMinorUnits - invoice.amountPaidMinorUnits;
}
