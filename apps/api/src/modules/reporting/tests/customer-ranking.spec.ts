import {
  buildCustomerRanking,
  compareCustomerRanking,
  type CustomerRankingFigures,
  LaundryCustomerRankingOrder,
} from '../domain/customer-ranking';

const { MONEY_KEPT, ORDERS } = LaundryCustomerRankingOrder;

function row(
  customerId: string,
  keptMinorUnits: number,
  orderCount: number,
): CustomerRankingFigures {
  return {
    customerId,
    keptMinorUnits,
    orderCount,
    receivedMinorUnits: Math.max(keptMinorUnits, 0),
    refundedMinorUnits: Math.max(-keptMinorUnits, 0),
  };
}

// L1 (Laundry reporting spec §4.8). Each row beats the next on one value
// while every later value says the opposite.
describe('compareCustomerRanking', () => {
  it.each([
    [
      MONEY_KEPT,
      [
        row('z', 200, 0),
        row('y', 100, 5),
        row('A', 100, 1),
        // Plain string order: an upper-case letter precedes a lower-case one.
        row('B', 100, 1),
        row('a', 100, 1),
        row('x', 0, 0),
        row('b', -1, 9),
      ],
    ],
    [
      ORDERS,
      [
        row('z', -100, 5),
        row('y', 200, 1),
        row('A', 100, 1),
        row('B', 100, 1),
        row('a', 100, 1),
        row('x', -100, 1),
        row('b', 900, 0),
      ],
    ],
  ])('%s: the chosen value, the other value, then id', (order, ordered) => {
    for (const rows of [ordered.toReversed(), ordered]) {
      expect(rows.toSorted(compareCustomerRanking(order))).toEqual(ordered);
    }
  });
});

// The database suite (L4) checks the figures; these are the cases it cannot
// produce.
describe('buildCustomerRanking', () => {
  const moved = (invoiceId: string, receivedMinorUnits: number) => ({
    invoiceId,
    receivedMinorUnits,
    refundedMinorUnits: 0,
  });

  it('refuses money on an invoice with no known customer rather than drop it', () => {
    expect(() =>
      buildCustomerRanking({
        customerIdsByInvoice: new Map([['known', 'ana']]),
        moved: [moved('known', 1), moved('unknown', 1)],
        orders: [],
      }),
    ).toThrow('Invoice unknown');
  });

  it('fails rather than round a customer’s money beyond the safe integers', () => {
    expect(() =>
      buildCustomerRanking({
        customerIdsByInvoice: new Map([
          ['first', 'ana'],
          ['second', 'ana'],
        ]),
        moved: [moved('first', Number.MAX_SAFE_INTEGER), moved('second', 1)],
        orders: [],
      }),
    ).toThrow(RangeError);
  });
});
