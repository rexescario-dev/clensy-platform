import { describe, expect, it } from 'vitest';
import { fillBookingPlaceholders } from './booking-placeholders';

// Spec 2026-12-08-booking-drawer-dialog-labels §4.3: literal, single-pass,
// every-occurrence filling of {customer} and {service}.
describe('fillBookingPlaceholders (#252)', () => {
  it('fills both placeholders', () => {
    expect(fillBookingPlaceholders('{customer} — {service}', { customer: 'Ana Reyes', service: 'Deep clean' })).toBe(
      'Ana Reyes — Deep clean',
    );
  });

  it('inserts $-patterns literally', () => {
    expect(fillBookingPlaceholders('{customer} / {service}', { customer: 'A $& Co', service: "$' $$ $`" })).toBe(
      "A $& Co / $' $$ $`",
    );
  });

  it('does not substitute inside an inserted value', () => {
    expect(fillBookingPlaceholders('{customer} — {service}', { customer: 'X {service}', service: 'Y {customer}' })).toBe(
      'X {service} — Y {customer}',
    );
  });

  it('replaces every occurrence, in any order', () => {
    expect(
      fillBookingPlaceholders('{service} for {customer} ({service})', { customer: 'Ana', service: 'Deep clean' }),
    ).toBe('Deep clean for Ana (Deep clean)');
  });

  it('leaves other braces alone', () => {
    expect(fillBookingPlaceholders('{name} {customer}', { customer: 'Ana', service: 'Deep clean' })).toBe('{name} Ana');
  });
});
