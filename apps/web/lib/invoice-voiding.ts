import type { InvoicePaymentStatus, Role } from '@clensy/client';

// Pure invoice voiding rules for the web (#222; Invoice Voiding spec §4.10).
// The server is authoritative for roles, eligibility and the reason; these
// mirror it for the UI only.

// Spec §4.7.
export const VOID_INVOICE_ROLES: readonly Role[] = ['TENANT_OWNER', 'FINANCE'];

// Spec §4.4 A2: measured in code points after trimming (#222 decision b).
export const VOID_REASON_MAX_LENGTH = 500;

export type VoidActionState = 'disabled' | 'enabled' | 'hidden';

// An order's invoices, split by status, never by position: at most one is
// active (`uq_invoice_active_laundry_order`), the rest are void, newest
// `issueDate` first whatever the input order.
export function selectOrderInvoices<T extends { id: string; issueDate: unknown; paymentStatus: InvoicePaymentStatus }>(
  nodes: readonly T[],
): { active: T | undefined; voided: T[] } {
  const active = nodes.find((invoice) => invoice.paymentStatus !== 'VOID');
  const voided = nodes
    .filter((invoice) => invoice.paymentStatus === 'VOID')
    .sort((a, b) => issueTime(b) - issueTime(a));
  return { active, voided };
}

function issueTime(invoice: { issueDate: unknown }): number {
  const time = new Date(invoice.issueDate as string).getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function validateVoidReason(text: string): 'empty' | 'tooLong' | null {
  const reason = text.trim();
  if (reason.length === 0) return 'empty';
  return [...reason].length > VOID_REASON_MAX_LENGTH ? 'tooLong' : null;
}

// Hidden for other roles and for a VOID invoice; disabled, with a hint,
// while the invoice holds money (spec §4.3: decided on the amount).
export function voidActionState(
  role: Role | undefined,
  invoice: { amountPaidMinorUnits: number; paymentStatus: InvoicePaymentStatus },
): VoidActionState {
  if (role === undefined || !VOID_INVOICE_ROLES.includes(role) || invoice.paymentStatus === 'VOID') return 'hidden';
  return invoice.amountPaidMinorUnits === 0 ? 'enabled' : 'disabled';
}
