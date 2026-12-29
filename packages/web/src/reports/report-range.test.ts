import { describe, expect, it } from 'vitest';
import { reportRangeError } from '../index';

// Spec §4.1 rules 1 to 3 (#43 plan W2): the refusals of the API's R2.
describe('reportRangeError', () => {
  it.each([
    ['2026-1-01', '2026-12-01', 'rangeError.invalidDate'],
    ['2026-13-01', '2026-13-01', 'rangeError.invalidDate'],
    ['2026-02-30', '2026-03-01', 'rangeError.invalidDate'],
    ['2023-02-29', '2023-03-01', 'rangeError.invalidDate'],
    ['', '2026-12-01', 'rangeError.invalidDate'],
    ['2026-12-01', '', 'rangeError.invalidDate'],
    ['2026-12-01', '2026-02-30', 'rangeError.invalidDate'],
    ['2026-12-01T00:00', '2026-12-01', 'rangeError.invalidDate'],
    ['2026-12-02', '2026-12-01', 'rangeError.startAfterEnd'],
    // 367 days.
    ['2023-12-31', '2024-12-31', 'rangeError.tooLong'],
    ['2026-01-01', '2027-01-02', 'rangeError.tooLong'],
    ['1999-12-31', '2000-01-01', 'rangeError.outOfBounds'],
    ['2099-12-31', '2100-01-01', 'rangeError.outOfBounds'],
  ])('refuses %j to %j with %s', (startDate, endDate, key) => {
    expect(reportRangeError(startDate, endDate)).toBe(key);
  });

  it.each([
    // One day.
    ['2026-12-01', '2026-12-01'],
    // 366 days, all of 2024.
    ['2024-01-01', '2024-12-31'],
    ['2000-01-01', '2000-01-01'],
    ['2099-12-31', '2099-12-31'],
    ['2050-06-01', '2050-06-30'],
  ])('accepts %j to %j', (startDate, endDate) => {
    expect(reportRangeError(startDate, endDate)).toBeNull();
  });
});
