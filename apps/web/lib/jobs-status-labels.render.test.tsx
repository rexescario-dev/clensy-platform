// @vitest-environment jsdom
import { ClensyI18nProvider } from '@clensy/web';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Renders the real `/app/jobs` page, list and drawer, to pin how job and
// booking statuses are presented (#247, spec
// 2026-12-10-jobs-status-labels §4.3, §4.4, §6.1). The real
// `useClensyTranslations`, `JOB_STATUS_LABEL_KEYS` and
// `BOOKING_STATUS_LABEL_KEYS` are used; only data and navigation are mocked.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const RAW_JOB_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED'];
const RAW_BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];
const DRAWER_JOB_ID = 'job-in-progress';

type Fixture = { id: string; status: string; bookingStatus: string };

const state = vi.hoisted(() => ({
  jobs: [] as { id: string; status: string; bookingStatus: string }[],
  searchParams: new URLSearchParams(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/jobs',
  useRouter: () => ({ back: () => {}, push: () => {}, replace: () => {} }),
  useSearchParams: () => state.searchParams,
}));

vi.mock('@clensy/client', () => {
  const idle = () => [vi.fn(), { loading: false }];
  const job = (fixture: Fixture) => ({
    id: fixture.id,
    booking: {
      id: `booking-${fixture.id}`,
      customer: { id: 'c1', fullName: 'Ana Reyes' },
      property: { id: 'p1', addressLine1: '12 Mabini St' },
      scheduledAt: '2026-11-05T09:00:00.000Z',
      service: { id: 's1', name: 'Deep clean' },
      status: fixture.bookingStatus,
      team: null,
    },
    checklist: { id: `checklist-${fixture.id}`, items: { nodes: [], pageInfo: { hasNextPage: false } } },
    scheduledAt: '2026-11-05T09:00:00.000Z',
    status: fixture.status,
    team: null,
  });
  return {
    useAssignTeamToJobMutation: idle,
    useBookingsQuery: () => ({ data: { bookings: { nodes: [] } }, error: undefined, loading: false, refetch: vi.fn() }),
    useCompleteChecklistItemMutation: idle,
    useCompleteJobMutation: idle,
    useCreateJobFromBookingMutation: idle,
    useJobQuery: ({ variables }: { variables: { id: string } }) => {
      const fixture = state.jobs.find((candidate) => candidate.id === variables.id);
      return { data: { job: fixture ? job(fixture) : null }, error: undefined, loading: false, refetch: vi.fn() };
    },
    useJobsQuery: () => ({
      data: { jobs: { nodes: state.jobs.map(job), totalCount: state.jobs.length } },
      error: undefined,
      loading: false,
      refetch: vi.fn(),
    }),
    useTeamsQuery: () => ({ data: { teams: { nodes: [] } }, error: undefined, loading: false, refetch: vi.fn() }),
  };
});

const { default: JobsPage } = await import('../app/app/jobs/page');

let container: HTMLDivElement | undefined;
let root: Root | undefined;

function render(wrap: (page: ReactNode) => ReactNode = (page) => page) {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() => root!.render(wrap(<JobsPage />)));
}

function openDrawerOn(id: string) {
  state.searchParams = new URLSearchParams(`detail=${id}`);
}

// The list's Status column is the fifth: Customer, Property, Service,
// Scheduled, Status.
function listStatusBadges(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('table tbody tr td:nth-child(5) span')];
}

function drawerValue(term: string): HTMLElement {
  const dt = [...document.querySelectorAll('[role="dialog"] dt')].find((node) => node.textContent === term);
  expect(dt, `drawer row "${term}"`).toBeDefined();
  return dt!.nextElementSibling as HTMLElement;
}

beforeEach(() => {
  state.jobs = [
    { id: 'job-pending', status: 'PENDING', bookingStatus: 'PENDING' },
    { id: DRAWER_JOB_ID, status: 'IN_PROGRESS', bookingStatus: 'CONFIRMED' },
    { id: 'job-completed', status: 'COMPLETED', bookingStatus: 'COMPLETED' },
  ];
  state.searchParams = new URLSearchParams();
});

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  root = undefined;
  container = undefined;
});

describe('Jobs status labels (#247)', () => {
  it('shows each job status in words in the list', () => {
    render();
    expect(listStatusBadges().map((badge) => badge.textContent)).toEqual(['Pending', 'In Progress', 'Completed']);
  });

  it('shows no raw job status in any list cell', () => {
    render();
    const cells = [...document.querySelectorAll('table tbody td')].map((cell) => cell.textContent ?? '');
    expect(cells.filter((text) => RAW_JOB_STATUSES.includes(text))).toEqual([]);
  });

  it('shows the job status in words in the drawer', () => {
    openDrawerOn(DRAWER_JOB_ID);
    render();
    expect(drawerValue('Job status').textContent).toBe('In Progress');
  });

  it('shows the booking status with the bookings label in the drawer', () => {
    openDrawerOn(DRAWER_JOB_ID);
    render();
    const text = drawerValue('Booking status').textContent ?? '';
    expect(text).toBe('Confirmed');
    expect(RAW_BOOKING_STATUSES).not.toContain(text);
  });

  it('takes the drawer labels from overridden jobs and bookings messages', () => {
    openDrawerOn(DRAWER_JOB_ID);
    render((page) => (
      <ClensyI18nProvider
        overrides={{ bookings: { status: { confirmed: 'Booked' } }, jobs: { status: { inProgress: 'Underway' } } }}
      >
        {page}
      </ClensyI18nProvider>
    ));
    expect(drawerValue('Job status').textContent).toBe('Underway');
    expect(drawerValue('Booking status').textContent).toBe('Booked');
  });

  it('keeps each job status badge tone in the list (characterization)', () => {
    render();
    const tones = listStatusBadges().map((badge) =>
      ['bg-slate-100', 'bg-amber-100', 'bg-green-100'].find((toneClass) => badge.classList.contains(toneClass)),
    );
    expect(tones).toEqual(['bg-slate-100', 'bg-amber-100', 'bg-green-100']);
  });

  it('shows an unknown job or booking status as its raw value (characterization)', () => {
    state.jobs = [{ id: 'job-unknown', status: 'ON_HOLD', bookingStatus: 'RESCHEDULED' }];
    openDrawerOn('job-unknown');
    render();
    expect(listStatusBadges().map((badge) => badge.textContent)).toEqual(['ON_HOLD']);
    expect(drawerValue('Job status').textContent).toBe('ON_HOLD');
    expect(drawerValue('Booking status').textContent).toBe('RESCHEDULED');
  });

  // M7 N2: a status that names an inherited property is not an entry of the
  // map, so it takes the no-entry fallback instead of reaching `t`.
  it('shows a status named like an inherited property as its raw value', () => {
    state.jobs = [{ id: 'job-inherited', status: 'constructor', bookingStatus: 'toString' }];
    openDrawerOn('job-inherited');
    render();
    expect(listStatusBadges().map((badge) => badge.textContent)).toEqual(['constructor']);
    expect(drawerValue('Job status').textContent).toBe('constructor');
    expect(drawerValue('Booking status').textContent).toBe('toString');
  });

  // M7 N1: an override that removes a message makes `t` miss for a mapped
  // status (deepMerge copies the undefined leaf), so the raw value shows,
  // never the message key.
  it('shows the raw value when a mapped status has no message (characterization)', () => {
    openDrawerOn(DRAWER_JOB_ID);
    render((page) => (
      <ClensyI18nProvider
        overrides={{ bookings: { status: { confirmed: undefined } }, jobs: { status: { inProgress: undefined } } }}
      >
        {page}
      </ClensyI18nProvider>
    ));
    expect(drawerValue('Job status').textContent).toBe('IN_PROGRESS');
    expect(drawerValue('Booking status').textContent).toBe('CONFIRMED');
    expect(listStatusBadges().map((badge) => badge.textContent)).toEqual(['Pending', 'IN_PROGRESS', 'Completed']);
  });
});
