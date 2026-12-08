import { describe, expect, it } from 'vitest';
import { BOOKING_STATUS_LABEL_KEYS } from '../index';
import { getDefaultMessages } from '../i18n/messages';
import type { BookingStatus } from './booking-data-table';

const STATUSES: BookingStatus[] = ['CANCELLED', 'COMPLETED', 'CONFIRMED', 'PENDING'];

// Spec §4.1 (M3 R1-1): each entry must name its own status's key. With a
// Record type this line would compile, and tsc would report this directive
// as unused. Keep it on one line: tsc reports the error on the property.
// @ts-expect-error -- 'status.pending' is not assignable to 'status.cancelled'.
const swapped: typeof BOOKING_STATUS_LABEL_KEYS = { CANCELLED: 'status.pending', COMPLETED: 'status.completed', CONFIRMED: 'status.confirmed', PENDING: 'status.pending' };
void swapped;

describe('BOOKING_STATUS_LABEL_KEYS (#248)', () => {
  it('maps each status to its own bookings message key, from the package entry', () => {
    expect(BOOKING_STATUS_LABEL_KEYS).toEqual({
      CANCELLED: 'status.cancelled',
      COMPLETED: 'status.completed',
      CONFIRMED: 'status.confirmed',
      PENDING: 'status.pending',
    });
  });

  it('resolves every key to a string in the default English bookings catalog', () => {
    const { bookings } = getDefaultMessages();
    for (const status of STATUSES) {
      const key = BOOKING_STATUS_LABEL_KEYS[status];
      const value = key
        .split('.')
        .reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], bookings);
      expect(typeof value, key).toBe('string');
    }
  });
});
