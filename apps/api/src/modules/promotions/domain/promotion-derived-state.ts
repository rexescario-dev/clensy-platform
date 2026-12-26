import { Promotion } from './promotion';
import { PromotionStatus } from './promotion-status';

// Derived for display and the selection list; never stored (spec §4.1).
export enum PromotionDerivedState {
  INACTIVE = 'INACTIVE',
  SCHEDULED = 'SCHEDULED',
  ENDED = 'ENDED',
  USED_UP = 'USED_UP',
  RUNNING = 'RUNNING',
}

export type PromotionStateInput = Pick<
  Promotion,
  'endsAt' | 'redemptionCount' | 'startsAt' | 'status' | 'usageLimit'
>;

// First match wins. `now` is always supplied by the caller.
export function derivePromotionState(
  promotion: PromotionStateInput,
  now: Date,
): PromotionDerivedState {
  const at = now.getTime();
  if (promotion.status === PromotionStatus.INACTIVE) {
    return PromotionDerivedState.INACTIVE;
  }
  if (at < promotion.startsAt.getTime()) {
    return PromotionDerivedState.SCHEDULED;
  }
  if (promotion.endsAt !== null && at >= promotion.endsAt.getTime()) {
    return PromotionDerivedState.ENDED;
  }
  if (
    promotion.usageLimit !== null &&
    promotion.redemptionCount >= promotion.usageLimit
  ) {
    return PromotionDerivedState.USED_UP;
  }
  return PromotionDerivedState.RUNNING;
}
