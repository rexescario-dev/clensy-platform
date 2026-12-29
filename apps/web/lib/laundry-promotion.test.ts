import type { LaundryOrderStatus } from '@clensy/web';
import { LAUNDRY_ORDER_STATUSES } from '@clensy/web';
import { describe, expect, it } from 'vitest';
import {
  isBillableLaundryOrder,
  laundryOrderShowsPromotion,
  laundryPromotionView,
  promotionInvoiceRefusalShown,
} from './laundry-promotion';

const EXCLUDED: LaundryOrderStatus[] = ['AWAITING_COLLECTION', 'CANCELLED', 'DAMAGED', 'LOST', 'REFUNDED', 'REJECTED'];

const APPLIED = { discountMinorUnits: 4500 };

function view(overrides: Partial<Parameters<typeof laundryPromotionView>[0]> = {}) {
  return laundryPromotionView({
    activeInvoice: false,
    applied: null,
    appliedError: false,
    appliedLoading: false,
    role: 'SCHEDULER',
    status: 'PRICED',
    totalMinorUnits: 45000,
    ...overrides,
  });
}

// #40 spec §3: billable is a total and a status outside the excluded set.
describe('isBillableLaundryOrder', () => {
  it.each(LAUNDRY_ORDER_STATUSES.map((status) => [status, !EXCLUDED.includes(status)] as const))(
    '%s with a total is billable: %s',
    (status, expected) => {
      expect(isBillableLaundryOrder(status, 45000)).toBe(expected);
    },
  );

  it('is never billable without a total', () => {
    for (const status of LAUNDRY_ORDER_STATUSES) expect(isBillableLaundryOrder(status, null)).toBe(false);
  });
});

// Spec §4.12: the section shows once the order is priced.
describe('laundryOrderShowsPromotion', () => {
  it('shows for a priced order only', () => {
    expect(laundryOrderShowsPromotion({ totalMinorUnits: 0 })).toBe(true);
    expect(laundryOrderShowsPromotion({ totalMinorUnits: 45000 })).toBe(true);
    expect(laundryOrderShowsPromotion({ totalMinorUnits: null })).toBe(false);
  });
});

// W5 (spec §4.12): in effect, none and changeable, and not changeable.
describe('laundryPromotionView', () => {
  it('waits for the applied promotion, and reports its failure', () => {
    expect(view({ appliedLoading: true })).toEqual({ kind: 'loading' });
    expect(view({ appliedError: true })).toEqual({ kind: 'error' });
  });

  it('offers Remove on an applied promotion of a changeable order, to an apply role', () => {
    expect(view({ applied: APPLIED })).toEqual({ canRemove: true, invoiceHint: false, kind: 'applied' });
  });

  it('shows an applied promotion read-only to a view-only role', () => {
    expect(view({ applied: APPLIED, role: 'ANALYST' })).toEqual({ canRemove: false, invoiceHint: false, kind: 'applied' });
    expect(view({ applied: APPLIED, role: undefined })).toEqual({ canRemove: false, invoiceHint: false, kind: 'applied' });
  });

  it('hints at voiding when an active invoice makes the order unchangeable', () => {
    expect(view({ activeInvoice: true, applied: APPLIED })).toEqual({ canRemove: false, invoiceHint: true, kind: 'applied' });
    expect(view({ activeInvoice: true })).toEqual({ invoiceHint: true, kind: 'none' });
  });

  it('offers the code field and the list when the order is changeable and has none', () => {
    for (const role of ['TENANT_OWNER', 'OPS_MANAGER', 'SCHEDULER', 'FINANCE']) {
      expect(view({ role })).toEqual({ kind: 'apply' });
    }
    for (const role of ['ANALYST', 'CUSTOMER_SUPPORT', 'SUPER_ADMIN']) {
      expect(view({ role })).toEqual({ invoiceHint: false, kind: 'none' });
    }
  });

  it('is read-only without a hint for an order that is not billable', () => {
    expect(view({ status: 'CANCELLED' })).toEqual({ invoiceHint: false, kind: 'none' });
    expect(view({ applied: APPLIED, status: 'REFUNDED' })).toEqual({ canRemove: false, invoiceHint: false, kind: 'applied' });
  });

  // Unresolved invoices: the lock is unknown, so nothing is offered, and
  // the server decides.
  it('offers nothing while the invoices are unresolved', () => {
    expect(view({ activeInvoice: undefined })).toEqual({ invoiceHint: false, kind: 'none' });
    expect(view({ activeInvoice: undefined, applied: APPLIED })).toEqual({ canRemove: false, invoiceHint: false, kind: 'applied' });
  });
});

// U1 (#292 spec §5.2): the whole table, for both actions. They differ only
// in the "no active invoice" row.
describe('promotionInvoiceRefusalShown', () => {
  it.each([
    ['pending', 'none', true, true],
    ['pending', 'promotion', true, true],
    ['pending', 'failed', true, true],
    ['active', 'none', false, false],
    ['active', 'promotion', false, false],
    ['active', 'failed', true, true],
    ['notActive', 'none', true, false],
    ['notActive', 'promotion', false, true],
    ['notActive', 'failed', true, true],
    ['unresolved', 'none', true, true],
    ['unresolved', 'promotion', true, true],
    ['unresolved', 'failed', true, true],
  ] as const)('refresh %s, applied reload %s: apply %s, remove %s', (refresh, applied, apply, remove) => {
    expect(promotionInvoiceRefusalShown({ action: 'apply', applied, refresh })).toBe(apply);
    expect(promotionInvoiceRefusalShown({ action: 'remove', applied, refresh })).toBe(remove);
  });
});
