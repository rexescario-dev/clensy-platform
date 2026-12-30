'use client';
import {
  REPORT_GRANULARITIES,
  REPORT_RANKING_ORDERS,
  reportPresetRange,
  reportRangeError,
  type ReportDateRange,
  type ReportGranularity,
  type ReportPreset,
  type ReportRankingOrder,
} from '@clensy/web';
import { useSearchParams } from 'next/navigation';
import { useCallback, useState } from 'react';

// `/app/reports` state, kept in the URL so a refresh or a shared link
// restores it (#43 spec §4.11). Params the page does not own, and the hash,
// are carried through untouched.
//
// Dates (owner decision, 2026-12-30). A URL without them shows "this month to
// date" as of when the page was mounted, and keeps showing it: midnight in
// Manila moves nothing. Loading writes nothing. The first update writes `from`
// and `to`, even when they equal that default, and dates in the URL win from
// then on. Every other default is left out of the URL. The laundry list is not
// a precedent for this: it always writes its sort and offset, and none of its
// defaults depends on the clock.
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

// Sent as `paging.limit` with every list request, so it need not match the
// API's default page size.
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

// Pure. A range the API would refuse, or half of one, falls back as a pair to
// `defaultRange`. Every other invalid value falls back alone, so nothing
// unvalidated reaches a GraphQL variable.
export function parseReportsUrlState(params: URLSearchParams, defaultRange: ReportDateRange): ReportsUrlState {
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
    range: reportRangeError(startDate, endDate) === null ? { endDate, startDate } : defaultRange,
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
// survive. The dates are always written; other values only when they are not
// the default. `state` must hold valid values, as the parser and the `with…`
// functions return.
export function serializeReportsUrlState(
  state: ReportsUrlState,
  base: URLSearchParams = new URLSearchParams(),
): URLSearchParams {
  const params = new URLSearchParams(base);
  for (const key of Object.values(PARAM)) params.delete(key);
  params.set(PARAM.startDate, state.range.startDate);
  params.set(PARAM.endDate, state.range.endDate);
  if (state.granularity !== DEFAULT_GRANULARITY) params.set(PARAM.granularity, state.granularity);
  if (state.rankingOrder !== DEFAULT_RANKING_ORDER) params.set(PARAM.rankingOrder, state.rankingOrder);
  if (state.usagePage !== 1) params.set(PARAM.usagePage, String(state.usagePage));
  if (state.promotionPage !== 1) params.set(PARAM.promotionPage, String(state.promotionPage));
  if (state.customerPage !== 1) params.set(PARAM.customerPage, String(state.customerPage));
  return params;
}

// Written with the native History API, as the laundry list is
// (`use-laundry-order-list-url-state.ts` says why): each update builds on the
// live URL, and adds no history entry. Call this once, at the top of the page:
// the default range is pinned for the life of the caller. `clock` must be a
// stable function.
//
// Presets go through `selectPreset`, which reads the clock at the click, so the
// page needs no date of its own.
export function useReportsUrlState(clock: () => Date = systemClock) {
  // Read before the clock, so a static prerender stops here and never pins the
  // date of the build.
  const searchParams = useSearchParams();
  const [defaultRange] = useState(() => reportPresetRange('THIS_MONTH', clock()));
  const state = parseReportsUrlState(searchParams, defaultRange);

  // Every call is an interaction, so it writes the dates even when `update`
  // changes nothing. A URL that already says so is left alone.
  const setState = useCallback(
    (update: ReportsUrlUpdate) => {
      const base = new URLSearchParams(window.location.search);
      const next = update(parseReportsUrlState(base, defaultRange));
      const query = serializeReportsUrlState(next, base).toString();
      const href = `${window.location.pathname}?${query}${window.location.hash}`;
      const live = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (href !== live) window.history.replaceState(null, '', href);
    },
    [defaultRange],
  );

  const selectPreset = useCallback(
    (preset: ReportPreset) => {
      const range = reportPresetRange(preset, clock());
      setState((current) => withReportRange(current, range));
    },
    [clock, setState],
  );

  return { selectPreset, setState, state };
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
