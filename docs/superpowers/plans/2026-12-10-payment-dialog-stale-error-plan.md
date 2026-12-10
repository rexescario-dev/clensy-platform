# Payment Dialog Stale Submit Error Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-10 (revision 3) |
| Revision | 3 — 2026-12-10. Adds the owner's required Task 0A safeguard (a guarded `git switch main`; new Step 1). Revision 2 (SHA-256 `ba68a4ef7af9ad344982042e998d44a71a2bf2e2aecccc2661d7c33d61db4366`) applied M5 round 1 findings R1-1 to R1-6. Revision 1 (SHA-256 `eef65d82f6c648266ddeccadfa5539e103069a6e10f4e91b4c65024b2d40cb00`) was the subject of M5 round 1. |
| M5 history | **Round 1: Accepted, no blocking findings.** 2026-12-10, on revision 1 (uncommitted). The reviewer was a fresh agent on the most capable model. It authored neither the spec nor the plan and was not the M3 reviewer. It executed Task 1 in a throwaway `git archive` copy of `bcf92ad` in the session scratchpad (not a worktree of this repository). Results: baseline 198 tests across the four files; fail-first, exactly the 8 new tests failed, each on `expect(alertText()).toBeNull()` with the stale server message as the received value; after Step 3, 46/46; the rule-2 check, exactly T5 failed; an extra per-field mutation check, each removed handler failed its own T1 row; four-file run 206; `web` `tsc --noEmit` exit 0; `web` lint exit 0; full `web` suite 2832 in 73 files. It did not run the root turbo lint and test or Task 2's git steps. Non-blocking findings: **R1-1**, record the M5 decision before the Task 0 commit; **R1-2**, the lint rule's description was wrong; **R1-3**, Step 5's revert check cannot be done with `git diff`; **R1-4**, an inventory row had no exact name; **R1-5**, Task 0 had a compound type; **R1-6**, the expected counts. Revision 2 applies all six. Revision 2 has **not** had another independent M5 review: its changes are the corrections the round 1 reviewer specified, applied by the author. |
| M5 decision | **Accepted** — 2026-12-10, by the owner, on M5 round 1's Accept. The decision covers revision 2 (R1-1 to R1-6 applied) with one required correction: Task 0A must guard the branch switch (check the branch, HEAD, `git status --short` and worktree occupancy, and stop rather than force). That correction is applied as revision 3. The owner judged that no further independent review is needed for these corrections. The owner authorized: recording this acceptance; committing the documentation records (Task 0); preparing the worktree and dependencies (Task 0A); and M6 (Tasks 1–2, local commits only) and M7. No push, PR, merge or deployment is authorized. |
| Date | 2026-12-10 |
| Tracking issue | [#231](https://github.com/rexescario-dev/clensy-platform/issues/231) |
| Branch | `docs/231-payment-dialog-stale-server-error`, from `main` at `bcf92ad`. The Accepted spec revision 2 is committed there as `0b7fc57`. The spec's Status and M3 decision rows were filled in after that commit and are not committed yet. M6 runs in the worktree `.worktrees/231-payment-dialog-stale-error` (Task 0). Nothing is pushed; the owner has authorized no push, PR or merge. |
| Scope | `apps/web` only. Production: `apps/web/components/billing/invoice-payments-panel.tsx` (`PaymentDialog` only). Test (extended): `apps/web/lib/invoice-payments-panel.render.test.tsx`. |
| Implements (Accepted) | [Payment Dialog: Clear a Stale Submit Error — Design](../specs/2026-12-10-payment-dialog-stale-error-design.md), Status **Accepted** (owner, 2026-12-10, revision 2; content SHA-256 `9a61e73af53ec3b5053e55801754b8afaadf172dfe3201e95b603c00d3906cd1` before the Status and M3 decision rows were filled in). |
| Relies on (Accepted) | The specs that spec relies on, through it. This plan adds no dependency of its own. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. Test names, helper names, the `describe` block and task grouping are planning decisions, not product semantics. |
| Edit anchors | Edits are located by **quoted code**. Line numbers are from `bcf92ad`, for orientation only. |

**Goal:** `PaymentDialog`'s submit-error alert is hidden by any field edit and by every handled submit, and it reappears only after a later write-stage failure. This applies to both Record payment and Refund (spec §4).

**Architecture:** The dialog's local `failed` flag is the only switch. `setFailed(false)` moves from after application validation to the start of `handleSubmit`, after the existing `if (submitting) return;`. Each of the four field `onChange` handlers also calls `setFailed(false)`. `useInvoicePaymentMutations`, `FormDialog` and everything else are untouched.

**Tech Stack:** React 19, Next.js (`apps/web`, package `web`), Vitest in jsdom with `createRoot` and `act`. There is no Testing Library. `apps/web`'s `tsc --noEmit` type-checks test files.

**Pre-validation:** none claimed. No command below has been run against this plan's edits. M3's reviewer ran the unmodified panel test file on `bcf92ad` (38/38 passing) and reasoned that T1–T4 fail on `main`. That is design-level evidence, not pre-validation of this plan.

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- Only `PaymentDialog` in `invoice-payments-panel.tsx` changes. `apps/web/lib/use-invoice-payment-mutations.ts`, `packages/ui/**`, message catalogs, the lock, idempotency keys, GraphQL and the API are not modified (spec §2, §4.5).
- Inline validation messages appear and clear exactly as on `main`. Native constraint attributes and the absence of `noValidate` are unchanged (spec §2, §4.5).
- No new import, message key, DOM element or ARIA attribute (spec §4.5).
- The existing tests "a submit refused by the lock shows the lock reason, not a stale error, and sends nothing" and "a retry keeps the key; after success a reopened dialog has a new key" pass **unmodified**. So does every other existing test in the panel file and in `apps/web/lib/laundry-invoice-payment.render.test.tsx`, `apps/web/lib/laundry-order-page.render.test.tsx` and `apps/web/lib/billing-page.render.test.tsx` (spec §5).
- Each of T1–T5 is shown failing on its "no alert" assertion against the unmodified `PaymentDialog` before the fix. The evidence is kept (spec §5; owner M3 decision).
- Expected text in tests is a **literal string**.
- New code passes `apps/web` lint, including `contextforge/record-key-order` (`tooling/eslint.contextforge.mjs`). In an object literal with 4 or more keys, `id` comes first, then other `*Id` / `*_id` keys, then the remaining keys in natural order. A blank line or a spread starts a new run. `eslint --fix` does not fix this rule. None of this plan's new objects is expected to reach 4 keys.
- No commit carries a `Co-Authored-By: Claude` trailer or a "Generated with Claude Code" line (owner's global instructions).

## Non-goals of this plan

- Anything spec §2 puts out of scope, or spec §6 lists as a non-goal, including similar patterns in other dialogs.
- Documentation edits. Candidates are listed under "M9 candidates".

## Review Focus

1. **Every field.** T1 runs once per field (method, amount, reference, paid-at), so a handler missing `setFailed(false)` fails its own row.
2. **Rule 2 on its own.** T5 (clock rollback) is the only test that fails with a fix that applies rule 1 alone (spec §1.2, §5). It must not be dropped or weakened.
3. **Setup versus assertion.** Every new test first asserts that the server message is visible. A fail-first failure therefore shows up on the "no alert" assertion, with the stale message as the received value, not on setup.
4. **Lock reason.** The existing lock test, unchanged, covers a lock refusal after a server error (spec §4.4).
5. **Request count.** The resubmit tests assert that no second request is sent, so the fix cannot change what reaches the server (spec §6 anti-goals).

---

### Task 0: Record the M5 decision and commit the records (type: docs/process)

Runs only after M5 has Accepted this plan **and** the owner has authorized M6 commits. Verification: the commit holds exactly the two record files (Step 2).

- [ ] **Step 1: Record the decision.** Set this plan's Status to Accepted and fill in its M5 decision row with the owner's decision, citing M5 round 1.
- [ ] **Step 2: Commit the records.** In the main checkout (on `docs/231-payment-dialog-stale-server-error`), run `git add docs/superpowers/specs/2026-12-10-payment-dialog-stale-error-design.md docs/superpowers/plans/2026-12-10-payment-dialog-stale-error-plan.md`, then `git commit -m "docs(231): record the M3 decision and add the Accepted plan"`. Expected: `git show --stat HEAD` lists exactly those two files, and `git status --porcelain` is empty.
### Task 0A: Prepare the worktree (type: code — environment setup)

- [ ] **Step 1: Check that the switch is safe.** In the main checkout, record `git branch --show-current`, `git rev-parse HEAD`, `git status --short` and `git worktree list --porcelain`. Proceed only when all of these hold:
  - the checkout is on `docs/231-payment-dialog-stale-server-error` at the Task 0 commit;
  - `git status --short` is empty;
  - no other worktree has `main` or `docs/231-payment-dialog-stale-server-error` checked out;
  - `.worktrees/231-payment-dialog-stale-error` does not exist.

  Otherwise stop and report what was found. Never force a switch, discard changes, stash, or remove a worktree.
- [ ] **Step 2: Move the branch into a worktree.** Run `git switch main`, then `git worktree add .worktrees/231-payment-dialog-stale-error docs/231-payment-dialog-stale-server-error`. Expected: `git worktree list` shows the worktree on that branch.
- [ ] **Step 3: Install.** In the worktree, run `corepack pnpm install --frozen-lockfile`. Expected: exit 0, and `git status --short` shows no change to `pnpm-lock.yaml`.
- [ ] **Step 4: Baseline.** Run `corepack pnpm --filter web exec vitest run lib/invoice-payments-panel.render.test.tsx lib/laundry-invoice-payment.render.test.tsx lib/laundry-order-page.render.test.tsx lib/billing-page.render.test.tsx`. Expected: 4 files, all pass. Record the per-file counts. Expected from M5's run: 198 in all (panel 38, `laundry-invoice-payment` 23, `laundry-order-page` 121, `billing-page` 16).

Command output for Steps 3–4 and every later run step goes to `.superpowers/sdd/2026-12-10-payment-dialog-stale-error-plan/` in the worktree (ignored), one log per step.

### Task 1: Hide the stale submit error (type: code, TDD) — spec §4.1–§4.6, §5

**Files:**
- Modify: `apps/web/lib/invoice-payments-panel.render.test.tsx`
- Modify: `apps/web/components/billing/invoice-payments-panel.tsx` (`PaymentDialog` only)

**Interfaces:**
- Consumes: the test file's existing `render`, `buttons`, `refundButtons`, `click`, `choose`, `type`, `submit`, `dialog`, `field`, the hoisted `panel` (`records`, `refunds`, `record`, `refund`) and the `Deferred` type. `NOW` is 11:04 Manila, and Date is faked in `beforeEach`. Fixture `P1` (the first refund button) has a refundable amount of ₱200.00.
- Produces: nothing used by another task.

- [ ] **Step 1: Write the tests.** Append `describe('InvoicePaymentsPanel stale submit error (#231)')` at the end of the file, with these helpers inside it:
  - `openRecord()`: `click(buttons('Record payment')[0]!)`.
  - `openRefund()`: `click(refundButtons()[0]!)`.
  - `alertText(): string | null`: `dialog().querySelector('[role="alert"]')?.textContent ?? null`.
  - `async failWith(write: Deferred, message: string)`: inside `await act(async () => …)`, calls `write.reject({ graphQLErrors: [{ extensions: { originalError: { message } } }] })`. Then `expect(alertText()).toBe(message)`. This is the setup check.

  Constants: `REFUND_ERROR = "This refund is more than the payment's refundable amount of ₱0.00."` and `RECORD_ERROR = 'Server says no.'`.

  The tests, all with `render('FINANCE')`:
  - **T1** `it.each` over four rows `[label, edit]`. Each test: `openRefund()`; `choose('CASH')`; `submit()`; `await failWith(panel.refunds[0]!, REFUND_ERROR)`; `edit()`; then `expect(alertText()).toBeNull()` and `expect(panel.refund).toHaveBeenCalledTimes(1)`. Name: `'refund: editing %s hides the server error'`. The edits:
    - `method`: `choose('GCASH')`;
    - `amount`: `type('input[name="payment-amount"]', '150.00')`;
    - `reference`: `type('input[name="payment-reference"]', 'R-1')`;
    - `paid-at`: `type('input[name="payment-paid-at"]', '2026-11-01T09:30')`.
  - **T2** `'refund: a resubmit that fails validation shows only the inline error'`: as T1 up to `failWith`; then `type('input[name="payment-amount"]', '200.01')`; `submit()`. Expect `dialog().textContent` to contain `'A refund cannot exceed ₱200.00.'`, `alertText()` to be `null`, and `panel.refund` to have been called once.
  - **T3** `'record: editing a field hides the server error'`: `openRecord()`; `choose('CASH')`; `submit()`; `await failWith(panel.records[0]!, RECORD_ERROR)`; `type('input[name="payment-reference"]', 'R-1')`. Expect `alertText()` to be `null` and `panel.record` to have been called once.
  - **T4** `'record: a resubmit that fails validation shows only the inline error'`: as T3 up to `failWith`; then `type('input[name="payment-amount"]', '0')`; `submit()`. Expect `dialog().textContent` to contain `'Enter an amount greater than zero.'`, `alertText()` to be `null`, and `panel.record` to have been called once.
  - **T5** `'record: a resubmit that fails validation without an edit (clock moved back) shows only the inline error'`:
    1. `openRecord()`; `choose('CASH')`; `type('input[name="payment-paid-at"]', '2026-11-02T10:00')`; `submit()`.
    2. Expect `panel.records[0]!.options.variables.input.paidAt` to be `'2026-11-02T10:00:00+08:00'`.
    3. `await failWith(panel.records[0]!, RECORD_ERROR)`.
    4. `vi.setSystemTime(new Date('2026-11-02T01:30:00.000Z'))` (09:30 Manila, before the edited 10:00).
    5. `submit()` with no edit.
    6. Expect `dialog().textContent` to contain `'Enter a time that is not in the future.'`, `alertText()` to be `null`, and `panel.record` to have been called once.

    `afterEach`'s `vi.useRealTimers()` and the next `beforeEach` reset the clock.
- [ ] **Step 2: Run and see them fail (fail first).** Run `corepack pnpm --filter web exec vitest run lib/invoice-payments-panel.render.test.tsx`. Expected:
  - exactly the 8 new tests (T1's four rows, T2, T3, T4, T5) fail, each on `expect(alertText()).toBeNull()`;
  - each received value is the stale server message (`REFUND_ERROR` for T1 and T2, `RECORD_ERROR` for T3–T5);
  - the 38 existing tests pass.

  If any new test fails on its setup check, on a request count, or on an inline-message assertion, stop and report. Do not adjust production code to suit the test.
- [ ] **Step 3: Implement.** In `PaymentDialog`:
  - In `handleSubmit`, delete the `setFailed(false);` that follows `if (method === '' || !parsed.ok || paidAtBad) return;`. Add `setFailed(false);` directly after `if (submitting) return;` (spec §4.2).
  - Add `setFailed(false);` to each field's `onChange` (spec §4.1):
    - the method `<select>` handler (beside `setMethodMissing(false)`);
    - the amount `FormField`, which becomes a block body calling `setAmount(event.target.value)` and `setFailed(false)`;
    - the reference `FormField`, likewise;
    - the paid-at `FormField` handler (beside `setPaidAtInvalid(false)`).
  - Change nothing else, including the `failed && serverError` render condition and `if (!ok) setFailed(true);`.
- [ ] **Step 4: Run and see them pass.** The Step 2 command. Expected: all pass, with the count = Task 0A panel baseline + 8 (46 by M5's run). Then save the file's hash: `sha256sum apps/web/components/billing/invoice-payments-panel.tsx > .superpowers/sdd/2026-12-10-payment-dialog-stale-error-plan/step4-panel.sha256`.
- [ ] **Step 5: Rule-2 check (evidence, outside the commit).** Temporarily restore the deleted `setFailed(false);` at its old position after the validation return, and remove the one after `if (submitting) return;`. This keeps rule 1 and drops rule 2. Run the Step 2 command. Expected: exactly T5 fails, on `alertText()`. Then revert by hand. Do not use `git stash`. Confirm the revert with `sha256sum --check .superpowers/sdd/2026-12-10-payment-dialog-stale-error-plan/step4-panel.sha256` (expected `OK`), then rerun the Step 2 command: all pass.
- [ ] **Step 6: Related tests.** Run the Task 0A Step 4 command. Expected: all pass, 206 by M5's run. The panel file has baseline + 8; the other three files have their baseline counts. Then run `git diff bcf92ad -- apps/web/lib/invoice-payments-panel.render.test.tsx` and check that it only adds lines after the last existing `describe`, so no existing test changed.
- [ ] **Step 7: Commit.** `git add apps/web/components/billing/invoice-payments-panel.tsx apps/web/lib/invoice-payments-panel.render.test.tsx`, then `git commit -m "fix(web): clear the payment dialog's stale submit error (#231)"`. Expected: `git show --stat HEAD` lists exactly those two files.

### Task 2: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0.
- [ ] **Step 2:** `corepack pnpm run lint`. Expected: exit 0. On a turbo cache hit, re-run with `corepack pnpm exec turbo run lint --force`.
- [ ] **Step 3:** `corepack pnpm run test`. Expected: every package passes. On a cache hit, re-run with `corepack pnpm exec turbo run test --force`. Record each package's count. `web` is expected to be its baseline + 8 (2832 in 73 files by M5's run).
- [ ] **Step 4:** `git diff --stat bcf92ad..HEAD`. Expected: only the two Scope files, the spec and this plan.
- [ ] **Step 5:** `git diff bcf92ad..HEAD -- apps/web/components/billing/invoice-payments-panel.tsx`. Expected: the hunks touch only `PaymentDialog`'s `handleSubmit` and its four `onChange` handlers. Also, `git diff --quiet bcf92ad..HEAD -- apps/web/lib/use-invoice-payment-mutations.ts packages` exits 0.

If a step fails for a reason outside this slice's files, stop and report it. Do not change unrelated files.

## Traceability

| Spec requirement | Task |
| --- | --- |
| §4.1 an edit hides the alert, all four fields | Task 1 Step 3; T1 (four rows), T3 |
| §4.2 a handled submit hides the alert before validation | Task 1 Step 3; T2, T4, T5; Step 5 rule-2 check |
| §4.3 only a write-stage failure shows the alert | `failWith` setup checks; the existing retry and lock tests |
| §4.4 lock reason preserved | Existing lock test, unchanged (Task 1 Step 6) |
| §4.5 nothing else changes; hook untouched | Global Constraints; Task 1 Step 6; Task 2 Steps 4–5 |
| §4.6 both dialogs, both surfaces | T1–T2 (Refund), T3–T5 (Record); host files unchanged and green |
| §5 T1–T5 with fail-first | Task 1 Steps 1–2 |
| §5 existing tests unmodified | Task 1 Step 6 |

## Risks and uncertainties (execution only)

- **Worktree dependencies.** The worktree has no `node_modules` until Task 0A Step 3. Use `corepack pnpm`. If `corepack pnpm run lint` or `turbo` fails with `Unable to find package manager binary`, put a corepack `pnpm` shim on PATH (as in #257).
- **`choose` with the same value.** T1's method row picks `GCASH` after `CASH`, so the select's value really changes and React fires `onChange`.
- **`vi.setSystemTime`** needs fake timers. `beforeEach` fakes `Date`, which is enough for `Date.now()` in `pastManilaInstant`.
- **Unrelated failures.** Task 2 runs the whole suite. A failure outside the Scope files is reported, not fixed here. The Vite `ESM syntax in a file loaded as CommonJS` notice in `web` runs is pre-existing.
- **Shared stash.** Do not stash. The Step 5 change is reverted by hand and checked with `git diff`.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `docs/231-payment-dialog-stale-server-error` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `docs/231-payment-dialog-stale-server-error` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| M7 round 2 throwaway copy `/tmp/claude-1000/s/085816852311/scratchpad/m7r2/repo` (a `git archive` of `14ad230` with its own `node_modules`; not a git worktree), with `scratchpad/m7r2/scripts/probe.py` and `scratchpad/m7r2/install.log` | Yes (M7 round 2 reviewer) | Remove; its results are recorded in the M7 round 2 record | Regenerable; goes with the scratchpad | — |
| Worktree `.worktrees/231-payment-dialog-stale-error` | Yes (Task 0A) | Remove | Automatic once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/231/` |
| `.worktrees/231-payment-dialog-stale-error/node_modules` and other build output | Yes | Remove with the worktree | Regenerable | — |
| Slice evidence `.superpowers/sdd/2026-12-10-payment-dialog-stale-error-plan/` in the worktree (M6 step logs, fail-first and rule-2 runs) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/231/` |
| M5 throwaway copy `/tmp/claude-1000/s/085816852311/scratchpad/m5/repo` (a `git archive` of `bcf92ad` with its own local `.git` and `node_modules`; not a git worktree of this repository) | Yes (M5 reviewer) | Remove; its results are recorded in the M5 history row | Regenerable; goes with the scratchpad | — |
| M7 throwaway copy `/tmp/claude-1000/s/085816852311/scratchpad/m7/repo` (a `git archive` of `6f0b67a` with its own `node_modules`; not a git worktree), with `scratchpad/m7/scripts/probe.py` and `scratchpad/m7/install.log` | Yes (M7 reviewer) | Remove; its results are recorded in the M7 record | Regenerable; goes with the scratchpad | — |
| M6 `pnpm` shim `/tmp/claude-1000/s/085816852311/scratchpad/m6shim/pnpm` | Yes (M6) | Remove with the scratchpad | Regenerable | — |

No database, container, image or volume is created.

## M9 candidates (not tasks of this plan)

- `docs/superpowers/README.md`: add a row for the spec and update the plan count.

## Gate outcomes

### M6 — Implementation (2026-12-10)

**Executor:** the session that authored the plan (native execution). **Authorization:** the owner's M5 decision (Tasks 0–2, local commits only, then M7). **Base:** `bcf92ad`.

**Evidence:** command output for every step is in the slice evidence folder `.superpowers/sdd/2026-12-10-payment-dialog-stale-error-plan/` (ignored). It is archived to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/231/` at closeout (Closeout inventory).

| Task | Commit | Result |
| --- | --- | --- |
| 0 | `70cc38c` | The spec's M3 decision rows and this plan (revision 3, Accepted). Exactly two files. |
| 0A | — | Step 1 safeguard held: the branch was `docs/231-payment-dialog-stale-server-error` at `70cc38c`, `git status --short` was empty, no other worktree, and the target was absent. `git switch main`; the worktree was added; install exit 0, lockfile unchanged. Baseline: 4 files, 198 tests. |
| 1 | `6f0b67a` | **Fail-first:** exactly the 8 new tests failed, each on `expect(alertText()).toBeNull()` (received the `REFUND_ERROR` text for T1 and T2, `Server says no.` for T3–T5); 38 passed. **After the fix:** 46/46. **Rule-2 check** (outside the commit; the submit-start clear moved back after validation): exactly T5 failed; the revert was confirmed by `sha256sum --check` OK; rerun 46/46. Related files: 206 passed. The test diff only appends after the last `describe` (94 lines added, 0 removed). Exactly two files. |
| 2 | — | `web` `tsc --noEmit` exit 0. `turbo run lint --force` 6/6. `turbo run test --force` 10/10: validation 79, client 15, ui 124, `@clensy/web` 436, api 1481, web 2832 (73 files). `git diff --stat bcf92ad..HEAD`: the two Scope files, the spec and this plan. Panel hunks only in `handleSubmit` and the four `onChange` handlers. The hook and `packages/` are unchanged. |

**Rulings:**
- The Step 5 revert was done by a script, not by hand. `sha256sum --check` gives the same guarantee.
- `turbo` needed a corepack `pnpm` shim on PATH (the Risks fallback).

### M7 — Code review (2026-12-10)

**Reviewer:** a fresh independent agent on the most capable model. It did not implement the change and was neither the M3 nor the M5 reviewer (CLAUDE.md: application code changed). **Subject:** `bcf92ad..6f0b67a` (`0b7fc57` spec, `70cc38c` M3 record and plan, `6f0b67a` fix and tests). The review record is `m7-review.md` in the slice evidence folder.

**Decision: Approved for merge.** No blocking findings. Approved head `A` = `6f0b67ab20303cb114f4e7bf458abd17d68f10f4`; merge base `M` = `bcf92ad`.

- **Plan tasks:** 0, 0A, 1 and 2 all ✓. Each commit holds only its planned files. No `Co-Authored-By` or "Generated" lines.
- **Spec conformance:** §4.1–§4.6 and §5 T1–T5 hold. Issue #231's acceptance criteria are met. Both M6 rulings are accepted.
- **Re-runs in the worktree:** four related files 206/206; `web` `tsc` exit 0; eslint on both changed files exit 0; hook and `packages/` unchanged. The committed panel file's hash equals the Step 4 hash.
- **Independent fail-first** in a throwaway copy: the same 8 tests failed on the same assertion.
- **Mutation probes** (throwaway copy only):
  - each removed `onChange` clear fails its own T1 row (reference also fails T3);
  - rule 1 only fails exactly T5, and so does removing the submit-start clear;
  - moving the clear before the in-flight guard fails nothing, as spec §4.2 allows;
  - rendering `serverError` without `failed` fails 9 tests.
- **Non-blocking:**
  - **R1-1** (low): no test shows that an edit hides a lock-refusal reason (spec §4.4, §7.2). It is covered structurally by the shared flag. A possible test-only follow-up is for the owner to decide.
  - **R1-2** (low): this section was empty. Addressed by these records; archiving the evidence is a closeout item.
  - **R1-3** (info): the survivor probe above is not a test gap.
  - **R1-4** (info): `0b7fc57`'s message mentions the M3 acceptance that `70cc38c` recorded. No change needed.

### M7 round 1 findings: resolution (2026-12-10)

The owner asked for every M7 round 1 finding to be resolved, and then for M7 to be repeated and M8 to run. This is a **pre-merge resumption of M6 under the Accepted plan**, not a follow-up on a shipped slice. It meets the conditions of CLAUDE.md's test-only path: only a test file and this plan's record changed, with no production code, configuration or dependency change, and no spec requirement or plan task added, removed or changed. That is why M2–M5 were not re-run (M7 round 2 R2-2). M8 runs because the owner asked for it. The change is one added test. No production code, spec requirement or plan task changed. The test is a **characterization test**: it pins behaviour that `6f0b67a` already has.

| Finding | Resolution |
| --- | --- |
| R1-1 | Commit `ef52556` adds `record: editing a field hides a lock-refusal reason; the next submit rechecks the lock` to the #231 `describe`. It is test-only: 24 lines added, no existing line changed. **Behaviour pinned:** after a page-lock refusal, an edit hides the lock reason; the next submit, while the lock is still held, shows the reason again and sends nothing; after the lock is released, the submit sends. **Break run** (outside the commit): the dialog kept showing the lock-refusal reason after an edit, made by also showing the alert whenever the hook's error is the lock message. Expected and observed: exactly this test failed, at its `expect(alertText()).toBeNull()` after the edit (received the lock message); 46 passed. The file was restored with `git checkout --`, and `sha256sum --check` was OK. After restoring: panel file 47/47; four related files 207; `web` `tsc --noEmit` exit 0; `web` lint exit 0; `web` suite 2833 in 73 files. Logs: `f1-*` in the slice evidence folder. |
| R1-2 | Resolved by `6565148` (the M6 and M7 records). Archiving the evidence folder stays a closeout item (Closeout inventory). |
| R1-3 | Information only. Spec §4.2 allows that order, so no change is needed. |
| R1-4 | Information only. A commit message cannot be changed without rewriting history, which this workflow never does, so no change. |

### M7 round 2 — Code review (2026-12-10)

**Reviewer:** a fresh independent agent on the most capable model. It did not implement the change and was not the M3, M5 or M7 round 1 reviewer. **Subject:** the whole branch `bcf92ad..14ad230`. The review record is `m7r2-review.md` in the slice evidence folder.

**Decision: Approved for merge.** No blocking findings. Approved head `A` = `14ad2305db36529bf179d4909418b266162556aa`; merge base `M` = `bcf92ad`.

- **Plan tasks:** 0, 0A, 1 and 2 all ✓. The R1-1 test (`ef52556`) is correct, not vacuous, and correctly labelled characterization, with a valid break run. The resolutions of R1-2 to R1-4 are adequate. Commit hygiene is good.
- **Re-runs:** four related files 207/207; `web` suite 2833 in 73 files; `web` `tsc` exit 0; `web` lint exit 0. The committed panel file's hash equals the Step 4 hash. The hook and `packages/` are unchanged, and no existing test line was removed.
- **Mutation probes** in a throwaway copy of `14ad230`:
  - no clear in the reference handler: 3 tests fail;
  - the R1-1 break: only the R1-1 test fails (line 751);
  - an edit suppresses the alert until the dialog reopens: only the R1-1 test fails (line 754, the "rechecks the lock" half; R2-4);
  - the clear moved before the in-flight guard: all pass, as §4.2 allows;
  - no clear in `handleSubmit`: only T5 fails;
  - only the first failure ever shows: the R1-1 test and the existing lock test fail.
- **Non-blocking, all resolved in this record:**
  - **R2-1:** the Gate status M7 row is updated to round 2 and `14ad230` (below).
  - **R2-2:** the path sentence is added to the resolution section above.
  - **R2-3:** the ledger `progress.md` gains the F1 line, and `tsc` exit 0 is recorded (`f1-tsc.txt` is empty on success; the round 2 reviewer re-ran it with exit 0).
  - **R2-4:** probe P3 is cited above.
  - **R2-5:** information only; no change.

### M8 — Refactoring: N/A (2026-12-10)

M7 round 2 approved `14ad230`. The owner asked for M8 on 2026-12-10.

- **Scope considered:** `PaymentDialog`'s `handleSubmit` and its four `onChange` handlers (`apps/web/components/billing/invoice-payments-panel.tsx`), and the #231 `describe` in `apps/web/lib/invoice-payments-panel.render.test.tsx`.
- **Candidate considered:** a shared helper for the four handlers' `setFailed(false)`. It would save one line per handler, but it would hide which state each handler resets. The handlers already differ in what else they reset (method, paid-at), so the helper would add indirection without making anything clearer.
- **Decision: N/A.** The production change is a single flag reset added in five places, with nothing worth restructuring. The tests follow the file's existing helper style. Refactoring risk would outweigh any benefit.

### M9 — Documentation: Complete (2026-12-10)

M7: Approved (round 2, `14ad230`). M8: N/A. **Scope:** `docs/superpowers/README.md`, `apps/web/README.md` (the payments panel's "Record and Refund dialogs" bullet only), and this plan's Gate outcomes.

| Change | Kind | Caused by |
| --- | --- | --- |
| Index: a Web console row for the spec, Accepted (#231) | Content | Spec Accepted (`0b7fc57`, `70cc38c`) |
| Index: "89 so far" → "91 so far" (91 files in `plans/` on this branch). `main` at `bcf92ad` already held 90, so the old count was one short. | Content | This plan (`70cc38c`); the earlier miscount |
| `apps/web/README.md`: one sentence on when the dialogs' failed-write alert shows and hides, with links to #231 and the spec §4 | Content | Fix (`6f0b67a`) and test (`ef52556`) |
| M9 and M10 records and gate status in this section | Content | M9 and M10 outcomes |

**Checked, no change needed:**
- The plan's M9 candidate is done (the index row).
- `docs/history/shipped-slices.md` is for API-behavior slices.
- No changelog exists.
- A search of `apps/web/components` and `apps/web/app` finds no other dialog with the same `failed`-flag pattern, so spec §6's "similar patterns" non-goal leaves nothing to record.

**Editorial verification:**
- **Links:** a scripted check of every relative `.md` link in the index, `apps/web/README.md`, the spec and this plan resolves all 85, with 0 broken.
- **Heading hierarchy:** `###` under `## Gate outcomes`, as in the precedents.
- **Status consistency:** the spec and the plan are Accepted, and the index row says Accepted. Nothing says the slice is merged.
- **Terminology:** as in spec §3 ("submit-error alert", "write-stage failure"). The README uses plain wording ("failed write") for readers outside the spec.

### M10 — Workflow Validation: N/A (2026-12-10)

The slice changes no workflow asset. `git diff --name-only bcf92ad..HEAD` lists nothing under `docs/workflows/`, no `workflow.yaml` and nothing under `.claude/`. M10 applies only when a slice changes workflow assets (process spec §2.12).

### Gate status

| Gate | Result |
| --- | --- |
| M2/M3 | Spec Accepted (revision 2; owner, 2026-12-10) |
| M4/M5 | Plan Accepted (revision 3; owner, 2026-12-10) |
| M6 | Complete |
| M7 | Approved (independent, round 2; `14ad230`). Round 1 approved `6f0b67a`; its findings were resolved in `ef52556` and `14ad230` |
| M8 | N/A |
| M9 | Complete |
| M10 | N/A |
