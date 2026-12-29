import {
  compareServiceUsage,
  type ServiceUsageRow,
} from '../domain/service-usage';

function row(
  itemId: string,
  kind: ServiceUsageRow['kind'],
  orderCount: number,
  lineAmountMinorUnits: number,
): ServiceUsageRow {
  return {
    itemId,
    itemCount: 0,
    kind,
    lineAmountMinorUnits,
    name: itemId,
    orderCount,
    weightGrams: 0,
  };
}

// L1 (Laundry reporting spec §4.6). Each row beats the next on one value
// while every later value says the opposite.
describe('compareServiceUsage', () => {
  it('puts most orders first, then line amount, service before add-on, id', () => {
    const ordered = [
      row('z', 'ADD_ON', 3, 1),
      row('y', 'ADD_ON', 2, 200),
      row('x', 'SERVICE', 2, 100),
      row('A', 'ADD_ON', 2, 100),
      // Plain string order: an upper-case letter precedes a lower-case one.
      row('B', 'ADD_ON', 2, 100),
      row('a', 'ADD_ON', 2, 100),
    ];
    for (const rows of [ordered.toReversed(), ordered]) {
      expect(rows.toSorted(compareServiceUsage)).toEqual(ordered);
    }
  });
});
