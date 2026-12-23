# Intake Dialog: Server Error Announced Once and Visible — Implementation Plan (M4, #281)

- **Status:** **Accepted**, revision 2, 2026-12-23 (M5 round 2, independent reviewer, no plan blockers), on SHA-256 `c37d78551b60f661911e4011d3f280f6515772aed87b9d7c5019a5231c53545e`, taken before this line and the round 2 section were filled in. This Accept opens none of the authorization gates. M5 round 1: **Returned for Revision** (revision 1, SHA-256 `629c5bf1a2804a15d3776e341d8a7ca80b72f07000d27df81b681584c6d30212`); findings and fixes are at the end.
- **Authorization boundary:** planning only. This plan, and an M5 Accept of it, authorize **no** code change, commit, push, PR, desktop session or evidence copy. Each needs the owner's explicit go-ahead (see "Authorization gates").
- **Implements:** `docs/superpowers/specs/2026-12-23-intake-server-error-focus-design.md`, Accepted, revision 2, reviewed SHA-256 `a8d6f4da2c048be2efc160b96d66ca4d5b093f46db5f590ae3600f43e3f16a8c`. "§" below means this spec. **If this plan and the spec disagree, the spec wins** and the plan is revised.
- **Relies on, unchanged:** #181's Orca pass spec §4 (checks C1, C3–C8), #272's spec §6.3 (dialog invariants), and the spec's other §8 documents.
- **Branch and worktree:** `fix/281-intake-server-error`, from `main` at `cbce273`, in `.worktrees/281-intake-server-error`.
- **Repository home:** once the owner approves, this file is copied to `docs/superpowers/plans/2026-12-23-intake-server-error-focus-plan.md`.
- **Pre-validation:** none claimed. In round 1 the M5 reviewer tried the approach in a throwaway copy, now deleted; that is review evidence, and it did not cover every command below.

## Goal

After the server rejects a field in the "New laundry order" dialog, show every field error, move focus to the first rejected field 100 ms later, and leave that field and its whole error visible.

## What is known, assumed and proposed

**Verified while planning**
- The spec file now hashes to `f12b1b53…`. Undoing only its Status and M3 rows, filled in after acceptance, gives exactly `a8d6f4da…`.
- The only code on this path is the end of `handleValid` in `create-laundry-order-dialog.tsx`: it calls `form.setError` for each field, then `setTimeout(() => focusField(first, values))`. `handleInvalid` (client validation) also calls `focusField`, synchronously.
- Closing hides the dialog without unmounting this component; reopening remounts it with a new `key`. An uncancelled timer looks its target up by id, so it could take focus in a **reopened** dialog.
- Every error the path can reach is a `<p>` whose id ends in `-error` and is listed in the target's `aria-describedby`.
- Chrome 154's `focus()` centres an off-screen control. On a throwaway page it scrolled 430 px where 380 was enough. Focusing and then scrolling the error into view therefore breaks §6.2 item 3.
- On the same page, focusing and then, in the same task, setting the smallest scroll measured from the position **before** focus gave 380 px. It also worked for a textarea, for a control above the view, and when nothing needed to scroll.
- #272 invariant 2.5 forbids `preventScroll` on a dialog textarea without an amendment. "Access notes" is a reachable textarea, so this plan does not use `preventScroll`.

**Assumed, and checked by a task**
- The errors and the state that starts the wait reach the page in the same React commit (Task 1 tests).
- Scrolling right after focus does not make Orca repeat the error. **Untested:** all earlier speech trials ran where nothing scrolled, so they are not evidence for this (Task 3).

**Proposed** (planning decisions, not product rules)
- **P1.** One production file, with no new module or export.
- **P2.** The wait starts in a layout effect, when the errors are committed to the page, and not when `setError` is called.
- **P3.** "By no more than is needed" is judged on the net scroll position the user sees. The target keeps #272's 4 px margin, which protects its focus ring. The error gets no margin: its own box must be inside the region, and an error already wholly inside causes no scroll.
- **P4.** A "control" is anything the user can focus with Tab or a press: button, link, field or a non-negative `tabindex`. The dialog panel (`tabindex="-1"`) is not one.
- **P5.** During the wait, focus landing on the target itself, or returning to the control that already had it (as after switching windows), is not a move to "another control" and does not drop the move.

## Constraints

**The change SHALL**
- show all errors before the wait starts, and move focus with a 100 ms timer, whatever the field, viewport or assistive technology (§6.1 items 1–2);
- drop the move, with no focus change and no scroll, if during the wait the dialog closes, the user submits again, or the user moves focus to another control (§6.1 item 3);
- still move focus if the user's own focus move happened during the request, or if focus is on something that is not a control (§6.1 items 4–5);
- scroll only `[data-dialog-scroll]`, once, instantly and by the least amount, with the target taking priority if both cannot fit (§6.2).

**The change SHALL NOT**
- add a live role, or change error text, names, descriptions, target choice or field order (§6.1 item 6, §6.3);
- touch client-side validation, failures that name no field, other dialogs, `packages/ui`, `packages/web`, the API or any dependency (§4).

## Files

- **Production, the only one:** `apps/web/components/laundry/create-laundry-order-dialog.tsx`. Changes to `handleSubmit`, `handleValid`, the wait effect, and a private helper beside `focusField`.
- **Tests:** `apps/web/lib/laundry-list-page.interaction.test.tsx`.
- **Docs:** `docs/superpowers/README.md` (one index line), the spec (already written, not committed) and this plan.
- **Read only:** `laundry-logistics-address-fields.tsx`, `form-dialog.tsx`, `modal.tsx`, `focus-reveal.ts`, `use-dialog-behavior.ts`.

## Approach

1. In `handleValid`, after all `setError` calls and in the same synchronous block, store `{ first, values }` in state in place of today's `setTimeout`.
2. A layout effect on that state and `open` starts one 100 ms timer (Task 1, with no cleanup or cancellation yet). Task 2 adds the document `focusin` listener and the cleanup that clears both, which covers closing and unmounting.
3. `handleSubmit` cancels a waiting move synchronously, before validation starts. A `focusin` on another control (P4, P5) cancels it too.
4. When the timer fires, find the target as `focusField` does today, with the submitted values, and focus it normally. In the same task, set the region's scroll to the smallest move from its position before focus that shows the target with its margin and the error's own box. Do nothing if the region does not overflow. If both cannot fit, put the target at the top edge. If no visible error describes the target, use the target alone.
5. `handleInvalid` keeps calling plain `focusField`, with no wait and no added scroll.

## Tasks, in order

Run commands in the worktree with `PATH=/home/rex/.nvm/versions/node/v20.20.0/bin:$PATH`.

**Task 0 — Baseline** (docs/process). Confirm the branch and base, run `pnpm install --offline --frozen-lockfile`, then the Task 1 commands on unchanged code. Expected: all pass. Stop and report if not.

**Task 1 — Wait, then focus** (code; §6.1 items 1, 2, 6; §6.3). Write T1 and T2 first and see them fail, then implement the wait alone. Then add T15–T17 and make their break runs. Change the helper `runFocusTimer` from 0 to 100 ms and correct its comment; no other existing assertion changes. Expected:
- `pnpm --filter web exec vitest run lib/laundry-list-page.interaction.test.tsx` passes;
- `pnpm --filter web exec tsc --noEmit` and `pnpm --filter web lint` exit 0.

**Task 2 — Drop cases, then visibility** (code; §6.1 items 3–5; §6.2). Write T3–T6 against Task 1's code and see them fail, then add cancellation and cleanup, then T11–T13 with their break runs. Next write T7–T10 and see them fail, then add the scroll step, then T14 and T18 with their break runs. Expected: Task 1's commands pass, then `pnpm test`, `pnpm lint` and `pnpm --filter web build` pass.

**Task 3 — Deciding Orca check** (docs/process; §9 item 3). Runs immediately after Task 2, ahead of every other browser check. **Any repeat stops the slice and goes to the owner.**

**Task 4 — Visibility in real Chrome** (docs/process; §9 item 2).

**Task 5 — Regression and recorded-only Orca checks** (docs/process; §9 items 4 and 5).

**Task 6 — Records** (docs/process). Add the README index line and this plan's results, with all limits disclosed. Then M7 by a fresh independent reviewer on the most capable model, as `CLAUDE.md` requires.

If the production file changes after Task 3, for example because of M7, repeat Tasks 3–5 on the new version. Record the file's git blob hash with every result.

## Automated tests

**Must fail before their code exists**
- **T1. Timing:** with the error already shown and described, focus has not moved at 99 ms and has at 100 ms. Cover the customer, fulfillment and leg-field cases.
- **T2. Several errors:** all are in the page while focus has still not moved at 99 ms; at 100 ms focus goes to the first in form order.
- **T3. Close, then reopen, within the wait:** the reopened dialog keeps its own initial focus.
- **T4. Submit again within the wait:** the old move never happens. Cover a resubmission still in flight, one stopped by client validation, and one rejected again, which gets its own full 100 ms.
- **T5. Move to another control within the wait:** focus stays there, nothing scrolls, and the errors stay. Cover a field, the Cancel button and the other radio, whose choice change clears its error as today.
- **T6. Move away and back within the wait:** still dropped.
- **T7. Order:** the scroll request comes after focus. (Layout values are stubbed in T7–T10, because the test DOM has no layout.)
- **T8. Amount:** exact scroll position for a target below, a target above, and an error alone out of view. The minimum is as P3 defines it.
- **T9. Both cannot fit:** the target is at the top edge.
- **T10. No visible error for the target** (saved address changed to typed during the request): with the target out of view, the region scrolls for the target alone, and nothing else scrolls.

**Characterization tests** (behavior that is already right). For each, M6 makes the named break outside the committed change, sees the named test fail, and does not commit the break. T15–T17 belong to Task 1; T11–T14 and T18 to Task 2.
- **T11. Focus moved during the request still ends at the target.** Break: a move during the request cancels.
- **T12. Focus on the panel, or lost to the page body, during the wait does not cancel.** Focus must start on a control, because focusing the panel when it already has focus fires no event. Break: any focus change, `focusin` or `focusout`, cancels.
- **T13. Window switch (P5): focus returning to the control that had it does not cancel, nor does focus on the target.** Break: any `focusin` on a control cancels.
- **T14. Client validation focuses at once and requests no scroll.** Break: it uses the 100 ms wait.
- **T15. A failure naming no field moves no focus after 100 ms.** Break: it moves focus to the first field.
- **T16. No field error has a live role.** Break: field errors get `role="alert"`.
- **T17. Both radios are invalid and described while the error shows; neither is after the choice changes** (existing test). Break: the error is not cleared on change.
- **T18. No scroll when the target and the whole error are already visible,** including an error less than 4 px from the region's edge. Breaks: the scroll step always moves to the error; the error gets the target's 4 px margin.
- **Existing tests** of the customer search announcements, and of radio names and descriptions, stay unchanged and passing.

## Browser checks

**Setup for Tasks 3–5:** a production build of the finished code, Chrome with every API response simulated in the test browser and no reachable API, and synthetic customer data. No real order is created. Record the commit or blob hash, the Chrome and Orca versions, and the measured viewport. If a request escapes the simulation, stop.

**Task 3, the deciding Orca check** (Orca 45.0 and Chrome, fulfillment error)
- Viewport 1280×600, or another size where the error is hidden until the dialog scrolls.
- At least **5 valid trials at normal speed** and at least **5 valid trials with 6× CPU slowdown**.
- A trial is valid when Orca speaks "Create order" just before the submission (§3).
- Each trial records the region's scroll position before and after, and that the error was outside the region before. A trial that did not scroll does not count toward the five, but is still reported.
- **Pass:** the error is spoken **exactly once in every valid trial**. A repeat, or silence, in any valid trial fails the check, whether or not that trial scrolled.
- Report every trial run, including invalid ones and why. No trial is dropped or rerun to replace a failure.

**Task 4, visibility** (3 runs each)
- Fulfillment error at **375×812, 375×667 and 1280×600**: the focused radio and the whole error are inside the region, with no manual scroll.
- **Leg field that must scroll:** the return-delivery fee error at 1280×600, starting from the top of the form. Its error must be outside the region before focus and wholly inside after.
- In every run, only the dialog's field region scrolls (the page, panel and content area stay put), and the distance is the minimum, as P3 defines it, within 1 px.
- Recorded, not deciding: the "Access notes" textarea, to observe the #272 correction.

**Task 5, regression** (pass conditions from the #181 pass spec §4)
- **C1:** each fulfillment radio is spoken by its title, with its description once.
- **C3:** both radios are exposed as invalid while the error shows.
- **C4:** after the choice changes, a fresh focus does not speak the error, and neither radio is invalid or described by it.
- **C5–C8:** "Searching…", "No customers match.", the "More customers match…" line and "Unable to search customers." are each spoken once.
- Recorded, not deciding: server-error speech for the customer field and for one leg field.

## Acceptance criteria

- **#281 criterion 1** (spoken once): Task 3 passes.
- **#281 criterion 2** (visible at the three sizes): Task 4 passes, including the leg field.
- **#281 criterion 3** (radio states): T17, C3 and C4 pass.
- **#281 criterion 4** (#181 behavior): C1 and C5–C8 pass, and the existing announcement tests are unchanged.
- **#281 criterion 5** (tests and records): T1–T18, `pnpm test`, `pnpm lint`, type-check and build pass, and Tasks 3–5 are recorded.
- The diff touches only the files listed above.

## Risks

- **Scrolling may bring the repeat back.** Mitigation: Task 3 runs first. The result goes to the owner; the delay is not tuned.
- **The fix depends on timing.** 100 ms is the timer's setting. A busy browser can deliver it later, and other machines or versions may still repeat. This is disclosed, not solved (§10).
- **The Orca run takes over the desktop.** Another active window invalidates trials. Orca also switches on the `toolkit-accessibility` setting, so record it first and restore it after.
- **A press on the target during the wait** does not drop the move (P5), so the scroll could move content under a held press. Rare; reported if seen, not solved here.
- **Earlier evidence is in a temporary folder** and may be lost before it is archived.
- **NVDA, VoiceOver and JAWS stay untested** (§10).

## Questions

- **For M5:** round 1 found P2, P4 and P5 faithful. P3 is corrected in this revision and needs confirming.
- **For the owner:** none blocks acceptance of this plan. The gates below are needed before work starts.

## Authorization gates

Each is separate, and none is implied by accepting this plan.
1. Copy this plan into the repository and commit it with the spec.
2. Implement Tasks 0–2 with local commits.
3. Use the desktop for Orca in Tasks 3 and 5, with the simulated-API guardrails above.
4. Copy evidence into the local ContextForge checkout. Committing or pushing ContextForge is separate again.
5. Push the branch and open a PR, behind the task's configuration guard.
6. Merge, and closeout.

## Closeout inventory

Archive location for all evidence: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/281/`, following ContextForge's evidence-archive convention.
- **Worktree** `.worktrees/281-intake-server-error`. Created by this slice: yes. Fate: remove after the archive is verified. Authorization: automatic when every `CLAUDE.md` condition holds, otherwise ask.
- **Local branch** `fix/281-intake-server-error`. Created: yes. Fate: remove with `git branch -d` after the worktree is gone. Authorization: automatic.
- **Remote branch** `fix/281-intake-server-error`. Created: not yet. Fate: remove. Authorization: explicit approval naming the branch and its tip.
- **Experiment evidence** `/tmp/claude-1000/s/251500024553/scratchpad/keep/` (`res.txt`, `speech.txt`, five `vis-*.txt`). Created: yes. Fate: archive, as early as gate 4 allows, then remove. Authorization: gate 4 for the copy; the removal is its own named item in the closeout approval request.
- **Task 3–5 evidence** `/tmp/claude-1000/s/251500024553/scratchpad/281-final/keep/` (redacted speech lines, measurements, screenshots). Created: not yet. Fate: archive, then remove. Authorization: gate 4 for the copy; the removal is its own named item at closeout.
- **Task 3–5 working files** `/tmp/claude-1000/s/251500024553/scratchpad/281-final/raw/` (raw Orca logs, browser profile, harness scripts). Created: not yet. Fate: **removed on 2026-12-23**, after M7 and an archive check. Authorization: the owner's named, one-time exception to the rule that evidence is committed and pushed before its source is removed, because the raw logs held text from other windows. If a later session has another scratchpad, the plan record names the new path.
- **Remediation evidence** `/tmp/claude-1000/s/251500024553/scratchpad/281-m7fix/` (`keep/`, `run/`, the build and server logs and the M7 report). Created: yes. Fate: `keep/` and the report are archived; remove at closeout. Authorization: its own named item at closeout.
- **Remediation raw files** `/tmp/claude-1000/s/251500024553/scratchpad/281-m7fix/raw/`. Created: yes. Fate: **removed on 2026-12-23**, after the second M7 and an archive check. Authorization: the owner's second named, one-time exception, for the same reason.
- **This draft** `/home/rex/.claude/plans/723230db-d19a-4328-a621-05ee4a772f85-drafts/plan-for-review.md`. Created: yes. Fate: keep.
- **Databases, containers, images, volumes:** none created or used.

## Traceability

- §6.1 items 1–2: Task 1; T1, T2; Task 3.
- §6.1 item 3: Task 2; T3–T6.
- §6.1 items 4–5: Task 2; T11–T13.
- §6.1 item 6: Task 1; T16.
- §6.2 items 1–5: Task 2; T7–T10, T18; Task 4.
- §6.3: T2, T17; Task 5.
- §4 exclusions: T14, T15; the file list.
- §9 items 1–5: automated tests; Task 4; Task 3; Task 5 (recorded only); Task 5 (regression).
- Deferred: nothing in the spec's scope.

## M5 round 1 findings and fixes

1. **P3 gave the error a 4 px margin the spec does not ask for,** so an error already visible could still cause a scroll. Fixed: the margin applies to the target only (P3, approach step 4, T8, T18, Task 4).
2. **Some tests would not have failed first, and T11–T17 had no task.** Fixed: T2 checks that focus has not moved at 99 ms; the no-scroll case is now characterization test T18; Task 1 has no cancellation or cleanup, so T3–T6 fail against it; T11–T18 and their break runs are assigned to tasks.

Also applied from the non-blocking notes: T12's starting focus and break, skipping the scroll when nothing overflows, the held-press risk, and names and authorizations in the closeout inventory.

## M5 round 2: Accepted, with notes for M6

None of these changes a task or a requirement.
- **T13:** test "focus on the target" separately from the window switch. Move from the target to the panel before 100 ms, or the test passes even when broken.
- **T12:** put focus on the control before the wait starts, because doing it during the wait cancels the move.
- **T14:** stub an overflowing layout, and also try a break that calls the scroll step.
- **Gate 3:** the request to the owner names the deletion of the raw Orca files. Keep them until M7 is finished, so the reviewer can check the extract.

## Execution record (M6), 2026-12-23

Authorized by the owner on 2026-12-23: Tasks 0–6 and M7, with local commits, simulated-API browser runs, Orca on the desktop, and a local evidence copy. Not authorized: push, PR, merge, deployment, ticket updates, or ContextForge commits.

**Code**
- Commits: `4394b8e` (Task 1), `9b7ad60` (Task 2, cancellation), `b7d03ca` (Task 2, visibility).
- Every check below ran on `b7d03ca`: `create-laundry-order-dialog.tsx` is blob `d2e6062baa8d7a8cf37ca89e0d26a90730c53dd0`, and the interaction test file is blob `63d1539ea883bff8ea62f3470dcd4dba72131b4e`.
- Versions: Orca 45.0, Google Chrome 154.0.8037.57, Node v20.20.0.

**Automated tests**
- Baseline on unchanged code: 53 of 53 in the target file; type-check and lint clean.
- Failed first, as planned: T1 (3 cases) and T2 on the old code; T3–T6 (8 cases) on Task 1's code; T7–T10 (7 cases) before the scroll step.
- Now: 82 of 82 in the target file. `pnpm test` (10 of 10 tasks; web 3093 tests), `pnpm lint` (6 of 6), the web type-check and the web build all pass.
- Break runs, none committed. Each made its named test fail: T11 (1 break), T12 (2), T13 (2), T14 (2), T15 (1), T16 (2), T17 (1), T18 (2).

**Task 3, the deciding Orca check: PASS**
- 1280×600, production build. 12 trials were fixed in advance and all are reported.
- Normal speed: 5 valid trials, error spoken once in each. Slowed 6×: 6 valid trials, once in each.
- In all 12 the error was wholly hidden before the move, the dialog scrolled, and the whole error was visible after.
- Trial A4 (normal speed) is invalid: Orca did not speak "Create order" before the submission, for a reason not found. It spoke the error once. It is not counted.
- In the trials' own window (16:24:46–16:25:57), Orca's raw log holds 12 announcements of the error for 12 submissions. Later ones in the same log come from the visibility runs made while Orca was still on.
- Three trials did not start at the top (A1 at 30 px, A6 and B4 at 6 px), because Orca had scrolled before the submission. All 12 ended at 74 px.

**Task 4, visibility: PASS, on the second set of runs**
- Three runs each, visible px of the error before and after: 375×812, 26 then 40 of 40; 375×667, 0 then 40 of 40; 1280×600, 0 then 20 of 20; return-delivery fee at 1280×600 from the top, 0 then 40 of 40. The control was whole, the scroll was exactly the minimum (14, 159, 54 and 700 px), and nothing else scrolled.
- "Access notes" (recorded only): 40 of 40 after a key press and after a mouse click, 3 runs each.
- **The first set was contaminated and is kept.** Orca was still running from Task 3. In one 1280×600 run the page behind the dialog scrolled 16 px, and in one "Access notes" run the region scrolled again and hid the error.
- **Cause:** Orca reads a page aloud after it loads and scrolls Chrome as it reads, and the test reloads the page seconds before each submission. In traced repeats, 7 of 108 runs had such a scroll with Orca running and 0 of 108 without. The dialog's own code scrolled once in each traced case, before the extra scroll. Orca's log shows none of its own scrolls between a submission and its measurement in Task 3.

- **Scrollbars:** these runs hide them. With scrollbars shown, as in Task 3 and for real users, the error at 1280×600 wraps to two lines (40 px) and the scroll is 74 px. It was wholly visible in Task 3's 12 trials.

**Task 5, regression: PASS**
- C1, C3, C4, C5, C6, C7 and C8 pass, 2 runs each. In C4 the error was not spoken during the change either.
- Recorded only, 3 valid trials each, spoken once in every one: the customer error (nothing needed to scroll) and the return-delivery fee error (the dialog scrolled).

**Limits**
- A user who submits while Orca is still reading the page aloud can have Orca scroll the error away again. This is Orca's behavior and is not changed here.
- The headed Orca runs reported no request outside the simulation, but that line was printed and not saved. The headless files do record it.
- The spec's §10 limits stand: the fix relies on timing, the rejection was simulated, and NVDA, VoiceOver and JAWS were not tested.

**Evidence:** `evidence/281/` in the clensy-platform folder of the owner's ContextForge checkout, batches `20261223-focus-experiment`, `20261223-m6-verification` and `20261223-m7-review`. Not yet committed there, so no commit can be cited.

## M7 code review, 2026-12-23 (superseded)

Covers `b743a17` only. The current outcome is "Second M7 review" below.

- **Verdict: Approved for merge**, on `b743a17`, by a fresh independent reviewer who wrote none of the spec, plan, code or evidence. No blockers. The approval authorizes no push, PR or merge.
- The reviewer reran the target tests, web type-check, lint and build, repeated Task 4 on a separate build, made 25 mutations, and checked the Orca results against the raw logs.
- **Fixed after the review, records only:** the archive index now marks the redacted extracts and the withheld raw logs, and the wording above names the log window, the starting positions, the scrollbar difference and the unsaved line.
- **Open, none a defect:**
  - Four mutations survive the tests: removing the `open` guard, removing the "region does not overflow" return, `useEffect` instead of `useLayoutEffect`, and not cancelling inside the timer. No test uses fractional pixels.
  - `rejection` is never cleared. This is safe because the page remounts the dialog on each opening; a caller that reopened it without remounting could get a stale focus move.
  - The scroll step does not adjust for CSS `zoom`, which the app does not use.
- **Self-review** of the docs-only commit that adds this section: it changes this file alone, and the code blobs are the ones reviewed.

## Gate outcomes: M8 to M10, 2026-12-23 (superseded)

Covers `db94870` only. The current outcomes are at the end.

### M8: N/A

- **Scope considered:** the code this slice added to `create-laundry-order-dialog.tsx`. M7 is Approved for merge.
- **Reason:** no refactor is worth its risk. The helpers are short, private and used once or twice, and `findFieldControl` already removes the only duplication. Moving them to their own module would change the reviewed file, and so need a new M7 and new Orca and browser runs.
- M7's open test gaps are not refactoring. They would be a test-only follow-up.
- Behavior changes: none. Verification: not run, because nothing changed.

### M9: Complete

- **Scope:** `apps/web/README.md`, `docs/superpowers/README.md` and this plan.
- **Content:** the web README's intake "Form" note now gives the 100 ms wait, the scroll and the cases that drop the move. It also drops the list "customer, then fulfillment", which had been incomplete since #42. Cause: spec §6.1 and §6.2. The index line was added in M6. The closeout inventory records the raw files' removal.
- **Editorial changes:** none.
- **Not updated:** `docs/history/shipped-slices.md`, because web slices are recorded in the web README and the plans. The project has no changelog or roadmap.
- **Checks:** relative links, headings, status fields, terms and duplicates in the edited files.
- **Observation, not fixed:** the same README note says the form uses `clensyResolver`. The dialog has had its own resolver since before this slice.
- **Self-review**, as the repository allows for docs-only changes. No code changed after `b743a17`, the commit M7 approved.

### M10: Accepted

This slice changes no workflow asset, so M10 is not required (process spec §2.12). The owner asked for it.

- **Subject:** the installed workflow library, generic 1.6.0 and claude 0.3.0, against `docs/workflows/specs/agent-workflow-design.md` §2.10.
- **Inventory:** all 27 assets listed in `workflow.yaml` match their recorded digests, and no unlisted file is under `docs/workflows/`. Nine prompts map to M2–M10 and each names its stage and the governing contract; `prompt-library.md` is M1. No relative link is broken.
- **Checklist:** every stage has an output, an owner and an asset. Responsibilities do not overlap, every gate can be reached, and M6's dependence on M5 is stated in the process spec and followed here (`5933340` precedes `4394b8e`). M3 and M5 each returned the work once before accepting it. There is no configuration task.
- **Blocking findings:** none.
- **Observations:**
  1. Recording an acceptance inside a document changes its hash, so the accepted hash never matches the committed file. The workflow does not say how to cite this; here both hashes were given.
  2. The evidence-archive convention that governed this task is not in the installed library. It forbids removing evidence before a push, which conflicted with this plan's cleanup of private logs and needed an owner exception.
  3. The M6 and M7 handoffs used the owner's report format, not the Slice Completion Report table. The table given at M8–M10 covers all gates.

## M7 remediation, 2026-12-23

The owner asked to resolve M7's test gaps, the uncleared `rejection` and the README's `clensyResolver` observation. #281 has not shipped, so this is remediation within the accepted scope and not a shipped-slice follow-up. No requirement changes: spec §6.1 item 3 already drops the move when the dialog closes.

**The M7 approval and the M8 to M10 outcomes above cover `b743a17` only.** They do not cover the code below; the last two sections do.

- **Fix** (`daa8636`, dialog blob `6b0e1f0`): each rejection is handled once. Before, a dialog reopened without a new `key` repeated the last focus move. The page rebuilds the dialog on every opening, so users did not see it.
- **Tests:** T19 (reopened after the move, and after closing during the wait) and T20 (rejected while closed) failed first, 3 failures. T21 to T24 lock existing behavior.

| Break | Caught by |
| --- | --- |
| Rejection not marked as handled | T19 (2 cases), T20 |
| `open` guard removed | T20 |
| "Region does not overflow" return removed | T21 |
| Rounding changed, below and above | T22, one case each |
| Not cancelling inside the timer | T23 |
| `useEffect` instead of `useLayoutEffect` | T24 |

- **README** (`0293f6c`): names the form's real resolver.
- **Checks:** 90 of 90 in the target file, `pnpm test` (web 3101), `pnpm lint`, the web type-check and the web build pass.
- **Task 4 repeated, PASS:** the four M6 cases and "Access notes" by key and by click, 3 runs each, with the same visibility and scroll distances. Orca was off, and no request left the simulation.
- **Task 3 repeated, PASS:** Orca 45.0, Chrome 154.0.8037.57, 1280×600, the same 12 trials fixed in advance. All 12 were valid (6 normal, 6 slowed 6×). In each, the error was spoken once, was wholly hidden before and wholly visible after, and the dialog ended at 74 px. Trial A5 started at 6 px, the others at 0.
- **Task 5, first set: not a pass.** The desktop was in use, and Orca's log shows another window in front during every run marked invalid. The five failures are all missing speech; none is a repeat.

| Check | Run 1 | Run 2 |
| --- | --- | --- |
| C1 | Invalid, silent | Pass |
| C3 | Invalid, though the tree was right | Invalid, though the tree was right |
| C4 | Invalid, silent | Invalid, silent |
| C5 | Invalid, though spoken once | Invalid, silent |
| C6 | Pass | Invalid, though spoken once |
| C7 | Invalid, silent | Pass |
| C8 | Pass | Pass |

- **Task 5, second set: PASS, and deciding.** The owner approved one repeat, deciding only if the test window stayed in front. It ran once with no retries, on an idle desktop. C1 and C3 to C8 passed, 2 runs each, with the test window in front from the first check to the last.
- **Recorded only.** First set: customer error spoken once in 2 trials, and one invalid, silent trial with another window in front; fee error spoken once in 3 of 3, though another window came to the front about a second before the third trial ended. Second set: both spoken once in 3 of 3. In the second set another window was in front for about a second between the test browsers, outside the trials.
- **Evidence:** batch `20261223-m7-remediation-2` in the same archive. It replaces `20261223-m7-remediation`, whose bundle lacked its inner manifest. The break runs for the `open` guard and `useEffect` are saved there. The other breaks in the table were run and read, but their output was not saved.

## Second M7 review, 2026-12-23

- **Verdict: Approved for merge**, on `0272cfe`, by a fresh independent reviewer who wrote none of the spec, plan, code or evidence. No blockers. The approval authorizes no push, PR or merge.
- The reviewer ran the tests, lint, type-check and build without caches, repeated Task 4 on a separate build, made 26 mutations, ran T24 28 times without a failure, and checked all three raw Orca logs. They judged it sound to let the second regression set decide.
- **Fixed after the review, records only:** two first-set results that were stated too well, the missing inner manifest, the closeout inventory and the headings of the superseded sections.
- **Open, none a defect:**
  - One mutation survives: `Math.ceil` instead of `Math.floor` where the field and its error do not both fit. At worst the field would be cut by less than 1 px.
  - The Orca harness keeps any line with a common word such as "Customer" or "fee". The reviewer read every kept file and found no other window's text.
  - The harness does not record which window is in front; that comes from Orca's log.
  - The scroll step still does not adjust for CSS `zoom`, which the app does not use.

## Gate outcomes for the current code: M8 to M10, 2026-12-23

- **M8: N/A.** The remediation adds one ref and two lines, with nothing to simplify. A refactor would change the reviewed code and need new Orca runs and a new M7. Nothing changed, so nothing was rerun.
- **M9: Complete.** Scope: `apps/web/README.md`, `docs/superpowers/README.md` and this plan. The web README names the form's real resolver (`0293f6c`), and its account of the focus move still holds. The reviewer checked it against the code. The once-per-rejection rule is internal, so it is not described there.
- **M10: Accepted**, at the owner's request; this slice changes no workflow asset. All 27 installed assets still match their digests, with none unlisted. M6 followed the accepted plan's rule to repeat Tasks 3 to 5 after a code change, and M7 was repeated by a new reviewer. No blocking findings. The three observations recorded earlier still stand.
- **Self-review** of the docs-only commit that adds these sections: it changes this file alone. No code changed after `0272cfe`.
