# Booking Edit Form Status Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 3) |
| Revision | 3 — 2026-12-08. Wording only: M5 round 2 non-blocking finding R2-N1 (Review Focus 1, M5 history). Revision 2 (SHA-256 `5891162d4ef413bb99419b1445b1b3e0568a66087d45a4976a3aa007e40f40c0`) was the subject of M5 round 2. Revision 2 — 2026-12-08. M5 round 1 return: blocking finding B1 (Task 3 Step 4 Break A), and non-blocking N1 (Task 2 coverage claim, traceability row for inv. 5) and N2 (CI does not type-check `@clensy/web`; Review Focus 1). Optional O1 is intentionally not applied, by owner decision. Scope and task order are unchanged. Revision 1 (SHA-256 `af1748baa49de0ddb7e31d27b5ca6dd8a0d59dbd632bff07811bb3c8f3243a47`) was the subject of M5 round 1. |
| M5 history | **Round 1 — Returned for revision**, 2026-12-08, on revision 1. The reviewer was a fresh agent, on the most capable model, that did not author the plan or the spec. It executed the plan in a throwaway detached worktree at `b1ed5a0`, since removed. Every command and Expected line matched except Break A. Baseline: `@clensy/web` `src/bookings` 26/26, delete test 8/8. Task 1 fail-first 2/2 failed as predicted; the guard gave TS2322 without the directive and TS2578 with a `Record` type; ESLint accepted it. Task 2 markup for all statuses, an unknown status and a `t` miss was byte-identical before and after. Task 3 fail-first gave 3 failed, 2 passed with the predicted messages; after the fix 13/13 passed across both files; numstat `4	3`. Task 4: both `tsc` runs, `turbo run lint --force` (6/6) and `turbo run test --force` (10/10: web 2695, `@clensy/web` 433, api 1426, ui 124, validation 79, client 15) exited 0. **B1 (blocking):** Break A, as worded, is a no-op on the unchanged page, where display text equals the value. **N1:** Task 2 overclaimed what the existing table tests pin. **N2:** CI does not run `@clensy/web`'s `tsc`. **O1 (optional):** derive the test's status list from the map's keys. **Round 2 — Accepted, no blocking findings**, 2026-12-08, on revision 2. A different fresh agent, on the most capable model, that did not author the plan or the spec and was not the round 1 reviewer. It confirmed that revision 2 differs from revision 1 only by the approved B1, N1 and N2 corrections and the header rows. It reproduced B1 in a throwaway detached worktree at `b1ed5a0`, since removed: on the unchanged page, Break A (`value={status.toLowerCase()}`) gave 4 failed, 1 passed, with the values characterization test failing on `expected [ 'pending', … ] to deeply equal [ 'PENDING', … ]` and the label test passing; Break B gave 4 failed, 1 passed, with the label test failing on `expected 'Booking status' to be 'Status'` and the values test passing. It confirmed N1 against `booking-data-table.test.tsx:190–214` and `booking-data-table.tsx:152–156, 231–235` (Task 2 applied: 28/28, `@clensy/web` `build` exit 0). **R2-N1 (non-blocking):** round 1's N2 premise was incorrect, so revision 2's N2 sentence was false. CI does run `@clensy/web`'s `tsc`: CI's Test job runs `pnpm run test` (`.github/workflows/ci.yml:53`), that is `turbo run test`; `turbo.json` gives `test` `dependsOn: ["^build"]`; `apps/web/package.json:18` depends on `@clensy/web`; and `packages/web/package.json:7` defines `build` as `tsc --noEmit` over `src`, test files included. `turbo run test --dry-run=json` lists `@clensy/web#build` among `web#test`'s dependencies, and CI sets only the pnpm cache, with no turbo remote cache. With the export typed `Readonly<Record<…>>`, `turbo run test --filter=web --force` exited 2 with `@clensy/web:build: src/bookings/booking-status-labels.test.ts(11,1): error TS2578: Unused '@ts-expect-error' directive.` and `Failed: @clensy/web#build`. The author re-read `turbo.json`, `ci.yml` and `apps/web/package.json` and confirmed the configuration. Revision 3 corrects Review Focus 1. |
| M5 decision | **Accepted** — 2026-12-08, by the owner, on revision 3, on M5 round 2's Accept with R2-N1 applied. Revision 3 was accepted at SHA-256 `2c718234181f44183eb45c3374245f3feefeb79d05ef19377b65055b76c0e49b`; that value is from before this row was filled in. The owner found that the round 2 evidence (the CI configuration and the reproduced TS2578 failure) shows the guard is protected by CI's required Test job, which is stronger than revision 2 stated. The owner did not require a third independent M5 review, and asked that the evidence above be recorded so M7 can verify it independently. The owner authorized M6 under revision 3, including Task 0 Step 3: local commits only, each containing only its planned files. Push and PR need separate approval. The owner requires a stop after M6, before M7. M7 needs a fresh, independent reviewer (application code). |
| Date | 2026-12-08 |
| Tracking issue | [#248](https://github.com/rexescario-dev/clensy-platform/issues/248) |
| Branch | `fix/248-booking-edit-status-labels`, from `origin/main` at `b10c728`. Worktree: `.worktrees/248`. Spec commits: `edaeab1` (revision 1), `b1ed5a0` (revision 2). The M3 acceptance record is an uncommitted edit to the spec (Task 0 Step 3). |
| Scope | `packages/web` and `apps/web`. Production: `packages/web/src/bookings/booking-status-labels.ts` (new), `packages/web/src/index.ts`, `packages/web/src/bookings/booking-data-table.tsx`, `apps/web/app/app/bookings/page.tsx`. Tests: `packages/web/src/bookings/booking-status-labels.test.ts` (new), `apps/web/lib/bookings-edit-status.render.test.tsx` (new), `apps/web/lib/bookings-delete.interaction.test.tsx` (mock only). |
| Implements (Accepted) | [Translated Booking Statuses in the Booking Edit Form — Design](../specs/2026-12-08-booking-edit-status-labels-design.md), Status **Accepted** (owner, 2026-12-08, revision 2 at `b1ed5a0`, content SHA-256 `c69330c20d985a74056ff733825123218e9665a96007acd5fc86f9dad4c33cbe` before the M3 decision row was filled in). |
| Relies on (Accepted) | The specs that spec relies on, through it: [Bookings](../specs/2026-08-22-bookings-design.md) §4.6, [`BookingDataTable` sorting and pagination](../specs/2026-09-21-booking-datatable-sorting-pagination-design.md) §4.5, [Single-App i18n Provider](../specs/2026-10-02-single-app-i18n-provider-design.md), [`@clensy/web` and the login form](../specs/2026-09-19-clensy-web-login-form-design.md). This plan adds no dependency of its own. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. The new module's file name, test file names and titles, the table's local variant name, and task grouping are planning decisions, not product semantics. |
| Edit anchors | Every edit is located by **quoted code**, not by line number. Line numbers are from `b10c728` and are for orientation only. |

**Goal:** The `/app/bookings` drawer's edit form shows its Status label and status options through `bookings` messages ("Pending", "Confirmed", "Cancelled", "Completed"), using one shared, exported status→key map that `BookingDataTable` also reads. Option values and submitted data are unchanged (spec §1, §4).

**Architecture:** A new `@clensy/web` module exports `BOOKING_STATUS_LABEL_KEYS` with the spec's mapped type (§4.1). `BookingDataTable` drops the keys from its local config and keeps only the badge variant locally (§4.2). `BookingDetailDrawer` in `page.tsx` calls `useClensyTranslations('bookings')` and renders `t('columns.status')` and `t(BOOKING_STATUS_LABEL_KEYS[status])` (§4.3).

**Tech Stack:** React 19, Next.js (`apps/web`), Vitest. `@clensy/web` tests run in Node with `renderToStaticMarkup`. `apps/web/lib` page tests run in jsdom with `createRoot` and `act`, and with no Testing Library. With no provider, `useClensyTranslations` falls back to `@clensy/web`'s default English messages. `packages/web/tsconfig.json` includes `src`, so `tsc --noEmit` (the package's `build` script) type-checks its test files too.

**Pre-validation:** none claimed. No command below has been run against this plan's edits. The only command run during M3/M4 was the TypeScript check of the §4.1 mapped type, recorded in the spec's M3 history.

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- `BOOKING_STATUS_LABEL_KEYS` has exactly the type `` { readonly [S in BookingStatus]: `status.${Lowercase<S>}` } ``. **Do not substitute `Record<BookingStatus, …>`** (§4.1, M3 R1-1).
- It is exported from `packages/web/src/index.ts` (§4.1).
- `BOOKING_STATUS_LABEL_KEYS` is the only status → status label key map in production source. Tests may spell keys (§4.4 inv. 3).
- The table's rendered output is unchanged, including the unknown-status and `t`-miss fallbacks to the raw status (§4.2, §4.4 inv. 5).
- The form's label is `t('columns.status')`. Each option is `<option key={status} value={status}>{t(BOOKING_STATUS_LABEL_KEYS[status])}</option>` (§4.3).
- Option values, option order, `BOOKING_STATUSES`, the select's `id`, `name`, `value` binding and `onChange`, and the submitted `updateBooking` input are unchanged (§4.3, §4.4 inv. 2).
- `@clensy/web` messages are unchanged: no key added, renamed or reworded (§4.4 inv. 4).
- No other drawer or form label changes (§4.4 inv. 6).
- Expected text in tests is a **literal English string**, never built with `t(...)`.

## Non-goals of this plan

- Translating any other drawer or create-dialog label (spec §9 follow-on). No follow-up issue is created by this plan.
- Exporting a status list or badge variants from `@clensy/web` (spec §8).
- A browser or end-to-end check (spec §8).
- Documentation edits. Candidate M9 items are listed under "M9 candidates" below; they are not tasks of this plan.

## Review Focus

1. **Mapped type, enforced by the compiler.** Task 1's test carries a one-line `// @ts-expect-error` assignment of a swapped map to `typeof BOOKING_STATUS_LABEL_KEYS`. If the export were typed with `Record`, the swapped line would compile, the directive would be unused, and `tsc` would fail with TS2578. Vitest does not type-check. The guard runs in Task 1 Step 5 and Task 4 Step 1, and also in Task 4 Step 4 and CI's Test job: `turbo run test` runs `@clensy/web#build` (`tsc --noEmit`, which includes `src` test files) as a `^build` dependency of `web#test`. CI's Lint job type-checks only `apps/api` and `apps/web` directly.
2. **The table really reads the shared map.** Task 2 Step 3 is a probe, outside the commit: a swapped key in the shared map must make the table's existing status test fail.
3. **Fail first on `main`.** In Task 3, the option-text test, the raw-text test and the override test each fail on the unchanged page, as separate `it` cases, so each failure is shown on its own (spec §6: "the negative check and the override case … MUST fail on `main`").
4. **Characterization tests.** Two of the new page tests pin behavior that is already correct on `main`: option values and the English "Status" label. They are labelled and each has a break run (Task 3 Step 4).
5. **The delete test changes only its mock.** Its assertions are unchanged (spec §6.3).

---

### Task 0: Prepare the worktree and commit the docs (type: code — environment setup)

- [ ] **Step 1:** In `.worktrees/248`, run `corepack pnpm install --frozen-lockfile`. Expected: exit 0, and `git status --short` shows no change to `pnpm-lock.yaml`.
- [ ] **Step 2: Baseline.** Run:
  - `corepack pnpm --filter @clensy/web exec vitest run src/bookings`. Expected: 1 file, all pass. Record the count.
  - `corepack pnpm --filter web exec vitest run lib/bookings-delete.interaction.test.tsx`. Expected: 1 file, all pass. Record the count.
- [ ] **Step 3: Commit the docs.** This step runs only after M5 Accepted and the owner authorized commits. Two commits:
  1. `git add docs/superpowers/specs/2026-12-08-booking-edit-status-labels-design.md`, then `git commit -m "docs(248): record the M3 acceptance of the spec"`. Expected: `git show --stat HEAD` lists exactly that file.
  2. `git add docs/superpowers/plans/2026-12-08-booking-edit-status-labels-plan.md`, then `git commit -m "docs(248): add the Accepted plan for translated statuses in the booking edit form"`. Expected: `git show --stat HEAD` lists exactly that file.

  No commit carries a `Co-Authored-By: Claude` trailer (owner's standing git instructions; #233 M7 round 1).

### Task 1: Shared `BOOKING_STATUS_LABEL_KEYS` export (type: code, TDD) — spec §4.1

**Files:**
- Create: `packages/web/src/bookings/booking-status-labels.test.ts`
- Create: `packages/web/src/bookings/booking-status-labels.ts`
- Modify: `packages/web/src/index.ts`

- [ ] **Step 1: Write the failing test.** Create `packages/web/src/bookings/booking-status-labels.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { BOOKING_STATUS_LABEL_KEYS } from '../index';
import { getDefaultMessages } from '../i18n/messages';
import type { BookingStatus } from './booking-data-table';

const STATUSES: BookingStatus[] = ['CANCELLED', 'COMPLETED', 'CONFIRMED', 'PENDING'];

// Spec §4.1 (M3 R1-1): each entry must name its own status's key. With a
// Record type this line would compile, and tsc would report this directive
// as unused. Keep it on one line: tsc reports the error on the property.
// @ts-expect-error -- 'status.pending' is not assignable to 'status.cancelled'.
const swapped: typeof BOOKING_STATUS_LABEL_KEYS = { CANCELLED: 'status.pending', COMPLETED: 'status.completed', CONFIRMED: 'status.confirmed', PENDING: 'status.pending' };
void swapped;

describe('BOOKING_STATUS_LABEL_KEYS (#248)', () => {
  it('maps each status to its own bookings message key, from the package entry', () => {
    expect(BOOKING_STATUS_LABEL_KEYS).toEqual({
      CANCELLED: 'status.cancelled',
      COMPLETED: 'status.completed',
      CONFIRMED: 'status.confirmed',
      PENDING: 'status.pending',
    });
  });

  it('resolves every key to a string in the default English bookings catalog', () => {
    const { bookings } = getDefaultMessages();
    for (const status of STATUSES) {
      const key = BOOKING_STATUS_LABEL_KEYS[status];
      const value = key
        .split('.')
        .reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], bookings);
      expect(typeof value, key).toBe('string');
    }
  });
});
```

- [ ] **Step 2: Run and see it fail.** Run `corepack pnpm --filter @clensy/web exec vitest run src/bookings/booking-status-labels.test.ts`. Expected: both tests fail, because `BOOKING_STATUS_LABEL_KEYS` is not exported yet: `toEqual` receives `undefined` in the first test, and reading a key of `undefined` throws a `TypeError` in the second. Record the exact messages.
- [ ] **Step 3: Implement.** Create `packages/web/src/bookings/booking-status-labels.ts`:

```ts
import type { BookingStatus } from './booking-data-table';

// The one status → `bookings` message key map (#248, spec
// 2026-12-08-booking-edit-status-labels §4.1). BookingDataTable and the
// /app/bookings edit form both read it. A mapped type, not Record: each
// entry must name its own status's key, so a swapped key does not compile.
export const BOOKING_STATUS_LABEL_KEYS: { readonly [S in BookingStatus]: `status.${Lowercase<S>}` } = {
  CANCELLED: 'status.cancelled',
  COMPLETED: 'status.completed',
  CONFIRMED: 'status.confirmed',
  PENDING: 'status.pending',
};
```

  In `packages/web/src/index.ts`, immediately after this line:

```ts
export type { Booking, BookingStatus, BookingDataTableProps } from './bookings/booking-data-table';
```

  add:

```ts
export { BOOKING_STATUS_LABEL_KEYS } from './bookings/booking-status-labels';
```

- [ ] **Step 4: Run and see it pass.** Run the Step 2 command. Expected: 2 tests, both pass.
- [ ] **Step 5: Type-check, including the mapped-type guard.** Run `corepack pnpm --filter @clensy/web run build` (`tsc --noEmit`). Expected: exit 0. Then the guard probe, outside the commit: temporarily change the export's type annotation to `` Readonly<Record<BookingStatus, `status.${Lowercase<BookingStatus>}`>> `` and re-run. Expected: exit non-zero with TS2578 ("Unused '@ts-expect-error' directive") on the test's directive line. Restore the annotation exactly, re-run, and expect exit 0. Check that `git diff` of the module matches Step 3. Do not stash. Record both outputs in the M6 record.
- [ ] **Step 6: Commit.** `git add packages/web/src/bookings/booking-status-labels.ts packages/web/src/bookings/booking-status-labels.test.ts packages/web/src/index.ts`, then `git commit -m "feat(web): export the shared booking status label keys (#248)"`. Expected: `git show --stat HEAD` lists exactly those three files.

### Task 2: `BookingDataTable` reads keys from the shared map (type: code; refactor guarded by existing tests) — spec §4.2

**Files:**
- Modify: `packages/web/src/bookings/booking-data-table.tsx`

The table's existing tests (`booking-data-table.test.tsx`) are not changed, and no new test is added in this task. They pin the translated status labels and the unknown-status fallback. They do not assert badge variants or the `t`-miss fallback; the quoted replacement keeps both (each status keeps its variant; `!variant` matches `!config` because every variant is a non-empty string; `label === labelKey` matches `label === config.labelKey`), and M7 checks this in the diff.

- [ ] **Step 1: Implement.** In `packages/web/src/bookings/booking-data-table.tsx`:

  (a) After `import { useClensyTranslations } from '../i18n/use-clensy-translations';` add:

```ts
import { BOOKING_STATUS_LABEL_KEYS } from './booking-status-labels';
```

  (b) Replace this block:

```ts
interface BookingStatusConfig {
  variant: BadgeVariant;
  labelKey: string;
}

// One centralized status → { Badge variant, translation key } lookup — not
// two independently-maintained maps. row.status crosses a GraphQL API
// boundary this component does not control, so a status value outside the
// four known members (e.g. the backend ships a fifth status before this
// table is updated) must degrade safely rather than render undefined/throw.
const BOOKING_STATUS_CONFIG: Record<BookingStatus, BookingStatusConfig> = {
  CANCELLED: { variant: 'destructive', labelKey: 'status.cancelled' },
  COMPLETED: { variant: 'secondary', labelKey: 'status.completed' },
  CONFIRMED: { variant: 'default', labelKey: 'status.confirmed' },
  PENDING: { variant: 'outline', labelKey: 'status.pending' },
};
```

  with:

```ts
// Status → Badge variant. The label key comes from the shared
// BOOKING_STATUS_LABEL_KEYS (#248), the one status → key map. row.status
// crosses a GraphQL API boundary this component does not control, so a
// status value outside the four known members (e.g. the backend ships a
// fifth status before this table is updated) must degrade safely rather
// than render undefined/throw.
const BOOKING_STATUS_VARIANT: Record<BookingStatus, BadgeVariant> = {
  CANCELLED: 'destructive',
  COMPLETED: 'secondary',
  CONFIRMED: 'default',
  PENDING: 'outline',
};
```

  (c) Replace this function body:

```ts
  const config = BOOKING_STATUS_CONFIG[status];
  if (!config) return { variant: 'outline', label: status };
  const label = t(config.labelKey);
  return { variant: config.variant, label: label === config.labelKey ? status : label }; // t() returns the key itself on a miss
```

  with:

```ts
  const variant = BOOKING_STATUS_VARIANT[status];
  if (!variant) return { variant: 'outline', label: status };
  const labelKey = BOOKING_STATUS_LABEL_KEYS[status];
  const label = t(labelKey);
  return { variant, label: label === labelKey ? status : label }; // t() returns the key itself on a miss
```

  The variant mapping (`PENDING → outline`, `CONFIRMED → default`, `COMPLETED → secondary`, `CANCELLED → destructive`) and both fallbacks are unchanged.

- [ ] **Step 2: Run the table tests.** Run `corepack pnpm --filter @clensy/web exec vitest run src/bookings`. Expected: every test passes; the count is the Task 0 baseline plus Task 1's 2.
- [ ] **Step 3: Probe (evidence, outside the commit).** Temporarily set `PENDING: 'status.confirmed'` in `booking-status-labels.ts` and run the Step 2 command, ignoring the type error (Vitest does not type-check). Expected: `booking-data-table.test.tsx`'s test `renders each BookingStatus as a Badge with the correct translated label` fails (the `PENDING` row renders "Confirmed", so the expected "Pending" is missing), and Task 1's first test fails. Restore the value exactly and check that `git diff -- packages/web/src/bookings/booking-status-labels.ts` is empty. Do not stash. Record the result in the M6 record.
- [ ] **Step 4: Single-map check.** Run `git grep -n -E "status\.(pending|confirmed|cancelled|completed)" -- apps packages ':!*.test.*' ':!**/messages/**'`. Expected: only the four lines in `packages/web/src/bookings/booking-status-labels.ts`.
- [ ] **Step 5: Commit.** `git add packages/web/src/bookings/booking-data-table.tsx`, then `git commit -m "refactor(web): read BookingDataTable status keys from the shared map (#248)"`. Expected: `git show --stat HEAD` lists exactly that file.

### Task 3: Translated label and options in the edit form (type: code, TDD) — spec §4.3, §6.1, §6.3

**Files:**
- Modify (mock only): `apps/web/lib/bookings-delete.interaction.test.tsx`
- Create: `apps/web/lib/bookings-edit-status.render.test.tsx`
- Modify: `apps/web/app/app/bookings/page.tsx`

- [ ] **Step 1: Make the delete test's mock partial.** In `apps/web/lib/bookings-delete.interaction.test.tsx`, replace:

```tsx
vi.mock('@clensy/web', () => ({ BookingDataTable: () => null }));
```

  with:

```tsx
vi.mock('@clensy/web', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/web')>()),
  BookingDataTable: () => null,
}));
```

  Change nothing else in the file. Run `corepack pnpm --filter web exec vitest run lib/bookings-delete.interaction.test.tsx`. Expected: the Task 0 baseline count, all pass, on the unchanged page. Without this change the page edit in Step 5 would make every test here fail, because the mock would not define the page's new `@clensy/web` imports.

- [ ] **Step 2: Write the new tests.** Create `apps/web/lib/bookings-edit-status.render.test.tsx`:

```tsx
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
```

- [ ] **Step 3: Run and see them fail.** Run `corepack pnpm --filter web exec vitest run lib/bookings-edit-status.render.test.tsx`. Expected: 5 tests, 3 failed and 2 passed.
  - `shows each status option in words, in order` fails: it receives `['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']`.
  - `shows no raw status as option text` fails: it receives all four raw values instead of `[]`.
  - `takes the label and option text from overridden bookings messages` fails on its first assertion: `expected 'Status' to be 'Booking state'`. Vitest stops there, so the option assertion is not reached on `main`.
  - Both `(characterization)` tests pass.

  Record the exact messages.
- [ ] **Step 4: Characterization break runs (evidence, outside the commit).** Make each break temporarily in `page.tsx`, run the Step 3 command, record the result, then restore `page.tsx` exactly and check that `git diff -- apps/web/app/app/bookings/page.tsx` is empty. Do not stash.
  - **Break A: the options' values are no longer the `BookingStatus` enum values (for example, `value={status.toLowerCase()}`).** Expected: `keeps the BookingStatus values as option values, in order (characterization)` fails, in addition to the three Step 3 failures; `labels the field "Status" (characterization)` still passes.
  - **Break B: the Status field's label shows a different text.** Expected: `labels the field "Status" (characterization)` fails, in addition to the three Step 3 failures.

  M6 chooses the source edit that produces each named behavior.
- [ ] **Step 5: Implement.** In `apps/web/app/app/bookings/page.tsx`:

  (a) Replace:

```tsx
import { BookingDataTable, type Booking } from '@clensy/web';
```

  with:

```tsx
import { BOOKING_STATUS_LABEL_KEYS, BookingDataTable, type Booking, useClensyTranslations } from '@clensy/web';
```

  (b) In `BookingDetailDrawer`, replace:

```tsx
  const [createJob, { loading: creatingJob }] = useCreateJobFromBookingMutation();
  const { success } = useToast();
```

  with:

```tsx
  const [createJob, { loading: creatingJob }] = useCreateJobFromBookingMutation();
  const { success } = useToast();
  const t = useClensyTranslations('bookings');
```

  (c) Replace:

```tsx
              <label htmlFor="edit-status" className="text-sm font-medium text-slate-700">
                Status
              </label>
```

  with:

```tsx
              <label htmlFor="edit-status" className="text-sm font-medium text-slate-700">
                {t('columns.status')}
              </label>
```

  (d) Replace:

```tsx
                {BOOKING_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
```

  with:

```tsx
                {BOOKING_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(BOOKING_STATUS_LABEL_KEYS[status])}
                  </option>
                ))}
```

  Make no other edit. `BOOKING_STATUSES` stays in `page.tsx`, unchanged.

- [ ] **Step 6: Run and see them pass.** Run `corepack pnpm --filter web exec vitest run lib/bookings-edit-status.render.test.tsx lib/bookings-delete.interaction.test.tsx`. Expected: 2 files; the new file 5/5, and the delete file at its Task 0 baseline count, all passing.
- [ ] **Step 7: Check the production diff.** Run `git diff --numstat -- apps/web/app/app/bookings/page.tsx`. Expected: `4	3	apps/web/app/app/bookings/page.tsx`. The import, label and option lines are each one changed line (1 added, 1 removed), and the `t` declaration is one added line. If the count differs, explain it in the M6 record from the actual hunks; do not edit to match.
- [ ] **Step 8: Commit.** `git add apps/web/app/app/bookings/page.tsx apps/web/lib/bookings-edit-status.render.test.tsx apps/web/lib/bookings-delete.interaction.test.tsx`, then `git commit -m "fix(web): translate the booking edit form's status label and options (#248)"`. Expected: `git show --stat HEAD` lists exactly those three files.

### Task 4: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter @clensy/web run build`. Expected: exit 0 (includes Task 1's `@ts-expect-error` guard).
- [ ] **Step 2:** `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0. This checks that `apps/web` indexes `BOOKING_STATUS_LABEL_KEYS` with `@clensy/client`'s `BookingStatus`.
- [ ] **Step 3:** `corepack pnpm run lint`. Expected: exit 0. If turbo reports a cache hit, re-run uncached with `corepack pnpm exec turbo run lint --force`.
- [ ] **Step 4:** `corepack pnpm run test`. Expected: every package's tests pass. If turbo reports a cache hit, re-run uncached with `corepack pnpm exec turbo run test --force`. Record each package's count.
- [ ] **Step 5:** Repeat Task 2 Step 4's single-map check. Expected: the same result.
- [ ] **Step 6:** `git diff --stat b10c728..HEAD`. Expected: only the seven Scope files, the spec and this plan. No file under `packages/web/src/i18n/messages/` appears.

If a step fails for a reason outside this slice's files, stop and report it. Do not change unrelated files to make it pass.

## Traceability

| Spec requirement | Task |
| --- | --- |
| §4.1 export, mapped type, from `src/index.ts` | Task 1 Steps 1–5 (`toEqual`, `@ts-expect-error` guard and its probe) |
| §4.2 table reads keys from the shared map; output unchanged | Task 2 Steps 1–3 (existing tests unchanged; swap probe) |
| §4.3 label `t('columns.status')`, options `t(BOOKING_STATUS_LABEL_KEYS[status])` | Task 3 Steps 2–6 |
| §4.3 no raw-status fallback in the form; `t` miss unreachable | Task 1 Step 1 (every key resolves in the default catalog) |
| §4.4 inv. 1, no raw option text | Task 3 test `shows no raw status as option text` |
| §4.4 inv. 2, option values and order unchanged | Task 3 characterization test and Break A |
| §4.4 inv. 3, one map in production source; overrides reach both screens | Task 2 Steps 3–4, Task 4 Step 5, Task 3 override test |
| §4.4 inv. 4, messages unchanged | Task 4 Step 6 |
| §4.4 inv. 5, table output unchanged | Task 2 Step 2 (existing table tests unchanged) and the Step 1 diff (variants, `t`-miss fallback) |
| §4.4 inv. 6, no other label changes | Task 3 Step 7 (diff limited to the four edits) |
| §6.1 edit form test, including the override case | Task 3 Steps 2–3 |
| §6.2 export test | Task 1 Step 1 |
| §6.3 table test unchanged; delete test mock only | Task 2 Step 2, Task 3 Step 1 |
| §9 follow-on (other labels) | Not implemented. |

## Risks and uncertainties (execution only)

- **Worktree dependencies:** `.worktrees/248` has no `node_modules` until Task 0 Step 1.
- **`pnpm` on PATH:** `pnpm` is not on PATH here; `corepack pnpm` (10.30.3) works. turbo's `run lint` and `run test` may need a corepack shim on PATH (`corepack enable --install-directory <dir>`), as in #233. This changes no expected result.
- **Shared stash:** do not stash. Every probe and break run is reverted by hand and checked with `git diff`.
- **Drawer rendering in jsdom (uncertain, not pre-validated).** The new test assumes the drawer renders its form synchronously under `act`, as `bookings-delete.interaction.test.tsx` already relies on for the delete trigger. If `select#edit-status` is not found, stop and report; do not change production code to make the test find it.
- **Provider placement in the override case (uncertain, not pre-validated).** The override case wraps `ToastProvider` and the page in `ClensyI18nProvider`. It relies on the partial `@clensy/web` mock sharing the real module's context object with the page. If the override does not apply, stop and report.
- **Task 3 Step 7 count.** The stated `4	3` is derived from the four edits, not measured. A differing count is explained from the actual hunks.
- **Unrelated failures:** Task 4 runs the whole suite. A failure outside the Scope files is reported, not fixed here.

## M9 candidates (not tasks of this plan)

- `docs/superpowers/README.md`: add the spec to "Web console" (the #233 precedent, `6e6a411`).
- `packages/web/README.md`: mention `BOOKING_STATUS_LABEL_KEYS` beside `BookingDataTable`'s i18n paragraph, if M9 finds it useful.

## Closeout inventory

Accepting this plan makes these resources *eligible* for the cleanup the CLAUDE.md "Post-merge cleanup" table allows. It approves no destructive removal.

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Worktree `.worktrees/248` | Yes | Remove | Automatic once the archive is verified and the CLAUDE.md conditions hold. Otherwise ask. | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/248/` |
| Local branch `fix/248-booking-edit-status-labels` | Yes | Remove (`git branch -d`, after the worktree is removed) | Automatic | Same |
| Remote branch `fix/248-booking-edit-status-labels` (if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | Same |
| Slice evidence: `.worktrees/248/.superpowers/sdd/2026-12-08-booking-edit-status-labels-plan/` (M6 test output, probe and break-run output, M7 review report; git-ignored) | Yes | Archive | Automatic (local copy, with a `sha256sum` manifest) | Same |
| M3 type-check input: `/tmp/claude-1000/s/370828893709/scratchpad/ts248/a.ts` (the session scratchpad file behind the spec's R1-1 TS2322 evidence) | Yes | Archive, then it may be discarded with the scratchpad | Automatic (local copy, included in the manifest) | Same |

This slice creates no database, container, image or volume. The archive directory does not exist yet. It is created at closeout.

## Gate outcomes

*(M5 and M6–M10 records are appended here as they arrive.)*

### M6 — Implementation: Complete (2026-12-08)

Executed on `fix/248-booking-edit-status-labels` in `.worktrees/248`, under the owner's M6 authorization (local commits only). Plan revision 3, Accepted. Spec revision 2, Accepted. Commands ran through `corepack pnpm` 10.30.3, with a corepack shim on PATH for turbo (Risks).

| Step | Result |
| --- | --- |
| T0 S1 `install --frozen-lockfile` | Exit 0. `pnpm-lock.yaml` unchanged. |
| T0 S2 baseline | `@clensy/web` `src/bookings`: 1 file, 26 passed. `bookings-delete.interaction.test.tsx`: 1 file, 8 passed. |
| T0 S3 docs commits | `24050f4` (spec M3 acceptance record only), `eb9f7b4` (this plan only). |
| T1 S2 fail first | 2 failed (2): `expected undefined to deeply equal { CANCELLED: 'status.cancelled', …(3) }`; `TypeError: Cannot read properties of undefined (reading 'CANCELLED')`. |
| T1 S4 pass | 2 passed (2). |
| T1 S5 build and guard probe (outside the commit) | `build` exit 0. With the export typed `Readonly<Record<BookingStatus, …>>`: exit 2, `src/bookings/booking-status-labels.test.ts(11,1): error TS2578: Unused '@ts-expect-error' directive.` Restored from a copy (`cmp` identical); `build` exit 0. |
| T1 S6 commit | `e4bf564`: the module, its test and `index.ts` only. |
| T2 S2 table tests | 2 files, 28 passed (26 + 2). |
| T2 S3 swap probe (outside the commit) | With `PENDING: 'status.confirmed'`: 2 failed, 26 passed. `renders each BookingStatus as a Badge with the correct translated label` (`expected '<div>…' to contain 'Pending'`) and Task 1's `toEqual` test. Restored; `git diff` empty. |
| T2 S4 single-map grep | Only the four lines in `booking-status-labels.ts`. |
| T2 S5 commit | `0550962`: `booking-data-table.tsx` only. |
| T3 S1 partial mock | Delete test 8 passed (8) on the unchanged page. |
| T3 S2 new test | Extracted from this plan's code block, unchanged. |
| T3 S3 fail first | 3 failed, 2 passed (5): `expected [ 'PENDING', 'CONFIRMED', …(2) ] to deeply equal [ 'Pending', 'Confirmed', …(2) ]`; `expected [ 'PENDING', 'CONFIRMED', …(2) ] to deeply equal []`; `expected 'Status' to be 'Booking state'`. Both characterization tests passed. |
| T3 S4 Break A (outside the commit) | `value={status.toLowerCase()}` on the unchanged page: 4 failed, 1 passed. The three Step 3 tests, plus `keeps the BookingStatus values as option values, in order (characterization)` on `expected [ 'pending', 'confirmed', …(2) ] to deeply equal [ 'PENDING', 'CONFIRMED', …(2) ]`. The label test passed. Restored from a copy; `git diff` empty. Successful characterization evidence. |
| T3 S4 Break B (outside the commit) | Label text "Booking status": 4 failed, 1 passed. The three Step 3 tests (the override test now on `expected 'Booking status' to be 'Booking state'`), plus `labels the field "Status" (characterization)` on `expected 'Booking status' to be 'Status'`. The values test passed. Restored; `git diff` empty. Successful characterization evidence. |
| T3 S6 pass | 2 files, 13 passed (13). |
| T3 S7 numstat | `4	3	apps/web/app/app/bookings/page.tsx`. |
| T3 S8 commit | `5d1bbcb`: `page.tsx`, the new test and the delete test only. |
| T4 S1 `@clensy/web` build | Exit 0. |
| T4 S2 `web` `tsc --noEmit` | Exit 0. |
| T4 S3 lint | `pnpm run lint` exit 0, a full cache hit; re-run uncached (`turbo run lint --force`): 6/6 tasks, 0 cached, exit 0. |
| T4 S4 test | `pnpm run test` exit 0, a full cache hit; re-run uncached (`turbo run test --force`): 10/10 tasks, 0 cached, exit 0. web 2695, api 1426 (91 suites), `@clensy/web` 433, ui 124, validation 79, client 15, all passed. |
| T4 S5 single-map grep | Same four lines. |
| T4 S6 `git diff --stat b10c728..HEAD` | 9 files: the seven Scope files, the spec and this plan. No `i18n/messages` file. |

**Head for M7:** `5d1bbcba93e3c0da40611bae1c083fffcc12375a`. Deviations from the task steps: none. Commit messages keep the plan's subject lines and add a body; none carries a `Co-Authored-By` trailer. This M6 record was committed together with the M7 record, on the owner's instruction after M7.

Evidence (git-ignored, with a `sha256sum` manifest `SHA256SUMS`): `.worktrees/248/.superpowers/sdd/2026-12-08-booking-edit-status-labels-plan/`. It includes a copy of the M3 type-check input (`m3-ts248-a.ts`). It is archived at closeout to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/248/` (Closeout inventory).

### M7 — Code Review: Approved for merge (2026-12-08)

The review is independent, as CLAUDE.md requires for application code. The reviewer was a fresh agent, on the most capable model, that did not implement the change and took no part in the M3 or M5 reviews. It was given the Accepted spec, the Accepted plan and the branch diff. This record is written by the implementer and cites that review. Report: `m7-round1-review.md` in the slice evidence folder.

- **Round 1 — Approved for merge**, on `b10c728..5d1bbcb`. Every plan task covered; spec §4.1–§4.4 and §6 conform; each commit contains only its planned files; no `Co-Authored-By` trailer. The reviewer verified the evidence manifest and re-ran, in a throwaway worktree since removed: the new and touched tests (28/28, 13/13); fail-first with `page.tsx` from `b10c728` (the three predicted failures); Break A and Break B (each assigned characterization test failed because of its break); an extra probe showing the override case's option assertion is not vacuous; the shared-map swap probe (table, export and edit-form tests all fail, so both screens read the one map); the `Record` guard probe (TS2578); `web` `tsc`; uncached lint (6/6) and test (10/10, the same counts as M6). It independently confirmed that CI type-checks `@clensy/web` through turbo `test` → `^build`. Blocking findings: none. Non-blocking: commit the M6 and M7 records before a PR; the override case's option assertion is shown non-vacuous by probe. Optional: a type-only import cycle between `booking-status-labels.ts` and `booking-data-table.tsx` (erased at runtime); the hardcoded `STATUSES` (plan O1, declined).

**Approved head:** `5d1bbcba93e3c0da40611bae1c083fffcc12375a`. Push, PR and merge need separate owner approval. Merge preflight follows CLAUDE.md.

### M8 — Refactoring: N/A (2026-12-08)

M7: Approved for merge (`5d1bbcb`). The owner authorized M8 and M9 on 2026-12-08.

- **Scope considered:** the new `booking-status-labels.ts` module and its test, the `BookingDataTable` key lookup, the four `page.tsx` edits, the new page test and the delete test's mock, together with M7's two optional observations.
- **Decision: N/A.** There is no worthwhile maintainability improvement within the Accepted spec and plan.
- **M7 optional 1, the type-only import loop.** `booking-status-labels.ts` imports `type BookingStatus` from `booking-data-table.tsx`, which imports the map's value from `booking-status-labels.ts`. The first import is `import type`, so it is erased at compile time: there is no runtime cycle and no module-initialization-order risk, and `tsc`, ESLint and every test pass. Removing the loop would mean moving `BookingStatus`, a public type of `@clensy/web` exported from `booking-data-table.tsx` since the table spec, into another module. That changes no behavior, but it touches a public type's home outside this slice's authorized edits (spec §2, plan Scope). The gain is cosmetic.
- **M7 optional 2, the hardcoded `STATUSES` (plan O1).** The owner declined O1 at M5. It does not weaken coverage: the mapped type requires an entry for every `BookingStatus`, so a fifth status fails to compile in the map until a key is added, and the test's `toEqual` pins the exact map. Deriving the list from the map's keys would test the map against itself in the second test.

### M9 — Documentation: Complete (2026-12-08)

M7: Approved for merge (`5d1bbcb`). M8: N/A. These changes were prepared first and committed on the owner's separate authorization.

Scope: `docs/superpowers/README.md` (the design-records index), `packages/web/README.md` (the `BookingDataTable` section) and this plan's Gate outcomes.

| Change | Kind | Caused by |
| --- | --- | --- |
| Added the spec to the index's "Web console" table, Status Accepted, in file-name order among the 2026-12-08 specs | Content | Spec Accepted (M3, `b1ed5a0`; acceptance recorded in `24050f4`) |
| Plan count "83 so far" → "84 so far" (83 plan files at `b10c728`, 84 at `03e1274`) | Content | This plan (`eb9f7b4`) |
| `packages/web/README.md`: one paragraph on `BOOKING_STATUS_LABEL_KEYS`, beside the existing translation paragraph, as the README does for the package's other shared exports (`LAUNDRY_STATUS_TONE`, `STAFF_ROLE_OPTIONS`) | Content | New public export (Task 1, `e4bf564`; spec §4.1) |
| M8–M10 records in this section | Content | M8–M10 outcomes |

The following were checked and need no change:
- `apps/web/README.md` and `docs/features/`: neither describes the bookings drawer's edit form.
- `docs/history/shipped-slices.md`: notes there are for slices that changed the API's behavior, and web slices are recorded in their plans.
- No changelog exists.

Editorial verification:
- Internal links: every relative `.md` link in the index, `packages/web/README.md`, the spec and this plan resolves (a scripted check of each target path: 72 links, 0 broken).
- Heading hierarchy: the new sections are `###` under `## Gate outcomes`, like the precedent plans.
- Status consistency: the spec and the plan are both Accepted, and the index row says Accepted. No changed text says the slice is merged or deployed.
- Terminology: "edit form" and the status label key are used as spec §3 defines them; `BOOKING_STATUS_LABEL_KEYS` is named as in spec §4.1.
- No contradictory or outdated references were found.

### M10 — Workflow Validation: N/A (2026-12-08)

The slice changes no workflow asset: nothing under `docs/workflows/`, no `workflow.yaml`, no `.claude/**`. Under process spec §2.12, M10 applies only when a slice changes workflow assets.

### Gate status

| Gate | Result |
| --- | --- |
| M2/M3 | Spec Accepted (revision 2; owner, 2026-12-08) |
| M4/M5 | Plan Accepted (revision 3; owner, 2026-12-08) |
| M6 | Complete |
| M7 | Approved for merge (independent; round 1, `5d1bbcb`) |
| M8 | N/A |
| M9 | Complete |
| M10 | N/A |

Closeout needs, each on the owner's approval: push and PR, and then the CLAUDE.md merge preflight. Nothing here is merged or deployed.
