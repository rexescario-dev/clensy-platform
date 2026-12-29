# Promotion Refusal: Refresh the Order's Invoice State — Implementation Plan

| Field | Value |
| --- | --- |
| Status | **Accepted (revision 2)**, 2026-12-29 (M5 round 2). M6 starts only when the owner asks for it. **Amendment A1: Accepted**, 2026-12-29 (its own section below) |
| Tracking issue | [#292](https://github.com/rexescario-dev/clensy-platform/issues/292) |
| Implements | [Specification](../specs/2026-12-29-promotion-refusal-invoice-refresh-design.md), **Accepted (revision 4)**, SHA-256 `d36c3cb6ddeb5e2f4043bbc41688940041a0557199dc03bddce7457e7e98b7df`. Amendment A1 implements that specification's **Accepted Amendment A1**, SHA-256 `afe91dbad0bf3951f590628442c96724c12cfe2e28d350a1cacf7f6313a77a08` |
| Relies on | The specifications and the #165 plan listed in that specification's §8 |
| Base | `main` at `a6c2263` |
| Scope | `apps/web` and its documentation |

Where this plan and the Accepted specification disagree, the specification wins and this plan must be revised. File layout, names and task order here are planning decisions, not product behavior.

## Goal

When an apply or a removal is refused with `ORDER_HAS_ACTIVE_INVOICE`, the Promotion section asks the order page to reload its invoice query once. The section then follows the result, and shows the refusal message exactly where §5.2 says.

**Not in this plan:** everything in the specification's §3 non-goals. Also not: a retry after a failed refresh (§6), ending the message when the order's status changes (M3 round 3, note 1), and new focus or live-region behavior (§6).

## Constraints

**SHALL**
- run exactly one refresh per trigger, recognized by reason (§5.1 items 1–2);
- reload the page's own invoice query, with no second copy of the state (§5.1 item 4);
- after the trigger, hold the page lock until every reload has settled (§5.1 item 5);
- show, hide and end the message as in the §5.2 table and items 1–5.

**SHALL NOT**
- refresh after any other outcome (§5.1 item 3);
- show a removal's message as an error of the code field (§5.2 item 2);
- change the API, the schema, generated client code, message texts, `@clensy/ui`, or how any other failure is shown or releases the lock (§3, §5.3).

## Files

| File | Change |
| --- | --- |
| `apps/web/lib/laundry-promotion.ts` | A pure rule: is the refusal message shown, given the action, the refresh result (including "not finished yet") and the applied reload's result |
| `apps/web/lib/laundry-promotion.test.ts` | Its tests |
| `apps/web/components/laundry/laundry-promotion-section.tsx` | The refresh, the lock, the message in each view, and its end |
| `apps/web/lib/laundry-promotion-section.interaction.test.tsx` | Section tests, with mocked hooks |
| `apps/web/app/app/laundry/[id]/page.tsx` | Passes the section a way to reload the page's invoice query |
| `apps/web/lib/laundry-promotion-stale-invoice.interaction.test.tsx` | New. The real order page with the real Apollo client and a fake network link, following `customer-drawer.interaction.test.tsx` |
| `apps/web/README.md`, `docs/features/laundry.md`, `docs/superpowers/README.md` | Documentation (Task 3) |

`lib/promotion-errors.ts` and `lib/graphql-error-message.ts` are used as they are. Everything else stays untouched.

## Planning decisions

- **P1. How the page is asked.** The section gets one required callback prop. It reloads the page's `InvoiceForOrder` query with `invoiceQuery.refetch()`, as the page already does for payments and voids, and resolves to the invoice state that result gives: active, not active or unresolved. The page works that out with the functions it already renders with. A rejection counts as unresolved.
- **P2. Recognizing the trigger.** `graphQLErrorReason(error)` compared with `ORDER_HAS_ACTIVE_INVOICE`, typed as a `PromotionRefusalReason`.
- **P3. Waiting.** After the trigger, the refresh starts together with the existing reloads, and the section waits for all of them to settle. After any other outcome, the existing wait is unchanged.
- **P4. The message rule is pure.** It covers the §5.2 table only. Ending the message (items 4–5) is the section's state, because it depends on what happened since the attempt.
- **P5. The refresh's own result is not a later change.** Apollo may render the refreshed data just before or just after the refresh promise continues, so the rendered state can briefly be the old one. The section takes the refresh's result from the promise (P1). It counts a rendered state as a later change only once it has rendered that result. The state from before the refresh is never the baseline. The page sets no loading updates for this query, so "not finished yet" comes from the pending promise and not from the rendered state.
- **P6. An ended message is cleared, not hidden**, so that no later view change can bring it back.

## Tests

IDs are used in the tasks. "Fails first" means the test must be seen failing, for the stated reason, before its code is written.

### Pure rule (`laundry-promotion.test.ts`), fails first

- **U1.** Every cell of the §5.2 table, for a refused apply and for a refused removal: 4 refresh results × 3 applied results × 2 actions. The two actions differ only in the "no active invoice" row.

### Section (`laundry-promotion-section.interaction.test.tsx`), fails first

In S1–S10 the invoice state starts as not active, and changes during the attempt **only through the callback**. Each case also asserts that the callback ran once. Without this, S3 and part of S4 would pass on today's code.

- **S1.** The trigger asks for exactly one refresh: by code, by selection, and by removal.
- **S2.** With the refresh pending, the lock is still held and the controls are disabled, both after the other reloads succeed and after the applied reload fails. The lock is also still held when the refresh has settled (succeeded or failed) and the applied reload has failed, but the selectable reload is pending. It is released only when all have settled.
- **S3.** An active invoice and no promotion: the hint shows; the form, the list and the message are gone.
- **S4.** A failed refresh keeps the message once, with no form or Remove: after an apply by code, an apply by selection, and a removal whose promotion is still in effect.
- **S5.** A failed applied reload shows its load error together with the message, for the active, not active and unresolved invoice states.
- **S6.** An active invoice with a failed applied reload, in both settling orders, ends in the same view: the load error with the message (§5.2 item 3).
- **S7.** A refused apply whose applied reload finds a promotion: with the refresh pending, or failed, the message shows with the promotion. With no active invoice, it does not.
- **S8.** After settling with an active invoice, the invoice becomes void: the form comes back without the message. The same for a refused removal and Remove.
- **S9.** After settling with the message shown, a change of the invoice state ends it, and changing back does not return it.
- **S10.** A refused removal whose applied reload finds no promotion. With the refresh pending, the form is disabled, and the message shows once and not as the code field's error. With the refresh failed, the section is read-only and shows the message once.

### Real order page and Apollo (`laundry-promotion-stale-invoice.interaction.test.tsx`), fails first

The page loads a priced order with no invoice. The fake server then has an active invoice, and refuses.

- **R1.** Apply by code: exactly one more `InvoiceForOrder` request is sent. The section shows the hint with no form or list, and the Invoice section shows the invoice instead of Generate. This is the stale-tab scenario.
- **R2.** Removal: the same, with the promotion read-only and the confirmation closed.
- **R3.** The refresh fails: the message is still shown after everything has settled, with no form.
- **R4.** The refresh finds no active invoice: exactly one more `InvoiceForOrder` request is sent, the form is enabled and it still shows the message. On today's code, the request is what is missing.
- **R5.** The refresh fails after a refused removal: the message is still shown with the promotion after everything has settled, with no Remove.

R3 and R5 are the guards for P5. In R1, R2 and R4 a wrong baseline would go unnoticed.

### Characterization tests

These pin behavior that is already correct. For each, the break is made outside the committed change, the named tests must fail because of it, and the break is then reverted and never committed.

| ID | Pins | Behavior to break | Must fail |
| --- | --- | --- | --- |
| C1 | No refresh after: every other refusal reason, an unrecognized reason, a not-found failure, a network failure, a successful apply (by code), a successful removal, and a removal refused with `ORDER_HAS_NO_PROMOTION` | The section refreshes after every attempt, whatever its outcome | Every C1 case |
| C2 | On the real page, a refusal with `PROMOTION_CODE_UNKNOWN` sends no `InvoiceForOrder` request, and shows its message beside the code field | The same break as C1 | C2 |
| C3 | A removal refused by the trigger, with no active invoice and no promotion after the reloads: the form shows with no code field error and no message | After the reloads, a refused removal is treated like a refused apply, so its message stays with the form | C3, and U1's cell for it |
| C4 | After a refusal that is not the trigger, a failed applied reload releases the lock while the selectable reload is still pending, as today | Every attempt waits for all of its reloads | C4 |
| C5 | A new attempt clears the message as it starts: after a refresh that found no active invoice, a second apply is in flight and the first message is gone | Starting an attempt leaves the previous message in place | C5 |

All break runs come after Task 2's code. C1 and C2 mean nothing before the refresh exists.

## Tasks

M6 starts only after this plan is Accepted and the owner asks for it. Commits stay local. A push or a pull request needs its own approval, and goes through the configuration guard in the task contract.

### Task 0: Workspace — `docs/process`

1. Commit the Accepted specification and plan on `fix/292-promotion-refusal-invoice-refresh`.
2. Return the main checkout to `main`, then create the worktree `.worktrees/292` on that branch and install dependencies there.
3. Run the baseline: web lint, type-check and tests, all passing before any change.

If the main checkout holds changes that are not this slice's, stop and ask.

### Task 1: The message rule — `code` (§5.2 table)

1. Write U1 and see it fail.
2. Add the rule. U1 passes, and the existing `laundry-promotion` tests are unchanged.
3. Commit.

Nothing uses the rule yet, so the page is unchanged.

### Task 2: The refresh and the message — `code` (§5.1, §5.2)

One task, because a refresh without the message rules would make the form disappear with no explanation.

1. Write R1–R5 and S1–S10. Add the callback to the section tests' `mount`. See each fail for its own reason. A failure caused only by a missing prop or a type error does not count.
2. Implement P1–P6 in the section, and pass the callback from the page.
3. All of R1–R5, S1–S10 and U1 pass. Existing tests pass with no changed assertion.
4. Add C1–C5 and see them pass. Then make each break, record the failing output, and revert it.
5. Commit.

### Task 3: Documentation — `docs/process` (M9)

1. `apps/web/README.md` and `docs/features/laundry.md`: what the section does after this refusal, including the failed refresh.
2. `docs/superpowers/README.md`: add the specification to the Web console table with a link to this plan, and correct the plan count from the directory's contents.
3. Commit.

TDD does not apply. Verify that each statement matches the code and that every link resolves.

## Verification

Run on the final commit, from the worktree. Each is expected to pass with no errors:

- `pnpm --filter web lint`
- `pnpm --filter web exec tsc --noEmit`
- `pnpm --filter web test`
- `pnpm --filter web build`
- `pnpm --filter api lint` and `pnpm --filter api test`, which the merge preflight also needs. They include the existing tests of this refusal.
- `git diff --name-only a6c2263` lists only the files above, the specification and this plan.

**API e2e** is not run locally, because no API file changes and it needs a database. The existing refusal cases (`promotions.e2e-spec.ts`, rule 5 and removal check 3) run in the required `API e2e` check on the pull request.

**Browser and screen reader:** no manual check is planned. The specification does not require one, and states the screen-reader limit (§6).

**Pre-validation:** none claimed. Before planning, the web type-check and the existing laundry promotion, order page and promotion error tests (355) passed on `a6c2263`.

**M7:** application code changes, so a fresh independent reviewer on the most capable model is required (`CLAUDE.md`).

## Traceability

| Specification | Task | Tests |
| --- | --- | --- |
| §5.1 item 1 | 2 | S1, R1, R2 |
| §5.1 item 2 | 2 | S1, C1 |
| §5.1 item 3 | 2 | C1, C2 |
| §5.1 item 4 | 2 | R1, R2, R4 |
| §5.1 item 5 | 2 | S2, C4 |
| §5.2 table | 1, 2 | U1, S3–S5, S7, S10, R1–R5 |
| §5.2 item 1 | 2 | S2, S6, S10 |
| §5.2 item 2 | 2 | S4, S5, S10, R2, R5, C3 |
| §5.2 item 3 | 2 | S6 |
| §5.2 items 4, 5 | 2 | S8, S9, R3, R5, C5 |
| §5.3 item 1 | — | Existing API tests, unchanged |
| §5.3 items 2, 3 | 2 | C1, C2, C4 and the existing section tests, unchanged |
| §7.2 decision 1 | 2 | S1, S4, S8, S10, R2, R5, C3 |

## Risks

- **Timing (P5).** The most likely defect is ending the message on the refresh's own result. R3 and R5 exist to catch it.
- **The real-page test needs an answer for every query the page sends.** If one is missing, the test must fail loudly, not hang.
- **Parallel work.** Another worktree, `feat/43-laundry-reporting`, starts from the same commit. If it merges first, the merge preflight decides whether M7 carries over.

## Closeout inventory

Evidence archive: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/292/`.

| Resource | Created by this slice | Fate | Authorization |
| --- | --- | --- | --- |
| Worktree `.worktrees/292` | Not yet (Task 0) | Remove after the archive is verified | Automatic when every `CLAUDE.md` condition holds, otherwise ask. Asking is likely, because the web build leaves `.next/` and `next-env.d.ts`, which are not on the regenerable list |
| Local branch `fix/292-promotion-refusal-invoice-refresh` | Yes | Remove with `git branch -d` once the worktree is gone | Automatic |
| Remote branch of the same name | Not yet | Remove | Explicit approval naming the branch and its tip |
| Evidence `.superpowers/sdd/2026-12-29-promotion-refusal-invoice-refresh-plan/` in the worktree: failing-first and break-run output, and review records | Not yet | Archive with a `sha256sum` manifest | Automatic (local copy) |
| Scratch scripts `rev2.py`, `rev3.py`, `rev4.py`, `acc.py`, `acc4.py`, `planrev2.py` and `planacc.py` in `/tmp/claude-1000/s/601572976351/scratchpad/` | Yes | Remove | Its own named item at closeout |
| Databases, containers, images, volumes | None | — | — |

## M5 record

- **Round 1**, 2026-12-29, fresh independent reviewer, read-only, on revision 1 (SHA-256 `430d4f530adc74c887754360fa287c55123916be949d25c368b85465570c8e2b`): **Returned for Revision**. Three blockers, all in the test strategy; no hidden redesign and no specification gap. The reviewer tried the approach in a throwaway copy, and it worked with Apollo 3.14.1.
  1. R4 passed on today's code, and S3, part of S4 and part of S9 could. Fixed: R4 asserts the request, the S cases change the invoice state only through the callback, and the part of S9 is now C5.
  2. C3 survived its own break. Fixed: a new break for C3, and S10 covers the moment when the message exists.
  3. Two items lacked an adequate test: a removal's message when the promotion is gone, and the lock while an existing reload is still pending. Fixed: S10, and a further case in S2.
- The non-blocking notes are applied too: how P5 finds the refresh's result and which tests guard it, R5, and the rule's inputs.
- **Round 2**, 2026-12-29, same reviewer, read-only, re-read all of revision 2 (SHA-256 `023fd18e79cfb5cbbd811dcdece4103b3b5c06a31a2321c2f4a78855865b20af`, taken before the Status row, this entry and the `planacc.py` inventory name were added): **Accepted**, no plan blockers. In a throwaway copy, the planned S and R tests failed on today's code and passed on a prototype, and C1–C5 failed under their named breaks. U1, the full web suite, the web build and the API checks were not run.
- Notes for M6:
  1. Run at least S4 and S9 in both orders: the new invoice state rendered before the callback's promise resolves, and after. R3 and R5 catch a wrong baseline, but not a missing "only once it has rendered that result" check (P5).
  2. Use the remembered refresh result only for the message. The section's view must keep coming from the page's prop (§5.1 item 4). Say so in a code comment.
  3. In tests, await React's `act(...)` directly. Awaiting `act(...).then(...)` does not wait.
- This acceptance authorizes no implementation, commit, push or cleanup.

## M6 record (2026-12-29)

The owner approved M6 and M7 on 2026-12-29. Evidence files are in `.superpowers/sdd/2026-12-29-promotion-refusal-invoice-refresh-plan/` in the worktree, to be archived as the closeout inventory says.

| Task | Commit | Result |
| --- | --- | --- |
| 0. Workspace | `4ff3b82` | Baseline on that commit: web lint and type-check clean, 3,281 web tests passing |
| 1. Message rule | `a9d0b82` | U1 failed first in all 12 cells |
| 2. Refresh and message | `ba0a01e` | All 54 S cases and all 10 R cases (5, in two answer timings) failed first, because no refresh was requested. They pass now. No existing assertion was changed; `mount` in the section tests gained the new prop |
| 3. Documentation | `d839946` | Links checked. The plan count is now 103, every file in `plans/` |

**Characterization runs.** Each break was made in a throwaway copy outside the repository and never committed. An unbroken control copy passed.

| Test | Break | Failed because of it |
| --- | --- | --- |
| C1, C2 | Refresh after every attempt | All 22 C1 cases and both C2 cases; nothing else |
| C3 | A refused removal treated like a refused apply | C3 and U1's cell for it; nothing else |
| C4 | Every attempt waits for all reloads | C4; nothing else |
| C5 | A new attempt leaves the message in place | C5; nothing else |

**Two extra breaks for P5**, following the M5 notes. Using the state from before the refresh as the baseline fails R3 and R5, and many S cases. Skipping "only once it has rendered that result" fails 12 S cases, all with the state rendered after the promise resolves, and no R case, as the M5 reviewer predicted.

**One flaky test, fixed before the commit.** The page test first waited a fixed 60 ms, and one R2 case failed once under load. It now waits until every request is answered. It then passed 12 of 12 runs, six at a time, and its failing-first and break runs were repeated on the final version (`breaks/*-page-final.txt`).

**Final checks**, on the code of `ba0a01e` with the documentation of `d839946`:

| Check | Result |
| --- | --- |
| `pnpm --filter web lint`, `exec tsc --noEmit`, `build` | Passed |
| `pnpm --filter web test` | 3,384 passed |
| `pnpm --filter api lint` | Passed |
| `pnpm --filter api test` | 2,031 passed |
| API e2e, browser, screen reader | Not run (see Verification) |

**Closeout inventory update.** The worktree now exists. Also created in the same scratchpad: `breaks.py`, `bin/pnpm` (a wrapper that runs the pinned pnpm through Corepack) and the `breaks/` copies.

## M7 record (2026-12-29)

Independent review, as `CLAUDE.md` requires for application code. A fresh agent on the most capable model, which implemented none of this change, reviewed `main..d3266ad` read-only against the Accepted specification and plan. A summary is in `m7-review-summary.md` with the evidence.

**Decision: Approved for merge**, on `d3266ad`. No blocking findings.

- **Re-run by the reviewer:** web lint, type-check and all 3,384 web tests. It also made its own breaks, including releasing the lock early and returning the state from before the refresh, and the tests caught each one. Another 24 throwaway cases on the real page passed, also under React StrictMode.
- **Not re-run:** the web build, and API lint and unit tests, which rest on the M6 record.
- **Non-blocking observations, left open:**
  1. The real-page tests fail the refresh with a network error only. A GraphQL error also works, but no committed test covers it.
  2. Some other real-page combinations passed in the review and are not committed as tests.
  3. Clearing a message because it is no longer shown overlaps, in one case, with clearing it on a later change. It is harmless.

The commits after the approved head change this plan only.

| Gate | Result |
| --- | --- |
| M2–M3 | **Accepted** (specification revision 4) |
| M4–M5 | **Accepted** (plan revision 2) |
| M6 | **Complete** (`4ff3b82`..`d3266ad`) |
| M7 | **Approved for merge** (fresh independent reviewer) |
| M8 | **N/A** (nothing proposed) |
| M9 | **Complete** (Task 3 and these records) |
| M10 | **Accepted**, run at the owner's request (below). It is not required, because no workflow asset changed |

## M10 record (2026-12-29)

Run by the implementer at the owner's request. Process specification §2.12 does not require it for this slice.

```text
Decision: Accepted
Subject: workflow prompt library
Governing specification: docs/workflows/specs/agent-workflow-design.md

Asset inventory:
- M1: conventions/prompt-library.md, with reporting-conventions.md and configuration-change.md
- M2 to M10: one prompt each: specification, design-review, implementation-planning, plan-review,
  implementation-execution, code-review, refactoring, documentation-execution, workflow-validation
- README.md and specs/agent-workflow-design.md. No orphan assets

Blocking findings:
- None

Non-blocking observations:
- implementation-planning.md, "Outputs", gives a garbled plan path: "docs/ (or project-equivalent
  plans path)/". The file is installer-managed, so the fix belongs in the workflow package.

Gate: Workflow validated
```

- **Integrity:** all 27 assets in `workflow.yaml` match their recorded digests. This slice changes nothing under `docs/workflows/` or `.claude/`, nor `workflow.yaml` or `CLAUDE.md`.
- **References:** all 74 relative links in `docs/workflows/` resolve. Every prompt names its own stage, links the process specification, and has one question and one gate.
- **Gates:** each gate follows from the one before it. Both the process specification (§2.5) and the M6 prompt forbid M6 before M5 acceptance.
- **Executability:** this slice ran M2 to M9 from these assets.
- **Configuration changes:** not applicable. The slice has no configuration task.

## Amendment A1 (2026-12-29)

The owner asked for the open M7 observations and two known limits to be resolved in PR #297, before its merge. Production behavior changes, so this is an amendment and not a test-only follow-up (`CLAUDE.md`). The owner's request to do the work authorizes M6 for A1 once M5 accepts it.

Where A1 and the text above differ, A1 applies. In particular, it replaces the "Not in this plan" entries on the order's status and on focus and live regions, P4's "not finished yet" cells, P5's baseline and P6.

### Files (A1)

Only files this plan already lists: the rule, the section, their three test files, and the documentation. The page, `@clensy/ui`, the API and the message texts do not change.

### Planning decisions (A1)

- **A-P1. One lifetime for the message.** Until settled, the message is shown. Once settled, it is over at the first of: the table says no message; the order allows no promotion change (`isBillableLaundryOrder`); or the invoice state changes after A-P3's check. One expression decides both what is shown and when it is over, which removes the overlap M7 noted. "Over" is remembered, so the message cannot return. The rule loses its "not finished yet" cells.
- **A-P2. The announcement is separate from the visible text.** For the trigger, one screen-reader-only alert is rendered above the views, so a change of view does not recreate it. The visible message is ordinary text everywhere, including the code field and the list. Every other failure is announced as today.
- **A-P3. One check per trigger.** It runs after a render in which all of these hold: the attempt has settled; the confirmation is closed; the rendered invoice state is the refresh's result; and the rendered applied promotion, or its load error, is the applied reload's result, compared by the applied promotion's id, or by there being none. The section takes both results from the reload promises, for P5's reason. The check moves focus if §5.2 item 7 says so, and then allows a removal's alert.
- **A-P4. Focus first, then a removal's alert.** The alert is added in the render after the focus move, so that the reason is the later of the two. Which one a screen reader speaks in full is not known without a pass.
- **A-P5. Focus target.** The hint, the load error, "No promotion applied." or the promotion's name gets `tabIndex={-1}` and the focus ring that the invoice void hint uses.

### Tests (A1), fail first

**Changed assertions:** U1 loses its three "not finished yet" rows. S6 expects the message beside the hint until settled, where it expected none. The section tests' applied reload resolves with its result, as Apollo's does.

- **S11.** Until settled, the message is visible once beside the hint, for an apply and a removal, when the refresh finishes first with an active invoice.
- **S12.** Once settled with the message shown, each status that allows no promotion change ends it, after a refresh that found no active invoice and after one that failed. It does not return if the status changes back.
- **S13.** After a refused apply, by code and by selection, exactly one alert with the message is added over the whole attempt, for every settled cell of the table and both settling orders, except the cells in C13. It is there before any reload finishes, and it is the same element while the message lasts.
- **S14.** After a refused removal, there is no alert while the confirmation is open or before settling, while the message is visible. Then there is exactly one if the message is still shown, and none if not. This includes a promotion that disappears before settling.
- **S15.** Focus moves to the right target in every settled result where the action is gone: the hint, the load error, "No promotion applied." and the promotion's name. After an apply by code, an apply by selection and a removal, in both render orders. The target cannot be reached with the Tab key and has the focus ring.
- **R6.** On the real page, R1 and R2 also end with focus on the hint, and R3 and R5 on the promotion's state text.
- **R7.** On the real page, after a refresh that found no active invoice, cancelling the order in the Actions section ends the message.

### Characterization tests (A1)

The rules above for making, recording and reverting a break apply.

| ID | Pins | Behavior to break | Must fail |
| --- | --- | --- | --- |
| C6 | After a failed refresh, a status change that still allows a promotion change keeps the message (Priced to Processing) | Any status change ends the message | C6 |
| C7 | Focus on another element of the page is not taken | The check moves focus wherever it is | C7 |
| C8 | Where the action is still offered, focus is not moved | The check moves focus whether or not the action is offered | C8 |
| C9 | After the check, focus lost later is not moved: a later cancellation, and a click on an empty area | The check runs again after every render | C9 |
| C10 | Real page: a refresh answered with a **server error** (a GraphQL error) keeps the message with no form or Remove, for an apply and a removal (M7 observation 1) | A refresh answered with a server error counts as "no active invoice" for the page and the section | C10 |
| C11 | Real page, active invoice (M7 observation 2): with a failed applied reload, the load error and the message show | The message is never shown once there is an active invoice | C11 |
| C12 | Real page, active invoice (M7 observation 2): a refused apply that finds a promotion in effect, and a refused removal whose promotion is gone, each end read-only with the hint and no message | The message stays beside the hint | C12 |
| C13 | S13's assertions where today's alert already lasts, after an apply by code and by selection: no promotion and no active invoice, in both settling orders; and a promotion in effect and no active invoice, with the refresh finishing first | The alert is recreated when the refresh finishes | C13 (S13 as well) |

C8's break is judged on the apply cases, because closing the confirmation already returns focus to Remove. C6 to C9 mean nothing before Task 4's code. C10 to C13 pass on today's code. C11 and C12 say nothing about focus.

### Tasks (A1)

**Task 4: Message lifetime, announcement and focus — `code`** (specification §5.2 items 3, 4, 6, 7)

1. Commit the Accepted amendments.
2. Change the listed assertions, and write S11–S15, R6 and R7. See each fail for its own reason.
3. Implement A-P1 to A-P5. Everything passes, with no other changed assertion.
4. Add C6–C13 and see them pass. Make each break in a throwaway copy, record the failing output, and do not commit it. Re-run the breaks for C3 and C5, because Task 4 changes the code they cover.
5. Commit.

**Task 5: Documentation — `docs/process`** (M9). Update `apps/web/README.md` and `docs/features/laundry.md` for the changed behavior. TDD does not apply; check each statement against the code, and every link.

**Then:** the Verification section's commands on the final commit; M7 by a fresh independent reviewer, on the whole branch; the A1 records in this plan; an ordinary push to PR #297 behind the configuration guard; its description updated; and the four required checks.

**Screen reader:** a pass with Orca runs only if the owner authorizes it. Otherwise it is recorded as NOT RUN.

**M7's remaining note**, the garbled path in the planning prompt, is fixed in the workflow package's own repository, not here.

### Traceability (A1)

| Specification | Tests |
| --- | --- |
| §5.2 table | C11, C12 |
| §5.2 item 3 | S6, S11 |
| §5.2 item 4 | S9, S12, C6, R7 |
| §5.2 item 5 | S8, S9, S12 |
| §5.2 item 6 | S13, S14, C13 |
| §5.2 item 7 | S15, R6, C7, C8, C9 |
| §9, server error | C10 |

### Risks (A1)

- **The page may never render the reloads' results**, for example if another reload replaces them first. Then the check does not run: focus stays where it is, a removal's alert is not raised, and a later invoice change does not end the message. M5 found no way to reach this: the page lock is held until the reloads settle, and nothing else reloads these queries then.
- **jsdom is not a browser.** It does not prove what a screen reader says, or that the focus ring is visible.

### Closeout inventory (A1)

No new branch, worktree, database, container, image or volume in this repository. These files in `/tmp/claude-1000/s/601572976351/scratchpad/` were created by this slice. They are removed as part of the scratch-script item above:

- `pr-body.md`, `breaks.py`, `bin/pnpm` and the directory `breaks/` (throwaway copies; its `node_modules` entries are links and are not followed);
- `cf-att-schema-change.log`, `cf-b.log`, `cf-build.log`, `cf-lint.log`, `cf-project-orchestration.log`, `cf-repository-runtime.log`, `cf-test.log` and `cf-vpn-tools.log`.

A scratch file created during M6 or M7 is added here by name in the A1 records.

### M5 record (A1)

Same independent reviewer as revision 2.

- **Round 1: Returned for Revision**, on SHA-256 `e86150bb85a953e025b147273fb528e88db9f05a927f156fccaadf5f6913eec5`. Two findings, both fixed: six S13 cases already passed (now C13), and the inventory named scratch files by pattern. A throwaway prototype of A-P1 to A-P5 met the planned tests, and the check in A-P3 ran in every real-Apollo case tried.
- **Round 2: Accepted**, on SHA-256 `685a4dee26d66253952f0f497ef75e6c94870ccb4f771cbf18a6759ee89ae337`, with no findings. One note for closeout: remove `breaks/` without following its `node_modules` links, and before the worktree.

### M6 record (A1)

Tasks 4 and 5 are done, as planned. Output is in the evidence folder, as `a1-*`.

- **Fails first:** 135 cases failed on the code before A1, for the planned reasons: S6 (2), S11 (3), S12 (24), S13 (30), S14 (18), S15 (48), R6 (8), R7 (2). C10 to C13 passed on that code.
- **Breaks,** each in a throwaway copy: C3 and C5 to C13 each failed under their named break, and an unbroken control passed all 321 cases. Three extra breaks were also caught: announcing a removal at once (S14), using the invoice state from before the refresh as the baseline (S4, S5, S7, S9, S10), and not remembering that the message is over (S9, S12).
- **Beyond the listed assertions:** S2's "every button is disabled" now looks only at the section's own buttons, because the test page gained a button outside the section for C7.
- **Final checks:** web lint, type-check and build passed; 3,539 web tests passed (88 files). API lint passed; 2,031 API unit tests passed (126 suites).
- **Not run:** API e2e (it runs on the pull request), a browser, and a screen reader. What a screen reader says is **NOT RUN** unless the owner authorizes the Orca pass.
- **Scratch files created:** `a1-tests.py`, `a1-code.py`, `a1-chars.py`, `a1-breaks.py`, `a1-run.log`, `a1-static.log` and the directory `a1-copies/`, whose `node_modules` entries are links.

### M7 record (A1)

A fresh agent on the most capable model, which implemented none of this change, reviewed the whole branch, `a6c2263..fbba1b7`, read-only.

**Decision: Approved for merge**, on `fbba1b7`. No blocking findings.

- **Re-run by the reviewer:** web lint, type-check and all 3,539 web tests, and the three promotion test files again under React StrictMode. Five extra throwaway tests passed.
- **Not re-run:** the web build, and API lint and unit tests, which rest on the M6 record.
- **The three M7 observations on revision 2 are resolved:** C10; C11 and C12; and A-P1.
- **Non-blocking observations, left open:**
  1. No committed test covers a reloaded promotion that renders after its promise resolves. The reviewer's own tests showed that the guard for it (A-P3) is needed and works.
  2. S14 does not prove that a removal's alert waits for the confirmation to close, only that it waits for settling. S15 covers the closing indirectly.
  3. Three small notes on the code: the lock release is not in a `finally`, which real Apollo results cannot reach; one comment line is too long; and one ref is shared by two element types.

Commits after the approved head change this plan only.

| Gate (A1) | Result |
| --- | --- |
| M2–M3 | **Accepted** (specification Amendment A1) |
| M4–M5 | **Accepted** (plan Amendment A1) |
| M6 | **Complete** (`818177c`..`fbba1b7`) |
| M7 | **Approved for merge** (fresh independent reviewer) |
| M8 | **N/A** (nothing proposed) |
| M9 | **Complete** (Task 5 and these records) |
| M10 | **N/A** for A1 (no workflow asset changed); the record above stands |

### Screen reader check (A1, 2026-12-29)

Authorized by the owner, before the merge. It replaces "NOT RUN" above. Orca 45.0 and Google Chrome ran the production web build of the approved code, on the real order page. **Every API response was simulated in the browser**, so no container was rebuilt and no database was touched. Input was automated. NVDA, VoiceOver and JAWS were not tested. Output is in the evidence folder, under `orca/`.

| Case | What Orca spoke | Focus at the end |
| --- | --- | --- |
| Apply by code, active invoice | The message, **twice** within 0.2 s. The hint was **not** spoken, in any run | The hint |
| Apply by code, refresh fails | The message, **twice**; then "No promotion applied." in most runs | "No promotion applied." |
| Apply by code, no active invoice | The message, **twice** | The code field |
| Removal, active invoice | The hint, after the confirmation closed. Silent in one run | The hint |
| Removal, refresh fails | "Welcome", then the message once, after the confirmation closed | The promotion's name |

- **The double reading is not new.** The page raises one alert, as §5.2 item 6 requires. Orca then also speaks the focused code field's new description, which has the same text. An unknown code, whose path this slice does not change, is spoken twice in the same way. It affects every refusal shown at the code field (#40), so it is left as separate work.
- **The silent hint after an apply** loses no reason: the message has just been spoken.
- **Not covered:** apply by selection. In the first run the owner's other windows interfered, so the later runs used a separate display. One early run ended with focus on the page body in the "no active invoice" case. That was not seen again in the later runs, which included three with a probe for it.
