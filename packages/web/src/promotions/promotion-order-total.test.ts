import { describe, expect, it } from 'vitest';
import { orderTotalAfterDiscount } from './promotion-order-total';

// W6 (#40 spec §4.12): the order total after discount, before fees. The
// discount base is the order total (D1), so fees never enter it.
describe('orderTotalAfterDiscount', () => {
  it('subtracts the applied discount from the order total', () => {
    expect(orderTotalAfterDiscount(33333, 3333)).toBe(30000);
    expect(orderTotalAfterDiscount(120000, 10000)).toBe(110000);
  });

  it('is zero for a whole-order discount', () => {
    expect(orderTotalAfterDiscount(50000, 50000)).toBe(0);
  });

  it('never goes below zero', () => {
    expect(orderTotalAfterDiscount(8000, 10000)).toBe(0);
  });
});
