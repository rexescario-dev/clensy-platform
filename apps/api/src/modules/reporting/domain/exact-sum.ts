import { addExact } from '../../../platform/database/exact-number';

// The sum of one figure over the rows, exact or a `RangeError` (Laundry
// reporting spec §4.2 rule 4).
export function sumExact<K extends string>(
  rows: readonly Record<K, number>[],
  figure: K,
): number {
  return rows.reduce((sum, row) => addExact(sum, row[figure], figure), 0);
}
