import { InvoicePaymentStatus } from './invoice-payment-status';
import { InvoicePaymentTerms } from './invoice-payment-terms';

// The `modules/billing` aggregate: a financial document generated once from
// exactly one priced `LaundryOrder` (spec §4.2).
//
// The commercial snapshot — `invoiceNumber`, `laundryOrderId`, `customerId`,
// `subtotalMinorUnits`, `discountMinorUnits`, `totalMinorUnits`,
// `paymentTerms`, `issueDate`, `dueDate` — is immutable after generation.
// `amountPaidMinorUnits` and `paymentStatus` are the designated #39
// mutation surface; #38 writes them once (`0` / `UNPAID`) and never again.
//
// `customerId` is a stable customer association (so invoices can be queried
// by customer without walking through `LaundryOrder`), not a snapshot of
// the customer's name/contact — those stay live reads.
//
// Voiding (#222; Invoice Voiding spec §4.2): `voidedAt`, `voidedByStaffId`
// and `voidReason` are written once, together with `paymentStatus = VOID`, by
// the void, and never again; all three are null on a non-void invoice.
// `replacesInvoiceId` names the void invoice of the same order this invoice
// replaces; it is set by the server at generation and joins the immutable
// snapshot.
//
// Promotions (#40; Laundry Promotions spec §4.8): `discountMinorUnits`,
// `discountDescription` (the applied promotion's snapshot name, and its
// code when present) and `appliedPromotionId` (a soft pointer to the
// applied promotion, no FK) are copied from the order's in-effect applied
// promotion at generation and join the immutable snapshot. With no applied
// promotion the discount is 0 and both are null, as on every invoice
// generated before #40.
//
// `amountDueMinorUnits` is deliberately NOT a field here: it is
// `totalMinorUnits - amountPaidMinorUnits`, derived on read.
//
// All money is integer minor units. No float anywhere.
export interface Invoice {
  id: string;
  // The originating laundry order's tenant (#87 slice decisions 3, 6):
  // authoritative for the invoice's order and customer.
  tenantId: string;
  invoiceNumber: string;
  laundryOrderId: string;
  customerId: string;
  subtotalMinorUnits: number;
  discountMinorUnits: number;
  totalMinorUnits: number;
  amountPaidMinorUnits: number;
  paymentStatus: InvoicePaymentStatus;
  paymentTerms: InvoicePaymentTerms;
  issueDate: Date;
  dueDate: Date | null;
  voidedAt: Date | null;
  voidedByStaffId: string | null;
  voidReason: string | null;
  replacesInvoiceId: string | null;
  discountDescription: string | null;
  appliedPromotionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}
