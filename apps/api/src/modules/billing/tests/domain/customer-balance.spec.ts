import { computeCustomerBalance } from '../../domain/customer-balance';

const invoice = (totalMinorUnits: number, amountPaidMinorUnits: number) => ({
  amountPaidMinorUnits,
  totalMinorUnits,
});

// Customer History & Loyalty spec §4.4 table, balance columns. A refund is
// already inside net paid, and a REFUNDED or VOID invoice never reaches
// this function, so those rows pass an empty list.
describe('computeCustomerBalance', () => {
  it.each([
    ['unpaid', [invoice(100_000, 0)], 100_000, 0],
    ['₱400 paid', [invoice(100_000, 40_000)], 60_000, 0],
    ['fully paid', [invoice(100_000, 100_000)], 0, 0],
    ['paid, then ₱100 refunded', [invoice(100_000, 90_000)], 10_000, 0],
    ['fully refunded', [], 0, 0],
    ['voided, unpaid ₱800 replacement', [invoice(80_000, 0)], 80_000, 0],
    ['replacement fully paid', [invoice(80_000, 80_000)], 0, 0],
    ['₱1,200 paid on ₱1,000', [invoice(100_000, 120_000)], 0, 20_000],
    [
      'overpaid order A, unpaid order B',
      [invoice(100_000, 120_000), invoice(50_000, 0)],
      50_000,
      20_000,
    ],
  ])('%s', (_name, invoices, outstandingMinorUnits, creditMinorUnits) => {
    expect(computeCustomerBalance(invoices)).toEqual({
      creditMinorUnits,
      outstandingMinorUnits,
    });
  });

  it('is exact above the 32-bit range', () => {
    const invoices = [1, 2, 3].map(() => invoice(2_147_483_647, 0));
    expect(computeCustomerBalance(invoices).outstandingMinorUnits).toBe(
      6_442_450_941,
    );
  });

  it('accepts exactly MAX_SAFE_INTEGER and throws beyond it, on either side', () => {
    const max = Number.MAX_SAFE_INTEGER;
    expect(computeCustomerBalance([invoice(max, 0)])).toEqual({
      creditMinorUnits: 0,
      outstandingMinorUnits: max,
    });
    expect(() =>
      computeCustomerBalance([invoice(max, 0), invoice(1, 0)]),
    ).toThrow(RangeError);
    expect(() =>
      computeCustomerBalance([invoice(0, max), invoice(0, 1)]),
    ).toThrow(RangeError);
  });
});
