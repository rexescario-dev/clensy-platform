import { describe, expect, it } from 'vitest';
import { promotions } from '../i18n/messages/en/promotions';
import {
  PROMOTION_REFUSAL_MESSAGE_KEYS,
  PROMOTION_REFUSAL_REASONS,
  promotionRefusalMessageKey,
} from './promotion-refusal-reasons';

function message(key: string): unknown {
  return key.split('.').reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], promotions);
}

// W5 (#40 spec §4.6, §4.7, §4.10; plan P11): a message per reason, and a
// generic one for anything else. The copy of the server's strings is
// checked by hand against apps/api/.../promotion-refusal-reasons.ts.
describe('promotion refusal reasons', () => {
  it('copies all seventeen server reasons', () => {
    expect([...PROMOTION_REFUSAL_REASONS].sort()).toEqual([
      'ORDER_HAS_ACTIVE_INVOICE',
      'ORDER_HAS_NO_PROMOTION',
      'ORDER_HAS_PROMOTION',
      'ORDER_NOT_BILLABLE',
      'PROMOTION_CODE_REQUIRED',
      'PROMOTION_CODE_TAKEN',
      'PROMOTION_CODE_UNKNOWN',
      'PROMOTION_CUSTOMER_LIMIT_REACHED',
      'PROMOTION_ENDED',
      'PROMOTION_INACTIVE',
      'PROMOTION_MINIMUM_NOT_MET',
      'PROMOTION_MINIMUM_WEIGHT_NOT_MET',
      'PROMOTION_NOT_STARTED',
      'PROMOTION_NO_DISCOUNT',
      'PROMOTION_SERVICE_MISMATCH',
      'PROMOTION_SERVICE_UNKNOWN',
      'PROMOTION_USAGE_LIMIT_REACHED',
    ]);
  });

  it('maps every reason to its own existing message', () => {
    const keys = PROMOTION_REFUSAL_REASONS.map((reason) => PROMOTION_REFUSAL_MESSAGE_KEYS[reason]);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) {
      expect(typeof message(key)).toBe('string');
      expect(key).not.toBe('refusal.generic');
    }
  });

  it('reads a known reason', () => {
    expect(promotionRefusalMessageKey('PROMOTION_ENDED')).toBe('refusal.promotionEnded');
    expect(message(promotionRefusalMessageKey('PROMOTION_ENDED'))).toBe('This promotion has ended.');
  });

  it.each([undefined, null, '', 'SOMETHING_NEW', 42, 'toString', 'constructor'])('falls back to the generic message for %j', (reason) => {
    expect(promotionRefusalMessageKey(reason)).toBe('refusal.generic');
    expect(typeof message('refusal.generic')).toBe('string');
  });
});
