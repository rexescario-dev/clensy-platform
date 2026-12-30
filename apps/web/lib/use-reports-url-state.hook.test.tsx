// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useReportsUrlState,
  withReportGranularity,
  withReportPage,
  withReportRange,
  withReportRankingOrder,
} from './use-reports-url-state';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));

// Noon on 30 December 2026 in Manila. A test moves `now` to let time pass.
const START = '2026-12-30T04:00:00Z';
// 23:59 on 31 December, and 00:01 on 1 January 2027, in Manila.
const BEFORE_MIDNIGHT = '2026-12-31T15:59:00Z';
const AFTER_MIDNIGHT = '2026-12-31T16:01:00Z';
const DECEMBER = { endDate: '2026-12-31', startDate: '2026-12-01' };

let now = new Date(START);
const clock = () => now;

let container: HTMLDivElement;
let root: Root;
let latest: ReturnType<typeof useReportsUrlState>;

function Probe() {
  latest = useReportsUrlState(clock);
  return null;
}

function mount() {
  container = document.createElement('div');
  root = createRoot(container);
  rerender();
}

// Loads the page afresh at `url`, as opening a link or refreshing does.
function open(url: string) {
  act(() => root.unmount());
  window.history.replaceState(null, '', url);
  mount();
}

function rerender() {
  act(() => root.render(<Probe />));
}

beforeEach(() => {
  now = new Date(START);
  window.history.replaceState(null, '', '/app/reports?utm_source=mail&customerPage=3#top');
  mount();
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
});

describe('useReportsUrlState', () => {
  it('reads the live URL with the given clock', () => {
    expect(latest.state.customerPage).toBe(3);
    expect(latest.state.range).toEqual({ endDate: '2026-12-30', startDate: '2026-12-01' });
  });

  it('replaces the URL natively, keeping foreign params and the hash, each update on the last', () => {
    const push = vi.spyOn(window.history, 'pushState');
    act(() => {
      latest.setState((state) => withReportRankingOrder(state, 'ORDERS'));
      latest.setState((state) => withReportRange(state, { endDate: '2026-11-30', startDate: '2026-11-01' }));
    });
    expect(window.location.search).toBe('?utm_source=mail&from=2026-11-01&to=2026-11-30&rank=ORDERS');
    expect(window.location.hash).toBe('#top');
    expect(push).not.toHaveBeenCalled();
  });

  it('writes the dates on an update that changes nothing, and nothing once they are there', () => {
    const replace = vi.spyOn(window.history, 'replaceState');
    act(() => latest.setState((state) => state));
    expect(window.location.search).toBe('?utm_source=mail&from=2026-12-01&to=2026-12-30&customerPage=3');
    act(() => latest.setState((state) => state));
    expect(replace).toHaveBeenCalledTimes(1);
  });
});

// The owner's decision of 2026-12-30 on URL dates; the numbers are its cases.
describe('useReportsUrlState dates', () => {
  it.each([
    ['picked in the date fields', () => latest.setState((state) => withReportRange(state, { ...state.range }))],
    ['picked with "This month"', () => latest.selectPreset('THIS_MONTH')],
  ])('case 1: a range equal to the default, %s, survives the shared link on a later date', (_label, select) => {
    open('/app/reports');
    act(() => select());
    const link = `${window.location.pathname}${window.location.search}`;
    expect(link).toBe('/app/reports?from=2026-12-01&to=2026-12-30');

    now = new Date('2027-02-15T04:00:00Z');
    open(link);
    expect(latest.state.range).toEqual({ endDate: '2026-12-30', startDate: '2026-12-01' });
  });

  it('case 2: an untouched page without dates shows the month to date, and loading writes nothing', () => {
    const replace = vi.fn();
    const push = vi.fn();
    now = new Date(AFTER_MIDNIGHT);
    act(() => root.unmount());
    window.history.replaceState(null, '', '/app/reports');
    vi.spyOn(window.history, 'replaceState').mockImplementation(replace);
    vi.spyOn(window.history, 'pushState').mockImplementation(push);
    mount();
    rerender();
    expect(latest.state.range).toEqual({ endDate: '2027-01-01', startDate: '2027-01-01' });
    expect(replace).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it('case 3: crossing Manila midnight does not change the displayed range', () => {
    now = new Date(BEFORE_MIDNIGHT);
    open('/app/reports');
    now = new Date(AFTER_MIDNIGHT);
    rerender();
    expect(latest.state.range).toEqual(DECEMBER);
    expect(window.location.search).toBe('');
  });

  it('case 4: paging after midnight keeps the displayed dates', () => {
    now = new Date(BEFORE_MIDNIGHT);
    open('/app/reports');
    now = new Date(AFTER_MIDNIGHT);
    act(() => latest.setState((state) => withReportPage(state, 'customerPage', 2)));
    expect(window.location.search).toBe('?from=2026-12-01&to=2026-12-31&customerPage=2');
    rerender();
    expect(latest.state.range).toEqual(DECEMBER);
  });

  it('case 5: "This month" clicked after midnight takes the date of the click, and returns the lists to page 1', () => {
    now = new Date(BEFORE_MIDNIGHT);
    open('/app/reports?usagePage=2&promotionPage=2&customerPage=3');
    now = new Date(AFTER_MIDNIGHT);
    act(() => latest.selectPreset('THIS_MONTH'));
    expect(window.location.search).toBe('?from=2027-01-01&to=2027-01-01');
    rerender();
    expect(latest.state.range).toEqual({ endDate: '2027-01-01', startDate: '2027-01-01' });
  });

  it.each([
    ['granularity', () => latest.setState((state) => withReportGranularity(state, 'DAY')), '&by=DAY&customerPage=3'],
    ['ranking order', () => latest.setState((state) => withReportRankingOrder(state, 'ORDERS')), '&rank=ORDERS'],
    ['page', () => latest.setState((state) => withReportPage(state, 'usagePage', 2)), '&usagePage=2&customerPage=3'],
  ])('case 6: a first interaction with the %s also writes the displayed dates', (_label, interact, rest) => {
    open('/app/reports?customerPage=3');
    act(() => interact());
    expect(window.location.search).toBe(`?from=2026-12-01&to=2026-12-30${rest}`);
  });

  it('keeps the pages when a preset gives the range already shown', () => {
    act(() => latest.selectPreset('THIS_MONTH'));
    expect(window.location.search).toBe('?utm_source=mail&from=2026-12-01&to=2026-12-30&customerPage=3');
    expect(window.location.hash).toBe('#top');
  });

  it.each([
    ['not real', 'from=2026-11-01&to=2026-11-31'],
    ['half there', 'from=2026-11-01'],
  ])('falls back to the pinned range when the URL range is %s, also after midnight', (_label, query) => {
    now = new Date(BEFORE_MIDNIGHT);
    open(`/app/reports?${query}`);
    now = new Date(AFTER_MIDNIGHT);
    rerender();
    expect(latest.state.range).toEqual(DECEMBER);
    act(() => latest.setState((state) => withReportGranularity(state, 'DAY')));
    expect(window.location.search).toBe('?from=2026-12-01&to=2026-12-31&by=DAY');
  });

  it('shows the dates of the URL that back or forward lands on, and the pinned range without any', () => {
    now = new Date(BEFORE_MIDNIGHT);
    open('/app/reports');
    now = new Date(AFTER_MIDNIGHT);
    window.history.replaceState(null, '', '/app/reports?from=2026-10-01&to=2026-10-31');
    rerender();
    expect(latest.state.range).toEqual({ endDate: '2026-10-31', startDate: '2026-10-01' });
    window.history.replaceState(null, '', '/app/reports');
    rerender();
    expect(latest.state.range).toEqual(DECEMBER);
  });
});
