import type {
  InvoicePaymentStatus,
  LaundryCustomerRankingOrder,
  LaundryLogisticsDirection,
  LaundryReportGranularity,
  PaymentMethod,
} from '@clensy/client';
import {
  reportPresetRange,
  type ReportGranularity,
  type ReportInvoicePaymentStatus,
  type ReportLogisticsDirection,
  type ReportPaymentMethod,
  type ReportRankingOrder,
} from '@clensy/web';
import { describe, expect, it } from 'vitest';
import {
  REPORT_PAGE_MAX,
  REPORT_PAGE_SIZE,
  parseReportsUrlState,
  reportPageOffset,
  serializeReportsUrlState,
  withReportGranularity,
  withReportPage,
  withReportRange,
  withReportRankingOrder,
  type ReportsUrlState,
} from './use-reports-url-state';

// @clensy/web declares its own unions; these lines fail `tsc` if one drifts
// from the generated types.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const PINNED: [
  Same<ReportGranularity, LaundryReportGranularity>,
  Same<ReportRankingOrder, LaundryCustomerRankingOrder>,
  Same<ReportPaymentMethod, PaymentMethod>,
  Same<ReportInvoicePaymentStatus, Exclude<InvoicePaymentStatus, 'VOID'>>,
  Same<ReportLogisticsDirection, LaundryLogisticsDirection>,
] = [true, true, true, true, true];
void PINNED;

// Noon on 30 December 2026 in Manila.
const NOW = new Date('2026-12-30T04:00:00Z');

const DEFAULTS: ReportsUrlState = {
  customerPage: 1,
  granularity: 'WEEK',
  promotionPage: 1,
  range: { endDate: '2026-12-30', startDate: '2026-12-01' },
  rankingOrder: 'MONEY_KEPT',
  usagePage: 1,
};

const CHOSEN: ReportsUrlState = {
  customerPage: 4,
  granularity: 'DAY',
  promotionPage: 3,
  range: { endDate: '2026-11-30', startDate: '2026-11-01' },
  rankingOrder: 'ORDERS',
  usagePage: 2,
};

function parse(query: string, now: Date = NOW): ReportsUrlState {
  return parseReportsUrlState(new URLSearchParams(query), reportPresetRange('THIS_MONTH', now));
}

function serialize(state: ReportsUrlState, base = ''): string {
  return serializeReportsUrlState(state, new URLSearchParams(base)).toString();
}

// Spec §4.11 (#43 plan W3).
describe('parseReportsUrlState and serializeReportsUrlState', () => {
  it('defaults to this month to date, by week, money kept and page 1', () => {
    expect(parse('')).toEqual(DEFAULTS);
  });

  it('round-trips every key', () => {
    const query = serialize(CHOSEN);
    expect(query).toBe('from=2026-11-01&to=2026-11-30&by=DAY&rank=ORDERS&usagePage=2&promotionPage=3&customerPage=4');
    expect(parse(query)).toEqual(CHOSEN);
  });

  it('writes the dates even when they are the default, and omits every other default', () => {
    expect(serialize(DEFAULTS)).toBe('from=2026-12-01&to=2026-12-30');
  });

  it('writes both dates when only one differs from the default', () => {
    expect(serialize({ ...DEFAULTS, range: { endDate: '2026-12-30', startDate: '2026-12-15' } })).toBe(
      'from=2026-12-15&to=2026-12-30',
    );
  });

  it('reads an omitted range as this month to date on the day it is read, in Manila', () => {
    expect(parse('by=DAY', new Date('2026-12-31T16:30:00Z')).range).toEqual({
      endDate: '2027-01-01',
      startDate: '2027-01-01',
    });
  });

  it.each([
    ['by', 'by=YEAR', 'granularity'],
    ['by in lower case', 'by=day', 'granularity'],
    ['rank', 'rank=NAME', 'rankingOrder'],
    ['usagePage zero', 'usagePage=0', 'usagePage'],
    ['usagePage text', 'usagePage=two', 'usagePage'],
    ['promotionPage negative', 'promotionPage=-2', 'promotionPage'],
    ['promotionPage fraction', 'promotionPage=2.5', 'promotionPage'],
    ['customerPage exponent', 'customerPage=1e3', 'customerPage'],
    ['customerPage past the Int offset', `customerPage=${107374184}`, 'customerPage'],
  ] as const)('falls back alone for an invalid %s', (_label, invalid, key) => {
    const params = new URLSearchParams(serialize(CHOSEN));
    const [name, value] = invalid.split('=') as [string, string];
    params.set(name, value);
    expect(parseReportsUrlState(params, DEFAULTS.range)).toEqual({ ...CHOSEN, [key]: DEFAULTS[key] });
  });

  it.each([
    ['a date that is not real', 'from=2026-11-01&to=2026-11-31'],
    ['a malformed date', 'from=2026-11-1&to=2026-11-30'],
    ['a start after the end', 'from=2026-11-30&to=2026-11-01'],
    ['more than 366 days', 'from=2025-11-01&to=2026-11-30'],
    ['a year before 2000', 'from=1999-12-31&to=2000-01-31'],
    ['a start alone', 'from=2026-11-01'],
    ['an end alone', 'to=2026-12-15'],
  ])('falls back as a pair for %s, and keeps the rest', (_label, range) => {
    expect(parse(`${range}&by=DAY&usagePage=2`)).toEqual({ ...DEFAULTS, granularity: 'DAY', usagePage: 2 });
  });

  it('keeps every param it does not own, and replaces its own', () => {
    const base = 'detail=c1&from=2026-10-01&to=2026-10-31&usagePage=9&utm_source=mail&tab=a&tab=b';
    const params = new URLSearchParams(serialize({ ...DEFAULTS, rankingOrder: 'ORDERS' }, base));
    expect(params.get('detail')).toBe('c1');
    expect(params.get('utm_source')).toBe('mail');
    expect(params.getAll('tab')).toEqual(['a', 'b']);
    expect(params.get('rank')).toBe('ORDERS');
    expect(params.get('from')).toBe('2026-12-01');
    expect(params.get('to')).toBe('2026-12-30');
    expect(params.has('usagePage')).toBe(false);
  });
});

// Spec §4.11 (#43 plan W4).
describe('resets', () => {
  it('returns all three lists to page 1 on a range change, and keeps the rest', () => {
    const range = { endDate: '2026-10-31', startDate: '2026-10-01' };
    expect(withReportRange(CHOSEN, range)).toEqual({
      ...CHOSEN,
      customerPage: 1,
      promotionPage: 1,
      range,
      usagePage: 1,
    });
  });

  it('also resets when only one end of the range moves', () => {
    for (const range of [
      { endDate: '2026-11-30', startDate: '2026-11-02' },
      { endDate: '2026-11-29', startDate: '2026-11-01' },
    ]) {
      expect(withReportRange(CHOSEN, range)).toMatchObject({ customerPage: 1, promotionPage: 1, range, usagePage: 1 });
    }
  });

  it('returns only the ranking to page 1 on a ranking order change', () => {
    expect(withReportRankingOrder(CHOSEN, 'MONEY_KEPT')).toEqual({
      ...CHOSEN,
      customerPage: 1,
      rankingOrder: 'MONEY_KEPT',
    });
  });

  it('resets no page on a granularity change', () => {
    expect(withReportGranularity(CHOSEN, 'MONTH')).toEqual({ ...CHOSEN, granularity: 'MONTH' });
  });

  it('returns the same state when nothing changes', () => {
    expect(withReportRange(CHOSEN, { ...CHOSEN.range })).toBe(CHOSEN);
    expect(withReportRankingOrder(CHOSEN, 'ORDERS')).toBe(CHOSEN);
    expect(withReportGranularity(CHOSEN, 'DAY')).toBe(CHOSEN);
    expect(withReportPage(CHOSEN, 'usagePage', 2)).toBe(CHOSEN);
  });

  it('refuses a range the API would refuse, so it is never written', () => {
    expect(withReportRange(CHOSEN, { endDate: '2026-11-01', startDate: '2026-11-30' })).toBe(CHOSEN);
  });
});

describe('pages', () => {
  it('moves one list alone', () => {
    expect(withReportPage(CHOSEN, 'promotionPage', 5)).toEqual({ ...CHOSEN, promotionPage: 5 });
  });

  it.each([0, -1, 1.5, Number.NaN, REPORT_PAGE_MAX + 1])('treats page %s as page 1', (page) => {
    expect(withReportPage(CHOSEN, 'usagePage', page).usagePage).toBe(1);
  });

  it('turns a page into an offset of 20 rows, up to the last GraphQL Int', () => {
    expect(REPORT_PAGE_SIZE).toBe(20);
    expect(reportPageOffset(1)).toBe(0);
    expect(reportPageOffset(3)).toBe(40);
    expect(reportPageOffset(REPORT_PAGE_MAX)).toBe(2147483640);
    expect(parse(`usagePage=${REPORT_PAGE_MAX}`).usagePage).toBe(REPORT_PAGE_MAX);
  });
});
