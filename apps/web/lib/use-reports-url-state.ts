'use client';
import {
  REPORT_GRANULARITIES,
  REPORT_RANKING_ORDERS,
  reportPresetRange,
  reportRangeError,
  type ReportDateRange,
  type ReportGranularity,
  type ReportRankingOrder,
} from '@clensy/web';
import { useSearchParams } from 'next/navigation';
import { useCallback } from 'react';

// `/app/reports` state, kept in the URL so a refresh or a shared link
// restores it (#43 spec §4.11). Params the page does not own, and the hash,
// are carried through untouched.
//
// Every default is left out of the URL, and the default range is "this month
// to date" on the day the URL is read. So a URL without dates follows the
// calendar: after midnight in Manila it shows the new day. That is also so
// for a range the user picked that equalled the default when written.
export interface ReportsUrlState {
  customerPage: number;
  granularity: ReportGranularity;
  promotionPage: number;
  range: ReportDateRange;
  rankingOrder: ReportRankingOrder;
  usagePage: number;
}

export type ReportPageKey = 'customerPage' | 'promotionPage' | 'usagePage';

export type ReportsUrlUpdate = (current: ReportsUrlState) => ReportsUrlState;

export const REPORT_PAGE_SIZE = 20;
// The last page whose offset fits `OffsetPaging.offset`, a GraphQL `Int`.
export const REPORT_PAGE_MAX = Math.floor(2_147_483_647 / REPORT_PAGE_SIZE) + 1;

const DEFAULT_GRANULARITY: ReportGranularity = 'WEEK';
const DEFAULT_RANKING_ORDER: ReportRankingOrder = 'MONEY_KEPT';

const PARAM = {
  customerPage: 'customerPage',
  endDate: 'to',
  granularity: 'by',
  promotionPage: 'promotionPage',
  rankingOrder: 'rank',
  startDate: 'from',
  usagePage: 'usagePage',
} as const;

// Pure. A range the API would refuse, or half of one, falls back as a pair.
// Every other invalid value falls back alone, so nothing unvalidated reaches
// a GraphQL variable.
export function parseReportsUrlState(params: URLSearchParams, now: Date = new Date()): ReportsUrlState {
  const startDate = params.get(PARAM.startDate) ?? '';
  const endDate = params.get(PARAM.endDate) ?? '';
  const granularityRaw = params.get(PARAM.granularity);
  const rankingOrderRaw = params.get(PARAM.rankingOrder);

  return {
    customerPage: parsePage(params.get(PARAM.customerPage)),
    granularity: REPORT_GRANULARITIES.includes(granularityRaw as ReportGranularity)
      ? (granularityRaw as ReportGranularity)
      : DEFAULT_GRANULARITY,
    promotionPage: parsePage(params.get(PARAM.promotionPage)),
    range: reportRangeError(startDate, endDate) === null ? { endDate, startDate } : defaultRange(now),
    rankingOrder: REPORT_RANKING_ORDERS.includes(rankingOrderRaw as ReportRankingOrder)
      ? (rankingOrderRaw as ReportRankingOrder)
      : DEFAULT_RANKING_ORDER,
    usagePage: parsePage(params.get(PARAM.usagePage)),
  };
}

// The `paging.offset` of a 1-based page.
export function reportPageOffset(page: number): number {
  return (page - 1) * REPORT_PAGE_SIZE;
}

// Writes the page's keys onto a copy of `base`, so params it does not own
// survive. `state` must hold valid values, as the parser and the `with…`
// functions return.
export function serializeReportsUrlState(
  state: ReportsUrlState,
  base: URLSearchParams = new URLSearchParams(),
  now: Date = new Date(),
): URLSearchParams {
  const params = new URLSearchParams(base);
  for (const key of Object.values(PARAM)) params.delete(key);
  // The dates are written or left out together.
  if (!isSameRange(state.range, defaultRange(now))) {
    params.set(PARAM.startDate, state.range.startDate);
    params.set(PARAM.endDate, state.range.endDate);
  }
  if (state.granularity !== DEFAULT_GRANULARITY) params.set(PARAM.granularity, state.granularity);
  if (state.rankingOrder !== DEFAULT_RANKING_ORDER) params.set(PARAM.rankingOrder, state.rankingOrder);
  if (state.usagePage !== 1) params.set(PARAM.usagePage, String(state.usagePage));
  if (state.promotionPage !== 1) params.set(PARAM.promotionPage, String(state.promotionPage));
  if (state.customerPage !== 1) params.set(PARAM.customerPage, String(state.customerPage));
  return params;
}

// Written with the native History API, as the laundry list is
// (`use-laundry-order-list-url-state.ts` says why): each update builds on the
// live URL, and adds no history entry. `clock` must be a stable function.
export function useReportsUrlState(clock: () => Date = systemClock) {
  const searchParams = useSearchParams();
  const state = parseReportsUrlState(searchParams, clock());

  const setState = useCallback(
    (update: ReportsUrlUpdate) => {
      // One instant, so the parse and the serialize agree on "today".
      const now = clock();
      const base = new URLSearchParams(window.location.search);
      const current = parseReportsUrlState(base, now);
      const next = update(current);
      if (next === current) return;
      const query = serializeReportsUrlState(next, base, now).toString();
      const href = `${window.location.pathname}${query === '' ? '' : `?${query}`}${window.location.hash}`;
      window.history.replaceState(null, '', href);
    },
    [clock],
  );

  return { setState, state };
}

// The granularity changes only the period table, so no list moves.
export function withReportGranularity(state: ReportsUrlState, granularity: ReportGranularity): ReportsUrlState {
  return granularity === state.granularity ? state : { ...state, granularity };
}

// One list's page. Anything but a whole page from 1 to `REPORT_PAGE_MAX`
// means page 1.
export function withReportPage(state: ReportsUrlState, key: ReportPageKey, page: number): ReportsUrlState {
  const next = isReportPage(page) ? page : 1;
  return next === state[key] ? state : { ...state, [key]: next };
}

// A new range returns every list to page 1. A range the API would refuse
// changes nothing: the page shows why, from `reportRangeError`.
export function withReportRange(state: ReportsUrlState, range: ReportDateRange): ReportsUrlState {
  if (isSameRange(range, state.range) || reportRangeError(range.startDate, range.endDate) !== null) return state;
  return { ...state, customerPage: 1, promotionPage: 1, range, usagePage: 1 };
}

export function withReportRankingOrder(state: ReportsUrlState, rankingOrder: ReportRankingOrder): ReportsUrlState {
  return rankingOrder === state.rankingOrder ? state : { ...state, customerPage: 1, rankingOrder };
}

function defaultRange(now: Date): ReportDateRange {
  return reportPresetRange('THIS_MONTH', now);
}

function isReportPage(page: number): boolean {
  return Number.isSafeInteger(page) && page >= 1 && page <= REPORT_PAGE_MAX;
}

function isSameRange(left: ReportDateRange, right: ReportDateRange): boolean {
  return left.startDate === right.startDate && left.endDate === right.endDate;
}

// Plain decimal digits only, as the laundry list reads its offset (#171).
function parsePage(text: string | null): number {
  const page = /^\d+$/.test(text ?? '') ? Number(text) : 1;
  return isReportPage(page) ? page : 1;
}

function systemClock(): Date {
  return new Date();
}
