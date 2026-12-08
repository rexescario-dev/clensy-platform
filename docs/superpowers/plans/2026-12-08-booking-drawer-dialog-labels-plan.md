# Booking Drawer and Dialog Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 2) |
| Revision | 2 — 2026-12-08. M5 round 1 return: blocking finding B1 (Break F did not cover row D8), and non-blocking R1-1 to R1-5. R1-6 is informational. Revision 1 was the subject of M5 round 1. |
| M5 history | **Round 1 — Returned for revision**, 2026-12-08, on revision 1. The reviewer was a fresh agent, on the most capable model, that did not author the spec or the plan and was not the M3 reviewer. It executed the whole plan in a throwaway detached worktree at `f563529`, since removed. Every command and Expected line matched except Break F and lint. Baseline: `@clensy/web` `src/i18n src/bookings` 40 (whole package 433, then 435), and the two existing page tests 13. Task 3 fail-first gave 5 failed, 6 passed. Task 4 fail-first gave 11 failed, 24 passed. After implementation: 48/48 across the three page-test files. Both greps in Task 4 Step 6 gave no output; on `f694e3b` they hit 31 + 4 lines. `tsc` exited 0, and an injected `sav:` typo in `OVERRIDES` gave TS2561. `turbo run test --force` passed 10/10 (web 2735, `@clensy/web` 435). **B1 (blocking):** with a trailing (or leading) `!`, Break F failed 15 of 16 English tests. D8's substring assertion still matched. **R1-1:** `apps/web` lint (`contextforge/record-key-order`, `@typescript-eslint/sort-type-constituents`) fails on the harness as written. **R1-2:** whole-package baseline missing. **R1-3:** Break E's Expected list was incomplete. **R1-4:** Task 4 Step 2's failure wording. **R1-5:** the helpers need an optional scope. **R1-6 (info):** `DeepPartial` and `ClensyMessages` are exported, and TS2561 confirms Review Focus 1. Revision 2 applies B1 and R1-1 to R1-5. **Round 2 — Accepted (reviewer recommendation), no blocking findings**, 2026-12-08, on revision 2. The reviewer was a different fresh agent, on the most capable model, that authored neither the spec nor the plan and was neither the M3 nor the round 1 reviewer. It confirmed that revision 2 differs from revision 1 only by B1, R1-1 to R1-5 and the header rows. It implemented Tasks 1–4 in a throwaway detached worktree at `f563529`, since removed. Results: baseline 40, 433 and 13. Task 1 fail-first 1 failed, 1 passed, then 435. The new page test against the unchanged page gave 16 failed (every override row), 19 passed. After implementation: 48/48. **Break F as revision 2 words it (upper-case):** 26 failed, 22 passed, with all 16 English characterization tests failing (D8 included). Also failed: `sends the same createBooking input`, the literal-names test and all 8 delete tests. `sends the same updateBooking input` and the #248 test passed. The old suffix break failed 17 and left D8 passing, which reproduces B1. Break E (helper) failed exactly the three listed tests. Both Task 4 Step 6 greps gave no output. `tsc` exited 0 for both packages. `turbo run lint --force` gave 6/6 once the harness keys followed the rule's case-insensitive order. `turbo run test --force` passed 10/10 (web 2735, `@clensy/web` 435, ui 124, validation 79, client 15). **N1:** `record-key-order` sorts case-insensitively (`updated` before `updateError`), and the catalog is exempt (`packages/web/eslint.config.mjs`, `src/i18n/messages/**`). Applied as one clause in Global Constraints. **N2 (info):** Break F failed all 8 delete tests, and upper-casing also stops placeholder filling; the existing "record exactly" instruction covers both. |
| M5 decision | **Accepted** — 2026-12-08, by the owner, on revision 2 (SHA-256 `4c1bea6d2ebeea99262d2e08450190ce616210918fccff66529347cda91eea96`, from before this row and the Status row were filled in), on M5 round 2's Accept, with N1 applied. The owner authorized M6 through all tasks, then M7 with a fresh, independent reviewer. Commits are local only, each limited to its planned files. No push, PR, merge or deploy. Stop after M7 and report. |
| Date | 2026-12-08 |
| Tracking issue | [#252](https://github.com/rexescario-dev/clensy-platform/issues/252) |
| Branch | `fix/252-booking-drawer-dialog-labels`, from `origin/main` at `f694e3b`. Worktree: `.worktrees/252`. Spec commits: `70ea1ed` (revision 1), `199d091` (revision 2), `5674e82` (round 2 record, R2-1), `f563529` (M3 acceptance). All local; the owner has authorized no push, PR or merge. |
| Scope | `packages/web` and `apps/web`. Production: `packages/web/src/i18n/messages/en/bookings.ts`, `apps/web/lib/booking-placeholders.ts` (new), `apps/web/app/app/bookings/page.tsx`. Tests (new): `packages/web/src/i18n/bookings-messages.test.ts`, `apps/web/lib/booking-placeholders.test.ts`, `apps/web/lib/bookings-page-labels.render.test.tsx`. |
| Implements (Accepted) | [Translated Booking Drawer and Dialog Labels — Design](../specs/2026-12-08-booking-drawer-dialog-labels-design.md), Status **Accepted** (owner, 2026-12-08, revision 2 at `5674e82`, content SHA-256 `9b7130887981c8c8d72b67dc59ebc50b6ffdc85145ae85ebcd374c80ceb48ea6` before the M3 decision row was filled in). |
| Relies on (Accepted) | The specs that spec relies on, through it. This plan adds no dependency of its own. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. File names, the helper's name, test names and task grouping are planning decisions, not product semantics. |
| Edit anchors | Edits are located by **quoted code**. Line numbers are from `f694e3b`, for orientation only. |

**Goal:** Every user-facing string on `/app/bookings` that spec §1.1 lists comes from the `bookings` messages: 7 reused keys and 30 new keys, with English values equal to today's text. Customer and service names are filled into two messages literally. Behavior, submitted values and permissions are unchanged (spec §1, §4).

**Architecture:** The English `bookings` catalog gains the 30 keys of spec §4.2 (Task 1). A small `apps/web` helper fills `{customer}`/`{service}` in one pass with a replacement function (Task 2, spec §4.3). `page.tsx` reads every string through `useClensyTranslations('bookings')`: `BookingsPageContent` for the header and create dialog (Task 3), and `BookingDetailDrawer`'s existing `t` for the drawer, edit form and delete flow (Task 4).

**Tech Stack:** React 19, Next.js (`apps/web`), Vitest. `@clensy/web` tests run in Node. `apps/web/lib` page tests run in jsdom with `createRoot` and `act`, and no Testing Library (the #248 test's pattern). With no provider, `useClensyTranslations` uses `@clensy/web`'s default English. `apps/web`'s `tsc --noEmit` (CI Lint job, `.github/workflows/ci.yml:36`) includes `**/*.tsx`, so test files are type-checked too.

**Pre-validation:** none claimed. No command below has been run against this plan's edits.

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- The 30 new keys and English values are exactly spec §4.2's table. Existing `bookings` keys and values, and every other namespace, are unchanged (§4.2, §4.5 inv. 4).
- The 7 reused keys are exactly spec §4.1's: `columns.customer`, `columns.property`, `columns.service`, `columns.price`, `columns.team`, `columns.status` (already wired by #248), `unassigned`.
- `useClensyTranslations`, `ClensyI18nProvider`, `deepMerge`, `APP_I18N_OVERRIDES`, `messages.ts` and the tenant allowlist are not modified (§2, owner constraint).
- Placeholder filling inserts values literally, does not substitute again inside an inserted value, and replaces every occurrence (§4.3).
- Every `id`, `name`, option `value`, `required`/`disabled` condition, handler, mutation input, navigation and the #205 delete guard are unchanged (§4.4, §4.5 inv. 5).
- With no overrides, every rendered English text is identical to `f694e3b`'s (§4.5 inv. 1).
- `@clensy/ui` is not modified ("Cancel", "Close", `LoadingState`'s default text stay) (§2).
- Expected text in tests is a **literal string**, never built with `t(...)`.
- New code passes `apps/web` and `@clensy/web` lint. In particular, `contextforge/record-key-order` (object literal keys sorted case-insensitively, so `updated` comes before `updateError`; `eslint --fix` does not fix it; the catalog under `src/i18n/messages/**` is exempt) and `@typescript-eslint/sort-type-constituents` (union members sorted) apply to the test harness, the mocks and `OVERRIDES` (M5 R1-1). The code blocks in this plan show content, not final key order.
- No commit carries a `Co-Authored-By: Claude` trailer (owner's standing git instructions).

## Non-goals of this plan

- Anything spec §2 or §8 puts out of scope, and spec §9's follow-ons.
- Documentation edits beyond the one-line catalog comment in Task 1. Candidates are listed under "M9 candidates".

## Review Focus

1. **A mistyped key at a call site.** `t` returns the key for a missing key, so a typo renders as text such as `detail.sav`. Task 3 and Task 4's override tests catch it at runtime (spec §6.2). The test's `OVERRIDES` constant is typed `DeepPartial<ClensyMessages>`, so a typo in the test's own keys fails `apps/web`'s `tsc` (Task 5 Step 2).
2. **Names that look like patterns.** A customer named `A $& Co {service}` must appear as typed (spec §4.3, §6.4). Covered by Task 2's unit tests and Task 4's page test, with a break run.
3. **In-flight labels follow `loading`.** The create, job and save labels switch only on the mutation's `loading` flag. The delete trigger also switches on the in-flight guard (`deleting || removing`) (spec M3 R2-2). The harness sets the mocked `loading` flag.
4. **Submitted values.** Moving strings must not touch the create or update inputs. Two characterization tests pin `createBooking`'s and `updateBooking`'s variables (Task 3, Task 4).
5. **Existing tests stay green unchanged.** `bookings-delete.interaction.test.tsx`, `bookings-edit-status.render.test.tsx` and `booking-data-table.test.tsx` keep their assertions. They use the real catalog, and its English values do not change (spec §6.6).

---

### Task 0: Prepare the worktree and commit the plan (type: code — environment setup)

- [ ] **Step 1:** In `.worktrees/252`, run `corepack pnpm install --frozen-lockfile`. Expected: exit 0, and `git status --short` shows no change to `pnpm-lock.yaml`.
- [ ] **Step 2: Baseline.** Run:
  - `corepack pnpm --filter @clensy/web exec vitest run src/i18n src/bookings`. Expected: all pass. Record the count.
  - `corepack pnpm --filter @clensy/web exec vitest run`. Expected: all pass. Record the whole-package count, which Task 1 Step 6 uses (M5 R1-2).
  - `corepack pnpm --filter web exec vitest run lib/bookings-delete.interaction.test.tsx lib/bookings-edit-status.render.test.tsx`. Expected: 2 files, all pass. Record the count.
- [ ] **Step 3: Commit the plan.** Runs only after M5 Accepted and the owner authorized commits. `git add docs/superpowers/plans/2026-12-08-booking-drawer-dialog-labels-plan.md`, then `git commit -m "docs(252): add the Accepted plan for translated booking drawer and dialog labels"`. Expected: `git show --stat HEAD` lists exactly that file.

### Task 1: The 30 new English keys (type: code, TDD) — spec §4.2, §6.5

**Files:**
- Create: `packages/web/src/i18n/bookings-messages.test.ts`
- Modify: `packages/web/src/i18n/messages/en/bookings.ts`

**Interfaces:**
- Produces: `bookings.page.title`, `bookings.scheduledAt`, `bookings.create.*`, `bookings.detail.*` and `bookings.delete.*`, with the paths and values below, part of `ClensyMessages` (its type is inferred from the catalog). Tasks 3 and 4 call `t('<path>')` with these paths.

- [ ] **Step 1: Write the tests.** Create `packages/web/src/i18n/bookings-messages.test.ts`. It imports `getDefaultMessages` from `./messages` and resolves a dotted path the way `use-clensy-translations.ts` does (split on `.`, walk the object). Two tests:
  - `it('defines the #252 keys with today\'s English text')`: for each `[path, value]` of the `NEW_KEYS` table, the resolved value `toBe(value)`. The table is spec §4.2, all 30 rows, copied verbatim. For example, `['create.placeholders.propertyNeedsCustomer', 'Select a customer first']`, `['detail.title', '{customer} — {service}']` (U+2014), `['create.submitting', 'Creating…']` (U+2026), `['delete.description', 'This will permanently delete the booking for {customer} ({service}). This cannot be undone.']`.
  - `it('keeps the existing bookings keys unchanged (characterization)')`: `toEqual` on the existing subtrees, with literal values: `columns` (the 7 entries at `f694e3b`), `empty`, `error`, `sort` (3 entries), `status` (4 entries), `unassigned`.
- [ ] **Step 2: Run and see it fail.** `corepack pnpm --filter @clensy/web exec vitest run src/i18n/bookings-messages.test.ts`. Expected: the first test fails on its first row (`expected undefined to be 'Bookings'`); the characterization test passes. Record the messages.
- [ ] **Step 3: Implement.** In `packages/web/src/i18n/messages/en/bookings.ts`, add the 30 keys in the shape below, alphabetically placed among the existing top-level keys (`columns`, `create`, `delete`, `detail`, `empty`, `error`, `page`, `scheduledAt`, `sort`, `status`, `unassigned`). Values are spec §4.2's, verbatim. Change no existing line except the file's header comment. That comment's first sentence becomes "Default `en` messages for the bookings screens: BookingDataTable and the /app/bookings page (#252)." Keep the rest of the comment as it is (spec M3 R1-7).

```ts
create: {
  error, open, placeholders: { customer, property, propertyNeedsCustomer, service },
  submit, submitting, teamOptional, title,
},
delete: { confirm, deleting, description, error, title, trigger },
detail: {
  fallbackTitle, job: { create, creating, error, view }, loadError, notFound,
  save, saving, title, updateError, updated,
},
page: { title },
scheduledAt,
```

- [ ] **Step 4: Run and see it pass.** The Step 2 command. Expected: 2 tests pass.
- [ ] **Step 5: Characterization break run (evidence, outside the commit).** Break: **an existing `bookings` value changes (for example, `columns.customer` reads differently).** Run the Step 2 command. Expected: `keeps the existing bookings keys unchanged (characterization)` fails; the other test passes. Restore the file exactly; check that `git diff -- packages/web/src/i18n/messages/en/bookings.ts` shows only Step 3's change. Do not stash.
- [ ] **Step 6: Type-check and package tests.** `corepack pnpm --filter @clensy/web run build`, expected exit 0. `corepack pnpm --filter @clensy/web exec vitest run`, expected all pass, count = baseline + 2 (whole package).
- [ ] **Step 7: Commit.** `git add packages/web/src/i18n/messages/en/bookings.ts packages/web/src/i18n/bookings-messages.test.ts`, then `git commit -m "feat(web): add the bookings page, drawer and dialog messages (#252)"`. Expected: `git show --stat HEAD` lists exactly those two files.

### Task 2: Literal placeholder filling (type: code, TDD) — spec §4.3

**Files:**
- Create: `apps/web/lib/booking-placeholders.test.ts`
- Create: `apps/web/lib/booking-placeholders.ts`

**Interfaces:**
- Produces: `export function fillBookingPlaceholders(message: string, values: { customer: string; service: string }): string`, from `apps/web/lib/booking-placeholders.ts`. Task 4 calls it for `detail.title` and `delete.description`.

- [ ] **Step 1: Write the failing tests.** `apps/web/lib/booking-placeholders.test.ts` (Node environment), `describe('fillBookingPlaceholders (#252)')`:
  - `fills both placeholders`: `fill('{customer} — {service}', { customer: 'Ana Reyes', service: 'Deep clean' })` → `'Ana Reyes — Deep clean'`.
  - `inserts $-patterns literally`: customer `'A $& Co'`, service `"$' $$ $\`"` with message `'{customer} / {service}'` → `"A $& Co / $' $$ $\`"`.
  - `does not substitute inside an inserted value`: customer `'X {service}'`, service `'Y {customer}'`, message `'{customer} — {service}'` → `'X {service} — Y {customer}'`.
  - `replaces every occurrence, in any order`: message `'{service} for {customer} ({service})'`, customer `'Ana'`, service `'Deep clean'` → `'Deep clean for Ana (Deep clean)'`.
  - `leaves other braces alone`: message `'{name} {customer}'`, customer `'Ana'` → `'{name} Ana'`.
- [ ] **Step 2: Run and see it fail.** `corepack pnpm --filter web exec vitest run lib/booking-placeholders.test.ts`. Expected: the file fails to import (`booking-placeholders` does not exist).
- [ ] **Step 3: Implement** `fillBookingPlaceholders` with one `String.prototype.replace` over `/\{(customer|service)\}/g` and a **replacement function** returning `values[name]`. A short comment cites spec §4.3 and the `$&` hazard.
- [ ] **Step 4: Run and see it pass.** The Step 2 command. Expected: 5 tests pass.
- [ ] **Step 5: Commit.** `git add apps/web/lib/booking-placeholders.ts apps/web/lib/booking-placeholders.test.ts`, then `git commit -m "feat(web): fill booking message placeholders literally (#252)"`. Expected: exactly those two files.

### Task 3: Header and create dialog (type: code, TDD) — spec §4.1, §4.2, §4.4, §6.1–§6.3

**Files:**
- Create: `apps/web/lib/bookings-page-labels.render.test.tsx`
- Modify: `apps/web/app/app/bookings/page.tsx` (`BookingsPageContent` only)

**Interfaces:**
- Consumes: Task 1's keys.
- Produces: the test file's harness (`page` state, `render`, `OVERRIDES`, the query helpers below). Task 4 adds its tests to the same file.

- [ ] **Step 1: Write the harness.** Create `apps/web/lib/bookings-page-labels.render.test.tsx` with `// @vitest-environment jsdom`, `IS_REACT_ACT_ENVIRONMENT = true`, and the #248 test's mocks of `next/navigation` (with `push: vi.fn()`) and `@clensy/web` (`importOriginal`, `BookingDataTable: () => null`). The decisions an implementer cannot make alone:

```tsx
type Outcome = 'resolve' | 'reject';
const page = vi.hoisted(() => ({
  searchParams: new URLSearchParams(),
  query: 'loaded' as 'loaded' | 'loading' | 'error' | 'missing',
  customerName: 'Ana Reyes',
  jobs: [] as { id: string }[],
  loading: { create: false, createJob: false, update: false, remove: false },
  outcome: { create: 'resolve', createJob: 'resolve', update: 'resolve', remove: 'resolve' } as Record<'create' | 'createJob' | 'update' | 'remove', Outcome>,
  calls: { create: [] as unknown[], update: [] as unknown[] },
}));
```

  The block above is shown in reading order. Write it with keys and union members sorted, as the lint rules above require (M5 R1-1). `beforeEach` resets every field to the values above. The `@clensy/client` mock:
  - `useBookingQuery`: `loaded` → `{ data: { booking } }`, built from `page.customerName` and the #248 test's fixture (id `7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f`, property `12 Mabini St`, service `Deep clean`, price `250000`, scheduledAt `2026-11-05T09:00:00.000Z`, status `CONFIRMED`, team `null`). `loading` → `{ loading: true }`. `error` → `{ error: new Error('x') }`. `missing` → `{ data: { booking: null } }`. Every result has `refetch: vi.fn()`.
  - `useBookingsQuery`: as in the #248 test.
  - `useCustomersQuery` → nodes `[{ id: 'c1', fullName: 'Ana Reyes' }]`. `useCustomerPropertiesQuery({ skip })` → `skip` ? no data : nodes `[{ id: 'p1', addressLine1: '12 Mabini St' }]`. `useServicesQuery` → nodes `[{ id: 's1', name: 'Deep clean', active: true }]`. `useTeamsQuery` → nodes `[{ id: 't1', name: 'Team A' }]`. `useJobsQuery` → nodes `page.jobs`.
  - Each mutation hook returns `[fn, { loading: page.loading[kind] }]`. `fn(options)` records `options` in `page.calls` for `create` and `update`, then returns `Promise.reject(new Error('x'))` when `page.outcome[kind]` is `reject`. Otherwise it resolves: `createJob` with `{ data: { createJobFromBooking: { id: 'j9' } } }`, and the others with `{ data: {} }`.

  `render({ drawer = false, overrides } = {})` sets `page.searchParams` to `detail=<id>` when `drawer` is true, wraps `<ToastProvider><BookingsPage /></ToastProvider>` in `ClensyI18nProvider overrides={overrides}` when overrides are given, and renders under `act`. `afterEach` unmounts.

  `OVERRIDES` is typed `DeepPartial<ClensyMessages>` (from `@clensy/web`). Each value is `⟪<path>⟫`, for example `create: { title: '⟪create.title⟫' }`, for **all 30 new keys** and the reused keys `columns.customer`, `columns.property`, `columns.service`, `columns.price`, `columns.team` and `unassigned`. There are two exceptions:
  - `detail.title` is `'{service} | {customer} | {service}'`;
  - `delete.description` is `'⟪delete⟫ {service} for {customer} ({service})'`.

  Helpers. Each throws if its target is missing, which fails the test. `textOf`, `texts` and `button` take an optional last argument, `scope: ParentNode = document` (M5 R1-5):
  - `textOf(selector)` gives the `textContent` of `document.querySelector(selector)`.
  - `texts(selector)` gives every match's `textContent`.
  - `button(text)` gives the one `button` whose `textContent === text`.
  - `dialog(title)` gives the `[role="dialog"]` whose `h2` text is `title`.
  - `choose(select, value)` sets the value with the native `HTMLSelectElement` value setter, then dispatches a bubbling `change`.
  - `type(input, value)` sets the value with the native `HTMLInputElement` setter, then dispatches a bubbling `input`.
  - `submit(form)` dispatches a bubbling, cancelable `submit` inside `await act(async () => …)`.
  - `body()` gives `document.body.textContent`.

- [ ] **Step 2: Write the Task 3 tests.** Each row of the table becomes two `it`s. One goes in `describe('default English (characterization)')` with the English column. The other goes in `describe('overrides')`, with `render({ overrides: OVERRIDES })` and the override column. The selectors are the create dialog's, scoped with `dialog(<title>)`.

| State (setup) | English assertions | Override assertions |
| --- | --- | --- |
| H: header | `textOf('h1')` = `Bookings`; `button('+ New Booking')` exists | `⟪page.title⟫`; `button('⟪create.open⟫')` |
| C1: create open (click the open button) | dialog title `New booking`. Labels `label[for=booking-customer]`, `…-property`, `…-service`, `…-team` and `…-scheduledAt` = `Customer`, `Property`, `Service`, `Team (optional)` and `Scheduled at`. The `option[value=""]` of `#booking-customer`, `#booking-property`, `#booking-service` and `#booking-team` = `Select a customer`, `Select a customer first`, `Select a service` and `Unassigned`. The submit button = `Create booking`. | `⟪create.title⟫`; `⟪columns.customer⟫`, `⟪columns.property⟫`, `⟪columns.service⟫`, `⟪create.teamOptional⟫`, `⟪scheduledAt⟫`; `⟪create.placeholders.customer⟫`, `⟪create.placeholders.propertyNeedsCustomer⟫`, `⟪create.placeholders.service⟫`, `⟪unassigned⟫`; `⟪create.submit⟫` |
| C2: C1, then `choose(#booking-customer, 'c1')` | `#booking-property option[value=""]` = `Select a property` | `⟪create.placeholders.property⟫` |
| C3: `page.loading.create = true`, then C1 | submit button = `Creating…` | `⟪create.submitting⟫` |
| C4: `page.outcome.create = 'reject'`, C1, fill all fields (`c1`, `p1`, `s1`, team `''`, `type(#booking-scheduledAt, '2026-11-05T09:00')`), submit | `body()` contains `Unable to create booking.` | contains `⟪create.error⟫` |

  Add one more test: `describe('submitted values (characterization)')`, `it('sends the same createBooking input')`. It runs C4's steps with `outcome.create = 'resolve'` and team `t1`. It expects `page.calls.create` `toEqual([{ variables: { createBookingInput: { customerId: 'c1', propertyId: 'p1', serviceId: 's1', teamId: 't1', scheduledAt: new Date('2026-11-05T09:00') } } }])`.

- [ ] **Step 3: Run and see the overrides fail.** `corepack pnpm --filter web exec vitest run lib/bookings-page-labels.render.test.tsx`. Expected: the 5 `overrides` tests fail, because the page renders the English literal (for example, `expected 'Bookings' to be '⟪page.title⟫'`). The 5 English tests and the submitted-values test pass. Record the messages.
- [ ] **Step 4: Characterization break runs (evidence, outside the commit).** Make each break in `page.tsx`, run the Step 3 command, record the result, restore exactly, and check that `git diff -- apps/web/app/app/bookings/page.tsx` is empty. Do not stash. M6 chooses the source edit that produces each behavior.
  - The English tests are covered by Break F (Task 4 Step 5), which runs once all call sites read the catalog.
  - **Break B: the create submission sends a different `serviceId`.** Expected: `sends the same createBooking input` fails, in addition.
- [ ] **Step 5: Implement.** In `BookingsPageContent`, add `const t = useClensyTranslations('bookings');` after `const { activeId, open: openDetail, close: closeDetail } = useDetailDrawer();`. Then replace each literal with its key, and make no other edit:

| Literal at `f694e3b` | Becomes |
| --- | --- |
| `setFormError('Unable to create booking.')` | `setFormError(t('create.error'))` |
| `title="Bookings"` (PageHeader) | `title={t('page.title')}` |
| `+ New Booking` | `{t('create.open')}` |
| `title="New booking"` | `title={t('create.title')}` |
| `creating ? 'Creating…' : 'Create booking'` | `creating ? t('create.submitting') : t('create.submit')` |
| label text `Customer` / `Property` / `Service` | `{t('columns.customer')}` / `{t('columns.property')}` / `{t('columns.service')}` |
| label text `Team (optional)` | `{t('create.teamOptional')}` |
| `Select a customer` | `{t('create.placeholders.customer')}` |
| `customerId === '' ? 'Select a customer first' : 'Select a property'` | `customerId === '' ? t('create.placeholders.propertyNeedsCustomer') : t('create.placeholders.property')` |
| `Select a service` | `{t('create.placeholders.service')}` |
| `<option value="">Unassigned</option>` (create dialog) | `<option value="">{t('unassigned')}</option>` |
| `label="Scheduled at"` (create dialog FormField) | `label={t('scheduledAt')}` |

- [ ] **Step 6: Run and see them pass.** Run `corepack pnpm --filter web exec vitest run lib/bookings-page-labels.render.test.tsx lib/bookings-delete.interaction.test.tsx lib/bookings-edit-status.render.test.tsx`. Expected: every test passes. The two existing files pass at their Task 0 baseline counts.
- [ ] **Step 7: Commit.** `git add apps/web/app/app/bookings/page.tsx apps/web/lib/bookings-page-labels.render.test.tsx`, then `git commit -m "fix(web): translate the bookings page header and create dialog (#252)"`. Expected: exactly those two files.

### Task 4: Detail drawer, edit form and delete flow (type: code, TDD) — spec §4.1–§4.4, §6.1–§6.4

**Files:**
- Modify: `apps/web/lib/bookings-page-labels.render.test.tsx` (add tests; harness unchanged)
- Modify: `apps/web/app/app/bookings/page.tsx` (`BookingDetailDrawer` only)

**Interfaces:**
- Consumes: Task 1's keys, Task 2's `fillBookingPlaceholders`, Task 3's harness.

- [ ] **Step 1: Write the Task 4 tests.** These follow Task 3's two-`it`-per-row rule, and every row uses `render({ drawer: true, … })`. `h2s()` is `texts('h2')`. The create dialog is closed, so only the drawer's heading and the confirmation's heading appear.

| State (setup) | English assertions | Override assertions |
| --- | --- | --- |
| D1: `query = 'loading'` | `h2s()` = `['Booking']` | `['⟪detail.fallbackTitle⟫']` |
| D2: `query = 'error'` | `h2s()` = `['Booking']`; `body()` contains `Unable to load booking.` | `⟪detail.fallbackTitle⟫`; `⟪detail.loadError⟫` |
| D3: `query = 'missing'` | `h2s()` = `['Booking']`; `body()` contains `Booking not found.` | `⟪detail.fallbackTitle⟫`; `⟪detail.notFound⟫` |
| D4: loaded, no job | `h2s()` = `['Ana Reyes — Deep clean']`. `texts('dt')` = `['Customer', 'Property', 'Service', 'Price']`. `button('Create job')`. Labels `label[for=edit-scheduledAt]` = `Scheduled at` and `label[for=edit-team]` = `Team`. `#edit-team option[value=""]` = `Unassigned`. The form's submit = `Save changes`. `button('Delete booking')`. | `['Deep clean \| Ana Reyes \| Deep clean']`. `['⟪columns.customer⟫', '⟪columns.property⟫', '⟪columns.service⟫', '⟪columns.price⟫']`. `button('⟪detail.job.create⟫')`. `⟪scheduledAt⟫` and `⟪columns.team⟫`. `⟪unassigned⟫`. `⟪detail.save⟫`. `button('⟪delete.trigger⟫')`. |
| D5: `jobs = [{ id: 'j1' }]` | `button('View job')` | `button('⟪detail.job.view⟫')` |
| D6: `loading.createJob = loading.update = loading.remove = true` | `button('Creating…')`; submit = `Saving…`; `button('Deleting…')` | `⟪detail.job.creating⟫`, `⟪detail.saving⟫`, `⟪delete.deleting⟫` |
| D7: D4, then click the delete trigger | `h2s()` includes `Delete this booking?`. That dialog's text contains `This will permanently delete the booking for Ana Reyes (Deep clean). This cannot be undone.`. Its button `Delete`. | `⟪delete.title⟫`; contains `⟪delete⟫ Deep clean for Ana Reyes (Deep clean)`; `⟪delete.confirm⟫` |
| D8: `outcome.update = 'reject'`, submit the edit form | `body()` contains `Unable to update booking.` | `⟪detail.updateError⟫` |
| D9: `outcome.update = 'resolve'`, submit the edit form | `texts('[role="status"]')` includes `Booking updated.` | `⟪detail.updated⟫` |
| D10: `outcome.createJob = 'reject'`, click the create-job button | `body()` contains `Unable to create job.` | `⟪detail.job.error⟫` |
| D11: `outcome.remove = 'reject'`, D7, then click the confirm button inside `await act(async …)` | `body()` contains `Unable to delete booking.` | `⟪delete.error⟫` |

  Then two more tests:
  - `describe('submitted values (characterization)')`, `it('sends the same updateBooking input')`. Submit the edit form unchanged (D9's steps), and expect `page.calls.update` `toEqual([{ variables: { updateBookingInput: { id: '7c1e2d3f-4a5b-4c6d-8e9f-0a1b2c3d4e5f', teamId: null, scheduledAt: new Date('2026-11-05T09:00:00.000Z'), status: 'CONFIRMED' } } }])`.
  - `describe('literal names (characterization; regression guard)')`, `it('shows a name with $-patterns and placeholder text exactly')`. Set `customerName = 'A $& Co {service}'`, then do D4 and D7 in default English. Expect `h2s()[0]` = `'A $& Co {service} — Deep clean'`. Expect the confirmation's text to contain `'the booking for A $& Co {service} (Deep clean).'`.

- [ ] **Step 2: Run and see the overrides fail.** Run Task 3 Step 3's command. Expected:
  - the 11 new `overrides` tests (D1–D11) fail, either on an English text or because a helper cannot find an element by its overridden text (M5 R1-4);
  - the new English tests, the update-values test and the literal-names test pass;
  - Task 3's tests still pass.

  Record the messages.
- [ ] **Step 3: Characterization break runs (evidence, outside the commit).** Same procedure as Task 3 Step 4.
  - **Break D: the edit submission sends a different `status`.** Expected: `sends the same updateBooking input` fails, in addition.
  - **Break E** runs after Step 4, against the implemented page: **names are filled with a string-form replacement (`$&` expanded).** Expected: at least the literal-names test fails. Record the exact set. In the round 1 probe:
    - a chained string-form `.replace` in the helper also failed Task 2's `inserts $-patterns literally` and `does not substitute inside an inserted value`;
    - a single string-form `.replace` per placeholder inline in `page.tsx` also failed D4's override test, because of the repeated `{service}` (M5 R1-3).
- [ ] **Step 4: Implement.** In `BookingDetailDrawer`, import `fillBookingPlaceholders` from `'../../../lib/booking-placeholders'`. Use the existing `t` and replace each literal below. Make no other edit.

| Literal at `f694e3b` | Becomes |
| --- | --- |
| `success('Booking updated.')` | `success(t('detail.updated'))` |
| `setEditError('Unable to update booking.')` | `setEditError(t('detail.updateError'))` |
| `setDeleteError('Unable to delete booking.')` | `setDeleteError(t('delete.error'))` |
| `setJobError('Unable to create job.')` | `setJobError(t('detail.job.error'))` |
| `` booking ? `${booking.customer.fullName} — ${booking.service.name}` : 'Booking' `` | `booking ? fillBookingPlaceholders(t('detail.title'), { customer: booking.customer.fullName, service: booking.service.name }) : t('detail.fallbackTitle')` |
| `message="Unable to load booking."` | `message={t('detail.loadError')}` |
| `Booking not found.` | `{t('detail.notFound')}` |
| `<dt …>Customer</dt>` / `Property` / `Service` / `Price` | `{t('columns.customer')}` / `{t('columns.property')}` / `{t('columns.service')}` / `{t('columns.price')}` |
| `View job` | `{t('detail.job.view')}` |
| `creatingJob ? 'Creating…' : 'Create job'` | `creatingJob ? t('detail.job.creating') : t('detail.job.create')` |
| `label="Scheduled at"` (edit form FormField) | `label={t('scheduledAt')}` |
| label text `Team` (`htmlFor="edit-team"`) | `{t('columns.team')}` |
| `<option value="">Unassigned</option>` (edit form) | `<option value="">{t('unassigned')}</option>` |
| `updating ? 'Saving…' : 'Save changes'` | `updating ? t('detail.saving') : t('detail.save')` |
| `deleteInProgress ? 'Deleting…' : 'Delete booking'` | `deleteInProgress ? t('delete.deleting') : t('delete.trigger')` |
| `title="Delete this booking?"` | `title={t('delete.title')}` |
| the `description` template literal | `description={fillBookingPlaceholders(t('delete.description'), { customer: booking.customer.fullName, service: booking.service.name })}` |
| `confirmLabel="Delete"` | `confirmLabel={t('delete.confirm')}` |

- [ ] **Step 5: Run and see them pass.** Run Task 3 Step 6's command. Expected: every test passes. Then run Break E (Step 3) and Break F, restoring after each, as in Task 3 Step 4:
  - **Break F (group break for every English characterization test): the default English text of every one of the 30 new keys differs from spec §4.2, and no longer contains the §4.2 text as a substring.** For example, each catalog value is upper-cased. A prefix or suffix is not enough, because D8's English assertion is a substring check (M5 B1). Run Task 3 Step 6's command. Expected: each of the 16 tests in the two `default English (characterization)` describes fails (rows H, C1–C4, D1–D11). Other tests that find elements or assert by English text may also fail, such as the submitted-values tests, the literal-names test and parts of `bookings-delete.interaction.test.tsx`. Record exactly which tests failed. `bookings-edit-status.render.test.tsx` passes, because `columns.status` is not a new key. Restore `bookings.ts`, and check that its `git diff f694e3b` shows only Task 1's change.
- [ ] **Step 6: No literal left.** Run `git grep -n -E "'Unable to|\"Unable to|Booking not found|Select a|>Unassigned<|Scheduled at|Save changes|Saving…|Delete booking|Deleting…|Delete this booking|permanently delete|\"Delete\"|View job|Create job|Creating…|New Booking|New booking|Create booking|Team \(optional\)|title=\"Bookings\"|'Booking'|Booking updated|>(Customer|Property|Service|Price|Team)<" -- apps/web/app/app/bookings/page.tsx`. Expected: no output, exit 1 (spec §4.5 inv. 2). If a match is in a code comment, not rendered text, record it in the M6 record instead of editing the comment. Then run `git grep -n -E "^\s+(Customer|Property|Service|Team)\s*$" -- apps/web/app/app/bookings/page.tsx`. Expected: no output.
- [ ] **Step 7: Commit.** `git add apps/web/app/app/bookings/page.tsx apps/web/lib/bookings-page-labels.render.test.tsx`, then `git commit -m "fix(web): translate the booking drawer, edit form and delete confirmation (#252)"`. Expected: exactly those two files.

### Task 5: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter @clensy/web run build`. Expected: exit 0.
- [ ] **Step 2:** `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0. This type-checks `OVERRIDES` against `ClensyMessages`, so a mistyped key in the test fails here.
- [ ] **Step 3:** `corepack pnpm run lint`. Expected: exit 0. On a turbo cache hit, re-run with `corepack pnpm exec turbo run lint --force`.
- [ ] **Step 4:** `corepack pnpm run test`. Expected: every package passes. On a cache hit, re-run with `corepack pnpm exec turbo run test --force`. Record each package's count.
- [ ] **Step 5:** `git diff --stat f694e3b..HEAD`. Expected: only the six Scope files, the spec, `docs/superpowers/README.md` and this plan. In `packages/web/src/i18n/`, only `messages/en/bookings.ts` and `bookings-messages.test.ts` appear.
- [ ] **Step 6:** `git diff f694e3b..HEAD -- packages/web/src/i18n/messages/en/bookings.ts | grep '^-' | grep -v '^---'`. Expected: only the header comment's first line (no existing key or value removed or changed).

If a step fails for a reason outside this slice's files, stop and report it. Do not change unrelated files.

## Traceability

| Spec requirement | Task |
| --- | --- |
| §4.1 reused keys at every call site | Task 3 Step 5 and Task 4 Step 4; override rows C1, D4 |
| §4.2 the 30 keys and values | Task 1 (catalog test); every key's call site: Task 3 rows H, C1–C4, and Task 4 rows D1–D11 |
| §4.3 literal, single-pass, all-occurrence filling | Task 2; Task 4 rows D4 and D7 (reversed and repeated placeholders), literal-names test, Break E |
| §4.4 call sites; state messages hold translated text | Task 3 Step 5, Task 4 Step 4; rows C4, D8–D11 |
| §4.5 inv. 1, English unchanged | The English tests (characterization), Break F, and the existing tests (Task 3 Step 6) |
| §4.5 inv. 2, no literal left | Task 4 Step 6 |
| §4.5 inv. 3, reused keys shared | Override rows C1 and D4 (`columns.customer`, `property`, `service` in both; `unassigned` and `scheduledAt` in both forms) |
| §4.5 inv. 4, existing keys unchanged | Task 1 characterization test and Break; Task 5 Steps 5–6 |
| §4.5 inv. 5, inputs and behavior unchanged | The submitted-values tests, Breaks B and D, and the existing delete test (#205 guard) |
| §4.5 inv. 6, literal names | Task 2, the literal-names test |
| §6.1 default English in every state | The English column of rows H, C1–C4 and D1–D11 |
| §6.2 every key under override, no exemptions | The override column (all 30 new keys and the reused call sites; `columns.status` is #248's test) |
| §6.3 failure and success messages | Rows C4, D8–D11 |
| §6.4 literal names | The literal-names test |
| §6.5 catalog | Task 1 |
| §6.6 existing tests unchanged | Task 3 Step 6, Task 4 Step 5, Task 5 Step 4 |
| Non-vacuity (items 2–3 fail on `f694e3b`) | Task 3 Step 3, Task 4 Step 2 |

**Key coverage check (spec §4.2's 30 keys, each asserted under override at its call site):**

- `page.title` and `create.open`: row H.
- `create.title`, `create.teamOptional`, `scheduledAt`, `create.placeholders.customer`, `create.placeholders.propertyNeedsCustomer`, `create.placeholders.service` and `create.submit`: row C1.
- `create.placeholders.property`: row C2.
- `create.submitting`: row C3.
- `create.error`: row C4.
- `detail.fallbackTitle`: rows D1–D3. `detail.loadError`: row D2. `detail.notFound`: row D3.
- `detail.title`, `detail.job.create`, `detail.save` and `delete.trigger`: row D4.
- `detail.job.view`: row D5.
- `detail.job.creating`, `detail.saving` and `delete.deleting`: row D6.
- `delete.title`, `delete.description` and `delete.confirm`: row D7.
- `detail.updateError`: row D8. `detail.updated`: row D9. `detail.job.error`: row D10. `delete.error`: row D11.

That is 2 + 10 `create.*` + 12 `detail.*` + 6 `delete.*` = 30. Reused keys: `columns.customer`, `columns.property` and `columns.service` (rows C1 and D4), `columns.price` and `columns.team` (row D4), and `unassigned` and `scheduledAt` (rows C1 and D4).

## Risks and uncertainties (execution only)

- **Worktree dependencies.** `.worktrees/252` has no `node_modules` until Task 0 Step 1. `pnpm` may not be on PATH. Use `corepack pnpm`. For turbo, a corepack shim may be needed (#233, #248).
- **Form events in jsdom (not pre-validated).** The harness uses the native value setter plus `change`/`input`, and dispatches `submit` directly. This avoids jsdom's constraint validation. If React does not see a change, stop and report. Do not change production code to suit the test.
- **Modal and toast rendering (not pre-validated).** The plan assumes that `Modal` renders a `[role="dialog"]` with an `h2` only while open, and that toasts render as `[role="status"]` (`packages/ui/src/base/modal.tsx:26–32`, `toast.tsx:78`). If not, adjust the test's queries only.
- **The existing delete test.** It asserts English strings that now come from the catalog. They are unchanged, so it must pass unmodified. If it does not, stop.
- **Shared stash.** Do not stash. Every break run is reverted by hand and checked with `git diff`.
- **Unrelated failures.** Task 5 runs the whole suite. A failure outside the Scope files is reported, not fixed here.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `fix/252-booking-drawer-dialog-labels` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `fix/252-booking-drawer-dialog-labels` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/252` | Yes | Remove | Automatic once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/252/` |
| `.worktrees/252/node_modules` and other build output | Yes | Remove with the worktree | Regenerable | — |
| Break-run and command output recorded in the M6 record | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/252/` |

No database, container, image or volume is created.

## M9 candidates (not tasks of this plan)

- `packages/web/src/i18n/messages.ts`: its comment ("reusable-component messages rather than apps/web's page-level ones") is stale for `bookings` and `laundry` (spec M3 R1-7). Left untouched, because the owner said not to modify the translation setup. M9 may propose a comment-only change.
- `docs/superpowers/README.md`: the spec's row is already there.

## Gate outcomes

### M6 — Implementation (2026-12-08)

**Executor:** the session that authored the plan (native execution). **Authorization:** the owner's M5 decision (local commits only; M6 through all tasks, then M7). **Base:** `f694e3b`.

**Evidence:** command output for every step below is in the slice evidence folder `.superpowers/sdd/2026-12-08-booking-drawer-dialog-labels-plan/` (ignored; 19 logs plus `SHA256SUMS`, verified). It is archived to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/252/` at closeout (Closeout inventory).

| Task | Commit | Result |
| --- | --- | --- |
| 0 | `e1607ef` | Install exit 0; lockfile unchanged. Baseline: `@clensy/web` `src/i18n src/bookings` 40, whole package 433; the two existing page tests 13. Plan committed (one file). |
| 1 | `4d4cd8d` | Fail-first: 1 failed (`page.title: expected undefined to be 'Bookings'`), 1 passed. After: 2/2. Break (`columns.customer` → `Client`): only the characterization test failed; restored (`cmp`). `build` exit 0; whole package 435 (433 + 2). |
| 2 | `27720eb` | Fail-first: `Cannot find module './booking-placeholders'`. After: 5/5. |
| 3 | `12fa16f` | Fail-first: 5 failed (H: `expected 'Bookings' to be '⟪page.title⟫'`; C1–C4: `button ⟪create.open⟫: 0 matches`), 6 passed. Break B (`serviceId` altered): 6 failed (the 5 + `sends the same createBooking input`); restored (`git diff` empty). After: 3 files, 24/24. |
| 4 | `30133aa` | Fail-first: 11 failed (D1–D11 overrides), 24 passed. Break D (`status: 'PENDING'`): 12 failed (+ `sends the same updateBooking input`); restored. After: 3 files, 48/48. Break E (chained string-form `.replace` in the helper): 6 failed, namely Task 2's `inserts $-patterns literally`, `does not substitute inside an inserted value` and `replaces every occurrence, in any order`, D4 and D7 overrides, and the literal-names test; restored. Break F (30 new values upper-cased): 26 failed, 22 passed: all 16 default-English characterization tests (H, C1–C4, D1–D11), all 8 `bookings-delete.interaction` tests, `sends the same createBooking input` and the literal-names test; `bookings-edit-status` and `sends the same updateBooking input` passed; restored (`cmp`, `git diff` empty). Step 6: both greps no output, exit 1. |
| 5 | `e56d9f3` (fix) | Step 1 `@clensy/web` `build` exit 0. Step 2 `web` `tsc --noEmit` exit 0. Step 3 first run failed: `@clensy/web#lint` `sort-keys` (case-sensitive; the catalog's own rule) wanted `updateError` before `updated`. Fixed by swapping the two lines in the Task 1 file (`e56d9f3`, one planned file, no value change); re-run `turbo run lint --force` 6/6. Step 4 `turbo run test --force` 10/10 tasks: validation 79, client 15, ui 124, `@clensy/web` 435, web 2735 (68 files). Step 5: only the six Scope files, the spec, `docs/superpowers/README.md` and this plan. Step 6: only the catalog's header comment line removed. |

**Deviations from the plan:**
1. The extra commit `e56d9f3` reorders two catalog keys for `@clensy/web`'s case-sensitive `sort-keys`. The plan's N1 note covered `apps/web`'s case-insensitive `record-key-order` (the test file); the catalog is exempt from that rule but not from `sort-keys`. No value or key changed.
2. In the Task 3 commit, the test file omits the `texts` helper and an unused `Outcome` alias. `apps/web` lint rejects unused declarations, and `texts` was first used in Task 4, which adds it.
3. The tests share one assertion function per row, run twice: once with the English labels (`EN`) and once with overrides (`OV`). This keeps both columns of each row identical in structure. The test names are the row names, under the two describes `… default English (characterization)` and `… overrides`.

**Characterization evidence:** Task 1's characterization test (its break); the 16 default-English tests (Break F); the two submitted-values tests (Breaks B and D); the literal-names test (Break E). Every assigned test failed because of its break. No break was committed.

Status: **Ready for M7.**

### M7 — Code review (2026-12-08)

**Decision: Approved, no blocking findings**, on HEAD `76e620c`. The reviewer was a fresh, independent agent on the most capable model. It did not implement the change and had no part in the M3 or M5 reviews (CLAUDE.md "M7 code review: who reviews"; this slice changes application code). Inputs: the Accepted spec, this Accepted plan, and `git diff f694e3b..76e620c`.

**Reviewer's own runs** (throwaway detached worktree at `76e620c`, since removed):
- Install exit 0.
- `web` `tsc --noEmit` exit 0; `@clensy/web` `build` exit 0.
- `turbo run lint --force` 6/6.
- `turbo run test --force` 10/10: validation 79, client 15, ui 124, `@clensy/web` 435, web 2735.
- With `page.tsx` reverted to `f694e3b`: 16 failed (exactly the override rows H, C1–C4, D1–D11), 19 passed.
- Its own mutation, with three single call sites miswired (the job "Creating…" key, the edit-form "Unassigned" literal and the confirm label literal): 4 failed (the D4, D6, D7 and D11 overrides), each at its own row.
- Both Task 4 Step 6 greps gave no output.

**Assessment:**
- All 7 reused keys and all 30 new keys are wired at their call sites, with values identical to spec §4.2.
- §4.3 holds.
- The `page.tsx` diff is text-only. Inputs, handlers and the #205 guard are unchanged.
- The three M6 deviations are acceptable.

**Non-blocking observations:**
- `bookings.ts:1` is a long comment line.
- EN and OV share one assertion function per row, so a check missing from a row is missing from both columns. None is missing today.
- In the override rows, a later key in a row is checked only after earlier lookups succeed.

The review record is in the slice evidence folder as `m7-review.md`.

Status: **M7 Approved.** No push, PR or merge is authorized. The CLAUDE.md "Merge preflight" applies when the owner asks.

### M8 — Refactoring: N/A (2026-12-08)

M7 approved `76e620c`. The owner authorized M8 to M10 on 2026-12-08.

- **Scope considered:** the catalog, `fillBookingPlaceholders`, the `page.tsx` call sites, the new tests, and M7's three optional observations.
- **Decision: N/A.** There is no worthwhile maintainability improvement within the Accepted spec and plan.
- **M7 optional 1 (the long first comment line in `bookings.ts`).** It is cosmetic and lint-clean. Re-wrapping it would change a production file after the M7 approval for no behavioral or maintainability gain.
- **M7 optional 2 and 3 (EN and OV share one row function; an override row stops at its first failed lookup).** These are structural notes on the test design, which the plan accepted. M7 found no missing check, and its mutation run showed each call site fails at its own row.

### M9 — Documentation: Complete (2026-12-08)

M7: Approved (`76e620c`). M8: N/A. Scope: `docs/superpowers/README.md`, `packages/web/README.md`, and this plan's Gate outcomes.

| Change | Kind | Caused by |
| --- | --- | --- |
| Index: "84 so far" → "85 so far" (85 plan files on this branch) | Content | This plan (`e1607ef`) |
| `packages/web/README.md` i18n paragraph: the `bookings` namespace also carries the `/app/bookings` page's copy, with placeholders filled literally by `fillBookingPlaceholders` (link to the spec) | Content | Spec Accepted (`f563529`); Tasks 1, 2 and 4 (`4d4cd8d`, `27720eb`, `30133aa`) |
| M8–M10 records and gate status in this section | Content | M8–M10 outcomes |

The following were checked and need no change:
- The index already lists the spec as Accepted (`f563529`).
- `apps/web/README.md` quotes "Delete booking" and "Deleting…" (#205). These are still the rendered English text.
- No changelog exists. `docs/history/shipped-slices.md` is for API-behavior slices.
- **Plan M9 candidate, the `messages.ts` comment:** not changed. The owner marked it optional and asked for no unrelated changes. It is a production source file after M7.

Editorial verification:
- Internal links: a scripted check of every relative `.md` link in the index, `packages/web/README.md`, the spec and this plan resolves all 70, with 0 broken.
- Heading hierarchy: `###` under `## Gate outcomes`, as in the precedents.
- Status consistency: the spec and the plan are Accepted, and the index row says Accepted. Nothing says the slice is merged or deployed.
- Terminology: as in spec §3.

### M10 — Workflow Validation: N/A (2026-12-08)

The slice changes no workflow asset: nothing under `docs/workflows/`, no `workflow.yaml`, no `.claude/**`. M10 applies only when a slice changes workflow assets (process spec §2.12).

### Gate status

| Gate | Result |
| --- | --- |
| M2/M3 | Spec Accepted (revision 2; owner, 2026-12-08) |
| M4/M5 | Plan Accepted (revision 2; owner, 2026-12-08) |
| M6 | Complete |
| M7 | Approved (independent; `76e620c`) |
| M8 | N/A |
| M9 | Complete |
| M10 | N/A |

### Closeout preparation (2026-12-08)

Nothing here is pushed, merged or deployed. The following each need the owner's approval: the push and single PR, the CLAUDE.md merge preflight, the merge, and the post-merge cleanup in the Closeout inventory.

**Evidence archive.** The slice evidence folder `.superpowers/sdd/2026-12-08-booking-drawer-dialog-labels-plan/` has 20 files plus `SHA256SUMS`: 19 command logs and `m7-review.md`. It is copied to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/252/20261208-m6-m7-sdd/` and verified against the manifest. The source folder is kept until the archive is committed and reachable from ContextForge `origin/master`. That commit and push are a separate ContextForge step, and pushing needs its own approval.
