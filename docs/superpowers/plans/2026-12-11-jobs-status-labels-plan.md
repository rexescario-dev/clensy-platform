# Jobs Screens Status Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-11 (revision 1). **Amendment A1: Accepted** — 2026-12-11, revision 2 (section "Amendment A1"). |
| M5 history | **Round 1: Accepted, no plan blockers**, 2026-12-11, on revision 1 (SHA-256 `bc08fbd5630cb6dff68c2004c0a1abdc916f2d939e31b0ec3636a406db73f625`). The reviewer was a fresh agent that did not author the plan or the spec and did not review the spec. It executed the plan in a throwaway copy of `2a6b2a8` (`/tmp/claude-1000/s/174771242624/scratchpad/m5/repo`) and every Expected line it ran matched: baselines `@clensy/web` 436, web 2833; Task 1 fail-first 3/3 with the quoted messages, then 3 passed, build exit 0, guard probe TS2578 at `(11,1)`; Task 2 fail-first 5 failed / 2 passed with the quoted messages, Break T and Break U each failed only their own characterization test, numstat `18	3`, 7 passed; Task 3 `tsc` exit 0, `turbo run lint --force` 6/6, `turbo run test --force` 10/10 (web 2840, `@clensy/web` 439, api 1481, ui 124, validation 79, client 15), single-map grep as stated. **N1 (non-blocking):** the closeout inventory omitted the M5 copy; applied below in the inventory. **N2 (non-blocking):** Task 3 Step 5's grep only finds a second map that reuses the same key strings; no change, M7 confirms that `page.tsx` declares no map. **O1 (optional):** the 5th-column and `dt`/`dd` selectors are sound; a column reorder would need the index updated. **O2 (optional):** `keys[status]` would reach `t` for an inherited property name such as `constructor`; no real status hits it, and `bookingStatusBadge` shares it; not applied. |
| M5 decision | **Accepted** — 2026-12-11, by the owner, on revision 1 on M5 round 1's Accept, with N1 applied as an inventory row (this edit). The owner authorized all M6 and M7 tasks with no commits, pushes or PRs: Task 0's commit and the commit steps of Tasks 1 and 2 are not run, and their `git show --stat HEAD` Expected lines are replaced by `git status --short` and `git diff --stat` checks of the same files. Task 3 Step 6 compares the working tree with `ddbf99e`. The owner requires a stop after M7, before any commit. M7 needs a fresh, independent reviewer (application code). |
| Date | 2026-12-11 |
| Tracking issue | [#247](https://github.com/rexescario-dev/clensy-platform/issues/247) |
| Branch | `fix/247-jobs-status-labels`, from `origin/main` at `ddbf99e`. Worktree: `.worktrees/247-jobs-status-labels`. Spec commits: `a277aa7` (revision 2), `2a6b2a8` (revision 3 and the M3 decision). |
| Scope | `packages/web` and `apps/web`. Production: `packages/web/src/i18n/messages/en/jobs.ts` (new), `packages/web/src/i18n/messages.ts`, `packages/web/src/jobs/job-status-labels.ts` (new), `packages/web/src/index.ts`, `apps/web/app/app/jobs/page.tsx`. Tests: `packages/web/src/jobs/job-status-labels.test.ts` (new), `apps/web/lib/jobs-status-labels.render.test.tsx` (new). |
| Implements (Accepted) | [Translated Statuses on the Jobs Screens — Design](../specs/2026-12-10-jobs-status-labels-design.md), Status **Accepted** (owner, 2026-12-11, revision 3 at `2a6b2a8`, content SHA-256 `56da977f825172278e08e832d7b7aa0b5451b669c3630d2c10d3982c27a51889`). |
| Relies on (Accepted) | The specs that spec relies on, through it: [Jobs and checklists](../specs/2026-08-27-jobs-checklists-design.md), [Translated Booking Statuses in the Booking Edit Form](../specs/2026-12-08-booking-edit-status-labels-design.md) (#248), [`BookingDataTable` sorting and pagination](../specs/2026-09-21-booking-datatable-sorting-pagination-design.md) §4.5, [Single-App i18n Provider](../specs/2026-10-02-single-app-i18n-provider-design.md), [`@clensy/web` and the login form](../specs/2026-09-19-clensy-web-login-form-design.md). This plan adds no dependency of its own. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. The module and test file names, the page helper's name (`statusLabel`) and signature, the `t` variable names, test titles and task grouping are planning decisions, not product semantics. |
| Edit anchors | Every edit is located by **quoted code**, not by line number. Line numbers are from `ddbf99e` and are for orientation only. |

**Goal:** The `/app/jobs` list and drawer show job statuses as "Pending", "In Progress" and "Completed" from a new `@clensy/web` `jobs` namespace, through a new typed `JOB_STATUS_LABEL_KEYS` export. The drawer's booking status shows the bookings list's label through the existing `BOOKING_STATUS_LABEL_KEYS`. Unknown values show the raw value. Badge tones and every other string are unchanged (spec §1, §4).

**Architecture:** `@clensy/web` gains `messages/en/jobs.ts`, registered in `getDefaultMessages()` (§4.1), and `jobs/job-status-labels.ts`, which exports `JobStatus` and `JOB_STATUS_LABEL_KEYS` with the spec's mapped type (§4.2). `page.tsx` adds one local helper, `statusLabel(keys, status, t)`, which returns the raw value when the map has no entry or `t` misses and never passes an undefined key to `t`. `JobsPageContent` uses it for the list badge (D1) and `JobDetailDrawer` for the job badge (D2) and the booking status text (D3) (§4.3, §4.4). The tone stays `jobStatusTone(rawStatus)`.

**Tech Stack:** React 19, Next.js (`apps/web`), Vitest. `@clensy/web` tests run in Node. `apps/web/lib` page tests run in jsdom with `createRoot` and `act`, with no Testing Library. With no provider, `useClensyTranslations` falls back to `@clensy/web`'s default English messages. `packages/web/tsconfig.json` includes `src`, so the package's `build` script (`tsc --noEmit`) type-checks its test files, and `turbo run test` runs it as a `^build` dependency of `web#test` (#248 M5 round 2).

**Pre-validation: partial.** Every task's edits and tests were run, before M5, in a throwaway copy of `2a6b2a8` (a `git archive` with its own local `.git` and `node_modules`, at `/tmp/claude-1000/s/174771242624/scratchpad/m4/repo`; not a worktree of this repository). Commands run there, with the results this plan states as Expected:
- `corepack pnpm install --frozen-lockfile --offline` (exit 0);
- Task 1: the Step 2 fail-first run (3 failed, messages as quoted), the Step 4 run (3 passed), `corepack pnpm --filter @clensy/web run build` (exit 0), and the Step 5 guard probe (TS2578 at `src/jobs/job-status-labels.test.ts(11,1)`, then exit 0 after restoring);
- Task 2: the Step 2 fail-first run (5 failed, 2 passed, messages as quoted), both Step 3 break runs, the Step 5 run (7 passed), and `git diff --numstat` of `page.tsx` (`18	3`);
- Task 3: `corepack pnpm --filter web exec tsc --noEmit` (exit 0), `eslint` on the changed files of both packages (exit 0), `corepack pnpm exec turbo run lint --force` (6/6), `corepack pnpm exec turbo run test --force` (10/10: web 2840, `@clensy/web` 439, api 1481, ui 124, validation 79, client 15), and the single-map `git grep` (with `--untracked`, since nothing was committed there).

**Not run:** the Task 0A baseline as a separate run (the counts above include this slice's 3 and 7 new tests, so the baselines are expected to be `@clensy/web` 436 and web 2833), every `git commit` and `git show --stat HEAD` Expected line, and Task 3 Step 6's `git diff --stat ddbf99e..HEAD`. These depend on commits in the real worktree.

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- `jobs` holds exactly `status: { completed: 'Completed', inProgress: 'In Progress', pending: 'Pending' }`, in its own file under `packages/web/src/i18n/messages/en/`, registered in `getDefaultMessages()` (§4.1).
- `JOB_STATUS_LABEL_KEYS` has exactly the type `` { readonly [S in JobStatus]: S extends 'IN_PROGRESS' ? 'status.inProgress' : `status.${Lowercase<S>}` } ``. **Do not substitute `Record<JobStatus, …>`** (§4.2). It and `JobStatus` are exported from `packages/web/src/index.ts`, and the module lives under `packages/web/src/jobs/` (§4.2).
- Job status label: the map's key through `useClensyTranslations('jobs')`; the raw value when the map has no entry or `t` misses (§4.3). Both `StatusBadge`s take it as `label`; `tone` stays `jobStatusTone(rawStatus)` (§4.3, §4.5 inv. 4).
- Booking status text: `BOOKING_STATUS_LABEL_KEYS`'s key through `useClensyTranslations('bookings')`, with the same raw-value fallback; the `<dd>` and its class are unchanged (§4.4).
- One expression resolves the job status label for both D1 and D2 (§4.3): the `statusLabel` helper.
- No new booking-status map anywhere; `JOB_STATUS_LABEL_KEYS` is the only job-status map in production source (§4.5 inv. 2, 3).
- No other namespace and no other jobs-page string changes; "Status", "Job status" and "Booking status" stay hardcoded (§4.5 inv. 5, 6).
- `JobRow.booking.status` stays typed `string`. The helper takes a `string`, so the fallback holds (§4.4 leaves the type to M4).
- Expected text in tests is a **literal English string**, never built with `t(...)`.

## Non-goals of this plan

- Translating any other jobs-page text (spec §9 follow-on). No follow-up issue is created by this plan.
- Exporting a job status list or job badge tones from `@clensy/web`; showing the booking status as a badge (spec §8).
- A browser or end-to-end check (spec §8).
- Documentation edits. Candidates are listed under "M9 candidates"; they are not tasks of this plan.

## Review Focus

1. **Mapped type, enforced by the compiler.** Task 1's test has a one-line `// @ts-expect-error` assignment of a swapped map. With a `Record` type the directive is unused and `tsc` fails with TS2578 (Task 1 Step 5 probe). The guard runs in Task 1 Step 5, Task 3 Step 1, and in `turbo run test` (CI's required Test job) through `@clensy/web#build`.
2. **Fail first on `main`.** In Task 2, the list text, raw-text, drawer job status, drawer booking status and override tests each fail on the unchanged page, as separate `it` cases (spec §6.1: the negative checks and the override case MUST fail on `main`).
3. **Characterization tests.** Two page tests pin behavior already correct on `main`: the list badge tones, and the raw-value display of unknown statuses (spec §6.1's regression guard). Each has a break run (Task 2 Step 3).
4. **No undefined key reaches `t`.** The helper returns before calling `t` when the map has no entry. Break U shows that without it the page throws `TypeError: Cannot read properties of undefined (reading 'split')`.

---

### Task 0: Record the M5 decision and commit the plan (type: docs/process)

- [ ] **Step 1:** This step runs only after M5 Accepted the plan and the owner authorized commits. Record the M5 history and decision rows in this plan's header, then `git add docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md` and `git commit -m "docs(247): add the Accepted plan for translated statuses on the jobs screens"`. Expected: `git show --stat HEAD` lists exactly that file.

  No commit in this slice carries a `Co-Authored-By` trailer or a "Generated with Claude Code" line (owner's standing git instructions).

### Task 0A: Prepare the worktree (type: code — environment setup)

- [ ] **Step 1:** In `.worktrees/247-jobs-status-labels`, run `corepack pnpm install --frozen-lockfile`. Expected: exit 0, and `git status --short` shows no change to `pnpm-lock.yaml`.
- [ ] **Step 2: Baseline.** Run `corepack pnpm --filter @clensy/web exec vitest run` and `corepack pnpm --filter web exec vitest run`. Expected: all pass, `@clensy/web` 436 tests and web 2833 tests (derived, not measured; see Pre-validation). Record the actual counts in `.superpowers/sdd/2026-12-11-jobs-status-labels-plan/` and use them below.

### Task 1: `jobs` namespace and `JOB_STATUS_LABEL_KEYS` (type: code, TDD) — spec §4.1, §4.2, §6.2

**Files:**
- Create: `packages/web/src/jobs/job-status-labels.test.ts`
- Create: `packages/web/src/i18n/messages/en/jobs.ts`
- Create: `packages/web/src/jobs/job-status-labels.ts`
- Modify: `packages/web/src/i18n/messages.ts`, `packages/web/src/index.ts`

- [ ] **Step 1: Write the failing test.** Create `packages/web/src/jobs/job-status-labels.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { JOB_STATUS_LABEL_KEYS, type JobStatus } from '../index';
import { getDefaultMessages } from '../i18n/messages';

const STATUSES: JobStatus[] = ['COMPLETED', 'IN_PROGRESS', 'PENDING'];

// Spec 2026-12-10-jobs-status-labels §4.2: each entry must name its own
// status's key. With a Record type this line would compile, and tsc would
// report this directive as unused. Keep it on one line: tsc reports the
// error on the property.
// @ts-expect-error -- 'status.pending' is not assignable to 'status.completed'.
const swapped: typeof JOB_STATUS_LABEL_KEYS = { COMPLETED: 'status.pending', IN_PROGRESS: 'status.inProgress', PENDING: 'status.pending' };
void swapped;

describe('JOB_STATUS_LABEL_KEYS (#247)', () => {
  it('maps each job status to its own jobs message key, from the package entry', () => {
    expect(JOB_STATUS_LABEL_KEYS).toEqual({
      COMPLETED: 'status.completed',
      IN_PROGRESS: 'status.inProgress',
      PENDING: 'status.pending',
    });
  });

  it('resolves every key to a string in the default English jobs catalog', () => {
    const { jobs } = getDefaultMessages();
    for (const status of STATUSES) {
      const key = JOB_STATUS_LABEL_KEYS[status];
      const value = key
        .split('.')
        .reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], jobs);
      expect(typeof value, key).toBe('string');
    }
  });

  it('holds the English job status labels', () => {
    expect(getDefaultMessages().jobs).toEqual({
      status: { completed: 'Completed', inProgress: 'In Progress', pending: 'Pending' },
    });
  });
});
```

- [ ] **Step 2: Run and see it fail.** Run `corepack pnpm --filter @clensy/web exec vitest run src/jobs`. Expected: 3 tests, 3 failed:
  - `maps each job status …`: `AssertionError: expected undefined to deeply equal { COMPLETED: 'status.completed', …(2) }`;
  - `resolves every key …`: `TypeError: Cannot read properties of undefined (reading 'COMPLETED')`;
  - `holds the English job status labels`: `AssertionError: expected undefined to deeply equal { status: { …(3) } }`.
  Record the output.
- [ ] **Step 3: Implement.** Create `packages/web/src/i18n/messages/en/jobs.ts`:

```ts
// Default `en` messages for the jobs screens (#247). Only the job status
// labels so far; the rest of the /app/jobs page is still hardcoded English
// (spec 2026-12-10-jobs-status-labels §9). Keys are camel case and are
// reached through JOB_STATUS_LABEL_KEYS, never built from the enum value.
export const jobs = {
  status: {
    completed: 'Completed',
    inProgress: 'In Progress',
    pending: 'Pending',
  },
};
```

  Create `packages/web/src/jobs/job-status-labels.ts`:

```ts
// Mirrors @clensy/client's generated JobStatus. @clensy/web does not depend
// on @clensy/client, so it declares its own (as it does BookingStatus).
export type JobStatus = 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';

// The one job status → `jobs` message key map (#247, spec
// 2026-12-10-jobs-status-labels §4.2). A mapped type, not Record: each entry
// must name its own status's key, so a swapped key does not compile.
// IN_PROGRESS's key is camel case, which Lowercase cannot produce.
export const JOB_STATUS_LABEL_KEYS: {
  readonly [S in JobStatus]: S extends 'IN_PROGRESS' ? 'status.inProgress' : `status.${Lowercase<S>}`;
} = {
  COMPLETED: 'status.completed',
  IN_PROGRESS: 'status.inProgress',
  PENDING: 'status.pending',
};
```

  In `packages/web/src/i18n/messages.ts`, after `import { bookings } from './messages/en/bookings';` add `import { jobs } from './messages/en/jobs';`, and replace `return { auth, bookings, laundry, roles, staff };` with `return { auth, bookings, jobs, laundry, roles, staff };`.

  In `packages/web/src/index.ts`, immediately after `export { BOOKING_STATUS_LABEL_KEYS } from './bookings/booking-status-labels';` add:

```ts
export { JOB_STATUS_LABEL_KEYS } from './jobs/job-status-labels';
export type { JobStatus } from './jobs/job-status-labels';
```

- [ ] **Step 4: Run and see it pass.** Run the Step 2 command. Expected: 3 passed.
- [ ] **Step 5: Type-check, including the mapped-type guard.** Run `corepack pnpm --filter @clensy/web run build`. Expected: exit 0. Then the guard probe, outside the commit: temporarily change the export's type annotation to `Readonly<Record<JobStatus, 'status.completed' | 'status.inProgress' | 'status.pending'>>` and re-run. Expected: exit non-zero with `src/jobs/job-status-labels.test.ts(11,1): error TS2578: Unused '@ts-expect-error' directive.` Restore the annotation exactly, re-run, and expect exit 0. Check that the module matches Step 3. Do not stash. Record both outputs.
- [ ] **Step 6: Commit.** `git add` the five Task 1 files, then `git commit -m "feat(web): add the jobs namespace and job status label keys (#247)"`. Expected: `git show --stat HEAD` lists exactly those five files.

### Task 2: Translated statuses on the jobs page (type: code, TDD) — spec §4.3, §4.4, §6.1

**Files:**
- Create: `apps/web/lib/jobs-status-labels.render.test.tsx`
- Modify: `apps/web/app/app/jobs/page.tsx`

- [ ] **Step 1: Write the tests.** Create `apps/web/lib/jobs-status-labels.render.test.tsx`:

```tsx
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
});
```

- [ ] **Step 2: Run and see them fail.** Run `corepack pnpm --filter web exec vitest run lib/jobs-status-labels.render.test.tsx`. Expected: 7 tests, 5 failed and 2 passed:
  - `shows each job status in words in the list`: `expected [ 'PENDING', 'IN_PROGRESS', …(1) ] to deeply equal [ 'Pending', 'In Progress', …(1) ]`;
  - `shows no raw job status in any list cell`: `expected [ 'PENDING', 'IN_PROGRESS', …(1) ] to deeply equal []`;
  - `shows the job status in words in the drawer`: `expected 'IN_PROGRESS' to be 'In Progress'`;
  - `shows the booking status with the bookings label in the drawer`: `expected 'CONFIRMED' to be 'Confirmed'`;
  - `takes the drawer labels from overridden jobs and bookings messages`: `expected 'IN_PROGRESS' to be 'Underway'` (Vitest stops at the first assertion);
  - both `(characterization)` tests pass.
  Record the output.
- [ ] **Step 3: Implement.** In `apps/web/app/app/jobs/page.tsx`:

  (a) After `import type { DataTableColumn, StatusTone } from '@clensy/ui';` add:

```tsx
import { BOOKING_STATUS_LABEL_KEYS, JOB_STATUS_LABEL_KEYS, useClensyTranslations } from '@clensy/web';
```

  (b) Immediately before `function jobStatusTone(status: JobStatus): StatusTone {` add:

```tsx
// A status's label from its shared key map (#247, spec
// 2026-12-10-jobs-status-labels §4.3, §4.4). A value with no entry (an enum
// value the API ships before the web knows it), or a `t` miss, shows the raw
// value, as BookingDataTable does. Never pass an undefined key to `t`.
function statusLabel(keys: Readonly<Record<string, string>>, status: string, t: (key: string) => string): string {
  const key = keys[status];
  if (key === undefined) return status;
  const label = t(key);
  return label === key ? status : label;
}
```

  (c) In `JobsPageContent`, after `const { activeId, open: openDetail, close: closeDetail } = useDetailDrawer();` add `const tJobs = useClensyTranslations('jobs');`.

  (d) Replace `<StatusBadge label={row.status} tone={jobStatusTone(row.status)} />` with:

```tsx
        <StatusBadge label={statusLabel(JOB_STATUS_LABEL_KEYS, row.status, tJobs)} tone={jobStatusTone(row.status)} />
```

  (e) In `JobDetailDrawer`, after `const [completeJob, { loading: completing }] = useCompleteJobMutation();` add:

```tsx
  const tJobs = useClensyTranslations('jobs');
  const tBookings = useClensyTranslations('bookings');
```

  (f) Replace `<dd className="text-slate-900">{job.booking.status}</dd>` with:

```tsx
            <dd className="text-slate-900">{statusLabel(BOOKING_STATUS_LABEL_KEYS, job.booking.status, tBookings)}</dd>
```

  (g) Replace `<StatusBadge label={job.status} tone={jobStatusTone(job.status)} />` with:

```tsx
              <StatusBadge label={statusLabel(JOB_STATUS_LABEL_KEYS, job.status, tJobs)} tone={jobStatusTone(job.status)} />
```

  Make no other edit.
- [ ] **Step 4: Run and see them pass.** Run the Step 2 command. Expected: 7 passed.
- [ ] **Step 5: Characterization break runs (evidence, outside the commit).** Make each break temporarily in `page.tsx`, run the Step 2 command, record the result, then restore `page.tsx` exactly and check that it matches Step 3 (`git diff --numstat` is `18	3`). Do not stash. M6 chooses the source edit that produces each named behavior.
  - **Break T: a list badge's tone follows its translated label instead of its raw job status.** Expected: 1 failed, 6 passed; only `keeps each job status badge tone in the list (characterization)` fails (`expected [ Array(3) ] to deeply equal [ Array(3) ]`).
  - **Break U: a status with no map entry is passed to `t` as an undefined key.** Expected: 1 failed, 6 passed; only `shows an unknown job or booking status as its raw value (characterization)` fails, with `TypeError: Cannot read properties of undefined (reading 'split')`.
- [ ] **Step 6: Check the production diff.** `git diff --numstat -- apps/web/app/app/jobs/page.tsx`. Expected: `18	3`. If it differs, explain it in the M6 record from the actual hunks; do not edit to match.
- [ ] **Step 7: Commit.** `git add apps/web/app/app/jobs/page.tsx apps/web/lib/jobs-status-labels.render.test.tsx`, then `git commit -m "fix(web): show translated statuses on the jobs screens (#247)"`. Expected: `git show --stat HEAD` lists exactly those two files.

### Task 3: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter @clensy/web run build`. Expected: exit 0.
- [ ] **Step 2:** `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0. This checks that `apps/web` passes both mapped-type maps to the helper's `Readonly<Record<string, string>>` parameter.
- [ ] **Step 3:** `corepack pnpm run lint`. Expected: exit 0. If turbo reports a cache hit, re-run with `corepack pnpm exec turbo run lint --force` (6/6).
- [ ] **Step 4:** `corepack pnpm run test`. Expected: every package passes; web and `@clensy/web` are their Task 0A baselines plus 7 and 3. Re-run with `corepack pnpm exec turbo run test --force` on a cache hit (10/10). Record each package's count.
- [ ] **Step 5: Single-map check.** `git grep -n -E "status\.(inProgress|pending|completed|confirmed|cancelled)" -- apps packages ':!*.test.*' ':!**/messages/**' ':!*.md'`. Expected: exactly the four entry lines of `packages/web/src/bookings/booking-status-labels.ts` (`:8`–`:11`) and four lines of `packages/web/src/jobs/job-status-labels.ts` (the type line `:10` and the entries `:12`–`:14`).
- [ ] **Step 6:** `git diff --stat ddbf99e..HEAD`. Expected: only the seven Scope files, the spec and this plan. No message file other than `packages/web/src/i18n/messages/en/jobs.ts` appears.

If a step fails for a reason outside this slice's files, stop and report it. Do not change unrelated files to make it pass.

## Traceability

| Spec requirement | Task |
| --- | --- |
| §4.1 `jobs` namespace, exact content, registered | Task 1 Steps 1–4 (`holds the English job status labels`) |
| §4.2 export, mapped type, `JobStatus`, from `src/index.ts` | Task 1 Steps 1–5 (`toEqual`, `@ts-expect-error` guard and probe) |
| §4.3 job status label in list and drawer; one resolving expression | Task 2 Steps 1–4 (list and drawer tests); the `statusLabel` helper |
| §4.3 tone unchanged | Task 2 tone characterization test and Break T |
| §4.3/§4.4 raw-value fallback (no entry) | Task 2 unknown-status characterization test and Break U |
| §4.3/§4.4 `t`-miss fallback | The helper's `label === key` branch (Task 2 Step 3 (b)); unreachable with the real catalog (spec §4.5 inv. 1, §6.1), so checked in the M7 diff, not by a test | Superseded by the M7 round 1 resolution: N1 adds a characterization test that reaches this branch through an `undefined` override (Break M).
| §4.4 booking status text via `BOOKING_STATUS_LABEL_KEYS` | Task 2 drawer booking status test |
| §4.5 inv. 1, no raw value for a mapped value | Task 2 raw-text, drawer job and booking status tests |
| §4.5 inv. 2, 3, one map each; overrides reach the drawer | Task 3 Step 5; Task 2 override test |
| §4.5 inv. 4, tones | Task 2 tone characterization test |
| §4.5 inv. 5, other namespaces unchanged | Task 3 Step 6 |
| §4.5 inv. 6, no other jobs-page text changes | Task 2 Step 6 (diff limited to the seven edits) |
| §6.1 page test, override case, unknown-status case | Task 2 Steps 1–5 |
| §6.2 export test | Task 1 Step 1 |
| §6.3 existing tests pass; namespace-set tests | Task 3 Step 4. No test asserts the namespace set (M3 round 1), so none changes. |
| §9 follow-on (other jobs-page text) | Not implemented. |

## Risks and uncertainties (execution only)

- **Worktree dependencies:** the worktree has no `node_modules` until Task 0A.
- **`pnpm` on PATH:** use `corepack pnpm`. turbo's `run lint` and `run test` may need a corepack shim on PATH (`corepack enable --install-directory <dir>`), as in #233 and #231. This changes no expected result.
- **Shared stash:** do not stash. Every probe and break run is reverted by hand and checked.
- **Test count drift:** `main` may gain tests before M6. Use the Task 0A counts, not this plan's numbers, as the baseline.
- **Unrelated failures:** Task 3 runs the whole suite. A failure outside the Scope files is reported, not fixed here.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `fix/247-jobs-status-labels` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `fix/247-jobs-status-labels` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/247-jobs-status-labels` | Yes | Remove | Automatic once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/247/` |
| `.worktrees/247-jobs-status-labels/node_modules` and other build output | Yes | Remove with the worktree | Regenerable | — |
| Slice evidence `.superpowers/sdd/2026-12-11-jobs-status-labels-plan/` in the worktree (M6 step logs, fail-first, probe and break runs) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/247/` |
| M4 throwaway copy `/tmp/claude-1000/s/174771242624/scratchpad/m4/` (`repo/`, a `git archive` of `2a6b2a8` with its own `.git` and `node_modules`; `install.log`, `lint.log`, `test.log`, `shim/`) | Yes (M4 pre-validation) | Remove; its results are recorded under Pre-validation | Regenerable; goes with the scratchpad | — |
| M5 throwaway copy `/tmp/claude-1000/s/174771242624/scratchpad/m5/` (`repo/`, a `git archive` of `2a6b2a8` with its own `.git` and `node_modules`; `shim/`, `install.log`, `lint.log`, `test.log`, `page.good`, `jsl.bak`) | Yes (M5 reviewer) | Remove; its results are recorded in the M5 history row | Regenerable; goes with the scratchpad | — |
| M7 throwaway copy `/tmp/claude-1000/s/174771242624/scratchpad/m7/` (`repo/`, a `git archive` of `2a6b2a8` with the 8 working-tree files overlaid, its own `.git` and `node_modules`; shim; `ff.log`, `b1.log`–`b3.log`, `test.log`, `lint.log`, `tsc.log`, `build.log`, `install.log`) | Yes (M7 reviewer) | Remove; its results are recorded in the M7 record | Regenerable; goes with the scratchpad | — |
| M6 `pnpm` shim `/tmp/claude-1000/s/174771242624/scratchpad/m6shim/` | Yes (M6) | Remove with the scratchpad | Regenerable | — |
| M4 amendment A1 throwaway copy `/tmp/claude-1000/s/174771242624/scratchpad/m4a/` (`repo/`, a `git archive` of `782e6a5` with its own `.git` and `node_modules`; `shim/`, `install.log`, `lint.log`, `test.log`, `newtest.txt`) | Yes (M4, A1 pre-validation) | Remove; results recorded in Amendment A1 | Regenerable; goes with the scratchpad | — |
| M3/M5 A1 reviewer copy `/tmp/claude-1000/s/174771242624/scratchpad/m35a/` (`repo/`, `shim/`, `install.log`, `ff.log`, `pass.log`, `breakV.log`, `breakV2.log`, `probe.log`, `build.log`, `tsc.log`, `lint.log`, `test.log`, `tbl.bak`, `test.bak`) | Yes (A1 reviewer) | Remove; results recorded in the M3 (A1) and M5 (A1) history | Regenerable; goes with the scratchpad | — |
| M7 (A1) reviewer copy `/tmp/claude-1000/s/174771242624/scratchpad/m7a1/` (`repo/`, `shim/`, `install.log`, `ff.log`, `pass.log`, `break.log`, `tbl.good`, `build.log`, `tsc.log`, `lint.log`, `test.log`) | Yes (M7 (A1) reviewer) | Remove; results recorded in the M7 (A1) record | Regenerable; goes with the scratchpad | — |
| M6 (A1) helper files `/tmp/claude-1000/s/174771242624/scratchpad/a1-impl.json` | Yes (M6 (A1)) | Remove | Regenerable; goes with the scratchpad | — |
| M5 A1 round 2 reviewer copy `/tmp/claude-1000/s/174771242624/scratchpad/m5a2/` (`repo/`, `shim/`, `install.log`, `newtest.txt`, `ff.log`, `pass.log`, `break.log`, `tbl.good`, `build.log`, `tsc.log`, `lint.log`, `test.log`) | Yes (M5 A1 round 2 reviewer) | Remove; results recorded in the M5 (A1) history | Regenerable; goes with the scratchpad | — |
| M7 round 2 reviewer copy and logs `/tmp/claude-1000/s/174771242624/scratchpad/m7r2/` and `m7r2-logs/` | Yes (M7 round 2 reviewer) | Remove; results recorded in the M7 round 2 record | Regenerable; goes with the scratchpad | — |
| Scratchpad top-level leftovers `/tmp/claude-1000/s/174771242624/scratchpad/{shim/,install.log,page.good,committed.sha}` | Yes (M7 round 2 reviewer; `committed.sha` by the implementer's commit check) | Remove | Regenerable; goes with the scratchpad | — |
| M3 scratch type checks `/tmp/claude-1000/s/174771242624/scratchpad/{tscheck,m3-247,m3r2-247}/` | Yes (M2, M3 reviewers) | Remove; results are recorded in the spec's M3 history | Regenerable; goes with the scratchpad | — |

No database, container, image or volume is created.

## M9 candidates (not tasks of this plan; both applied at M9)

- `docs/superpowers/README.md`: add the spec to the web console list (the #248 and #231 precedent).
- `packages/web/README.md`: mention the `jobs` namespace and `JOB_STATUS_LABEL_KEYS` beside the `BOOKING_STATUS_LABEL_KEYS` paragraph.

## Amendment A1 (Accepted, 2026-12-11; revision 2)

| A1 record | Value |
| --- | --- |
| Revision | 2 — 2026-12-11. Applies M5 A1 round 1's blocking B1 (Task A1-1 assertion, Step 4b, Step 5 numstat) and non-blocking N1 (pre-validation claim) and N2 (inventory rows). Revision 1 (plan file SHA-256 `c860becbe6edf0aa0bb09bbbd1d927ed4dd5c7f718a2a0a2a3474006a3a5bc6a`) was the subject of round 1. |
| M5 history (A1) | **Round 1: Returned for Revision**, 2026-12-11, on revision 1. The reviewer (the same fresh agent that did M3 on spec A1; it authored none of the work) executed the section in a throwaway copy of `782e6a5`; every Expected line matched. **B1 (blocking):** `toContain('data-variant="outline"')` is vacuous, because the pagination buttons always render `data-variant="outline"`; a break with the fallback variant set to `default` left 29 passing. Required: assert the badge span with `toMatch(/<span data-slot="badge" data-variant="outline"[^>]*>constructor</)`; validated by the reviewer (29 passed with the fix, 1 failed / 28 passed under the break, fail-first unchanged). **N1:** Task A1-1 Step 5 was neither claimed nor named. **N2:** inventory rows missing for the reviewer's copy and for M7 round 2 scratchpad leftovers. **O1 (optional, not applied):** the existing `SOME_FUTURE_STATUS` test never asserts its variant; pre-existing and outside A1. Revision 2 applies B1, N1 and N2; the author re-validated B1 in the m4a copy (pass 29, break 1 failed / 28 passed, fail-first `TypeError: path.split is not a function`, numstat `14	0` / `5	1`). |
| M5 history (A1), round 2 | **Round 2: Accepted, no plan blockers**, 2026-12-11, on revision 2 (plan file SHA-256 `0dc4c9613f40dd1c2a8ef957c09463f2e012e68cf37a0bda192591652dda8709`). A different fresh reviewer, which authored none of the work and did no earlier review, confirmed B1, N1 and N2 applied, reproduced every Expected line in its own copy (`/tmp/claude-1000/s/174771242624/scratchpad/m5a2/`: fail-first 1 failed / 26 passed `TypeError: path.split is not a function`; pass 29; Step 4b 1 failed / 28 passed, only the new test; numstat `14	0` / `5	1`; build 0; web `tsc` 0; lint 6/6; test 10/10 with `@clensy/web` 440, web 2842, api 1481, ui 124, validation 79, client 15), and confirmed that the spec edits made after M3 (A1) are wording only (diffed against the M3-reviewed draft `8941753f…`). Findings: **N1** inventory row for its copy (applied); **O1** Step 4b restore method (applied: `cp` backup and `cmp`); **O2** where Step 5's SHA-256s are recorded (applied: the M7 round 2 record). M5 (A1) decision: **Accepted** on the round 2 outcome under the owner's instruction to fix all findings and run the gates; these three edits followed the decision and are wording only. |


Implements spec **Amendment A1** (`docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md`, Accepted 2026-12-11; the remainder of the spec and of this plan stay Accepted). Where this section and the spec disagree, the spec wins. Base: `fix/247-jobs-status-labels` at `782e6a5` (the three grouped commits on top of `2a6b2a8`).

**Delta delivered:**
- Spec A1 (a), (b), (d) for the jobs page are **already implemented and approved**: the own-entry helper and the two tests from the M7 round 1 resolution, committed in `5d5a487` and approved by M7 round 2. This amendment adds no jobs-page change.
- Spec A1 (c), §4.6, and §6.4: `BookingDataTable`'s variant lookup counts only own entries (Task A1-1).

**Constraints (from spec A1):** `bookingStatusBadge` treats a status as known only when `BOOKING_STATUS_VARIANT` has an own entry; any other status renders `variant: 'outline'` with the raw status as the label. The four statuses, their variants and labels, other unknown statuses and the `t`-miss fallback are unchanged (§4.5 inv. 7). No other file in `packages/web/src/bookings/` changes; `BOOKING_STATUS_LABEL_KEYS` is untouched.

**Commits:** none planned. Commits happen only on the owner's explicit request, in logical groups, with no co-author line.

**Pre-validation: partial.** Run in the throwaway copy of `782e6a5` (`/tmp/claude-1000/s/174771242624/scratchpad/m4a/repo`): Task A1-1 Steps 2, 4, 4b and 5, with the revision 2 assertion, and every Task A1-2 command (Steps 1–4 were run with the revision 1 assertion; the test-count and exit results do not depend on it). Not run: Task A1-2 Step 5 (it needs the real worktree).

### Task A1-1: own-entry variant lookup in `BookingDataTable` (type: code, TDD) — spec §4.6, §6.4

**Files:** Modify `packages/web/src/bookings/booking-data-table.test.tsx`, `packages/web/src/bookings/booking-data-table.tsx`.

- [ ] **Step 1: Write the failing test.** In `booking-data-table.test.tsx`, immediately after the existing test `falls back to an outline Badge with the raw status string for an unrecognized status` (which ends with `expect(html).toContain('SOME_FUTURE_STATUS');` and `  });`), add:

```tsx
  // #247 amendment A1 (spec 2026-12-10-jobs-status-labels §4.6): a status
  // named like an inherited property is not an entry of the variant map, so
  // it takes the unknown-status fallback instead of reaching `t` and throwing.
  it('falls back to an outline Badge with the raw status for a status named like an inherited property', () => {
    const html = renderToStaticMarkup(
      <BookingDataTable
        bookings={[{ ...booking, status: 'constructor' as never }]}
        formatPrice={() => '₱0.00'}
        pagination={pagination}
      />,
    );
    expect(html).toMatch(/<span data-slot="badge" data-variant="outline"[^>]*>constructor</);
  });
```

- [ ] **Step 2: Run and see it fail.** `corepack pnpm --filter @clensy/web exec vitest run src/bookings/booking-data-table.test.tsx`. Expected: 1 failed, 26 passed; the new test fails with `TypeError: path.split is not a function`. Record the output.
- [ ] **Step 3: Implement.** In `booking-data-table.tsx`, replace:

```ts
  const variant = BOOKING_STATUS_VARIANT[status];
  if (!variant) return { variant: 'outline', label: status };
```

  with:

```ts
  // Own entries only (#247 amendment A1): a status named like an inherited
  // property (`constructor`) is unknown, not a key to pass to `t`.
  const variant = Object.prototype.hasOwnProperty.call(BOOKING_STATUS_VARIANT, status)
    ? BOOKING_STATUS_VARIANT[status]
    : undefined;
  if (!variant) return { variant: 'outline', label: status };
```

  Make no other edit.
- [ ] **Step 4: Run and see it pass.** `corepack pnpm --filter @clensy/web exec vitest run src/bookings`. Expected: 2 files, 29 passed (the existing 26 table tests unchanged, the new one, and `booking-status-labels` 2).
- [ ] **Step 4b: Variant break run (evidence, outside the change).** Copy `booking-data-table.tsx` to a named backup outside the repository, temporarily make the unknown-status fallback return a non-outline variant (for example `default`), run the Step 4 command, then restore the file with `cp` from the backup and check it with `cmp`. Expected: 1 failed, 28 passed; only the new test fails (`expected '<div>…' to match /<span data-slot="badge" data-variant=…/`). This shows the assertion reads the badge itself: the table's pagination buttons also carry `data-variant="outline"` (M5 A1 round 1, B1). Do not stash.
- [ ] **Step 5: Check the diff.** `git diff --numstat -- packages/web/src/bookings`. Expected: `14	0` for the test file and `5	1` for the component, and no other file.

### Task A1-2: whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter @clensy/web run build`. Expected: exit 0.
- [ ] **Step 2:** `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0.
- [ ] **Step 3:** `corepack pnpm exec turbo run lint --force`. Expected: 6/6, exit 0.
- [ ] **Step 4:** `corepack pnpm exec turbo run test --force`. Expected: 10/10, exit 0; `@clensy/web` 440 (439 + 1), web 2842, api 1481, ui 124, validation 79, client 15.
- [ ] **Step 5:** `git status --short` lists only the spec, this plan and the two Task A1-1 files; the seven files approved by M7 round 2 are unchanged (their committed SHA-256s still match the list in the "M7 round 2" record's "Approved bytes").

### Traceability (A1)

| Spec A1 requirement | Where |
| --- | --- |
| (a) §4.3 / §4.5 inv. 1 `t`-miss wording; §6.1 (ii) | Spec text; test `shows the raw value when a mapped status has no message (characterization)` in `5d5a487`, Break M evidence in the M7 round 1 resolution |
| (b) §3 entry = own property; §6.1 (i) | `statusLabel` own-entry check and test `shows a status named like an inherited property as its raw value`, both in `5d5a487` |
| (c) §4.6 table own-entry check; §4.5 inv. 7 | Task A1-1 Steps 1–5 |
| (d) §6.4 table test, fails at `ddbf99e` | Task A1-1 Steps 1–2. The table at `782e6a5` is identical to `ddbf99e`'s (`git diff ddbf99e 782e6a5 -- packages/web/src/bookings` is empty), so failing on `782e6a5` is failing at `ddbf99e`. |
| §10 criterion 6 | M3 (A1) |

## Gate outcomes

M6–M10 records are appended here as they arrive.

### M6 — Implementation (2026-12-11)

**Base:** `fix/247-jobs-status-labels` at `2a6b2a8` (`origin/main` `ddbf99e` + the two spec commits), worktree `.worktrees/247-jobs-status-labels`. **Uncommitted**, by owner instruction: no task's commit step was run; each was replaced by a `git status --short` / `git diff --stat` check of the same files. Evidence logs: `.superpowers/sdd/2026-12-11-jobs-status-labels-plan/` (gitignored; archived at closeout).

| Task / step | Result |
| --- | --- |
| 0 | M5 history and decision rows and the M5 inventory row (M5 N1) recorded in this plan. Commit not run (not authorized). |
| 0A.1 | `corepack pnpm install --frozen-lockfile`: exit 0; `pnpm-lock.yaml` unchanged. |
| 0A.2 | Baseline: `@clensy/web` 436 passed (18 files); web 2833 passed (73 files). Matches the plan's derived counts. |
| 1.1–1.2 | Test written verbatim from the plan. Fail-first: 3 failed with exactly the three quoted messages. |
| 1.3–1.4 | Implemented verbatim from the plan's blocks and anchors. 3 passed. |
| 1.5 | `@clensy/web` `build` exit 0. Guard probe (`Readonly<Record<JobStatus, …>>`): exit 2, `src/jobs/job-status-labels.test.ts(11,1): error TS2578: Unused '@ts-expect-error' directive.` Restored: exit 0. |
| 1.6 | Not committed. `git status --short` shows the five Task 1 files (2 modified, 3 new). |
| 2.1–2.2 | Test written verbatim. Fail-first: 5 failed, 2 passed, with the five quoted messages (Vitest appends ` // Object.is equality` to the `toBe` ones); both characterization tests passed. |
| 2.3–2.4 | Seven edits applied by unique quoted anchors. 7 passed. The resulting `page.tsx` is byte-identical to the M4 pre-validated file. |
| 2.5 | Break T (tone from the translated label: `jobStatusTone(statusLabel(…) as JobStatus)`): 1 failed, 6 passed; only the tone test, `expected [ Array(3) ] to deeply equal [ Array(3) ]`. Break U (the `key === undefined` guard removed): 1 failed, 6 passed; only the unknown-status test, `TypeError: Cannot read properties of undefined (reading 'split')`. Restored; 7 passed. |
| 2.6 | `git diff --numstat`: `18	3	apps/web/app/app/jobs/page.tsx`. |
| 2.7 | Not committed. The two Task 2 files are present (1 modified, 1 new). |
| 3.1 | `@clensy/web` `build`: exit 0. |
| 3.2 | `web` `tsc --noEmit`: exit 0. |
| 3.3 | `turbo run lint --force`: 6/6, exit 0. |
| 3.4 | `turbo run test --force`: 10/10, exit 0. web 2840 (2833 + 7), `@clensy/web` 439 (436 + 3), api 1481, ui 124, validation 79, client 15. |
| 3.5 | Single-map grep (`--untracked`, files uncommitted): exactly `booking-status-labels.ts:8–11` and `job-status-labels.ts:10,12–14`. |
| 3.6 | Working tree against `ddbf99e`: the seven Scope files, the spec and this plan only. No message file other than `en/jobs.ts`. |

**Deviations:** none in code or tests. Process only: no commits (owner instruction), so Task 3 Step 6 used `git diff --stat ddbf99e` plus `git status --short` instead of `git diff --stat ddbf99e..HEAD`. The M7 round 1 resolution (below) later revised the Task 2 helper body and added two tests at the owner's request; Task 2's `18	3` and 7-passed Expected lines describe the M6 state, and the current state is `20	3` and 9 passed.

### M7 — Code review (2026-12-11)

**Reviewer:** a fresh, independent agent (Opus) that did not implement the change, write or review the spec or the plan. This record is written by the M6 implementer and cites that review. The reviewer worked read-only on the worktree (`git status --short` identical before and after) and ran everything in its own throwaway copy (`/tmp/claude-1000/s/174771242624/scratchpad/m7/repo`: `2a6b2a8` plus the 8 working-tree files, `diff -r` clean).

```text
Decision: Approved for merge
Subject: fix/247-jobs-status-labels at 2a6b2a8 + the UNCOMMITTED working-tree change set (3 modified, 4 new files, and this plan)
Accepted specification: docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md (revision 3)
Accepted implementation plan: docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md (revision 1)
Live configuration: n/a
Plan tasks reviewed:
- Task 0: ✓ records; commit n/a (owner instruction)
- Task 0A: ✓
- Task 1: ✓; commit n/a (owner instruction)
- Task 2: ✓; commit n/a (owner instruction)
- Task 3: ✓ (Step 6 via git diff ddbf99e + status, recorded deviation)
Verification evidence (re-run by the reviewer, uncached): fail-first on the ddbf99e page 5 failed / 2 passed with the quoted messages; turbo run test --force 10/10 (web 2840, @clensy/web 439, api 1481, ui 124, validation 79, client 15); turbo run lint --force 6/6; web tsc --noEmit 0; @clensy/web build 0; bookings page tests 52 passed; tsc probes (swapped key TS2322, missing key TS2741, in_progress TS2322, Record substitution TS2578).
Review summary: the diff implements spec §4.1–§4.4 exactly, with no scope added; one helper resolves D1, D2 and D3; tones come from the raw value; fallbacks are correct.
Blocking findings: None (no merge blockers)
Gate: merge per human/project norms; held at the owner's stop before commits.
```

**Owner checks (all pass):** full diff matches the plan (`page.tsx` numstat `18	3`; new files verbatim); `page.tsx` declares no status map of any kind (only the pre-existing `jobStatusTone` and `isCompleted` name statuses; `statusLabel` takes its map as a parameter); one job and one booking status→key map in production source, `JOB_STATUS_LABEL_KEYS` typed exactly per §4.2; unknown statuses return before `t` (`page.tsx:68–69`), the `t`-miss branch (`:70–71`) is correct by inspection; `jobs` holds exactly the three labels; no diff under `packages/web/src/bookings`, `apps/web/app/app/bookings`, other `en/*` files or `packages/ui`; no other copy or tone changed; badge text is the visible and accessible name (improvement, no ARIA change); the M6 record is accurate against the logs.

**Reviewer break runs:** B1 (undefined key passed to `tBookings` for the booking only): only the unknown-status test failed (`TypeError … reading 'split'`). B2 (`t`-miss branch removed): all 7 passed, see N1. B3 (tone from label): only the tone test failed.

**Findings and dispositions:**

| Id | Kind | Finding | Disposition |
| --- | --- | --- | --- |
| N1 | Non-blocking | No test covers the `t`-miss branch (B2 passes). | Accepted as designed: spec §4.5 inv. 1 and §6.1 make it unreachable with the real catalog; this plan's traceability routes it to M7 inspection, which found it correct. No change. |
| N2 | Optional | `keys[status]` reads inherited properties (e.g. `constructor`). | Not applied: no real status hits it; same as `bookingStatusBadge`; recorded as M5 O2. |
| N3 | Non-blocking | The approved subject is uncommitted. | When commits are authorized, the committed blobs MUST match these SHA-256s, or M7 is repeated: `page.tsx` `0d575d8e0d66551d52cf9653724748d5fec8db2467061a3bdebbf62037c4a94f`; `messages.ts` `f859385adce2e157c66b4be1996a4615d92e658e360ef8accd3f58360fbca681`; `index.ts` `113146535fdf42bf3a40a1088d857fceb42450a7e1fa2ffc5389562153dc56a7`; `jobs-status-labels.render.test.tsx` `dea3454eaf993ae8807c451ad7ec6825dd48a4b3de5a55d7c85965acc17ff58e`; `en/jobs.ts` `6dcb2260063024f51de075ec5b6104f45f5f44bfc080330d551bcc66352a9cf0`; `job-status-labels.ts` `f87114cac129da557f643f22a5fec2030c1af41e951de115db319b5c1db15fa3`; `job-status-labels.test.ts` `0790ce06b67e55d4a764193c856504002bc0a6a9a4c868df5e4c0a8d4e2060e4`. Tracked-diff patch-id against `ddbf99e`: `96abf560e3c6d60588dad24d8d852c375372d4d5`. The implementer re-computed all of them. |
| N4 | Optional | M9 candidates still open. | Deferred to M9 (not authorized in this run). |

### M7 round 1 findings: resolution (2026-12-11)

The owner asked for all M7 round 1 findings to be fixed, then M7 and M8 to be run. Still uncommitted (commits not authorized). Both code changes stay inside the Accepted spec: §4.3/§4.4 require the raw value for "a value with no entry", and an inherited property is not an entry (N2); §6 lists the minimum tests, and the extra N1 test only pins §4.3/§4.4's `t`-miss branch. No spec or plan requirement is added, removed or changed. M5 O2 had already left the own-property check to M6's discretion. Evidence: `.superpowers/sdd/2026-12-11-jobs-status-labels-plan/r1-*.log`.

| Id | Resolution | Evidence |
| --- | --- | --- |
| N1 | New characterization test `shows the raw value when a mapped status has no message (characterization)`. A `ClensyI18nProvider` override sets `jobs.status.inProgress` and `bookings.status.confirmed` to `undefined`; `deepMerge` copies the undefined leaf, so `t` misses for a mapped status. Asserts the drawer job badge `IN_PROGRESS`, booking text `CONFIRMED`, list badges `Pending`, `IN_PROGRESS`, `Completed`. **Break M** (`t`-miss branch removed, `return label;`): 1 failed / 8 passed, only this test, `expected 'status.inProgress' to be 'IN_PROGRESS'`. | `r1-breakM2.log`. `r1-breakM.log` is an earlier Break M run on the pre-N2 helper (2 failed / 7 passed: this test and the then-unfixed N2 test); superseded, kept for the record. |
| N2 | `statusLabel` now returns the raw value unless the map has an **own** entry: `if (!Object.prototype.hasOwnProperty.call(keys, status)) return status;` (the repository's existing idiom, `apps/web/lib/account-identity.ts:25`; `Object.hasOwn` would also type-check, since `apps/web`'s `lib` includes `esnext`). New test `shows a status named like an inherited property as its raw value` (job `constructor`, booking `toString`). Fail-first on the previous helper: 1 failed / 8 passed, `TypeError: path.split is not a function`. After the fix: 9 passed. | `r1-failfirst.log`, `r1-pass.log` |
| N3 | Not resolvable without commits, which are not authorized. The approved-bytes rule stands: M7 round 2 records the new SHA-256s, and the eventual commits must match them. | M7 round 2 record |
| N4 | Deferred to M9, which owns documentation and follows M8 (process spec §2.6). Not run here: the owner asked for M7 and M8. | — |

**Re-run break runs on the revised helper:** Break U (no-entry guard removed): 2 failed / 7 passed, the unknown-status test (`TypeError: Cannot read properties of undefined (reading 'split')`) and the new inherited-property test (`TypeError: path.split is not a function`). Break T: 1 failed / 8 passed, only the tone test. Each restored; `page.tsx` numstat against `ddbf99e` is now `20	3`.

**Verification (uncached, worktree):** `@clensy/web` build 0; web `tsc --noEmit` 0; `turbo run lint --force` 6/6; `turbo run test --force` 10/10: web 2842 (2833 + 9), `@clensy/web` 439, api 1481, ui 124, validation 79, client 15. Single-map grep: the same 8 lines. Changed files: the same seven Scope files plus this plan.

### M7 round 2 — Code review (2026-12-11)

**Reviewer:** a second fresh, independent agent (Opus) that did not implement the change, write or review the spec or plan, or do M7 round 1. This record is written by the M6 implementer and cites that review. Worktree untouched (`git status --short` identical before and after); everything ran in its own copy (`/tmp/claude-1000/s/174771242624/scratchpad/m7r2/`, logs in `m7r2-logs/`; `cmp` identical to the worktree files).

```text
Decision: Approved for merge
Subject: fix/247-jobs-status-labels at 2a6b2a8 + the UNCOMMITTED working-tree change set (3 modified, 4 new files, and this plan)
Accepted specification: docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md (revision 3)
Accepted implementation plan: docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md (revision 1, with the M6, M7 round 1 and resolution records)
Live configuration: n/a
Plan tasks reviewed:
- Task 0: ✓ records; commit n/a (owner instruction)
- Task 0A: ✓
- Task 1: ✓ (files byte-identical to round 1); commit n/a
- Task 2: ✓ as revised by the owner-requested resolution; commit n/a
- Task 3: ✓ (re-run)
Verification evidence (reviewer's copy, uncached): turbo run test --force 10/10 (web 2842, @clensy/web 439, api 1481, ui 124, validation 79, client 15); turbo run lint --force 6/6; web tsc --noEmit 0 (the undefined override type-checks); @clensy/web build 0; jobs render test 9 passed; N2 fail-first on the M6 helper 1 failed / 8 passed (path.split is not a function); Break M 1/8, Break U 2/7, Break T 1/8, each only its assigned tests for the stated reason; single-map grep unchanged.
Review summary: implements spec §4.1–§4.4 exactly; the own-property check matches "no entry"; the N1 test reaches the t-miss branch through ClensyI18nProvider → deepMerge → t; no page map, one map per status kind, mapped type intact, translations exact, bookings code and other copy untouched.
Blocking findings: None (no merge blockers)
Gate: merge per human/project norms; held at the owner's stop before commits.
```

| Id | Kind | Finding | Disposition |
| --- | --- | --- | --- |
| R2-1 | Non-blocking | The helper and tests changed after M5; Task 2's Expected lines and the `t`-miss traceability row are out of date. | Acceptable (owner-requested, within the spec, M5 O2). Pointers added to the M6 Deviations line and the traceability row. |
| R2-2 | Non-blocking | `r1-breakM.log` not mentioned; the evidence manifest predates the `r1-*` logs. | `r1-breakM.log` labelled as superseded in the resolution table; manifest refreshed after this record. |
| R2-3 | Non-blocking | Spec §4.3 and §4.5 inv. 1 call the `t`-miss fallback unreachable "with … deep-merged overrides", but an explicit `undefined` override reaches it. Behavior still matches §4.3/§4.4. | **Open, owner decision.** Correcting the Accepted spec's wording is a slice-local amendment (M2/M3), not an M7 or M8 change. Not edited. |
| R2-4 | Non-blocking | N3 and N4 dispositions. | Acceptable. Approved bytes below; N4 stays with M9. |
| R2-5 | Optional | The `Object.hasOwn` reason was wrong (`lib` includes `esnext`). | Wording corrected in the resolution table. |
| R2-6 | Optional | `bookingStatusBadge` (`packages/web/src/bookings/booking-data-table.tsx:228–234`) has the same inherited-property weakness. | Out of scope (spec §2: the table is unchanged). Candidate follow-up issue, not created (no GitHub writes authorized). |

**Approved bytes (SHA-256).** The eventual commits MUST match these, or M7 is repeated. `apps/web/app/app/jobs/page.tsx` `811969addf0b567313a72e0ff6473354b36e2519585394280775bc5d37b076ae`; `packages/web/src/i18n/messages.ts` `f859385adce2e157c66b4be1996a4615d92e658e360ef8accd3f58360fbca681`; `packages/web/src/index.ts` `113146535fdf42bf3a40a1088d857fceb42450a7e1fa2ffc5389562153dc56a7`; `apps/web/lib/jobs-status-labels.render.test.tsx` `5d4aab8ae291e5692450fc6693625120ded03fde9d6d672bcf3eae2c8fbed135`; `packages/web/src/i18n/messages/en/jobs.ts` `6dcb2260063024f51de075ec5b6104f45f5f44bfc080330d551bcc66352a9cf0`; `packages/web/src/jobs/job-status-labels.ts` `f87114cac129da557f643f22a5fec2030c1af41e951de115db319b5c1db15fa3`; `packages/web/src/jobs/job-status-labels.test.ts` `0790ce06b67e55d4a764193c856504002bc0a6a9a4c868df5e4c0a8d4e2060e4`. Tracked-diff patch-id against `ddbf99e` (the 3 tracked files): `054897b6611ae54215a4f79648e3593ec0c945a1`. The implementer re-computed the page, test and patch-id values. These supersede round 1's N3 values.

### M8 — Refactoring: N/A (2026-12-11)

```text
Decision: N/A
Subject: fix/247-jobs-status-labels working tree (M7 round 2 approved bytes)
Scope:
- apps/web/app/app/jobs/page.tsx (statusLabel and its three call sites)
- apps/web/lib/jobs-status-labels.render.test.tsx
- packages/web/src/jobs/job-status-labels.ts, packages/web/src/i18n/messages/en/jobs.ts
Accepted specification: docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md
Accepted implementation plan: docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md
M7 / authorization: Approved for merge (M7 round 2); the owner asked for M8 on 2026-12-11.
Maintainability goals considered:
- One status-label resolver for the jobs page and BookingDataTable: rejected. It needs a new public @clensy/web export and a change to BookingDataTable, which is an API change and outside the spec (§2 keeps the table unchanged); M8 excludes both.
- Merging tJobs/tBookings or the two drawer lookups: rejected; they read different namespaces and maps, and statusLabel already removes the duplication.
- Test file: the three ClensyI18nProvider override renders differ only in the overrides object; a wrapper helper would save two lines each and hide the override under test. Not worth the indirection.
Changes: none
Verification: Before: M7 round 2's uncached run (above). After: not run (no change).
Externally observable behavior changes: None
Gate: N/A — proceed to M9 when documentation is due.
```

### M6 (A1) — Implementation of Amendment A1 (2026-12-11)

Base `782e6a5`; uncommitted (commits only on the owner's request). Evidence: `.superpowers/sdd/2026-12-11-jobs-status-labels-plan/a1-*`.

| Step | Result |
| --- | --- |
| A1-1.1 | Test inserted at the stated anchor, from the plan's block. The block carries no leading blank line, so the implementer added the blank separator line between tests that the file uses and that the pre-validated copy has; without it the numstat would be `13	0`. The test file is byte-identical to the pre-validated copy. |
| A1-1.2 | Fail-first: 1 failed / 26 passed, `TypeError: path.split is not a function`. |
| A1-1.3 | Replacement applied from the plan's block; the component is byte-identical to the pre-validated copy. |
| A1-1.4 | `src/bookings`: 2 files, 29 passed. |
| A1-1.4b | Fallback variant set to `default` (backup + `cp` + `cmp`): 1 failed / 28 passed, only the new test, `expected '<div><div class="hidden sm:block"><di…' to match /<span data-slot="badge" data-variant=…/`. Restored, `cmp` clean. |
| A1-1.5 | `14	0` test, `5	1` component, no other file under `packages/web/src/bookings`. |
| A1-2.1–2.2 | `@clensy/web` build 0; web `tsc --noEmit` 0. |
| A1-2.3 | `turbo run lint --force` 6/6. |
| A1-2.4 | `turbo run test --force` 10/10: `@clensy/web` 440, web 2842, api 1481, ui 124, validation 79, client 15. |
| A1-2.5 | `git status --short`: the spec, this plan and the two Task A1-1 files only. The seven M7 round 2 approved files still match their SHA-256s. |

**Deviation:** the blank separator line in A1-1.1 (formatting only).

### M7 (A1) — Code review of Amendment A1 (2026-12-11)

**Reviewer:** a fresh, independent agent (Opus) that implemented nothing, wrote or reviewed none of the spec, plan or amendment, and did no earlier review. This record is written by the implementer and cites that review. Worktree untouched; everything ran in its own copy (`/tmp/claude-1000/s/174771242624/scratchpad/m7a1/`).

```text
Decision: Approved for merge
Subject: fix/247-jobs-status-labels, the uncommitted A1 change set on HEAD 782e6a5
Accepted specification: docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md (revision 3 + Amendment A1)
Accepted implementation plan: docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md (revision 1 + Amendment A1 revision 2)
Plan tasks reviewed:
- A1-1 Steps 1–5 (incl. 4b): ✓ (Step 1 with the recorded blank-line deviation)
- A1-2 Steps 1–5: ✓
Verification evidence (reviewer's copy, uncached): fail-first on 782e6a5's component 1 failed / 26 passed (TypeError: path.split is not a function); src/bookings 29 passed; Step 4b break 1 failed / 28 passed, only the new test; @clensy/web build 0; web tsc 0; turbo lint --force 6/6; turbo test --force 10/10 (@clensy/web 440, web 2842, api 1481, ui 124, validation 79, client 15); the seven M7 round 2 files unchanged at HEAD and in the tree; no other production change.
Review summary: the narrowest fix meeting §4.6; four statuses, other unknown statuses, the t-miss fallback and BOOKING_STATUS_LABEL_KEYS unchanged (inv. 7); the test is non-vacuous on both the throw and the badge variant.
Blocking findings: None (no merge blockers)
Gate: merge per human/project norms; commits only on the owner's request.
```

| Id | Kind | Finding | Disposition |
| --- | --- | --- | --- |
| N1 | Non-blocking | The "M5 history (A1)" row had a third cell, hiding round 2 and the decision in rendered Markdown. | Fixed: round 2 is its own row. |
| N2 | Non-blocking | The A1 section intro still called spec A1 "Draft". | Fixed: "Accepted 2026-12-11". |
| N3 | Non-blocking | No inventory row for the reviewer's copy. | Fixed: row added (and one for the M6 (A1) helper file). |
| O1 | Optional | §1.1 and §4.6 cite `booking-data-table.tsx:228–234` at `ddbf99e`. | No change: correct as pinned to `ddbf99e`. |

**Approved bytes (A1).** `packages/web/src/bookings/booking-data-table.tsx` `08c5a19744e9dcc346d5639890ca9214c74c7249d8a57ce9895c2051c283be6a`; `packages/web/src/bookings/booking-data-table.test.tsx` `84608937bffe27ca7daff0c2ac7c3724f8177ef344f5c95a25ea557b8059a3d7`. A commit of A1 MUST contain exactly these, and the seven M7 round 2 files MUST stay as listed there, or M7 is repeated. The N1–N3 fixes above change only this plan.

### M8 (A1) — Refactoring: N/A (2026-12-11)

```text
Decision: N/A
Subject: fix/247-jobs-status-labels, A1 approved bytes
Scope:
- packages/web/src/bookings/booking-data-table.tsx (bookingStatusBadge)
- packages/web/src/bookings/booking-data-table.test.tsx (the A1 case)
Accepted specification: docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md (+ A1)
Accepted implementation plan: docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md (+ A1)
M7 / authorization: Approved for merge (M7 (A1)); the owner asked for M8.
Maintainability goals considered:
- Share one own-entry status resolver between bookingStatusBadge and the jobs page's statusLabel: rejected for the same reason as M8 before A1; it needs a new public @clensy/web export (an API change), which M8 excludes.
- Name the own-entry check as a local helper in booking-data-table.tsx: rejected; it has one call site, and the inline comment already names the rule.
Changes: none
Verification: Before: M7 (A1)'s uncached run. After: not run (no change).
Externally observable behavior changes: None
Gate: N/A — proceed to M9 when documentation is due.
```

### M9 — Documentation (2026-12-11)

```text
Decision: Complete
Subject: fix/247-jobs-status-labels (head 75d2fd7; not merged, not pushed)
Accepted specification: docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md (revision 3 + Amendment A1)
Accepted implementation plan: docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md (revision 1 + Amendment A1 revision 2)
M7: Approved for merge (round 2 on b3c9d09/5d5a487 bytes; M7 (A1) on 7d8fa23 bytes)
M8: N/A (both rounds)
Documentation scope:
- docs/superpowers/README.md
- packages/web/README.md
- this plan (M9 and M10 records)
Updated artifacts:
- docs/superpowers/README.md ← spec Accepted with Amendment A1; plan added (M9 candidate 1)
- packages/web/README.md ← JOB_STATUS_LABEL_KEYS, JobStatus and the jobs namespace exported (b3c9d09); own-entry fallback in BookingDataTable (7d8fa23, spec §4.6) (M9 candidate 2)
Editorial changes:
- None
Content updates:
- Web console spec index: new "Jobs status labels" row, Accepted, with Amendment A1 (#247)
- Plans count 91 → 92 (92 plan files in plans/ on this branch)
- packages/web README: the booking-status paragraph names the /app/jobs drawer as a consumer and the own-entry fallback; a new paragraph describes JOB_STATUS_LABEL_KEYS, JobStatus and the jobs namespace
Verification:
- Links checked: both new spec links and the jobs source paths resolve from each README's directory
- Heading hierarchy checked: no headings added
- Status consistency checked: index "Accepted, with Amendment A1" matches the spec's Status row
- Cross-references checked: exports named match packages/web/src/index.ts:7–8
- Terminology checked: "own entry" as defined in spec §3 (A1)
- Duplicates / outdated refs checked: no other index row for #247; history/shipped-slices.md not applicable (no API behavior change)
- Formatting: prettier is not installed at the workspace root, so no prettier check was run; the edits follow the surrounding row and paragraph style
Gate: Documentation complete. Code/behavior/contracts unchanged by this stage.
```

### M10 — Workflow validation: N/A (2026-12-11)

No workflow asset changed: `git diff --name-only main -- docs/workflows workflow.yaml .claude` is empty. Per CLAUDE.md and the #231 precedent, M10 is N/A.

### Branch update against `main` and M7 on the updated head (2026-12-11)

Merge preflight step 3, on the owner's request to update the branch and push.

| Item | Value |
| --- | --- |
| `A` (approved slice head) | `b0a650c48a8ad394e519664393655040c4f34e4c` |
| `M` (merge base) | `ddbf99e8661fba8dbde534fe1113e94e1cb1b705` |
| `B` (merged `main`, #270) | `7686f09f211e1afac37c81fdad4628dff7f9b027` |
| Merge commit | `fe7de5635d6fb9c8a3b5b3d1a11af2a0b01ab9d5`, no conflicts |
| Follow-up commit | `e523040`: plan count 92 → 93 (#182 and this slice had each set 92; 93 plan files) |
| `N` (pushed head) | `e523040b0be78dc74993d02f9efdc9b9f682aba7` |
| Patch IDs | `git diff M A` `725bcae2e7b44d3df35367a71733b84364026d1d`; `git diff B N` `4ab546c0cad1343a6564878ae711f7856f381338` |
| Slice files `git diff --no-renames --name-only M A` | 13 files: the nine approved source and test files, the spec, this plan, `docs/superpowers/README.md`, `packages/web/README.md` |
| Update files `git diff --no-renames --name-only M B` | 26 files (#182) |
| 1. No conflicts | Pass |
| 2. Identical slice diff | Fail (patch IDs differ) |
| 3. No overlap | Fail: `docs/superpowers/README.md`, `packages/web/README.md` |
| 4. No dependency or shared-configuration change | Pass |
| Outcome | No carry-over; fresh M7 on `N` |
| Local checks on `N` | `turbo run lint --force` 6/6; `turbo run test --force` 10/10 (web 2858, `@clensy/web` 452, api 1482, ui 124, validation 79, client 15); web `tsc --noEmit` 0 |

**M7 on `N` — Approved for merge.** Reviewer: a fresh, independent agent (Opus) that implemented nothing and did no earlier review; it ran everything in its own copy (`/tmp/claude-1000/s/174771242624/scratchpad/m7n/`). It found `git diff B N` equal to the approved slice plus the one-line plan count; all nine approved files byte-identical to the "M7 round 2" and "M7 (A1)" lists; both merged READMEs keeping #182's and #247's content; no #182 change touching the slice's code; uncached lint 6/6, test 10/10 (counts above), web `tsc` 0, `@clensy/web` build 0. Approved head `e523040`.

| Id | Kind | Finding | Disposition |
| --- | --- | --- | --- |
| 1 | Non-blocking | The PR description gave the `git diff B N` patch ID as `e1981abf…`, which is the patch ID at the merge commit `fe7de56`, not at `N`. | Fixed in the PR description and recorded correctly above (`4ab546c0…`). Condition 2 fails either way; the outcome stands. |
| 2 | Optional | `statusLabel` treats a message equal to its own key as a miss. | No change: spec §4.3 and the `bookingStatusBadge` idiom. |

Readiness run on `e523040`: `mergeStateStatus` `CLEAN`, all four required checks passed. This record is a docs-only commit on top of the approved head.
