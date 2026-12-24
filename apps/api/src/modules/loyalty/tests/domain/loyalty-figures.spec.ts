import { computeLoyaltyFigures } from '../../domain/loyalty-figures';

const order = (laundryOrderId: string, retainedMinorUnits: number) => ({
  laundryOrderId,
  retainedMinorUnits,
});

// Spec §4.4 table, loyalty columns.
describe('computeLoyaltyFigures', () => {
  it.each([
    ['no payments at all', [], 0, 0],
    ['unpaid', [order('a', 0)], 0, 0],
    ['₱400 deposit', [order('a', 40_000)], 1, 40_000],
    ['fully paid', [order('a', 100_000)], 1, 100_000],
    ['paid, then ₱100 refunded', [order('a', 90_000)], 1, 90_000],
    ['fully refunded', [order('a', 0)], 0, 0],
    ['voided, unpaid replacement', [order('a', 0)], 0, 0],
    ['replacement fully paid', [order('a', 80_000)], 1, 80_000],
    ['₱1,200 paid on ₱1,000', [order('a', 120_000)], 1, 120_000],
    [
      'overpaid order A, unpaid order B',
      [order('a', 120_000), order('b', 0)],
      1,
      120_000,
    ],
    ['two paid orders', [order('a', 120_000), order('b', 50_000)], 2, 170_000],
  ])('%s', (_name, retained, paidTransactionCount, lifetimeSpend) => {
    expect(computeLoyaltyFigures(retained)).toEqual({
      paidTransactionCount,
      lifetimeSpendMinorUnits: lifetimeSpend,
    });
  });

  it('counts an order once when it has more than one retained amount', () => {
    expect(
      computeLoyaltyFigures([
        order('a', 30_000),
        order('b', 0),
        order('a', 20_000),
      ]),
    ).toEqual({ lifetimeSpendMinorUnits: 50_000, paidTransactionCount: 1 });
  });

  it('is exact above the 32-bit range and throws beyond MAX_SAFE_INTEGER', () => {
    expect(
      computeLoyaltyFigures([
        order('a', 2_147_483_647),
        order('b', 2_147_483_647),
        order('c', 2_147_483_647),
      ]).lifetimeSpendMinorUnits,
    ).toBe(6_442_450_941);
    expect(
      computeLoyaltyFigures([order('a', Number.MAX_SAFE_INTEGER)])
        .lifetimeSpendMinorUnits,
    ).toBe(Number.MAX_SAFE_INTEGER);
    expect(() =>
      computeLoyaltyFigures([
        order('a', Number.MAX_SAFE_INTEGER),
        order('b', 1),
      ]),
    ).toThrow(RangeError);
  });
});
