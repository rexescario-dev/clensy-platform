# Dialog Focus Visibility Implementation Plan (#272 O-1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — revision 6, 2026-12-12, at M5 round 5; its post-acceptance documentary amendments were reviewed at M5 round 6 (Returned for Revision) and M5 round 7 (Accepted, 2026-12-12), and M5 round 8 (Accepted, 2026-12-12, plan `12a96f730ad796d7a2e2edf3af0a0942f545365d870eff9aac6286946e245047`) accepted the corrections made after round 7 (see the M5 history and M5 decision rows). The documentary corrections made after M7 rounds 6 and 7, listed at the end of this row, were reviewed at M7, not M5. Round 5 (reviewed text SHA-256 `09b7c20e339a988cef3316d80970b97a03119bc5e6ef941b1ecb28cd40b2def4`; the only changes since are this Status row, the M5 decision row, and three documentary corrections the owner approved on 2026-12-12 from round 5's non-blocking findings 2, 4 and 5: the break-run count in the evidence table (19, not 20), round 5's folder in the closeout inventory, and the full folder of `task2-break-runs.txt`. After M7, on 2026-12-12, the owner authorized one more documentary change: the M7 reviewer's folder in the closeout inventory. After the M7 re-review (round 2), the owner authorized two more: the unit-coverage cell of the drag row in "Coverage: what each layer proves" now names the two rules no test pins, and the closeout inventory names four more folders. After M7 round 3, the owner authorized three more: that drag-row cell also names a `drop` with no drag held, the closeout inventory names round 3's folder, and stale commit-status statements in this row and in the `dialog272_dev` inventory row are corrected. After M7 round 4, the owner authorized three more: the Implements row's commit status, the touch drag-start flag in the drag-row cell, and round 4's folder in the inventory. After M7 round 5, the owner authorized two more: the drag-row cell's exceptions went from four to six (adding a window `blur` with nothing held and a `touchend` that leaves another finger down), and the post-M7 entries in this row were reordered chronologically. After M5 round 6 (Returned for Revision, 2026-12-12), the owner authorized one consolidated documentary pass: the Authority row; this record's completion; a seventh drag-row exception (the drag-pointer choice) with every exception labelled untested; a Coverage-table row naming three untested rules and a corrected triple-click entry; the mouse- versus touch-started distinction in the Risks drop line; and inventory corrections. After M5 round 7 (Accepted, with four non-blocking findings), the owner authorized: the wording of the untested later-key-press rule in the Coverage table, the M5 round 6 and round 7 entries in the M5 history and M5 decision rows and this row's opening, and the inventory (round 7's folder and a row for two ContextForge snapshot files, whose date and origin M5 round 8 found wrong and which were corrected after M7 round 7). After M5 round 8 (Accepted, plan `12a96f73…`) and M7 round 6 (Approved for merge, with four non-blocking findings), the owner authorized: a Risks sentence on the runtime cost of a touch-started drag's stale hold, and the inventory (the M5 round 8 and M7 round 6 folders); the coverage matrix K1 and B6 rows were corrected outside this plan. These go to a fresh M7 review, not M5. After M7 round 7 (Approved for merge, with four non-blocking findings), the owner authorized: this row's opening (M5 round 8 recorded); the M5 decision row's round 8 entry; a fourth untested rule in the Coverage table (the held-press poll's interval value); the inventory (the ContextForge snapshot row corrected; M7 round 7's folder added); the matrix I2 and B7 rows were corrected outside this plan. These go to a fresh M7 review. After M7 round 8 (Approved for merge, with two non-blocking findings), the owner authorized: two further drag-row exceptions (8) and (9) and the primary-button note, and the inventory (M7 round 8's folder); the matrix gained rows E28 and E29 and narrowed E5 and F3 outside this plan. These go to a fresh M7 review. At M9 (2026-12-12, after M7 round 9 Approved for merge and M8 N/A), the owner authorized M9 and M10: drag-row exceptions (10) and (11) carried forward from M7 round 9, M7 round 9's folder in the inventory, and the Gate outcomes below; the matrix gained E30 and E31 outside this plan. After the PR (#274) was opened (2026-12-13), the owner authorized Task 3 and a test-only follow-up: Task 3's results in Gate outcomes and the completion report, the coverage records for the five new tests, and "Post-closeout follow-ups"; the matrix rows I2, E28–E31 were updated outside this plan. In the passes before the post-closeout follow-up, no requirement, acceptance criterion, task or test changed (the follow-up added five tests; see "Post-closeout follow-ups"); the Risks drop line was reworded only to state the accepted rule's touch-started case accurately). Revision 6 is committed in `c8c4a24` (2026-12-12); the post-M7 documentary changes listed in this row are committed in `b966e37` (2026-12-12), and the post-closeout follow-up (Task 3's record and five tests; see "Post-closeout follow-ups") in the follow-up commits of PR #274. Previously: Draft. Implementation must not start before both of these: <ul><li>M5 Accepts this plan;</li><li>the owner authorizes M6.</li></ul> The spec clarification it implements, spec revision 5, is Accepted at M3 (round 9, 2026-12-12) and committed in `c8c4a24` together with this plan. |
| Date | 2026-12-11 (revisions 1–3), 2026-12-12 (revisions 4, 5 and 6) |
| Tracking issue | [#272](https://github.com/rexescario-dev/clensy-platform/issues/272). This plan resolves observation **O-1** from the shared-dialog-height slice (its M6 Task 5 record and its M7 review, observation 2). By owner request, 2026-12-11, it is a separate, narrowly scoped slice. This plan creates no issue. |
| Owner decisions | <ul><li>2026-12-11: include textareas; do not defer them.</li><li>2026-12-11, decisions 1–7: custom focus handling for textareas only; native focus and scrolling for every other control; pointer and label textarea focus included; no pointer-state suppression; the whole textarea and its ring shown; the tall-textarea cutoff corrected; keyboard navigation, focus order and scroll ownership preserved.</li><li>2026-12-11, "Settle 500ms" ruling, items 1–6 (spec §6.3 item 2.2).</li><li>2026-12-12: a cancelled drag stays held until its button release or a buttonless mouse move; the limit for drops the page does not see, including a release on the drag's own selection, is accepted.</li></ul> |
| Why a new slice | O-1 needs a production change in `packages/ui`. Under `CLAUDE.md` "Follow-up work on a shipped slice", a production code change is not a test-only follow-up; it is a new slice that runs M4 to M7 again. The dialog-height slice's M6 commit `ded24ad` and its M7 approval stay unchanged. |
| Branch and base | `docs/272-error-contracts-dialog-constraints` (worktree `/home/rex/Project/clensy-platform/.worktrees/272`), on top of `ded24ad`. Whether this slice ships in the same #272 PR or a later one is an owner decision at delivery; the plan works either way. |
| Implements | [Malformed IDs, Error Reasons and Dialog Height — Design](../specs/2026-12-11-error-contracts-dialog-height-design.md), **revision 5** (Accepted at M3 round 9, 2026-12-12; committed in `c8c4a24`, committed file SHA-256 `68b029241e205e908e700365a1a29dabbb6426e0605aa3d4e8187f88a61ee26e`; revision 4 is committed in `0c478d0`. The working file has a later, uncommitted documentary correction to its Status row (line 5), so its hash differs from the committed file's): **§6.3 invariant 2** (items 2.1–2.7) and **§7.3 items 1.4 and 3.1**. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. The module name and location (`packages/ui/src/internal/focus-reveal.ts`), the ref-callback shape of `revealFocusedTextarea`, the constant names, test titles and task grouping are planning decisions, not product semantics. (Row added after M5 round 6, owner-authorized, 2026-12-12.) |
| Relies on (Accepted) | [Shared Dialog Height Implementation Plan](2026-12-11-dialog-height-plan.md), revision 3 (`26b99ac`), implemented in `ded24ad`. It supplies the two scroll regions this plan changes. |
| Scope | `packages/ui` only, five files. <ul><li>Production: `packages/ui/src/base/modal.tsx`, `packages/ui/src/base/dialogs/form-dialog.tsx`; new `packages/ui/src/internal/focus-reveal.ts`.</li><li>Tests: `packages/ui/src/base/modal.test.tsx`, `packages/ui/src/base/dialogs/form-dialog.test.tsx`.</li></ul> |
| M5 history | **Round 1: Returned for Revision**, 2026-12-11, on revision 1. The reviewer was a fresh agent that did not author the plan, the spec or the code. In a `git archive` copy of `ded24ad` (`/tmp/claude-1000/s/155349133643/scratchpad/m5-o1/`) it ran Tasks 0A–2 and Task 4's unit, build, `tsc` and lint steps, and every Expected line matched (132 → 134). It also ran its own Chromium replica with inputs, textareas, selects, radios and checkboxes. **Blocking:** `scroll-py-1` does not fix `<textarea>`. Chromium scrolls a focused textarea's caret, not its border box, into view, so a partly visible textarea stays clipped by up to 48 px. **Non-blocking:**<ul><li>the alignment wording;</li><li>arrow-key navigation;</li><li>the contradictory short-dialog row, plus an at-rest check of the tall dialogs;</li><li>the unit tests pin the mechanism, which is acceptable;</li><li>three inventory rows.</li></ul> Revision 2 (SHA-256 `90678fb96951cb3774619ebb1d150c00ee8fd0126877df6ce0688a7c4b8a2ec5`, uncommitted, not reviewed) applied the non-blocking findings and put the textarea question to the owner as D-1. Revision 3 designed the textarea fix after the owner's decision. **Round 2: Returned for Revision**, 2026-12-11, on revision 3 (SHA-256 `b9d6c93b91cb88801f5031912d82ae3c73d6ac555fbc095d8f88c0c3ec045f14`). The reviewer was a fresh agent; its scratch is `/tmp/claude-1000/s/155349133643/scratchpad/m5r2-o1/`. It ran the plan verbatim in a `git archive` copy of `ded24ad`. M5 cannot accept conditionally on M3. **Blocking:** <ol><li>the new tests failed lint (`contextforge/record-key-order`, 6 errors);</li><li>the pointer exclusion failed for touch taps and label clicks;</li><li>Task 3 could not reach a partly visible textarea in dialogs that fit, so the direct-`Modal` path had no real-app check;</li><li>the guards were characterization tests and needed labels and break runs.</li></ol> **Non-blocking:** N1 scroll order; N2 `preventScroll`; N3 CSS zoom; N4 textarea-only; N5 the tall threshold; N6 the untracked file in `git diff --stat`; N7 Task 4 Step 5; N8–N9 inventory and wording; N10 nesting; N11 sequencing. Revision 4 resolves each; see "Resolution of M5 round 2". **Round 3: Returned for Revision**, 2026-12-12, on revision 4 (SHA-256 `be607d84bdd0f19d3c39e5a8e38c17048c71cb7b2467ad03f6dae2ee5d03db25`). The reviewer was a fresh agent that did not author the plan, the spec, the code or earlier rounds; its scratch is `/tmp/claude-1000/s/155349133643/scratchpad/m5r3-o1/` (a `git archive` copy of `ded24ad` with `node_modules` and a local `.git`). It applied the plan's code verbatim (identical to `prototype.diff`) and matched every Expected line: baseline 132 / 3061; fail-first 6 F / 4 P and 21 F / 23 P; pass 54 and 166; break runs c1–c7 as tabled; turbo lint 6/6 and test 10/10 (with a `pnpm` shim); five Scope files; Step 6 two hits; Step 5 replica equal to the prototype. No order dependence over 20 shuffled seeds. Requirements (a)–(d), (f) for the real app, (h)–(k) met; (e) and (g) partly. **Blocking:** <ol><li>the §7.3 item 1.4 abandon rule is tested for `wheel` only; removing the `touchmove` listener leaves all 54 tests passing.</li></ol> **Non-blocking:** <ol><li>Task 4 Steps 2–3 need a `pnpm` shim for turbo;</li><li>a `rows=3` textarea measures 78 px in Chromium, not 80 (the 80 is stub geometry);</li><li>the Replica coverage column overclaims what Task 4 Step 5 re-runs against the module;</li><li>Step 5's comparison keys are ambiguous (dropping `ev` empties the walks comparison), paths should be rooted, and the manifest runs from inside its folder;</li><li>unpinned spec rules: any buttonless move ends a drag, `blur` restarts the 500 ms, the *h* = *V* boundary;</li><li>the leave-and-return test returns after the interval;</li><li>Task 3's table omits "fully visible: nothing scrolls" and the long-press selection match;</li><li>inventory: name round 3's folder; say which closeout acts on the branch and worktree; give the worktree's archive path;</li><li>`dragstart` sets `lastPress` (unobservable; no change).</li></ol> Revision 5 (owner authorization, 2026-12-12) resolves each; see "Resolution of M5 round 3". **Round 4: Returned for Revision**, 2026-12-12, on revision 5 (SHA-256 `7e4db26f31f1e965f086c384d22425ea76b6fe92ccf2a3b525d387599dced722`). The reviewer was a fresh agent that did not author the plan, the spec, the code or earlier rounds; its scratch is `/tmp/claude-1000/s/155349133643/scratchpad/m5r4-o1/` (a repository copy with `node_modules` and a local `.git`). It applied the plan's code verbatim (byte-identical to `prototype.diff`) and matched every Expected line: baseline 132 / 3061; fail-first 6 F / 4 P and 26 F / 23 P, each revision 5 test failing on a missing correction; pass 59 and 171; all 11 break runs as tabled; turbo lint 6/6 and test 10/10 with the shim; five Scope files; Step 6 two hits; Step 5 `PASS` from a new folder (8.5 minutes). No order dependence over 20 seeds. Owner requirements (1)–(10) all met. It judged the `h-attack` `escape-hold.samplesSt` exception justified and narrow. No spec inconsistency found. **Blocking:** <ol><li>the `touchcancel` half of the §7.3 item 1.4 bullet "a touch contact is held until `touchend` or `touchcancel`" has no test: deleting the `touchcancel` listener leaves all 59 tests passing; required: a test (touch held, nothing at 1 s; `touchcancel`; nothing at 499 ms, whole at 500 ms), a break run, counts 27 F / 23 P, 60, 172.</li></ol> **Non-blocking:** <ol><li>c4's count assumes only the guard's file is run (3 failures across both files);</li><li>unpinned: a `pointermove` with buttons held ending a press; a buttonless move restarting the 500 ms for a stale non-drag press; `blur` clearing `touches`; mouse/pen `pointercancel` ending a press; the 150 ms boundary (abandon tests scroll at 0 ms);</li><li>the blur-restart test's sequence relies on jsdom not firing `focusout` at window blur;</li><li>the replica's "shown whole" is a moved-scroll check, not a visibility check;</li><li>the stubbed `__pressTracker` makes the replica's `held`/`dragging` fields inert against the module;</li><li>Task 4 Step 5: state the ~8.5 minute duration; set `INV` before the command;</li><li>inventory: answer the branch/worktree "created by" column plainly; name round 4's folder;</li><li>redundant cancel mechanisms (acceptable);</li><li>two long comment lines.</li></ol> Revision 6 (owner authorization, 2026-12-12, which also asked for the five unpinned rules to be pinned) resolves each; see "Resolution of M5 round 4". **Round 6: Returned for Revision**, 2026-12-12, on the post-M7 amended revision 6 (SHA-256 `2bafb8f9195014809fe8b27b2d32fe57b8cb67d6c696afc0299a80238d7182f3`). The reviewer was a fresh agent that did not author the plan, the spec, the code or earlier rounds; its scratch is `/tmp/claude-1000/s/155349133643/scratchpad/m5r6-o1/`. Implementation diff confirmed `35409d52…54e7`; 69/69. **Blocking:** <ol><li>no statement that the Accepted spec wins on conflict;</li><li>the Status row's amendment record omitted the post-M7-round-5 drag-row change and the reorder.</li></ol> **Non-blocking:** <ol><li>the drag row omitted the untested drag-pointer choice (`focus-reveal.ts:180`);</li><li>only two of the drag exceptions were labelled untested;</li><li>the Coverage table omitted three untested rules and implied a triple-click unit test;</li><li>the Risks drop line was untrue for a touch-started drag;</li><li>inventory gaps (post-M7 check files, two reviewer folders, the `o1-272/` description);</li><li>matrix D3 overstated the poll gap.</li></ol> The owner authorized one consolidated documentary pass resolving all of them. |
| M5 decision | **Round 5: Accepted**, 2026-12-12, on revision 6 (SHA-256 `09b7c20e339a988cef3316d80970b97a03119bc5e6ef941b1ecb28cd40b2def4`). The reviewer was a fresh agent that did not author the plan, the spec, the code or earlier rounds; its scratch is `/tmp/claude-1000/s/155349133643/scratchpad/m5r5-o1/` (a repository copy with `node_modules`, a local `.git` and a disposable copy of this slice's `.superpowers/sdd/` folder; to be removed only with owner approval by exact path). It applied the plan's code verbatim (byte-identical to `prototype.diff`, `35409d52…54e7`) and matched every Expected line: baseline 132 / 3061; fail-first 6 F / 4 P and 36 F / 23 P, all 15 revision 5 and 6 tests failing on a missing correction; pass 69 and 181; 19 of 19 break runs as tabled, each on its own file; turbo lint 6/6 and test 10/10 with the shim; five Scope files; Step 6 two hits; Step 5 `PASS` from a new folder in 515 s, with the textarea and ring measured fully visible in 84/84 cases (the scroll-padding-only build: 84/84 clipped). 20 shuffled seeds, 69/69 each; 65 mutants, 42 killed, the substantive survivors listed below. Owner requirements (1)–(9), (11), (12) met; (10) partly (one long line left in each test header). The per-test `touchend` reset judged sound (no test relies on it; it cannot mask the blur rule); the regenerated `human4` expected results confirmed identical to revision 5's apart from `vis`. No spec inconsistency. **Blocking:** none. **Non-blocking:** <ol><li>one 108-character comment line remains in each test header (`modal.test.tsx` "…so earlier presses in the", `form-dialog.test.tsx` "…for the whole file,");</li><li>the evidence table says 20 break-run rows; there are 19;</li><li>still unpinned (none on the owner's list): window `blur` ending a drag press; a buttonless move clearing only the same pointer's stale press; a blur with nothing held not restarting the 500 ms; multi-touch counting; the 50 ms poll; cleanup cancelling a pending correction;</li><li>name round 5's folder in the inventory;</li><li>root `task2-break-runs.txt` in `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/`;</li><li>Task 3's "Ordinary controls" row omits "starting from the same scroll position" (§7.3 item 3.1).</li></ol> These are not applied, to keep the accepted text as reviewed; the owner decides whether to apply them before M6. **Gate:** M6 may start only with the owner's authorization. **Round 7: Accepted**, 2026-12-12, on the amended revision 6 (SHA-256 `494b5936778a9f70bb8531e6688e23ffff941e55834f11835904f140fd4beddb`). The reviewer was a fresh agent that did not author the plan, the spec, the code or earlier rounds; its scratch is `/tmp/claude-1000/s/155349133643/scratchpad/m5r7-o1/`. Round 6's two blockers resolved; implementation diff `35409d52…54e7` and 69/69 confirmed; its own mutations confirmed all seven drag exceptions and the three new untested rules as untested. **Blocking:** none. **Non-blocking:** <ol><li>the later-key-press rule in the Coverage table was worded with inverted polarity;</li><li>matrix D3 misstated the untested range of the poll interval;</li><li>the M5 history and Status rows did not record rounds 6 and 7;</li><li>the ledger still listed the poll as untested.</li></ol> The owner authorized their correction and a fresh M5 review of the corrected text. **Round 8: Accepted**, 2026-12-12, on the amended revision 6 (SHA-256 `12a96f730ad796d7a2e2edf3af0a0942f545365d870eff9aac6286946e245047`). The reviewer was a fresh agent that did not author the plan, the spec, the code or earlier rounds; its scratch is `/tmp/claude-1000/s/155349133643/scratchpad/m5r8-o1/`. Round 7's four findings and both inventory additions resolved; implementation diff `35409d52…54e7` and 69/69 confirmed; 10 targeted mutants agree with the plan and matrix. **Blocking:** none. **Non-blocking:** <ol><li>the inventory row for the two ContextForge snapshot files had the wrong date and origin;</li><li>the Coverage table did not mention the untested poll interval.</li></ol> Both were corrected after M7 round 7, with the owner's authorization. |

**Goal:** when focus moves to a control inside a dialog's scroll region, the control and its focus ring end up visible as spec §6.3 invariant 2 (revision 5) states:
- every control gets a 4 px scroll padding, so the browser's own keyboard and code focus scroll leaves room for its ring;
- a textarea, which Chromium scrolls only to its text cursor, is shown whole by a shared correction: at once for keyboard and code focus, and after the pointer settles for pointer focus.

Nothing else changes: not any dialog's size or layout, focus, focus order, keyboard handling, submission, the caret or selection, or which element scrolls.

**Tech stack:** React 19.2 (ref callbacks with cleanup), Tailwind CSS v4.3.3 (CSS-first), Vitest 5 + jsdom 29.1.1 for unit tests, headless Chromium 1234 (Playwright 1.66) for the replica and the browser check.

## Root cause

Investigated 2026-12-11 in headless Chromium 1234, with the real compiled Tailwind classes of `ded24ad`'s `Modal` and `FormDialog`. Evidence is in `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/investigation/` (top level, `textarea/`, `textarea-fix/`).

1. **The two scroll regions** that hold focusable controls:
   - `Modal`'s content area, `[data-modal-content]`: `overflow-y-auto p-1`. A direct `Modal` consumer's fields scroll here; one example is the invoice void dialog.
   - `FormDialog`'s region, `[data-dialog-scroll]`: `-m-1 … overflow-y-auto p-1`. Every `FormDialog` consumer's fields scroll here.

   `ConfirmDialog`'s region holds only its description, with no control, and is not changed.
2. **Focus rings.** App controls use `focus:ring-2` (2 px); the `@clensy/ui` `Input` and `Button` use `focus-visible:ring-3` (3 px). A ring is painted outside the border box, so the region's `overflow` clips any part of it outside the scrollport.
3. **Ordinary controls.** On keyboard and code focus, Chromium scrolls the control's border box to the scrollport edge, less `scroll-padding` (default 0). The ring on that side is clipped by its width. Replica, 62 moves per case, no scroll padding: 375×568 2 and 13 clipped events (region, then content area); 1024×720 9 and 9; 1280×800 1 and 2. Always 2 or 3 px, top or bottom.
4. **Textareas.** Chromium scrolls a focused textarea's **text cursor**, not its border box, into view. A partly visible `rows=3` textarea stays clipped by up to 48 px moving down, and 6–7 px moving up. `scroll-padding` barely helps. On mouse and touch focus Chromium does not scroll at all.
5. **The real app agrees.** The dialog-height Task 5 record (O-1) shows 2 px clipped at the bottom after Tab in the intake dialog, at all three sizes, as on `main`. The dialogs with a textarea:
   - `apps/web/components/laundry/laundry-logistics-address-fields.tsx:170`, the address notes in the intake and add-return-delivery dialogs (with "Enter an address" chosen);
   - `apps/web/components/laundry/laundry-logistics-leg-dialogs.tsx:105` (`ReasonDialog`), textarea at `:130`;
   - `apps/web/components/billing/invoice-void-dialog.tsx:88`, the void reason (a direct `Modal` consumer).

## The fix (spec §6.3 invariant 2, revision 5)

### Part 1: `scroll-py-1` on both regions (item 2.1)

Tailwind v4.3.3 compiles `scroll-py-1` to `scroll-padding-block: var(--spacing)`, 4 px. The browser's keyboard and code focus scroll then stops 4 px short of the scrollport edge, which holds both ring widths. It plays no part in layout. Every non-textarea control is left to the browser; there is no scripting for ordinary controls.

### Part 2: `revealFocusedTextarea` (items 2.2–2.7)

A new internal module, `packages/ui/src/internal/focus-reveal.ts`. It is not exported from `packages/ui/src/index.ts`. It has two parts:
- **one press tracker per document**, installed when the module first runs in the browser (guarded for SSR, since `'use client'` modules are also evaluated on the server), never removed. Its listeners are on `window`, in capture, so no element's handler can hide an event from it (M3 round 9 non-blocking 2);
- **`revealFocusedTextarea`**, a React 19 ref callback with cleanup, set on `[data-modal-content]` and `[data-dialog-scroll]`. It is a stable module-level function, so React attaches it once per mount and runs its cleanup on unmount (strict mode's double mount runs cleanup in between).

The module, verbatim (prototype SHA-256 `d334106c6f0b2c26c8d15750b8065e59f268f2347bedc20096fda426eac29e51`):

```ts
// #272 O-1, spec §6.3 invariant 2 (revision 5). Chromium's focus scroll
// brings a textarea's text cursor into view, not its box, so a focused
// textarea can stay partly hidden in a dialog's scroll region. This module
// corrects that, for textareas only (invariant 2.1 leaves every other
// control to the browser):
// - keyboard and code focus are corrected at once (2.2, 2.3);
// - pointer-originated focus waits until no press is held and 500 ms have
//   passed since the last start or end of a press, so nothing moves under a
//   click, drag, double- or triple-click (2.2);
// - a pending correction is abandoned when the user scrolls the region (2.2);
// - only the textarea's nearest region scrolls, instantly (2.2, 2.6).

const SETTLE_MS = 500;
const USER_SCROLL_MS = 150;
const HELD_POLL_MS = 50;
const MODIFIER_KEYS = new Set(['Alt', 'AltGraph', 'CapsLock', 'Control', 'Fn', 'Meta', 'OS', 'Shift']);
const REGION_SELECTOR = '[data-modal-content],[data-dialog-scroll]';

interface PressTracker {
  dragging: boolean;
  dragPointer: number | null;
  lastKey: number;
  lastPress: number;
  presses: Set<number>;
  touches: number;
}

// One tracker per document, installed when this module first runs in the
// browser and never removed (2.2 "Press tracking"). Its listeners are on
// `window` in capture, so no element's handler can hide an event from it.
const tracker: PressTracker = {
  dragging: false,
  dragPointer: null,
  lastKey: -Infinity,
  lastPress: -Infinity,
  presses: new Set(),
  touches: 0,
};

interface Pending {
  abandoned: boolean;
  target: HTMLTextAreaElement;
  timer: ReturnType<typeof setTimeout> | undefined;
}

// A React 19 ref callback with cleanup for a dialog scroll region
// (`Modal`'s content area, `FormDialog`'s region).
export function revealFocusedTextarea(area: HTMLElement | null): (() => void) | undefined {
  if (!area) return undefined;
  let pending: Pending | null = null;
  let scrollInputAt = -Infinity;

  const cancel = () => {
    if (pending) clearTimeout(pending.timer);
    pending = null;
  };
  const settle = () => {
    const current = pending;
    if (!current) return;
    const since = performance.now() - tracker.lastPress;
    if (held() || since < SETTLE_MS) {
      current.timer = setTimeout(settle, held() ? HELD_POLL_MS : SETTLE_MS - since);
      return;
    }
    pending = null;
    if (current.abandoned || document.activeElement !== current.target) return;
    reveal(area, current.target);
  };
  const onScrollInput = () => {
    scrollInputAt = performance.now();
  };
  const onScroll = () => {
    if (pending && performance.now() - scrollInputAt < USER_SCROLL_MS) pending.abandoned = true;
  };
  const onFocusOut = (event: FocusEvent) => {
    if (pending && event.target === pending.target) cancel();
  };
  const onFocusIn = (event: FocusEvent) => {
    const target = event.target;
    if (!(target instanceof HTMLTextAreaElement)) return;
    if (target.closest('[role="dialog"]') !== area.closest('[role="dialog"]')) return;
    if (target.parentElement?.closest(REGION_SELECTOR) !== area) return;
    cancel();
    if (!pointerOriginated()) {
      reveal(area, target);
      return;
    }
    pending = { abandoned: false, target, timer: undefined };
    pending.timer = setTimeout(settle, 0);
  };

  const passive = { passive: true };
  area.addEventListener('wheel', onScrollInput, passive);
  area.addEventListener('touchmove', onScrollInput, passive);
  area.addEventListener('scroll', onScroll, passive);
  area.addEventListener('focusin', onFocusIn);
  area.addEventListener('focusout', onFocusOut);
  return () => {
    cancel();
    area.removeEventListener('wheel', onScrollInput);
    area.removeEventListener('touchmove', onScrollInput);
    area.removeEventListener('scroll', onScroll);
    area.removeEventListener('focusin', onFocusIn);
    area.removeEventListener('focusout', onFocusOut);
  };
}

function endDrag(): void {
  if (tracker.dragPointer !== null) tracker.presses.delete(tracker.dragPointer);
  tracker.dragPointer = null;
  tracker.dragging = false;
}

function endPress(): void {
  tracker.lastPress = performance.now();
}

function held(): boolean {
  return tracker.presses.size > 0 || tracker.touches > 0 || tracker.dragging;
}

function installTracker(target: Window): void {
  const capture = { capture: true, passive: true };
  target.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'touch') tracker.presses.add(event.pointerId);
      tracker.lastPress = performance.now();
    },
    capture,
  );
  target.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerType === 'touch') return;
      if (tracker.dragPointer === event.pointerId) endDrag();
      tracker.presses.delete(event.pointerId);
      endPress();
    },
    capture,
  );
  target.addEventListener(
    'pointercancel',
    (event) => {
      if (event.pointerType === 'touch') return;
      // Chromium fires pointercancel at dragstart while the button is down.
      if (tracker.dragPointer === event.pointerId) return;
      if (tracker.presses.delete(event.pointerId)) endPress();
    },
    capture,
  );
  target.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch' || event.buttons !== 0) return;
      const draggingBefore = tracker.dragPointer !== null || tracker.dragging;
      const removed = tracker.presses.delete(event.pointerId);
      if (draggingBefore) endDrag();
      if (removed || draggingBefore) endPress();
    },
    capture,
  );
  target.addEventListener(
    'touchstart',
    (event) => {
      tracker.touches = event.touches.length;
      tracker.lastPress = performance.now();
    },
    capture,
  );
  const touchEnd = (event: TouchEvent) => {
    tracker.touches = event.touches.length;
    endPress();
  };
  target.addEventListener('touchend', touchEnd, capture);
  target.addEventListener('touchcancel', touchEnd, capture);
  target.addEventListener(
    'dragstart',
    () => {
      const last = [...tracker.presses].pop();
      tracker.dragPointer = last ?? null;
      tracker.dragging = true;
      tracker.lastPress = performance.now();
    },
    capture,
  );
  // dragend is deliberately not an end: Escape fires it with the button down.
  target.addEventListener(
    'drop',
    () => {
      if (!tracker.dragging && tracker.dragPointer === null) return;
      endDrag();
      endPress();
    },
    capture,
  );
  target.addEventListener(
    'keydown',
    (event) => {
      if (MODIFIER_KEYS.has(event.key) || event.isComposing || event.keyCode === 229) return;
      tracker.lastKey = performance.now();
    },
    capture,
  );
  target.addEventListener('blur', () => {
    const wasHeld = held();
    tracker.presses.clear();
    tracker.touches = 0;
    endDrag();
    if (wasHeld) endPress();
  });
}

function pointerOriginated(): boolean {
  if (held()) return true;
  return tracker.lastPress > tracker.lastKey && performance.now() - tracker.lastPress < SETTLE_MS;
}

// Scrolls `area` just enough to show the whole textarea, with the scroll
// padding as margin, reduced equally on both sides when it does not fit
// (2.4). Works in viewport pixels scaled by the region's rendered-to-layout
// ratio, so CSS zoom and browser zoom agree (2.6).
function reveal(area: HTMLElement, textarea: HTMLTextAreaElement): void {
  if (area.scrollHeight <= area.clientHeight) return;
  const box = area.getBoundingClientRect();
  const scale = area.offsetHeight > 0 ? box.height / area.offsetHeight : 1;
  const style = getComputedStyle(area);
  const portTop = box.top + area.clientTop * scale;
  const portHeight = area.clientHeight * scale;
  const rect = textarea.getBoundingClientRect();
  if (rect.height > portHeight) return;
  const room = (portHeight - rect.height) / 2;
  const top = portTop + Math.min((parseFloat(style.scrollPaddingTop) || 0) * scale, room);
  const bottom = portTop + portHeight - Math.min((parseFloat(style.scrollPaddingBottom) || 0) * scale, room);
  let delta = 0;
  if (rect.top < top) delta = rect.top - top;
  else if (rect.bottom > bottom) delta = rect.bottom - bottom;
  if (delta !== 0) area.scrollTo({ behavior: 'instant', top: area.scrollTop + delta / scale });
}

// SSR: 'use client' modules are also evaluated on the server.
if (typeof window !== 'undefined') installTracker(window);
```

How it maps to the spec:

| Spec (revision 5) | Module |
| --- | --- |
| 2.1 ordinary controls native | `onFocusIn` returns unless the target is a `HTMLTextAreaElement` |
| 2.2 nearest region only; own dialog only (2.6) | the `[role="dialog"]` check and the `REGION_SELECTOR` nearest-region check |
| 2.2 origin classified once at focus; key press excludes modifiers and IME | `pointerOriginated()`; the `keydown` listener's `MODIFIER_KEYS`, `isComposing`, `keyCode === 229` |
| 2.2 pointer-originated waits until no press is held and 500 ms since the last start or end | `settle()`: polls every 50 ms while held, then waits out the rest of `SETTLE_MS` |
| 2.2 a further press restarts the wait; a key press does not shorten it | `settle()` measures from `tracker.lastPress` each time; keys never move `lastPress` |
| 2.2 abandon only when the region scrolls within 150 ms after `wheel` or `touchmove` | `onScrollInput`, `onScroll`, `USER_SCROLL_MS` |
| 2.2 press tracking per pointer; touch held `touchstart`→`touchend`/`touchcancel` (not `pointercancel`) | `presses` set by `pointerId`; `touches`; touch `pointercancel` ignored |
| 2.2 drag-and-drop press: not ended by `pointercancel` or `dragend`; ended by its `pointerup`, any buttonless mouse or pen move, `drop` or `blur`; each end restarts the 500 ms | `dragstart`, `pointercancel`, `pointerup`, `pointermove`, `drop`, `blur` listeners; `endDrag()`, `endPress()` |
| 2.2 stale press cleared on `blur` and on a buttonless move of the same pointer | `blur` and `pointermove` listeners |
| 2.2 pending dropped when focus leaves; region listeners and pending removed on unmount | `onFocusOut`; the ref cleanup |
| 2.3 keyboard and code focus corrected in the same task, after the browser's scroll | `reveal()` called synchronously in `focusin`, which Chromium fires after its own focus scroll |
| 2.4 tall textareas: padding when it fits, equal split otherwise, nothing when taller | `room` and the `rect.height > portHeight` return in `reveal()` |
| 2.5 `preventScroll` overridden for textareas | no special case: a focus handler cannot see the option |
| 2.6 CSS zoom; instant scroll | `scale`; `scrollTo({ behavior: 'instant' })` |
| 2.7 nothing else changes | no `focus()`, `preventDefault`, `tabIndex`, key handling or selection change |

**Where it differs from the replica it was measured as** (`settle7`, M3 round 9 non-blocking 3): the module follows the spec. After `dragend`, any buttonless mouse or pen move ends the drag press (the replica required the same pointer), and window `blur` restarts the 500 ms when it ends a press (the replica did not). Task 4 Step 5 re-runs every replica script against the module itself.

### Component changes

`modal.tsx` (import, comment, `ref`, `scroll-py-1`):

```diff
--- a/packages/ui/src/base/modal.tsx
+++ b/packages/ui/src/base/modal.tsx
@@ -1,6 +1,7 @@
 'use client';
 import { useId } from 'react';
 import type { ReactNode } from 'react';
+import { revealFocusedTextarea } from '../internal/focus-reveal';
 import { useDialogBehavior } from '../internal/use-dialog-behavior';
 
 export interface ModalProps {
@@ -38,8 +39,14 @@ export function Modal({ open, onClose, title, children }: ModalProps) {
             so their action rows stay outside the scroll. p-1 is room for the
             children's focus rings inside this scrollport; -mx-1 -mb-1 mt-3
             keep the children where mt-4 put them. Not focusable:
-            useDialogBehavior's focus order is unchanged. */}
-        <div data-modal-content className="-mx-1 -mb-1 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto p-1">
+            useDialogBehavior's focus order is unchanged. scroll-py-1 and
+            revealFocusedTextarea keep a focused child and its ring in view
+            (#272 O-1, spec §6.3 invariant 2). */}
+        <div
+          ref={revealFocusedTextarea}
+          data-modal-content
+          className="-mx-1 -mb-1 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto scroll-py-1 p-1"
+        >
           {children}
         </div>
       </div>
```

`form-dialog.tsx`:

```diff
--- a/packages/ui/src/base/dialogs/form-dialog.tsx
+++ b/packages/ui/src/base/dialogs/form-dialog.tsx
@@ -2,6 +2,7 @@
 import type { FormEvent, ReactNode } from 'react';
 import { Modal } from '../modal';
 import { Button } from '../button';
+import { revealFocusedTextarea } from '../../internal/focus-reveal';
 
 export interface FormDialogProps {
   open: boolean;
@@ -45,9 +46,15 @@ export function FormDialog({
       {/* #272 spec §6.2 item 3: the form shrinks inside Modal's capped
           content area, the children scroll in one region, and the pinned
           message and the action row stay on screen below it. -m-1 p-1 keeps
-          the layout while leaving room for focus rings. */}
+          the layout while leaving room for focus rings. scroll-py-1 and
+          revealFocusedTextarea keep a focused field and its ring in view
+          (#272 O-1, spec §6.3 invariant 2). */}
       <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
-        <div data-dialog-scroll className="-m-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-1">
+        <div
+          ref={revealFocusedTextarea}
+          data-dialog-scroll
+          className="-m-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto scroll-py-1 p-1"
+        >
           {children}
         </div>
         {pinnedMessage ? (
```

### Evidence the plan's code works (prototype; no worktree change, no database)

Run on 2026-12-12 in a `git archive` copy of `ded24ad` (`/tmp/claude-1000/s/155349133643/scratchpad/o1-272/p4/`, `pnpm install --offline --frozen-lockfile`, plus a local `git init`), with this plan's code applied. Revisions 5 and 6 change only the tests; the module and the component diffs are byte-identical to revision 4's. Archived in `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/investigation/plan-r6-prototype/` (manifest `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/investigation/plan-r6-prototype.sha256`, 74 files, verified with `cd .superpowers/sdd/2026-12-11-dialog-focus-ring-plan/investigation/plan-r6-prototype && sha256sum -c ../plan-r6-prototype.sha256`; `prototype.diff` SHA-256 `35409d529382f409b9a3820e323615420d103c3b9184c86288a0cb3dded454e7` is exactly the five Scope files). Revision 4's and 5's evidence stay unchanged in `plan-r4-prototype/` and `plan-r5-prototype/` (its 74-file manifest still verifies).

| Check | Result |
| --- | --- |
| Fail-first, components at `ded24ad` | `modal.test.tsx` 6 failed, 4 passed; `form-dialog.test.tsx` 36 failed, 23 passed (`task1-fail-first-modal.txt`, `task1-fail-first-form-dialog.txt`) |
| Pass, with the fix | the two files 69 passed (`task2-pass.txt`); `@clensy/ui` 181 passed (132 + 7 + 42) (`ui-all.txt`); 20 shuffled orders, 69/69 each (`shuffle.txt`) |
| Break runs | all 19 rows of Task 2 Step 3 (the 7 `[C]` guards, c4 also across both files, t1, and the pins p1–p9b) fail exactly as tabled, each on its own file; `break-runs.txt` records each edit, the command and the failures; the module restores byte-identical after each |
| `@clensy/ui` build; web `tsc --noEmit` | exit 0 (`build.txt`, `tsc-web.txt`) |
| Turbo lint and test (with the `pnpm` shim of Task 4) | lint 6/6 tasks, test 10/10 tasks, exit 0; `@clensy/ui` 181, web 3061 (`turbo-lint.txt`, `turbo-test.txt`; the copy needs a local `git init` for `use-detail-drawer.guard.test.ts`, which runs `git ls-files`) |
| Replica re-run (Task 4 Step 5, `replica/run.sh`, from an empty folder) | Compiled module byte-identical to revision 4's replica build. `human4` now measures visibility (`vis`); the first fresh run (`replica-run1.txt`) differed from revision 5's expected results only by that new field (identical once `vis` is removed), and every other script was equal, so its `human4` became the new expected result. A second run from another empty folder (`replica-run2.txt`) gives `PASS`: all 17 scripts equal; 84/84 pointer cases match the scroll-padding-only build, and in all 84 the textarea and its 2 px ring are **measured** fully inside the scrollport, where the scroll-padding-only build leaves all 84 clipped by 35 or 60 px at the bottom; 1,488 keyboard moves match immediate correction with no ring clipped; 58 samples while a button is held, no correction among them |

## Resolution of M5 round 2

| Round 2 finding | Revision 4 |
| --- | --- |
| **B1** lint, `record-key-order` | Every object literal in the tests and the module is key-ordered as the rule wants (`rect()` returns `{ bottom, height, left, right, toJSON, top, width, x, y }`; `PointerEvent` init leads with `pointerId`). Functions follow `contextforge/function-order` (exported first). Lint exit 0 on the prototype (Task 4 Step 2). |
| **B2** pointer exclusion broke for touch and labels | Replaced by the spec's press tracker and 500 ms settling (item 2.2). Tests cover label clicks, a touch held 700 ms with focus after `touchend`, and double-clicks. |
| **B3** Task 3 could not reach a partly hidden textarea in dialogs that fit | Task 3 first **measures** which dialog overflows at which size, in the state that shows its textarea (spec §7.3 item 3.1), and runs a case only where it can apply; every case that cannot apply is named. The direct-`Modal` path is claimed as **real-app covered only if** the invoice void dialog (or another direct `Modal` consumer) is measured to overflow; otherwise its coverage is unit and replica only, and Task 3 says so (see "Coverage"). |
| **B4** guards are characterization tests | The 7 guards are labelled `[C]`, and Task 2 Step 3 has a separate break run for each, with the expected failing test named. Global Constraints no longer says break runs are not needed. |
| N1 scroll order | Corrected: Chromium's focus scroll runs before `focusin` for keyboard and code focus; the correction runs after it, in the same task (spec 2.3). For pointer focus Chromium does not scroll. |
| N2 `preventScroll` | Spec 2.5: textareas are corrected even under `preventScroll`; no caller passes it at `ded24ad` (Task 4 Step 6 re-checks). |
| N3 CSS zoom | The correction is textarea-only, so ordinary inputs are never scrolled by it; for textareas the scale is applied (test "divides the geometric gap by the rendered-to-layout scale"). |
| N4 textarea-only | Adopted (owner decision 1). |
| N5 tall threshold | Spec 2.4: tests at *h* = 192 (padding fits: scrolled to 146, 4 px margin), 196 (equal split: 148, 2 px margin) and 201 (taller than the region: no scroll) in a 200 px region with 4 px padding. Revision 3's threshold left an 8 px band uncorrected. |
| N6 untracked file | Task 4 Step 4 uses `git status --porcelain -- apps packages` as well as `git diff --stat`, so the new module is listed. |
| N7 Task 4 Step 5 | Specified: exact commands, inputs and expected results. |
| N8–N9 inventory, wording | Closeout inventory rewritten (all reviewer folders, the branch, the worktree, the replica pages). |
| N10 nesting | Spec 2.6: own-dialog check plus nearest-region check; tests for a `role="dialog"` element inside a content area and for `FormDialog`'s region inside `Modal`'s. No dialog is nested inside another dialog's region at `ded24ad`. |
| N11 sequencing | Done: spec revision 5 went through M2 and M3 (Accepted, round 9) before this revision. |

## Resolution of M5 round 3

| Round 3 finding | Revision 5 |
| --- | --- |
| **B1** no test for the `touchmove` half of the abandon rule | New test "abandons a pending correction when a touch pan scrolls the region, and corrects the next keyboard focus afresh": a touch tap focuses the textarea, then a `touchmove` on the region and a region scroll within 150 ms; after 1 s the user's position stands. It then checks that a later keyboard focus is corrected, so the test protects the spec's behaviour (the user's scroll stands, nothing is lost) and not a flag. It fails first (Task 1) and fails under break run t1, which removes the region's `touchmove` listener (Task 2 Step 3). |
| N1 `pnpm` shim | Task 4 Steps 2–3 give the shim. |
| N2 78 px | Both test comments say a `rows=3` textarea measures 78 px in Chromium and that the stubs use a round 80 px, on which no result depends. |
| N3 replica column overclaims | The coverage table now has a column for checks re-run against the shipped module (Task 4 Step 5) and one for earlier-variant evidence that is not re-run. |
| N4 comparison underspecified | Task 4 Step 5 runs `replica/run.sh`, which compiles, runs the 17 scripts and calls `replica/compare-impl.py`. The script names its only ignored fields (`log` everywhere; `ev` in `attack4` only; a 1 px `tap-pan` `end.st` tolerance) and asserts 84/84 pointer cases and 1,488 non-empty keyboard moves. Paths are rooted; the manifest command is given. |
| N5 unpinned rules | Three tests pin them: "ends a drag-and-drop press on a buttonless move of any mouse or pen, not only the dragging one" (break run p1), "restarts the 500ms when a window blur ends a held press" (p2), and "shows a textarea exactly as tall as the region whole, with no margin" (*h* = *V* = 200, p3). |
| N6 leave-and-return timing | The old test is renamed to what it does ("drops a pending correction when focus moves away before it runs, and corrects a later focus afresh"). A new test covers the 1.4 bullet: focus leaves after 100 ms and returns by keyboard within the interval; the earlier pending correction never runs. |
| N7 Task 3 table | Two rows added: "Fully visible textarea: nothing scrolls" and "Selection after long presses and drag-and-drop matches the scroll-padding-only build". |
| N8 inventory | Round 3's folder named exactly; the branch and worktree rows say they are shared with the dialog-height slice and which closeout acts on them; the worktree row gives the archive path. Every removal still needs owner approval by exact path. |
| N9 `dragstart` sets `lastPress` | No change (unobservable, as the reviewer says). |

## Resolution of M5 round 4

The owner's authorization for revision 6 also required pinning the five rules round 4 listed as unpinned. Each new test fails first (Task 1) and fails under its own break run (Task 2 Step 3).

| Round 4 finding | Revision 6 |
| --- | --- |
| **B1** no test for a touch ending at `touchcancel` | "ends a held touch at touchcancel and waits 500ms from the cancellation, not from the touch start": a touch held 1 s moves nothing; after `touchcancel`, nothing at 499 ms, whole at 500 ms. The 1 s hold means a wait measured from the touch start would correct at once, so the test fails that too. Break run p4 deletes the `touchcancel` listener. |
| N1 c4 count | Each break run uses only its guard's file, as the table's "Guard (file)" column says, with the exact command given. A separate row, c4-both, runs both files and lists its third failure (the Modal "moving up" test). |
| N2 unpinned rules | "keeps a mouse press held while it moves with the button down" (p5); "restarts the 500ms when a buttonless move clears a stale press" (p6); "clears a held touch on window blur, so the next keyboard focus is corrected at once" (p7); "ends a mouse/pen press at its pointercancel and waits 500ms from it", once per pointer type (p8); and the 150 ms boundary, once for `wheel` and once for `touchmove`: a region scroll 149 ms after the input abandons the correction, one 151 ms after it does not (p9a lowers the window to 149 ms, p9b raises it to 152 ms). The spec says "within 150 ms", so the tests take no position on the instant at exactly 150 ms. |
| N3 blur test relied on jsdom | Replaced by "restarts the 500ms when the window loses focus during a held press, for the focus that returns": the textarea blurs and the window blurs, as in a browser, which drops the pending correction; focus returns 100 ms later and, because the blur ended the press, is treated as pointer-originated: nothing until 500 ms after the blur. Break run p2. |
| N4 "shown whole" was a scroll check | `human4` now measures visibility: the textarea's border box grown by its focus ring (the largest computed `box-shadow` spread) against the region's scrollport, as `vis.clipTop` and `vis.clipBottom`. `compare-impl.py` counts a case visible only when the ring is at least 2 px and both clips are 0, and prints how many cases the scroll-padding-only build leaves clipped, so the measurement cannot pass vacuously. |
| N5 inert replica fields | `compare-impl.py` and "Coverage" say that, against the module, `__pressTracker` is a stub, so `held`, `dragging`, `lastDown`, `presses`, `touches` and the `H`/`D` flags are constants that prove nothing; scroll positions, corrections, focus, selection and `vis` are the evidence. |
| N6 Task 4 Step 5 | `INV` is set first; the run takes about 8.5 minutes, so it is started in the background or with a timeout of at least 15 minutes. |
| N7 inventory wording | The branch and worktree rows answer "No": #272's dialog-height slice created them. Round 4's folder is named. |
| N8 redundant cancel paths | No change, as the reviewer judged. |
| N9 long comment lines | Rewrapped. |
| Reset between tests | The per-test reset now also ends any touch directly (a `touchend` with no touches), so a break run of the blur rule (p7) fails only its own test instead of every later one. |

**M4 notes carried from M3** (rounds 5, 7, 8 and 9): SSR guard (`typeof window`); the shared tracker is reset per test by a window `blur` and a 60 s clock advance, with fake timers installed once per `describe` because fake `performance.now()` restarts at 0 on every install; jsdom 29.1.1 has `PointerEvent` and `TouchEvent` but no `DragEvent` (tests dispatch a plain `Event` of the drag type) and no `Element.scrollTo` (tests stub it per region); `packages/ui` tests opt in to jsdom per file (`// @vitest-environment jsdom`, already present in both files); strict mode's double mount is handled by the ref cleanup.

## Coverage: what each layer proves

"Re-run against the module" means Task 4 Step 5: the shipped `focus-reveal.ts`, compiled, in the replica pages, compared field by field with the expected results. "Earlier variants only" means M3 evidence from the replica builds `settle3`–`settle7` (`investigation/textarea-only/settle*-variant/`), which the module was shown to match on every re-run script but which is **not** re-run against the module. Against the module, the replica's `__pressTracker` is a stub, so its `held`, `dragging`, `lastDown`, `presses` and `touches` fields and the `H`/`D` flags are constants and prove nothing about press tracking; press tracking is proved by the unit tests and, in the replica, by scroll positions, correction counts, focus and selection.

| Behavior | Unit (jsdom, stubbed geometry and clock) | Replica, re-run against the module | Replica, earlier variants only | Real app (Task 3, only if authorized) |
| --- | --- | --- | --- | --- |
| Scroll padding on both regions | class assertions | walks (both region kinds) | — | ring overflow per move |
| Keyboard and code focus of a textarea, both directions | both regions | `walks-settle4`: 1,488 moves at 375×568, 1024×720, 1280×800, page zoom 1 and 1.25, ring 2 and 3 px, both region kinds; `origin4` code focus | — | dialogs that overflow, measured |
| Pointer timing: clicks, labels, double/triple-click, 5 px drag, touch tap | `FormDialog` region (shared code path): clicks, label clicks, a double-click's restart, a move with the button down and a touch tap each have a test; **no unit test performs a triple-click** (the replica does) | `human4`: 84 cases at 375×568 and 1280×800, both region kinds, the textarea and its ring **measured** fully visible after settling; `origin4`; `attack4` | — | dialogs that overflow, measured |
| **[Updated 2026-12-13, second follow-up (fu9):]** the later key press, cancelling at unmount and the exact 500 ms origin boundary are now pinned; the poll's interval value is recorded as not required (the spec states none). Originally: not pinned by any unit test (all four **untested**): the rule that a key press later than the press does **not** end or shorten a pending pointer-originated wait (untested for a later key press; a same-instant key press is tested); cancelling a pending correction at unmount; the exact 500 ms boundary of origin classification (the 499/500 ms settling outcome itself is tested); the held-press poll's interval value (the poll's existence is tested: removing it fails 12 tests; no test establishes a safe interval; see matrix D3) | **untested** | not checked | — | not run |
| Long presses, drag-and-drop, Escape, drops the page does not see; press ends at `pointerup`, `pointercancel`, `touchend`, `touchcancel`, a buttonless move, `drop` or `blur`; a move with the button down is not an end | `FormDialog` region, each end and non-end pinned except the exceptions below: (1)–(7) are **untested**; (8)–(11) were untested until the post-closeout follow-up (2026-12-13) and are now each pinned by one test: (1) window `blur` ending a drag press; (2) a buttonless move clearing only the same pointer's stale press; (3) a `drop` with no drag held not ending a press; (4) a window `blur` with nothing held not restarting the 500 ms; (5) a `touchend` that leaves another finger down not ending the touch hold; (6) the drag hold set at `dragstart` for a drag with no tracked mouse or pen press (a touch-started drag; for a mouse drag the same hold is also kept by the drag pointer staying pressed, and the tests cover the two only jointly: removing the `dragstart` flag alone leaves 69/69 passing, removing it together with the `pointercancel` drag guard fails 4, so neither is tested on its own); (7) the choice of drag pointer as the most recently added press (`focus-reveal.ts:180`), which matters only when two mouse or pen presses are held at `dragstart`; (8) a buttonless mouse or pen move that clears no press and no drag not being an end (`focus-reveal.ts:159`); (9) a mouse or pen `pointercancel` for a pointer that is not held not being an end (`focus-reveal.ts:148`); (10) another pointer's `pointerup` not ending a drag press (`focus-reveal.ts:136`); (11) another pointer's `pointercancel` during a drag ending that pointer's own press (`focus-reveal.ts:147`). In addition, "a move with the button down is not an end" is pinned only for the primary button (corrections after M7 rounds 2–5, M5 round 6 and M7 round 8, and at M9 from M7 round 9, 2026-12-12: breaking any one of the eleven leaves all 69 tests passing; all eleven rules stay required and implemented; M7 round 9 probed (10) and (11) and confirmed the code correct, with probe tests that are not in the suite). **[Updated 2026-12-13, post-closeout follow-up:]** exceptions (8)–(11) are now pinned by four of the five follow-up tests; exceptions (1)–(7) stay untested. **[Updated 2026-12-13, second follow-up (fu9):]** exceptions (1)–(7) are now each pinned by one test, and the non-primary-button move too; no exception remains untested | `r5` (hold 700), `r6`, `r6-dnd`, `g-dnd`, `g-dnd2`, `h-attack`–`h-attack4`, `dnd-end`, `dnd-pending` | — | dialogs that overflow, measured |
| Abandon on user scroll (wheel and touch pan); not on typing, anchoring or non-scrolling input | both inputs, at 0, 149 and 151 ms | `attack4`, `r4`, `r4b`, `r5`, `r6` | — | yes, where it overflows |
| Tall boundary | 192 / 196 / 200 / 201 below the region; 199 above the region (top-side clamp, added by the post-closeout follow-up) | — | *V*−9 … *V*+1 | not reachable with the app's textareas |
| Zoom and device scale | scale 2 | page zoom 1.25 (walks); device scale 1.25, 1.5, 1.75 (`r4` clicks) | page zoom 1.1; device scale 1.1–3.3 | not run |
| Nested regions, other dialogs | yes | — | yes | none exist at `ded24ad` |
| **Direct `Modal` path** (`[data-modal-content]`) | keyboard, scale, scroll ownership, nearest region, other-dialog guard | `walks-settle4` and `human4` direct-region pages | — | **only if a direct `Modal` consumer is measured to overflow**; otherwise "not covered in the real app", which the plan allows. The invoice void dialog, the only direct `Modal` consumer with a textarea, is expected to be too short to overflow. |

## Global Constraints

- **Design.** Accepted spec §6, as implemented in `ded24ad`, plus §6.3 invariant 2 and §7.3 items 1.4 and 3.1 of revision 5. Production changes: one class and one `ref` on each of two elements, and one new internal module.
- **Dimensions.** No change to any dialog's size, padding, margin or position. Short dialogs, and tall dialogs at rest, stay pixel-identical to `ded24ad`; Task 3 checks this where authorized.
- **Behavior.** No change to focus order or initial focus, `tabIndex`, Tab wrap, Escape and backdrop dismissal, busy guards, form submission (including Enter), arrow keys in radio groups, the caret or selection, or which element scrolls.
- **API.** No prop is added, removed or changed. `revealFocusedTextarea` is internal: not exported from `packages/ui/src/index.ts`.
- **TDD.** Fail-first for every regression test (Task 1). Each characterization guard is labelled `[C]` and has its own break run (Task 2 Step 3). Commits happen only with owner authorization.
- **No stash.** Break runs edit a scratch copy of `focus-reveal.ts` and restore it, checked with `cmp`.
- **Not run without authorization.** Task 3 uses `dialog272_dev` (see its precondition). The replica runs need no database.

## Non-goals of this plan

- Ring styles of individual controls; `ConfirmDialog`'s description region; horizontal scrolling; scroll containers outside `Modal` and `FormDialog` (such as the detail drawer).
- Firefox, Safari, real touch devices and headed-browser popups (spec 2.6 "Not verified").
- A committed browser-test framework. Real-layout behavior is checked by the replica (Task 4 Step 5) and the scripted real-app check (Task 3).
- `ded24ad` and its M6 and M7 records, which stay as they are.

## Review Focus

The M5 reviewer should challenge these directly:

1. **Spec fidelity.** Does the module implement every rule of spec §6.3 items 2.1–2.7 (revision 5), including the drag-and-drop press rules and the owner's 2026-12-12 decision? Is there any rule in the spec the module does not implement, or behavior the module adds?
2. **Tests.** Do the 49 new tests fail first for the right reason, and cover every bullet of spec §7.3 item 1.4? Is each `[C]` guard's break run the right edit? Is any test vacuous under the stubbed geometry or the fake clock?
3. **Shared tracker in tests.** Is the per-describe fake clock and per-test reset sound, or can test order change a result?
4. **Real-app coverage.** Is Task 3's measure-first rule enough to avoid claiming coverage that was not run, in particular for the direct `Modal` path?
5. **Replica re-run (Task 4 Step 5).** Is compiling the module into the replica pages a fair check of the shipped code?
6. **Scope and inventory.** Are the five files the whole change? Is the closeout inventory complete and correct?

## Tasks

### Task 0: Record the M5 decision and commit the docs (type: docs/process)

- [ ] **Step 1:** Only after M5 Accepts this plan and the owner authorizes commits: record the M5 decision row; commit the spec revision 5 and this plan (and, if the owner includes them, the uncommitted dialog-height plan and `docs/superpowers/README.md` changes) in the commits the owner approves. Expected: `git status --porcelain -- docs` lists nothing for the committed files.

### Task 0A: Baseline (type: code — environment)

- [ ] **Step 1:** In `/home/rex/Project/clensy-platform/.worktrees/272`, on `ded24ad` plus the docs commits, run:
  - `corepack pnpm --filter @clensy/ui exec vitest run`. Expected: 132 passed.
  - `corepack pnpm --filter web exec vitest run`. Expected: 3061 passed.

  Record both counts in `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/baseline.md`.

### Task 1: Regression and guard tests, fail-first (type: code, TDD) — spec §6.3 invariant 2, §7.3 item 1.4

**Files:** `packages/ui/src/base/modal.test.tsx`, `packages/ui/src/base/dialogs/form-dialog.test.tsx`

- [ ] **Step 1: `modal.test.tsx`.** Change the imports:

```tsx
import { FormDialog } from './dialogs/form-dialog'; // added, above the existing Modal import
import { Modal } from './modal';
```

  Append at the end of the file:

```tsx
// #272 O-1 (spec §6.3 invariant 2, revision 5; §7.3 item 1.4). Geometry is
// stubbed as in form-dialog.test.tsx: the content area spans viewport
// y 100–300, 200px visible, with 4px scroll padding. A rows=3 textarea with
// the app's classes measures 78px in Chromium; the stubs use a round 80px,
// and no result depends on the exact height. These cases need no pointer,
// so the clock is not faked; each test starts with a window blur and a key press, so earlier presses in the
// file cannot make its focus pointer-originated.
describe('Modal focus visibility (#272 O-1)', () => {
  function rect(top: number, height: number): DOMRect {
    return { bottom: top + height, height, left: 0, right: 300, toJSON: () => ({}), top, width: 300, x: 0, y: top } as DOMRect;
  }

  function stubRegion(area: HTMLElement, overflow = true) {
    Object.defineProperty(area, 'clientHeight', { configurable: true, value: 200 });
    Object.defineProperty(area, 'scrollHeight', { configurable: true, value: overflow ? 1000 : 200 });
    area.style.scrollPaddingTop = '4px';
    area.style.scrollPaddingBottom = '4px';
    area.getBoundingClientRect = () => rect(100, 200);
    area.scrollTo = ((options: ScrollToOptions) => {
      area.scrollTop = options.top ?? area.scrollTop;
    }) as typeof area.scrollTo;
  }

  function paintVoidLike(): { area: HTMLElement; reason: HTMLTextAreaElement } {
    act(() =>
      root.render(
        <Modal open onClose={() => {}} title="Void">
          <input aria-label="Amount" />
          <textarea aria-label="Reason" rows={3} />
        </Modal>,
      ),
    );
    const area = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    stubRegion(area);
    const reason = panel().querySelector<HTMLTextAreaElement>('textarea')!;
    reason.getBoundingClientRect = () => rect(280, 80); // partly below: bottom 360, visible to 296
    return { area, reason };
  }

  function tabTo(element: HTMLElement) {
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
      element.focus();
    });
    expect(document.activeElement).toBe(element);
  }

  beforeEach(() => {
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' }));
  });

  it('pads the content area so the browser stops 4px short of its edge', () => {
    const area = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    expect(area.classList).toContain('scroll-py-1');
    expect(area.classList).toContain('p-1');
  });

  it('shows a textarea partly below the content area whole when the keyboard moves focus down to it', () => {
    const { area, reason } = paintVoidLike();
    tabTo(reason);
    expect(area.scrollTop).toBe(64);
  });

  it('shows a textarea partly above the content area whole when the keyboard moves focus up to it', () => {
    const { area, reason } = paintVoidLike();
    area.scrollTop = 500;
    reason.getBoundingClientRect = () => rect(90, 80); // top 90, visible from 104
    tabTo(reason);
    expect(area.scrollTop).toBe(486);
  });

  it('scrolls only the content area: not the page, the panel or anything else', () => {
    const { area, reason } = paintVoidLike();
    const page = document.scrollingElement ?? document.documentElement;
    const scrolls: string[] = [];
    for (const element of [page, panel(), panel().parentElement!]) {
      element.scrollTo = (() => scrolls.push(element.tagName)) as typeof element.scrollTo;
    }
    tabTo(reason);
    expect(area.scrollTop).toBe(64);
    expect(scrolls).toEqual([]);
    expect(page.scrollTop).toBe(0);
    expect(panel().scrollTop).toBe(0);
  });

  it('divides the geometric gap by the rendered-to-layout scale (CSS zoom)', () => {
    const { area, reason } = paintVoidLike();
    Object.defineProperty(area, 'clientHeight', { configurable: true, value: 100 });
    Object.defineProperty(area, 'offsetHeight', { configurable: true, value: 100 });
    tabTo(reason); // scale 2: limit 300 − 4·2 = 292, gap 68, scroll 34
    expect(area.scrollTop).toBe(34);
  });

  it('scrolls only the nearest region: the FormDialog region, not the Modal content area around it', () => {
    act(() =>
      root.render(
        <FormDialog open onClose={() => {}} title="Notes" onSubmit={() => {}} submitLabel="Save">
          <input aria-label="Name" />
          <textarea aria-label="Notes" rows={3} />
        </FormDialog>,
      ),
    );
    const outer = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    const inner = panel().querySelector<HTMLElement>('[data-dialog-scroll]')!;
    stubRegion(outer);
    stubRegion(inner);
    const notes = panel().querySelector<HTMLTextAreaElement>('textarea')!;
    notes.getBoundingClientRect = () => rect(280, 80);
    tabTo(notes);
    expect(inner.scrollTop).toBe(64);
    expect(outer.scrollTop).toBe(0);
  });

  it('does not correct a textarea that belongs to another dialog inside the content area (guard) [C]', () => {
    act(() =>
      root.render(
        <Modal open onClose={() => {}} title="Outer">
          <div role="dialog" aria-label="Drawer">
            <textarea aria-label="Drawer notes" rows={3} />
          </div>
        </Modal>,
      ),
    );
    const area = panel().querySelector<HTMLElement>('[data-modal-content]')!;
    stubRegion(area);
    const notes = area.querySelector<HTMLTextAreaElement>('textarea')!;
    notes.getBoundingClientRect = () => rect(280, 80);
    tabTo(notes);
    expect(area.scrollTop).toBe(0);
  });
});
```

- [ ] **Step 2: `form-dialog.test.tsx`.** Change the `vitest` import:

```tsx
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
```

  Append at the end of the file:

```tsx
// #272 O-1 (spec §6.3 invariant 2, revision 5; §7.3 item 1.4). jsdom has no
// layout, so the region's geometry is stubbed: it spans viewport y 100–300,
// 200px visible, with the 4px scroll padding scroll-py-1 gives it in the
// browser (inline here, since jsdom has no Tailwind). A rows=3 textarea with
// the app's classes measures 78px in Chromium; the stubs use a round 80px,
// and no result depends on the exact height. jsdom has no Element.scrollTo,
// so the region gets one that sets scrollTop. The press tracker is shared by the module for the whole file,
// so the fake clock is installed once for this block (fake performance.now()
// restarts at 0 on each install and must only move forward), and every test
// starts with no touch held, a window blur (clears held presses) and the
// clock 60s past any earlier press or key press.
describe('FormDialog focus visibility (#272 O-1)', () => {
  function rect(top: number, height: number): DOMRect {
    return { bottom: top + height, height, left: 0, right: 300, toJSON: () => ({}), top, width: 300, x: 0, y: top } as DOMRect;
  }

  function openNotes(overflow = true): {
    label: HTMLLabelElement;
    name: HTMLInputElement;
    notes: HTMLTextAreaElement;
    region: HTMLElement;
  } {
    act(() =>
      root.render(
        <FormDialog open onClose={() => {}} title="Address" onSubmit={() => {}} submitLabel="Save">
          <input aria-label="Name" />
          <label htmlFor="notes">Notes</label>
          <textarea id="notes" rows={3} />
        </FormDialog>,
      ),
    );
    const region = document.querySelector<HTMLElement>('[data-dialog-scroll]')!;
    Object.defineProperty(region, 'clientHeight', { configurable: true, value: 200 });
    Object.defineProperty(region, 'scrollHeight', { configurable: true, value: overflow ? 1000 : 200 });
    region.style.scrollPaddingTop = '4px';
    region.style.scrollPaddingBottom = '4px';
    region.getBoundingClientRect = () => rect(100, 200);
    region.scrollTo = ((options: ScrollToOptions) => {
      region.scrollTop = options.top ?? region.scrollTop;
    }) as typeof region.scrollTo;
    const notes = document.querySelector<HTMLTextAreaElement>('textarea')!;
    notes.getBoundingClientRect = () => rect(280, 80); // partly below: bottom 360, visible to 296
    return {
      label: document.querySelector<HTMLLabelElement>('label')!,
      name: document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!,
      notes,
      region,
    };
  }

  function pointer(type: string, target: EventTarget, buttons: number, pointerType = 'mouse', pointerId = 1) {
    act(() => {
      target.dispatchEvent(new PointerEvent(type, { pointerId, bubbles: true, buttons, pointerType }));
    });
  }

  function click(target: EventTarget) {
    pointer('pointerdown', target, 1);
    pointer('pointerup', target, 0);
  }

  function drag(type: string, target: EventTarget) {
    // jsdom 29 has no DragEvent; the tracker reads only the event type.
    act(() => {
      target.dispatchEvent(new Event(type, { bubbles: true }));
    });
  }

  function touch(type: string, target: EventTarget, touches: number) {
    act(() => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, 'touches', { value: { length: touches } });
      target.dispatchEvent(event);
    });
  }

  function key(name: string, init: KeyboardEventInit = {}) {
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { ...init, key: name }));
    });
  }

  function focus(element: HTMLElement) {
    act(() => element.focus());
    expect(document.activeElement).toBe(element);
  }

  function wait(ms: number) {
    act(() => {
      vi.advanceTimersByTime(ms);
    });
  }

  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    // A touchend with no touches left also resets the touch count directly,
    // so a test whose touch never ends cannot hold the next one.
    const touchEnd = new Event('touchend');
    Object.defineProperty(touchEnd, 'touches', { value: { length: 0 } });
    window.dispatchEvent(touchEnd);
    window.dispatchEvent(new Event('blur'));
    vi.advanceTimersByTime(60_000);
  });

  it('pads the region so the browser stops 4px short of its edge', () => {
    openForm(false);
    const region = document.querySelector<HTMLElement>('[data-dialog-scroll]')!;
    expect(region.classList).toContain('scroll-py-1');
    expect(region.classList).toContain('p-1');
  });

  it('shows a textarea partly below the region whole at once when the keyboard moves focus down to it', () => {
    const { notes, region } = openNotes();
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('shows a textarea partly above the region whole at once on code focus', () => {
    const { notes, region } = openNotes();
    region.scrollTop = 500;
    notes.getBoundingClientRect = () => rect(90, 80); // top 90, visible from 104
    focus(notes);
    expect(region.scrollTop).toBe(486);
  });

  it('waits for a held press to end and then 500ms before showing a clicked textarea whole', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1);
    focus(notes);
    wait(2000);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('restarts the 500ms when another press starts within it (a double-click)', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(300);
    click(notes);
    wait(300);
    expect(region.scrollTop).toBe(0);
    wait(200);
    expect(region.scrollTop).toBe(64);
  });

  it('treats focus from a label click as pointer-originated', () => {
    const { label, notes, region } = openNotes();
    click(label);
    focus(notes);
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('moves nothing during a double-click right after a mouse press held over 500ms', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1);
    focus(notes);
    wait(700);
    pointer('pointerup', notes, 0);
    wait(150);
    click(notes);
    wait(100);
    click(notes);
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a drag-and-drop held through pointercancel and dragend until its drop', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    pointer('pointerdown', notes, 1);
    drag('dragstart', notes);
    pointer('pointercancel', notes, 1);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    drag('drop', notes);
    drag('dragend', notes);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('moves nothing after Escape cancels a drag while the button stays down', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    pointer('pointerdown', notes, 1);
    drag('dragstart', notes);
    pointer('pointercancel', notes, 1);
    drag('dragend', notes); // Escape: dragend with the button still down
    wait(1500);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('holds a drag the page never sees dropped until a buttonless move, delaying keyboard focus too', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name);
    pointer('pointercancel', name, 1);
    drag('dragend', name); // dropped outside the window: no drop, no pointerup
    key('Tab');
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointermove', document.body, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('ends the hold of a dragstart cancelled by page code at its pointerup', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name); // cancelled: no pointercancel, no dragend
    pointer('pointerup', name, 0);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('ends the hold of a drag whose dragend never reaches the document at the next buttonless move', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name);
    pointer('pointercancel', name, 1); // source removed: its dragend is not seen
    pointer('pointermove', document.body, 0);
    wait(500);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('treats focus arriving after a touch held over 500ms as pointer-originated', () => {
    const { notes, region } = openNotes();
    touch('touchstart', notes, 1);
    pointer('pointerdown', notes, 0, 'touch', 2);
    pointer('pointercancel', notes, 0, 'touch', 2); // a pan begins; the finger stays down
    wait(700);
    touch('touchend', notes, 0);
    focus(notes); // after touchend, then the compatibility mouse events
    act(() => {
      notes.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      notes.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      notes.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a touch held from touchstart to touchend even after a pointercancel', () => {
    const { notes, region } = openNotes();
    touch('touchstart', notes, 1);
    pointer('pointercancel', notes, 0, 'touch', 2);
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    touch('touchend', notes, 0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('ends a held touch at touchcancel and waits 500ms from the cancellation, not from the touch start', () => {
    const { notes, region } = openNotes();
    touch('touchstart', notes, 1);
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0); // still held: nothing moves
    touch('touchcancel', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('clears a held touch on window blur, so the next keyboard focus is corrected at once', () => {
    const { name, notes, region } = openNotes();
    touch('touchstart', name, 1); // its touchend is never seen
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('keeps a mouse press held while it moves with the button down', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1);
    focus(notes);
    pointer('pointermove', notes, 1); // a drag-selection in progress
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointerup', notes, 0);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('restarts the 500ms when a buttonless move clears a stale press', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1); // its pointerup is never seen
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointermove', document.body, 0); // the same mouse, no button held
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it.each(['mouse', 'pen'])('ends a %s press at its pointercancel and waits 500ms from it', (pointerType) => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1, pointerType, 3);
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointercancel', notes, 0, pointerType, 3);
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('makes the next focus keyboard-originated after a key press, without shortening a pending wait', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    key('a');
    wait(100);
    expect(region.scrollTop).toBe(0);
    wait(400);
    expect(region.scrollTop).toBe(64);
    region.scrollTop = 0;
    focus(name);
    click(name);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('does not count modifier-only or IME-composition key presses as keyboard input', () => {
    const { notes, region } = openNotes();
    click(notes);
    key('Shift');
    key('a', { isComposing: true });
    key('Process', { keyCode: 229 });
    focus(notes);
    expect(region.scrollTop).toBe(0);
    wait(500);
    expect(region.scrollTop).toBe(64);
  });

  it('abandons a pending correction when a touch pan scrolls the region, and corrects the next keyboard focus afresh', () => {
    const { name, notes, region } = openNotes();
    touch('touchstart', notes, 1);
    touch('touchend', notes, 0);
    focus(notes);
    wait(100);
    act(() => {
      region.dispatchEvent(new Event('touchmove'));
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll')); // within 150ms of the touch move
    });
    wait(1000);
    expect(region.scrollTop).toBe(40); // the user's scroll stands; no correction ran
    key('Tab');
    focus(name);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(104); // 40 + 64: a new focus is classified and corrected afresh
  });

  it('does not run an earlier pending correction when focus leaves and returns within the interval', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    wait(100);
    focus(name);
    wait(100);
    key('Tab');
    focus(notes); // keyboard-originated: corrected at once
    expect(region.scrollTop).toBe(64);
    act(() => {
      region.scrollTop = 0; // reset, with no wheel or touch input
    });
    wait(1000);
    expect(region.scrollTop).toBe(0);
  });

  it('ends a drag-and-drop press on a buttonless move of any mouse or pen, not only the dragging one', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1);
    drag('dragstart', name);
    pointer('pointercancel', name, 1);
    drag('dragend', name); // dropped where the page sees no drop
    key('Tab');
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    pointer('pointermove', document.body, 0, 'pen', 9); // another pointer, no buttons held
    wait(499);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it('restarts the 500ms when the window loses focus during a held press, for the focus that returns', () => {
    const { notes, region } = openNotes();
    pointer('pointerdown', notes, 1); // its pointerup is never seen
    focus(notes);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    act(() => {
      notes.blur(); // as the browser does when the window loses focus
      window.dispatchEvent(new Event('blur'));
    });
    wait(100);
    focus(notes); // the window regains focus and the textarea with it
    expect(region.scrollTop).toBe(0); // pointer-originated: within 500ms of the blur that ended the press
    wait(399);
    expect(region.scrollTop).toBe(0);
    wait(1);
    expect(region.scrollTop).toBe(64);
  });

  it.each(['wheel', 'touchmove'])('abandons a pending correction when the region scrolls 149ms after a %s', (input) => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event(input));
    });
    wait(149);
    act(() => {
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll'));
    });
    wait(1000);
    expect(region.scrollTop).toBe(40); // the user's scroll stands
    key('Tab');
    focus(name);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(104); // a new focus is corrected afresh
  });

  it.each(['wheel', 'touchmove'])('still corrects when the region scrolls 151ms after a %s', (input) => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event(input));
    });
    wait(151);
    act(() => {
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll'));
    });
    wait(1000);
    expect(region.scrollTop).toBe(104);
  });

  it('abandons a pending correction when the user scrolls the region (guard) [C]', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event('wheel'));
      region.scrollTop = 40;
      region.dispatchEvent(new Event('scroll'));
    });
    wait(1000);
    expect(region.scrollTop).toBe(40);
  });

  it('still corrects after a wheel or touch move that does not scroll the region, typing, or content inserted above', () => {
    const { notes, region } = openNotes();
    click(notes);
    focus(notes);
    act(() => {
      region.dispatchEvent(new Event('wheel'));
      region.dispatchEvent(new Event('touchmove'));
    });
    wait(200);
    act(() => {
      region.scrollTop = 12; // the caret scroll while typing, or scroll anchoring
      region.dispatchEvent(new Event('scroll'));
    });
    wait(300);
    expect(region.scrollTop).toBe(76);
  });

  it('drops a pending correction when focus moves away before it runs, and corrects a later focus afresh', () => {
    const { name, notes, region } = openNotes();
    click(notes);
    focus(notes);
    focus(name);
    wait(1000);
    expect(region.scrollTop).toBe(0);
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('clears a stale press on window blur and on a buttonless move of the same pointer', () => {
    const { name, notes, region } = openNotes();
    pointer('pointerdown', name, 1); // its pointerup is never seen
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
    region.scrollTop = 0;
    focus(name);
    pointer('pointerdown', name, 1, 'pen', 7);
    pointer('pointermove', document.body, 0, 'pen', 7);
    wait(500);
    key('Tab');
    focus(notes);
    expect(region.scrollTop).toBe(64);
  });

  it('stops correcting once the dialog unmounts (guard) [C]', () => {
    const { notes, region } = openNotes();
    act(() => root.render(<></>));
    document.body.appendChild(region); // the detached region, still holding its textarea
    key('Tab');
    focus(notes);
    const scrolled = region.scrollTop;
    region.remove(); // before asserting, so a failure leaves no textarea behind
    expect(scrolled).toBe(0);
  });

  it('shows a textarea exactly as tall as the region less its padding whole, with the padding', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 192);
    focus(notes);
    expect(region.scrollTop).toBe(146);
  });

  it('shows a textarea exactly as tall as the region whole, with no margin', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 200);
    focus(notes);
    expect(region.scrollTop).toBe(150);
  });

  it('splits the free space equally for a textarea too tall for the padding but not for the region', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 196);
    focus(notes);
    expect(region.scrollTop).toBe(148);
  });

  it('does not scroll to a textarea taller than the region (guard) [C]', () => {
    const { notes, region } = openNotes();
    notes.getBoundingClientRect = () => rect(250, 201);
    focus(notes);
    expect(region.scrollTop).toBe(0);
  });

  it('does not scroll when the focused textarea is already fully visible (guard) [C]', () => {
    const { notes, region } = openNotes();
    region.scrollTop = 300;
    notes.getBoundingClientRect = () => rect(150, 80);
    focus(notes);
    expect(region.scrollTop).toBe(300);
  });

  it('does not scroll a region that does not overflow (guard) [C]', () => {
    const { notes, region } = openNotes(false);
    focus(notes);
    expect(region.scrollTop).toBe(0);
  });

  it('leaves every control other than a textarea to the browser (guard) [C]', () => {
    const { name, region } = openNotes();
    name.getBoundingClientRect = () => rect(280, 40);
    key('Tab');
    act(() => name.blur());
    focus(name);
    expect(region.scrollTop).toBe(0);
  });
});
```

- [ ] **Step 3: Fail-first run.** With `modal.tsx` and `form-dialog.tsx` still at `ded24ad`:
  - `corepack pnpm --filter @clensy/ui exec vitest run src/base/modal.test.tsx`. Expected: **6 failed, 4 passed**. The 6 failures are the 7 new tests less the `[C]` guard: the scroll-padding test (`scroll-py-1` missing) and five scroll tests (`scrollTop` 0 or 500, not the expected value). The 3 existing tests and the `[C]` guard pass.
  - `corepack pnpm --filter @clensy/ui exec vitest run src/base/dialogs/form-dialog.test.tsx`. Expected: **36 failed, 23 passed**: the 42 new tests less the 6 `[C]` guards fail (scroll-padding class missing; `scrollTop` never reaches the expected value), including the five added in revision 5 and the ten added in revision 6; the 17 existing tests and the 6 guards pass.

  Save the outputs to `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/task1-fail-first.txt`. If any of the fifteen revision 5 and 6 tests passes here, stop: it is not testing the change. They are: touch pan; leaves and returns within the interval; buttonless move of any pointer; *h* = *V*; touch cancel; blur clears touches; move with the button down; stale press restart; mouse and pen `pointercancel`; window blur and refocus; 149 ms and 151 ms, each for `wheel` and `touchmove`.

### Task 2: The module and both regions (type: code, TDD) — spec §6.3 invariant 2

**Files:** `packages/ui/src/internal/focus-reveal.ts` (new), `packages/ui/src/base/modal.tsx`, `packages/ui/src/base/dialogs/form-dialog.tsx`

- [ ] **Step 1: Implement.** Create `focus-reveal.ts` with the module in "Part 2", verbatim. Apply the two component diffs in "Component changes", verbatim.
- [ ] **Step 2: Pass run.** `corepack pnpm --filter @clensy/ui exec vitest run src/base/modal.test.tsx src/base/dialogs/form-dialog.test.tsx`. Expected: **69 passed** (10 + 59).
- [ ] **Step 3: Break runs: one per `[C]` guard, one for the touch-pan test, one per pin.** Copy `focus-reveal.ts` to `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/focus-reveal.ts.orig`. For each row, one at a time: make the edit; run **only the file named in the second column**, with `corepack pnpm --filter @clensy/ui exec vitest run src/base/dialogs/form-dialog.test.tsx` (`form-dialog`) or `corepack pnpm --filter @clensy/ui exec vitest run src/base/modal.test.tsx` (`modal`); row c4-both runs both files; then copy the original back and check it with `cmp` (expected: no output). Expected for each: exactly the failures in the last column. Save each edit, command and result to `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/task2-break-runs.txt`.

| Run | Guard (file) | Edit in `focus-reveal.ts` | Expected failures |
| --- | --- | --- | --- |
| c1 | abandons a pending correction when the user scrolls the region (`form-dialog`) | `pending.abandoned = true` → `pending.abandoned = false` | that guard, the touch-pan test and both 149 ms tests (4 failures) |
| c2 | stops correcting once the dialog unmounts (`form-dialog`) | delete `area.removeEventListener('focusin', onFocusIn);` | that guard only |
| c3 | does not scroll to a textarea taller than the region (`form-dialog`) | delete `if (rect.height > portHeight) return;` | that guard only |
| c4 | does not scroll when the focused textarea is already fully visible (`form-dialog`) | replace the two `delta` lines (`if (rect.top < top) …` / `else if (rect.bottom > bottom) …`) with `delta = rect.bottom - bottom;` | that guard, and "shows a textarea partly above the region whole at once on code focus" (2 failures) |
| c4-both | as c4, running both files (`modal` and `form-dialog`) | the same edit | c4's two, plus the Modal test "shows a textarea partly above the content area whole when the keyboard moves focus up to it" (3 failures) |
| c5 | does not scroll a region that does not overflow (`form-dialog`) | delete `if (area.scrollHeight <= area.clientHeight) return;` | that guard only |
| c6 | leaves every control other than a textarea to the browser (`form-dialog`) | `instanceof HTMLTextAreaElement` → `instanceof HTMLElement` in `onFocusIn` | that guard, plus six tests that also focus the Name input by keyboard or code (7 failures) |
| c7 | does not correct a textarea that belongs to another dialog inside the content area (`modal`) | delete the `[role="dialog"]` check line in `onFocusIn` | that guard only |
| t1 | abandons a pending correction when a touch pan scrolls the region, and corrects the next keyboard focus afresh (`form-dialog`) | delete `area.addEventListener('touchmove', onScrollInput, passive);` | that test, and the 149 ms `touchmove` test (2 failures) |
| p1 | ends a drag-and-drop press on a buttonless move of any mouse or pen, not only the dragging one (`form-dialog`) | `const draggingBefore = tracker.dragPointer !== null \|\| tracker.dragging;` → `const draggingBefore = (tracker.dragPointer !== null \|\| tracker.dragging) && tracker.dragPointer === event.pointerId;` | that test only |
| p2 | restarts the 500ms when the window loses focus during a held press, for the focus that returns (`form-dialog`) | `if (wasHeld) endPress();` → `void wasHeld;` | that test only |
| p3 | shows a textarea exactly as tall as the region whole, with no margin (`form-dialog`) | `if (rect.height > portHeight) return;` → `if (rect.height >= portHeight) return;` | that test only |
| p4 | ends a held touch at touchcancel and waits 500ms from the cancellation, not from the touch start (`form-dialog`) | delete `target.addEventListener('touchcancel', touchEnd, capture);` | that test only |
| p5 | keeps a mouse press held while it moves with the button down (`form-dialog`) | `if (event.pointerType === 'touch' \|\| event.buttons !== 0) return;` → `if (event.pointerType === 'touch') return;` | that test only |
| p6 | restarts the 500ms when a buttonless move clears a stale press (`form-dialog`) | `if (removed \|\| draggingBefore) endPress();` → `if (draggingBefore) endPress();` | that test only |
| p7 | clears a held touch on window blur, so the next keyboard focus is corrected at once (`form-dialog`) | delete the line `tracker.touches = 0;` in the `blur` listener | that test only |
| p8 | ends a mouse press / a pen press at its pointercancel and waits 500ms from it (`form-dialog`) | `if (tracker.presses.delete(event.pointerId)) endPress();` → `tracker.presses.has(event.pointerId);` | those two tests only |
| p9a | abandons a pending correction when the region scrolls 149ms after a wheel / a touchmove (`form-dialog`) | `const USER_SCROLL_MS = 150;` → `const USER_SCROLL_MS = 149;` | those two tests only |
| p9b | still corrects when the region scrolls 151ms after a wheel / a touchmove (`form-dialog`) | `const USER_SCROLL_MS = 150;` → `const USER_SCROLL_MS = 152;` | those two tests only |

- [ ] **Step 4: Full package run.** `corepack pnpm --filter @clensy/ui exec vitest run`. Expected: **181 passed**.
- [ ] **Step 5: Commit** (only with the owner's authorization): `fix(ui): show a focused textarea and every focus ring whole in dialog scroll regions (#272 O-1)`.

### Task 3: Browser check in the real app (type: code — scripted verification; no edits) — spec §7.3 item 3.1

**Precondition.** This needs the owner's **separate** authorization to start a host API and web from this worktree against the slice-owned database `dialog272_dev`. Logging in writes an audit event (`login.service.ts`), so this is a database write. Without that authorization, skip Task 3 and report it as **not run**; the coverage table then has no real-app column. Do not substitute the owner's Compose stack or the `clensy` database.

- [ ] **Step 1: Start.** API on :3100 (`DB_NAME=dialog272_dev`, `WEB_ORIGIN=http://localhost:3101`), web on :3101, as in the dialog-height Task 5 record. In the browser, abort every GraphQL mutation except login, so the check creates no data. Scripts go in `/tmp/claude-1000/s/155349133643/scratchpad/o1-272-task3/`.
- [ ] **Step 2: Measure overflow first.** At 375×568, 1024×720 and 1280×800, open each dialog with a textarea, in the state that shows it:
  - the intake dialog and the add-return-delivery dialog, with "Enter an address" chosen;
  - `ReasonDialog` (leg cancel and leg fail);
  - the invoice void dialog (direct `Modal`).

  For each, record whether its scroll region overflows (`scrollHeight > clientHeight`). Save as `task3-overflow.json`. Every later case runs only in dialog/size pairs that overflow; each pair that does not is listed as "cannot apply". **If no direct-`Modal` consumer overflows at any size, the direct-`Modal` path is recorded as not covered in the real app.**
- [ ] **Step 3: Reproduce first.** Temporarily set `modal.tsx` and `form-dialog.tsx` to their `ded24ad` content (save first; restore byte for byte; check with `cmp`). In each overflowing pair, Tab through every control, then Shift+Tab back, and use arrow keys in radio groups; reach a partly hidden textarea moving down and moving up (set the scroll position first where Tab alone does not leave one partly hidden). After each move, record the focused control, its ring overflow on all four sides against each scroll container, and each container's `scrollTop`. Expected: at least one clipped textarea event moving down and one moving up, in at least one pair. Save as `task3-before.json`. If none clips, stop and report: the reproduction failed.
- [ ] **Step 4: Verify the fix** in the same pairs, with Task 2 applied, running every case of spec §7.3 item 3.1: the walks; mouse click, 5 px drag, double- and triple-clicks with human gaps (80–450 ms), touch tap (touch emulation, named in the record) and label click on a partly hidden textarea; wheel and touch pan during the interval; typing during the interval; a scripted insertion above the textarea inside the region, and the pinned-message shrink as a separate case (`form-dialog.tsx:53–57`); mouse and touch presses held over 500 ms; drag-and-drop inside the textarea; a drag cancelled with Escape with the button held over 500 ms; a drop outside the window, then a mouse move; a release on the drag's own selection, then Tab back before and after a mouse move; a native `<select>` choice, then Tab to the textarea without moving the mouse; a horizontal wheel and a sideways swipe. Compare against a scroll-padding-only build (the fix with `revealFocusedTextarea` removed from both `ref`s, made and restored like Step 3's files).

| Check | Expected (spec §7.3 item 3.1) |
| --- | --- |
| Rings | None clipped after keyboard or code focus; no textarea ring clipped once its correction has run, within spec 2.4's bounds |
| Focus order | Identical to Step 3 |
| Ordinary controls | Each move's scroll result identical to the scroll-padding-only build; no correction fires on them |
| Pointer cases | Focus, caret and selection match the scroll-padding-only build; nothing scrolls before the press and its 500 ms interval are over |
| Long presses and drag-and-drop | Nothing scrolls while a button is held, including after Escape; nor before 500 ms after the release, `drop` or (for a drop the page does not see) the next mouse move |
| Selection after long presses and drag-and-drop | Focus, caret, selection and the textarea's value match the scroll-padding-only build |
| Fully visible textarea | Nothing scrolls, for every focus origin |
| User scroll during the interval | The user's position stands; no correction follows |
| Typing, insertion above, pinned-message shrink, non-scrolling input | The textarea is shown whole after the interval |
| Select, then Tab | Corrected at once; if a stale press delays it, the record says so (spec 2.6, not verified) |
| Scroll ownership | Only the region that holds the textarea scrolls; never the page or the panel |
| Enter | Enter in a text field of the intake dialog submits; Enter in a textarea inserts a newline |
| Dimensions and short dialogs | Panel sizes at rest equal `ded24ad`'s; short dialogs pixel-identical when opened fresh (caret hidden, animations off) |

  Save as `task3-after.json`, screenshots under `browser/`.
- [ ] **Step 5:** Stop only the servers this task started. Record in `task3-browser-check.md` the audit rows created by logging in (count and times) and the coverage outcome per dialog/size pair, including every "cannot apply" and, if applicable, "direct-`Modal` path not covered in the real app".

### Task 4: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter @clensy/ui run build` and `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0.
- [ ] **Before Steps 2–3:** turbo needs a `pnpm` binary on `PATH`. If `command -v pnpm` prints nothing, make a shim outside the repository and use it for these two steps only: `S=/tmp/claude-1000/s/155349133643/scratchpad/o1-272-task4/bin; mkdir -p $S; printf '#!/bin/sh\nexec corepack pnpm "$@"\n' > $S/pnpm; chmod +x $S/pnpm`, then prefix each command with `PATH=$S:$PATH`.
- [ ] **Step 2:** `corepack pnpm exec turbo run lint --force`. Expected: exit 0, and `git status --porcelain` shows no file changed by lint.
- [ ] **Step 3:** `corepack pnpm exec turbo run test --force`. Expected: 10/10 tasks pass; `@clensy/ui` 181, web 3061, the others unchanged from Task 0A.
- [ ] **Step 4:** `git diff --stat ded24ad -- apps packages` and `git status --porcelain -- apps packages` (the second lists the new, possibly uncommitted module). Expected together: exactly the five Scope files.
- [ ] **Step 5: Replica re-run against the shipped module, no database.** Everything it needs is in `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/investigation/`: the replica pages and `reveal.js` under `textarea-only/`, and under `plan-r6-prototype/replica/` the 17 scripts (`*-impl.mjs`), `build-impl.mjs` (compiles the module with the repository's esbuild 0.28.2 and appends `impl-wrapper.js`, which exposes it to the pages and counts `scrollTo` calls), `run.sh`, `compare-impl.py` and the expected results `expected/*-impl.json`.
  1. From the worktree, set `INV` first, then run:

     ```sh
     INV="$PWD/.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/investigation"
     sh "$INV/plan-r6-prototype/replica/run.sh" "$PWD" /tmp/claude-1000/s/155349133643/scratchpad/o1-272-task4/replica
     ```

     The working folder must not exist yet. The run takes about **8.5 minutes**; start it in the background or with a timeout of at least 15 minutes. The scripts load Playwright with `createRequire('/home/rex/.npm/_npx/9833c18b2d85bc59/node_modules/')` and run Chromium `/home/rex/.cache/ms-playwright/chromium-1234/chrome-linux64/chrome`, headless. No server, no database. Run nothing else heavy at the same time: the scripts are timing-sensitive.
  2. `compare-impl.py` compares each `<script>-impl.json` with `expected/`. It ignores **only**: the key `log` in every script (a timestamped event log); the key `ev` in `attack4` only (also a timestamped event log; in `walks-settle4` and `human4`, `ev` is data and is compared); a difference of at most 1 px in `attack4`'s `tap-pan/sp` and `tap-pan/impl` `end.st` (touch-pan timing noise, present in the no-correction `sp` build); and `h-attack`'s `escape-hold.samplesSt`, the region's position sampled every 100 ms while the mouse button is held, which Chromium's own selection autoscroll (32 px about every 16 ms) makes vary from run to run. For that last one it checks the property instead: the log shows no correction (`rev=0`) at any line before the button's `pointerup`, and `escape-hold.end` is compared exactly. It then checks, on the new results: that `human4` has 84 pointer cases, each matching the `sp` build in focus, selection and text, and in each the textarea with its focus ring is **measured** inside the region's scrollport (`vis`: ring at least 2 px from the computed `box-shadow`, `clipTop` and `clipBottom` 0); and that `walks-settle4` has 1,488 keyboard moves, each matching the immediate-correction `sync` build in focus target and scroll position, with no ring clipped on any side (measured per move). Against the module, the replica's press-tracker fields are stub constants and prove nothing (see "Coverage").
  3. Expected: the last line is `PASS`, with the lines `h-attack escape-hold: <n> samples while held, corrections while held: none`, `human4: 84 cases, 84 match sp, 84 textarea and ring measured fully visible (sp build: <m> left clipped)` with *m* > 0, and `walks-settle4: 1488 moves, 1488 match sync, 0 clipped`. Save the output as `task4-replica.txt`. Any `DIFFERS` line is a finding to investigate before M7. What this re-run covers, and what it does not, is the "re-run against the module" column of "Coverage".
- [ ] **Step 6:** `grep -rnE "preventScroll|scroll-behavior|scrollBehavior|behavior: '(smooth|instant)'" apps/web packages/ui --include=*.ts --include=*.tsx --include=*.css | grep -v node_modules`. Expected: exactly two hits: the new module's `behavior: 'instant'` line, and `apps/web/app/app/laundry/[id]/page.tsx:225` (a smooth `scrollIntoView` outside any dialog). Any other hit is a spec 2.5 or 2.6 question for the owner.

## Traceability

| Requirement (spec revision 5) | Task |
| --- | --- |
| §6.3 2.1 scroll padding; ordinary controls native | Task 1 scroll-padding tests and guard c6; Task 3 "Ordinary controls"; Task 4 Step 5 walks |
| §6.3 2.2 textarea correction, origin, timing, press tracking, abandon, drag-and-drop | Task 1 (42 `form-dialog` tests); guards c1, c2; break runs t1, p1, p2, p4–p9b; Task 3 pointer and drag cases; Task 4 Step 5 |
| §6.3 2.3 order | Task 1 keyboard and code tests (same task); Task 3 rings |
| §6.3 2.4 tall textareas | Task 1 tests 192 / 196 / 200 / 201; guard c3; break run p3 |
| §6.3 2.5 `preventScroll` | Task 4 Step 6 |
| §6.3 2.6 zoom, nesting, instant scroll | Task 1 scale, nearest-region and other-dialog tests; guard c7; Task 4 Steps 5–6 |
| §6.3 2.7 nothing else changes | Task 1 scroll-ownership test; guards c4, c5; Task 3 focus order, Enter, dimensions; existing #180/#194 suites (Task 4 Step 3) |
| §6.3 invariants 1, 3, 5 | Existing suites; no `tabIndex`; module not exported (Task 4 Step 1) |
| §7.3 item 1.4 | Task 1 |
| §7.3 item 3.1 | Task 3 (only if authorized) |

## Risks

- **Browser support.** Firefox, Safari and real touch devices are not checked (spec 2.6). Where their focus scroll already shows the textarea whole, the correction does nothing.
- **Shared tracker.** One document-wide tracker means a press anywhere on the page counts. That is the spec's rule (a press before focus is what makes the focus pointer-originated); a stale press is cleared by a buttonless move or `blur`.
- **Drops the page does not see.** Accepted by the owner (2026-12-12): for a mouse- or pen-started drag, the press stays held until the next mouse or pen move with no buttons held, or window `blur`. A touch-started drag has no tracked mouse or pen press; on a touch-only device, where no mouse or pen move occurs, its hold can persist until window `blur`. This follows the accepted drag rules (spec §6.3 item 2.2) and is recorded as a known limitation after M7, not a defect. Nothing moves meanwhile. Runtime cost of that hold (found from the code by the M7 round 6 reviewer; not measured, and not shown to be a correctness defect): while the stale hold of a touch-started drag persists, every textarea focus in a dialog region counts as pointer-originated, so its correction stays pending and `settle()` re-arms its 50 ms check (`focus-reveal.ts:62`) for as long as that textarea stays focused, until focus leaves it, its region unmounts or window `blur` ends the hold. This plan does not change the implementation or the tests to stop it. (Added after M7 round 6, owner-authorized, 2026-12-12.)
- **Database writes in Task 3.** Login audit rows in `dialog272_dev`, and only with the owner's separate authorization.

## Closeout inventory (this slice)

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `docs/272-error-contracts-dialog-constraints` (local and `origin`) | No. Created by #272's dialog-height slice, whose plan lists it too; O-1 uses it | Remove after the merge is verified, at the closeout of whichever PR merges last from this branch. If O-1 ships in a later PR from another branch, this row moves to that branch's name and the dialog-height closeout acts on this one | Local: automatic once its worktree is removed (`git branch -d`). Remote: explicit owner approval at closeout naming the branch and its tip | — |
| Worktree `/home/rex/Project/clensy-platform/.worktrees/272` | No. Created by #272's dialog-height slice; O-1 uses it | Remove after the evidence archive is verified, at the same closeout as the branch | Automatic when `CLAUDE.md` "Post-merge cleanup" conditions hold; otherwise ask, listing what would be lost | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/272/` (both slices' `.superpowers/sdd/` folders) |
| Slice evidence `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/` (including `investigation/`, its `textarea-only/pages/` replica pages, which Task 4 Step 5 needs and which must be kept until the archive is verified, `settle*-variant/`, `plan-r4-prototype/`, `plan-r5-prototype/` and `plan-r6-prototype/`) | Yes | Archive, with a `sha256sum` manifest | Automatic (local copy) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/272/` |
| Investigation, planning and M6 scratch `/tmp/claude-1000/s/155349133643/scratchpad/o1-272/`: the M3 replica pages and screenshots (`*.html`, `fresh-*.png`, `rest-*.png`) and their scripts (`gen.py`, `gen-ta.py`, `measure.mjs`, `rest.mjs`, `results.json`, `out.css`, `probe.css`, `probe.html`, `jsdom-probe.cjs`); replica working folders `js/`, `js2/` and `ta/`; prototype copy `p4/`; `p4-evidence/`, `p5-evidence/`, `p5-replica/`, `p5-replica2/`, `p5diff/`, `p6-evidence/`, `p6-replica/`, `p6-replica2/`, `p6diff/`; `shim/`; `probe/`; plan and spec drafting files (`plan-r4-skeleton.md`, `plan-r4-final.md`, `inv2.md`, `bullet.md`, `t14.md`, `t31.md`, `m5r1-row.txt`, `r4fix.py`–`r9fix.py`, `r5plan.py`, `r6plan.py`, `spec-r5-settle.py`, `p6-checks.sh`, `p6-checks.log`); `closeout/` (the docs-commit preparation: `commit1.patch`, `commit2.patch`, `msg1.txt`, `msg2.txt`, plan and README copies, the correction diffs and `replay`); and M6 helpers `m6-components.diff`, `m6diff/`, `m6-task2.sh`, `m6-task2.log`, `m6-task4.sh`, `m6-task4.log`; and `readme-before-m9.md`, the copy of `docs/superpowers/README.md` taken before its M9 edit | Yes (O-1 investigation, planning and M6) | Remove after its copies in the slice evidence are archived | Owner approval at closeout, by exact path | same |
| Task 3 scripts `/tmp/claude-1000/s/155349133643/scratchpad/o1-272-task3/` (only if Task 3 is authorized) and Task 4 folder `/tmp/claude-1000/s/155349133643/scratchpad/o1-272-task4/` (shim and replica run) | Yes (M6) | Copy into the slice evidence, then remove | Owner approval at closeout, by exact path | same |
| M3 reviewer scratch, spec revision 5: `/tmp/claude-1000/s/155349133643/scratchpad/m3r5-272/`, `m3r5b-272/`, `m3r5c-272/`, `m3r5d-272/`, `m3r5e-272/`, `m3r5f-272/`, `m3r5g-272/`, `m3r5h-272/`, `m3r5i-272/` | Yes (M3 reviewers) | Remove; the results are in the spec's M3 history row | Owner approval at closeout, by exact path | — |
| M5 reviewer scratch: `/tmp/claude-1000/s/155349133643/scratchpad/m5-o1/`, `/tmp/claude-1000/s/155349133643/scratchpad/m5r2-o1/`, `/tmp/claude-1000/s/155349133643/scratchpad/m5r3-o1/`, `/tmp/claude-1000/s/155349133643/scratchpad/m5r4-o1/` and `/tmp/claude-1000/s/155349133643/scratchpad/m5r5-o1/` (each a repository copy with `node_modules` and a local `.git`; round 5's also holds a disposable copy of this slice's `.superpowers/sdd/` folder), and, for M5 round 6, `/tmp/claude-1000/s/155349133643/scratchpad/m5r6-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, its mutation log `mutants.txt`, `install.log`, and plan extracts `comp.diff`, `orig.ts`, `plan-comp.txt`, `plan-form-tail.tsx`, `plan-modal-tail.tsx`, `plan-module.ts`), and, for M5 round 7, `/tmp/claude-1000/s/155349133643/scratchpad/m5r7-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, `install.log`, `baseline.txt`, mutation logs `mutants.txt`, `mutants2.txt`, `mutants3.txt` and `scripts/`, and plan extracts and rebuilt files `plan-module.ts`, `plan-comp1.diff`, `plan-comp2.diff`, `actual-comp.diff`, `plan-modal-tail.tsx`, `plan-form-tail.tsx`, `rebuilt-modal.test.tsx`, `rebuilt-form.test.tsx`), and, for M5 round 8, `/tmp/claude-1000/s/155349133643/scratchpad/m5r8-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, `install.log`, `baseline.txt`, the mutation log `mutants.txt` and script `scripts/mut.py`, the extracted plan module `plan-module.ts`, and `plan-c8c4a24.md`, a copy of the plan as committed in `c8c4a24`) | Yes (M5 reviewers) | Remove; the results are in the M5 rows | Owner approval at closeout, by exact path | — |
| M7 reviewer scratch: `/tmp/claude-1000/s/155349133643/scratchpad/m7-o1/` (a repository copy with `node_modules` and a local `.git`, its replica run, and the touch drag probe `probe-touchdrag.test.ts.txt`) and, for the M7 re-review (round 2), `/tmp/claude-1000/s/155349133643/scratchpad/m7r2-o1/` (a repository copy with `node_modules` and a local `.git`, its replica run in `replica/`, and its logs, including the mutation logs `mutants*.txt`) and, for M7 round 3, `/tmp/claude-1000/s/155349133643/scratchpad/m7r3-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, its replica run in `replica/`, and its logs, including the mutation logs `own.txt`, `own2.txt` and `plan-rows.txt`) and, for M7 round 4, `/tmp/claude-1000/s/155349133643/scratchpad/m7r4-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, its replica run in `replica/`, and its logs, including the mutation logs `mutants.txt` and `mut-detail.txt`) and, for M7 round 5, `/tmp/claude-1000/s/155349133643/scratchpad/m7r5-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, its replica run in `replica/`, the `pnpm` shim `bin/`, `impl.diff`, `install.log`, logs in `out/` and mutation scripts in `scripts/`) and, for M7 round 6, `/tmp/claude-1000/s/155349133643/scratchpad/m7r6-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, `install.log`, the mutation log `mutants.txt`, mutation scripts `scripts/mut.sh` and `scripts/mut2.py`, a Chromium focus-order probe `probe/p.html` and `probe/p.mjs`, and plan extracts `plan-module.ts`, `plan-comp1.diff`, `plan-comp2.diff`, `plan-modal-tail.tsx`, `plan-form-tail.tsx`) and, for M7 round 7, `/tmp/claude-1000/s/155349133643/scratchpad/m7r7-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, `install.log`, `impl.diff`, the mutation log `mutants.txt` and script `scripts/mut.py`, the probe test `probe-r7.diff` and its log `probe-roomtop.txt`, plan extracts and rebuilt files in `plan/` (`module.ts`, `modal.diff`, `form.diff`, `actual-modal.diff`, `actual-form.diff`, `modal.test.tsx`, `form.test.tsx`), and `plan-reconstructed-12a96f73.md`) and, for M7 round 8, `/tmp/claude-1000/s/155349133643/scratchpad/m7r8-o1/` (a repository copy `repo/` with `node_modules` and a local `.git`, `install.log`, logs `run-69.log`, `run-full.log`, `lint-tsc.log`, mutation logs `mutants.txt` and `mutants2.txt` and scripts `scripts/mut.py`, `scripts/mut2.py`, `scripts/mut3.py`, the probe tests `probe-r8.diff` and their log `probe-r8.txt`, diffs `impl.diff`, `plan-vs-12a96f73.diff`, `actual-comp.diff`, plan extracts `plan-module.ts`, `plan-c1.diff`, `plan-c2.diff`, `plan-modal-tail.tsx`, `plan-form-tail.tsx`, and comparison temporaries `a`, `b`, `act-modal-added`, `act-form-added`) and, for M7 round 9, `/tmp/claude-1000/s/155349133643/scratchpad/m7r9-o1/` (a repository copy `tree/` with `node_modules` and a local `.git`, logs `install.log`, `base-run.log`, `lint-tsc.log`, `impl.diff`, the mutation log `mutants.txt` and script `scripts/mut.py`, the probe tests `probe-r9.diff` and their log `probe-r9.txt`, plan diffs `plan-since-12a96f73.diff` and `plan-since-head.diff`, and plan extracts and comparison files `plan-module.ts`, `plan-c1.diff`, `plan-c2.diff`, `plan-modal-tail.tsx`, `plan-form-tail.tsx`, `act-c1.diff`, `act-c2.diff`, `act-modal-added`, `act-form-added`) | Yes (M7 reviewers) | Remove; the results are in the slice ledger and, at M9, the gate outcomes | Owner approval at closeout, by exact path | — |
| M6 executor leftovers: `/tmp/tmp.DZOeOq3kWP/` (one file, `a/x`, identical to `packages/ui/src/base/dialogs/form-dialog.tsx` at `ded24ad`) and `/tmp/tmp.BRpjgfdhU4/` (one file, `a/x`, identical to `packages/ui/src/base/modal.tsx` at `ded24ad`), both left by a mistaken command outside the session scratchpad; and `/tmp/claude-1000/s/155349133643/scratchpad/tmp.IgK5opAH6H/` (the post-M7 diff-hash re-check: `a/` holds the four dialog files at `ded24ad`, `b/` the five implementation files as in the worktree) | Yes (M6 and M7 executor) | Remove; they hold only copies of files that git or the worktree also holds | Owner approval at closeout, by exact path | — |
| Post-M7 executor check files: `/tmp/claude-1000/s/155349133643/scratchpad/pre.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/pre2.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/pre3.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/pre4.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/post2.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/post3.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/post4.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/post5.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/post6.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/post7.diff`, `/tmp/claude-1000/s/155349133643/scratchpad/impl-files-before.sha256`, `/tmp/claude-1000/s/155349133643/scratchpad/plan-before-r5edits.md` (each `pre*.diff` and `post*.diff` is a copy of the implementation diff `35409d52…54e7`; `impl-files-before.sha256` holds the five implementation files' hashes; `plan-before-r5edits.md` is the plan as M7 round 5 reviewed it, SHA-256 `18b1ad51…`) | Yes (M7 follow-up passes) | Remove | Owner approval at closeout, by exact path | — |
| ContextForge snapshots, cross-reference only: `/tmp/claude-1000/s/155349133643/scratchpad/cf-modified-before.txt` and `/tmp/claude-1000/s/155349133643/scratchpad/cf-modified-after.txt` (two identical 11-line `git status --short` listings of `/home/rex/Project/ContextForge`, created on 2026-12-11 at 20:55:03 and 20:55:13, before the O-1 work began; they are the dialog-height slice's check that the ContextForge files modified before that work were left unchanged, and are listed in that slice's inventory, `docs/superpowers/plans/2026-12-11-dialog-height-plan.md:507`; corrected after M7 round 7) | No (the dialog-height slice) | As the dialog-height plan's inventory says; this plan does not govern them | That inventory's authorization; nothing here | — |
| Database `dialog272_dev` | No (dialog-height Task 5); used again by Task 3 only if authorized | As in the dialog-height plan's "Closeout inventory amendment (post-M7)" (committed in `99b8060`) | Separate named owner approval to drop | — |

## Gate outcomes

*(Appended after M5.)*

| Gate | Outcome | Record |
| --- | --- | --- |
| M6 | **Complete** — 2026-12-12, for Tasks 0A, 1, 2 (Steps 1–4) and 4; implementation uncommitted (at the time; since committed in `fd41234`). **Not run, by owner instruction:** Task 3 (the real-app check on `dialog272_dev`, not authorized) and Task 2 Step 5 (the commit, not authorized). Task 0 was done in `c8c4a24`. **[Updated 2026-12-13:]** Task 2 Step 5 done as `fd41234` (owner: "commit by logical group"; diff identical to `35409d52…54e7`). Task 3 run after the owner's authorization: reproduction 35 clipped-textarea events on `ded24ad` (28 down, 7 up); every row of its check table passed on the fix; ReasonDialog cannot apply (no logistics leg in `dialog272_dev`) and the direct-`Modal` path is not covered in the real app (the invoice void dialog does not overflow at any size); 2 login audit rows, no other data. Record: `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/task3-browser-check.md`. | First run: evidence `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/m6/` (`m6.sha256`, `m6-tasks.sha256`). Re-executed after M5 round 8: `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/m6r2/` (`m6r2.sha256`). Both runs: baseline ui 132 / web 3061; fail-first 6 F / 4 P (modal) and 36 F / 23 P (form-dialog); 69 passed; 19/19 break runs fail as tabled, each restored; ui 181; build and web `tsc` 0; `turbo run lint --force` 6/6; `turbo run test --force` 10/10 (ui 181, web 3061, `@clensy/web` 1867, api 1719, validation 79, client 19); five Scope files; Step 6 two hits; replica PASS. Implementation-only diff SHA-256 `35409d529382f409b9a3820e323615420d103c3b9184c86288a0cb3dded454e7`. Two rulings in the ledger. |
| M7 | **Approved for merge** — 2026-12-12, round 9, by a fresh independent reviewer on the most capable model that did not implement the change or take part in earlier rounds, per `CLAUDE.md` "M7 code review". Rounds 1–8 each also approved; their non-blocking findings were documentary and were resolved in owner-authorized passes, recorded in the Status row and the ledger. | Round 9 reviewed HEAD `c8c4a24` plus the uncommitted diff `35409d52…54e7` (five files), this plan at `5e460632…`, the matrix at `b97850ed…`; 69 and 181 passed; eslint and `tsc` clean. Blocking: none. Non-blocking: two untested drag rules without matrix rows (carried forward at M9 as exceptions (10) and (11) and matrix E30 and E31); a capture-phase `keydown` observation needing no change. The approval binds to the diff hash above; compare `git patch-id --stable` when committed. |
| M8 | **N/A** — 2026-12-12 (three assessments, after M7 rounds 7, 8 and 9). | See "M8 — Refactoring: N/A" below. |
| M9 | **Complete** — 2026-12-12; uncommitted, pending owner authorization. **[Updated 2026-12-13:]** committed in `b966e37`. | See "M9 record" below. |
| M10 | **N/A** — 2026-12-12. | No workflow asset changed; see "M10" below. |

## M8 — Refactoring: N/A (2026-12-12)

**Scope reviewed:** `packages/ui/src/internal/focus-reveal.ts`, `packages/ui/src/base/modal.tsx`, `packages/ui/src/base/dialogs/form-dialog.tsx` (and their two test files), at diff `35409d52…54e7`.

**Candidates examined:**
- the two symmetric padding-clamp lines in `reveal()` (`focus-reveal.ts:233–234`), which could share a helper. Three mutants survive on those lines (top padding scale, side and clamp), so a restructuring there is not locked by tests, and the two lines map one-to-one to spec §6.3 item 2.4;
- the press-start timestamp written in three handlers (`:128`, `:167`, `:183`), which could become a `startPress()` helper: naming only;
- two lines over 100 characters (`:16`, `:234`): the repository has no formatter or `max-len` rule, and lint passes.

Any change would also diverge from this plan's verbatim code and from the 19 exact-string break runs. Each component change is a ref, a class, an import and a comment, with nothing to reduce. No maintainability improvement is worth its risk. Decision: **N/A**. No file changed.

## M9 record

> **[Note 2026-12-13:]** this record was written before the commits. Its "uncommitted" wording is historical: the implementation is committed in `fd41234`, these records in `b966e37`, and the follow-ups in later commits on PR #274. The same applies to "uncommitted" in the 2026-12-12 Gate-outcome text above.

```text
Decision: Complete (uncommitted; commit needs owner authorization)
Subject: branch docs/272-error-contracts-dialog-constraints at c8c4a24 plus the uncommitted implementation and documentation below (not merged, not pushed)
Accepted specification: docs/superpowers/specs/2026-12-11-error-contracts-dialog-height-design.md (revision 5, committed in c8c4a24)
Accepted implementation plan: this plan (revision 6, committed in c8c4a24; M5 round 8 Accepted its amended text 12a96f73…; later changes are record entries reviewed at M7)
M7: Approved for merge (round 9, fresh independent review; diff 35409d52…54e7)
M8: N/A
Documentation scope:
- docs/superpowers/README.md
- this plan (records only: the Coverage table's drag row, the Status row's amendment record, the closeout inventory, Gate outcomes, M8, M9, M10, completion report)
- the slice evidence .superpowers/sdd/2026-12-11-dialog-focus-ring-plan/coverage-matrix.md and progress.md (git-ignored)
Updated artifacts:
- docs/superpowers/README.md ← spec revision 5 (Accepted): the #272 index row now names §6.3 invariant 2, focused fields and their focus rings kept in view (O-1); plan count unchanged at 96 (the O-1 plan is committed in c8c4a24)
- this plan ← M7 round 9 non-blocking finding 1 (drag-row exceptions (10) and (11)); M7 round 9's folder (inventory); M6–M10 outcomes (Gate outcomes)
- coverage-matrix.md ← M7 round 9 finding 1 (rows E30 and E31; E13 narrowed; summary thirteen untested rules)
Not changed, with reason:
- docs/history/shipped-slices.md: it lists slices that changed the API's behavior; this slice changes web UI only
- packages/ui/README.md: it lists public components; the new module is under src/internal/ ("implementation details not part of the public export", line 37) and no component's props changed
- The #272 spec: unchanged by M9; no clarification arose from M6–M8 (its line-5 Status-row correction predates M9)
- The dialog-height plan: plans are historical records (docs/superpowers/README.md "How to read them")
- M7 round 9 finding 2 (keydown capture): matrix E1 already records it; no change
Editorial changes:
- None
Content updates:
- The README row; this plan's records; the matrix rows
Verification:
- Links: every relative link in docs/superpowers/README.md and this plan resolves (script, 0 broken)
- Heading hierarchy: no level jumps in those two files
- Status consistency: README row "Accepted" matches the spec's Status (Accepted, revision 5); this plan's Status is Accepted
- Terminology: "press", "drag press", "pointer-originated", "scroll region" as in spec §6.3 item 2.2
- Scope: git status shows docs/superpowers/README.md added to the changed paths; the five implementation files byte-identical; implementation diff unchanged
Gate: Documentation complete. Code/behavior/contracts unchanged by this stage.
```

## M10 — Workflow validation: N/A (2026-12-12)

No workflow asset changed:
- `git diff --name-only ded24ad -- docs/workflows workflow.yaml .claude` prints nothing;
- `git status --porcelain -- docs/workflows workflow.yaml .claude` prints nothing.

As in the dialog-height plan and the #42, #231 and #247 precedents, M10 is N/A (workflow spec §2.12: M10 applies only when a slice changes workflow assets).

## Slice Completion Report (M6–M10)

| Field | Result |
| --- | --- |
| Slice | #272 O-1, dialog focus visibility (spec §6.3 invariant 2) |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/272 |
| M4 | Plan **Accepted** (revision 6, `c8c4a24`) |
| M5 | Review **Accepted** (round 5; amended text Accepted at round 8) |
| M6 | **Complete** (`fd41234`); Task 3 passed (2026-12-13); follow-up tests added (see "Post-closeout follow-ups") |
| M7 | **Approved** for merge (round 9, fresh independent review; diff `35409d52…54e7`) |
| M8 | N/A |
| M9 | **Complete** (`b966e37`) |
| M10 | N/A |
| Branch | `docs/272-error-contracts-dialog-constraints` |
| PR | https://github.com/rexescario-dev/clensy-platform/pull/274 |
| Status | **Ready for merge preflight** once the follow-up's M7 approves and CI passes |

**Shipped (in PR #274):**
- A focused textarea in a `Modal` content area or `FormDialog` region is scrolled fully into view with its focus ring: at once for keyboard and code focus, after the press settles for pointer focus.
- Both regions gain `scroll-py-1`, so the browser's own focus scroll leaves the ring visible for other controls.

**Validation:**

| Check | Result |
| --- | --- |
| Tests | **Passed**: ui 181 (186 after the first follow-up, 210 after the second), web 3061, `@clensy/web` 1867, api 1719, validation 79, client 19 |
| Typecheck | **Passed**: web `tsc` 0 |
| Lint | **Passed**: turbo 6/6 |
| Build | **Passed**: `@clensy/ui` 0 |
| Package validation | **Passed**: Chromium replica PASS |
| Real-app check (Task 3) | **Passed** (2026-12-13): reproduction found; every check row passed; ReasonDialog and the direct-`Modal` path not coverable in the real app |
| M9 link check | 0 broken |

**Next Gate:** the follow-up's M7, then merge preflight for PR #274.

## Post-closeout follow-ups

Recorded under `CLAUDE.md` "Follow-up work on a shipped slice", test-only path: every file changed by the follow-up commit is a test or this plan's record (the spec's one-line Status-row correction, "not yet committed" → committed in `7ea9e0e`, is a separate docs-only commit, self-reviewed under `CLAUDE.md` "M7 code review"); no production code, configuration, migration or dependency changed; no requirement and no task changed. That is why M2–M5 were not re-run. Owner decision, 2026-12-13: add these tests to PR #274 before merge.

| Observation | Resolution | Break-run evidence (test passes on the code, fails under the mutant) |
| --- | --- | --- |
| M7 round 7: the top-side clamp of the equal split for a tall textarea is untested (matrix I2) | test "splits the free space equally for a textarea too tall for the padding above the region" | `room-top` (`focus-reveal.ts:233`, `room` → `Infinity`): 1 failed, that test |
| M7 round 8: a buttonless move that clears nothing is not an end (exception (8), matrix E28) | test "does not restart the 500ms on a buttonless move that clears no press (hover)" | `hover-endpress` (`:159` always ends): 1 failed, that test |
| M7 round 8: a `pointercancel` of an unheld pointer is not an end (exception (9), E29) | test "does not restart the 500ms on a pointercancel of a mouse pointer that is not held" | `pcancel-always-end` (`:148` always ends): 1 failed, that test |
| M7 round 9: another pointer's `pointerup` does not end a drag (exception (10), E30) | test "does not end a drag-and-drop press on another pointer's pointerup" | `pup-enddrag-any` (`:136` ends any drag): 1 failed, that test |
| M7 round 9: another pointer's `pointercancel` during a drag ends its own press (exception (11), E31) | test "ends another pointer's own press on its pointercancel during a drag" | `pcancel-drag-any` (`:147` guards any pointer): 1 failed, that test |

Evidence: `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/fu8/` (`tests.patch`, `brk.sh`, `new-breaks.txt`, `old-breaks.txt`, `worktree-runs.txt`). With the tests: `modal` + `form-dialog` 74 passed; `@clensy/ui` 186 passed; eslint clean. The 19 planned break runs were re-run with the new tests: each fails the same tests as in M6, except **p8**, which now also fails "ends another pointer's own press on its pointercancel during a drag" (p8 stops `pointercancel` from ending a press, which that test needs). Task 2 Step 3's table, which says "those two tests only" for p8, is left as written: it describes the M6 run, and this record carries the difference.

Resolving commit: "test(ui): pin five focus-reveal press and split rules found by M7 (#272 O-1 follow-up)" on PR #274 (its hash is in the PR description).

| Gate | Outcome |
| --- | --- |
| M6 | **Complete** — the five tests; break runs above; 74 and 186 passed; eslint clean |
| M7 | **Approved for merge** — 2026-12-13, a fresh independent reviewer on the most capable model (required: test code under `packages/**` is application code), scratch `/tmp/claude-1000/s/155349133643/scratchpad/m7fu-o1/`, on `git diff` SHA-256 `9bfa845c…4784` at `b966e37`. Reproduced 74 and 186, the five mutants and the 19 planned break runs. No blocking findings. Non-blocking, applied before commit: the spec edit moved to its own docs-only commit; this record completed; the Status row's "no test changed" sentence scoped; the drag-row and Tall-boundary cells updated. Non-blocking, recorded not fixed: another pointer's `pointercancel` must not end the drag hold is untested (a mutant that ends the drag there survives 74/74; matrix E32) |
| M8 | **N/A** — tests only |
| M9 | **Complete** — this section and the records above |
| M10 | **N/A** — no workflow asset changed |

Also on 2026-12-13, Task 3 ran (see Gate outcomes, M6 row), with the owner's authorization.

### Second follow-up (fu9), 2026-12-13: the rules known to be untested before this pass pinned

Owner instruction, 2026-12-13: "fix findings and minor. then run m7-m10 and commit, push". Same path and reason as above (`CLAUDE.md` "Follow-up work on a shipped slice", test-only): only `form-dialog.test.tsx`, `modal.test.tsx` and this plan's record changed. No production code, requirement or task changed. Motive: M7 rounds 6–9 and the first follow-up's review each found another untested rule, so this pass pins every rule the coverage matrix listed as untested, and sweeps spec §6.3 item 2 sentence by sentence for any more.

| Observation (matrix row) | Resolution (test) | Break run (mutant → fails) |
| --- | --- | --- |
| C1/D6 a later key press does not shorten a pointer wait | "does not shorten a pending pointer wait for a key press later than the last press" | R5 V12 → that test only |
| C6 exact 500 ms origin boundary ("less than 500 ms") | "classifies focus less than 500ms after a press end as pointer-originated, and at 500ms as code focus" | O3-origin-499, origin-le-500 → that test only |
| C2 each listed modifier key alone | "does not count the %s key alone as keyboard input" (6 cases) | one per key → its own case only |
| C3 auto-repeat counts (sweep) | "counts an auto-repeated key press as keyboard input" | `\|\| event.repeat` → that test only |
| E5 non-primary button move | "keeps a press held while it moves with only a non-primary button down" | pmove-buttons-eq1 → that test only |
| E7 exception (2) | "does not clear a stale press on another pointer's buttonless move" | U5-buttonless-any, F2a-anyptr, x-pmove-anyptr-nodrag → that test only |
| E11 exception (6) | "holds a touch-started drag-and-drop from its dragstart until its drop" | K-dragstart-nohold → that test only |
| E15 exception (3) | "does not restart the 500ms on a drop when no drag is held" | U7-drop-guard → that test only |
| E22 exception (5) | "keeps a touch held while another finger stays down after a touchend" | U3-multitouch → that test only |
| E25 exception (1) | "ends a drag-and-drop press on window blur, so the next keyboard focus is corrected at once" | U2-blur-enddrag → that test only |
| E26 exception (4) | "does not restart the 500ms when the window loses focus with nothing held" | U6-blur-always-restart → that test only |
| E27 exception (7) | "takes the most recent of two held presses as the drag, so the other one ending does not end it" | R5 V6 → that test only |
| E32 (first follow-up's M7) | "ends another pointer's own press on its pointercancel during a drag", extended to check the hold for 1000 ms before the drop | m7fu extra mutant → that test only |
| G6 cancel at unmount | "cancels a correction pending at unmount, even if its textarea is focused again" (re-focusing defeats the `activeElement` re-check, so only the cancel protects it) | U1-unmount-cancel → that test only |
| G4/G5 listeners removed at unmount (sweep) | "removes every listener it added to the region when the dialog unmounts" | O1-rm-scroll, O2-rm-focusout, rm-wheel, rm-touchmove → that test only |
| B6/B7 padding side (sweep) | "uses the top scroll padding above the region and the bottom one below it" | padding-bottom-reads-top, padding-top-reads-bottom → that test only |
| B8 `clientTop` (sweep) | "measures the scrollport inside the region's top border" | O4-clienttop → that test only |
| K1 top padding zoom (sweep) | modal: "scales the top scroll padding too when it scrolls up (CSS zoom)" | scale-top → that test only |
| E33 (fu9 M7 N1): a key press does not end a held mouse press | "does not end a held mouse press on a key press, so keyboard focus waits for the release" | M57 (`keydown` also clears presses) → that test only |
| G7 (fu9 M7 N2): no correction for a textarea that lost focus without a `focusout` | "does not scroll to a pending textarea that has lost focus without a focusout (removed from the page)" | M49 (drop the `activeElement` re-check, fr:66) → that test only |
| fu9 M7 N4: the listener test over-specified the event types and ignored `capture` | the test now asserts only that some listener was added and that each is removed with the same type, listener and capture flag | `focusin` added with `capture: true`, removed without it → that test and two others fail |

V12c (same-instant key press) also fails the existing test that already covered it. Not pinned, because the spec does not require them: D3's poll interval value; F3 at exactly 150 ms (the spec says "within 150 ms"; 149 and 151 stay pinned); B9's padding fallback; J1 `preventScroll`; `OS` in the modifier set. The `dragstart` flag alone for a mouse drag is not observable (every path that ends the drag pointer's press also ends the drag); the touch case (E11) is pinned. E27 reads the spec's "that pointer's press" as the most recently added press. M7 round 2 judged that reading consistent with the spec but not required by it, so the E27 test characterizes an implementation choice.

Evidence: `.superpowers/sdd/2026-12-11-dialog-focus-ring-plan/fu9/` (`tests.diff`, `brk.sh`, `new-breaks.txt`, `old-breaks.txt`, `runs.txt`; after the M7 fixes: `brk-r2.sh`, `new-breaks-r2.txt`, `new-breaks-r2b.txt`, `old-breaks-r2.txt`, `runs-r2.txt`). Focused suite 98 (was 74; 96 before the M7 fixes); `@clensy/ui` 210 (was 186); eslint and `tsc` 0; production files byte-identical to `c1f7864`. The 19 planned break runs and the five from the first follow-up all still fail. No test left any failure set; some gained new tests (c2, c4, c4-both, c6, t1, p4, p5, p6, p8, pup-enddrag-any), as listed in `old-breaks.txt`. After the M7 fixes, every earlier break run fails the same tests as before, except t1, which no longer also fails the listener test (N4 dropped its exact event-type list); t1 still fails both of its M6 tests. Task 2 Step 3's table is left as written, as before.

Minor records fixed in the same pass: the historical "uncommitted" wording is annotated (M9 record note; M6 gate row); the Tests row in the completion report gives the new count.

Resolving commit: "test(ui): pin every remaining focus-reveal rule the coverage matrix listed as untested (#272 O-1 follow-up)" on PR #274.

| Gate | Outcome |
| --- | --- |
| M6 | **Complete** — the tests and break runs above |
| M7 | **Approved for merge** — 2026-12-13, round 2, by a fresh independent reviewer on the most capable model (required: test code under `packages/**` is application code), on `git diff` SHA-256 `33445993…6b51d` (tests part `73b2e7d0…ff8e`) at `c1f7864`, scratch `/tmp/claude-1000/s/155349133643/scratchpad/m7fu9r2-o1/`. It reproduced 98 and 210 passing, 5 shuffled runs and every break-run file. It ran 41 of its own mutants. No blocking findings. Round 1, by a different fresh reviewer on `062ec2df…aae8` (scratch `m7fu9-o1/`), also approved. Its non-blocking findings were fixed before round 2: N1 and N2 by new tests (E33, G7); N3, the overclaimed record, reworded; N4, the listener test's exact type list and missing `capture`, relaxed and corrected. Round 2's non-blocking findings are recorded, not fixed, pending the owner: **E34**, blur during a touch-started drag, is untested (AY2 survives); **K4**, the instant scroll, is not unit-pinned (A-smooth survives); **E27** characterizes an implementation choice; and the nit that the `clientTop` test runs with the zoom-scale fallback (`offsetHeight` 0 in jsdom). |
| M8 | **N/A** — tests only |
| M9 | **Complete** — this section, lines 469–470 and the matrix |
| M10 | **N/A** — no workflow asset changed |
