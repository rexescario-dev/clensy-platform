import { InvoicePaymentStatus } from '../../domain/invoice-payment-status';
import {
  normalizeVoidReason,
  VOID_REASON_MAX_LENGTH,
  voidRejection,
} from '../../domain/invoice-void';

describe('normalizeVoidReason (Invoice Voiding §4.4 A1, A2)', () => {
  it('trims the reason', () => {
    expect(normalizeVoidReason('  Wrong terms  ')).toEqual({
      ok: true,
      reason: 'Wrong terms',
    });
  });

  it('rejects a reason of only spaces as empty', () => {
    expect(normalizeVoidReason('   ')).toEqual({ ok: false, error: 'empty' });
    expect(normalizeVoidReason('')).toEqual({ ok: false, error: 'empty' });
  });

  it('accepts exactly 500 characters and rejects 501', () => {
    expect(VOID_REASON_MAX_LENGTH).toBe(500);
    expect(normalizeVoidReason('a'.repeat(500))).toEqual({
      ok: true,
      reason: 'a'.repeat(500),
    });
    expect(normalizeVoidReason('a'.repeat(501))).toEqual({
      ok: false,
      error: 'tooLong',
    });
  });

  it('counts code points, not UTF-16 units', () => {
    expect(normalizeVoidReason('😀'.repeat(500))).toEqual({
      ok: true,
      reason: '😀'.repeat(500),
    });
    expect(normalizeVoidReason('😀'.repeat(501))).toEqual({
      ok: false,
      error: 'tooLong',
    });
  });

  it('measures the length after trimming', () => {
    expect(normalizeVoidReason(`  ${'a'.repeat(500)}  `)).toEqual({
      ok: true,
      reason: 'a'.repeat(500),
    });
  });
});

describe('voidRejection (Invoice Voiding §4.3)', () => {
  const at = (
    paymentStatus: InvoicePaymentStatus,
    amountPaidMinorUnits: number,
  ) => voidRejection({ paymentStatus, amountPaidMinorUnits });

  it('allows UNPAID and REFUNDED invoices holding no money', () => {
    expect(at(InvoicePaymentStatus.UNPAID, 0)).toBeNull();
    expect(at(InvoicePaymentStatus.REFUNDED, 0)).toBeNull();
  });

  it('refuses invoices holding money', () => {
    expect(at(InvoicePaymentStatus.PARTIALLY_PAID, 400)).toBe('moneyHeld');
    expect(at(InvoicePaymentStatus.PAID, 1000)).toBe('moneyHeld');
    expect(at(InvoicePaymentStatus.OVERPAID, 1200)).toBe('moneyHeld');
  });

  it('refuses an already void invoice', () => {
    expect(at(InvoicePaymentStatus.VOID, 0)).toBe('alreadyVoid');
  });

  it('decides on the amount, not the status name', () => {
    expect(at(InvoicePaymentStatus.UNPAID, 1)).toBe('moneyHeld');
  });

  it('checks already-void before money held', () => {
    expect(at(InvoicePaymentStatus.VOID, 100)).toBe('alreadyVoid');
  });
});
