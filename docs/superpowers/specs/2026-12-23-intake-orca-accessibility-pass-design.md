# Intake Dialog Manual Accessibility Pass with Orca — Design

| Field | Value |
| --- | --- |
| Status | **Accepted (revision 2)**, 2026-12-23 (M3 round 2). |
| M3 decision | Round 1, 2026-12-23: **Returned for Revision** by an independent reviewer, on SHA-256 `f97a5f52cc770b66ad891b17b363675e05993c845e7812ca05a822c1c112869e`. Three blocking findings, resolved in §11. Round 2, 2026-12-23: **Accepted** by the same reviewer, on SHA-256 `89a731d91c9150b01476b0e6b64ec6552a58661a4dc368b373434ea6ee6829cd`, taken before this row and the Status row were filled in. No design blockers. Non-blocking notes carried to execution: (1) in C4, an error still shown once the form has settled is a FAIL; (2) the list-shaped error in §5 item 3 is confirmed only by the `createCustomer` fixture in `packages/validation`, not by the API e2e tests, so the record calls the `fulfillmentType` response the same shape, not a captured one; (3) §8 row A's "every criterion" means every criterion a pass can judge; (4) redact customer details from the speech log and screenshots; (5) choose the browser before the pass. |
| Date | 2026-12-23 |
| Document kind | Process specification. It defines how #181's outstanding manual checks are run, judged and recorded. It changes no product behavior. |
| Tracking issue | [#181](https://github.com/rexescario-dev/clensy-platform/issues/181), parent [#154](https://github.com/rexescario-dev/clensy-platform/issues/154). |
| Depends on | **Relies upon, unchanged:** [Laundry Orders & Lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) §8.4.4 and Amendment #182 §9.5 (what the intake dialog shows). **Constrains:** the Accepted [Intake Screen-Reader Polish plan](../plans/2026-10-16-intake-screen-reader-polish-plan.md), planning decision (h) and Task 4 Step 3 only: §4 replaces the named screen readers; adds the server error as a manual check, which Step 3 item 4 had left to jsdom; and leaves out Step 3's services-editor visual check, which stays NOT RUN. The rest of that plan, and its shipped code (PR [#190](https://github.com/rexescario-dev/clensy-platform/pull/190)), stands. |
| Followed by | None. |
| Owner decisions (2026-12-23) | Orca 45.0 replaces NVDA or VoiceOver. The local web and API containers are rebuilt, and pending migrations are applied to the local `clensy` database only. No commit, push, PR, merge, deployment, ticket update or issue closure. No implementation. A defect stops the pass and is reported as new work. The evidence and the proposed record are shown before the record is written; the closeout is shown separately. The owner then asked for M2 and M3. |
| Slice type | Docs-only. No live setting outside the repository is changed permanently (§5 item 6). |

## 1. Primary question and thesis

**Question:** What must be observed, with which tool and under which conditions, before #181's screen-reader and visual criteria can be called met?

**Thesis:** One supervised pass of the real dialog on current `main`, with Orca speaking and its output logged, can decide what #181's first three acceptance criteria ask to be spoken, **for Orca**. The invalid state is judged as an exposed state, because Orca 45.0 does not speak it on radio buttons. The fourth criterion rests on evidence already merged, plus a check of the current appearance. States the local data or UI cannot reach are produced by altering the response inside the browser, and are labelled as simulated. The record claims nothing about NVDA, VoiceOver or JAWS.

### 1.1 Background (verified on `main` at `b39545a`)

- The three fixes merged on 2026-10-16. The plan recorded the browser check and the screen-reader pass **NOT RUN**, and kept #181 open for them.
- The dialog has since gained an intake-method radio group, logistics fields (#42), a search hint and a selected-customer line (#182), and a scrolling, height-capped body (#272).
- The local database has 5 customers. "More customers match…" needs more matches than the 20-result page, so real data cannot produce it.
- **Orca 45.0 does not speak an invalid state on a radio button.** Its radio-button speech format (`orca/formatting.py`, `Atspi.Role.RADIO_BUTTON`) has no `invalid` part; those for check boxes and text entries do. Correct markup therefore produces no spoken "invalid" here.
- The fulfillment error clears asynchronously after the choice changes, because the form validates asynchronously. Orca may read the newly focused radio before the error is gone.
- A server `fulfillmentType` error cannot be produced from the UI: a radio is always checked.

## 2. Scope

**In scope (normative):** the "New laundry order" dialog on `/app/laundry`: the fulfillment radio group, its server error, the customer search messages, and the dialog's appearance at 1280 px and 375 px.

**Informative:** the intake-method radio group and the customer field's own error use the same patterns. What Orca says there may be noted as an observation. It does not decide the pass.

**Out of scope:** any other screen reader; the services editor, which shares the combobox (its earlier visual check stays NOT RUN and the record says so); code, copy or test changes; announcing result counts; new customer, order or other business data.

## 3. Terminology

- **Spoken:** the text appears in Orca's log of what it sends to speech. The log decides, not what the operator heard; speech cut off by a later key press still counts as spoken once.
- **Observed:** spoken during this pass, against the unaltered local API.
- **Observed (simulated response):** spoken, with the API's response replaced or blocked inside the test browser. The application code is unaltered.
- **Announced once:** the text appears in one utterance per triggering change. The same text read again after a new user action (re-focus, reopening the list, a new search) is not a duplicate.
- **Exposed:** present in the accessibility tree the browser gives to Orca (AT-SPI), read during the pass.
- **Tool limitation:** Orca cannot speak a correctly exposed state or text. It is established by both the exposed value and Orca's own source or documentation, never by silence alone.

## 4. Checks

| # | Condition | Pass when | Source |
| --- | --- | --- | --- |
| C1 | Focus enters the fulfillment group, then moves to the other option | Orca speaks each radio's name as its title only, and its description once. The group's own text ("Fulfillment", "This choice is fixed at intake.") may also be spoken on entry; it is not part of the name | #181 criterion 2 |
| C2 | The create request is answered with an error naming only `fulfillmentType` (simulated response) | Orca speaks the error once on the resulting focus move to the checked radio | #181 criterion 1, "announced once" |
| C3 | State while C2's error shows | **Exposed**, not spoken: both fulfillment radios are invalid. Judged from the accessibility tree | #181 criterion 1, "marked invalid while the error shows" |
| C4 | The choice changes after C2, and the error text has gone from the dialog | On a fresh focus of the checked radio (focus leaves the group and returns), Orca does not speak the error. **Exposed:** neither radio is invalid, and neither is described by the error | #181 criterion 1, "while the error shows" |
| C5 | A search is in progress (simulated response if the request is delayed to make the state last) | Orca speaks "Searching…" once | #181 criterion 3 |
| C6 | A search has no match | Orca speaks "No customers match." once | #181 criterion 3 |
| C7 | A search has more matches than are shown (simulated response) | Orca speaks the "More customers match…" line once | #181 criterion 3 |
| C8 | The search request fails (simulated response: blocked in the browser) | Orca speaks "Unable to search customers." once | #181 criterion 3 |
| V1 | The dialog at 1280 px and at 375 px, in separate screenshots: at rest, each of the four search lines, and the fulfillment error | The text and rows of the state shown are readable and unclipped, the page does not scroll sideways, and the hidden status region adds no visible space. The search list covering fields below it is expected | #181 criterion 4, in part (below) |

- **Conditions for C2:** a customer is selected, with Drop-off and Customer pickup, so that client validation passes and no logistics field is involved.
- **The change itself in C4:** if Orca speaks the error during the change, before the error text has gone, that is recorded as an observation, not a FAIL.
- **Searches in C5–C8:** each search text is entered in one step, so it causes one search.
- **Results:** each check is **PASS**, **FAIL**, **NOT RUN** or **TOOL LIMITATION**, with its evidence. A tool limitation is not a product FAIL and does not stop the pass. It does not count as a PASS either.

**#181 criterion 4** ("Static and jsdom tests are updated. No visual change beyond what the fix needs, and no copy change."):

| Part | Evidence |
| --- | --- |
| Tests updated | Already merged: PR #190 and the 2026-10-16 plan's Execution record |
| No copy change | Already merged: the i18n messages have no diff in PR #190, and M7 confirmed it |
| No visual change | Not proven by comparison: there is no screenshot from before #190. The merged evidence is that M7 found no class change and that static tests pin the class strings. V1 adds only that the current dialog looks right. **Whether that is enough is the owner's decision at closeout** |

## 5. Invariants

1. The pass **MUST** run against web and API containers built from a recorded `main` commit with no change to a tracked file. This untracked document is the one permitted addition to the working tree.
2. A speech result **MUST** come from Orca's own speech log. The accessibility tree decides only the parts §4 marks **Exposed**. It **MUST NOT** stand in for speech.
3. A simulated response **MUST** be marked as such in the record, with the response used. It **MUST** be made in the test browser only, and its error shape **MUST** be the validation-error shape the API is known to return (`extensions.originalError.message` as a list, as captured in `packages/validation` and the API's e2e tests).
4. No laundry order or other business data may be created. The create request **MUST** be intercepted before it reaches the API.
5. Database changes are limited to the pending migrations, on the local `clensy` database. A backup is taken first.
6. Desktop or accessibility settings changed for the pass **MUST** be restored afterwards. Orca runs with a separate preferences folder.
7. Credentials, tokens and customer contact details **MUST NOT** appear in the evidence proposed for keeping.
8. **Defect rule.** A FAIL in the product stops the remaining checks. It is reported with its evidence and is not fixed here. Checks not reached are NOT RUN. A fault in the test setup (Orca not attached, speech not logged) is not a product FAIL: it is corrected and the check repeated, and the record says so.
9. The record **MUST** say that Orca 45.0 was used as an owner-approved substitute, name the browser and its version, and state that NVDA and VoiceOver were not tested. It **MUST** also say that Orca 45.0 does not speak an invalid state on radio buttons, so the pass shows that state exposed, not spoken.

## 6. Evidence and record

- **Evidence:** Orca's speech log; a per-check extract; screenshots at both widths; the simulated responses; the commit, image, Orca and browser versions; the migration applied; and observations.
- **Location:** working files stay outside the repository. The place to keep them is the #181 evidence archive named in the task contract. Moving them there, and committing them, needs the owner's approval.
- **Record:** a dated section added to the existing plan's Execution record, plus its Status row. It is proposed to the owner first and written only after approval.
- **Closeout:** proposed separately, after the record. #181 is eligible to close only when C1–C8 and V1 are PASS and the owner has decided the "no visual change" part of criterion 4. Any check that is not PASS needs the owner's explicit waiver, naming the check.

## 7. Goals and non-goals

**Goals:** decide #181's open criteria with evidence another person can check; state the limits of that evidence plainly.

**Non-goals:** certifying the dialog for all screen readers; re-deciding #181's design (focus plus description, no live role on field errors, a polite search status); building an automated screen-reader harness.

## 8. Rationale

| Approach | Trade-off | Decision |
| --- | --- | --- |
| A. Orca on this machine, with simulated responses for unreachable states | Runs now and covers every criterion; speaks for Orca only | **Chosen** (owner) |
| B. NVDA or VoiceOver, run by the owner | Wider real-world use; needs another machine and the owner's time | Not chosen |
| C. Accept the automated tests alone | Quickest; proves markup, not speech, which is what the criteria ask about | Not chosen |

- **Why simulate instead of adding data:** creating 20 customers would leave test data behind and was not approved. Changing the response in the browser exercises the same application code.
- **Why C2 can now be a manual check:** the 2026-10-16 plan left it to jsdom because the UI cannot trigger it. A simulated response reaches the real focus move and lets Orca speak it, which is stronger evidence.

## 9. Known limits

- Screen readers differ in how they read descriptions, invalid states and live regions. An Orca PASS does not predict the others.
- Automated key presses may interrupt speech differently from a person typing. The record states how input was sent.

## 10. Acceptance criteria for this specification

It may move to Accepted when M3 finds that:

1. every #181 criterion maps to a check with an objective pass condition;
2. the substitution and simulations are disclosed and cannot be read as wider coverage;
3. the owner's boundaries appear as invariants;
4. its relationship to the 2026-10-16 plan is stated and changes nothing else in it;
5. the pass can be run without inventing what counts as a pass.

## 11. M3 round 1 findings and resolutions

| # | Finding | Resolution |
| --- | --- | --- |
| 1 | Orca 45.0 cannot speak "invalid" on a radio button, so C2 would FAIL on correct markup | Confirmed in the installed Orca source. Speech (C2) and the exposed state (C3) are now separate checks. Added TOOL LIMITATION, the §5 item 2 exception and the required disclosure in §5 item 9 |
| 2 | No defined moment for judging that the error has gone | C4 judges a fresh focus after the error text has gone. Speech during the change is an observation |
| 3 | Criterion 4 only partly mapped | §4 maps each part, states what V1 does not prove, and leaves "no visual change" to the owner |

The non-blocking notes on V1's states, C2's conditions, group speech, the C8 label, counting, spoken versus heard, the plan relationship and the meaning of a clean commit are also applied. Checks were renumbered: round 1's C3 is now C4, and C4–C7 are now C5–C8.
