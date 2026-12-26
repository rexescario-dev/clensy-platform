import { Promotion } from './promotion';
import { PromotionDiscountType } from './promotion-discount-type';

export const BASIS_POINTS = 10_000;

// Spec §4.4. Pure integer arithmetic over the discount base (minor units).
// B <= 2,147,483,647 and P <= 10,000, so B x P stays below MAX_SAFE_INTEGER.
export function calculatePromotionDiscount(
  promotion: Pick<Promotion, 'discountType' | 'discountValue'>,
  baseMinorUnits: number,
): number {
  if (!Number.isInteger(baseMinorUnits) || baseMinorUnits < 0) {
    throw new RangeError('The discount base must be a non-negative integer');
  }
  if (promotion.discountType === PromotionDiscountType.FIXED_AMOUNT) {
    return Math.min(promotion.discountValue, baseMinorUnits);
  }
  // Half up (D4).
  return Math.floor(
    (baseMinorUnits * promotion.discountValue + BASIS_POINTS / 2) /
      BASIS_POINTS,
  );
}
