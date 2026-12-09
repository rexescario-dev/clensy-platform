# Bookings Page Loading Text Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-09 (revision 1, with the M5 round 1 wording fixes R1-1 to R1-5) |
| M5 history | **Round 1 — Accepted (reviewer recommendation), no blocking findings**, 2026-12-09, on revision 1 (uncommitted). The reviewer was a fresh agent, on the most capable model, that authored neither the spec nor the plan and was not the M3 reviewer. It executed Tasks 1–3 in a throwaway `git archive` copy of `0adf111` in the session scratchpad (not a worktree of this repository). Baseline: catalog test 2, `@clensy/web` 435, the three page-test files 48. Task 1 fail-first 1 failed, 2 passed; after, 3 passed; package 436. Task 2 Step 3: exactly the two override tests failed, 37 passed; both fallback tests rendered the fallback (one `role="status"`, no `h1`). After: 39/39. Break (`Loading...`): exactly the three named tests failed. Step 7: 52 passed; `booking-data-table` 26. `@clensy/web` build and `web` `tsc` exit 0. `turbo run lint --force` 6/6; putting `suspend` before `searchParams` fails `record-key-order`. `turbo run test --force` 10/10 (validation 79, client 15, ui 124, `@clensy/web` 436, api 1426, web 2739). No React suspension or `act` warnings. Diff limited to the four Scope files; `packages/ui` untouched. **R1-1:** the fallback tests' `h2s()` check was vacuous, because the header is an `h1`. **R1-2:** Task 1 Step 3's anchor quoted the multi-line `page` object on one line. **R1-3:** a missing `pnpm` on PATH breaks lint and turbo (risk not listed). **R1-4 (info):** no explicit `boolean` type is needed. **R1-5:** the inventory lacked the M5 copy and side files. All five were applied after round 1 as wording fixes to Review Focus 2, Task 1 Step 3, Task 2 Steps 1–2, Risks and the Closeout inventory. |
| M5 decision | **Accepted** — 2026-12-09, by the owner, on revision 1 with R1-1 to R1-5 applied (SHA-256 `b84424da31ef848d1d7375ef1a88e80afae11b7c5452033fa9c9e26498e412fb`, from before this row and the Status row were filled in), on M5 round 1's Accept. The owner authorized: committing the Accepted spec; M6 Tasks 0–3, one local commit per task, each limited to its planned files, with no `Co-Authored-By` trailer; archiving `lint.log` and `test.log` under `evidence/257/`; removing the M5 reviewer's scratchpad copy and side files as the Closeout inventory plans; then M7 with a fresh independent reviewer. Boundaries: local commits only; no push, PR, merge or deploy; `packages/ui` not modified; stop if repository results differ materially from M5's results. |
| Date | 2026-12-09 |
| Tracking issue | [#257](https://github.com/rexescario-dev/clensy-platform/issues/257) |
| Branch | `fix/257-bookings-loading-text`, from `main` at `0adf111`. Worktree: `.worktrees/257-bookings-loading-text`. The Accepted spec is not yet committed; its commit awaits the owner's separate approval. Nothing is pushed; the owner has authorized no push, PR or merge. |
| Scope | `packages/web` and `apps/web`. Production: `packages/web/src/i18n/messages/en/bookings.ts`, `apps/web/app/app/bookings/page.tsx`. Tests (extended): `packages/web/src/i18n/bookings-messages.test.ts`, `apps/web/lib/bookings-page-labels.render.test.tsx`. |
| Implements (Accepted) | [Translated Bookings Page Loading Text — Design](../specs/2026-12-09-bookings-loading-text-design.md), Status **Accepted** (owner, 2026-12-09, revision 1 with the R1-1 and R1-2 wording fixes; content SHA-256 `7690e03a33ac9bb9878fd28ff26297d5ebee67fb558ae8bca34f556df0f33ea7` before the Status and M3 decision rows were filled in). |
| Relies on (Accepted) | The specs that spec relies on, through it, and the [#252 plan](2026-12-08-booking-drawer-dialog-labels-plan.md)'s test harness as merged. This plan adds no dependency of its own. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. Test names, constant names, the suspend switch's name and task grouping are planning decisions, not product semantics. |
| Edit anchors | Edits are located by **quoted code**. Line numbers are from `0adf111`, for orientation only. |

**Goal:** Both `LoadingState`s on `/app/bookings`, the page's Suspense fallback and the drawer's loading state, take their text from one new `bookings` key, `page.loading` = `Loading…`, as visible text and as the `role="status"` accessible name (spec §1, §4).

**Architecture:** The English `bookings` catalog gains `page.loading` (Task 1). `BookingsPage` calls `useClensyTranslations('bookings')` and passes `t('page.loading')` to the fallback's `LoadingState`. The drawer passes the same key through its existing `t` (Task 2). The page test harness gains a per-test switch that makes the `useSearchParams` mock suspend, so jsdom renders the fallback (spec §6.3).

**Tech Stack:** React 19.2.8, Next.js (`apps/web`), Vitest. `@clensy/web` tests run in Node. `apps/web/lib` page tests run in jsdom with `createRoot` and `act`, and no Testing Library. `apps/web`'s `tsc --noEmit` includes `**/*.tsx`, so test files are type-checked.

**Pre-validation:** none claimed. No command below has been run against this plan's edits. (M3's reviewer showed, outside the repository, that a suspending child renders a Suspense fallback with this React and jsdom. That is design-level evidence, not pre-validation of this plan.)

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- Exactly one new key: `bookings.page.loading` = `Loading…` (U+2026). Existing `bookings` keys and values, and every other namespace, are unchanged (§4.1, §4.3 inv. 3).
- Both call sites use that one key (§4.2, §4.3 inv. 2).
- `@clensy/ui` is not modified (§4.3 inv. 5).
- The Suspense boundary's position and children, and the drawer's `loading ? … : error ? … : …` branch order and conditions, are unchanged (§4.3 inv. 4). No other line of `page.tsx` changes beyond the two call sites and the hook call in `BookingsPage` (§4.2).
- `useClensyTranslations`, `ClensyI18nProvider`, `APP_I18N_OVERRIDES` and the tenant allowlist are not modified (§2).
- The #252 catalog test's `NEW_KEYS` list and its length assertion of 30 are not changed. The new key gets its own assertion (§6.1).
- Existing test rows and their assertions are not changed (§6.5). The harness may gain a new field on the hoisted `page` state, its reset in `beforeEach`, a branch in the `useSearchParams` mock, and new constants and tests.
- Expected text in tests is a **literal string**, never built with `t(...)`.
- New code passes `apps/web` and `@clensy/web` lint, including `contextforge/record-key-order` (object literal keys sorted case-insensitively; `eslint --fix` does not fix it; the catalog under `src/i18n/messages/**` is exempt).
- No commit carries a `Co-Authored-By: Claude` trailer (owner's standing git instructions).

## Non-goals of this plan

- Anything spec §2 or §8 puts out of scope, and spec §9's follow-ons.
- Documentation edits. Candidates are listed under "M9 candidates".

## Review Focus

1. **One key, both places.** The override tests use a dedicated override object that sets only `bookings.page.loading` (spec §6.4; M3 R1-3, decided here). So a pass cannot depend on any other key, and a call site reading a different key fails its override test.
2. **The fallback really renders.** The fallback tests assert exactly one `role="status"` element exists and that the page header (`h1`) is absent, so they cannot pass on a page that did not suspend (M5 R1-1: the header is an `h1`, not an `h2`).
3. **Accessible name and visible text.** Each loading test checks both the `aria-label` of the `role="status"` element and the visible text of the `LoadingState` (spec §3, "loading text").
4. **D9 and the existing rows.** They stay unchanged and green (spec §6.5).

---

### Task 0: Prepare the worktree and commit the plan (type: code — environment setup)

Precondition: the Accepted spec is committed on the branch, under the owner's separate approval.

- [ ] **Step 1:** In `.worktrees/257-bookings-loading-text`, run `corepack pnpm install --frozen-lockfile`. Expected: exit 0, and `git status --short` shows no change to `pnpm-lock.yaml`.
- [ ] **Step 2: Baseline.** Run, and record each count:
  - `corepack pnpm --filter @clensy/web exec vitest run src/i18n/bookings-messages.test.ts`. Expected: all pass.
  - `corepack pnpm --filter @clensy/web exec vitest run`. Expected: all pass (whole-package count, used in Task 1 Step 6).
  - `corepack pnpm --filter web exec vitest run lib/bookings-page-labels.render.test.tsx lib/bookings-delete.interaction.test.tsx lib/bookings-edit-status.render.test.tsx`. Expected: 3 files, all pass (used in Task 2 Step 7).
- [ ] **Step 3: Commit the plan.** Runs only after M5 Accepted and the owner authorized commits. `git add docs/superpowers/plans/2026-12-09-bookings-loading-text-plan.md`, then `git commit -m "docs(257): add the Accepted plan for the bookings loading text"`. Expected: `git show --stat HEAD` lists exactly that file.

### Task 1: The `page.loading` key (type: code, TDD) — spec §4.1, §6.1

**Files:**
- Modify: `packages/web/src/i18n/bookings-messages.test.ts`
- Modify: `packages/web/src/i18n/messages/en/bookings.ts`

**Interfaces:**
- Produces: `bookings.page.loading`, part of `ClensyMessages` (inferred from the catalog). Task 2 calls `t('page.loading')` and types `DeepPartial<ClensyMessages>` overrides with it.

- [ ] **Step 1: Write the test.** In `bookings-messages.test.ts`, add a new `describe('bookings messages (#257)')` after the existing one, with one test, `it("defines page.loading with today's English text")`: `expect(resolve(getDefaultMessages().bookings, 'page.loading')).toBe('Loading…')`. Reuse the file's `resolve`. Do not touch `NEW_KEYS` or its `toHaveLength(30)`.
- [ ] **Step 2: Run and see it fail.** `corepack pnpm --filter @clensy/web exec vitest run src/i18n/bookings-messages.test.ts`. Expected: the new test fails (`expected undefined to be 'Loading…'`); the existing tests pass. Record the output.
- [ ] **Step 3: Implement.** In `packages/web/src/i18n/messages/en/bookings.ts`, in the multi-line `page: {` object (today holding only `title: 'Bookings',`), add `loading: 'Loading…',` before `title` (keys alphabetical, as the file's other objects). Change no other line.
- [ ] **Step 4: Run and see it pass.** The Step 2 command. Expected: all pass.
- [ ] **Step 5: Type-check.** `corepack pnpm --filter @clensy/web run build`. Expected: exit 0.
- [ ] **Step 6: Package tests.** `corepack pnpm --filter @clensy/web exec vitest run`. Expected: all pass; count = Task 0 baseline + 1.
- [ ] **Step 7: Commit.** `git add packages/web/src/i18n/messages/en/bookings.ts packages/web/src/i18n/bookings-messages.test.ts`, then `git commit -m "feat(web): add the bookings page loading message (#257)"`. Expected: `git show --stat HEAD` lists exactly those two files.

### Task 2: Both loading states read `page.loading` (type: code, TDD) — spec §4.2, §6.2–§6.5

**Files:**
- Modify: `apps/web/lib/bookings-page-labels.render.test.tsx`
- Modify: `apps/web/app/app/bookings/page.tsx`

**Interfaces:**
- Consumes: `bookings.page.loading` (Task 1).

- [ ] **Step 1: Extend the harness.** In `bookings-page-labels.render.test.tsx`:
  - Add `suspend: false` to the hoisted `page` state (after `searchParams`, which `record-key-order` requires; `vi.hoisted` widens the literal to `boolean`), and `page.suspend = false;` to `beforeEach`.
  - Change the `useSearchParams` mock so that, when `page.suspend` is true, it throws a promise that never resolves; otherwise it returns `page.searchParams` as today. The existing `afterEach` unmount cleans up the suspended tree (M3 R1-5).
  - Add the constant `LOADING_OVERRIDES: DeepPartial<ClensyMessages> = { bookings: { page: { loading: '⟪page.loading⟫' } } }`. It sets only that key (spec §6.4; M3 R1-3: a dedicated object, not an addition to the shared `OVERRIDES`).
  - Add a helper `loadingState(scope: ParentNode = document)` that finds exactly one `[role="status"]` element in `scope` (throw otherwise) and returns `{ label: <its aria-label>, text: <its parent element's textContent> }`. The `role="status"` span has no text, so the parent's text is the `LoadingState`'s visible text.

  The code below shows content, not final key order:

```tsx
useSearchParams: () => {
  if (page.suspend) throw new Promise<never>(() => {});
  return page.searchParams;
},
```

- [ ] **Step 2: Write the tests.** Add `describe('Bookings page loading text (#257)')` with four tests. The drawer is `element('[role="dialog"]')`; in the drawer-loading state it is the only dialog.
  - `drawer loading, default English (characterization)`: `page.query = 'loading'`; `render({ drawer: true })`; `loadingState(drawer)` equals `{ label: 'Loading…', text: 'Loading…' }`.
  - `drawer loading, override`: `page.query = 'loading'`; `render({ drawer: true, overrides: LOADING_OVERRIDES })`; `loadingState(drawer)` equals `{ label: '⟪page.loading⟫', text: '⟪page.loading⟫' }`, and `body()` does not contain `Loading…`.
  - `page fallback, default English (characterization)`: `page.suspend = true`; `render()`; `loadingState()` equals `{ label: 'Loading…', text: 'Loading…' }`, and `texts('h1')` does not contain `Bookings` (the content did not render; `PageHeader` renders the title as an `h1`).
  - `page fallback, override`: `page.suspend = true`; `render({ overrides: LOADING_OVERRIDES })`; `loadingState()` equals `{ label: '⟪page.loading⟫', text: '⟪page.loading⟫' }`, `body()` does not contain `Loading…`, and `texts('h1')` does not contain `Bookings`.
- [ ] **Step 3: Run and see the override tests fail (non-vacuity).** `corepack pnpm --filter web exec vitest run lib/bookings-page-labels.render.test.tsx`. Expected: exactly the two override tests fail, each showing `Loading…` where `⟪page.loading⟫` was expected. The two characterization tests and every existing row pass. If a fallback test fails because nothing rendered (no `role="status"` match), stop: the spec says M4/M6 must return to M2 rather than weaken the check (§6.3).
- [ ] **Step 4: Implement.** In `apps/web/app/app/bookings/page.tsx`:
  - In `BookingsPage`, add `const t = useClensyTranslations('bookings');` before the `return`, and change `<Suspense fallback={<LoadingState />}>` to `<Suspense fallback={<LoadingState message={t('page.loading')} />}>`.
  - In `BookingDetailDrawer`, change the `loading ? ( <LoadingState /> )` branch's element to `<LoadingState message={t('page.loading')} />`, using the existing `t`.
  - Change nothing else. `useClensyTranslations` is already imported.
- [ ] **Step 5: Run and see it pass.** The Step 3 command. Expected: all pass.
- [ ] **Step 6: Characterization break run (evidence, outside the commit).** Break: **the loading text's English value differs from `Loading…`** (for example, the catalog's `page.loading` reads differently). Run the Step 3 command and the Task 1 Step 2 command. Expected: exactly `drawer loading, default English (characterization)`, `page fallback, default English (characterization)` and the #257 catalog test fail; everything else passes. Restore the file exactly, and check that `git diff 0adf111 -- packages/web/src/i18n/messages/en/bookings.ts` shows only Task 1's change. Do not stash.
- [ ] **Step 7: Existing tests.** `corepack pnpm --filter web exec vitest run lib/bookings-page-labels.render.test.tsx lib/bookings-delete.interaction.test.tsx lib/bookings-edit-status.render.test.tsx`, expected all pass with count = Task 0 baseline + 4; and `corepack pnpm --filter @clensy/web exec vitest run src/bookings/booking-data-table.test.tsx`, expected all pass. `git diff 0adf111 -- apps/web/lib/bookings-page-labels.render.test.tsx` shows no removed or changed line inside an existing row or existing `describe`.
- [ ] **Step 8: Commit.** `git add apps/web/app/app/bookings/page.tsx apps/web/lib/bookings-page-labels.render.test.tsx`, then `git commit -m "fix(web): translate the bookings page loading text (#257)"`. Expected: `git show --stat HEAD` lists exactly those two files.

### Task 3: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter @clensy/web run build`. Expected: exit 0.
- [ ] **Step 2:** `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0. This type-checks `LOADING_OVERRIDES` against `ClensyMessages`.
- [ ] **Step 3:** `corepack pnpm run lint`. Expected: exit 0. On a turbo cache hit, re-run with `corepack pnpm exec turbo run lint --force`.
- [ ] **Step 4:** `corepack pnpm run test`. Expected: every package passes. On a cache hit, re-run with `corepack pnpm exec turbo run test --force`. Record each package's count.
- [ ] **Step 5:** `git diff --stat 0adf111..HEAD`. Expected: only the four Scope files, the spec and this plan.
- [ ] **Step 6:** `git diff 0adf111..HEAD -- packages/web/src/i18n/messages/en/bookings.ts apps/web/app/app/bookings/page.tsx`. Expected: the catalog gains only `loading: 'Loading…'`; `page.tsx` gains only the hook call in `BookingsPage` and the two `message={t('page.loading')}` props. `git diff --quiet 0adf111..HEAD -- packages/ui` exits 0.

If a step fails for a reason outside this slice's files, stop and report it. Do not change unrelated files.

## Traceability

| Spec requirement | Task |
| --- | --- |
| §4.1 the key and value | Task 1 |
| §4.2.1 page fallback reads `page.loading`; hook in `BookingsPage` | Task 2 Step 4; fallback tests |
| §4.2.2 drawer reads `page.loading` | Task 2 Step 4; drawer tests |
| §4.3 inv. 1, English unchanged, visible and accessible | The two characterization tests and the Step 6 break |
| §4.3 inv. 2, one key, both places | `LOADING_OVERRIDES` sets only `page.loading` and both override tests use it |
| §4.3 inv. 3, existing keys unchanged | The #252 catalog tests (unchanged), Task 3 Step 6 |
| §4.3 inv. 4, loading behavior unchanged | Task 3 Step 6 (diff limited to the three edits); existing rows D1 and others |
| §4.3 inv. 5, `@clensy/ui` unchanged | Task 3 Step 6 |
| §6.1 catalog | Task 1 |
| §6.2 drawer, default and override, text and `aria-label` | Task 2 Step 2, drawer tests |
| §6.3 fallback rendered in jsdom, default and override | Task 2 Steps 1–2, fallback tests; Step 3 stop rule |
| §6.4 one key | `LOADING_OVERRIDES` |
| §6.5 existing tests unchanged, D9 | Task 2 Step 7 |
| §6.6 gates | Task 3 |
| Non-vacuity | Task 2 Step 3 |

## Risks and uncertainties (execution only)

- **Worktree dependencies.** The worktree has no `node_modules` until Task 0 Step 1. Use `corepack pnpm`. `corepack pnpm run lint` and `corepack pnpm exec turbo run …` fail with `Unable to find package manager binary` when `pnpm` is not on PATH; put a corepack `pnpm` shim on PATH for Task 3 (M5 R1-3; as in #233, #248).
- **A thrown promise during `act`.** React 19 may log a warning about a suspended render that never resolves. A warning alone is not a failure. If the test runner treats it as one, stop and report; do not change production code to suit the test.
- **Shared stash.** Do not stash. The break run is reverted by hand and checked with `git diff`.
- **Unrelated failures.** Task 3 runs the whole suite. A failure outside the Scope files is reported, not fixed here.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `fix/257-bookings-loading-text` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `fix/257-bookings-loading-text` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/257-bookings-loading-text` | Yes | Remove | Automatic once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/257/` |
| `.worktrees/257-bookings-loading-text/node_modules` and other build output | Yes | Remove with the worktree | Regenerable | — |
| Slice evidence `.superpowers/sdd/2026-12-09-bookings-loading-text-plan/` (command output for M6 steps and the break run) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/257/` |
| M3 feasibility script `/tmp/claude-1000/s/481639854430/scratchpad/exp/suspend.mjs` (session scratchpad) | Yes (M3 reviewer) | Archive, then it may go with the scratchpad | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/257/` |
| M5 throwaway copy `/tmp/claude-1000/s/481639854430/scratchpad/m5/` (a `git archive` of `0adf111` with its own local `.git` and `node_modules`; not a git worktree of this repository) | Yes (M5 reviewer) | Remove; its results are recorded in the M5 history row | Regenerable; goes with the scratchpad | — |
| M7 throwaway copy `/tmp/claude-1000/s/481639854430/scratchpad/m7/` (a `git archive` of `dca6935` with its own local `.git` and `node_modules`; used for probes P1–P5) and `scratchpad/m7-install.log` | Yes (M7 reviewer) | Remove; its results are recorded in the M7 record | Regenerable; goes with the scratchpad | — |
| M6 `pnpm` shim `/tmp/claude-1000/s/481639854430/scratchpad/m6shim/pnpm` | Yes (M6) | Remove with the scratchpad | Regenerable | — |
| M5 side files in `/tmp/claude-1000/s/481639854430/scratchpad/`: `shim/pnpm`, `bookings.ts.bak`, `t.bak`, `lint.log`, `test.log` | Yes (M5 reviewer) | Archive `lint.log` and `test.log`; the rest go with the scratchpad | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/257/` |

No database, container, image or volume is created.

## M9 candidates (not tasks of this plan)

- `docs/superpowers/README.md`: add a Web console row for the spec.
- `packages/web/src/i18n/messages/en/bookings.ts`: its header comment names #252 only. A comment-only change may add #257.

## Gate outcomes

### M6 — Implementation (2026-12-09)

**Executor:** the session that authored the plan (native execution). **Authorization:** the owner's M5 decision (local commits only; M6 Tasks 0–3, then M7). **Base:** `0adf111`. Spec commit `fff4710`, made under the same decision.

**Evidence:** command output for every step below is in the slice evidence folder `.superpowers/sdd/2026-12-09-bookings-loading-text-plan/` (ignored; 18 logs plus `SHA256SUMS`, verified). It is archived to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/257/` at closeout (Closeout inventory).

| Task | Commit | Result |
| --- | --- | --- |
| 0 | `7d7ba3c` | Install exit 0; lockfile unchanged. Baseline: catalog test 2, `@clensy/web` 435, the three page-test files 48. Plan committed (one file). |
| 1 | `e5aafb7` | Fail-first: 1 failed (`expected undefined to be 'Loading…'`), 2 passed. After: 3/3. `@clensy/web` build exit 0; package 436 (435 + 1). Two files. |
| 2 | `dca6935` | Fail-first (non-vacuity): exactly `drawer loading, override` and `page fallback, override` failed, each receiving `{ label: 'Loading…', text: 'Loading…' }`; 37 passed. After: 39/39. **Characterization break** (behavior: the English loading value differs from `Loading…`; made by changing the catalog value to `Loading...`, outside the commit): exactly the three assigned tests failed, `drawer loading, default English (characterization)`, `page fallback, default English (characterization)` (2 failed, 37 passed) and the #257 catalog test (1 failed, 2 passed). Restored; `git diff HEAD` on the catalog empty. HEAD was then `e5aafb7` (Task 1), so this is equivalent to the plan's `git diff 0adf111` check showing only Task 1's line (M7 R1-1). Step 7: 52 passed (48 + 4); `booking-data-table` 26. The only removed test line is the old `useSearchParams` mock line. Two files. |
| 3 | — | `@clensy/web` build exit 0. `web` `tsc --noEmit` exit 0. `turbo run lint --force` 6/6. `turbo run test --force` 10/10: validation 79, client 15, ui 124, api 1426, `@clensy/web` 436, web 2739. `git diff --stat 0adf111..HEAD`: the four Scope files, the spec and the plan. The catalog gains only `loading: 'Loading…'`; `page.tsx` gains only the hook call and the two `message` props; `packages/ui` untouched. Lint and turbo ran with a corepack `pnpm` shim on PATH (`/tmp/claude-1000/s/481639854430/scratchpad/m6shim/pnpm`; Risks). |

Every result matches M5's independent run. The `ESM syntax in a file loaded as CommonJS (vitest.config.ts)` notice in `web` runs is pre-existing (present in the Task 0 baseline log).

### M7 — Code review (2026-12-09)

**Reviewer:** a fresh independent agent on the most capable model. It did not implement the change and was neither the M3 nor the M5 reviewer (CLAUDE.md: application code changed). The review is archived as `m7-review.md` with the slice evidence. **Subject:** `fix/257-bookings-loading-text`, `0adf111..dca6935` (`fff4710` spec, `7d7ba3c` plan, `e5aafb7` Task 1, `dca6935` Task 2), plus this plan's M6 record.

**Decision: Approved for merge.** No blocking findings. Approved head `A` = `dca6935`.

- **Plan tasks:** 0–3 all ✓; each commit holds only its planned files; `packages/ui` untouched; no `Co-Authored-By` or "Generated" lines.
- **Spec conformance:** §4.1–§4.3 hold. The hook in `BookingsPage` only reads context and cannot suspend, so when the fallback shows is unchanged.
- **Verification reviewed:** `SHA256SUMS` 18/18 OK; the fail-first, break, pass, lint and test logs match the M6 record. The characterization break failed exactly its three assigned tests, each because of the break (received `Loading...`). Re-runs in the worktree: page-test files 52/52; catalog plus `booking-data-table` 29/29; `web` `tsc` exit 0; `@clensy/web` build exit 0; `turbo run lint --force` 6/6. The full turbo test suite was not re-run (the M6 log's 10/10 was relied on).
- **Mutation probes** (throwaway copy only): P1 the drawer reads `page.title`: both drawer tests failed. P2 the fallback has no `message`: `page fallback, override` failed. P3 the drawer has no `message`: `drawer loading, override` failed. P4 the mock never suspends: both fallback tests failed. P5 the fallback reads a missing key: both fallback tests failed.
- **Non-blocking:** R1-1, the M6 restore check's wording; applied above. R1-2, the M6 and M7 records are uncommitted plan edits and need committing before any push or PR, under the owner's authorization. R1-3, the pre-existing Vite `ESM syntax` notice; outside this slice. R1-4 (info), no characterization test can detect a call site falling back to `LoadingState`'s own default, since it equals the English value; the override tests cover that case (P2, P3).

### M8 — Refactoring: N/A (2026-12-09)

M7 approved `dca6935`. The owner authorized M8 to M10 on 2026-12-09.

- **Scope considered:** the catalog key, the two `page.tsx` call sites, the harness additions and the four new tests, and M7's observations R1-1 to R1-4.
- **Decision: N/A.** The change is three production lines and one catalog line. There is no worthwhile maintainability improvement within the Accepted spec and plan.
- **R1-3 (Vite `ESM syntax` notice):** pre-existing and outside this slice. **R1-4:** inherent to the design; the override tests cover it.

### M9 — Documentation: Complete (2026-12-09)

M7: Approved (`dca6935`). M8: N/A. Scope: `docs/superpowers/README.md`, `packages/web/README.md`, and this plan's Gate outcomes.

| Change | Kind | Caused by |
| --- | --- | --- |
| Index: a Web console row for the spec, Accepted (#257) | Content | Spec Accepted (`fff4710`) |
| Index: "87 so far" → "88 so far" (88 plan files on this branch at `5125b75`); then "89 so far" after the update merge brought in #265's plan (see "Update merge" below) | Content | This plan (`7d7ba3c`); #265's plan via the update merge |
| `packages/web/README.md` i18n paragraph: the `bookings` namespace also carries one `page.loading` message for both of the page's `LoadingState`s (link to the spec) | Content | Tasks 1 and 2 (`e5aafb7`, `dca6935`) |
| M8–M10 records and gate status in this section | Content | M8–M10 outcomes |

The following were checked and need no change:
- **Plan M9 candidate, the catalog header comment** (`bookings.ts`, which names #252 only): not changed. It is a production source file after the M7 approval, and the comment is still true (#252's precedent for `messages.ts`).
- `apps/web/README.md` and `docs/` outside `superpowers/` quote no loading text for `/app/bookings`. No changelog exists; `docs/history/shipped-slices.md` is for API-behavior slices.

Editorial verification:
- Internal links: a scripted check of every relative `.md` link in the index, `packages/web/README.md`, the spec and this plan resolves all 74, with 0 broken. A repository-wide search of Markdown outside `docs/superpowers/specs|plans` for `LoadingState` and `Loading…` finds only `packages/ui/README.md`'s component list and the laundry order page in `apps/web/README.md`, both unaffected.
- Heading hierarchy: `###` under `## Gate outcomes`, as in the precedents.
- Status consistency: the spec and the plan are Accepted, and the index row says Accepted. Nothing says the slice is merged or deployed.
- Terminology: as in spec §3 ("page fallback", "drawer loading state", "loading text").

### M10 — Workflow Validation: N/A (2026-12-09)

The slice changes no workflow asset: nothing under `docs/workflows/`, no `workflow.yaml`, no `.claude/**`. M10 applies only when a slice changes workflow assets (process spec §2.12).

### Gate status

| Gate | Result |
| --- | --- |
| M2/M3 | Spec Accepted (revision 1; owner, 2026-12-09) |
| M4/M5 | Plan Accepted (revision 1; owner, 2026-12-09) |
| M6 | Complete |
| M7 | Approved (independent; `dca6935`). Repeated on the update merge: see "Update merge" below |
| M8 | N/A |
| M9 | Complete |
| M10 | N/A |

### Update merge and repeated M7 (2026-12-09)

PR [#266](https://github.com/rexescario-dev/clensy-platform/pull/266) was `BEHIND` at the readiness run (owner request of 2026-12-09 to push the branch, open the PR and run the readiness check). The branch was updated under CLAUDE.md "Merge preflight" step 3, by a local `git merge --no-ff origin/main` with no conflicts.

- `A` = `dca6935` (head M7 approved). `M` = `0adf111`. `B` = `e97e06b` (main, #265's merge). `N` = `f8f800c`.
- Patch IDs: `git diff M A` → `c6d1cd404de4b80c56484f8647408131afd8134d`; `git diff B N` → `b360e1a1107f7410769eade49ff662095e659394`. (`git diff M 5125b75` → `b360e1a1…`, identical to `B..N`: the difference from `A` is the docs-only commit `5125b75` made after M7.)
- `git diff --no-renames --name-only M B` (brought in): `.env.example`, `.github/workflows/ci.yml`, `apps/api/README.md`, `apps/api/package.json`, `apps/api/src/platform/auth/infrastructure/jwt.strategy.ts`, `apps/api/src/platform/auth/infrastructure/token.service.ts`, `apps/api/src/platform/auth/tests/jwt-run-secret.spec.ts`, `apps/api/src/platform/auth/tests/jwt.strategy.spec.ts`, `apps/api/src/platform/auth/tests/token.service.spec.ts`, `apps/api/test/global-setup.ts`, `apps/api/test/jwt-placeholder-secret.e2e-spec.ts`, `apps/api/test/jwt-secret-startup.e2e-spec.ts`, `apps/api/test/support/jwt-run-secret.ts`, `apps/api/test/support/jwt-secret-probe.ts`, `apps/api/test/support/node-env.ts`, `apps/api/test/unit-global-setup.ts`, `docs/architecture/auth-and-tenancy.md`, `docs/development/testing-and-ci.md`, `docs/superpowers/README.md`, `docs/superpowers/plans/2026-12-09-jwt-secret-no-test-fallback-plan.md`, `docs/superpowers/specs/2026-12-09-jwt-secret-no-test-fallback-design.md`.
- `git diff --no-renames --name-only M A` (the slice at `A`): `apps/web/app/app/bookings/page.tsx`, `apps/web/lib/bookings-page-labels.render.test.tsx`, `docs/superpowers/plans/2026-12-09-bookings-loading-text-plan.md`, `docs/superpowers/specs/2026-12-09-bookings-loading-text-design.md`, `packages/web/src/i18n/bookings-messages.test.ts`, `packages/web/src/i18n/messages/en/bookings.ts`. (The slice at `5125b75` adds `docs/superpowers/README.md` and `packages/web/README.md`.)
- Conditions: 1 no conflicts — **held**. 2 identical slice diff — **failed** (`A` excludes `5125b75`). 3 no overlap — **failed** (`docs/superpowers/README.md`). 4 no dependency or shared-configuration change — **failed** (`.env.example`, `.github/**`). So M7 was repeated as a fresh review on `N`.
- Local checks on `N`: install exit 0; `api` lint exit 0; `api` tests 1454 passed (1426 + #265's 28); `turbo run lint test --force` 16/16 (web 2739, `@clensy/web` 436). Logs `upd-*.txt` in the slice evidence folder.

**M7 on `N` (round 1) — Returned for Revision**, 2026-12-09, by a fresh independent agent on the most capable model, not any earlier reviewer of this slice. The merge brought in exactly #265 (only the README's index-hash line differs between `git diff 5125b75 N` and `git diff M B`). The slice's code on `N` is byte-identical to `A`, and #265 touches no `apps/web` or `packages` file. Re-runs on `N`: page tests 52/52, catalog plus `booking-data-table` 29/29, `web` `tsc` exit 0, turbo lint 6/6 and test 10/10 forced (api 1454). **Blocking finding 1:** `docs/superpowers/README.md` said "88 so far", but `N` has 89 plan files: #265 added a plan without updating the count. **R1-1:** record this update here (done). **R1-2:** the update push needs the owner's approval. **R1-3:** pre-existing Vite and turbo warnings. Resolved by the docs-only M6 fix that adds this section: the count is "89 so far", and the M9 row above says why.

