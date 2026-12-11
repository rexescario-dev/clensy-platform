import {
  MAX_FEE_MINOR_UNITS,
  formatPesos,
  isValidFee,
} from '../../domain/laundry-logistics-fee';

describe('laundry logistics fee', () => {
  it('max is the int4 maximum', () => {
    expect(MAX_FEE_MINOR_UNITS).toBe(2_147_483_647);
  });
  it.each([0, 150, 2_147_483_647])('%p is valid', (n) => {
    expect(isValidFee(n)).toBe(true);
  });
  it.each([-1, 1.5, 2_147_483_648, NaN, Infinity])('%p is invalid', (n) => {
    expect(isValidFee(n)).toBe(false);
  });
  it('formats pesos', () => {
    expect(formatPesos(15050)).toBe('₱150.50');
    expect(formatPesos(5)).toBe('₱0.05');
    expect(formatPesos(0)).toBe('₱0.00');
    expect(formatPesos(100000)).toBe('₱1000.00');
  });
});
