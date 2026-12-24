import { amountDueMinorUnits } from '../../domain/invoice-amount-due';

describe('amountDueMinorUnits', () => {
  it.each([
    ['unpaid', 100_000, 0, 100_000],
    ['part-paid', 100_000, 40_000, 60_000],
    ['fully paid', 100_000, 100_000, 0],
    ['overpaid', 100_000, 120_000, -20_000],
  ])(
    '%s: total %i, net paid %i -> %i',
    (_name, totalMinorUnits, amountPaidMinorUnits, expected) => {
      expect(
        amountDueMinorUnits({ amountPaidMinorUnits, totalMinorUnits }),
      ).toBe(expected);
    },
  );
});
