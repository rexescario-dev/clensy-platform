// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import { type ClensyMessages, ClensyI18nProvider, type DeepPartial } from '@clensy/web';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Renders the real `/app/bookings` page to pin where its text comes from
// (#252, spec 2026-12-08-booking-drawer-dialog-labels §6). Each state is
// asserted twice: in default English (characterization: the text is
// today's), and under overrides of every key that renders there (§6.2).
// The real `useClensyTranslations` and catalog are used; only the list
// table and `@clensy/client` are stubbed.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const BOOKING_ID = '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f';

type Kind = 'create' | 'createJob' | 'remove' | 'update';

const page = vi.hoisted(() => ({
  calls: { create: [] as unknown[], update: [] as unknown[] },
  customerName: 'Ana Reyes',
  jobs: [] as { id: string }[],
  loading: { create: false, createJob: false, remove: false, update: false },
  outcome: { create: 'resolve', createJob: 'resolve', remove: 'resolve', update: 'resolve' } as Record<
    'create' | 'createJob' | 'remove' | 'update',
    'reject' | 'resolve'
  >,
  query: 'loaded' as 'error' | 'loaded' | 'loading' | 'missing',
  searchParams: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/bookings',
  useRouter: () => ({ back: () => {}, push: vi.fn(), replace: () => {} }),
  useSearchParams: () => page.searchParams,
}));

vi.mock('@clensy/web', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/web')>()),
  BookingDataTable: () => null,
}));

vi.mock('@clensy/client', () => {
  const results: Record<Kind, unknown> = {
    create: { data: {} },
    createJob: { data: { createJobFromBooking: { id: 'j9' } } },
    remove: { data: {} },
    update: { data: {} },
  };
  const mutation = (kind: Kind) => () => {
    const fn = (options: unknown) => {
      if (kind === 'create' || kind === 'update') page.calls[kind].push(options);
      return page.outcome[kind] === 'reject' ? Promise.reject(new Error('x')) : Promise.resolve(results[kind]);
    };
    return [fn, { loading: page.loading[kind] }];
  };
  const nodes = <T,>(key: string, list: T[]) => ({
    data: { [key]: { nodes: list } },
    error: undefined,
    loading: false,
    refetch: vi.fn(),
  });
  return {
    useBookingQuery: () => {
      if (page.query === 'loading') return { data: undefined, error: undefined, loading: true, refetch: vi.fn() };
      if (page.query === 'error') return { data: undefined, error: new Error('x'), loading: false, refetch: vi.fn() };
      if (page.query === 'missing') return { data: { booking: null }, error: undefined, loading: false, refetch: vi.fn() };
      return {
        data: {
          booking: {
            id: BOOKING_ID,
            customer: { fullName: page.customerName, id: 'c1' },
            pricingSnapshot: { priceMinorUnits: 250000 },
            property: { addressLine1: '12 Mabini St', id: 'p1' },
            scheduledAt: '2026-11-05T09:00:00.000Z',
            service: { id: 's1', name: 'Deep clean' },
            status: 'CONFIRMED',
            team: null,
          },
        },
        error: undefined,
        loading: false,
        refetch: vi.fn(),
      };
    },
    useBookingsQuery: () => ({
      data: { bookings: { nodes: [], totalCount: 0 } },
      error: undefined,
      loading: false,
      previousData: undefined,
      refetch: vi.fn(),
    }),
    useCreateBookingMutation: mutation('create'),
    useCreateJobFromBookingMutation: mutation('createJob'),
    useCustomerPropertiesQuery: ({ skip }: { skip: boolean }) =>
      skip
        ? { data: undefined, error: undefined, loading: false, refetch: vi.fn() }
        : nodes('customerProperties', [{ addressLine1: '12 Mabini St', id: 'p1' }]),
    useCustomersQuery: () => nodes('customers', [{ fullName: 'Ana Reyes', id: 'c1' }]),
    useJobsQuery: () => nodes('jobs', page.jobs),
    useRemoveBookingMutation: mutation('remove'),
    useServicesQuery: () => nodes('services', [{ active: true, id: 's1', name: 'Deep clean' }]),
    useTeamsQuery: () => nodes('teams', [{ id: 't1', name: 'Team A' }]),
    useUpdateBookingMutation: mutation('update'),
  };
});

const { default: BookingsPage } = await import('../app/app/bookings/page');

// Overrides every #252 key and every reused key the page renders. Typed, so a
// mistyped key here fails `tsc`.
const OVERRIDES: DeepPartial<ClensyMessages> = {
  bookings: {
    columns: {
      customer: '⟪columns.customer⟫',
      price: '⟪columns.price⟫',
      property: '⟪columns.property⟫',
      service: '⟪columns.service⟫',
      team: '⟪columns.team⟫',
    },
    create: {
      error: '⟪create.error⟫',
      open: '⟪create.open⟫',
      placeholders: {
        customer: '⟪create.placeholders.customer⟫',
        property: '⟪create.placeholders.property⟫',
        propertyNeedsCustomer: '⟪create.placeholders.propertyNeedsCustomer⟫',
        service: '⟪create.placeholders.service⟫',
      },
      submit: '⟪create.submit⟫',
      submitting: '⟪create.submitting⟫',
      teamOptional: '⟪create.teamOptional⟫',
      title: '⟪create.title⟫',
    },
    delete: {
      confirm: '⟪delete.confirm⟫',
      deleting: '⟪delete.deleting⟫',
      description: '⟪delete⟫ {service} for {customer} ({service})',
      error: '⟪delete.error⟫',
      title: '⟪delete.title⟫',
      trigger: '⟪delete.trigger⟫',
    },
    detail: {
      fallbackTitle: '⟪detail.fallbackTitle⟫',
      job: {
        create: '⟪detail.job.create⟫',
        creating: '⟪detail.job.creating⟫',
        error: '⟪detail.job.error⟫',
        view: '⟪detail.job.view⟫',
      },
      loadError: '⟪detail.loadError⟫',
      notFound: '⟪detail.notFound⟫',
      save: '⟪detail.save⟫',
      saving: '⟪detail.saving⟫',
      title: '{service} | {customer} | {service}',
      updated: '⟪detail.updated⟫',
      updateError: '⟪detail.updateError⟫',
    },
    page: { title: '⟪page.title⟫' },
    scheduledAt: '⟪scheduledAt⟫',
    unassigned: '⟪unassigned⟫',
  },
};

// The texts each row asserts: today's English, and the overridden texts.
const EN = {
  createError: 'Unable to create booking.',
  createOpen: '+ New Booking',
  createSubmit: 'Create booking',
  createSubmitting: 'Creating…',
  createTitle: 'New booking',
  customer: 'Customer',
  pageTitle: 'Bookings',
  phCustomer: 'Select a customer',
  phProperty: 'Select a property',
  phPropertyNeedsCustomer: 'Select a customer first',
  phService: 'Select a service',
  property: 'Property',
  scheduledAt: 'Scheduled at',
  service: 'Service',
  teamOptional: 'Team (optional)',
  unassigned: 'Unassigned',
};
type Labels = typeof EN;
const OV: Labels = {
  createError: '⟪create.error⟫',
  createOpen: '⟪create.open⟫',
  createSubmit: '⟪create.submit⟫',
  createSubmitting: '⟪create.submitting⟫',
  createTitle: '⟪create.title⟫',
  customer: '⟪columns.customer⟫',
  pageTitle: '⟪page.title⟫',
  phCustomer: '⟪create.placeholders.customer⟫',
  phProperty: '⟪create.placeholders.property⟫',
  phPropertyNeedsCustomer: '⟪create.placeholders.propertyNeedsCustomer⟫',
  phService: '⟪create.placeholders.service⟫',
  property: '⟪columns.property⟫',
  scheduledAt: '⟪scheduledAt⟫',
  service: '⟪columns.service⟫',
  teamOptional: '⟪create.teamOptional⟫',
  unassigned: '⟪unassigned⟫',
};

let container: HTMLDivElement | undefined;
let root: Root | undefined;

function render({ drawer = false, overrides }: { drawer?: boolean; overrides?: DeepPartial<ClensyMessages> } = {}) {
  page.searchParams = new URLSearchParams(drawer ? `detail=${BOOKING_ID}` : '');
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const tree = (
    <ToastProvider>
      <BookingsPage />
    </ToastProvider>
  );
  act(() => root!.render(overrides ? <ClensyI18nProvider overrides={overrides}>{tree}</ClensyI18nProvider> : tree));
}

function textOf(selector: string, scope: ParentNode = document): string {
  const element = scope.querySelector(selector);
  if (!element) throw new Error(`${selector}: no match`);
  return element.textContent ?? '';
}

function button(text: string, scope: ParentNode = document): HTMLButtonElement {
  const matches = [...scope.querySelectorAll<HTMLButtonElement>('button')].filter((b) => b.textContent === text);
  if (matches.length !== 1) throw new Error(`button ${text}: ${matches.length} matches`);
  return matches[0]!;
}

function dialog(title: string): HTMLElement {
  const matches = [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].filter(
    (d) => d.querySelector('h2')?.textContent === title,
  );
  if (matches.length !== 1) throw new Error(`dialog ${title}: ${matches.length} matches`);
  return matches[0]!;
}

function element<T extends Element>(selector: string, scope: ParentNode = document): T {
  const found = scope.querySelector<T>(selector);
  if (!found) throw new Error(`${selector}: no match`);
  return found;
}

function click(target: HTMLElement) {
  act(() => target.click());
}

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(select, value);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function type(input: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function submit(form: HTMLFormElement) {
  await act(async () => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

function body(): string {
  return document.body.textContent ?? '';
}

beforeEach(() => {
  page.calls = { create: [], update: [] };
  page.customerName = 'Ana Reyes';
  page.jobs = [];
  page.loading = { create: false, createJob: false, remove: false, update: false };
  page.outcome = { create: 'resolve', createJob: 'resolve', remove: 'resolve', update: 'resolve' };
  page.query = 'loaded';
  page.searchParams = new URLSearchParams();
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

// Opens the create dialog and returns it.
function openCreate(x: Labels): HTMLElement {
  click(button(x.createOpen));
  return dialog(x.createTitle);
}

async function fillAndSubmitCreate(x: Labels, teamId: string) {
  const form = element<HTMLFormElement>('form', openCreate(x));
  choose(element<HTMLSelectElement>('#booking-customer'), 'c1');
  choose(element<HTMLSelectElement>('#booking-property'), 'p1');
  choose(element<HTMLSelectElement>('#booking-service'), 's1');
  choose(element<HTMLSelectElement>('#booking-team'), teamId);
  type(element<HTMLInputElement>('#booking-scheduledAt'), '2026-11-05T09:00');
  await submit(form);
}

interface Row {
  drawer?: boolean;
  name: string;
  run: (x: Labels) => Promise<void> | void;
  setup?: () => void;
}

const createRows: Row[] = [
  {
    name: 'H: header',
    run: (x) => {
      expect(textOf('h1')).toBe(x.pageTitle);
      expect(button(x.createOpen)).toBeTruthy();
    },
  },
  {
    name: 'C1: create dialog open',
    run: (x) => {
      const d = openCreate(x);
      expect(textOf('label[for="booking-customer"]', d)).toBe(x.customer);
      expect(textOf('label[for="booking-property"]', d)).toBe(x.property);
      expect(textOf('label[for="booking-service"]', d)).toBe(x.service);
      expect(textOf('label[for="booking-team"]', d)).toBe(x.teamOptional);
      expect(textOf('label[for="booking-scheduledAt"]', d)).toBe(x.scheduledAt);
      expect(textOf('#booking-customer option[value=""]', d)).toBe(x.phCustomer);
      expect(textOf('#booking-property option[value=""]', d)).toBe(x.phPropertyNeedsCustomer);
      expect(textOf('#booking-service option[value=""]', d)).toBe(x.phService);
      expect(textOf('#booking-team option[value=""]', d)).toBe(x.unassigned);
      expect(textOf('button[type="submit"]', d)).toBe(x.createSubmit);
    },
  },
  {
    name: 'C2: create dialog, customer chosen',
    run: (x) => {
      const d = openCreate(x);
      choose(element<HTMLSelectElement>('#booking-customer', d), 'c1');
      expect(textOf('#booking-property option[value=""]', d)).toBe(x.phProperty);
    },
  },
  {
    name: 'C3: create submitting',
    run: (x) => {
      expect(textOf('button[type="submit"]', openCreate(x))).toBe(x.createSubmitting);
    },
    setup: () => {
      page.loading.create = true;
    },
  },
  {
    name: 'C4: create fails',
    run: async (x) => {
      await fillAndSubmitCreate(x, '');
      expect(body()).toContain(x.createError);
    },
    setup: () => {
      page.outcome.create = 'reject';
    },
  },
];

const ROWS: Row[] = [...createRows];

describe('Bookings page text, default English (characterization) (#252)', () => {
  it.each(ROWS.map((row) => [row.name, row] as const))('%s', async (_name, row) => {
    row.setup?.();
    render({ drawer: row.drawer });
    await row.run(EN);
  });
});

describe('Bookings page text, overrides (#252)', () => {
  it.each(ROWS.map((row) => [row.name, row] as const))('%s', async (_name, row) => {
    row.setup?.();
    render({ drawer: row.drawer, overrides: OVERRIDES });
    await row.run(OV);
  });
});

describe('Bookings page submitted values (characterization) (#252)', () => {
  it('sends the same createBooking input', async () => {
    render();
    await fillAndSubmitCreate(EN, 't1');
    expect(page.calls.create).toEqual([
      {
        variables: {
          createBookingInput: {
            customerId: 'c1',
            propertyId: 'p1',
            serviceId: 's1',
            teamId: 't1',
            scheduledAt: new Date('2026-11-05T09:00'),
          },
        },
      },
    ]);
  });
});
