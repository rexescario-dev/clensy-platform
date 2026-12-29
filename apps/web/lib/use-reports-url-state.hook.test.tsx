// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useReportsUrlState, withReportRange, withReportRankingOrder } from './use-reports-url-state';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));

// Noon on 30 December 2026 in Manila.
const clock = () => new Date('2026-12-30T04:00:00Z');

let container: HTMLDivElement;
let root: Root;
let latest: ReturnType<typeof useReportsUrlState>;

function Probe() {
  latest = useReportsUrlState(clock);
  return null;
}

beforeEach(() => {
  window.history.replaceState(null, '', '/app/reports?utm_source=mail&customerPage=3#top');
  container = document.createElement('div');
  root = createRoot(container);
  act(() => root.render(<Probe />));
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

  it('writes nothing when nothing changes', () => {
    const replace = vi.spyOn(window.history, 'replaceState');
    act(() => latest.setState((state) => state));
    expect(replace).not.toHaveBeenCalled();
  });
});
