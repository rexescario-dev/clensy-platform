import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import { calculatePromotionDiscount } from '../../domain/promotion-discount';

const pct = (discountValue: number) => ({
  discountType: PromotionDiscountType.PERCENTAGE,
  discountValue,
});
const fixed = (discountValue: number) => ({
  discountType: PromotionDiscountType.FIXED_AMOUNT,
  discountValue,
});

describe('calculatePromotionDiscount (spec §4.4)', () => {
  it.each([
    [33333, pct(1000), 3333],
    [33333, pct(1500), 5000],
    [10004, pct(1250), 1251],
    [10003, pct(1250), 1250],
    [1, pct(4000), 0],
    [50000, pct(10000), 50000],
    [8000, fixed(10000), 8000],
    [120000, fixed(10000), 10000],
  ])('base %d with %j gives %d', (base, promotion, expected) => {
    expect(calculatePromotionDiscount(promotion, base)).toBe(expected);
  });

  it('fixed: below, equal to and above the base', () => {
    expect(calculatePromotionDiscount(fixed(99), 100)).toBe(99);
    expect(calculatePromotionDiscount(fixed(100), 100)).toBe(100);
    expect(calculatePromotionDiscount(fixed(101), 100)).toBe(100);
  });

  it('100% discounts the whole base', () => {
    expect(calculatePromotionDiscount(pct(10000), 12345)).toBe(12345);
  });

  it('a base of 0 gives 0 for both types', () => {
    expect(calculatePromotionDiscount(pct(5000), 0)).toBe(0);
    expect(calculatePromotionDiscount(fixed(500), 0)).toBe(0);
  });

  it('rounds half up: exactly .5 rounds up, just below rounds down', () => {
    // 1 x 5000 / 10000 = 0.5 -> 1
    expect(calculatePromotionDiscount(pct(5000), 1)).toBe(1);
    // 1 x 4999 / 10000 = 0.4999 -> 0
    expect(calculatePromotionDiscount(pct(4999), 1)).toBe(0);
    // 3 x 5000 / 10000 = 1.5 -> 2
    expect(calculatePromotionDiscount(pct(5000), 3)).toBe(2);
    // 3 x 4999 / 10000 = 1.4997 -> 1
    expect(calculatePromotionDiscount(pct(4999), 3)).toBe(1);
  });

  it('the largest base with 10,000 bp is exact', () => {
    expect(calculatePromotionDiscount(pct(10000), 2147483647)).toBe(2147483647);
  });

  it('never exceeds the base', () => {
    expect(
      calculatePromotionDiscount(pct(9999), 2147483647),
    ).toBeLessThanOrEqual(2147483647);
  });

  it('rejects a base that is negative or not an integer', () => {
    expect(() => calculatePromotionDiscount(pct(1000), -1)).toThrow(RangeError);
    expect(() => calculatePromotionDiscount(pct(1000), 1.5)).toThrow(
      RangeError,
    );
  });
});
