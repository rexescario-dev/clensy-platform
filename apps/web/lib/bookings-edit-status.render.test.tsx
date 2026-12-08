// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import { ClensyI18nProvider } from '@clensy/web';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Renders the real `/app/bookings` page with the booking drawer open, to
// pin how the edit form presents the Status field (#248, spec
// 2026-12-08-booking-edit-status-labels §4.3, §6.1). The real
// `useClensyTranslations` and `BOOKING_STATUS_LABEL_KEYS` are used; only
// the list table is stubbed.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const RAW_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];

const nav = vi.hoisted(() => ({
  searchParams: new URLSearchParams('detail=7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f'),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/bookings',
  useRouter: () => ({ back: () => {}, push: () => {}, replace: () => {} }),
  useSearchParams: () => nav.searchParams,
}));

vi.mock('@clensy/web', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/web')>()),
  BookingDataTable: () => null,
}));

vi.mock('@clensy/client', () => {
  const idle = () => [vi.fn(), { loading: false }];
  const empty = () => ({ data: undefined, error: undefined, loading: false, refetch: vi.fn() });
  const booking = {
    id: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f',
    customer: { id: 'c1', fullName: 'Ana Reyes' },
    pricingSnapshot: { priceMinorUnits: 250000 },
    property: { id: 'p1', addressLine1: '12 Mabini St' },
    scheduledAt: '2026-11-05T09:00:00.000Z',
    service: { id: 's1', name: 'Deep clean' },
    status: 'CONFIRMED',
    team: null,
  };
  return {
    useBookingQuery: () => ({ data: { booking }, error: undefined, loading: false, refetch: vi.fn() }),
    useBookingsQuery: () => ({
      data: { bookings: { nodes: [], totalCount: 0 } },
      error: undefined,
      loading: false,
      previousData: undefined,
      refetch: vi.fn(),
    }),
    useCreateBookingMutation: idle,
    useCreateJobFromBookingMutation: idle,
    useCustomerPropertiesQuery: empty,
    useCustomersQuery: empty,
    useJobsQuery: () => ({ data: { jobs: { nodes: [] } }, error: undefined, loading: false, refetch: vi.fn() }),
    useRemoveBookingMutation: idle,
    useServicesQuery: empty,
    useTeamsQuery: () => ({ data: { teams: { nodes: [] } }, error: undefined, loading: false, refetch: vi.fn() }),
    useUpdateBookingMutation: idle,
  };
});

const { default: BookingsPage } = await import('../app/app/bookings/page');

let container: HTMLDivElement | undefined;
let root: Root | undefined;

function render(wrap: (page: ReactNode) => ReactNode = (page) => page) {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root!.render(wrap(<ToastProvider><BookingsPage /></ToastProvider>)));
}

function statusSelect(): HTMLSelectElement {
  const select = document.querySelector<HTMLSelectElement>('select#edit-status');
  expect(select, 'edit-status select').not.toBeNull();
  return select!;
}

function statusLabel(): string | null {
  return document.querySelector('label[for="edit-status"]')?.textContent ?? null;
}

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

describe('Bookings edit form status (#248)', () => {
  it('shows each status option in words, in order', () => {
    render();
    expect([...statusSelect().options].map((option) => option.textContent)).toEqual([
      'Pending',
      'Confirmed',
      'Cancelled',
      'Completed',
    ]);
  });

  it('shows no raw status as option text', () => {
    render();
    const texts = [...statusSelect().options].map((option) => option.textContent ?? '');
    expect(texts.filter((text) => RAW_STATUSES.includes(text))).toEqual([]);
  });

  it('takes the label and option text from overridden bookings messages', () => {
    render((page) => (
      <ClensyI18nProvider
        overrides={{ bookings: { columns: { status: 'Booking state' }, status: { pending: 'Awaiting confirmation' } } }}
      >
        {page}
      </ClensyI18nProvider>
    ));
    expect(statusLabel()).toBe('Booking state');
    expect(statusSelect().querySelector('option[value="PENDING"]')?.textContent).toBe('Awaiting confirmation');
  });

  it('keeps the BookingStatus values as option values, in order (characterization)', () => {
    render();
    expect([...statusSelect().options].map((option) => option.value)).toEqual(RAW_STATUSES);
  });

  it('labels the field "Status" (characterization)', () => {
    render();
    expect(statusLabel()).toBe('Status');
  });
});
