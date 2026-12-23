// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import { act, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Drives the real `/app/laundry` page, URL-state hook and search-draft
// hook. The list writes its URL with the native History API, which Next.js
// syncs into `useSearchParams` (verified on Next 16.3.1 at planning time:
// `location` changes at once, the re-render follows, Back/Forward fire
// `popstate`). This harness models exactly that: `pushState` and
// `replaceState` keep a fake entry stack and notify `useSearchParams`
// subscribers, and React renders at the end of the surrounding `act`, so
// two updates inside one `act` happen before any re-render. Setting
// `nav.holdRenders` keeps the `useSearchParams` notification back, so
// `window.location` moves on while the rendered params stay stale, as in
// Next.js, which renders a native write in a later transition.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ORDER_ID = '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01';

type Customer = { id: string; email: string; fullName: string; phone: string };
type CustomerQueryOptions = {
  skip?: boolean;
  variables?: {
    filter?: { or?: { fullName?: { iLike?: string } }[] };
    paging?: { limit?: number };
  };
};
type ExactEmailQueryOptions = {
  skip?: boolean;
  variables?: { filter?: { email?: { iLike?: string } }; paging?: { limit?: number } };
};
type CustomerResult = { error?: Error; nodes: Customer[]; totalCount?: number };

const ANA: Customer = { id: 'c1', email: 'ana@example.com', fullName: 'Ana Reyes', phone: '555-0101' };
const ANA_NO_PHONE: Customer = { id: 'c2', email: 'ana.r@example.com', fullName: 'Ana Reyes', phone: '' };

const nav = vi.hoisted(() => ({
  // Settles the pending `receiveLaundryOrder` call with no order in the response.
  resolveReceiveWithoutId: (() => {}) as () => void,
  // Every `useCustomersQuery` options object, in render order.
  customerQueries: [] as CustomerQueryOptions[],
  // Responses by lower-cased `iLike` pattern (the search is case-insensitive).
  // A pattern with no entry is still in flight, as in Apollo.
  customerResults: {} as Record<string, CustomerResult>,
  entries: [] as string[],
  // `history.state` per entry, parallel to `entries` (list writes pass `null`).
  entryStates: [] as unknown[],
  // Every `useCustomersByExactEmailQuery` options object, in render order.
  exactQueries: [] as ExactEmailQueryOptions[],
  // Exact-email responses by lower-cased `iLike` pattern. A pattern with no
  // entry settles empty, so a search does not stay `loading` on this read.
  exactResults: {} as Record<string, CustomerResult>,
  hasNextPage: false,
  holdRenders: false,
  index: 0,
  listeners: new Set<() => void>(),
  // Saved addresses by customer id (#42); a customer with no entry has none.
  properties: {} as Record<string, { id: string; label: string; addressLine1: string }[]>,
  // How `useCustomerPropertiesQuery` answers a customer: its nodes, still in flight, or failed.
  propertiesMode: 'ready' as 'error' | 'loading' | 'ready',
  // Every `useCustomerPropertiesQuery` options object, in render order.
  propertyQueries: [] as { skip?: boolean; variables?: unknown }[],
  queryVariables: [] as { filter?: unknown; paging: unknown; sorting: unknown }[],
  // Every `receiveLaundryOrder` input, in call order.
  receiveCalls: [] as unknown[],
  // The list's `refetch`; a test may make it hang.
  refetch: (() => Promise.resolve()) as () => Promise<unknown>,
  refetchCalls: 0,
  // Settles the pending `receiveLaundryOrder` call with an error.
  rejectReceive: (() => {}) as (error: unknown) => void,
  // The query `useSearchParams` serves: router state, which follows
  // `window.location` only when `notify()` runs.
  rendered: '',
  // Settles the pending `receiveLaundryOrder` call with the new order's id.
  resolveReceive: (() => {}) as (id: string) => void,
  role: 'TENANT_OWNER',
  routerCalls: [] as string[],
  // Every `useAssignableLaundryLogisticsStaffQuery` options object, in render order.
  staffQueries: [] as { skip?: boolean }[],
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/laundry',
  useRouter: () => ({
    back: () => goBack(),
    push: (url: string) => nav.routerCalls.push(`push ${url}`),
    replace: (url: string) => nav.routerCalls.push(`replace ${url}`),
  }),
  useSearchParams: () => {
    const query = useSyncExternalStore(
      (listener) => {
        nav.listeners.add(listener);
        return () => nav.listeners.delete(listener);
      },
      () => nav.rendered,
    );
    return new URLSearchParams(query);
  },
}));

vi.mock('@clensy/client', () => {
  const row = {
    id: ORDER_ID,
    createdAt: '2026-10-01T09:00:00.000Z',
    customer: { id: 'c1', fullName: 'Ana Reyes' },
    fulfillmentType: 'DELIVERY',
    status: 'READY',
    totalMinorUnits: 45000,
    weightGrams: 2500,
  };
  return {
    useAssignableLaundryLogisticsStaffQuery: (options: { skip?: boolean }) => {
      nav.staffQueries.push(options);
      if (options.skip) return { data: undefined, error: undefined, loading: false };
      return {
        data: { assignableLaundryLogisticsStaff: [{ id: 's1', email: 'rider@example.com' }] },
        error: undefined,
        loading: false,
      };
    },
    useCurrentAdminQuery: () => ({ data: { currentAdmin: { role: nav.role, scope: 'TENANT' } } }),
    useCustomerPropertiesQuery: (options: { skip?: boolean; variables?: { customerId: string } }) => {
      nav.propertyQueries.push(options);
      if (options.skip) return { data: undefined, error: undefined, loading: false };
      if (nav.propertiesMode === 'loading') return { data: undefined, error: undefined, loading: true };
      if (nav.propertiesMode === 'error') return { data: undefined, error: new Error('down'), loading: false };
      const nodes = nav.properties[options.variables!.customerId] ?? [];
      return {
        data: { customerProperties: { nodes, pageInfo: { hasNextPage: nav.hasNextPage }, totalCount: nodes.length } },
        error: undefined,
        loading: false,
      };
    },
    useCustomersByExactEmailQuery: (options: ExactEmailQueryOptions) => {
      nav.exactQueries.push(options);
      if (options.skip) return { data: undefined, error: undefined, loading: false };
      const response = nav.exactResults[options.variables!.filter!.email!.iLike!.toLowerCase()];
      if (response?.error) return { data: undefined, error: response.error, loading: false };
      const nodes = response?.nodes ?? [];
      return { data: { customers: { nodes } }, error: undefined, loading: false };
    },
    useCustomersQuery: (options: CustomerQueryOptions) => {
      nav.customerQueries.push(options);
      if (options.skip) return { data: undefined, error: undefined, loading: false };
      const response = nav.customerResults[options.variables!.filter!.or![0]!.fullName!.iLike!.toLowerCase()];
      if (!response) return { data: undefined, error: undefined, loading: true };
      if (response.error) return { data: undefined, error: response.error, loading: false };
      return {
        data: { customers: { nodes: response.nodes, totalCount: response.totalCount ?? response.nodes.length } },
        error: undefined,
        loading: false,
      };
    },
    useLaundryOrdersQuery: (options: { variables: (typeof nav.queryVariables)[number] }) => {
      nav.queryVariables.push(options.variables);
      return {
        data: { laundryOrders: { nodes: [row], totalCount: 1 } },
        error: undefined,
        loading: false,
        refetch: () => {
          nav.refetchCalls += 1;
          return nav.refetch();
        },
      };
    },
    useReceiveLaundryOrderMutation: () => [
      (options: { variables: { input: unknown } }) => {
        nav.receiveCalls.push(options.variables.input);
        return new Promise((resolve, reject) => {
          nav.resolveReceive = (id: string) => resolve({ data: { receiveLaundryOrder: { id } } });
          nav.resolveReceiveWithoutId = () => resolve({ data: null });
          nav.rejectReceive = reject;
        });
      },
      { loading: false },
    ],
  };
});

const { default: LaundryPage } = await import('../app/app/laundry/page');
const { CreateLaundryOrderDialog } = await import('../components/laundry/create-laundry-order-dialog');

const nativeReplaceState = window.history.replaceState.bind(window.history);

let container: HTMLDivElement;
let root: Root;

function notify() {
  nav.rendered = window.location.search;
  for (const listener of nav.listeners) listener();
}

// The entry the fake history is on, applied to `window.location` and
// `history.state`.
function showEntry() {
  nativeReplaceState(nav.entryStates[nav.index] ?? null, '', nav.entries[nav.index]);
}

function goBack() {
  act(() => {
    nav.index -= 1;
    showEntry();
    window.dispatchEvent(new PopStateEvent('popstate'));
    notify();
  });
}

function goForward() {
  act(() => {
    nav.index += 1;
    showEntry();
    window.dispatchEvent(new PopStateEvent('popstate'));
    notify();
  });
}

function url(): URLSearchParams {
  return new URLSearchParams(window.location.search);
}

// `history` holds the entries before the current one, oldest first.
function start(query = '', hash = '', history: string[] = []) {
  nav.entries = [...history.map((entry) => `/app/laundry?${entry}`), `/app/laundry${query ? `?${query}` : ''}${hash}`];
  nav.entryStates = nav.entries.map(() => null);
  nav.index = nav.entries.length - 1;
  showEntry();
  nav.rendered = window.location.search;
  act(() =>
    root.render(
      <ToastProvider>
        <LaundryPage />
      </ToastProvider>,
    ),
  );
}

function typeSearch(text: string) {
  const input = container.querySelector<HTMLInputElement>('#laundry-order-search')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function selectStatus(value: string) {
  const select = container.querySelector<HTMLSelectElement>('#laundry-order-status-filter')!;
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

function clickRow() {
  container.querySelector<HTMLTableRowElement>('tr[role="button"]')!.click();
}

function headerButton(label: string): HTMLButtonElement {
  return [...container.querySelectorAll<HTMLButtonElement>('th button')].find((b) => b.textContent === label)!;
}

function ariaSort(label: string): string | null {
  return headerButton(label).closest('th')!.getAttribute('aria-sort');
}

function button(label: string): HTMLButtonElement {
  return [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (candidate) => candidate.textContent === label || candidate.getAttribute('aria-label') === label,
  )!;
}

function searchBox(): string {
  return container.querySelector<HTMLInputElement>('#laundry-order-search')!.value;
}

function statusSelect(): string {
  return container.querySelector<HTMLSelectElement>('#laundry-order-status-filter')!.value;
}

// The intake dialog (the one with a form).
function dialog(): HTMLElement | null {
  return [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find((d) => d.querySelector('form')) ?? null;
}

function customerField(): HTMLInputElement {
  return document.querySelector<HTMLInputElement>('#laundry-customer')!;
}

function customerOptions(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('#laundry-customer-listbox [role="option"]')];
}

// The fulfillment group keeps only its helper. While an error shows, each
// radio is invalid and described by its description, then the error (#181).
function expectFulfillmentDescribed(withError: boolean) {
  expect(document.querySelector('#laundry-fulfillment-PICKUP')!.closest('fieldset')!.getAttribute('aria-describedby')).toBe(
    'laundry-fulfillment-fixed',
  );
  for (const option of ['PICKUP', 'DELIVERY']) {
    const radio = document.querySelector(`#laundry-fulfillment-${option}`)!;
    expect(radio.getAttribute('aria-invalid')).toBe(withError ? 'true' : null);
    expect(radio.getAttribute('aria-describedby')).toBe(
      withError ? `laundry-fulfillment-${option}-description laundry-fulfillment-error` : `laundry-fulfillment-${option}-description`,
    );
  }
}

// The same native-setter helper as `typeSearch`, on the customer field.
function typeCustomer(text: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(customerField(), text);
    customerField().dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function pressInCustomer(key: string) {
  act(() => {
    customerField().dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }));
  });
}

// A text, date or multi-line field in the dialog, by id, through its native value setter.
function typeInto(id: string, text: string) {
  act(() => {
    const field = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`#${id}`)!;
    const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function chooseOption(id: string, value: string) {
  act(() => {
    const select = document.querySelector<HTMLSelectElement>(`#${id}`)!;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function click(id: string) {
  act(() => document.querySelector<HTMLInputElement>(`#${id}`)!.click());
}

function fieldError(id: string): string | null {
  return document.querySelector(`#${id}-error`)?.textContent ?? null;
}

// Chooses Delivery and fills the return block with Ana's saved address and a ₱80.00 fee.
function chooseDeliveryWithSavedReturn() {
  click('laundry-fulfillment-DELIVERY');
  chooseOption('laundry-return-delivery-property', 'p1');
  typeInto('laundry-return-delivery-fee', '80');
}

const SAVED_RETURN = { feeMinorUnits: 8000, propertyId: 'p1' };

function openCreate() {
  act(() => button('+ New Laundry Order').click());
}

// Types, waits out the debounce, and clicks the first match.
function chooseCustomer(text = 'Ana') {
  typeCustomer(text);
  act(() => vi.advanceTimersByTime(300));
  act(() => customerOptions()[0].click());
}

// Dispatches `times` submit events synchronously, in one turn, then lets
// react-hook-form's asynchronous validation and the handlers settle.
async function submitCreate(times = 1) {
  await act(async () => {
    for (let index = 0; index < times; index += 1) {
      dialog()!.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }
  });
}

// The dialog focuses the first rejected field 100 ms after its error shows (#281).
function runFocusTimer() {
  act(() => vi.advanceTimersByTime(100));
}

beforeEach(() => {
  vi.useFakeTimers();
  nav.customerQueries = [];
  nav.exactQueries = [];
  nav.exactResults = {};
  nav.customerResults = {
    '%ana%': { nodes: [ANA, ANA_NO_PHONE] },
    '%zz%': { nodes: [] },
  };
  nav.hasNextPage = false;
  nav.holdRenders = false;
  nav.queryVariables = [];
  nav.properties = { c1: [{ id: 'p1', label: 'Home', addressLine1: '12 Mabini St' }] };
  nav.propertiesMode = 'ready';
  nav.propertyQueries = [];
  nav.receiveCalls = [];
  nav.staffQueries = [];
  nav.refetch = () => Promise.resolve();
  nav.refetchCalls = 0;
  nav.rejectReceive = () => {};
  nav.resolveReceive = () => {};
  nav.resolveReceiveWithoutId = () => {};
  nav.role = 'TENANT_OWNER';
  nav.routerCalls = [];
  vi.spyOn(window.history, 'pushState').mockImplementation((data, _unused, href) => {
    nav.entries = [...nav.entries.slice(0, nav.index + 1), String(href)];
    nav.entryStates = [...nav.entryStates.slice(0, nav.index + 1), data];
    nav.index += 1;
    showEntry();
    if (!nav.holdRenders) notify();
  });
  vi.spyOn(window.history, 'replaceState').mockImplementation((data, _unused, href) => {
    nav.entries[nav.index] = String(href);
    nav.entryStates[nav.index] = data;
    showEntry();
    if (!nav.holdRenders) notify();
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('/app/laundry list interactions', () => {
  // #182 characterization: the order list's own search stays a name-only
  // filter; only the intake customer search also matches phone and email.
  it('keeps the order list search a name-only filter', () => {
    start();
    act(() => typeSearch('ana@example.com'));
    act(() => vi.advanceTimersByTime(300));
    expect(nav.queryVariables.at(-1)?.filter).toEqual({ customer: { fullName: { iLike: '%ana@example.com%' } } });
  });

  it('composes a filter change and a debounced search made before React re-renders', () => {
    start();
    act(() => typeSearch('ana'));
    act(() => {
      vi.advanceTimersByTime(290);
      selectStatus('READY');
      vi.advanceTimersByTime(10); // the search commit fires before any re-render
    });
    expect(url().get('q')).toBe('ana');
    expect(url().get('status')).toBe('READY');
    expect(url().get('offset')).toBe('0');
    expect(nav.entries).toHaveLength(1); // list updates replace; they add no entry
    expect(nav.routerCalls).toEqual([]);
  });

  it('commits a waiting search to the list entry, then opens the order page; nothing applies later', () => {
    start('status=READY&offset=20');
    act(() => typeSearch('ana'));
    act(() => vi.advanceTimersByTime(100));
    act(() => clickRow());
    act(() => vi.advanceTimersByTime(1000));
    expect(nav.entries).toHaveLength(1);
    const listEntry = new URLSearchParams(nav.entries[0].split('?')[1]);
    expect({ detail: listEntry.get('detail'), q: listEntry.get('q'), status: listEntry.get('status') }).toEqual({
      detail: null,
      q: 'ana',
      status: 'READY',
    });
    expect(nav.routerCalls).toEqual([`push /app/laundry/${ORDER_ID}`]);
  });

  it('replaces ?detail=<uuid> with the order page and mounts no list', () => {
    start(`status=PAID&detail=${ORDER_ID}`);
    expect(nav.routerCalls).toEqual([`replace /app/laundry/${ORDER_ID}`]);
    expect(nav.queryVariables).toEqual([]);
    expect(container.querySelector('table')).toBeNull();
    expect(container.querySelector('[role="status"]')).not.toBeNull();
  });

  it('replaces an invalid detail with the list, keeping every other param', () => {
    start('status=PAID&detail=not-a-uuid&q=ana');
    expect(nav.routerCalls).toEqual(['replace /app/laundry?status=PAID&q=ana']);
  });

  it('keeps the hash when it replaces an invalid detail with the list (#161 M7)', () => {
    start('status=PAID&detail=not-a-uuid&q=ana', '#orders');
    expect(nav.routerCalls).toEqual(['replace /app/laundry?status=PAID&q=ana#orders']);
  });

  it('replaces an empty detail with the list', () => {
    start('detail=');
    expect(nav.routerCalls).toEqual(['replace /app/laundry']);
  });

  it('keeps the hash and every unrelated param on list updates', () => {
    start('utm_source=mail&tab=a&tab=b', '#orders');
    act(() => selectStatus('READY'));
    expect(window.location.hash).toBe('#orders');
    expect(url().getAll('tab')).toEqual(['a', 'b']);
    expect(nav.routerCalls).toEqual([]);
  });

  it('lets Back and Forward restore the URL, controls and query of the entry the user goes to', () => {
    start('status=READY', '', ['status=PAID']);
    goBack();
    expect(url().get('status')).toBe('PAID');
    expect(statusSelect()).toBe('PAID');
    expect(nav.queryVariables.at(-1)).toMatchObject({ filter: { status: { eq: 'PAID' } } });
    goForward();
    expect(url().get('status')).toBe('READY');
    expect(statusSelect()).toBe('READY');
    expect(nav.queryVariables.at(-1)).toMatchObject({ filter: { status: { eq: 'READY' } } });
    expect(nav.routerCalls).toEqual([]);
  });

  // Records `useLaundryOrdersQuery` calls, one per render, with their
  // variables. It proves no render uses another entry's variables; whether
  // Apollo sends a request is checked in the browser (Final verification).
  it('never renders the list query with variables other than the landed entry’s when going Back', () => {
    start('status=READY', '', ['status=PAID']);
    nav.queryVariables = [];
    goBack();
    expect(nav.queryVariables.map((variables) => variables.filter)).toEqual([{ status: { eq: 'PAID' } }]);
    expect(statusSelect()).toBe('PAID');
  });

  it('cancels a keystroke still waiting when the user goes Back', () => {
    start('q=ana', '', ['q=ben']);
    act(() => typeSearch('anab'));
    goBack();
    act(() => vi.advanceTimersByTime(1000));
    expect(url().get('q')).toBe('ben'); // the waiting search never applies
    expect(nav.entries).toEqual(['/app/laundry?q=ben', '/app/laundry?q=ana']);
    expect(searchBox()).toBe('ben');
  });

  it('does not overwrite a keystroke still waiting with the list’s own update', () => {
    start('q=ana');
    act(() => typeSearch('anab'));
    act(() => selectStatus('READY'));
    expect(searchBox()).toBe('anab');
    act(() => vi.advanceTimersByTime(300));
    expect(url().get('q')).toBe('anab');
    expect(url().get('status')).toBe('READY');
  });

  it('clears the search and filters, including a keystroke still waiting', () => {
    start('q=ana&status=READY');
    act(() => typeSearch('anab'));
    const clear = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Clear search and filters')!;
    act(() => clear.click());
    act(() => vi.advanceTimersByTime(1000));
    expect(url().has('q')).toBe(false);
    expect(url().has('status')).toBe(false);
    expect(searchBox()).toBe('');
  });

  it('keeps the header indicator, URL and server sort in step through each click', () => {
    start();
    const steps: [string, string, string, string, unknown][] = [
      // [click, sortBy, sortOrder, header showing it, server sorting]
      ['Created', 'createdAt', 'asc', 'Created', [{ direction: 'ASC', field: 'createdAt' }, { direction: 'ASC', field: 'id' }]],
      ['Created', 'createdAt', 'desc', 'Created', [{ direction: 'DESC', field: 'createdAt' }, { direction: 'ASC', field: 'id' }]],
      ['Status', 'status', 'asc', 'Status', [{ direction: 'ASC', field: 'status' }, { direction: 'ASC', field: 'id' }]],
      ['Status', 'status', 'desc', 'Status', [{ direction: 'DESC', field: 'status' }, { direction: 'ASC', field: 'id' }]],
      ['Status', 'createdAt', 'desc', 'Created', [{ direction: 'DESC', field: 'createdAt' }, { direction: 'ASC', field: 'id' }]],
    ];
    expect(ariaSort('Created')).toBe('descending');
    for (const [click, sortBy, sortOrder, header, sorting] of steps) {
      act(() => headerButton(click).click());
      expect({ sortBy: url().get('sortBy'), sortOrder: url().get('sortOrder') }).toEqual({ sortBy, sortOrder });
      expect(ariaSort(header)).toBe(sortOrder === 'asc' ? 'ascending' : 'descending');
      expect(nav.queryVariables.at(-1)!.sorting).toEqual(sorting);
    }
    expect(ariaSort('Status')).toBe('none');
  });
});

describe('/app/laundry intake modal', () => {
  it('shows Selected: and the chosen namesake\'s email, and the next keystroke removes it and the selection', async () => {
    start();
    openCreate();
    expect(dialog()!.textContent).not.toContain('Selected:');
    typeCustomer('ana');
    act(() => vi.advanceTimersByTime(300));
    act(() => customerOptions()[1].click()); // the namesake with no phone
    expect(customerField().value).toBe('Ana Reyes');
    expect(dialog()!.textContent).toContain('Selected: ana.r@example.com');
    expect(dialog()!.textContent).not.toContain('Selected: ana@example.com');
    typeCustomer('Ana Reyes ');
    expect(dialog()!.textContent).not.toContain('Selected:');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([]);
    expect(document.querySelector('#laundry-customer-error')!.textContent).toBe('Select a customer.');
  });

  // #182 characterization: an empty input sends no customer read.
  it('an empty input sends no customer read, on either query hook', () => {
    start();
    openCreate();
    expect(nav.customerQueries.length).toBeGreaterThan(0);
    expect(nav.exactQueries.length).toBeGreaterThan(0);
    typeCustomer('ana');
    act(() => vi.advanceTimersByTime(300));
    expect(nav.customerQueries.at(-1)?.skip).toBe(false);
    expect(nav.exactQueries.at(-1)?.skip).toBe(false);
    typeCustomer('');
    typeCustomer('   ');
    act(() => vi.advanceTimersByTime(300));
    expect(nav.customerQueries.at(-1)?.skip).toBe(true);
    expect(nav.exactQueries.at(-1)?.skip).toBe(true);
  });

  it('searches customers by name on the server, 20 at most, never the first 100 unfiltered', () => {
    start();
    expect(nav.customerQueries.every((options) => options.skip === true)).toBe(true);
    openCreate();
    typeCustomer('  ana ');
    expect(nav.customerQueries.at(-1)?.skip).toBe(true); // debouncing
    act(() => vi.advanceTimersByTime(300));
    expect(nav.customerQueries.at(-1)).toMatchObject({
      skip: false,
      variables: {
        filter: {
          or: [{ fullName: { iLike: '%ana%' } }, { phone: { iLike: '%ana%' } }, { email: { iLike: '%ana%' } }],
        },
        paging: { limit: 20 },
      },
    });
    expect(nav.exactQueries.at(-1)).toMatchObject({
      skip: false,
      variables: { filter: { email: { iLike: 'ana' } }, paging: { limit: 1 } },
    });
    for (const options of nav.customerQueries) {
      expect(options.skip === true || options.variables?.paging?.limit === 20).toBe(true);
      expect(options.skip === true || options.variables?.filter !== undefined).toBe(true);
    }
  });

  it('shows Searching…, then results with phone or email', () => {
    start();
    openCreate();
    typeCustomer('ana');
    expect(dialog()!.textContent).toContain('Searching…');
    expect(customerOptions()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(300));
    expect(customerOptions().map((option) => option.textContent)).toEqual([
      'Ana Reyes555-0101 · ana@example.com',
      'Ana Reyesana.r@example.com',
    ]);
  });

  it('says No customers match. for a search with no result', () => {
    start();
    openCreate();
    typeCustomer('zz'); // preset empty response
    act(() => vi.advanceTimersByTime(300));
    expect(customerOptions()).toHaveLength(0);
    expect(dialog()!.textContent).toContain('No customers match.');
  });

  it('shows a failed search inline and announces it politely', () => {
    nav.customerResults['%ana%'] = { error: new Error('down'), nodes: [] };
    start();
    openCreate();
    typeCustomer('ana');
    act(() => vi.advanceTimersByTime(300));
    expect(dialog()!.querySelector('#laundry-customer-listbox')!.parentElement!.textContent).toContain(
      'Unable to search customers.',
    );
    const region = document.querySelector('#laundry-customer-status')!;
    expect(region.getAttribute('role')).toBe('status');
    expect(region.textContent).toBe('Unable to search customers.');
    // A search failure is polite; the dialog's own alert is for create failures.
    expect(dialog()!.querySelector('[role="alert"]')).toBeNull();
  });

  it('announces the search lifecycle in one region, and a failed search gives way to Searching… when the next one starts', () => {
    // Each response is keyed by the exact `iLike` pattern, so a state can only
    // come from the response for the text being searched.
    nav.customerResults['%an%'] = { nodes: [ANA], totalCount: 21 }; // 21 matches, 1 on this page
    nav.customerResults['%ana%'] = { error: new Error('down'), nodes: [] };
    start();
    openCreate();
    const region = document.querySelector('#laundry-customer-status')!;
    const popup = () => dialog()!.querySelector('#laundry-customer-listbox')!.parentElement!;
    const searched = (pattern: string) =>
      expect(nav.customerQueries.at(-1)).toMatchObject({
        skip: false,
        variables: {
          filter: { or: [{ fullName: { iLike: pattern } }, { phone: { iLike: pattern } }, { email: { iLike: pattern } }] },
          paging: { limit: 20 },
        },
      });
    expect(region.textContent).toBe('');

    typeCustomer('zz'); // the preset empty response
    expect(region.textContent).toBe('Searching…'); // debouncing
    expect(customerOptions()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(300));
    searched('%zz%');
    expect(customerOptions()).toHaveLength(0);
    expect(popup().textContent).toContain('No customers match.');
    expect(region.textContent).toBe('No customers match.');

    typeCustomer('an');
    expect(region.textContent).toBe('Searching…');
    expect(customerOptions()).toHaveLength(0); // nothing left over from "zz"
    act(() => vi.advanceTimersByTime(300));
    searched('%an%');
    // The truncated state comes from this response: its one node is listed, and totalCount 21 > 1.
    expect(customerOptions().map((option) => option.textContent)).toEqual(['Ana Reyes555-0101 · ana@example.com']);
    expect(popup().textContent).toContain('More customers match. Type more of the name, phone or email to narrow the search.');
    expect(popup().textContent).not.toContain('No customers match.');
    expect(region.textContent).toBe('More customers match. Type more of the name, phone or email to narrow the search.');

    typeCustomer('ana');
    expect(region.textContent).toBe('Searching…');
    expect(customerOptions()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(300));
    searched('%ana%');
    expect(customerOptions()).toHaveLength(0);
    expect(popup().textContent).toContain('Unable to search customers.');
    expect(region.textContent).toBe('Unable to search customers.');

    typeCustomer('anab'); // the next search starts
    expect(region.textContent).toBe('Searching…');
    expect(popup().textContent).not.toContain('Unable to search customers.');
    typeCustomer('anabe'); // typing on while it loads: same node, same text, nothing re-announced
    expect(document.querySelector('#laundry-customer-status')).toBe(region);
    expect(region.textContent).toBe('Searching…');
    act(() => vi.advanceTimersByTime(300));
    searched('%anabe%'); // the next query is issued; it has no response, so it stays in flight
    expect(customerOptions()).toHaveLength(0);
    expect(popup().textContent).toContain('Searching…');
    expect(popup().textContent).not.toContain('Unable to search customers.');
    expect(region.textContent).toBe('Searching…');
    expect(document.querySelector('#laundry-customer-status')).toBe(region);
    expect(dialog()!.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(dialog()!.querySelector('[role="alert"]')).toBeNull();
  });


  it('never lets a result for an earlier text be chosen while the next search runs', async () => {
    start();
    openCreate();
    typeCustomer('ana');
    act(() => vi.advanceTimersByTime(300));
    expect(customerOptions()).toHaveLength(2);
    pressInCustomer('ArrowDown');
    typeCustomer('anaz'); // no response: stays in flight
    expect(customerOptions()).toHaveLength(0);
    act(() => vi.advanceTimersByTime(300));
    expect(customerOptions()).toHaveLength(0);
    expect(dialog()!.textContent).toContain('Searching…');
    expect(customerField().getAttribute('aria-activedescendant')).toBeNull();
    pressInCustomer('Enter');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([]);
    expect(document.querySelector('#laundry-customer-error')!.textContent).toBe('Select a customer.');
  });

  it('requires a customer: "Select a customer.", focus on the field, and no mutation', async () => {
    start();
    openCreate();
    await submitCreate();
    expect(nav.receiveCalls).toEqual([]);
    expect(document.querySelector('#laundry-customer-error')!.textContent).toBe('Select a customer.');
    expect(customerField().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(customerField());
  });

  // #160 M7 T5-c (#161): the guard is released after a submit that fails validation too.
  it('releases the submit guard after a validation failure: choosing a customer then submitting sends exactly one create', async () => {
    start();
    openCreate();
    await submitCreate();
    expect(nav.receiveCalls).toEqual([]);
    chooseCustomer();
    await submitCreate();
    expect(nav.receiveCalls).toEqual([{ customerId: 'c1', fulfillmentType: 'PICKUP', intakeMethod: 'DROP_OFF' }]);
  });

  it('clears the selection when the text changes after choosing', async () => {
    start();
    openCreate();
    chooseCustomer();
    expect(customerField().value).toBe('Ana Reyes');
    typeCustomer('Ana R');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([]);
    expect(document.querySelector('#laundry-customer-error')!.textContent).toBe('Select a customer.');
    typeCustomer('');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([]);
  });

  it('creates with the chosen customer and fulfillment, toasts, and opens the new order page', async () => {
    start('status=PAID');
    openCreate();
    expect(dialog()!.textContent).toContain('New laundry order');
    expect(document.querySelector<HTMLInputElement>('#laundry-fulfillment-PICKUP')!.checked).toBe(true);
    chooseCustomer();
    chooseDeliveryWithSavedReturn();
    await submitCreate();
    expect(nav.receiveCalls).toEqual([{ customerId: 'c1', fulfillmentType: 'DELIVERY', intakeMethod: 'DROP_OFF', returnDelivery: SAVED_RETURN }]);
    await act(async () => nav.resolveReceive('new-order'));
    expect(dialog()).toBeNull();
    expect(document.body.textContent).toContain('Laundry order created.');
    expect(nav.routerCalls).toEqual(['push /app/laundry/new-order']);
    expect(nav.refetchCalls).toBe(0);
    expect(nav.entries).toHaveLength(1);
    expect(nav.receiveCalls).toHaveLength(1);
  });

  it('sends one mutation for two submits fired in the same turn', async () => {
    start();
    openCreate();
    chooseCustomer();
    await submitCreate(2);
    expect(nav.receiveCalls).toHaveLength(1);
    expect(button('Creating…').disabled).toBe(true);
    await act(async () => nav.resolveReceive('new-order'));
    expect(nav.receiveCalls).toHaveLength(1);
  });

  it('stays open on failure with an alert, the fields intact, and submit re-enabled for a retry', async () => {
    start();
    openCreate();
    chooseCustomer();
    chooseDeliveryWithSavedReturn();
    await submitCreate();
    const focused = document.activeElement;
    await act(async () => nav.rejectReceive(new Error('Network down')));
    runFocusTimer();
    expect(document.activeElement).toBe(focused); // a generic failure does not move focus
    expect(dialog()).not.toBeNull();
    expect(dialog()!.querySelector('[role="alert"]')!.textContent).toBe('Unable to create laundry order.');
    expect(customerField().value).toBe('Ana Reyes');
    expect(document.querySelector<HTMLInputElement>('#laundry-fulfillment-DELIVERY')!.checked).toBe(true);
    expect(button('Create order').disabled).toBe(false);
    expect(url().get('detail')).toBeNull();
    await submitCreate();
    expect(nav.receiveCalls).toEqual([
      { customerId: 'c1', fulfillmentType: 'DELIVERY', intakeMethod: 'DROP_OFF', returnDelivery: SAVED_RETURN },
      { customerId: 'c1', fulfillmentType: 'DELIVERY', intakeMethod: 'DROP_OFF', returnDelivery: SAVED_RETURN },
    ]);
  });

  // Regression (#180, from #160 M7 T5-a): Escape or a backdrop click during a
  // pending create used to close the dialog, so a failure was silent.
  it('keeps the dialog open on Escape and a backdrop click while the create is pending, then shows the failure in it (#180)', async () => {
    const pressEscape = () =>
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }));
      });
    start();
    openCreate();
    chooseCustomer();
    await submitCreate();
    pressEscape();
    expect(dialog()).not.toBeNull();
    act(() => dialog()!.parentElement!.click());
    expect(dialog()).not.toBeNull();
    await act(async () => nav.rejectReceive(new Error('Network down')));
    runFocusTimer();
    expect(dialog()!.querySelector('[role="alert"]')!.textContent).toBe('Unable to create laundry order.');
    pressEscape();
    expect(dialog()).toBeNull();
    expect(nav.receiveCalls).toHaveLength(1);
  });

  it('shows a server field error on the customer field, re-enables submit, and clears it when a customer is chosen again', async () => {
    start();
    openCreate();
    chooseCustomer();
    await submitCreate();
    // The Apollo-shaped error normalize.test.ts pins (captured fixture), with customerId as the field.
    expect(document.activeElement).not.toBe(customerField()); // focus has to move there
    await act(async () =>
      nav.rejectReceive({
        graphQLErrors: [{ extensions: { originalError: { message: ['customerId must be a string'] } } }],
      }),
    );
    runFocusTimer();
    expect(document.querySelector('#laundry-customer-error')!.textContent).toBe('customerId must be a string');
    expect(customerField().getAttribute('aria-invalid')).toBe('true');
    // Error, hint and the selected line coexist in the description (§9.5.5).
    expect(customerField().getAttribute('aria-describedby')).toBe(
      'laundry-customer-hint laundry-customer-selection laundry-customer-error',
    );
    expect(document.activeElement).toBe(customerField());
    expect(dialog()!.querySelector('[role="alert"]')).toBeNull();
    expect(button('Create order').disabled).toBe(false);
    chooseCustomer();
    await act(async () => {}); // react-hook-form re-validates asynchronously
    expect(document.querySelector('#laundry-customer-error')).toBeNull();
  });

  it('shows a server fulfillment error on the fulfillment field, focuses the checked radio, clears it when fulfillment changes, and shows a later one again', async () => {
    const rejectFulfillment = (message: string) =>
      act(async () => nav.rejectReceive({ graphQLErrors: [{ extensions: { originalError: { message: [message] } } }] }));
    start();
    openCreate();
    chooseCustomer();
    await submitCreate();
    expect(document.activeElement).not.toBe(document.querySelector('#laundry-fulfillment-PICKUP'));
    await rejectFulfillment('fulfillmentType must be one of the following values: PICKUP, DELIVERY');
    runFocusTimer();
    const error = () => document.querySelector('#laundry-fulfillment-error');
    expect(error()!.textContent).toBe('fulfillmentType must be one of the following values: PICKUP, DELIVERY');
    expectFulfillmentDescribed(true);
    expect(document.activeElement).toBe(document.querySelector('#laundry-fulfillment-PICKUP'));
    expect(dialog()).not.toBeNull();
    expect(dialog()!.querySelector('[role="alert"]')).toBeNull();
    expect(button('Create order').disabled).toBe(false);
    // The checked radio fires no change; choosing the other one does.
    const pickup = () => document.querySelector<HTMLInputElement>('#laundry-fulfillment-PICKUP')!;
    const delivery = () => document.querySelector<HTMLInputElement>('#laundry-fulfillment-DELIVERY')!;
    act(() => delivery().click());
    chooseOption('laundry-return-delivery-property', 'p1');
    typeInto('laundry-return-delivery-fee', '80');
    await act(async () => {}); // react-hook-form re-validates asynchronously
    // Before the second submit: DELIVERY is the checked radio and the first error is gone.
    expect(delivery().checked).toBe(true);
    expect(pickup().checked).toBe(false);
    expect(error()).toBeNull();
    expectFulfillmentDescribed(false);
    // Focus starts elsewhere, so the assertion below can only pass if focus moves.
    act(() => customerField().focus());
    await submitCreate();
    await rejectFulfillment('fulfillmentType should not be empty');
    runFocusTimer();
    // The new error is applied, and focus followed the ref to the newly checked radio.
    expect(error()!.textContent).toBe('fulfillmentType should not be empty');
    expectFulfillmentDescribed(true);
    expect(delivery().checked).toBe(true);
    expect(document.activeElement).toBe(delivery());
    expect(document.activeElement).not.toBe(pickup());
    expect(nav.receiveCalls).toEqual([
      { customerId: 'c1', fulfillmentType: 'PICKUP', intakeMethod: 'DROP_OFF' },
      { customerId: 'c1', fulfillmentType: 'DELIVERY', intakeMethod: 'DROP_OFF', returnDelivery: SAVED_RETURN },
    ]);
  });

  it('focuses the customer field when both fields fail, whatever order the server lists them in, ignoring unknown fields', async () => {
    start();
    openCreate();
    chooseCustomer();
    await submitCreate();
    expect(document.activeElement).not.toBe(customerField()); // focus has to move there
    await act(async () =>
      nav.rejectReceive({
        graphQLErrors: [
          {
            extensions: {
              originalError: {
                // An unknown field first, then fulfillment, then customer: the reverse of form order.
                message: [
                  'notes must be a string',
                  'fulfillmentType must be one of the following values: PICKUP, DELIVERY',
                  'customerId must be a string',
                ],
              },
            },
          },
        ],
      }),
    );
    runFocusTimer();
    expect(document.querySelector('#laundry-customer-error')!.textContent).toBe('customerId must be a string');
    expect(document.querySelector('#laundry-fulfillment-error')!.textContent).toBe(
      'fulfillmentType must be one of the following values: PICKUP, DELIVERY',
    );
    expectFulfillmentDescribed(true);
    expect(document.activeElement).toBe(customerField());
    expect(dialog()!.textContent).not.toContain('notes must be a string'); // dropped by the normalizer
    expect(dialog()!.querySelector('[role="alert"]')).toBeNull(); // field errors, not the generic path
  });

  it('keeps the dialog open and asks to check the list when the create response names no order', async () => {
    start();
    openCreate();
    chooseCustomer();
    await submitCreate();
    await act(async () => nav.resolveReceiveWithoutId());
    expect(dialog()).not.toBeNull();
    expect(dialog()!.querySelector('[role="alert"]')!.textContent).toBe(
      'The order may have been created. Check the laundry list before trying again.',
    );
    expect(document.body.textContent).not.toContain('Laundry order created.');
    expect(url().get('detail')).toBeNull();
    expect(nav.receiveCalls).toHaveLength(1);
    expect(button('Create order').disabled).toBe(false);
  });

  it('resets customer, fulfillment and errors each time it opens', async () => {
    start();
    openCreate();
    await submitCreate(); // "Select a customer."
    chooseCustomer();
    act(() => document.querySelector<HTMLInputElement>('#laundry-fulfillment-DELIVERY')!.click());
    act(() => button('Cancel').click());
    expect(dialog()).toBeNull();
    openCreate();
    expect(customerField().value).toBe('');
    expect(document.querySelector<HTMLInputElement>('#laundry-fulfillment-PICKUP')!.checked).toBe(true);
    expect(document.querySelector<HTMLInputElement>('#laundry-intake-DROP_OFF')!.checked).toBe(true);
    expect(document.querySelector('#laundry-return-delivery-fee')).toBeNull();
    expect(document.querySelector('#laundry-customer-error')).toBeNull();
  });

  it('closes the list on the first Escape and the dialog on the next', () => {
    start();
    openCreate();
    typeCustomer('ana');
    act(() => vi.advanceTimersByTime(300));
    expect(customerField().getAttribute('aria-expanded')).toBe('true');
    pressInCustomer('Escape');
    expect(dialog()).not.toBeNull();
    expect(customerField().getAttribute('aria-expanded')).toBe('false');
    pressInCustomer('Escape');
    expect(dialog()).toBeNull();
  });

  it('lets a SCHEDULER create, offers a link to customers, and no customer form', async () => {
    nav.role = 'SCHEDULER';
    start();
    openCreate();
    const link = dialog()!.querySelector<HTMLAnchorElement>('a[href="/app/customers"]');
    expect(link?.textContent).toBe('Add a customer');
    expect(dialog()!.querySelectorAll('input:not([type="radio"])')).toHaveLength(1); // the customer search only
    expect(dialog()!.textContent).not.toContain('Full name');
    chooseCustomer();
    await submitCreate();
    expect(nav.receiveCalls).toEqual([{ customerId: 'c1', fulfillmentType: 'PICKUP', intakeMethod: 'DROP_OFF' }]);
  });

  // #42 Task 13 (spec §4.13): how the laundry reaches the shop, and the leg blocks.
  it('asks how the laundry reaches the shop, Drop-off by default, and says the choice is fixed', () => {
    start();
    openCreate();
    const intake = document.querySelector('#laundry-intake-DROP_OFF')!.closest('fieldset')!;
    expect(intake.querySelector('legend')!.textContent).toBe('How does the laundry reach us?');
    expect(intake.textContent).toContain('This choice is fixed at intake.');
    expect(document.querySelector<HTMLInputElement>('#laundry-intake-DROP_OFF')!.checked).toBe(true);
    expect(document.querySelector<HTMLInputElement>('#laundry-intake-COLLECTION')!.checked).toBe(false);
    // The intake choice comes before fulfillment.
    const fieldsets = [...dialog()!.querySelectorAll('fieldset')];
    expect(fieldsets.indexOf(intake)).toBeLessThan(
      fieldsets.indexOf(document.querySelector('#laundry-fulfillment-PICKUP')!.closest('fieldset')!),
    );
  });

  it('reveals the collection block for Staff collection and the return block for Delivery, with "Same address as collection" only when both apply', () => {
    start();
    openCreate();
    expect(document.querySelector('#laundry-collection-fee')).toBeNull();
    expect(document.querySelector('#laundry-return-delivery-fee')).toBeNull();
    click('laundry-intake-COLLECTION');
    expect(document.querySelector('#laundry-collection-fee')).not.toBeNull();
    const collection = document.querySelector('#laundry-collection-fee')!.closest('fieldset[data-leg]')!;
    expect(collection.querySelector('legend')!.textContent).toBe('Collection');
    expect(collection.textContent).toContain('Date and time (Manila time)');
    expect(collection.textContent).toContain('Enter 0 for no charge.');
    expect(document.querySelector('#laundry-return-delivery-fee')).toBeNull();
    click('laundry-fulfillment-DELIVERY');
    const returnBlock = document.querySelector('#laundry-return-delivery-fee')!.closest('fieldset[data-leg]')!;
    expect(returnBlock.querySelector('legend')!.textContent).toBe('Return delivery');
    expect(returnBlock.textContent).toContain('Same address as collection');
    // The old "delivery does not schedule a route" note is gone.
    expect(dialog()!.textContent).not.toContain('route');
    click('laundry-intake-DROP_OFF');
    expect(document.querySelector('#laundry-collection-fee')).toBeNull();
    expect(document.querySelector('#laundry-return-delivery-same-as-collection')).toBeNull();
    expect(document.querySelector('#laundry-return-delivery-fee')).not.toBeNull();
  });

  it('creates a staff collection with a return delivery: saved address, fee, Manila time and staff, and the same address for the return', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    // The saved addresses are the chosen customer's, 100 at most; staff are loaded for a role that may assign.
    expect(nav.propertyQueries.at(-1)).toMatchObject({ skip: false, variables: { customerId: 'c1', paging: { limit: 100 } } });
    expect(nav.staffQueries.at(-1)).toMatchObject({ skip: false });
    const property = document.querySelector<HTMLSelectElement>('#laundry-collection-property')!;
    expect([...property.options].map((option) => option.textContent)).toEqual([
      'Choose a saved address',
      'Home — 12 Mabini St',
    ]);
    chooseOption('laundry-collection-property', 'p1');
    typeInto('laundry-collection-fee', '150.50');
    typeInto('laundry-collection-scheduled-at', '2026-12-12T23:30');
    const staff = document.querySelector<HTMLSelectElement>('#laundry-collection-staff')!;
    expect([...staff.options].map((option) => option.textContent)).toEqual(['Unassigned', 'rider@example.com']);
    chooseOption('laundry-collection-staff', 's1');
    click('laundry-fulfillment-DELIVERY');
    click('laundry-return-delivery-same-as-collection');
    // The return block keeps its own fee, time and staff, but no address fields.
    expect(document.querySelector('#laundry-return-delivery-property')).toBeNull();
    expect(document.querySelector('#laundry-return-delivery-source-typed')).toBeNull();
    typeInto('laundry-return-delivery-fee', '0');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([
      {
        customerId: 'c1',
        collection: {
          assignedStaffId: 's1',
          propertyId: 'p1',
          feeMinorUnits: 15050,
          scheduledAt: '2026-12-12T23:30:00+08:00',
        },
        fulfillmentType: 'DELIVERY',
        intakeMethod: 'COLLECTION',
        returnDelivery: { feeMinorUnits: 0, propertyId: 'p1' },
      },
    ]);
  });

  it('sends a typed address when "Enter an address" is chosen', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    expect(document.querySelector('#laundry-collection-city')).toBeNull();
    click('laundry-collection-source-typed');
    expect(document.querySelector('#laundry-collection-property')).toBeNull();
    typeInto('laundry-collection-addressLabel', 'Office');
    typeInto('laundry-collection-addressLine1', '5 Ayala Ave');
    typeInto('laundry-collection-city', 'Makati');
    typeInto('laundry-collection-region', 'Metro Manila');
    typeInto('laundry-collection-postalCode', '1226');
    typeInto('laundry-collection-accessNotes', 'Lobby guard');
    typeInto('laundry-collection-fee', '0');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([
      {
        customerId: 'c1',
        collection: {
          address: {
            accessNotes: 'Lobby guard',
            addressLabel: 'Office',
            addressLine1: '5 Ayala Ave',
            city: 'Makati',
            postalCode: '1226',
            region: 'Metro Manila',
          },
          feeMinorUnits: 0,
        },
        fulfillmentType: 'PICKUP',
        intakeMethod: 'COLLECTION',
      },
    ]);
  });

  it('shows leg validation on each field, focuses the first, and sends nothing', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    click('laundry-collection-source-typed');
    typeInto('laundry-collection-city', 'a'.repeat(101));
    typeInto('laundry-collection-scheduled-at', '2026-02-31T10:00');
    await submitCreate();
    runFocusTimer();
    expect(nav.receiveCalls).toEqual([]);
    expect(fieldError('laundry-collection-addressLabel')).toBe('Enter a label.');
    expect(fieldError('laundry-collection-city')).toBe('Use 100 characters or fewer.');
    expect(fieldError('laundry-collection-fee')).toBe('Enter a fee (0 for free).');
    const fee = document.querySelector('#laundry-collection-fee')!;
    expect(fee.getAttribute('aria-invalid')).toBe('true');
    expect(fee.getAttribute('aria-describedby')).toBe('laundry-collection-fee-help laundry-collection-fee-error');
    expect(document.activeElement).toBe(document.querySelector('#laundry-collection-addressLabel'));
    click('laundry-collection-source-saved');
    await submitCreate();
    expect(fieldError('laundry-collection-property')).toBe('Choose a saved address.');
    expect(nav.receiveCalls).toEqual([]);
  });

  it('tells the user only the first 100 saved addresses are listed, and describes the picker with it', () => {
    nav.hasNextPage = true;
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    const notice = document.querySelector('#laundry-collection-property-truncated')!;
    expect(notice.textContent).toBe('Only the first 100 saved addresses are listed. To use another, choose “Enter an address” and type it in.');
    expect(document.querySelector('#laundry-collection-property')!.getAttribute('aria-describedby')!.split(' ')).toContain(notice.id);
  });

  it('shows no truncation notice when every saved address is listed', () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    expect(document.querySelector('#laundry-collection-property')).not.toBeNull();
    expect(document.querySelector('#laundry-collection-property-truncated')).toBeNull();
    expect(document.querySelector('#laundry-collection-property')!.getAttribute('aria-describedby')).not.toContain('truncated');
  });

  it('says so when the customer has no saved addresses, and asks for a customer first', () => {
    nav.properties = {};
    start();
    openCreate();
    click('laundry-intake-COLLECTION');
    const block = () => document.querySelector('#laundry-collection-fee')!.closest('fieldset[data-leg]')!;
    expect(block().textContent).toContain('Select a customer to see saved addresses.');
    expect(nav.propertyQueries.at(-1)).toMatchObject({ skip: true });
    chooseCustomer();
    expect(block().textContent).toContain('This customer has no saved addresses. Enter an address instead.');
    expect(document.querySelector('#laundry-collection-property')).toBeNull();
  });

  // Task 13 review: with no saved address to pick, a saved-address error must
  // be focused, associated with a control, and not ask for a saved address.
  it.each([
    ['none saved', 'ready', 'This customer has no saved addresses. Enter an address instead.'],
    ['a failed read', 'error', 'Unable to load saved addresses.'],
    ['a read in flight', 'loading', 'Loading saved addresses…'],
  ] as const)(
    'with %s, a submit focuses "Enter an address", described by the status and an error that says how to go on',
    async (_case, mode, status) => {
      nav.properties = {};
      nav.propertiesMode = mode;
      start();
      openCreate();
      chooseCustomer();
      click('laundry-intake-COLLECTION');
      typeInto('laundry-collection-fee', '0');
      const typed = () => document.querySelector<HTMLInputElement>('#laundry-collection-source-typed')!;
      expect(typed().getAttribute('aria-describedby')).toBe('laundry-collection-property-status');
      expect(document.querySelector('#laundry-collection-property-status')!.textContent).toBe(status);
      expect(document.activeElement).not.toBe(typed());
      await submitCreate();
      expect(nav.receiveCalls).toEqual([]);
      expect(document.activeElement).toBe(typed());
      expect(typed().getAttribute('aria-describedby')).toBe(
        'laundry-collection-property-status laundry-collection-property-error',
      );
      expect(fieldError('laundry-collection-property')).toBe(
        'No saved address is chosen. Select “Enter an address” to type one.',
      );
      const block = document.querySelector('#laundry-collection-fee')!.closest('fieldset[data-leg]')!;
      expect(block.textContent).not.toContain('Choose a saved address.');
      // Following the error: the typed fields replace it, and the radio is no longer described by it.
      click('laundry-collection-source-typed');
      expect(typed().getAttribute('aria-describedby')).toBeNull();
      expect(document.querySelector('#laundry-collection-property-error')).toBeNull();
      expect(document.querySelector('#laundry-collection-addressLabel')).not.toBeNull();
    },
  );

  // #272 spec §6.2 item 5 (retires #42 deviation D8): the fields scroll in
  // FormDialog's own region under the shared Modal cap; the failure alert is
  // FormDialog's pinned message, outside the region and next to the buttons.
  // jsdom has no layout, so the structure is asserted.
  it('scrolls every field in the shared dialog region, with the alert pinned beside the buttons', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    click('laundry-fulfillment-DELIVERY');
    expect(dialog()!.querySelector('[data-intake-fields]')).toBeNull();
    expect(dialog()!.querySelector('[class*="14rem"]')).toBeNull();
    const regions = dialog()!.querySelectorAll<HTMLElement>('[data-dialog-scroll]');
    expect(regions).toHaveLength(1);
    const region = regions[0];
    for (const id of [
      'laundry-customer',
      'laundry-intake-COLLECTION',
      'laundry-collection-fee',
      'laundry-fulfillment-DELIVERY',
      'laundry-return-delivery-fee',
      'laundry-return-delivery-staff',
    ]) {
      expect(region.contains(document.getElementById(id))).toBe(true);
    }
    expect(region.contains(button('Create order'))).toBe(false);
    expect(region.contains(button('Cancel'))).toBe(false);
    typeInto('laundry-collection-fee', '0');
    typeInto('laundry-return-delivery-fee', '0');
    chooseOption('laundry-collection-property', 'p1');
    chooseOption('laundry-return-delivery-property', 'p1');
    await submitCreate();
    await act(async () => nav.rejectReceive(new Error('Network down')));
    const alert = dialog()!.querySelector('[role="alert"]')!;
    expect(alert.textContent).toBe('Unable to create laundry order.');
    expect(region.contains(alert)).toBe(false);
    expect(alert.closest('[data-dialog-message]')).not.toBeNull();
  });

  // Browser check BUG-2: a long staff email must not push a leg past the dialog's edge.
  it('lets leg blocks and their controls shrink to the dialog width, and sends the full staff id', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    const block = document.querySelector('#laundry-collection-fee')!.closest('fieldset[data-leg]')!;
    expect(block.classList).toContain('min-w-0');
    for (const id of ['laundry-collection-staff', 'laundry-collection-property', 'laundry-collection-fee']) {
      const control = document.getElementById(id)!;
      expect(control.classList).toContain('w-full');
      expect(control.classList).toContain('min-w-0');
    }
    chooseOption('laundry-collection-property', 'p1');
    chooseOption('laundry-collection-staff', 's1');
    typeInto('laundry-collection-fee', '0');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([
      {
        customerId: 'c1',
        collection: { assignedStaffId: 's1', propertyId: 'p1', feeMinorUnits: 0 },
        fulfillmentType: 'PICKUP',
        intakeMethod: 'COLLECTION',
      },
    ]);
  });

  it('hides the staff picker from CUSTOMER_SUPPORT and skips the staff read, but lets them book a time', async () => {
    nav.role = 'CUSTOMER_SUPPORT';
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    expect(document.querySelector('#laundry-collection-staff')).toBeNull();
    expect(nav.staffQueries.length).toBeGreaterThan(0);
    expect(nav.staffQueries.every((options) => options.skip === true)).toBe(true);
    chooseOption('laundry-collection-property', 'p1');
    typeInto('laundry-collection-fee', '0');
    typeInto('laundry-collection-scheduled-at', '2026-12-13T08:00');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([
      {
        customerId: 'c1',
        collection: { feeMinorUnits: 0, propertyId: 'p1', scheduledAt: '2026-12-13T08:00:00+08:00' },
        fulfillmentType: 'PICKUP',
        intakeMethod: 'COLLECTION',
      },
    ]);
  });

  it('shows a server 400 that names a leg field on that field and focuses it', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    click('laundry-collection-source-typed');
    typeInto('laundry-collection-addressLabel', 'Home');
    typeInto('laundry-collection-addressLine1', '12 Mabini St');
    typeInto('laundry-collection-city', 'Makati');
    typeInto('laundry-collection-region', 'Metro Manila');
    typeInto('laundry-collection-postalCode', '1200');
    typeInto('laundry-collection-fee', '50');
    await submitCreate();
    expect(nav.receiveCalls).toHaveLength(1);
    await act(async () =>
      nav.rejectReceive({
        graphQLErrors: [
          {
            extensions: {
              originalError: {
                message: [
                  'collection.feeMinorUnits must not be greater than 2147483647',
                  'collection.address.city must be shorter than or equal to 100 characters',
                ],
              },
            },
          },
        ],
      }),
    );
    runFocusTimer();
    expect(fieldError('laundry-collection-city')).toBe('collection.address.city must be shorter than or equal to 100 characters');
    expect(fieldError('laundry-collection-fee')).toBe('collection.feeMinorUnits must not be greater than 2147483647');
    // The address comes before the fee in the form.
    expect(document.activeElement).toBe(document.querySelector('#laundry-collection-city'));
    expect(dialog()!.querySelector('[role="alert"]')).toBeNull();
    expect(button('Create order').disabled).toBe(false);
  });

  it('shows the server message with the failure when it names no form field (a saved address the server refuses)', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    chooseOption('laundry-collection-property', 'p1');
    typeInto('laundry-collection-fee', '0');
    await submitCreate();
    await act(async () =>
      nav.rejectReceive({
        graphQLErrors: [
          { extensions: { originalError: { message: 'Saved address field city is not valid for delivery: required' } } },
        ],
      }),
    );
    expect(dialog()!.querySelector('[role="alert"]')!.textContent).toBe(
      'Unable to create laundry order. Saved address field city is not valid for delivery: required',
    );
  });

  it('clears a chosen saved address when the customer changes', async () => {
    nav.customerResults['%zz%'] = { nodes: [{ ...ANA, id: 'c9', fullName: 'Zz Cruz' }] };
    nav.properties.c9 = [{ id: 'p9', label: 'Shop', addressLine1: '1 Rizal Ave' }];
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    chooseOption('laundry-collection-property', 'p1');
    chooseCustomer('zz');
    expect(document.querySelector<HTMLSelectElement>('#laundry-collection-property')!.value).toBe('');
    typeInto('laundry-collection-fee', '0');
    await submitCreate();
    expect(nav.receiveCalls).toEqual([]);
    expect(fieldError('laundry-collection-property')).toBe('Choose a saved address.');
  });
});

// #281: after a server rejection every field error is shown first, and focus
// moves to the first rejected field 100 ms later (spec §6.1).
describe('/app/laundry intake dialog after a server rejection (#281)', () => {
  const CUSTOMER_MESSAGE = 'customerId must be a string';
  const FULFILLMENT_MESSAGE = 'fulfillmentType must be one of the following values: PICKUP, DELIVERY';
  const CITY_MESSAGE = 'collection.address.city must be shorter than or equal to 100 characters';
  const FEE_MESSAGE = 'collection.feeMinorUnits must not be greater than 2147483647';
  const byId = (id: string) => document.getElementById(id)!;
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  // Rejects the pending create; the errors are on the page when it resolves, and the wait has begun.
  async function reject(...message: string[]) {
    await act(async () => nav.rejectReceive({ graphQLErrors: [{ extensions: { originalError: { message } } }] }));
  }

  function openWithCustomer() {
    start();
    openCreate();
    chooseCustomer();
  }

  // A staff collection with a typed address, valid on the client.
  function openWithTypedCollection() {
    openWithCustomer();
    click('laundry-intake-COLLECTION');
    click('laundry-collection-source-typed');
    typeInto('laundry-collection-addressLabel', 'Home');
    typeInto('laundry-collection-addressLine1', '12 Mabini St');
    typeInto('laundry-collection-city', 'Makati');
    typeInto('laundry-collection-region', 'Metro Manila');
    typeInto('laundry-collection-postalCode', '1200');
    typeInto('laundry-collection-fee', '50');
  }

  // jsdom has no layout. This gives the scroll region a 200 px viewport over
  // 2000 px of content and each listed element a box, as [top, height] in
  // the content, that moves with the region's scroll position.
  function layOut(boxes: Record<string, [top: number, height: number]>, scrollTop = 0) {
    const region = dialog()!.querySelector<HTMLElement>('[data-dialog-scroll]')!;
    const rect = (top: number, height: number) => ({ bottom: top + height, height, top }) as DOMRect;
    Object.defineProperty(region, 'clientHeight', { configurable: true, value: 200 });
    Object.defineProperty(region, 'scrollHeight', { configurable: true, value: 2000 });
    region.getBoundingClientRect = () => rect(50, 200);
    region.style.setProperty('scroll-padding-top', '4px');
    region.style.setProperty('scroll-padding-bottom', '4px');
    region.scrollTop = scrollTop;
    const scrollTo = vi.fn((options: ScrollToOptions) => {
      region.scrollTop = options.top!;
    });
    region.scrollTo = scrollTo as unknown as typeof region.scrollTo;
    for (const [id, [top, height]] of Object.entries(boxes)) {
      byId(id).getBoundingClientRect = () => rect(50 + top - region.scrollTop, height);
    }
    return { region, scrollTo };
  }

  it.each([
    ['the customer', openWithCustomer, CUSTOMER_MESSAGE, 'laundry-customer', 'laundry-customer-error'],
    ['the fulfillment choice', openWithCustomer, FULFILLMENT_MESSAGE, 'laundry-fulfillment-PICKUP', 'laundry-fulfillment-error'],
    ['a leg field', openWithTypedCollection, CITY_MESSAGE, 'laundry-collection-city', 'laundry-collection-city-error'],
  ])('T1: shows the error on %s, then focuses it 100 ms later and not before', async (_case, open, message, targetId, errorId) => {
    open();
    await submitCreate();
    expect(document.activeElement).not.toBe(byId(targetId));
    await reject(message);
    expect(byId(errorId).textContent).toBe(message);
    expect(byId(targetId).getAttribute('aria-describedby')).toContain(errorId);
    expect(byId(targetId).getAttribute('aria-invalid')).toBe('true');
    wait(99);
    expect(document.activeElement).not.toBe(byId(targetId));
    wait(1);
    expect(document.activeElement).toBe(byId(targetId));
  });

  it('T2: shows every error while focus has still not moved, then focuses the first in form order', async () => {
    openWithTypedCollection();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE, FEE_MESSAGE, CITY_MESSAGE);
    wait(99);
    expect(byId('laundry-fulfillment-error').textContent).toBe(FULFILLMENT_MESSAGE);
    expect(byId('laundry-collection-fee-error').textContent).toBe(FEE_MESSAGE);
    expect(byId('laundry-collection-city-error').textContent).toBe(CITY_MESSAGE);
    expect(document.activeElement).not.toBe(byId('laundry-collection-city'));
    wait(1);
    expect(document.activeElement).toBe(byId('laundry-collection-city'));
  });

  it('T3: closing the dialog during the wait drops the move, so a reopened dialog keeps its own focus', async () => {
    openWithCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(50);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }));
    });
    expect(dialog()).toBeNull();
    openCreate();
    const initial = document.activeElement;
    expect(dialog()!.contains(initial)).toBe(true);
    wait(1000);
    expect(document.activeElement).toBe(initial);
  });

  it('T4: submitting again during the wait drops the move while the new request runs', async () => {
    openWithCustomer();
    act(() => byId('laundry-intake-DROP_OFF').focus());
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(50);
    await submitCreate();
    expect(nav.receiveCalls).toHaveLength(2);
    wait(1000);
    expect(document.activeElement).toBe(byId('laundry-intake-DROP_OFF'));
  });

  it('T4: submitting again during the wait drops the move when client validation stops the new submission', async () => {
    openWithCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(50);
    typeCustomer('An'); // drops the chosen customer, without moving focus
    await submitCreate();
    expect(nav.receiveCalls).toHaveLength(1);
    expect(document.activeElement).toBe(customerField());
    wait(1000);
    expect(document.activeElement).toBe(customerField());
  });

  it('T4: a second rejection gets its own full wait', async () => {
    openWithCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(60);
    await submitCreate();
    await reject(CUSTOMER_MESSAGE);
    wait(99);
    expect(document.activeElement).not.toBe(byId('laundry-fulfillment-PICKUP'));
    expect(document.activeElement).not.toBe(customerField());
    wait(1);
    expect(document.activeElement).toBe(customerField());
  });

  it.each([
    ['a field', () => customerField()],
    ['the Cancel button', () => button('Cancel')],
  ])('T5: moving focus to %s during the wait drops the move and keeps the error', async (_case, control) => {
    openWithCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    const { scrollTo } = layOut({ 'laundry-fulfillment-PICKUP': [900, 13], 'laundry-fulfillment-error': [980, 20] });
    wait(50);
    act(() => control().focus());
    wait(1000);
    expect(document.activeElement).toBe(control());
    expect(scrollTo).not.toHaveBeenCalled();
    expect(byId('laundry-fulfillment-error').textContent).toBe(FULFILLMENT_MESSAGE);
    expectFulfillmentDescribed(true);
  });

  it('T5: choosing the other radio during the wait keeps focus there and clears its error as before', async () => {
    openWithCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(50);
    act(() => byId('laundry-fulfillment-DELIVERY').focus());
    click('laundry-fulfillment-DELIVERY');
    await act(async () => {}); // react-hook-form re-validates asynchronously
    wait(1000);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-DELIVERY'));
    expectFulfillmentDescribed(false);
  });

  it('T6: moving focus away and back during the wait still drops the move', async () => {
    openWithCustomer();
    act(() => byId('laundry-intake-DROP_OFF').focus());
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(30);
    act(() => customerField().focus());
    act(() => byId('laundry-intake-DROP_OFF').focus());
    wait(1000);
    expect(document.activeElement).toBe(byId('laundry-intake-DROP_OFF'));
  });

  // Rejects the fulfillment field and lays it out from `scrollTop`. Focus
  // scrolls the region to `nativeScroll` first, as Chrome does: it centers a
  // control that is out of view, which is further than needed.
  async function rejectLaidOut(target: [number, number], error: [number, number], scrollTop: number, nativeScroll: number) {
    openWithCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    const layout = layOut({ 'laundry-fulfillment-PICKUP': target, 'laundry-fulfillment-error': error }, scrollTop);
    const radio = byId('laundry-fulfillment-PICKUP');
    const focus = radio.focus.bind(radio);
    radio.focus = () => {
      focus();
      layout.region.scrollTop = nativeScroll;
    };
    return layout;
  }

  it('T7: scrolls once, instantly, and only after focus has moved', async () => {
    const { region, scrollTo } = await rejectLaidOut([900, 13], [980, 20], 0, 806);
    const focusedAtScroll: (Element | null)[] = [];
    const scroll = scrollTo.getMockImplementation()!;
    scrollTo.mockImplementation((options) => {
      focusedAtScroll.push(document.activeElement);
      scroll(options);
    });
    wait(99);
    expect(scrollTo).not.toHaveBeenCalled();
    wait(1000);
    expect(focusedAtScroll).toEqual([byId('laundry-fulfillment-PICKUP')]);
    expect(scrollTo).toHaveBeenCalledWith({ behavior: 'instant', top: region.scrollTop });
  });

  // The error's own edge decides below (no margin); the target keeps the
  // region's 4 px scroll padding.
  it.each([
    ['both are below the view', 0, 806, 800],
    ['both are above the view', 1500, 806, 896],
    ['only the error is out of view', 750, 750, 800],
  ])('T8: scrolls the least that shows the field and its whole error when %s', async (_case, from, native, expected) => {
    const { region } = await rejectLaidOut([900, 13], [980, 20], from, native);
    wait(100);
    expect(region.scrollTop).toBe(expected);
  });

  it.each([
    ['from above', 0, 806],
    ['with the field already in view', 880, 880],
  ])('T9: puts the field at the top edge when it and its error do not both fit, %s', async (_case, from, native) => {
    const { region } = await rejectLaidOut([900, 13], [1100, 40], from, native);
    wait(100);
    expect(region.scrollTop).toBe(896);
  });

  it('T10: shows the field alone when no visible error describes it, and scrolls nothing else', async () => {
    openWithCustomer();
    click('laundry-intake-COLLECTION');
    chooseOption('laundry-collection-property', 'p1');
    typeInto('laundry-collection-fee', '0');
    await submitCreate();
    click('laundry-collection-source-typed'); // while the request runs
    await reject('collection.propertyId must be a UUID');
    const { region, scrollTo } = layOut({ 'laundry-collection-source-typed': [900, 13] });
    wait(100);
    expect(document.activeElement).toBe(byId('laundry-collection-source-typed'));
    expect(document.activeElement!.getAttribute('aria-describedby')).toBeNull();
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(region.scrollTop).toBe(717);
    for (let outer = region.parentElement; outer; outer = outer.parentElement) expect(outer.scrollTop).toBe(0);
  });

  // Characterization tests: behavior the change must keep. T17 (both radios
  // invalid and described while the error shows, neither after the choice
  // changes) is the fulfillment test in the block above.
  it('T11: focus the user moved while the request was running still ends on the rejected field', async () => {
    openWithCustomer();
    await submitCreate();
    act(() => byId('laundry-intake-DROP_OFF').focus());
    await reject(FULFILLMENT_MESSAGE);
    expect(document.activeElement).toBe(byId('laundry-intake-DROP_OFF'));
    wait(100);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-PICKUP'));
  });

  // Focus starts on a control: focusing the panel again would fire no event.
  it.each([
    ['on the dialog panel', () => dialog()!.focus(), () => dialog()],
    ['nowhere', () => (document.activeElement as HTMLElement).blur(), () => document.body],
  ])('T12: focus landing %s during the wait does not drop the move', async (_case, leave, expected) => {
    openWithCustomer();
    act(() => customerField().focus());
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    expect(document.activeElement).toBe(customerField());
    wait(50);
    act(leave);
    expect(document.activeElement).toBe(expected());
    wait(50);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-PICKUP'));
  });

  it('T13: focus returning to the control that had it, as after a window switch, does not drop the move', async () => {
    openWithCustomer();
    act(() => customerField().focus());
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(50);
    // The browser fires this on the focused element when its window is active again.
    act(() => customerField().dispatchEvent(new FocusEvent('focusin', { bubbles: true })));
    wait(50);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-PICKUP'));
  });

  // Focus leaves the target before the end, or a dropped move would look the same.
  it('T13: focus on the rejected field itself does not drop the move', async () => {
    openWithCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(50);
    act(() => byId('laundry-fulfillment-PICKUP').focus());
    act(() => dialog()!.focus());
    wait(49);
    expect(document.activeElement).toBe(dialog());
    wait(1);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-PICKUP'));
  });

  it('T14: client validation still focuses at once and asks for no scroll', async () => {
    start();
    openCreate();
    act(() => byId('laundry-intake-DROP_OFF').focus());
    const { region, scrollTo } = layOut({ 'laundry-customer': [900, 38] });
    await submitCreate();
    expect(byId('laundry-customer-error').textContent).toBe('Select a customer.');
    expect(document.activeElement).toBe(customerField());
    wait(1000);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(region.scrollTop).toBe(0);
  });

  it.each([
    ['well inside the view', 850],
    ['1 px inside its bottom edge', 801],
  ])('T18: does not scroll when the field and its whole error are already visible, the error %s', async (_case, from) => {
    const { region, scrollTo } = await rejectLaidOut([900, 13], [980, 20], from, from);
    wait(100);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-PICKUP'));
    expect(scrollTo).not.toHaveBeenCalled();
    expect(region.scrollTop).toBe(from);
  });

  it('T15: a failure that names no field moves no focus, then or later', async () => {
    openWithCustomer();
    act(() => byId('laundry-fulfillment-PICKUP').focus());
    await submitCreate();
    await act(async () => nav.rejectReceive(new Error('Network down')));
    expect(dialog()!.querySelector('[role="alert"]')!.textContent).toBe('Unable to create laundry order.');
    wait(1000);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-PICKUP'));
  });

  it('T16: no field error is in a live region', async () => {
    openWithTypedCollection();
    await submitCreate();
    await reject(CUSTOMER_MESSAGE, 'intakeMethod should not be empty', FULFILLMENT_MESSAGE, CITY_MESSAGE, FEE_MESSAGE);
    wait(100);
    for (const id of ['customer', 'intake', 'fulfillment', 'collection-city', 'collection-fee']) {
      const error = byId(`laundry-${id}-error`);
      expect(error.textContent).not.toBe('');
      expect(error.closest('[role="alert"], [role="status"], [role="log"], [aria-live]')).toBeNull();
    }
    expect(dialog()!.querySelector('[role="alert"]')).toBeNull();
  });

  // The page rebuilds the dialog each time it opens. These hold for a caller
  // that keeps one instance and only toggles `open`.
  function showDialog(open: boolean) {
    act(() =>
      root.render(
        <ToastProvider>
          <CreateLaundryOrderDialog
            open={open}
            onClose={() => {}}
            onCreated={() => {}}
            role="TENANT_OWNER"
            showAddCustomerLink={false}
          />
        </ToastProvider>,
      ),
    );
  }

  it.each([
    ['after the move was made', 100],
    ['during the wait', 50],
  ])('T19: a dialog closed %s and reopened without a rebuild does not repeat the move', async (_case, before) => {
    showDialog(true);
    chooseCustomer();
    await submitCreate();
    await reject(FULFILLMENT_MESSAGE);
    wait(before);
    showDialog(false);
    wait(1000);
    showDialog(true);
    const initial = document.activeElement;
    expect(initial).not.toBe(byId('laundry-fulfillment-PICKUP'));
    wait(1000);
    expect(document.activeElement).toBe(initial);
  });

  it('T20: a rejection that arrives while the dialog is closed moves no focus, then or after it reopens', async () => {
    showDialog(true);
    chooseCustomer();
    await submitCreate();
    showDialog(false);
    const added = vi.spyOn(document, 'addEventListener');
    await reject(FULFILLMENT_MESSAGE);
    expect(added.mock.calls.filter(([type]) => type === 'focusin')).toEqual([]);
    const focused = document.activeElement;
    wait(1000);
    expect(document.activeElement).toBe(focused);
    showDialog(true);
    const initial = document.activeElement;
    expect(initial).not.toBe(byId('laundry-fulfillment-PICKUP'));
    wait(1000);
    expect(document.activeElement).toBe(initial);
  });

  it('T21: does not scroll a region whose content does not overflow', async () => {
    const { region, scrollTo } = await rejectLaidOut([900, 13], [980, 20], 0, 0);
    Object.defineProperty(region, 'scrollHeight', { configurable: true, value: 200 });
    wait(100);
    expect(document.activeElement).toBe(byId('laundry-fulfillment-PICKUP'));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it.each([
    ['the error ends below the view', 0, 806, 801],
    ['the field starts above the view', 1500, 806, 896],
  ])('T22: rounds a fractional distance so that nothing stays cut off when %s', async (_case, from, native, expected) => {
    const { region } = await rejectLaidOut([900.6, 13], [980.3, 20], from, native);
    wait(100);
    expect(region.scrollTop).toBe(expected);
  });

  it('T23: stops watching focus once the move is made', async () => {
    openWithCustomer();
    await submitCreate();
    const added = vi.spyOn(document, 'addEventListener');
    const removed = vi.spyOn(document, 'removeEventListener');
    const watchers = (spy: { mock: { calls: unknown[][] } }) =>
      spy.mock.calls.filter(([type]) => type === 'focusin').map(([, listener]) => listener);
    await reject(FULFILLMENT_MESSAGE);
    expect(watchers(added)).toHaveLength(1);
    expect(watchers(removed)).toEqual([]);
    wait(100);
    expect(watchers(removed)).toEqual(watchers(added));
  });

  // A mutation observer runs right after the commit that shows the error, and
  // before React's passive effects when `act` is not flushing them.
  it('T24: is already watching focus when the errors appear on the page', async () => {
    openWithCustomer();
    await submitCreate();
    const added = vi.spyOn(document, 'addEventListener');
    const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
    let watching: boolean | undefined;
    const observer = new MutationObserver(() => {
      if (watching !== undefined || !document.getElementById('laundry-fulfillment-error')) return;
      watching = added.mock.calls.some(([type]) => type === 'focusin');
    });
    observer.observe(document.body, { childList: true, subtree: true });
    vi.useRealTimers();
    environment.IS_REACT_ACT_ENVIRONMENT = false;
    try {
      nav.rejectReceive({ graphQLErrors: [{ extensions: { originalError: { message: [FULFILLMENT_MESSAGE] } } }] });
      await vi.waitFor(() => expect(watching).toBeDefined());
    } finally {
      observer.disconnect();
      environment.IS_REACT_ACT_ENVIRONMENT = true;
    }
    expect(watching).toBe(true);
  });
});
