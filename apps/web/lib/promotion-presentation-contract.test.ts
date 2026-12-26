import type {
  PromotionDerivedState as ClientDerivedState,
  PromotionDiscountType as ClientDiscountType,
  PromotionStatus as ClientStatus,
} from '@clensy/client';
import {
  PROMOTION_DERIVED_STATES,
  PROMOTION_STATUSES,
  type PromotionDerivedState,
  type PromotionDiscountType,
  type PromotionStatus,
} from '@clensy/web';
import { describe, expect, expectTypeOf, it } from 'vitest';

// #40: @clensy/web declares the promotion enums locally (the
// `LaundryOrderStatus` precedent); they must equal the generated ones.
describe('promotion presentation contract with the generated client', () => {
  it('uses exactly the generated derived state, discount type and status unions', () => {
    expectTypeOf<PromotionDerivedState>().toEqualTypeOf<ClientDerivedState>();
    expectTypeOf<PromotionDiscountType>().toEqualTypeOf<ClientDiscountType>();
    expectTypeOf<PromotionStatus>().toEqualTypeOf<ClientStatus>();
  });

  it('lists every generated derived state and status once', () => {
    const everyState: Record<ClientDerivedState, true> = {
      ENDED: true,
      INACTIVE: true,
      RUNNING: true,
      SCHEDULED: true,
      USED_UP: true,
    };
    const everyStatus: Record<ClientStatus, true> = { ACTIVE: true, INACTIVE: true };
    expect([...PROMOTION_DERIVED_STATES].sort()).toEqual(Object.keys(everyState).sort());
    expect([...PROMOTION_STATUSES].sort()).toEqual(Object.keys(everyStatus).sort());
  });
});
