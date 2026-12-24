import { describe, expect, it } from 'vitest';
import { laundryHistoryRow, type HistoryInvoice, type HistoryOrder } from './customer-laundry-history';

// Customer History & Loyalty spec §4.7: what one history row shows.
const order = (totalMinorUnits: number | null = 100000): HistoryOrder => ({ id: 'order-1', totalMinorUnits });

const invoice = (over: Partial<HistoryInvoice> = {}): HistoryInvoice => ({
  laundryOrderId: 'order-1',
  amountDueMinorUnits: 100000,
  paymentStatus: 'UNPAID',
  totalMinorUnits: 100000,
  ...over,
});

describe('laundryHistoryRow', () => {
  it('shows the active invoice’s status, total and due', () => {
    // The invoice total includes a logistics fee the order total does not.
    expect(
      laundryHistoryRow(order(), {
        kind: 'ready',
        invoices: [invoice({ amountDueMinorUnits: 65000, paymentStatus: 'PARTIALLY_PAID', totalMinorUnits: 105000 })],
      }),
    ).toEqual({
      due: { kind: 'due', minorUnits: 65000 },
      kind: 'invoiced',
      paymentStatus: 'PARTIALLY_PAID',
      totalMinorUnits: 105000,
    });
  });

  it('is not invoiced without an active invoice: the order’s own total, or none before pricing', () => {
    expect(laundryHistoryRow(order(), { kind: 'ready', invoices: [] })).toEqual({
      kind: 'notInvoiced',
      totalMinorUnits: 100000,
    });
    expect(laundryHistoryRow(order(null), { kind: 'ready', invoices: [] })).toEqual({
      kind: 'notInvoiced',
      totalMinorUnits: null,
    });
  });

  it('ignores another order’s invoice', () => {
    const other = invoice({ laundryOrderId: 'order-2' });
    expect(laundryHistoryRow(order(), { kind: 'ready', invoices: [other] }).kind).toBe('notInvoiced');
  });

  it('shows an overpaid invoice as overpaid', () => {
    const row = laundryHistoryRow(order(), {
      kind: 'ready',
      invoices: [invoice({ amountDueMinorUnits: -20000, paymentStatus: 'OVERPAID' })],
    });
    expect(row).toMatchObject({ due: { kind: 'overpaid', minorUnits: 20000 }, paymentStatus: 'OVERPAID' });
  });

  it('shows no due for a fully refunded invoice, and keeps its status and total', () => {
    expect(
      laundryHistoryRow(order(), { kind: 'ready', invoices: [invoice({ paymentStatus: 'REFUNDED' })] }),
    ).toEqual({ due: { kind: 'none' }, kind: 'invoiced', paymentStatus: 'REFUNDED', totalMinorUnits: 100000 });
  });

  it('shows the replacement, never the void invoice it replaces, whatever their order', () => {
    const replaced = invoice({ paymentStatus: 'VOID', totalMinorUnits: 90000 });
    const replacement = invoice({ amountDueMinorUnits: 0, paymentStatus: 'PAID', totalMinorUnits: 80000 });
    for (const invoices of [
      [replaced, replacement],
      [replacement, replaced],
    ]) {
      expect(laundryHistoryRow(order(), { kind: 'ready', invoices })).toMatchObject({
        paymentStatus: 'PAID',
        totalMinorUnits: 80000,
      });
    }
    expect(laundryHistoryRow(order(), { kind: 'ready', invoices: [replaced] }).kind).toBe('notInvoiced');
  });

  it('says only that invoices are loading or unavailable until they load, never a total', () => {
    expect(laundryHistoryRow(order(), { kind: 'loading' })).toEqual({ kind: 'loading' });
    expect(laundryHistoryRow(order(), { kind: 'unavailable' })).toEqual({ kind: 'unavailable' });
  });
});
