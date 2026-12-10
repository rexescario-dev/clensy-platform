import { isPostgresUniqueViolation } from '../../../../platform/database/unique-violation';

// The unique violations that make invoice generation a business conflict
// (Invoice Voiding spec §4.6 guarantee 4, §4.8): another active invoice for
// the order (`uq_invoice_active_laundry_order`), or another replacement of
// the same void invoice (`uq_invoice_replaces_invoice`). Every other
// violation, `uq_invoice_tenant_number` included, is an integrity failure
// and is not matched here.
export function isInvoiceGenerationConflict(error: unknown): boolean {
  return (
    isPostgresUniqueViolation(error, 'uq_invoice_active_laundry_order') ||
    isPostgresUniqueViolation(error, 'uq_invoice_replaces_invoice')
  );
}
