// Error reasons for billing's domain refusals (#272 spec §5).
//
// Reasons are append-only: once shipped, a value is never renamed and never
// reused for another meaning, and rewording a refusal's message does not
// change its reason (§5.3 invariant 1). The web keeps its own copy of each
// reason it reads, next to its consumer: INVOICE_TOTAL_TOO_LARGE_REASON in
// apps/web/lib/use-generate-laundry-invoice.ts (§5.3 invariant 3).

// The invoice total (order lines plus fee lines) would exceed the int4
// column bound (§5.2 item 4).
export const INVOICE_TOTAL_TOO_LARGE = 'INVOICE_TOTAL_TOO_LARGE';
