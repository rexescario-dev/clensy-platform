// @vitest-environment jsdom
import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from '@apollo/client';
import type { Role } from '@clensy/client';
import { act, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real `/app/reports` page, URL-state hook and generated query hooks on
// real Apollo; only the network and the router are stand-ins. So these tests
// see what Apollo really returns while a range or a page loads (#43 spec
// §4.11; plan W5 to W7).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Router state follows `window.location` on a native write and on
// Back/Forward, as in Next.js.
const nav = vi.hoisted(() => ({ listeners: new Set<() => void>() }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/reports',
  useRouter: () => ({ push: () => {}, replace: () => {} }),
  useSearchParams: () => {
    const query = useSyncExternalStore(
      (listener) => {
        nav.listeners.add(listener);
        return () => nav.listeners.delete(listener);
      },
      () => window.location.search,
    );
    return new URLSearchParams(query);
  },
}));

const { default: ReportsPage } = await import('../app/app/reports/page');

type Variables = Record<string, unknown> & { paging?: { limit: number; offset: number } };
// A promise answers when the test resolves it.
type Answer = Promise<Record<string, unknown>> | Record<string, unknown> | 'error' | 'pending';
type Responder = (variables: Variables) => Answer;

const OPERATIONS = [
  'LaundryPeriodSummary',
  'LaundryPaymentReport',
  'LaundryReceivablesReport',
  'LaundryServiceUsageReport',
  'LaundryPromotionUsageReport',
  'LaundryCustomerActivity',
  'LaundryCustomerRanking',
  'LaundryDeliveryReport',
] as const;
type Operation = (typeof OPERATIONS)[number];

const SECTION: Record<Operation, string> = {
  LaundryCustomerActivity: 'Customer activity',
  LaundryCustomerRanking: 'Customer ranking',
  LaundryDeliveryReport: 'Deliveries',
  LaundryPaymentReport: 'Payment methods',
  LaundryPeriodSummary: 'Summary',
  LaundryPromotionUsageReport: 'Promotions',
  LaundryReceivablesReport: 'Paid and unpaid',
  LaundryServiceUsageReport: 'Services and add-ons',
};

// A text only that section shows once its data is there.
const PROOF: Record<Operation, string> = {
  LaundryCustomerActivity: 'Customers who paid',
  LaundryCustomerRanking: 'Ana Reyes',
  LaundryDeliveryReport: 'Return delivery',
  LaundryPaymentReport: 'GCash',
  LaundryPeriodSummary: '₱1100.00',
  LaundryPromotionUsageReport: 'Rainy days',
  LaundryReceivablesReport: 'Partially paid',
  LaundryServiceUsageReport: 'Wash and fold',
};

const PAGED = [
  ['LaundryServiceUsageReport', 'usagePage', 'Wash and fold'],
  ['LaundryPromotionUsageReport', 'promotionPage', 'Rainy days'],
  ['LaundryCustomerRanking', 'customerPage', 'Ana Reyes'],
] as const;

const FIGURES = {
  discountMinorUnits: 10_000,
  feesMinorUnits: 10_000,
  grossMinorUnits: 100_000,
  invoiceCount: 7,
  keptMinorUnits: -30_000,
  netMinorUnits: 100_000,
  orderCount: 3,
  receivedMinorUnits: 5_000,
  refundedMinorUnits: 35_000,
  subtotalMinorUnits: 110_000,
  weightGrams: 1_240_500,
};
const NO_FIGURES = Object.fromEntries(Object.keys(FIGURES).map((key) => [key, 0]));

function connection(typename: string, nodes: Record<string, unknown>[], totalCount = nodes.length) {
  return {
    __typename: `${typename}Connection`,
    nodes: nodes.map((node) => ({ __typename: typename, ...node })),
    pageInfo: { __typename: 'OffsetPageInfo', hasNextPage: false, hasPreviousPage: false },
    totalCount,
  };
}

function summary(figures: Record<string, number>, buckets = [{ endDate: '2026-12-06', startDate: '2026-12-01' }]) {
  return {
    laundryPeriodSummary: {
      __typename: 'LaundryPeriodSummary',
      buckets: buckets.map((bucket) => ({ __typename: 'LaundryPeriodBucket', ...bucket, ...figures })),
      totals: { __typename: 'LaundryPeriodFigures', ...figures },
    },
  };
}

function payments(received: number, refunded: number) {
  const row = { keptMinorUnits: received - refunded, receivedMinorUnits: received, refundedMinorUnits: refunded };
  return {
    laundryPaymentReport: {
      __typename: 'LaundryPaymentReport',
      ...row,
      methods: ['CASH', 'GCASH'].map((method) => ({ __typename: 'LaundryPaymentMethodRow', method, ...row })),
    },
  };
}

function receivables(count: number) {
  return {
    laundryReceivablesReport: {
      __typename: 'LaundryReceivablesReport',
      creditMinorUnits: count * 200,
      outstandingMinorUnits: count * 30_000,
      statuses: ['UNPAID', 'PARTIALLY_PAID'].map((paymentStatus) => ({
        __typename: 'LaundryReceivablesStatusRow',
        amountPaidMinorUnits: count * 70_000,
        invoiceCount: count,
        netMinorUnits: count * 100_000,
        paymentStatus,
      })),
    },
  };
}

function usageRow(name: string, kind = 'SERVICE') {
  return { itemId: `id-${name}`, itemCount: 4, kind, lineAmountMinorUnits: 90_000, name, orderCount: 3, weightGrams: 1_250 };
}

function usage(nodes: Record<string, unknown>[], totalCount?: number) {
  return { laundryServiceUsageReport: connection('LaundryServiceUsageRow', nodes, totalCount) };
}

function promotions(nodes: Record<string, unknown>[], totalCount?: number) {
  return { laundryPromotionUsageReport: connection('LaundryPromotionUsageRow', nodes, totalCount) };
}

function promotionRow(name: string, code: string | null = 'RAIN') {
  return { promotionId: `id-${name}`, code, customerCount: 2, discountMinorUnits: 10_000, invoiceCount: 2, name };
}

function activity(count: number) {
  return {
    laundryCustomerActivity: {
      __typename: 'LaundryCustomerActivity',
      createdOrderCount: count * 3,
      customersWhoPaidCount: count,
      customersWithOrdersCount: count * 2,
    },
  };
}

function rankingRow(customerName: string) {
  return {
    customerId: `id-${customerName}`,
    customerName,
    keptMinorUnits: -30_000,
    orderCount: 1,
    receivedMinorUnits: 0,
    refundedMinorUnits: 30_000,
  };
}

function ranking(nodes: Record<string, unknown>[], totalCount?: number) {
  return { laundryCustomerRanking: connection('LaundryCustomerRankingRow', nodes, totalCount) };
}

function delivery(count: number) {
  return {
    laundryDeliveryReport: {
      __typename: 'LaundryDeliveryReport',
      directions: ['COLLECTION', 'RETURN_DELIVERY'].map((direction) => ({
        __typename: 'LaundryDeliveryDirectionRow',
        cancelledCount: count,
        completedCount: count,
        direction,
        failedCount: count,
        feesBilledMinorUnits: count * 8_000,
        requestedCount: count,
      })),
    },
  };
}

const FULL: Record<Operation, Record<string, unknown>> = {
  LaundryCustomerActivity: activity(2),
  LaundryCustomerRanking: ranking([rankingRow('Ana Reyes')], 45),
  LaundryDeliveryReport: delivery(2),
  LaundryPaymentReport: payments(5_000, 35_000),
  LaundryPeriodSummary: summary(FIGURES),
  LaundryPromotionUsageReport: promotions([promotionRow('Rainy days')], 45),
  LaundryReceivablesReport: receivables(1),
  LaundryServiceUsageReport: usage([usageRow('Wash and fold')], 45),
};

const EMPTY: Record<Operation, Record<string, unknown>> = {
  LaundryCustomerActivity: activity(0),
  LaundryCustomerRanking: ranking([]),
  LaundryDeliveryReport: delivery(0),
  LaundryPaymentReport: payments(0, 0),
  LaundryPeriodSummary: summary(NO_FIGURES),
  LaundryPromotionUsageReport: promotions([]),
  LaundryReceivablesReport: receivables(0),
  LaundryServiceUsageReport: usage([]),
};

let container: HTMLDivElement;
let root: Root;
let requests: { name: Operation; variables: Variables }[];
let responders: Record<Operation, Responder>;
let role: Role;

const link = new ApolloLink(
  (operation) =>
    new Observable((observer) => {
      const name = operation.operationName;
      let answer: Answer;
      if (name === 'CurrentAdmin') {
        answer = {
          currentAdmin: { id: 'a1', tenantId: 't1', __typename: 'AdminUser', email: 'owner@example.com', role, scope: 'TENANT', tenantLabelOverrides: null },
        };
      } else {
        requests.push({ name: name as Operation, variables: operation.variables });
        answer = responders[name as Operation](operation.variables);
      }
      if (answer === 'pending') return;
      if (answer instanceof Promise) {
        void answer.then((data) => {
          observer.next({ data });
          observer.complete();
        });
        return;
      }
      queueMicrotask(() => {
        if (answer === 'error') return observer.error(new Error('network down'));
        observer.next({ data: answer as Record<string, unknown> });
        observer.complete();
      });
    }),
);

async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
}

// Loads the page afresh at `query`, as opening a link or refreshing does.
async function open(query = '') {
  act(() => root?.unmount());
  container?.remove();
  window.history.replaceState(null, '', `/app/reports${query}`);
  requests = [];
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const client = new ApolloClient({ cache: new InMemoryCache(), link });
  act(() =>
    root.render(
      <ApolloProvider client={client}>
        <ReportsPage />
      </ApolloProvider>,
    ),
  );
  await settle();
}

function section(operation: Operation): HTMLElement {
  const found = [...container.querySelectorAll('section')].find((element) => accessibleName(element) === SECTION[operation]);
  if (!found) throw new Error(`no section named ${SECTION[operation]}`);
  return found;
}

function accessibleName(element: Element): string {
  const id = element.getAttribute('aria-labelledby');
  return element.getAttribute('aria-label') ?? (id ? (document.getElementById(id)?.textContent ?? '') : '');
}

function buttonIn(scope: ParentNode, name: string): HTMLButtonElement | undefined {
  return [...scope.querySelectorAll('button')].find(
    (button) => button.getAttribute('aria-label') === name || button.textContent === name,
  );
}

async function click(scope: ParentNode, name: string) {
  const button = buttonIn(scope, name)!;
  button.focus();
  act(() => button.click());
  await settle();
}

function field(label: string): HTMLInputElement & HTMLSelectElement {
  const element = [...container.querySelectorAll('label')].find((candidate) => candidate.textContent === label)!;
  return document.getElementById(element.htmlFor) as HTMLInputElement & HTMLSelectElement;
}

function type(label: string, value: string) {
  const input = field(label);
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function choose(label: string, value: string) {
  const select = field(label);
  act(() => {
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await settle();
}

// Moves the URL as Back and Forward do.
async function travel(query: string) {
  act(() => {
    nativeReplaceState(null, '', `/app/reports${query}`);
    for (const listener of nav.listeners) listener();
  });
  await settle();
}

function rowsOf(operation: Operation): string[][] {
  return [...section(operation).querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent ?? ''));
}

function requestsOf(operation: Operation): Variables[] {
  return requests.filter((request) => request.name === operation).map((request) => request.variables);
}

const nativeReplaceState = window.history.replaceState.bind(window.history);

beforeEach(() => {
  // Noon on 30 December 2026 in Manila.
  vi.useFakeTimers({ now: new Date('2026-12-30T04:00:00Z'), toFake: ['Date'] });
  role = 'TENANT_OWNER';
  responders = {
    LaundryCustomerActivity: () => FULL.LaundryCustomerActivity,
    LaundryCustomerRanking: () => FULL.LaundryCustomerRanking,
    LaundryDeliveryReport: () => FULL.LaundryDeliveryReport,
    LaundryPaymentReport: () => FULL.LaundryPaymentReport,
    LaundryPeriodSummary: () => FULL.LaundryPeriodSummary,
    LaundryPromotionUsageReport: () => FULL.LaundryPromotionUsageReport,
    LaundryReceivablesReport: () => FULL.LaundryReceivablesReport,
    LaundryServiceUsageReport: () => FULL.LaundryServiceUsageReport,
  };
  vi.spyOn(window.history, 'replaceState').mockImplementation((data, unused, href) => {
    nativeReplaceState(data, unused, href);
    for (const listener of [...nav.listeners]) listener();
  });
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Reports page sections (W5)', () => {
  it('sends one request for each report, for the month to date in Manila, and writes no URL', async () => {
    await open();
    expect(requests.map((request) => request.name).sort()).toEqual([...OPERATIONS].sort());
    for (const { variables } of requests) {
      expect(variables).toMatchObject({ endDate: '2026-12-30', startDate: '2026-12-01' });
    }
    expect(window.location.search).toBe('');
    for (const name of OPERATIONS) expect(section(name).textContent, name).toContain(PROOF[name]);
  });

  it.each(OPERATIONS)('%s: shows loading alone while its request is out', async (name) => {
    responders[name] = () => 'pending';
    await open();
    expect(section(name).querySelector('[role="status"]')?.getAttribute('aria-label')).toBe(`Loading ${SECTION[name]}…`);
    expect(section(name).textContent).not.toContain(PROOF[name]);
    for (const other of OPERATIONS.filter((candidate) => candidate !== name)) {
      expect(section(other).querySelector('[role="status"]'), other).toBeNull();
      expect(section(other).textContent, other).toContain(PROOF[other]);
    }
  });

  it.each(OPERATIONS)('%s: says so when the range has nothing, without an error', async (name) => {
    responders[name] = () => EMPTY[name];
    await open();
    expect(section(name).textContent).toContain('Nothing recorded in these dates.');
    expect(section(name).querySelector('table')).toBeNull();
    expect(section(name).querySelector('[role="alert"]')).toBeNull();
  });

  it.each(OPERATIONS)('%s: failing leaves the others shown, and Retry asks for it alone', async (name) => {
    responders[name] = () => 'error';
    await open();
    expect(section(name).querySelector('[role="alert"]')?.textContent).toContain('This report could not be loaded.');
    expect(section(name).textContent).not.toContain('Nothing recorded');
    for (const other of OPERATIONS.filter((candidate) => candidate !== name)) {
      expect(section(other).querySelector('[role="alert"]'), other).toBeNull();
      expect(section(other).textContent, other).toContain(PROOF[other]);
    }

    // A failed retry shows the error again, and a good one the report.
    requests = [];
    await click(section(name), 'Retry');
    expect(section(name).querySelector('[role="alert"]')).not.toBeNull();
    responders[name] = () => FULL[name];
    await click(section(name), 'Retry');
    expect(requests.map((request) => request.name)).toEqual([name, name]);
    expect(section(name).textContent).toContain(PROOF[name]);
    expect(document.activeElement?.textContent).toBe(SECTION[name]);
  });

  it('treats a report that came back null as failed, not as empty', async () => {
    responders.LaundryPaymentReport = () => ({ laundryPaymentReport: null });
    await open();
    expect(section('LaundryPaymentReport').querySelector('[role="alert"]')).not.toBeNull();
  });

  it.each(PAGED)('%s: a page past the end shows the empty state and keeps the pager', async (name, param, proof) => {
    const past = name === 'LaundryServiceUsageReport' ? usage([], 45) : name === 'LaundryCustomerRanking' ? ranking([], 45) : promotions([], 45);
    responders[name] = ({ paging }) => (paging!.offset >= 60 ? past : FULL[name]);
    await open(`?${param}=4`);
    expect(requestsOf(name)).toEqual([expect.objectContaining({ paging: { limit: 20, offset: 60 } })]);
    expect(section(name).textContent).toContain('This page is past the end of the list.');
    expect(section(name).textContent).toContain('Page 4 of 3');
    expect(buttonIn(section(name), 'Next page')!.disabled).toBe(true);

    await click(section(name), 'Previous page');
    expect(new URLSearchParams(window.location.search).get(param)).toBe('3');
    expect(section(name).textContent).toContain(proof);
  });

  it('leads from a page past the end back to the first page', async () => {
    responders.LaundryCustomerRanking = ({ paging }) => (paging!.offset > 0 ? ranking([], 1) : ranking([rankingRow('Ana Reyes')]));
    await open('?customerPage=900');
    await click(section('LaundryCustomerRanking'), 'Go to first page');
    expect(section('LaundryCustomerRanking').textContent).toContain('Ana Reyes');
    expect(window.location.search).toBe('?from=2026-12-01&to=2026-12-30');
  });

  it.each(PAGED)('%s: a new page never shows the last one’s rows, keeps the pager and its focus', async (name, param, proof) => {
    await open();
    const others = requests.length - 1;
    responders[name] = () => 'pending';
    await click(section(name), 'Next page');
    expect(section(name).textContent).not.toContain(proof);
    expect(section(name).querySelector('[role="status"]')).not.toBeNull();
    expect(section(name).textContent).toContain('Page 2 of 3');
    expect(document.activeElement).toBe(buttonIn(section(name), 'Next page'));
    expect(new URLSearchParams(window.location.search).get(param)).toBe('2');
    // No other report is asked again.
    expect(requests).toHaveLength(others + 2);
  });

  it('moves focus to the section heading when the pager button used is disabled at the end', async () => {
    await open('?customerPage=2');
    await click(section('LaundryCustomerRanking'), 'Next page');
    expect(buttonIn(section('LaundryCustomerRanking'), 'Next page')!.disabled).toBe(true);
    expect(document.activeElement?.textContent).toBe('Customer ranking');
  });
});

describe('Reports page range (W6)', () => {
  it.each(OPERATIONS)('%s: a new range never shows the last one’s figures', async (name) => {
    await open();
    responders[name] = () => 'pending';
    await click(container, 'Last month');
    expect(section(name).textContent).not.toContain(PROOF[name]);
    expect(section(name).textContent).not.toMatch(/Page \d/);
    expect(section(name).querySelector('table')).toBeNull();

    // Nor when the new range fails.
    responders[name] = () => 'error';
    await click(container, 'Today');
    expect(section(name).textContent).not.toContain(PROOF[name]);
    expect(section(name).querySelector('[role="alert"]')).not.toBeNull();
  });

  it.each(OPERATIONS)('%s: an old range’s late answer never replaces the new range’s', async (name) => {
    const late: ((data: Record<string, unknown>) => void)[] = [];
    responders[name] = ({ startDate }) =>
      startDate === '2026-12-01' ? new Promise((resolve) => late.push(resolve)) : EMPTY[name];
    await open();
    await click(container, 'Last month');
    expect(section(name).textContent).toContain('Nothing recorded in these dates.');

    expect(late).toHaveLength(1);
    late[0](FULL[name]);
    await settle();
    expect(section(name).textContent).toContain('Nothing recorded in these dates.');
    expect(section(name).textContent).not.toContain(PROOF[name]);
    // Nor does the old list's length, 45 rows, reach the pager.
    expect(section(name).textContent).not.toContain('of 3');
  });

  it.each([
    ['Today', '2026-12-30', '2026-12-30'],
    ['This week', '2026-12-28', '2026-12-30'],
    ['This month', '2026-12-01', '2026-12-30'],
    ['Last month', '2026-11-01', '2026-11-30'],
  ])('%s asks for %s to %s, fills the fields and returns the lists to page 1', async (preset, startDate, endDate) => {
    await open('?from=2026-01-01&to=2026-01-31&customerPage=2&usagePage=2&promotionPage=2');
    requests = [];
    await click(container, preset);
    expect(requests).toHaveLength(OPERATIONS.length);
    for (const { variables } of requests) {
      expect(variables).toMatchObject({ endDate, startDate });
      expect(variables.paging?.offset ?? 0).toBe(0);
    }
    expect([field('From').value, field('To').value]).toEqual([startDate, endDate]);
    expect(window.location.search).toBe(`?from=${startDate}&to=${endDate}`);
  });

  it('applies typed dates together, and only when asked', async () => {
    await open();
    requests = [];
    type('From', '2026-11-05');
    type('To', '2026-11-20');
    await settle();
    expect(requests).toEqual([]);
    await click(container, 'Apply dates');
    expect(requests).toHaveLength(OPERATIONS.length);
    expect(requests[0].variables).toMatchObject({ endDate: '2026-11-20', startDate: '2026-11-05' });
    expect(window.location.search).toBe('?from=2026-11-05&to=2026-11-20');
    expect(container.textContent).toContain('Showing Nov 5, 2026 to Nov 20, 2026');
  });

  it('writes the default dates when they are applied unchanged, and asks for nothing', async () => {
    await open();
    requests = [];
    await click(container, 'Apply dates');
    expect(window.location.search).toBe('?from=2026-12-01&to=2026-12-30');
    expect(requests).toEqual([]);
  });

  it.each([
    ['', '2026-12-30', 'Enter a valid date.'],
    ['1999-12-31', '2026-12-30', 'Use dates from 2000-01-01 to 2099-12-31.'],
    ['2026-12-31', '2026-12-30', 'The start date must not be after the end date.'],
    ['2025-12-29', '2026-12-30', 'A report covers at most 366 days.'],
  ])('an invalid range (%j to %j) shows a message by the fields and sends no request', async (from, to, message) => {
    await open();
    requests = [];
    type('From', from);
    type('To', to);
    const messageOf = (label: string) => document.getElementById(field(label).getAttribute('aria-describedby') ?? '');
    for (const label of ['From', 'To']) {
      expect(messageOf(label)?.textContent).toBe(message);
      expect(field(label).getAttribute('aria-invalid')).toBe('true');
    }
    // The live region is there before the message is, so it is announced.
    expect(messageOf('From')?.closest('[aria-live="polite"]')).not.toBeNull();

    await click(container, 'Apply dates');
    expect(requests).toEqual([]);
    expect(window.location.search).toBe('');
    expect(document.activeElement).toBe(field('From'));
    // The figures on screen are still named by the dates they cover.
    expect(container.textContent).toContain('Showing Dec 1, 2026 to Dec 30, 2026');
  });

  it('keeps its dates past midnight in Manila, until "This month" is clicked', async () => {
    vi.setSystemTime(new Date('2026-12-31T15:59:00Z'));
    await open();
    vi.setSystemTime(new Date('2026-12-31T16:01:00Z'));
    await click(section('LaundryCustomerRanking'), 'Next page');
    expect(requests.at(-1)!.variables).toMatchObject({ endDate: '2026-12-31', startDate: '2026-12-01' });
    expect(window.location.search).toBe('?from=2026-12-01&to=2026-12-31&customerPage=2');
    await click(container, 'This month');
    expect(requests.at(-1)!.variables).toMatchObject({ endDate: '2027-01-01', startDate: '2027-01-01' });
    expect(container.textContent).toContain('Showing Jan 1, 2027');
  });

  it('a preset clears an invalid draft, also when it gives the range already shown', async () => {
    await open();
    type('From', '');
    await click(container, 'This month');
    expect(field('From').value).toBe('2026-12-01');
    expect(field('From').getAttribute('aria-invalid')).toBeNull();
  });

  it('the fields follow Back and Forward, and an old draft does not come back', async () => {
    await open('?from=2026-10-01&to=2026-10-31');
    type('From', '2026-10-15');
    await travel('?from=2026-09-01&to=2026-09-30');
    expect([field('From').value, field('To').value]).toEqual(['2026-09-01', '2026-09-30']);
    expect(requests.at(-1)!.variables).toMatchObject({ endDate: '2026-09-30', startDate: '2026-09-01' });
    await travel('?from=2026-10-01&to=2026-10-31');
    expect([field('From').value, field('To').value]).toEqual(['2026-10-01', '2026-10-31']);
  });
});

describe('Reports page state and copy (W6)', () => {
  it('a refresh restores range, granularity, ranking order and pages', async () => {
    await open();
    await click(container, 'Last month');
    await choose('Group by', 'MONTH');
    await choose('Rank by', 'ORDERS');
    await click(section('LaundryCustomerRanking'), 'Next page');
    await click(section('LaundryServiceUsageReport'), 'Next page');
    const before = window.location.search;
    expect(before).toBe('?from=2026-11-01&to=2026-11-30&by=MONTH&rank=ORDERS&usagePage=2&customerPage=2');

    vi.setSystemTime(new Date('2027-02-15T04:00:00Z'));
    await open(before);
    const range = { endDate: '2026-11-30', startDate: '2026-11-01' };
    expect(requestsOf('LaundryPeriodSummary')).toEqual([{ ...range, granularity: 'MONTH' }]);
    expect(requestsOf('LaundryCustomerRanking')).toEqual([{ ...range, order: 'ORDERS', paging: { limit: 20, offset: 20 } }]);
    expect(requestsOf('LaundryServiceUsageReport')).toEqual([{ ...range, paging: { limit: 20, offset: 20 } }]);
    expect(requestsOf('LaundryPromotionUsageReport')).toEqual([{ ...range, paging: { limit: 20, offset: 0 } }]);
    expect([field('Group by').value, field('Rank by').value]).toEqual(['MONTH', 'ORDERS']);
    expect(window.location.search).toBe(before);
  });

  it('a granularity change asks only for the summary, and a ranking change only for the ranking, from page 1', async () => {
    await open('?customerPage=2');
    requests = [];
    await choose('Group by', 'DAY');
    expect(requests.map((request) => request.name)).toEqual(['LaundryPeriodSummary']);
    requests = [];
    await choose('Rank by', 'ORDERS');
    expect(requests).toEqual([
      { name: 'LaundryCustomerRanking', variables: expect.objectContaining({ order: 'ORDERS', paging: { limit: 20, offset: 0 } }) },
    ]);
  });

  it('keeps the granularity control when the range is empty', async () => {
    responders.LaundryPeriodSummary = () => EMPTY.LaundryPeriodSummary;
    await open();
    expect(section('LaundryPeriodSummary').contains(field('Group by'))).toBe(true);
  });

  it('shows negative money with a minus sign and weight in kilograms', async () => {
    await open();
    expect(rowsOf('LaundryPeriodSummary')).toEqual([
      ['Dec 1, 2026 to Dec 6, 2026', '7', '₱1000.00', '₱100.00', '₱1100.00', '₱100.00', '₱1000.00', '₱50.00', '₱350.00', '−₱300.00', '3', '1240.50 kg'],
    ]);
    expect(rowsOf('LaundryPaymentReport')).toEqual([
      ['Cash', '₱50.00', '₱350.00', '−₱300.00'],
      ['GCash', '₱50.00', '₱350.00', '−₱300.00'],
    ]);
    expect(rowsOf('LaundryCustomerRanking')).toEqual([['Ana Reyes', '₱0.00', '₱300.00', '−₱300.00', '1']]);
    expect(rowsOf('LaundryServiceUsageReport')).toEqual([['Wash and fold', 'Service', '3', '1.25 kg', '4', '₱900.00']]);
  });

  it('shows each remaining report’s figures under their own headers', async () => {
    await open();
    const headers = (name: Operation) => [...section(name).querySelectorAll('thead th')].map((cell) => cell.textContent);
    expect(headers('LaundryReceivablesReport')).toEqual(['Payment status', 'Invoices', 'Net', 'Paid to date']);
    expect(rowsOf('LaundryReceivablesReport')[1]).toEqual(['Partially paid', '1', '₱1000.00', '₱700.00']);
    expect(section('LaundryReceivablesReport').textContent).toMatch(/Outstanding₱300\.00.*Credit₱2\.00/);
    // Priced orders in the summary and in usage, created ones in the ranking.
    expect(headers('LaundryPeriodSummary').at(-2)).toBe('Orders');
    expect(headers('LaundryServiceUsageReport')).toEqual(['Item', 'Type', 'Orders', 'Weight', 'Items', 'Line amount']);
    expect(headers('LaundryCustomerRanking')).toEqual(['Customer', 'Received', 'Refunded', 'Kept', 'Orders created']);
    expect(headers('LaundryPromotionUsageReport')).toEqual(['Promotion', 'Code', 'Invoices', 'Customers', 'Discount']);
    expect(rowsOf('LaundryPromotionUsageReport')).toEqual([['Rainy days', 'RAIN', '2', '2', '₱100.00']]);
    expect(section('LaundryCustomerActivity').textContent).toMatch(
      /Customers with an order4.*Customers who paid2.*Orders created6/,
    );
    expect(headers('LaundryDeliveryReport')).toEqual(['Direction', 'Requested', 'Completed', 'Failed', 'Cancelled', 'Fees billed']);
    expect(rowsOf('LaundryDeliveryReport')[0]).toEqual(['Collection', '2', '2', '2', '2', '₱160.00']);
  });

  it('labels an add-on, a promotion without a code, and a kind it does not know', async () => {
    responders.LaundryServiceUsageReport = () =>
      usage([usageRow('Softener', 'ADD_ON'), usageRow('Mystery', 'BUNDLE'), usageRow('Odd', 'toString')]);
    responders.LaundryPromotionUsageReport = () => promotions([promotionRow('Automatic', null)]);
    await open();
    expect(rowsOf('LaundryServiceUsageReport').map((row) => row[1])).toEqual(['Add-on', 'Other', 'Other']);
    expect(rowsOf('LaundryPromotionUsageReport')[0][1]).toBe('No code');
  });

  it('says that figures are as recorded now, and that paid and unpaid shows how the invoices stand now', async () => {
    await open();
    expect(container.textContent).toContain(
      'Figures are as recorded now. Voids, cancellations, rejections, payments and refunds recorded later can change a past period.',
    );
    expect(section('LaundryReceivablesReport').textContent).toContain(
      'How these invoices stand now. The paid amount can include money received outside these dates.',
    );
  });

  it('never says "revenue", nor "total" alone', async () => {
    await open();
    expect(document.body.innerHTML).not.toMatch(/revenue/i);
    const labels = [...container.querySelectorAll('th, dt, h1, h2, h3, label')].map((element) => element.textContent);
    expect(labels).not.toContain('Total');
  });

  it('names every section, table, list of pages and control', async () => {
    await open();
    expect(container.querySelector('h1')?.textContent).toBe('Reports');
    const tables = [...container.querySelectorAll('table')];
    expect(tables).toHaveLength(7);
    for (const table of tables) {
      expect(accessibleName(table)).not.toBe('');
      for (const row of table.querySelectorAll('tbody tr')) expect(row.querySelector('th')?.scope).toBe('row');
    }
    expect([...container.querySelectorAll('nav')].map(accessibleName)).toEqual([
      'Services and add-ons pages',
      'Promotions pages',
      'Customer ranking pages',
    ]);
    expect(accessibleName(buttonIn(container, 'Today')!.closest('[role="group"]')!)).toBe('Quick ranges');
    for (const control of container.querySelectorAll('input, select')) {
      expect(container.querySelector(`label[for="${control.id}"]`), control.id).not.toBeNull();
    }
  });

  it('names the box a long table scrolls in differently from the table', async () => {
    const days = Array.from({ length: 32 }, (_, index) => {
      const day = new Date(Date.UTC(2026, 9, 1 + index)).toISOString().slice(0, 10);
      return { endDate: day, startDate: day };
    });
    responders.LaundryPeriodSummary = () => summary(FIGURES, days);
    await open('?from=2026-10-01&to=2026-11-01&by=DAY');
    const table = section('LaundryPeriodSummary').querySelector('table')!;
    const box = table.closest<HTMLElement>('[role="region"]')!;
    expect(table.querySelectorAll('tbody tr')).toHaveLength(32);
    expect(accessibleName(table)).toBe('By period');
    expect(accessibleName(box)).toBe('Scroll By period');
    expect(box.tabIndex).toBe(0);
  });
});

describe('Reports page customer link (W7)', () => {
  it.each(['TENANT_OWNER', 'OPS_MANAGER', 'ANALYST'] as const)('links a row to the customer for %s', async (viewer) => {
    role = viewer;
    await open();
    const links = [...section('LaundryCustomerRanking').querySelectorAll('a')];
    expect(links.length).toBeGreaterThan(0);
    for (const anchor of links) {
      expect(anchor.textContent).toBe('Ana Reyes');
      expect(anchor.getAttribute('href')).toBe('/app/customers?detail=id-Ana%20Reyes');
    }
  });

  it('shows the name as plain text for FINANCE', async () => {
    role = 'FINANCE';
    await open();
    expect(section('LaundryCustomerRanking').textContent).toContain('Ana Reyes');
    expect(section('LaundryCustomerRanking').querySelector('a')).toBeNull();
  });
});
