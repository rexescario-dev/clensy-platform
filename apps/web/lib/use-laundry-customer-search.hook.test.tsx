// @vitest-environment jsdom
import type { LaundryCustomerOption } from '@clensy/web';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Drives the real hook with mocked `useCustomersQuery` and
// `useCustomersByExactEmailQuery` that answer per filter, as Apollo's cache
// does: a filter with a stored response returns it; any other filter is
// still in flight (`loading: true`, no data). So a response for one text can
// never come back for another.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// `lingering` returns `nodes` while still `loading: true`: stricter than the
// real Apollo 3.14.1 trace (Planning spikes), which shows no data until the
// new variables settle. The hook must not offer them either way.
type Response = { error?: Error; lingering?: boolean; nodes?: LaundryCustomerOption[]; totalCount?: number };
type Call = { fetchPolicy?: string; skip?: boolean; variables: { filter: unknown } };

const search = vi.hoisted(() => ({
  calls: [] as Call[],
  exact: new Map<string, Response>(),
  exactCalls: [] as Call[],
  responses: new Map<string, Response>(),
}));

function answer(responses: Map<string, Response>, options: Call) {
  if (options.skip) return { data: undefined, error: undefined, loading: false };
  const response = responses.get(JSON.stringify(options.variables.filter));
  if (!response) return { data: undefined, error: undefined, loading: true };
  if (response.error) return { data: undefined, error: response.error, loading: false };
  const nodes = response.nodes ?? [];
  return {
    data: { customers: { nodes, totalCount: response.totalCount ?? nodes.length } },
    error: undefined,
    loading: response.lingering === true,
  };
}

vi.mock('@clensy/client', () => ({
  useCustomersQuery: (options: Call) => {
    search.calls.push(options);
    return answer(search.responses, options);
  },
  useCustomersByExactEmailQuery: (options: Call) => {
    search.exactCalls.push(options);
    return answer(search.exact, options);
  },
}));

const { useLaundryCustomerSearch } = await import('./use-laundry-customer-search');
type Search = ReturnType<typeof useLaundryCustomerSearch>;

const AN = { id: 'c1', email: 'an@example.com', fullName: 'An Li', phone: '555-0101' };
const ANA = { id: 'c2', email: 'ana@example.com', fullName: 'Ana Reyes', phone: '555-0102' };

let container: HTMLDivElement;
let root: Root;
let latest: Search;

function Probe({ query }: { query: string }) {
  latest = useLaundryCustomerSearch(query);
  return null;
}

function render(query: string) {
  act(() => root.render(<Probe query={query} />));
}

function wait(ms: number) {
  act(() => vi.advanceTimersByTime(ms));
}

const containsKey = (text: string) =>
  JSON.stringify({
    or: [{ fullName: { iLike: `%${text}%` } }, { phone: { iLike: `%${text}%` } }, { email: { iLike: `%${text}%` } }],
  });
const exactKey = (text: string) => JSON.stringify({ email: { iLike: text } });

function searchedTexts(): string[] {
  return search.calls
    .filter((call) => !call.skip)
    .map((call) => (call.variables.filter as { or: { fullName: { iLike: string } }[] }).or[0]!.fullName.iLike.slice(1, -1));
}

function exactSearchedTexts(): string[] {
  return search.exactCalls
    .filter((call) => !call.skip)
    .map((call) => (call.variables.filter as { email: { iLike: string } }).email.iLike);
}

function stored(text: string, contains: Response, exact: Response = { nodes: [] }) {
  search.responses.set(containsKey(text), contains);
  search.exact.set(exactKey(text), exact);
}

beforeEach(() => {
  vi.useFakeTimers();
  search.calls = [];
  search.exactCalls = [];
  search.responses = new Map();
  search.exact = new Map();
  stored('an', { nodes: [AN, ANA] });
  stored('ana', { nodes: [ANA] });
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
});

describe('useLaundryCustomerSearch', () => {
  it('is idle and sends no query for an empty or blank text', () => {
    render('');
    expect(latest).toEqual({ options: [], status: 'idle', truncated: false });
    render('   ');
    wait(300);
    expect(latest.status).toBe('idle');
    expect(searchedTexts()).toEqual([]);
    expect(exactSearchedTexts()).toEqual([]);
    expect(search.calls.every((call) => call.skip === true)).toBe(true);
    expect(search.exactCalls.every((call) => call.skip === true)).toBe(true);
  });

  it('waits out the debounce even for the first non-empty text, and sends both reads network-only', () => {
    render('an');
    expect(latest).toEqual({ options: [], status: 'loading', truncated: false });
    wait(299);
    expect(searchedTexts()).toEqual([]);
    expect(exactSearchedTexts()).toEqual([]);
    wait(1);
    expect(searchedTexts().at(-1)).toBe('an');
    expect(exactSearchedTexts().at(-1)).toBe('an');
    expect(search.calls.at(-1)?.fetchPolicy).toBe('network-only');
    expect(search.exactCalls.at(-1)?.fetchPolicy).toBe('network-only');
    expect(latest).toEqual({ options: [AN, ANA], status: 'ready', truncated: false });
  });

  it('pins the exact match first, once, when both reads have settled', () => {
    stored('ana@example.com', { nodes: [AN, ANA] }, { nodes: [ANA] });
    render('ana@example.com');
    wait(300);
    expect(latest).toEqual({ options: [ANA, AN], status: 'ready', truncated: false });
  });

  it('is loading, with no options, while only one read has settled', () => {
    search.exact.delete(exactKey('an'));
    render('an');
    wait(300);
    expect(latest).toEqual({ options: [], status: 'loading', truncated: false });
    search.exact.set(exactKey('an'), { nodes: [] });
    search.responses.delete(containsKey('an'));
    render('an');
    expect(latest).toEqual({ options: [], status: 'loading', truncated: false });
  });

  it('is an error when either read fails', () => {
    stored('zz', { nodes: [] }, { error: new Error('down') });
    render('zz');
    wait(300);
    expect(latest).toEqual({ options: [], status: 'error', truncated: false });
    stored('yy', { error: new Error('down') });
    render('yy');
    wait(300);
    expect(latest).toEqual({ options: [], status: 'error', truncated: false });
  });

  it('sends the exact read for a text without @', () => {
    render('an');
    wait(300);
    expect(exactSearchedTexts()).toEqual(['an']);
  });

  it('never offers an older text’s results for a newer text, until both reads settle', () => {
    render('an');
    wait(300);
    expect(latest.options).toEqual([AN, ANA]);
    search.responses.delete(containsKey('ana'));
    search.exact.delete(exactKey('ana'));
    render('ana');
    expect(latest).toEqual({ options: [], status: 'loading', truncated: false });
    wait(300);
    expect(searchedTexts().at(-1)).toBe('ana');
    expect(latest).toEqual({ options: [], status: 'loading', truncated: false });
    search.responses.set(containsKey('ana'), { nodes: [ANA] });
    render('ana'); // only the contains read has arrived
    expect(latest).toEqual({ options: [], status: 'loading', truncated: false });
    search.exact.set(exactKey('ana'), { nodes: [] });
    render('ana');
    expect(latest).toEqual({ options: [ANA], status: 'ready', truncated: false });
  });

  it('returns to the searched text’s results at once when the text goes back to it', () => {
    render('an');
    wait(300);
    render('ana');
    expect(latest.status).toBe('loading');
    render('an'); // before the "ana" debounce elapses
    expect(latest).toEqual({ options: [AN, ANA], status: 'ready', truncated: false });
    wait(300);
    expect(searchedTexts()).not.toContain('ana');
  });

  it('goes idle when cleared during a search, and stays idle when the response arrives', () => {
    search.responses.delete(containsKey('ana'));
    search.exact.delete(exactKey('ana'));
    render('ana');
    wait(300);
    expect(latest.status).toBe('loading');
    render('');
    expect(latest).toEqual({ options: [], status: 'idle', truncated: false });
    // Skipped at once, not after the debounce: the empty input sends no query.
    expect(search.calls.at(-1)?.skip).toBe(true);
    expect(search.exactCalls.at(-1)?.skip).toBe(true);
    stored('ana', { nodes: [ANA] });
    render('');
    expect(latest).toEqual({ options: [], status: 'idle', truncated: false });
    wait(300);
    expect(search.calls.at(-1)?.skip).toBe(true);
    expect(search.exactCalls.at(-1)?.skip).toBe(true);
  });

  it('offers nothing while a new search is loading, even if the previous result lingers', () => {
    render('an');
    wait(300);
    expect(latest.options).toEqual([AN, ANA]);
    // The "ana" query reports loading but still carries the "an" nodes.
    search.responses.set(containsKey('ana'), { lingering: true, nodes: [AN, ANA] });
    render('ana');
    wait(300);
    expect(searchedTexts().at(-1)).toBe('ana');
    expect(latest).toEqual({ options: [], status: 'loading', truncated: false });
    search.responses.set(containsKey('ana'), { nodes: [ANA] }); // settles
    render('ana');
    expect(latest).toEqual({ options: [ANA], status: 'ready', truncated: false });
  });

  it('maps an empty result', () => {
    stored('no', { nodes: [] });
    render('no');
    wait(300);
    expect(latest).toEqual({ options: [], status: 'ready', truncated: false });
  });

  it('flags more matches than the page holds', () => {
    stored('ana', { nodes: [ANA], totalCount: 21 });
    render('ana');
    wait(300);
    expect(latest).toEqual({ options: [ANA], status: 'ready', truncated: true });
  });

  it('searches the trimmed text', () => {
    render('  an ');
    wait(300);
    expect(searchedTexts().at(-1)).toBe('an');
    expect(exactSearchedTexts().at(-1)).toBe('an');
    expect(latest.status).toBe('ready');
  });
});
