import type { Invoice } from './invoice';
import { InvoicePaymentStatus } from './invoice-payment-status';

// Invoice voiding rules (Invoice Voiding spec §4.3, §4.4). Pure: no framework,
// no persistence. `InvoicesService.voidInvoice` applies them — the reason
// checks (A1, A2) before the transaction, `voidRejection` (B2, B3) on the row
// read under the #39 invoice lock.

export const VOID_REASON_MAX_LENGTH = 500;

export type VoidReasonResult =
  { ok: false; error: 'empty' | 'tooLong' } | { ok: true; reason: string };

// The reason is trimmed, then measured in Unicode code points (the #39 A3
// rule, and PostgreSQL's `varchar(500)` character semantics).
export function normalizeVoidReason(raw: string): VoidReasonResult {
  const reason = raw.trim();
  if (reason.length === 0) return { ok: false, error: 'empty' };
  if ([...reason].length > VOID_REASON_MAX_LENGTH) {
    return { ok: false, error: 'tooLong' };
  }
  return { ok: true, reason };
}

// Eligibility (spec §4.3) is decided on the money held, never on the status
// name alone: an invoice is voidable only when it is not already `VOID` and
// its net paid amount is zero. `alreadyVoid` is checked first (B2 before B3).
export function voidRejection(
  invoice: Pick<Invoice, 'amountPaidMinorUnits' | 'paymentStatus'>,
): 'alreadyVoid' | 'moneyHeld' | null {
  if (invoice.paymentStatus === InvoicePaymentStatus.VOID) return 'alreadyVoid';
  if (invoice.amountPaidMinorUnits !== 0) return 'moneyHeld';
  return null;
}
