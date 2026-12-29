# Promotion Refusal: Refresh the Order's Invoice State — Implementation Plan

| Field | Value |
| --- | --- |
| Status | **Accepted (revision 2)**, 2026-12-29 (M5 round 2). M6 starts only when the owner asks for it |
| Tracking issue | [#292](https://github.com/rexescario-dev/clensy-platform/issues/292) |
| Implements | [Specification](../specs/2026-12-29-promotion-refusal-invoice-refresh-design.md), **Accepted (revision 4)**, SHA-256 `d36c3cb6ddeb5e2f4043bbc41688940041a0557199dc03bddce7457e7e98b7df` |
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
