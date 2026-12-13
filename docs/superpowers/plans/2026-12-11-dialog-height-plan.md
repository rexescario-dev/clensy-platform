# Shared Dialog Height Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-11 (revision 3). |
| Revision | 3 — 2026-12-11. Applies M5 round 2 non-blocking findings P2-1 to P2-5, by owner decision, and records the M5 decision: Task 2 Step 2's Expected line (P2-1), a Task 5 check and a risk for scroll-container children of a scroll region (P2-2), owner-approved authorization for temporary scratch rows (P2-3), the round 2 reviewer's copy in the inventory (P2-4), and re-indentation in Task 4 Step 3 (P2-5). No design, scope, task order or test changes. Revision 2 (uncommitted, SHA-256 `6c41d2f5fa2f950056211f02884fcab90a600ad508bdf73ca131b50a767457b5`) was the subject of M5 round 2. Revision 2 applied M5 round 1 (Returned for Revision): blocking 1 (the two initial-focus [C] tests fail in jsdom, where `offsetParent` is always null; removed, and §6.3 invariant 3 is pinned by the `tabindex` assertions), blocking 2 (focus-ring room moved inside each clipping scroll container with no horizontal overflow; Architecture and Tasks 1–2), blocking 3 (Task 6 Step 6 grep limited to production files), and non-blocking P1-1 (fixture key order) and P1-2 (inventory). Revision 1 (uncommitted, SHA-256 `5ce87bf9abdf3e4099f54f64df31b9e651a3b4d9db5c271b471632b01418378d`) was the subject of M5 round 1. |
| M5 history | **Round 1: Returned for Revision**, 2026-12-11, on revision 1. The reviewer was a fresh agent that did not author the plan or the spec and did no earlier review. It executed Tasks 1–4 in a throwaway `git archive` copy of `fe4d875` (`/tmp/claude-1000/s/155349133643/scratchpad/m5-272/`): 7 fail-first failures (5 expected, plus both focus [C] tests), `@clensy/ui` 132/134 and web 3061/3061 after the change, `tsc` clean, lint clean after reordering the fixture key. It rendered CSS equivalent to the plan's classes in headless Chrome: the cap holds, the action row stays visible with 30 fields, short content keeps its natural height, but the region's `-m-1` overflowed the content wrapper by 4px (`scrollWidth` 424 vs `clientWidth` 420) and the first input's focus ring was clipped. Not run: commits, Task 5, turbo-wide lint and test. All findings are applied in revision 2. **Round 2: Accepted, no plan blockers**, 2026-12-11, on revision 2 (SHA-256 `6c41d2f5fa2f950056211f02884fcab90a600ad508bdf73ca131b50a767457b5`). The reviewer was a second fresh agent that did not author the plan or the spec and did no earlier review. In a throwaway copy of `fe4d875` (`/tmp/claude-1000/s/155349133643/scratchpad/m5r2-272/`) it ran every fail-first, pass and break run (each as its Expected line states, apart from P2-1's wording), lint and `tsc` for both packages, and the full package suites (`@clensy/ui` 124 → 132, web 3061 → 3061). It compiled the exact `fe4d875` and revision-2 classes with Tailwind 4.3.3 and measured them in headless Chromium at 375×568 and 1280×800: no horizontal or wrapper overflow, focus rings inside every scrollport's padding box on all four sides, short dialogs pixel-identical to `fe4d875`, the panel capped with the action row and message visible at 30 fields. Not run: commits, Task 5, turbo-wide lint and test, 1024×720. Non-blocking: **P2-1** Task 2 Step 2's pinned-message test fails with a `TypeError` (null alert), not `toHaveLength`; **P2-2** a direct child of an overflowing region that is itself a scroll container (bare `<textarea>`, `overflow-hidden`) shrinks to 0px; no consumer has one today; **P2-3** the scratch rows' "Automatic" has no matching row in the `CLAUDE.md` cleanup table; **P2-4** add the round 2 reviewer's copy to the inventory; **P2-5** Task 4 Step 3 does not mention re-indenting. By owner decision, 2026-12-11, revision 3 applies P2-1 to P2-5. |
| M5 decision | **Accepted** — 2026-12-11, by the owner, on M5 round 2's outcome (Accepted, no plan blockers). The owner approved P2-1 to P2-5, applied in revision 3 as wording, a checklist item, a risk and inventory rows; they change no design, scope, task order or test. This decision covers revision 3 as committed with this row; revision 3 has not had a further independent review. It authorizes M6 for this plan only. M6 has not started, and each commit and push still needs the owner's authorization. |
| Date | 2026-12-11 |
| Tracking issue | [#272](https://github.com/rexescario-dev/clensy-platform/issues/272). This is the first follow-on slice of #272's Accepted spec (§8 order item 1). By owner decision, 2026-12-11, it is planned under #272 rather than under a new issue; no issue is created by this plan. |
| Branch | `docs/272-error-contracts-dialog-constraints`, from `origin/main` at `990da7e`. Worktree: `.worktrees/272`. Spec commits: `fe4d875` (revision 4 and the M3 decision), `0c478d0` (cites `fe4d875`). The branch name predates this slice; it is a planning detail. |
| Scope | `packages/ui` and `apps/web`. Production: `packages/ui/src/base/modal.tsx`, `packages/ui/src/base/dialogs/form-dialog.tsx`, `packages/ui/src/base/dialogs/confirm-dialog.tsx`, `apps/web/components/laundry/create-laundry-order-dialog.tsx`. Tests: `packages/ui/src/base/modal.test.tsx` (new), `packages/ui/src/base/dialogs/form-dialog.test.tsx`, `packages/ui/src/base/dialogs/confirm-dialog.test.tsx`, `apps/web/lib/laundry-list-page.interaction.test.tsx`. |
| Implements (Accepted) | [Malformed IDs, Error Reasons and Dialog Height — Design](../specs/2026-12-11-error-contracts-dialog-height-design.md), Status **Accepted** (owner, 2026-12-11, revision 4 at `fe4d875`, content SHA-256 `aa1e798ee25071ca1c22335e5f35948c4bb8da7dc404439fd3310c86bd2b5c81`). This plan implements **§6 and §7.3 only**. §4, §5, §7.1 and §7.2 are separate slices and are not touched. |
| Relies on (Accepted) | Through that spec: [Laundry collection & return delivery logistics](../specs/2026-12-11-laundry-logistics-design.md) (#42) and its plan's deviation D8, which §6.2 item 5 retires; [`@clensy/ui` boundary](../specs/2026-09-16-shadcn-ui-boundary-design.md). The dismissal contracts pinned by `form-dialog.test.tsx` (#180) and `confirm-dialog.test.tsx` (#194) stay as they are (spec §6.3 invariant 1). |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. The prop name `pinnedMessage`, the `data-modal-content`, `data-dialog-scroll` and `data-dialog-message` attributes, the Tailwind class choices, test titles and task grouping are planning decisions, not product semantics. |
| Edit anchors | Every edit is located by **quoted code**, not by line number. Line numbers are from `990da7e` and are for orientation only. |

**Goal:** `Modal`'s panel never grows past the viewport. Its title stays put and its content scrolls. `FormDialog` and `ConfirmDialog` keep their action rows on screen below a scrolling region, and `FormDialog` gains an optional `pinnedMessage` slot between that region and its action row. The laundry intake dialog drops its local 14rem cap (D8) and passes its failure alert through `pinnedMessage`. No other consumer changes.

**Architecture (layout, non-normative):**

- `Modal`: the overlay is unchanged. The panel adds `flex max-h-[calc(100dvh-2rem)] flex-col` (2rem = the overlay's `p-4` top and bottom, spec §6.2 item 1). The title gains `shrink-0`. The content wrapper becomes `data-modal-content` with `-mx-1 -mb-1 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto p-1`. Its 4px padding gives the focus rings of its children room inside its own scrollport, and the negative margins (with `mt-3` + `p-1` = today's `mt-4`) keep every child exactly where it is today. A direct consumer's child (for example the void dialog's `<form>`) is a flex item that does not shrink below its content, so when it is too tall the content wrapper scrolls (§6.2 item 2).
- `FormDialog`: the `<form>` becomes `flex min-h-0 flex-1 flex-col`, so it can shrink inside the content wrapper. Its children go in one `data-dialog-scroll` region, `-m-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-1`. The region is the scroll container that clips the fields, so its own `p-1` is their focus-ring room (§6.3 invariant 2), and its `-m-1` keeps them where they are today. The `-m-1` spends exactly the wrapper's `p-1`: the region's border box coincides with the wrapper's padding box, so the wrapper gains no scrollable overflow in either axis. (Revision 1 put the region's `-m-1 p-1` inside an unpadded wrapper, which overflowed it by 4px and clipped rings; M5 round 1.) An optional `pinnedMessage` renders in `<div data-dialog-message className="mt-4 shrink-0">` after the region. The action row adds `shrink-0`. Because the form shrinks and its region scrolls, the content wrapper itself never overflows, so the action row stays visible (§6.2 item 3).
- `ConfirmDialog`: the description `<p>` moves into a `data-dialog-scroll` region, `min-h-0 flex-1 overflow-y-auto`, a direct child of the content wrapper. The action row adds `shrink-0` (§6.2 item 4).
- No element gets a `tabIndex` (§6.3 invariant 3). The unit tests pin that directly. Initial focus itself cannot be observed in jsdom (`useDialogBehavior` filters on `offsetParent`, always null there, so it focuses the panel; `use-dialog-behavior.test.tsx` documents this), so Task 5 checks it in a browser. The panel stays the overlay's direct child, because the backdrop tests click `dialog.parentElement`.

**Tech Stack:** React 19, Tailwind v4 (`apps/web/app/globals.css` sources `packages/ui`, so new classes are generated), Vitest. `@clensy/ui` and `apps/web/lib` tests run in jsdom with `createRoot` and `act`, with no Testing Library. jsdom has no layout, so the unit tests assert structure and classes, and the layout itself is checked in a browser (Task 5, spec §7.3 item 3).

**Pre-validation:** none. No command in this plan was run before M5.

## Global Constraints

Copied from the Accepted spec §6. Every task implicitly includes them.

- The panel's height never exceeds the dynamic viewport height minus the overlay padding. Content that fits keeps its natural height, width, padding and position: no minimum height (§6.2 item 1).
- The title stays visible; `Modal`'s content area scrolls when too tall (§6.2 item 2).
- `FormDialog`: children in one scrolling region; the optional pinned message and the action row outside it, in that order; without a pinned message it renders as today apart from the cap (§6.2 item 3).
- `ConfirmDialog`: description scrolls if it must; action row stays visible; no new slot (§6.2 item 4).
- Intake dialog: local cap and region removed; `formError` through the pinned-message slot (§6.2 item 5).
- The other 12 consumer files are not edited (§6.2 item 6).
- Dismissal, focus, Escape, Tab wrap, backdrop, busy guards, `role`, `aria-modal`, `aria-labelledby` unchanged (§6.3 invariant 1).
- No focusable scroll region; no `tabIndex` added anywhere (§6.3 invariant 3).
- The submit button stays inside the `<form>`, so a click and Enter still submit (§6.3 invariant 4).
- `ModalProps` and `ConfirmDialogProps` unchanged; `FormDialogProps` gains only the optional `pinnedMessage` (§6.3 invariant 5).
- App code reaches these components only through `@clensy/ui` (§6.3 invariant 6).
- No `Co-Authored-By` trailer and no "Generated with Claude Code" line in any commit (owner's standing git instructions).

## Non-goals of this plan

- Spec §4 (malformed IDs) and §5 (error reasons): separate slices.
- Moving any other consumer's alert into `pinnedMessage` (allowed later, not required: §6.2 item 6).
- The customer combobox popup (§10 deferral 5) and browser-automation tests (§10 deferral 6).
- `DetailDrawer` and `Sheet` (§2 out of scope).
- Documentation edits. Candidates are listed under "M9 candidates".

## Review Focus

1. **Fail first.** Every new structural test fails on `990da7e`, because no `data-modal-content` or `data-dialog-scroll` element exists, no `pinnedMessage` is rendered, and the panel has no cap class (Tasks 1–4, step "fail-first run").
2. **Characterization tests.** Tests that pin behavior already correct on `main` are labelled **[C]**: one in Task 1 and two in Task 2. Each has a break run outside the committed change.
3. **Existing contracts unchanged.** The #180 and #194 dismissal suites and every `apps/web` dialog test pass without edits, apart from the one intake test Task 4 replaces.
4. **Layout is verified in a browser,** not in jsdom (Task 5).

---

### Task 0: Record the M5 decision and commit the plan (type: docs/process)

- [x] **Step 1:** Done 2026-12-11: the owner accepted the plan and authorized this commit. Runs only after M5 Accepted the plan and the owner authorized commits. Record the M5 history and decision rows in this header, then `git add docs/superpowers/plans/2026-12-11-dialog-height-plan.md` and `git commit -m "docs(272): add the Accepted plan for the shared dialog height"`. Expected: `git show --stat HEAD` lists exactly that file.

### Task 0A: Prepare the worktree (type: code — environment setup)

- [ ] **Step 1:** In `.worktrees/272`, run `corepack pnpm install --frozen-lockfile`. Expected: exit 0, and `git status --short` shows no change to `pnpm-lock.yaml`.
- [ ] **Step 2: Baseline.** Run `corepack pnpm --filter @clensy/ui exec vitest run` and `corepack pnpm --filter web exec vitest run`. Expected: all pass. Record both counts in `.superpowers/sdd/2026-12-11-dialog-height-plan/baseline.md` and use them in Task 6.

### Task 1: `Modal` cap and scrolling content area (type: code, TDD) — spec §6.2 items 1–2, §6.3 invariants 1, 3, 5; §7.3 item 1.1

**Files:**
- Create: `packages/ui/src/base/modal.test.tsx`
- Modify: `packages/ui/src/base/modal.tsx`

- [ ] **Step 1: Write the test file.**

```tsx
// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Modal } from './modal';

// #272 spec §6: the panel is capped at the viewport and its content area
// scrolls; the title stays outside it. jsdom has no layout, so structure and
// classes are asserted; the browser check in the #272 plan covers layout.
// Tests marked [C] are characterization tests: they pin behavior that was
// already correct before #272.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

function paint() {
  act(() =>
    root.render(
      <Modal open onClose={() => {}} title="Details">
        <p>Body</p>
      </Modal>,
    ),
  );
}

function panel(): HTMLElement {
  return document.querySelector<HTMLElement>('[role="dialog"]')!;
}

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  paint();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('Modal height (#272)', () => {
  it('caps the panel at the viewport height less the overlay padding', () => {
    for (const token of ['flex', 'flex-col', 'max-h-[calc(100dvh-2rem)]']) {
      expect(panel().classList).toContain(token);
    }
  });

  it('scrolls a content area that holds the children and not the title', () => {
    const areas = panel().querySelectorAll<HTMLElement>('[data-modal-content]');
    expect(areas).toHaveLength(1);
    const area = areas[0];
    for (const token of ['min-h-0', 'flex-1', 'flex', 'flex-col', 'overflow-y-auto', 'p-1', '-mx-1']) {
      expect(area.classList).toContain(token);
    }
    expect(area.textContent).toBe('Body');
    const title = panel().querySelector('h2')!;
    expect(area.contains(title)).toBe(false);
    expect(title.classList).toContain('shrink-0');
    expect(area.hasAttribute('tabindex')).toBe(false);
  });

  it('keeps its role, labelling, width and place under the overlay [C]', () => {
    const dialog = panel();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('tabindex')).toBe('-1');
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe('Details');
    for (const token of ['w-full', 'max-w-lg', 'p-6']) {
      expect(dialog.classList).toContain(token);
    }
    for (const token of ['fixed', 'inset-0', 'p-4']) {
      expect(dialog.parentElement!.classList).toContain(token);
    }
  });
});
```

- [ ] **Step 2: Fail-first run.** `corepack pnpm --filter @clensy/ui exec vitest run src/base/modal.test.tsx`. Expected: 2 failed (`caps the panel…`: missing `flex`; `scrolls a content area…`: length 0, expected 1), 1 passed (the [C] test). Save the output to `.superpowers/sdd/2026-12-11-dialog-height-plan/task1-fail-first.txt`.
- [ ] **Step 3: Implement.** In `modal.tsx`, replace

```tsx
        className="w-full max-w-lg rounded-lg bg-white p-6 shadow-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
      >
        <h2 id={titleId} className="text-lg font-semibold text-slate-900">
          {title}
        </h2>
        <div className="mt-4">{children}</div>
```

with

```tsx
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col rounded-lg bg-white p-6 shadow-lg focus:outline-none focus:ring-2 focus:ring-slate-400"
      >
        <h2 id={titleId} className="shrink-0 text-lg font-semibold text-slate-900">
          {title}
        </h2>
        {/* #272 spec §6.2: the panel is capped at the viewport (less the
            overlay's p-4) and this area scrolls when the content is taller.
            FormDialog and ConfirmDialog shrink their own children inside it,
            so their action rows stay outside the scroll. p-1 is room for the
            children's focus rings inside this scrollport; -mx-1 -mb-1 mt-3
            keep the children where mt-4 put them. Not focusable:
            useDialogBehavior's focus order is unchanged. */}
        <div data-modal-content className="-mx-1 -mb-1 mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto p-1">
          {children}
        </div>
```

- [ ] **Step 4: Pass run.** Same command. Expected: 3 passed.
- [ ] **Step 5: Break run for the [C] test (outside the committed change).** With Step 3 applied, make the panel lose its accessible name (behavior: the dialog is no longer labelled by its title), run the file, expect `keeps its role, labelling, width and place under the overlay [C]` to fail and the other two to pass; then make the panel no longer a direct child of the overlay (behavior: a backdrop click on the panel's parent no longer reaches the overlay), run, expect the same single failure. Restore `modal.tsx` to the Step 3 version and check `git diff --stat -- packages/ui/src/base/modal.tsx` matches the Step 3 edit only. Save both outputs to `task1-break-runs.txt`. Do not commit a broken state.
- [ ] **Step 6: Neighbouring suites.** `corepack pnpm --filter @clensy/ui exec vitest run src/base/dialogs src/internal src/base/detail-drawer.test.tsx`. Expected: all pass, unchanged.
- [ ] **Step 7: Commit** (only with the owner's commit authorization): `git add packages/ui/src/base/modal.tsx packages/ui/src/base/modal.test.tsx && git commit -m "feat(ui): cap the Modal panel at the viewport and scroll its content (#272)"`.

### Task 2: `FormDialog` scroll region, pinned message and pinned action row (type: code, TDD) — spec §6.2 item 3, §6.3 invariants 1, 3, 4, 5; §7.3 item 1.2

**Files:**
- Modify: `packages/ui/src/base/dialogs/form-dialog.test.tsx`, `packages/ui/src/base/dialogs/form-dialog.tsx`

- [ ] **Step 1: Extend the fixture.** In `form-dialog.test.tsx`:
  - add `message: null as string | null` to `state` **between `formOpen` and `modalOpen`** (the `contextforge/record-key-order` lint rule requires sorted keys), and `let submits = 0;` beside `let closes`;
  - in `beforeEach`, add `state.message = null;` and `submits = 0;`;
  - in `Fixture`, replace `onSubmit={() => {}}` with `onSubmit={() => { submits += 1; }}` and add the prop `pinnedMessage={state.message === null ? undefined : <p role="alert">{state.message}</p>}` to the `FormDialog`.

  Then append:

```tsx
describe('FormDialog height (#272)', () => {
  function region(): HTMLElement {
    const regions = formDialog()!.querySelectorAll<HTMLElement>('[data-dialog-scroll]');
    expect(regions).toHaveLength(1);
    return regions[0];
  }

  function save(): HTMLButtonElement {
    return [...formDialog()!.querySelectorAll<HTMLButtonElement>('button')].find(
      (button) => button.textContent === 'Save',
    )!;
  }

  it('scrolls the children in one region, with the action row outside it', () => {
    openForm(false);
    const scroll = region();
    for (const token of ['min-h-0', 'flex-1', 'flex', 'flex-col', 'gap-4', 'overflow-y-auto']) {
      expect(scroll.classList).toContain(token);
    }
    expect(scroll.hasAttribute('tabindex')).toBe(false);
    expect(scroll.contains(nameField())).toBe(true);
    expect(scroll.contains(cancel())).toBe(false);
    expect(scroll.contains(save())).toBe(false);
    const form = formDialog()!.querySelector('form')!;
    for (const token of ['flex', 'min-h-0', 'flex-1', 'flex-col']) {
      expect(form.classList).toContain(token);
    }
    expect(cancel().parentElement!.classList).toContain('shrink-0');
  });

  it('shows a pinned message outside the region and before the action row', () => {
    state.message = 'Unable to save.';
    openForm(false);
    const alert = formDialog()!.querySelector<HTMLElement>('[role="alert"]')!;
    expect(alert.textContent).toBe('Unable to save.');
    expect(region().contains(alert)).toBe(false);
    expect(formDialog()!.querySelector('form')!.contains(alert)).toBe(true);
    expect(region().compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.compareDocumentPosition(cancel()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.closest('[data-dialog-message]')!.classList).toContain('shrink-0');
  });

  it('renders no message wrapper without a pinned message [C]', () => {
    openForm(false);
    expect(formDialog()!.querySelector('[data-dialog-message]')).toBeNull();
  });

  it('submits from its submit button, which stays inside the form [C]', () => {
    openForm(false);
    expect(save().type).toBe('submit');
    expect(formDialog()!.querySelector('form')!.contains(save())).toBe(true);
    act(() => save().click());
    expect(submits).toBe(1);
  });
});
```

  Enter-to-submit relies on the browser's implicit submission of a form that holds a submit button. jsdom does not implement it, so the unit test pins the precondition (the submit button is inside the form) and Task 5 checks Enter in a browser.
- [ ] **Step 2: Fail-first run.** `corepack pnpm --filter @clensy/ui exec vitest run src/base/dialogs/form-dialog.test.tsx`. Expected: the two non-[C] `FormDialog height` tests fail: `scrolls the children in one region…` on `toHaveLength(1)` (received 0), and `shows a pinned message…` with `TypeError: Cannot read properties of null (reading 'textContent')`, because no alert renders before Step 3. The two [C] tests and every `FormDialog dismissal (#180)` test pass. Save to `task2-fail-first.txt`.
- [ ] **Step 3: Implement.** In `form-dialog.tsx`:
  - add `pinnedMessage?: ReactNode;` to `FormDialogProps`, after `submitting`, with the comment `// Shown between the scrolling children and the action row, never scrolled away (#272 spec §6.2 item 3).`;
  - destructure `pinnedMessage` in the parameter list;
  - replace

```tsx
      <form onSubmit={handleSubmit}>
        <div className="flex flex-col gap-4">{children}</div>
        <div className="mt-6 flex justify-end gap-3">
```

with

```tsx
      {/* #272 spec §6.2 item 3: the form shrinks inside Modal's capped
          content area, the children scroll in one region, and the pinned
          message and the action row stay on screen below it. -m-1 p-1 keeps
          the layout while leaving room for focus rings. */}
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div data-dialog-scroll className="-m-1 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-1">
          {children}
        </div>
        {pinnedMessage ? (
          <div data-dialog-message className="mt-4 shrink-0">
            {pinnedMessage}
          </div>
        ) : null}
        <div className="mt-6 flex shrink-0 justify-end gap-3">
```

- [ ] **Step 4: Pass run.** Same command. Expected: all pass.
- [ ] **Step 5: Break runs for the [C] tests (outside the committed change).** With Step 3 applied, one at a time, each restored before the next:
  - (a) behavior: the message wrapper is rendered even with no pinned message → expect only `renders no message wrapper without a pinned message [C]` to fail;
  - (b) behavior: the submit button is rendered outside the form → expect only `submits from its submit button, which stays inside the form [C]` to fail.
  Restore, check `git diff -- packages/ui/src/base/dialogs/form-dialog.tsx` equals the Step 3 edit, re-run Step 4. Save outputs to `task2-break-runs.txt`.
- [ ] **Step 6: Commit** (with authorization): `git add packages/ui/src/base/dialogs/form-dialog.tsx packages/ui/src/base/dialogs/form-dialog.test.tsx && git commit -m "feat(ui): keep FormDialog actions on screen and add a pinned message slot (#272)"`.

### Task 3: `ConfirmDialog` scroll region and pinned action row (type: code, TDD) — spec §6.2 item 4, §6.3 invariants 1, 3, 5; §7.3 item 1.3

**Files:**
- Modify: `packages/ui/src/base/dialogs/confirm-dialog.test.tsx`, `packages/ui/src/base/dialogs/confirm-dialog.tsx`

- [ ] **Step 1: Append the tests.**

```tsx
describe('ConfirmDialog height (#272)', () => {
  it('scrolls the description in a region, with the action row outside it', () => {
    openConfirm(false);
    const regions = confirmDialog()!.querySelectorAll<HTMLElement>('[data-dialog-scroll]');
    expect(regions).toHaveLength(1);
    const scroll = regions[0];
    for (const token of ['min-h-0', 'flex-1', 'overflow-y-auto']) {
      expect(scroll.classList).toContain(token);
    }
    expect(scroll.hasAttribute('tabindex')).toBe(false);
    expect(scroll.textContent).toBe('Sure?');
    expect(scroll.contains(cancel())).toBe(false);
    expect(scroll.contains(confirmButton())).toBe(false);
    expect(cancel().parentElement!.classList).toContain('shrink-0');
  });
});
```

- [ ] **Step 2: Fail-first run.** `corepack pnpm --filter @clensy/ui exec vitest run src/base/dialogs/confirm-dialog.test.tsx`. Expected: `scrolls the description…` fails (length 0); every `ConfirmDialog dismissal (#194)` test passes. Save to `task3-fail-first.txt`.
- [ ] **Step 3: Implement.** In `confirm-dialog.tsx`, replace

```tsx
      <p className="text-sm text-slate-600">{description}</p>
      <div className="mt-6 flex justify-end gap-3">
```

with

```tsx
      {/* #272 spec §6.2 item 4: a long description scrolls; the action row
          stays on screen. Not focusable: the browser's default scrolling. */}
      <div data-dialog-scroll className="min-h-0 flex-1 overflow-y-auto">
        <p className="text-sm text-slate-600">{description}</p>
      </div>
      <div className="mt-6 flex shrink-0 justify-end gap-3">
```

- [ ] **Step 4: Pass run.** Same command. Expected: all pass.
- [ ] **Step 5: Commit** (with authorization): `git add packages/ui/src/base/dialogs/confirm-dialog.tsx packages/ui/src/base/dialogs/confirm-dialog.test.tsx && git commit -m "feat(ui): keep ConfirmDialog actions on screen (#272)"`.

### Task 4: Intake dialog off its local cap (type: code, TDD) — spec §6.2 item 5, §7.3 item 2

**Files:**
- Modify: `apps/web/lib/laundry-list-page.interaction.test.tsx`, `apps/web/components/laundry/create-laundry-order-dialog.tsx`

- [ ] **Step 1: Replace the D8 structure test.** In `laundry-list-page.interaction.test.tsx`, replace the test `keeps every field in one viewport-capped scroll region, with the buttons and alert outside it` (and its comment) with:

```tsx
  // #272 spec §6.2 item 5 (retires #42 deviation D8): the fields scroll in
  // FormDialog's own region under the shared Modal cap; the failure alert is
  // FormDialog's pinned message, outside the region and next to the buttons.
  // jsdom has no layout, so the structure is asserted.
  it('scrolls every field in the shared dialog region, with the alert pinned beside the buttons', async () => {
    start();
    openCreate();
    chooseCustomer();
    click('laundry-intake-COLLECTION');
    click('laundry-fulfillment-DELIVERY');
    expect(dialog()!.querySelector('[data-intake-fields]')).toBeNull();
    expect(dialog()!.querySelector('[class*="14rem"]')).toBeNull();
    const regions = dialog()!.querySelectorAll<HTMLElement>('[data-dialog-scroll]');
    expect(regions).toHaveLength(1);
    const region = regions[0];
    for (const id of [
      'laundry-customer',
      'laundry-intake-COLLECTION',
      'laundry-collection-fee',
      'laundry-fulfillment-DELIVERY',
      'laundry-return-delivery-fee',
      'laundry-return-delivery-staff',
    ]) {
      expect(region.contains(document.getElementById(id))).toBe(true);
    }
    expect(region.contains(button('Create order'))).toBe(false);
    expect(region.contains(button('Cancel'))).toBe(false);
    typeInto('laundry-collection-fee', '0');
    typeInto('laundry-return-delivery-fee', '0');
    chooseOption('laundry-collection-property', 'p1');
    chooseOption('laundry-return-delivery-property', 'p1');
    await submitCreate();
    await act(async () => nav.rejectReceive(new Error('Network down')));
    const alert = dialog()!.querySelector('[role="alert"]')!;
    expect(alert.textContent).toBe('Unable to create laundry order.');
    expect(region.contains(alert)).toBe(false);
    expect(alert.closest('[data-dialog-message]')).not.toBeNull();
  });
```

  Before writing it, confirm that `start`, `openCreate`, `chooseCustomer`, `click`, `typeInto`, `chooseOption`, `submitCreate`, `button`, `dialog` and `nav.rejectReceive` are the helpers the replaced test used (they are, at `990da7e`); reuse them unchanged.
- [ ] **Step 2: Fail-first run.** With Tasks 1–3 applied and the intake dialog unchanged: `corepack pnpm --filter web exec vitest run lib/laundry-list-page.interaction.test.tsx -t "shared dialog region"`. Expected: fails on `querySelector('[data-intake-fields]')` (not null). Save to `task4-fail-first.txt`.
- [ ] **Step 3: Implement.** In `create-laundry-order-dialog.tsx`:
  - add `pinnedMessage={formError ? <p role="alert" className="text-sm text-red-600">{formError}</p> : null}` to the `FormDialog` props, after `submitting={submitting}`;
  - delete the comment `{/* The fields scroll inside the dialog, capped at the viewport, … */}` and the wrapper `<div data-intake-fields className="-mx-1 flex max-h-[calc(100dvh-14rem)] flex-col gap-4 overflow-y-auto px-1 py-1">` with its closing `</div>`, so its children become `FormDialog`'s direct children, in the same order, re-indented by one level (two spaces) to match their new depth;
  - delete the trailing `{/* Outside the scroll region, … */}` comment and the `{formError ? (<p role="alert" …>{formError}</p>) : null}` block after it;
  - above the `FormDialog`'s first child, add the comment `{/* The fields scroll in FormDialog's region under the shared Modal cap, and the failure alert is its pinned message, next to the buttons (#272 spec §6.2 item 5; retires #42 deviation D8). */}`.
- [ ] **Step 4: Pass run.** `corepack pnpm --filter web exec vitest run lib/laundry-list-page.interaction.test.tsx`. Expected: all pass.
- [ ] **Step 5: Every web dialog test.** `corepack pnpm --filter web exec vitest run`. Expected: all pass, count = Task 0A baseline (one test replaced, none added). If any other test fails, stop and report it: §6.2 item 6 says no other consumer changes.
- [ ] **Step 6: Commit** (with authorization): `git add apps/web/components/laundry/create-laundry-order-dialog.tsx apps/web/lib/laundry-list-page.interaction.test.tsx && git commit -m "fix(web): use the shared dialog cap in the laundry intake dialog (#272)"`.

### Task 5: Browser check (type: code — manual verification; no edits expected) — spec §7.3 item 3

- [ ] **Step 1:** Start the local stack as `docs/getting-started/local-development.md` describes, and sign in as the development owner (`pnpm db:seed:dev-owner`). Record data created for the check (customers, orders, invoices) in `task5-browser-check.md`; it lives in the development database only.
- [ ] **Step 2:** At each viewport, 375 × 568, 1024 × 720 and 1280 × 800 (widths are a planning choice; the spec fixes the heights 568 and 720 and the 1280 × 800 size), open:
  1. the laundry intake dialog with Staff collection + Delivery, then submit with a server failure showing a multi-line alert (for example with the API stopped, so the request fails);
  2. the bookings create dialog;
  3. the add-return-delivery dialog on a laundry order;
  4. the invoice void dialog;
  5. one short confirm dialog (for example the laundry order cancel confirm).
- [ ] **Step 3:** For each, record pass or fail for: the title is visible; for 1, 2, 3 and 5, the action row is visible without scrolling the page; the content scrolls when taller than the panel; for 1, the alert and the buttons are visible together; a short dialog looks as before (compare with `main` at the same size); focus rings of the first and last fields, on all four sides, are not clipped; the dialog shows no horizontal scrollbar and the content area cannot be scrolled sideways; on opening, focus is on the first field (dialogs 1–2) or on Cancel (dialog 5), not on a scroll region; Tab reaches every field and scrolls it into view; Enter in a text field of dialogs 1–2 submits; no field, textarea or other control in a scrolling dialog collapses to zero height when the content overflows (M5 round 2 P2-2: a direct child of the scroll region that is itself a scroll container, such as a bare `<textarea>` or an `overflow-hidden` element, shrinks to 0px; no consumer has one at `fe4d875`). For 4, check its top and bottom spacing against `main` (spec §6.2 item 2, margin note).
- [ ] **Step 4:** Save one screenshot per dialog per viewport, and the same five at 375 × 568 on `main` for comparison, under `.superpowers/sdd/2026-12-11-dialog-height-plan/browser/`. Any failure stops the slice for a decision; it is not fixed outside this plan.

### Task 6: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `corepack pnpm --filter @clensy/ui run build` (tsc). Expected: exit 0.
- [ ] **Step 2:** `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0. This also checks every `FormDialog` consumer still type-checks with the new optional prop.
- [ ] **Step 3:** `corepack pnpm run lint`. Expected: exit 0 (re-run with `corepack pnpm exec turbo run lint --force` on a cache hit).
- [ ] **Step 4:** `corepack pnpm run test`. Expected: every package passes; `@clensy/ui` = Task 0A baseline + 8 (3 + 4 + 1), web = baseline. Re-run with `--force` on a cache hit. Record each count.
- [ ] **Step 5:** `git diff --stat fe4d875..HEAD -- apps packages`. Expected: exactly the eight Scope files. No other consumer file appears.
- [ ] **Step 6:** `git grep -n "data-intake-fields\|14rem" -- apps packages ':!*.test.*'`. Expected: no output. (Task 4's test names both strings, in its negative assertions.)

If a step fails for a reason outside this slice's files, stop and report it. Do not change unrelated files to make it pass.

## Traceability

| Spec requirement | Task |
| --- | --- |
| §6.2 item 1 cap; natural height; no width/padding change | Task 1 tests 1 and 3; Task 5 Step 3 ("short dialog looks as before") |
| §6.2 item 2 title visible, content scrolls; direct consumers unchanged; margin note | Task 1 test 2; Task 5 dialog 4 |
| §6.2 item 3 `FormDialog` region, pinned-message slot, action row visible | Task 2 tests 1–3; Task 5 dialogs 1–2 |
| §6.2 item 4 `ConfirmDialog` | Task 3 test 1; Task 5 dialog 5 |
| §6.2 item 5 intake dialog | Task 4; Task 5 dialog 1 |
| §6.2 item 6 no other consumer edits | Task 4 Step 5; Task 6 Step 5 |
| §6.3 inv. 1 behavior unchanged | Existing #180/#194 suites (Task 1 Step 6, Tasks 2–3 Step 4); Task 1 test 3 |
| §6.3 inv. 2 focus rings, scroll into view | Task 1 wrapper `p-1`, Task 2 region `p-1` (Architecture); Task 5 Step 3 |
| §6.3 inv. 3 regions not focusable | `tabindex` assertions in Task 1 test 2, Task 2 test 1 and Task 3 test 1; initial focus in Task 5 Step 3 |
| §6.3 inv. 4 form semantics | Task 2 test 4; Task 5 Step 3 (Enter) |
| §6.3 inv. 5 public API | Task 2 Step 3; Task 6 Step 2 |
| §6.3 inv. 6 boundary | Task 4 edits use `@clensy/ui` only |
| §7.3 item 1 unit tests | Tasks 1–3 |
| §7.3 item 2 web test | Task 4 |
| §7.3 item 3 browser check | Task 5 |
| §10 deferrals 5, 6 | Not implemented. |

## Risks and uncertainties (execution only)

- **Worktree dependencies:** `.worktrees/272` has no `node_modules` until Task 0A. Use `corepack pnpm`; turbo may need a corepack shim on PATH, as in #247.
- **Tailwind class generation:** new arbitrary classes (`max-h-[calc(100dvh-2rem)]`) are generated only if `globals.css` sources `packages/ui`; it does at `990da7e`. Task 5 shows whether they apply.
- **Browser check data:** creating orders and invoices in the development database is ordinary development use; nothing is dropped.
- **Shared stash:** do not stash. Break runs are reverted by hand and checked with `git diff`.
- **Test count drift:** `main` may gain tests before M6. Use the Task 0A counts.
- **Unrelated failures:** reported, not fixed here.
- **Scroll-container children (M5 round 2 P2-2):** in an overflowing scroll region, a direct child that is itself a scroll container (a bare `<textarea>`, an `overflow-hidden` or `overflow-auto` element) collapses to 0px, because flex `min-height: auto` resolves to 0 for scroll containers. No `FormDialog` consumer has such a child at `fe4d875`; Task 5 Step 3 checks for it. A guard in the shared region would be a design change and is outside this plan.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `docs/272-error-contracts-dialog-constraints` (local) | Yes (#272) | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `docs/272-error-contracts-dialog-constraints` (remote, if pushed) | Yes (#272) | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/272` | Yes (#272) | Remove | Automatic once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/272/` |
| `.worktrees/272/node_modules` and other build output | Yes | Remove with the worktree | Regenerable | — |
| Slice evidence `.superpowers/sdd/2026-12-11-dialog-height-plan/` (baseline, fail-first, break runs, browser check notes and screenshots) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/272/` |
| M3 reviewer scratch `/tmp/claude-1000/s/155349133643/scratchpad/{m3-272-r2,m3-272-r3}/` | Yes (M3 reviewers) | Remove after the `20261211-m2-m3` archive batch is committed (both scripts are in it) | Owner approval at closeout, listed by exact path in the single approval request (the `CLAUDE.md` cleanup table has no row for temporary files); removal loses nothing recorded | `evidence/272/20261211-m2-m3/` |
| Archive staging `/tmp/claude-1000/s/155349133643/scratchpad/stage-272/` | Yes (M3 records) | Remove after the same batch is committed | Owner approval at closeout, listed by exact path in the single approval request (the `CLAUDE.md` cleanup table has no row for temporary files); removal loses nothing recorded | `evidence/272/20261211-m2-m3/` |
| M5 reviewer copy `/tmp/claude-1000/s/155349133643/scratchpad/m5-272/` (`repo/`, a `git archive` of `fe4d875` with its own `node_modules`, and its logs) | Yes (M5 round 1 reviewer) | Remove; its results are recorded in the M5 history row | Owner approval at closeout, listed by exact path in the single approval request (the `CLAUDE.md` cleanup table has no row for temporary files); removal loses nothing recorded | — |
| M5 round 2 reviewer copy `/tmp/claude-1000/s/155349133643/scratchpad/m5r2-272/` (`repo/`, a `git archive` of `fe4d875` with its own `.git` and `node_modules`; Tailwind-compiled static layout pages and measurement logs) | Yes (M5 round 2 reviewer) | Remove; its results are recorded in the M5 history row | Owner approval at closeout, listed by exact path in the single approval request (the `CLAUDE.md` cleanup table has no row for temporary files); removal loses nothing recorded | — |
| Audit scratch `/tmp/claude-1000/s/155349133643/scratchpad/audit-272/` (the archive auditor's extracts of the three M3 reports and its diffs) | Yes (archive auditor) | Remove after the `20261211-m2-m3` batch is corrected and committed | Owner approval at closeout, listed by exact path in the single approval request (the `CLAUDE.md` cleanup table has no row for temporary files); removal loses nothing recorded | — |
| Development-database rows created by Task 5 | Yes | Keep (ordinary development data) | None needed | Listed in `task5-browser-check.md` |

No database, container, image or volume is created or dropped. *(Superseded for databases by the amendment below: M6 Task 5 created the local database `dialog272_dev`. No container, image or volume was created, and nothing was dropped.)*

### Closeout inventory amendment (post-M7, 2026-12-11)

This amendment follows M7 observation 3, at the owner's request on 2026-12-11. It adds resources that M6 and M7 created and that the table above omits. None of them is disposable by default.

- Each removal needs the owner's separate, named approval in the single closeout approval request.
- Approving this inventory makes a resource eligible for cleanup. It does not approve any removal.
- Nothing listed here has been removed.

| Resource | Type and location | Purpose | Retained evidence? | Proposed cleanup action | Verification before deletion | Owner approval |
| --- | --- | --- | --- | --- | --- | --- |
| `dialog272_dev` | Local PostgreSQL database on the Compose `postgres` server (`clensy-platform-postgres-1`, `127.0.0.1:5432`). Created by M6 Task 5 (ledger ruling, 2026-12-11) and migrated to `990da7e`. | Real-app browser check, kept apart from the development database `clensy`, which lacks the #42 migration. Holds: <ul><li>the seeded dev owner;</li><li>the check data listed in `task5-browser-check.md`;</li><li>one order set to `DELIVERY` by SQL;</li><li>login audit rows.</li></ul> | No. The data's IDs and purpose are recorded in `task5-browser-check.md`, and the results do not depend on the database afterwards. The O-1 plan proposes to use it again for its Task 3. | `dropdb` (through `docker exec clensy-platform-postgres-1`), only after the O-1 slice's Task 3 is done or abandoned, and after the merge. | <ul><li>The exact name is `dialog272_dev`. It is not `clensy`, `clensy_test`, `clensy_e2e*` or `postgres`.</li><li>`pg_stat_activity` shows no connections to it.</li><li>No running process uses `DB_NAME=dialog272_dev`.</li><li>`task5-browser-check.md` is archived and verified.</li></ul> | **Required:** a separate, explicit approval naming `dialog272_dev` (`CLAUDE.md` "Drop a slice-ephemeral test database"). Listing it here is not approval. |
| `t5/` | Scratch folder `/tmp/claude-1000/s/155349133643/scratchpad/t5/` (108 KB). | M6 Task 5 browser-check scripts: <ul><li>`lib.mjs`;</li><li>`seed.mjs` and `seed2.mjs`;</li><li>`explore*.mjs`;</li><li>`check.mjs`, `pixel.mjs`, `ringshot.mjs` and `multiline.mjs`;</li><li>`seed-out.json`;</li><li>two comparison images.</li></ul> | **Yes.** These scripts produced the Task 5 evidence. A byte-identical copy is in `.superpowers/sdd/2026-12-11-dialog-height-plan/scripts-t5/`, with manifest `copies.sha256` (SHA-256 `3c36709f…e022`). | Remove the scratch folder after the slice evidence, including `scripts-t5/`, is archived to `evidence/272/`. | <ul><li>`sha256sum -c` of the archived copy passes.</li><li>`diff -r` of the scratch folder against the archived copy shows no difference.</li></ul> | **Required:** named, by exact path, in the closeout approval request. The `CLAUDE.md` cleanup table has no automatic row for temporary files. |
| `m7-272/` | Scratch folder `/tmp/claude-1000/s/155349133643/scratchpad/m7-272/` (44 KB). | The M7 reviewer's replica check of a multi-line pinned alert: <ul><li>`form_30_msg.new.html`;</li><li>`ml.html`;</li><li>`out.css`;</li><li>`m.cjs`.</li></ul> | **Yes**, as support for M7 observation 1. A byte-identical copy is in `.superpowers/sdd/2026-12-11-dialog-height-plan/m7-replica/`, under the same manifest. The real-app run (`multiline.mjs`) superseded it as the primary evidence. | Remove after the slice evidence, including `m7-replica/`, is archived. | As for `t5/`. | **Required:** named, by exact path, in the closeout approval request. |

The following session scratch is also not in the table above. The same rule applies to each: no removal without a named approval.

- `/tmp/claude-1000/s/155349133643/scratchpad/fix-272/`: the archive-correction extracts.
- `/tmp/claude-1000/s/155349133643/scratchpad/reaudit-272/`: the archive re-auditor's scratch.
- `/tmp/claude-1000/s/155349133643/scratchpad/cf-verify/`: an extract of the ContextForge commit `84e2e02`, used to check it.
- `/tmp/claude-1000/s/155349133643/scratchpad/cf-modified-before.txt` and `cf-modified-after.txt`: the check that the ContextForge files modified before this work were left unchanged.
- `/tmp/claude-1000/s/155349133643/scratchpad/bin/`: the corepack `pnpm` shim.
- `/tmp/claude-1000/s/155349133643/scratchpad/o1-272/`: the O-1 investigation, listed in the O-1 plan's inventory.

### Resolved M7 observations: evidence cross-references

| M7 observation | Resolution | Evidence (git-ignored slice workspace, `.superpowers/sdd/2026-12-11-dialog-height-plan/`, to be archived at closeout) |
| --- | --- | --- |
| 1. Multi-line pinned alert not exercised | Real-app run after M7. A service error with a 263-character message gave a 7-line alert at 375 × 568, with the alert, Cancel, Create order and the title all visible; the region shrank to 240 px and still scrolled. 1024 × 720 and 1280 × 800 gave 5 lines, all visible. | <ul><li>`task5-browser-check.md`, section "Multi-line alert (Step 2.1)";</li><li>`browser/slice-multiline-results.json`;</li><li>`browser/slice-375x568-1-intake-multiline-alert.png`;</li><li>the script `scripts-t5/multiline.mjs`;</li><li>ledger `progress.md`, "Task 5: correction after M7 observation 1";</li><li>the M7 reviewer's replica, `m7-replica/`.</li></ul> |
| 4. Approval binds to the reviewed patch | <ul><li>Reviewed working-tree patch: SHA-256 `448a77c9ce800b142c1d1bc966b8010ae158151ddaa33d407e8f96c81634bfe5`, patch-id `7ef1a8af2f36bda46e5b023593ab1d879a1052c5`.</li><li>Before the commit, the working tree's hash equalled the reviewed hash.</li><li>The staged and the committed `git diff 26b99ac ded24ad -- apps packages` both give patch-id `7ef1a8af…52c5`.</li></ul> | <ul><li>`m6-diff.patch` (the reviewed patch);</li><li>commit `ded24adb825796f58529ccc0b615478c897693cb`;</li><li>re-check with `git diff 26b99ac ded24ad -- apps packages \| git patch-id --stable`.</li></ul> |
| 5. Task 5 scripted against host servers | Accepted by M7 as covering the Step 3 checklist. The run used: <ul><li>a host API on :3100 and a host web on :3101, both from this worktree;</li><li>the database `dialog272_dev`;</li><li>headless Chromium 1234 with Playwright 1.66.</li></ul> `main` was the same servers with the four product files set to `990da7e` and then restored, with `cmp` checking each restore. | <ul><li>`task5-browser-check.md`;</li><li>`browser/{slice,main}-results.json`;</li><li>`browser/pixel-*.png`;</li><li>the scripts in `scripts-t5/` (`check.mjs`, `pixel.mjs`);</li><li>the ledger rulings in `progress.md`.</li></ul> |

Observation 2 (O-1) is planned separately: [Dialog Focus Visibility Implementation Plan](2026-12-11-dialog-focus-ring-plan.md), Accepted (M5 round 5, 2026-12-12). Observation 3 is the inventory amendment above.

## M9 candidates (not tasks of this plan)

- `docs/superpowers/README.md`: index rows for the #272 spec and this plan.
- The #42 plan's deviation D8 and its "Modal follow-up" row: plans are historical records and are not edited (`docs/superpowers/README.md`); the #272 spec records that D8 is retired.
- `packages/ui/README.md`: one line on `FormDialog`'s `pinnedMessage`, if the README documents component props (at `990da7e` it does not).

## Gate outcomes

*(Appended after M5.)*

| Gate | Outcome | Record |
| --- | --- | --- |
| M6 | **Complete** — 2026-12-11, Tasks 0A–6, implementation uncommitted by owner instruction ("Do not commit implementation changes"). | Fail-first and break runs as planned (Task 1: 2 F / 1 P, breaks A and B fail only the [C] test; Task 2: `toHaveLength` and `TypeError` as P2-1 states, breaks (a) and (b) fail only their own [C] test; Task 3: 1 F; Task 4: fails on `[data-intake-fields]`). Task 6: `@clensy/ui` build 0, web `tsc` 0, `turbo run lint --force` 6/6, `turbo run test --force` 10/10 — `@clensy/ui` 132 (baseline 124 + 8), web 3061 (baseline), api 1719; diff = the eight Scope files; the Step 6 grep prints nothing. Task 5: five dialogs at 375 × 568, 1024 × 720 and 1280 × 800, on the slice and on `main`, scripted in headless Chromium; every Step 3 check passes, short dialogs are pixel-identical to `main`, and a 7-line pinned alert stays visible with both buttons at 375 × 568. Observation O-1: after Tab scrolls a field into view, its 2 px ring is hidden on the edge side (same on `main`); not fixed, outside this plan. Rulings: commit steps not run (owner instruction); Task 5 ran on a slice-created database `dialog272_dev` with a host API and web, because the development database lacks the #42 migration and the owner's Compose stack was left untouched; one order there was set to DELIVERY by SQL so "Add return delivery" applies. Evidence: `.superpowers/sdd/2026-12-11-dialog-height-plan/` (ledger `progress.md`, `task5-browser-check.md`, `browser/`). |
| M7 | **Approved for merge** — 2026-12-11, fresh independent reviewer (a new agent on the most capable model that did not implement the change), per `CLAUDE.md` "M7 code review". | Subject: working tree against `26b99ac`, patch SHA-256 `448a77c9ce800b142c1d1bc966b8010ae158151ddaa33d407e8f96c81634bfe5`; the approval binds to that content (compare `git patch-id --stable` when committed). Reviewer re-ran `@clensy/ui` vitest 132, web vitest 3061, web and ui `tsc`, eslint on the eight files. No blocking findings. Non-blocking: (1) the multi-line alert was missing from the first Task 5 run — resolved by the added run above; (2) O-1 is not a blocker (spec §6.3 invariant 2 relies on browser default scroll-into-view; a fix needs M4/M5); (3) `dialog272_dev` and the scratch folders `/tmp/claude-1000/s/155349133643/scratchpad/t5/` and `/tmp/claude-1000/s/155349133643/scratchpad/m7-272/` belong in the closeout approval request (not in the inventory above); (4) bind the approval to the patch on commit; (5) the scripted Task 5 covers Step 3. |
| M7 (re-confirmed, post-commit) | **Approved for merge stands** on `ded24ad`, re-checked 2026-12-11. | `git diff 26b99ac ded24ad -- apps packages \| git patch-id --stable` gives `7ef1a8af2f36bda46e5b023593ab1d879a1052c5`, the reviewed patch's patch-id. Since `ded24ad`, only documentation changed: this plan's inventory amendment and its M7–M10 records, the new O-1 plan, and `docs/superpowers/README.md`. Under `CLAUDE.md` "M7 code review", a docs-only change allows a **self-review**, and this check is one. It found no implementation, test or configuration change, and no change to any accepted design. |
| M8 | **N/A** — 2026-12-11. | See "M8 — Refactoring: N/A" below. |
| M9 | **Complete** — 2026-12-11; uncommitted, pending owner authorization. | See "M9 record" below. |
| M10 | **N/A** — 2026-12-11. | No workflow asset changed; see "M10" below. |

## M8 — Refactoring: N/A (2026-12-11)

**Scope reviewed:** the production change in `ded24ad`:
- `packages/ui/src/base/modal.tsx`: 15 lines;
- `packages/ui/src/base/dialogs/form-dialog.tsx`: 20 lines;
- `packages/ui/src/base/dialogs/confirm-dialog.tsx`: 8 lines;
- `apps/web/components/laundry/create-laundry-order-dialog.tsx`: a wrapper removed and its children re-indented.

**Goals checked:**
- **Duplication:** none. The three components each keep one region with their own role.
- **Naming:** the `data-modal-content`, `data-dialog-scroll` and `data-dialog-message` attributes follow the spec's terms.
- **Dead code:** none. The D8 wrapper and its comment were removed in M6.
- **Comments:** each explains why and cites the spec section.

No maintainability improvement is worth the risk to a change that is mostly class lists. Decision: **N/A**. No file changed.

## M9 record

```text
Decision: Complete (uncommitted; commit needs owner authorization)
Subject: branch docs/272-error-contracts-dialog-constraints at ded24ad plus the uncommitted documentation below (not merged, not pushed)
Accepted specification: docs/superpowers/specs/2026-12-11-error-contracts-dialog-height-design.md (revision 4, fe4d875 / 0c478d0)
Accepted implementation plan: this plan (revision 3, 26b99ac)
M7: Approved for merge (fresh independent review; patch-id 7ef1a8af…52c5 = ded24ad)
M8: N/A
Documentation scope:
- docs/superpowers/README.md
- this plan (closeout inventory amendment, resolved-observation cross-references, M7 re-confirmation, M8, M9, M10, completion report)
Updated artifacts:
- docs/superpowers/README.md ← spec Accepted: new "Web console" index row for the #272 spec (§6 delivered by this slice; §4–§5 named as later slices); plans count 94 → 95 (the README counts files in plans/: 94 at 990da7e, 95 at ded24ad; the O-1 plan is an uncommitted Draft and is not counted)
- this plan ← M7 observation 3 (inventory amendment) and observations 1, 4, 5 (evidence cross-references), owner request 2026-12-11
Not changed, with reason:
- docs/history/shipped-slices.md: it lists slices that changed the API's behavior; this slice changes web UI only
- packages/ui/README.md: it lists component names, not props; FormDialog is already named (line 30), so the new optional pinnedMessage prop needs no entry (plan "M9 candidates")
- The #42 plan's D8 and "Modal follow-up" rows: plans are historical records (docs/superpowers/README.md "How to read them"); the #272 spec §6.2 item 5 records that D8 is retired
- The #272 spec: unchanged; no clarification arose from M6/M7
Editorial changes:
- None
Content updates:
- The README row and count; this plan's records listed above
Verification:
- Links: every relative link in docs/superpowers/README.md, this plan and the O-1 plan resolves (script, 0 broken)
- Heading hierarchy: no jumps in those three files
- Status consistency: README row "Accepted" matches the spec's Status row (Accepted, revision 4)
- Scope: git status shows only docs/superpowers/README.md and this plan modified, plus the new O-1 plan (Part A of the same owner request); no implementation, test or configuration file changed
Gate: Documentation complete. Code/behavior/contracts unchanged by this stage.
```

## M10 — Workflow validation: N/A (2026-12-11)

No workflow asset changed:
- `git diff --name-only 990da7e -- docs/workflows workflow.yaml .claude` prints nothing;
- `git status --porcelain -- docs/workflows workflow.yaml .claude` prints nothing.

As in `CLAUDE.md` and the #42, #231 and #247 precedents, M10 is N/A.

## Slice Completion Report (M7–M10)

| Field | Result |
| --- | --- |
| Slice | #272 shared dialog height (spec §6) |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/272 |
| M4 | Plan **Accepted** (revision 3, `26b99ac`) |
| M5 | Review **Accepted** (round 2), owner decision recorded |
| M6 | **Complete** (`ded24ad`) |
| M7 | **Approved for merge** (fresh independent review; patch-id `7ef1a8af…52c5` re-confirmed on `ded24ad`) |
| M8 | N/A |
| M9 | **Complete**, uncommitted |
| M10 | N/A |
| Branch | `docs/272-error-contracts-dialog-constraints` (local; base `990da7e`) |
| PR | none (not pushed) |
| Status | **Ready for PR**, after the owner authorizes the M9 commit |

**Shipped:**
- `Modal` is capped at the viewport and its content scrolls.
- `FormDialog` has one scroll region, an optional `pinnedMessage`, and a pinned action row.
- `ConfirmDialog` has a scrolling description and a pinned action row.
- The laundry intake dialog's local cap is gone.

**Validation:**

| Check | Result |
| --- | --- |
| `@clensy/ui` vitest | 132 (124 + 8) |
| web vitest | 3061 |
| api jest | 1719 |
| turbo lint | 6/6 |
| turbo test | 10/10 |
| ui build, web `tsc` | 0 |
| browser check, 3 sizes × 5 dialogs | pass; short dialogs pixel-identical; multi-line alert pass |
| M9 link check | 0 broken |

**Next Gate:** the owner authorizes committing the M9 documentation, then the push and the #272 PR. The O-1 slice proceeds separately, on its own plan.
