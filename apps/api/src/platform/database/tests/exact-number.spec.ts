import { addExact, toExactNumber } from '../exact-number';

// R4 (Laundry reporting spec §4.2 rule 4): sums are exact or they fail.
describe('toExactNumber', () => {
  it.each([
    ['0', 0],
    ['-20000', -20_000],
    ['9007199254740991', Number.MAX_SAFE_INTEGER],
    ['-9007199254740991', Number.MIN_SAFE_INTEGER],
  ])('reads %s exactly', (value, expected) => {
    expect(toExactNumber(value, 'gross')).toBe(expected);
  });

  it.each(['9007199254740992', '9007199254740993', '-9007199254740992'])(
    'refuses %s, beyond the safe integers, and names the figure',
    (value) => {
      expect(() => toExactNumber(value, 'gross')).toThrow(RangeError);
      expect(() => toExactNumber(value, 'gross')).toThrow('gross');
    },
  );

  it.each(['', ' ', '1.5', '10.0', '1e3', '0x10', ' 1', '1 ', 'NaN', 'abc'])(
    'refuses %j, which is not integer text, instead of rounding it',
    (value) => {
      expect(() => toExactNumber(value, 'gross')).toThrow(RangeError);
    },
  );
});

describe('addExact', () => {
  it('adds up to the largest safe integer', () => {
    expect(addExact(Number.MAX_SAFE_INTEGER - 1, 1, 'net')).toBe(
      Number.MAX_SAFE_INTEGER,
    );
  });

  it.each([
    [Number.MAX_SAFE_INTEGER, 1],
    [Number.MIN_SAFE_INTEGER, -1],
    [1, 0.5],
  ])('refuses %d + %d and names the figure', (a, b) => {
    expect(() => addExact(a, b, 'net')).toThrow(RangeError);
    expect(() => addExact(a, b, 'net')).toThrow('net');
  });
});
