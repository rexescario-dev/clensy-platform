// The PostgreSQL `integer` (int4) bound of the invoice total columns
// (`subtotalMinorUnits`, `totalMinorUnits`). It equals payments'
// `MAX_MINOR_UNITS`; it is repeated here, not imported, so billing gains no
// edge into `modules/payments`.
export const MAX_INVOICE_MINOR_UNITS = 2_147_483_647;
