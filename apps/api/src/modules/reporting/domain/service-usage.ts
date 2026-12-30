import { compareIds } from './report-page';

// What was priced for one service or add-on over the range (Laundry
// reporting spec §4.6).
export interface ServiceUsageRow {
  itemId: string;
  // The quantity of its PER_ITEM lines.
  itemCount: number;
  kind: 'ADD_ON' | 'SERVICE';
  // Before fees and discount.
  lineAmountMinorUnits: number;
  // The frozen name on its most recent line in the range.
  name: string;
  orderCount: number;
  // The grams of its PER_KG lines.
  weightGrams: number;
}

// Most orders first, then highest line amount, service before add-on, id.
export function compareServiceUsage(
  a: ServiceUsageRow,
  b: ServiceUsageRow,
): number {
  return (
    b.orderCount - a.orderCount ||
    b.lineAmountMinorUnits - a.lineAmountMinorUnits ||
    kindRank(a) - kindRank(b) ||
    compareIds(a.itemId, b.itemId)
  );
}

function kindRank({ kind }: ServiceUsageRow): number {
  return kind === 'SERVICE' ? 0 : 1;
}
