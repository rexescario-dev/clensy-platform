import { describe, expect, it } from 'vitest';
import { basisPointsToPercentText, percentTextToBasisPoints } from './promotion-percent';

// W1 (#40 spec §4.1, §4.12; plan P13): a percent with up to two decimals,
// 0.01–100, converted by string arithmetic, never floats.
describe('percentTextToBasisPoints', () => {
  it.each([
    ['12.5', 1250],
    ['0.01', 1],
    ['100', 10000],
    ['10', 1000],
    ['33.33', 3333],
    [' 7.25 ', 725],
    ['100.00', 10000],
    ['0.10', 10],
  ])('reads %j as %i basis points', (text, basisPoints) => {
    expect(percentTextToBasisPoints(text)).toBe(basisPoints);
  });

  it.each(['100.01', '0', '0.00', '1.234', 'abc', '', '  ', '-5', '1e2', '12.', '.5', '12,5', '1000', '99999999999999999999'])(
    'refuses %j',
    (text) => {
      expect(percentTextToBasisPoints(text)).toBeNull();
    },
  );
});

describe('basisPointsToPercentText', () => {
  it.each([
    [1250, '12.5'],
    [1, '0.01'],
    [10000, '100'],
    [1000, '10'],
    [3333, '33.33'],
    [10, '0.1'],
  ])('shows %i basis points as %j', (basisPoints, text) => {
    expect(basisPointsToPercentText(basisPoints)).toBe(text);
  });

  it('round-trips every two-decimal percent it shows', () => {
    for (const basisPoints of [1, 9, 10, 99, 100, 101, 1250, 5005, 9999, 10000]) {
      expect(percentTextToBasisPoints(basisPointsToPercentText(basisPoints))).toBe(basisPoints);
    }
  });
});
