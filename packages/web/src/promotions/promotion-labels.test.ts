import { describe, expect, it } from 'vitest';
import { promotions } from '../i18n/messages/en/promotions';
import {
  PROMOTION_DERIVED_STATES,
  PROMOTION_DERIVED_STATE_LABEL_KEYS,
  PROMOTION_DERIVED_STATE_TONE,
  formatPromotionUses,
  promotionDiscountLabel,
} from './promotion-labels';

// The apps/web money format, restated for the test.
function peso(minorUnits: number): string {
  return `₱${Math.trunc(minorUnits / 100)}.${String(minorUnits % 100).padStart(2, '0')}`;
}

function t(key: string): string {
  const value = key.split('.').reduce<unknown>((node, segment) => (node as Record<string, unknown>)[segment], promotions);
  return typeof value === 'string' ? value : key;
}

// W2 (#40 spec §4.12): "10%", "₱100.00 off".
describe('promotionDiscountLabel', () => {
  it('shows a percentage from basis points', () => {
    expect(promotionDiscountLabel({ discountType: 'PERCENTAGE', discountValue: 1000 }, t, peso)).toBe('10%');
    expect(promotionDiscountLabel({ discountType: 'PERCENTAGE', discountValue: 1250 }, t, peso)).toBe('12.5%');
  });

  it('shows a fixed amount from minor units', () => {
    expect(promotionDiscountLabel({ discountType: 'FIXED_AMOUNT', discountValue: 10000 }, t, peso)).toBe('₱100.00 off');
  });
});

// W2: one label and one tone per derived state (spec §4.1).
describe('derived state labels', () => {
  it('names every derived state', () => {
    expect([...PROMOTION_DERIVED_STATES].sort()).toEqual(['ENDED', 'INACTIVE', 'RUNNING', 'SCHEDULED', 'USED_UP']);
    expect(PROMOTION_DERIVED_STATES.map((state) => t(PROMOTION_DERIVED_STATE_LABEL_KEYS[state]))).toEqual([
      'Running',
      'Scheduled',
      'Ended',
      'Used up',
      'Inactive',
    ]);
  });

  it('gives running the success tone and every other state a muted one', () => {
    expect(PROMOTION_DERIVED_STATE_TONE).toEqual({
      ENDED: 'neutral',
      INACTIVE: 'neutral',
      RUNNING: 'success',
      SCHEDULED: 'warning',
      USED_UP: 'warning',
    });
  });
});

// W4 (spec §4.12): uses shown as "3 / 50", or "3" when unlimited.
describe('formatPromotionUses', () => {
  it('shows the count against a limit', () => {
    expect(formatPromotionUses(3, 50)).toBe('3 / 50');
  });

  it('shows the count alone when unlimited', () => {
    expect(formatPromotionUses(3, null)).toBe('3');
  });
});
