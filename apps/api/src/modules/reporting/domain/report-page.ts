// The rows of a list report to return: up to `limit`, after `offset`. The
// caller has already applied the platform's paging policy.
export interface ReportPage {
  limit: number;
  offset: number;
}

export interface ReportList<Row> {
  rows: Row[];
  // Every row of the report, not only this page's.
  totalCount: number;
}

// Ids compare as plain strings, which is PostgreSQL's `uuid` order.
// `localeCompare` would depend on the server's locale.
export function compareIds(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

// Orders the whole set, then cuts it to the page.
export function orderedPage<Row>(
  rows: readonly Row[],
  compare: (a: Row, b: Row) => number,
  { limit, offset }: ReportPage,
): ReportList<Row> {
  return {
    rows: rows.toSorted(compare).slice(offset, offset + limit),
    totalCount: rows.length,
  };
}
