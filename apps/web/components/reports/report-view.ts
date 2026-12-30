import { useState } from 'react';
import type { ReportDateRange } from '@clensy/web';

// What one section shows. `report` exists only for an answer to the request
// on screen: Apollo may keep earlier data while it loads or after it fails,
// and an old range's figures must never stand under a new one (#43 spec
// §4.11).
export type ReportView<R> =
  | { report: R; status: 'empty' | 'ready' }
  | { status: 'error' }
  | { status: 'loading' };

export interface ReportQuery<D> {
  data?: D;
  error?: unknown;
  loading: boolean;
}

// Every report field is nullable in the schema, so one can fail inside a
// response; a null report is a failure, never "nothing recorded".
export function reportView<D, R>(
  query: ReportQuery<D>,
  select: (data: D) => R | null | undefined,
  isEmpty: (report: R) => boolean,
): ReportView<R> {
  if (query.loading) return { status: 'loading' };
  const report = query.error || !query.data ? undefined : select(query.data);
  if (report === null || report === undefined) return { status: 'error' };
  return { report, status: isEmpty(report) ? 'empty' : 'ready' };
}

// A list's length for `range`, kept while another of its pages loads or
// fails, so the pager stays. A new range has none until it answers.
export function useKnownTotalCount(range: ReportDateRange, answered: number | undefined): number | undefined {
  const key = `${range.startDate}/${range.endDate}`;
  const [known, setKnown] = useState<{ key: string; totalCount: number }>();
  if (answered !== undefined && (known?.key !== key || known.totalCount !== answered)) {
    setKnown({ key, totalCount: answered });
  }
  return answered ?? (known?.key === key ? known.totalCount : undefined);
}
