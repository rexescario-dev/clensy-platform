import {
  buildPromotionUsage,
  comparePromotionUsage,
  type DiscountedInvoice,
  type PromotionSnapshot,
  type PromotionUsageRow,
} from '../domain/promotion-usage';

function row(
  promotionId: string,
  discountMinorUnits: number,
  invoiceCount: number,
): PromotionUsageRow {
  return {
    promotionId,
    code: null,
    customerCount: 1,
    discountMinorUnits,
    invoiceCount,
    name: promotionId,
  };
}

// L1 (Laundry reporting spec §4.7). Each row beats the next on one value
// while every later value says the opposite.
describe('comparePromotionUsage', () => {
  it('puts the highest discount first, then most invoices, then id', () => {
    const ordered = [
      row('z', 300, 1),
      row('y', 200, 9),
      row('A', 200, 2),
      // Plain string order: an upper-case letter precedes a lower-case one.
      row('B', 200, 2),
      row('a', 200, 2),
    ];
    for (const rows of [ordered.toReversed(), ordered]) {
      expect(rows.toSorted(comparePromotionUsage)).toEqual(ordered);
    }
  });
});

// The database suite (L3) checks the figures and the refusals; these are the
// cases it cannot produce.
describe('buildPromotionUsage', () => {
  const invoice = (
    invoiceId: string,
    appliedPromotionId: string,
    discountMinorUnits = 1,
  ): DiscountedInvoice => ({
    appliedPromotionId,
    customerId: 'ana',
    invoiceId,
    discountMinorUnits,
  });
  const snapshot = (id: string, appliedAt: string): PromotionSnapshot => ({
    id,
    promotionId: 'rainy-day',
    appliedAt: new Date(appliedAt),
    code: `CODE-${id}`,
    name: `Name ${id}`,
  });

  it('names the row the same whatever order the invoices arrive in', () => {
    const snapshots = [
      snapshot('9', '2026-11-01'),
      snapshot('1', '2026-11-02'),
      snapshot('2', '2026-11-02'),
    ];
    const invoices = snapshots.map(({ id }) => invoice(`invoice-${id}`, id));
    for (const given of [invoices, invoices.toReversed()]) {
      expect(buildPromotionUsage(given, snapshots)).toEqual([
        {
          promotionId: 'rainy-day',
          code: 'CODE-2',
          customerCount: 1,
          discountMinorUnits: 3,
          invoiceCount: 3,
          name: 'Name 2',
        },
      ]);
    }
  });

  it('fails rather than round a discount beyond the safe integers', () => {
    expect(() =>
      buildPromotionUsage(
        [invoice('a', '1', Number.MAX_SAFE_INTEGER), invoice('b', '1')],
        [snapshot('1', '2026-11-01')],
      ),
    ).toThrow(RangeError);
  });
});
