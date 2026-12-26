import { LaundryOrderStatus } from '../../laundry/domain/laundry-order-status';

// spec §4.3: an order is billable iff its pricing is frozen
// (`totalMinorUnits !== null`, the authoritative #37 signal for "passed
// PRICED") AND its status is not one of the exceptional exits. Those two
// conditions together admit exactly the ordinary-fulfilment range
// PRICED..COMPLETED. The excluded set is explicit so a new #37 exceptional
// state forces this spec to be revisited rather than silently becoming
// billable.
//
// `AWAITING_COLLECTION` (Amendment #42, §11.1 item 5) is unpriced, so the
// `totalMinorUnits` check already refuses it; it is listed so the refusal
// does not rest on the null total alone (Laundry Logistics spec §4.8).
const EXCLUDED_STATUSES: ReadonlySet<LaundryOrderStatus> = new Set([
  LaundryOrderStatus.AWAITING_COLLECTION,
  LaundryOrderStatus.CANCELLED,
  LaundryOrderStatus.REJECTED,
  LaundryOrderStatus.LOST,
  LaundryOrderStatus.DAMAGED,
  LaundryOrderStatus.REFUNDED,
]);

export type OrderBillability = 'BILLABLE' | 'EXCLUDED_STATUS' | 'NOT_PRICED';

// Pure: the null total is checked first, then the excluded status.
export function orderBillability(
  status: LaundryOrderStatus,
  totalMinorUnits: number | null,
): OrderBillability {
  if (totalMinorUnits === null) return 'NOT_PRICED';
  if (EXCLUDED_STATUSES.has(status)) return 'EXCLUDED_STATUS';
  return 'BILLABLE';
}
