# Intake Dialog: Server Error Announced Once and Visible — Design

| Field | Value |
| --- | --- |
| Status | **Accepted (revision 2)**, 2026-12-23 (M3 round 2) |
| M3 decision | Round 1, 2026-12-23: **Returned for Revision** by an independent reviewer, on SHA-256 `f0e3fda1dec70fdec568e9f894e80d95a952462785710751e9e316fefef14f78`. Two blocking findings, resolved in §12. Round 2, 2026-12-23: **Accepted** by the same reviewer, on SHA-256 `a8d6f4da2c048be2efc160b96d66ca4d5b093f46db5f590ae3600f43e3f16a8c`, taken before this row and the Status row were filled in. No design blockers. Non-blocking notes carried to M4: (1) the 1280×800 size of the speech trials (§3) comes from the test setup, not the retained files; (2) in §6.2 item 4, the 500 ms runs from the end of the press, as #272 defines it; (3) run the deciding Orca check (§9 item 3) as early as possible |
| Date | 2026-12-23 |
| Document kind | Architecture RFC. It defines how one dialog behaves after a server rejection |
| Tracking issue | [#281](https://github.com/rexescario-dev/clensy-platform/issues/281), follow-up to [#181](https://github.com/rexescario-dev/clensy-platform/issues/181), parent [#154](https://github.com/rexescario-dev/clensy-platform/issues/154) |
| Depends on | See §8 |
| Followed by | Implementation plan (M4) |
| Owner decisions (2026-12-23) | The scope is the intake dialog's server-rejection focus path, and nothing wider. A throwaway Orca and Chrome experiment was authorized and run (§3). Implementation needs a separate approval |

## 1. Primary question and thesis

**Question:** When the server rejects a field in the "New laundry order" dialog, when does focus move to that field, and what must be on screen when it has moved?

**Thesis:** Focus moves a short, fixed time after the error is shown, not in the next task. The dialog then scrolls so that the error is visible together with the focused control. #181's pattern (focus plus description, no live role) stays.

## 2. Problem

After a server rejection, the dialog sets the field errors and moves focus in the next task. Two things follow.

- **A. The error is often spoken twice.** Orca reads the control with its new description when focus lands. It then handles the "description changed" event for the same control, which is now focused, and reads the description again.
- **B. The error can be off screen.** The browser scrolls the focused control into view, but not the error, which sits below it. In a short dialog the error stays outside the scroll region.

## 3. Evidence

Experiment of 2026-12-23 on `main` at `cbce273`, with Orca 45.0 and Google Chrome 154. It used a throwaway production build, with every API response simulated in the test browser and synthetic customer data. Only the fulfillment error was tested.

**Speech.** The number of times Orca was sent the error text, per valid trial. "Slowed" is Chrome's 6× CPU throttling.

| Focus moves after | Normal speed | Slowed | Spoken once |
| --- | --- | --- | --- |
| 0 ms (today) | 1, 2, 2, 2, 2, 2 | 2, 2, 2, 2, 2 | 1 of 11 |
| Two animation frames | 1, 1 | 2 | 2 of 3 |
| 50 ms | 1, 1, 1 | 1, 1, 1 | 6 of 6 |
| 100 ms | 1 in all 6 | 1 in all 5 | 11 of 11 |
| 250 ms | 1 in all 6 | 1 in all 5 | 11 of 11 |
| 500 ms | 1, 1 | 1 | 3 of 3 |

- A trial is valid when Orca spoke the "Create order" button just before the submission, which shows that it was following the test window. One 50 ms trial failed this rule and is not counted. It spoke the error once.
- Three earlier batches ran before the rule was in place and are not counted. Their files were deleted, so what follows about them cannot be checked. In one, another desktop window was active and Orca said nothing about the dialog. In the other two, wherever Orca did speak the error, 0 ms gave it twice and every later focus gave it once.
- **Speech while the dialog scrolls was not tested.** Every speech trial ran at 1280×800, where the dialog does not overflow. Eight of the 100 ms trials and eight of the 250 ms trials had the scroll step switched on, but nothing could scroll.

**Visibility.** Headless Chrome, three runs each at 0 ms and at 250 ms, all with the same result. Values are visible px of the error's height.

| Viewport | Focus only | Focus, then scroll the error into view |
| --- | --- | --- |
| 1280×800 | 20 of 20 | 20 of 20 |
| 375×900 | 40 of 40 | 40 of 40 |
| 375×812 | 26 of 40 | 40 of 40 |
| 375×667 | 0 of 40 | 40 of 40 |
| 1280×600 | 0 of 20 | 20 of 20 |

The focused radio stayed fully visible in every run. #281 records 6 of 40 px at 375×812; the synthetic customer's shorter details left more room.

## 4. Scope

**In scope (normative):** the intake dialog's focus move after a server rejection that names at least one of its fields, for every field that move can reach: the customer, the two choices and the logistics leg fields.

**Goals:** the error is spoken once and is visible when focus reaches its field.

**Non-goals (out of scope):**
- focus after client-side validation, which stays immediate;
- failures that name no field, which keep the dialog alert and do not move focus;
- every other dialog, and any change to `@clensy/ui`;
- a change to error text, field names, descriptions or live regions;
- Orca reading a description twice when the user changes a choice (seen in #181's pass), which has no server rejection.

## 5. Terminology

- **Target:** the control that receives focus: the first rejected field in form order, resolved as today.
- **Its error:** the visible error text that describes the target.
- **Shown:** the errors are in the page, and the target has the invalid state and description the form gives it for its error.
- **The wait:** the period from the moment the errors are shown until focus moves.
- **Scroll region:** the dialog's scrolling field area, as defined in the #272 specification §6.

## 6. Contract

### 6.1 Announced once

1. After a rejection, all field errors **MUST** be shown first. Focus **MUST** move to the target **100 ms** later.
2. The wait **MUST NOT** depend on the field, the viewport or whether a screen reader is running. The page cannot detect one.
3. The focus move **MUST** be dropped, with no focus change and no scroll, if **during the wait**:
   - the dialog closes;
   - the user submits again; or
   - the user moves focus to another control. The errors then stay shown.
4. Only the wait counts. If the user moved focus while the request was still running, focus moves to the target anyway, as it does today.
5. Focus on something that is not a control does not drop the move. Examples are the dialog panel, after a press on empty space, and focus lost because the submit button was disabled during the request.
6. Field errors **MUST NOT** gain a live role.

### 6.2 Visible

1. When focus has moved, the target and the whole of its error **MUST** be visible in the scroll region, without scrolling by the user.
2. If both cannot fit in the region, the target takes priority: it stays visible as #272 invariant 2 requires, with as much of the error as fits.
3. Only the scroll region may scroll, by no more than is needed, and instantly. If both are already visible, nothing scrolls.
4. Item 1 applies once, when focus moves. It does not hold the position against later scrolling by the user, or against the #272 textarea correction (invariant 2.2). That correction can run up to 500 ms after a click and may scroll a little further to show the textarea.
5. If no visible error describes the target, only the target must be visible. This can happen when the user changes the form during the request, for example from a saved to a typed address.

### 6.3 Unchanged

1. Which field is the target, and the order in which fields are considered.
2. While the fulfillment error shows, both radios are invalid and described by it. After the choice changes, neither is.
3. Radio names and descriptions, and the customer search announcements, as recorded for #181.

## 7. Rationale

| Approach | Trade-off | Decision |
| --- | --- | --- |
| A. Move focus 100 ms after the errors show, then scroll the error into view | Small change in one dialog, supported by §3. Relies on timing, so it lowers the chance of a repeat and cannot rule it out | **Proposed** |
| B. Announce through a live region and leave the description out | Reverses #181's accepted decision. The error would no longer be read when the user returns to the field | Not proposed |
| C. Accept the repeat and fix only visibility | No timing dependency, but #281's first criterion stays unmet though a fix is available | Not proposed |

- **Why 100 ms.** It is double the shortest wait that gave no repeats, and it held on a slowed CPU. 250 ms did no better, and lengthens the time in which the user can act before focus moves. Two animation frames gave a repeat in the only slowed trial.
- **Why every rejected field.** They share one focus path and the same description pattern, so the same cause is expected. Only the fulfillment field has speech evidence.
- **Why not the shared dialog.** #272 invariant 2.1 allows no scripting for ordinary controls in the shared components. It guarantees that the focused control is visible, and says nothing about its error.

## 8. Relationships

| Document | Relationship |
| --- | --- |
| [Laundry Orders & Lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) §8.4.4 | **Relies on**, unchanged: the intake dialog |
| [Laundry logistics](2026-12-11-laundry-logistics-design.md) §4.13 | **Relies on**, unchanged: the leg fields |
| [Error contracts and dialog height](2026-12-11-error-contracts-dialog-height-design.md) §6.3 | **Relies on**, unchanged: the focused control is visible and the shared components are not modified |
| [Orca accessibility pass](2026-12-23-intake-orca-accessibility-pass-design.md) §4 | **Relies on**, unchanged: checks C1 and C3–C8, reused in §9 |
| [Intake Screen-Reader Polish plan](../plans/2026-10-16-intake-screen-reader-polish-plan.md) | **Constrains** planning decision (d) only: focus moves 100 ms after the errors show, not in the next task. Owner decision 1 (focus plus description, no live role) stands |

## 9. Required verification

1. **Automated:** focus does not move before the wait and does move after it; each case in §6.1 item 3 drops the move, and those in items 4 and 5 do not; the error is asked to be shown after focus; §6.3 still holds. The test DOM has no layout, so it cannot prove §6.2.
2. **Real browser:** §6.2 for the fulfillment error at 375×812, 375×667 and 1280×600, and for one leg field's error at a size where the dialog must scroll to show it.
3. **Orca 45.0 and Chrome, on the finished code:** the fulfillment error, at least five valid trials (§3) at normal speed and five slowed, spoken once in every trial. The window **MUST** be short enough that the error is hidden until the dialog scrolls (for example 1280×600), and each trial records that it scrolled. One repeat fails the check and goes to the owner.
4. **Orca, recorded but not deciding:** the customer field's server error, and one leg field's.
5. **Regression:** #181's checks C1 and C3–C8.

## 10. Known limits

- The cause of A is inferred from the order of events in Orca's log and from the effect of the wait. It was not traced inside Chrome.
- Whether scrolling right after focus makes Orca repeat the error is unknown until §9 item 3 is run.
- A slower machine, or another Orca or Chrome version, may still repeat the error.
- NVDA, VoiceOver and JAWS were not tested.
- The rejection was simulated. The form cannot produce it.

## 11. Acceptance criteria for this specification

It may move to Accepted when M3 finds that:

1. each #281 acceptance criterion maps to a contract item and a verification item;
2. the 100 ms value and the scope are supported by the stated evidence, with its limits disclosed;
3. it contradicts neither #181's owner decisions nor #272's invariants;
4. M4 can plan without inventing behavior.

## 12. M3 round 1 findings and resolutions

| # | Finding | Resolution |
| --- | --- | --- |
| 1 | §6.1 did not say from when a user's own focus move cancels the dialog's | "The wait" is defined in §5. Only moves during it count; a move during the request keeps today's behavior; the panel is not a control (§6.1 items 3–5) |
| 2 | "Scrolling added no speech" was not supported, and the deciding Orca check named no window that scrolls | The claim is withdrawn and the gap stated (§3, §10). §9 item 3 now requires a window that scrolls, and a record that it did |

The non-blocking notes are also applied: targets with no visible error, the textarea correction, the deleted batches, the pass specification as a dependency, a leg field in the browser check, the goals labels, and the single slowed two-frame trial.
