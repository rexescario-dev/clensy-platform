import type { InvoicePaymentStatus, Role } from '@clensy/client';
import { describe, expect, it } from 'vitest';
import { selectOrderInvoices, validateVoidReason, VOID_INVOICE_ROLES, voidActionState } from './invoice-voiding';

// Pure voiding rules for the web (#222 plan Task 8; Invoice Voiding spec §4.10).

function node(id: string, paymentStatus: InvoicePaymentStatus, issueDate: string) {
  return { id, issueDate, paymentStatus };
}

describe('selectOrderInvoices (Review Focus 4)', () => {
  const voidOld = node('void-old', 'VOID', '2026-12-01T00:00:00Z');
  const voidNew = node('void-new', 'VOID', '2026-12-03T00:00:00Z');
  const active = node('active', 'UNPAID', '2026-12-05T00:00:00Z');

  it('selects the active invoice by status, whatever the order', () => {
    expect(selectOrderInvoices([voidOld, active, voidNew])).toEqual({ active, voided: [voidNew, voidOld] });
    expect(selectOrderInvoices([active, voidOld])).toEqual({ active, voided: [voidOld] });
  });

  it('has no active invoice when every invoice is void', () => {
    expect(selectOrderInvoices([voidOld, voidNew])).toEqual({ active: undefined, voided: [voidNew, voidOld] });
  });

  it('is empty for no invoices', () => {
    expect(selectOrderInvoices([])).toEqual({ active: undefined, voided: [] });
  });
});

describe('voidActionState', () => {
  it('is limited to TENANT_OWNER and FINANCE', () => {
    expect([...VOID_INVOICE_ROLES].sort()).toEqual(['FINANCE', 'TENANT_OWNER']);
  });

  it.each(['ANALYST', 'OPS_MANAGER', 'CUSTOMER_SUPPORT', 'SCHEDULER'] as Role[])('hides the action from %s', (role) => {
    expect(voidActionState(role, { amountPaidMinorUnits: 0, paymentStatus: 'UNPAID' })).toBe('hidden');
  });

  it('hides the action without a role and on a VOID invoice', () => {
    expect(voidActionState(undefined, { amountPaidMinorUnits: 0, paymentStatus: 'UNPAID' })).toBe('hidden');
    expect(voidActionState('FINANCE', { amountPaidMinorUnits: 0, paymentStatus: 'VOID' })).toBe('hidden');
  });

  it.each(['UNPAID', 'REFUNDED'] as InvoicePaymentStatus[])('enables the action on %s holding no money', (paymentStatus) => {
    expect(voidActionState('FINANCE', { amountPaidMinorUnits: 0, paymentStatus })).toBe('enabled');
  });

  it('disables the action while money is held, decided on the amount', () => {
    expect(voidActionState('TENANT_OWNER', { amountPaidMinorUnits: 1000, paymentStatus: 'PAID' })).toBe('disabled');
    expect(voidActionState('FINANCE', { amountPaidMinorUnits: 1, paymentStatus: 'UNPAID' })).toBe('disabled');
  });
});

describe('validateVoidReason (the server rule; Review Focus 3)', () => {
  it('rejects a blank reason', () => {
    expect(validateVoidReason('   ')).toBe('empty');
  });

  it('accepts 500 characters and rejects 501', () => {
    expect(validateVoidReason('a'.repeat(500))).toBeNull();
    expect(validateVoidReason('a'.repeat(501))).toBe('tooLong');
  });

  it('counts code points after trimming', () => {
    expect(validateVoidReason('😀'.repeat(500))).toBeNull();
    expect(validateVoidReason('😀'.repeat(501))).toBe('tooLong');
    expect(validateVoidReason(`  ${'a'.repeat(500)}  `)).toBeNull();
  });
});
