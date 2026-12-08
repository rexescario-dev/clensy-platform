import type { BookingStatus } from './booking-data-table';

// The one status → `bookings` message key map (#248, spec
// 2026-12-08-booking-edit-status-labels §4.1). BookingDataTable and the
// /app/bookings edit form both read it. A mapped type, not Record: each
// entry must name its own status's key, so a swapped key does not compile.
export const BOOKING_STATUS_LABEL_KEYS: { readonly [S in BookingStatus]: `status.${Lowercase<S>}` } = {
  CANCELLED: 'status.cancelled',
  COMPLETED: 'status.completed',
  CONFIRMED: 'status.confirmed',
  PENDING: 'status.pending',
};
