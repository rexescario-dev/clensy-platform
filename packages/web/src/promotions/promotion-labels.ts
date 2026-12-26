import type { StatusTone } from '@clensy/ui';
import { basisPointsToPercentText } from './promotion-percent';

// Stable promotion identifiers, declared locally (not imported from
// @clensy/client) to keep @clensy/web free of the GraphQL client, the
// `LaundryOrderStatus` precedent. apps/web pins them to the generated types.
export type PromotionDiscountType = 'FIXED_AMOUNT' | 'PERCENTAGE';
export type PromotionStatus = 'ACTIVE' | 'INACTIVE';
export type PromotionDerivedState = 'ENDED' | 'INACTIVE' | 'RUNNING' | 'SCHEDULED' | 'USED_UP';

export const PROMOTION_STATUSES: readonly PromotionStatus[] = ['ACTIVE', 'INACTIVE'];

// In the order of spec §4.1's lifecycle, for display.
export const PROMOTION_DERIVED_STATES: readonly PromotionDerivedState[] = [
  'RUNNING',
  'SCHEDULED',
  'ENDED',
  'USED_UP',
  'INACTIVE',
];

// Keys in the `promotions` namespace, never built from the enum value.
export const PROMOTION_DERIVED_STATE_LABEL_KEYS: Readonly<Record<PromotionDerivedState, string>> = {
  ENDED: 'state.ended',
  INACTIVE: 'state.inactive',
  RUNNING: 'state.running',
  SCHEDULED: 'state.scheduled',
  USED_UP: 'state.usedUp',
};

// Only a running promotion can be applied now; the others say why not.
export const PROMOTION_DERIVED_STATE_TONE: Readonly<Record<PromotionDerivedState, StatusTone>> = {
  ENDED: 'neutral',
  INACTIVE: 'neutral',
  RUNNING: 'success',
  SCHEDULED: 'warning',
  USED_UP: 'warning',
};

export interface PromotionDiscountLike {
  discountType: PromotionDiscountType;
  discountValue: number;
}

// "3 / 50", or "3" when unlimited (spec §4.12).
export function formatPromotionUses(redemptionCount: number, usageLimit: number | null | undefined): string {
  return usageLimit === null || usageLimit === undefined ? String(redemptionCount) : `${redemptionCount} / ${usageLimit}`;
}

// "10%" or "₱100.00 off" (spec §4.12). The caller supplies the namespace's
// translate function and the app's money format.
export function promotionDiscountLabel(
  discount: PromotionDiscountLike,
  t: (key: string) => string,
  formatMinorUnits: (minorUnits: number) => string,
): string {
  return discount.discountType === 'PERCENTAGE'
    ? t('discount.percent').replace('{percent}', basisPointsToPercentText(discount.discountValue))
    : t('discount.fixedAmount').replace('{amount}', formatMinorUnits(discount.discountValue));
}
