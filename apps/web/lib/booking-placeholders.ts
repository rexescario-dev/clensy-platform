// Fills {customer} and {service} in a bookings message (spec
// 2026-12-08-booking-drawer-dialog-labels §4.3). One pass with a replacement
// function: a string replacement would expand `$&`, `$'`, `` $` `` and `$$` in
// tenant-entered names, and chained replaces would substitute again inside a
// name that contains the other placeholder.
export function fillBookingPlaceholders(message: string, values: { customer: string; service: string }): string {
  return message.replace(/\{(customer|service)\}/g, (_match, name: 'customer' | 'service') => values[name]);
}
