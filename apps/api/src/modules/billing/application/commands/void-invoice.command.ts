// Void an invoice that holds no money (Invoice Voiding spec §4.4). `reason`
// is the raw input; the service trims and checks it (A1, A2).
export interface VoidInvoiceCommand {
  actorId: string;
  invoiceId: string;
  reason: string;
  // The principal's tenant (`requireTenantId`). The invoice is read, locked
  // and written only within it.
  tenantId: string;
}
