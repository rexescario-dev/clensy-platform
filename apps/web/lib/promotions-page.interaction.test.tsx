// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// W4 (#40 spec §4.9, §4.12): the `/app/promotions` page in jsdom. The real
// page, table and dialogs run; only the Apollo hooks are mocked.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// Dates are shown in Manila whatever the browser's zone (W3).
process.env.TZ = 'America/New_York';

interface Deferred {
  reject: (error: unknown) => void;
  resolve: (value: unknown) => void;
  variables: unknown;
}

const api = vi.hoisted(() => ({
  creates: [] as Deferred[],
  deactivates: [] as Deferred[],
  error: undefined as Error | undefined,
  listOptions: [] as Array<{ variables?: Record<string, unknown> }>,
  loading: false,
  reactivates: [] as Deferred[],
  refetch: vi.fn(),
  role: 'TENANT_OWNER',
  rows: [] as unknown[],
  totalCount: 0,
  updates: [] as Deferred[],
}));

function deferredMutation(queue: Deferred[]) {
  return [
    (options: { variables: unknown }) =>
      new Promise((resolve, reject) => {
        queue.push({ reject, resolve, variables: options.variables });
      }),
    { loading: false },
  ];
}

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useCreatePromotionMutation: () => deferredMutation(api.creates),
  useCurrentAdminQuery: () => ({ data: { currentAdmin: { id: 'staff-1', role: api.role } }, error: undefined }),
  useDeactivatePromotionMutation: () => deferredMutation(api.deactivates),
  usePromotionsQuery: (options: { variables?: Record<string, unknown> }) => {
    api.listOptions.push(options);
    return {
      data: api.loading || api.error ? undefined : { promotions: { nodes: api.rows, totalCount: api.totalCount } },
      error: api.error,
      loading: api.loading,
      refetch: api.refetch,
    };
  },
  useReactivatePromotionMutation: () => deferredMutation(api.reactivates),
  useServicesQuery: () => ({
    data: { services: { nodes: [{ id: 'svc-1', name: 'Wash & fold', active: true }], totalCount: 1 } },
    error: undefined,
    loading: false,
  }),
  useUpdatePromotionMutation: () => deferredMutation(api.updates),
}));

const { default: PromotionsPage } = await import('../app/app/promotions/page');

function promotion(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    serviceId: null,
    code: 'WELCOME10',
    createdAt: '2026-12-01T00:00:00.000Z',
    derivedState: 'RUNNING',
    discountType: 'PERCENTAGE',
    discountValue: 1000,
    endsAt: '2027-02-01T15:30:00.000Z',
    minOrderAmountMinorUnits: null,
    minWeightGrams: null,
    name: 'Welcome',
    perCustomerLimit: null,
    redemptionCount: 3,
    startsAt: '2027-01-15T15:30:00.000Z',
    status: 'ACTIVE',
    updatedAt: '2026-12-01T00:00:00.000Z',
    usageLimit: 50,
    ...overrides,
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  api.creates = [];
  api.deactivates = [];
  api.error = undefined;
  api.listOptions = [];
  api.loading = false;
  api.reactivates = [];
  api.refetch = vi.fn().mockResolvedValue(undefined);
  api.role = 'TENANT_OWNER';
  api.rows = [
    promotion('p1'),
    promotion('p2', {
      code: null,
      derivedState: 'INACTIVE',
      discountType: 'FIXED_AMOUNT',
      discountValue: 10000,
      endsAt: null,
      name: 'Loyal',
      status: 'INACTIVE',
      usageLimit: null,
    }),
  ];
  api.totalCount = 2;
  api.updates = [];
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
  vi.useRealTimers();
});

function mount() {
  act(() =>
    root.render(
      <ToastProvider>
        <PromotionsPage />
      </ToastProvider>,
    ),
  );
}

function table(): HTMLTableElement {
  const found = container.querySelector('table');
  expect(found, 'table').not.toBeNull();
  return found!;
}

function cell(name: string, header: string): string | undefined {
  const headers = [...table().querySelectorAll('thead th')].map((node) => node.textContent);
  const index = headers.indexOf(header);
  expect(index, header).toBeGreaterThan(-1);
  const row = [...table().querySelectorAll('tbody tr')].find((node) => node.textContent?.includes(name));
  return row?.querySelectorAll('td')[index]?.textContent ?? undefined;
}

function buttonIn(scope: ParentNode, label: string): HTMLButtonElement | undefined {
  return [...scope.querySelectorAll('button')].find((node) => node.textContent === label) as HTMLButtonElement | undefined;
}

function rowButtons(name: string): string[] {
  const row = [...table().querySelectorAll('tbody tr')].find((node) => node.textContent?.includes(name));
  return [...(row?.querySelectorAll('button') ?? [])].map((node) => node.textContent ?? '');
}

function dialog(): HTMLElement {
  const found = document.querySelector<HTMLElement>('[role="dialog"]');
  expect(found, 'dialog').not.toBeNull();
  return found!;
}

function setValue(element: HTMLInputElement | HTMLSelectElement, value: string) {
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

function field<T extends HTMLElement = HTMLInputElement>(id: string): T {
  const found = document.getElementById(id);
  expect(found, id).not.toBeNull();
  return found as T;
}

async function submitDialog() {
  await act(async () => {
    dialog().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

function lastVariables(): Record<string, unknown> | undefined {
  return api.listOptions.at(-1)?.variables;
}

describe('/app/promotions list', () => {
  it('shows each promotion with its discount, window, derived state and uses', () => {
    mount();
    expect(container.querySelector('h1')?.textContent).toBe('Promotions');
    expect(cell('Welcome', 'Code')).toBe('WELCOME10');
    expect(cell('Welcome', 'Discount')).toBe('10%');
    expect(cell('Welcome', 'Window')).toBe('Jan 15, 2027, 11:30 PM – Feb 1, 2027, 11:30 PM');
    expect(cell('Welcome', 'State')).toBe('Running');
    expect(cell('Welcome', 'Uses')).toBe('3 / 50');
    expect(cell('Loyal', 'Code')).toBe('—');
    expect(cell('Loyal', 'Discount')).toBe('₱100.00 off');
    expect(cell('Loyal', 'Window')).toBe('Jan 15, 2027, 11:30 PM – No end');
    expect(cell('Loyal', 'State')).toBe('Inactive');
    expect(cell('Loyal', 'Uses')).toBe('3');
  });

  it('pages on the server, newest first by default', () => {
    mount();
    expect(lastVariables()).toEqual({ filter: {}, paging: { limit: 20, offset: 0 }, sorting: undefined });
  });

  it('shows the loading, error and empty states', () => {
    api.loading = true;
    mount();
    expect(table().textContent).toContain('Loading');
    api.loading = false;
    api.error = new Error('boom');
    mount();
    expect(table().textContent).toContain('Unable to load promotions.');
    api.error = undefined;
    api.rows = [];
    api.totalCount = 0;
    mount();
    expect(table().textContent).toContain('No promotions yet.');
  });

  // Never by derived state (spec §4.9).
  it('filters by name, code and the stored status', () => {
    vi.useFakeTimers();
    mount();
    const status = field<HTMLSelectElement>('promotion-status-filter');
    expect([...status.options].map((option) => option.value)).toEqual(['', 'ACTIVE', 'INACTIVE']);
    setValue(field('promotion-name-filter'), 'Wel');
    setValue(field('promotion-code-filter'), 'wel_');
    act(() => {
      vi.advanceTimersByTime(300);
    });
    setValue(status, 'INACTIVE');
    expect(lastVariables()?.filter).toEqual({
      code: { iLike: '%wel\\_%' },
      name: { iLike: '%Wel%' },
      status: { eq: 'INACTIVE' },
    });
    expect(JSON.stringify(api.listOptions)).not.toContain('derivedState');
  });

  it('sorts by name when its header is clicked', () => {
    mount();
    act(() => buttonIn(table().querySelector('thead')!, 'Name')!.click());
    expect(lastVariables()?.sorting).toEqual([
      { direction: 'ASC', field: 'name' },
      { direction: 'ASC', field: 'id' },
    ]);
  });
});

describe('/app/promotions management', () => {
  it.each(['TENANT_OWNER', 'OPS_MANAGER'])('offers Create, Edit and the status action to %s', (role) => {
    api.role = role;
    mount();
    expect(buttonIn(container, 'New promotion')).toBeDefined();
    expect(rowButtons('Welcome')).toEqual(['Edit', 'Deactivate']);
    expect(rowButtons('Loyal')).toEqual(['Edit', 'Reactivate']);
  });

  it.each(['SCHEDULER', 'FINANCE', 'CUSTOMER_SUPPORT', 'ANALYST'])('offers %s no management action', (role) => {
    api.role = role;
    mount();
    expect(buttonIn(container, 'New promotion')).toBeUndefined();
    expect(rowButtons('Welcome')).toEqual([]);
    expect([...table().querySelectorAll('thead th')].map((node) => node.textContent)).not.toContain('Actions');
  });

  it('validates the form before sending anything', async () => {
    mount();
    act(() => buttonIn(container, 'New promotion')!.click());
    expect(dialog().textContent).toContain('New promotion');
    expect(dialog().textContent).toContain('Dates and times are in Asia/Manila.');
    await submitDialog();
    expect(api.creates).toHaveLength(0);
    expect(dialog().textContent).toContain('Enter a name of 1–100 characters.');
    expect(dialog().textContent).toContain('Enter a percent from 0.01 to 100, with up to two decimals.');
    expect(dialog().textContent).toContain('Enter a valid start date and time.');
    expect(field('promotion-name').getAttribute('aria-invalid')).toBe('true');
  });

  it('creates a promotion with the percent as basis points and the start as a Manila instant', async () => {
    mount();
    act(() => buttonIn(container, 'New promotion')!.click());
    setValue(field('promotion-name'), 'Summer');
    setValue(field('promotion-code'), 'summer25');
    setValue(field('promotion-discount-value'), '12.5');
    setValue(field('promotion-starts-at'), '2027-01-15T23:30');
    setValue(field('promotion-usage-limit'), '50');
    await submitDialog();
    expect(api.creates).toHaveLength(1);
    expect(api.creates[0]!.variables).toEqual({
      input: {
        serviceId: null,
        code: 'SUMMER25',
        discountType: 'PERCENTAGE',
        discountValue: 1250,
        endsAt: null,
        minOrderAmountMinorUnits: null,
        minWeightGrams: null,
        name: 'Summer',
        perCustomerLimit: null,
        startsAt: '2027-01-15T23:30:00+08:00',
        usageLimit: 50,
      },
    });
    await act(async () => api.creates[0]!.resolve({ data: { createPromotion: promotion('p3') } }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(api.refetch).toHaveBeenCalled();
  });

  it('shows the code-taken refusal in the dialog by its reason', async () => {
    mount();
    act(() => buttonIn(container, 'New promotion')!.click());
    setValue(field('promotion-name'), 'Summer');
    setValue(field('promotion-code'), 'WELCOME10');
    setValue(field('promotion-discount-value'), '10');
    setValue(field('promotion-starts-at'), '2027-01-15T23:30');
    await submitDialog();
    await act(async () =>
      api.creates[0]!.reject({
        graphQLErrors: [
          {
            extensions: { code: 'INTERNAL_SERVER_ERROR', originalError: { reason: 'PROMOTION_CODE_TAKEN' }, status: 409 },
            message: 'x',
          },
        ],
      }),
    );
    expect(dialog().querySelector('[role="alert"]')?.textContent).toBe('Another promotion already uses this code.');
  });

  // The edit form shows the stored instant back in Manila (W3) and sends
  // only the changed fields (spec §4.3).
  it('edits a promotion, prefilled in Manila time, sending only the changes', async () => {
    mount();
    act(() => buttonIn(table(), 'Edit')!.click());
    expect(field('promotion-starts-at').value).toBe('2027-01-15T23:30');
    expect(field('promotion-ends-at').value).toBe('2027-02-01T23:30');
    expect(field('promotion-discount-value').value).toBe('10');
    setValue(field('promotion-name'), 'Welcome back');
    await submitDialog();
    expect(api.updates[0]!.variables).toEqual({ id: 'p1', input: { name: 'Welcome back' } });
  });

  it('limits the name to 100 characters, as the rule does', () => {
    mount();
    act(() => buttonIn(table(), 'Edit')!.click());
    expect(field('promotion-name').maxLength).toBe(100);
  });

  // A 404 or a concurrent change must not leave the row stale.
  it('reloads the list when a status change fails', async () => {
    mount();
    const row = [...table().querySelectorAll('tbody tr')].find((node) => node.textContent?.includes('Welcome'))!;
    act(() => buttonIn(row, 'Deactivate')!.click());
    await act(async () => buttonIn(dialog(), 'Deactivate')!.click());
    await act(async () =>
      api.deactivates[0]!.reject({
        graphQLErrors: [{ extensions: { code: 'NOT_FOUND', status: 404 }, message: 'x' }],
      }),
    );
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(api.refetch).toHaveBeenCalled();
  });

  it.each([
    ['Welcome', 'Deactivate', 'Deactivate promotion?', () => api.deactivates],
    ['Loyal', 'Reactivate', 'Reactivate promotion?', () => api.reactivates],
  ] as const)('confirms before it %s %s', async (name, action, title, queue) => {
    mount();
    const row = [...table().querySelectorAll('tbody tr')].find((node) => node.textContent?.includes(name))!;
    act(() => buttonIn(row, action)!.click());
    expect(dialog().textContent).toContain(title);
    expect(queue()).toHaveLength(0);
    await act(async () => buttonIn(dialog(), action)!.click());
    expect(queue()).toHaveLength(1);
    expect(queue()[0]!.variables).toEqual({ id: name === 'Welcome' ? 'p1' : 'p2' });
    await act(async () => queue()[0]!.resolve({ data: {} }));
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(api.refetch).toHaveBeenCalled();
  });
});
