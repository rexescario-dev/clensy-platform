# Refund Button Accessible Names Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 3) |
| M5 decision | **Accepted** — 2026-12-08, by the owner, on revision 3 (wording only, applying P2-1 and P2-2). Revision 3 was accepted at SHA-256 `99be1e9c10db912eb73bd23485611299d3ee5886ec9943a17cb4defe023ca050`; that value is from before this row was added. **Round 1:** Returned, with two blocking findings (P1, P2) and six smaller observations (P3–P8), all addressed in revision 2. **Round 2:** Accepted on revision 2, with no blocking findings. **Revision 3 did not undergo another independent review.** M6 implements Tasks 0–3 as written. The Accepted spec governs product semantics, and this plan governs sequencing. Review records: Appendix A. |
| M5 history | **Round 1 — Returned for Revision**, 2026-12-08. The reviewer was a fresh agent that did not author the plan or the spec. **P1** (blocking, executability): `REFUNDABLE_PAYMENT` broke `contextforge/record-key-order`, which requires `id` first. Fixed in Task 1 Step 3. **P2** (blocking, TDD): Task 2's third test passed on unchanged code, because it compared a constant with a literal. It now asserts on the row's button `aria-label`, so all four new panel tests fail first. **P3:** Task 0 is retyped `code`. **P4:** Review Focus 1 is corrected, and the mutation run is repeated after Task 2 (Task 2 Step 7). **P5:** Review Focus 2 is reworded. **P6:** `G1.paidAt` is moved before the test clock. **P7:** a `refundButtons()` note says the dialog must not be open. **P8:** Task 3 is typed `code`, and the spec and plan are committed in Task 0 Step 3. **Round 2 — Accepted, no blocking findings**, 2026-12-08, on revision 2 (SHA-256 `a44c30bab0b9de06c1f8677f94edca7266c7c958ab49c98f41679a932f647df5`). The reviewer was a fresh agent that had not seen round 1's report. It executed every plan edit in a scratch copy of `7585658`. The baseline passed 164/164, and 165/165 after Task 1. Each mutation run failed exactly the six listed tests, with the positive controls passing. The Task 2 additions failed first, then 169/169 passed. ESLint and `tsc --noEmit` were clean, and the literal names matched on Node 20, 22 and 24. **P2-1** (non-blocking): Task 2 Step 3's expected result contradicted itself, because two new assertions sit inside Task 1 tests. Corrected in revision 3. **P2-2** (non-blocking): the plan overclaimed that Task 2 Step 7 proves the matchers' `aria-label` keep-condition. Reworded in revision 3; that condition is checked by M7 inspection. **P2-3** and **P2-4**: info only, no change. Revision 3 is a wording-only change that applies these corrections. It has **not** had another independent M5 review. |
| Date | 2026-12-08 |
| Tracking issue | [#232](https://github.com/rexescario-dev/clensy-platform/issues/232) |
| Branch | `fix/232-refund-button-accessible-names`, from `main` at `7585658`. Worktree: `.worktrees/232-refund-button-names`. |
| Scope | `apps/web` and `packages/web` only. Files: `packages/web/src/i18n/messages/en/laundry.ts`, `apps/web/components/billing/invoice-payments-panel.tsx`, `apps/web/lib/invoice-payments-panel.render.test.tsx`, `apps/web/lib/laundry-order-page.render.test.tsx`, `apps/web/lib/laundry-invoice-payment.render.test.tsx`. |
| Implements (Accepted) | [Distinct Accessible Names for Payment-History Refund Buttons — Design](../specs/2026-12-08-refund-button-accessible-names-design.md), Status **Accepted** (M3 round 2 plus owner decision, 2026-12-08, revision 3, SHA-256 `8cfb85cea4cd275dcb0610d8d8fb35cb4c9f1309a6426db59fa3e676f2684173`). |
| Relies on (Accepted) | [Laundry Payments](../specs/2026-11-02-laundry-payments-design.md) §4.10 (unchanged apart from the spec's constraint); [Single-App i18n Provider](../specs/2026-10-02-single-app-i18n-provider-design.md); [`@clensy/ui` boundary](../specs/2026-09-16-shadcn-ui-boundary-design.md) §4.1. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. Helper names (`refundButtons`, `refundButtonNames`, `G1`), test titles, task grouping and order are planning decisions, not product semantics. |
| Edit anchors | Every edit is located by the **quoted code**, not by line number. Line numbers are from `7585658` and are for orientation only. |

**Goal:** Give each payment-history Refund button the visible label "Refund" and an `aria-label` naming its row's amount, method and date, taken from the row's own display strings (spec §4). Keep every refund-authorization test meaningful (spec §8).

**Architecture:**
- **Copy:** two new `laundry.payments` keys (spec §4.2).
- **Component:** in `InvoicePaymentsPanel`, each history row computes `amountText`, `methodText` and `paidAtText` once. Its three cells and the Refund button's `aria-label` use those values (spec §4.1, §4.3). The dialog is not touched.
- **Tests:**
  - Each of the three test files gets its own refund-capable button matcher (spec §3). For rendered-HTML files it reads the inner text and the `aria-label` attribute.
  - All existing refund checks move onto the matcher first, while the code is unchanged (Task 1, characterization). Then the new behaviour is test-driven (Task 2).

**Tech Stack:** React 19, Next.js 16 (`apps/web`), Vitest. `invoice-payments-panel.render.test.tsx` runs in jsdom with `createRoot`. The other two files use `react-dom/server` `renderToStaticMarkup`. There is no Testing Library (spec §8, out of scope).

**Spec:** `docs/superpowers/specs/2026-12-08-refund-button-accessible-names-design.md`

**Pre-validation:** none claimed. No command below has been run against this plan's edits.

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- Visible label is `t('payments.refundAction')` = `Refund`. The name template is `t('payments.refundActionLabel')` = `Refund {amount} {method} payment of {paidAt}` (§4.2).
- `payments.dialog.refundTitle` and `payments.dialog.refundSubmit` stay `Refund payment`, and the dialog keeps using them (§2, §4.2).
- The name's values are exactly the row's displayed strings, computed once per row and shared with the cells. No separate formatting (§4.3, invariant 2).
- No literal English in the component (invariant 3). `Button` comes from `@clensy/ui` only (invariant 5).
- Gating (`canRefundPayment`), the dialog, GraphQL and data do not change (invariant 4, §2).
- Expected names in tests are **literal English strings**, never built with `t(...)` (§8).
- Every negative "no Refund button" check uses the file's matcher. Every file has a positive control that uses the same matcher implementation (§3, §8.4, invariant 6).
- No new dependencies, including Testing Library (§2).

## Review Focus

1. **Matcher false negatives in rendered HTML.** A negative check that inspects only inner text would pass while an `aria-label`-only Refund button renders. The HTML matchers must read the `aria-label` attribute (Task 1). Task 1 Step 6 runs on unchanged code, where buttons still show "Refund payment", so it exercises only the inner-text branch. The literal-name assertions in Task 2 Step 2 show that the HTML matchers read and return the `aria-label` value. The repeated mutation run in Task 2 Step 7 shows the negative checks fail against the new label-and-name markup. No run makes the attribute keep-condition (`aria-label="Refund ` / `startsWith('Refund ')`) the only reason a button matches, so M7 confirms that condition by inspecting the helpers (spec §3).
2. **A missing message key.** If `payments.refundAction` were misspelled, the button would show the key. The matchers would still find it through its `aria-label`, so the positive controls would not catch this. Task 2's label test catches it (`textContent.trim() === 'Refund'`). A misspelled `payments.refundActionLabel` is caught by every literal-name assertion.
3. **Name and cell drift.** The name must use the same strings as the cells. Task 2's third test checks that the first row's cells show the fragments and that the button in that same row has the literal name.
4. **A partly refunded payment.** The name gives the payment amount (₱300.00), not the refundable remainder (₱200.00). Task 2's distinct-names test uses `P1` (amount 30000, refundable 20000) to pin this (spec §4.4 note 1, author call 3).
5. **The right row is refunded.** Activating a button found by its name must refund that row's payment. Task 2's row-mapping test covers it (spec §8.3).

---

### Task 0: Prepare the worktree and commit the documents (type: code — environment setup)

This installs dependencies into the local worktree only, and commits the Accepted spec and plan. It changes no setting outside the repository.

- [ ] **Step 1:** In `.worktrees/232-refund-button-names`, run `pnpm install --frozen-lockfile`. Expected: it exits 0 and `pnpm-lock.yaml` is unchanged (`git status --short` shows only the untracked spec and plan, or nothing once they are committed).
- [ ] **Step 2: Baseline.** Run `pnpm --filter web exec vitest run lib/invoice-payments-panel.render.test.tsx lib/laundry-order-page.render.test.tsx lib/laundry-invoice-payment.render.test.tsx`. Expected: all pass on unchanged code. Record the pass counts in the M6 record.
- [ ] **Step 3: Commit the documents.** Run `git add docs/superpowers/specs/2026-12-08-refund-button-accessible-names-design.md docs/superpowers/plans/2026-12-08-refund-button-accessible-names-plan.md`, then `git commit -m "docs(232): add the Accepted spec and plan for Refund button names"`. Expected: `git show --stat HEAD` lists exactly those two files.

### Task 1: Move every existing refund check onto per-file matchers (type: code, characterization)

These tests pin behaviour that is already correct, so they are **characterization tests**. They must pass before and after Task 2. They match the old visible "Refund payment" as well as the new label (spec §3).

**Files:**
- Modify: `apps/web/lib/invoice-payments-panel.render.test.tsx`
- Modify: `apps/web/lib/laundry-order-page.render.test.tsx`
- Modify: `apps/web/lib/laundry-invoice-payment.render.test.tsx`

**Interfaces (test-local, one per file):**
- Panel file (jsdom): `function refundButtons(): HTMLButtonElement[]`. Returns every `document.body` button where the trimmed `textContent` is `'Refund'` or `'Refund payment'`, or the `aria-label` starts with `'Refund '`. Add this comment: `// Meaningful only while no dialog is open: the dialog's submit button is also "Refund payment".`
- Order-page file (HTML), inside `describe('order page invoice and payment (#166)')` next to `buttonLabels`: `function refundButtonNames(html: string): string[]`. It matches each `/<button\b([^>]*)>(.*?)<\/button>/g`. It keeps a button when the inner text is `'Refund'` or `'Refund payment'`, or the attributes contain `aria-label="Refund `. For each kept button it returns its `aria-label` value, or its inner text when there is none.
- Invoice-payment file (HTML): `function refundButtonNames(html: string): string[]`, with the same contract as the order-page helper.

- [ ] **Step 1: Panel file.** Add `refundButtons()` next to `buttons()`. Replace every `buttons('Refund payment')` with `refundButtons()` in these places:
  - the `REFUNDED` test (`expect(buttons('Refund payment')).toHaveLength(0)`);
  - the gating table (`expect(buttons('Refund payment').length > 0).toBe(refund)`);
  - the `VOID` test;
  - `openRefund()`;
  - both `click(buttons('Refund payment')[0]!)` in `describe('InvoicePaymentsPanel refund method')`.

  The `buttons()` helper itself stays: `Record payment` still uses it.
- [ ] **Step 2: Order-page file.** Add `refundButtonNames`. Replace:
  - `expect(buttonLabels(invoice).filter((label) => label === 'Refund payment')).toHaveLength(2);` with `expect(refundButtonNames(invoice)).toHaveLength(2);` (the positive control);
  - `expect(buttonLabels(readOnly)).not.toContain('Refund payment');` with `expect(refundButtonNames(readOnly)).toEqual([]);`.
- [ ] **Step 3: Invoice-payment file: give the mock payment rows.**
  - Add `payments: [] as unknown[]` to the hoisted `card` object.
  - In the `useInvoicePaymentsQuery` mock, change `payments: { nodes: [], pageInfo: { hasNextPage: false } }` to `payments: { nodes: card.payments, pageInfo: { hasNextPage: false } }`.
  - Add `payments?: unknown[]` to `invoiceCard`'s `overrides` and set `card.payments = overrides.payments ?? [];` beside `card.invoice = overrides.invoice;`.
  - Add a module constant:

  ```tsx
  // A refundable payment row, so a Refund button can render when gating allows it (#232, spec §8.4).
  const REFUNDABLE_PAYMENT = {
    id: 'p1',
    invoiceId: 'i1',
    recordedByStaffId: 'staff-1',
    refundedPaymentId: null,
    amountMinorUnits: 10000,
    createdAt: '2026-11-01T00:00:00.000Z',
    method: 'CASH',
    paidAt: '2026-11-01T01:00:00.000Z',
    reference: null,
    refundableMinorUnits: 10000,
    status: 'COMPLETED',
    type: 'PAYMENT',
  } as const;
  ```
- [ ] **Step 4: Invoice-payment file: make the ANALYST check meaningful, and add its positive control.**
  - In `case 5: existing invoice …`, render with `invoiceCard('invoice', { invoice: INVOICE, role: 'ANALYST', payments: [REFUNDABLE_PAYMENT] })`. Replace `expect(html).not.toContain('Refund payment');` with `expect(refundButtonNames(html)).toEqual([]);`. Keep every other assertion in that test unchanged. The `₱450.00` and `>Unpaid<` checks are about the invoice amounts and badge, not the row's ₱100.00, so they still hold.
  - Add a test after case 5:

  ```tsx
  it('FINANCE may refund the same refundable payment (positive control for case 5, #232)', () => {
    const html = invoiceCard('invoice', { invoice: INVOICE, role: 'FINANCE', payments: [REFUNDABLE_PAYMENT] });
    expect(refundButtonNames(html)).toHaveLength(1);
  });
  ```
- [ ] **Step 5: Run.** `pnpm --filter web exec vitest run lib/invoice-payments-panel.render.test.tsx lib/laundry-order-page.render.test.tsx lib/laundry-invoice-payment.render.test.tsx`. Expected: all pass on unchanged component code. The new positive control passes, because "Refund payment" matches.

  If `case 5` fails only on `expect(html.split('>Unpaid<')).toHaveLength(2)` or another amount or text check because of the added row, stop and report it in the M6 record. Do not loosen the assertion without M5 review.
- [ ] **Step 6: Mutation run (characterization evidence, outside the commit).**
  - **Behaviour deliberately broken:** a Refund button is offered on every `PAYMENT` row, whatever the role, invoice status or refundable amount.
  - **Tests expected to fail:**
    - panel: the `REFUNDED` test, the `CUSTOMER_SUPPORT` and `ANALYST` rows of the gating table, and the `VOID` test;
    - order page: the ANALYST half of `forwards the role and viewer id to the payments panel`;
    - invoice-payment: `case 5`.
  - **Tests expected to keep passing:** the positive controls.

  Apply the break in the working tree, re-run the Step 5 command, record which tests failed, then revert. `git diff` must show only the Task 1 test edits. **The break is not committed.** If any listed test passes under the break, it is vacuous: stop and fix it before committing.
- [ ] **Step 7: Commit.** `git add` the three test files, then `git commit -m "test(web): match refund buttons by label or name in payment tests (#232)"`.

### Task 2: Distinct accessible names for Refund buttons (type: code, TDD)

**Files:**
- Modify: `packages/web/src/i18n/messages/en/laundry.ts` (`payments` object)
- Modify: `apps/web/components/billing/invoice-payments-panel.tsx` (history row map)
- Test: `apps/web/lib/invoice-payments-panel.render.test.tsx`, `apps/web/lib/laundry-order-page.render.test.tsx`, `apps/web/lib/laundry-invoice-payment.render.test.tsx`

**Interfaces:**
- Consumes: Task 1's `refundButtons()` and `refundButtonNames(html)`.
- Produces: message keys `payments.refundAction` and `payments.refundActionLabel` (spec §4.2).

- [ ] **Step 1: Failing panel tests.** In `invoice-payments-panel.render.test.tsx`, add a fixture after `P2`:

  ```tsx
  const G1 = payment({ id: 'g1', amountMinorUnits: 12500, method: 'GCASH', paidAt: '2026-11-01T06:15:00.000Z', refundableMinorUnits: 12500 });
  ```

  Then add this `describe`:

  ```tsx
  describe('InvoicePaymentsPanel Refund button names (#232)', () => {
    const P1_NAME = 'Refund ₱300.00 Cash payment of Nov 1, 2026, 9:00 AM';
    const G1_NAME = 'Refund ₱125.00 GCash payment of Nov 1, 2026, 2:15 PM';

    beforeEach(() => {
      setInvoice('PARTIALLY_PAID', { due: 7500, paid: 42500, total: 50000 }, [P1, G1]);
    });

    it('names each Refund button after its own payment, with literal English', () => {
      render('FINANCE');
      expect(refundButtons().map((button) => button.getAttribute('aria-label'))).toEqual([P1_NAME, G1_NAME]);
    });

    it('shows "Refund" and starts the name with it', () => {
      render('FINANCE');
      for (const button of refundButtons()) {
        expect(button.textContent?.trim()).toBe('Refund');
        expect(button.getAttribute('aria-label')?.startsWith('Refund ')).toBe(true);
      }
    });

    it("a row's button is named with that row's displayed values: the payment amount, not the refundable remainder", () => {
      render('FINANCE');
      const row = rows()[0]!;
      for (const part of ['₱300.00', 'Cash', 'Nov 1, 2026, 9:00 AM']) expect(row.textContent).toContain(part);
      const name = row.querySelector('button')!.getAttribute('aria-label');
      expect(name).toBe(P1_NAME);
      expect(name).not.toContain('₱200.00');
    });

    it('the button found by its name refunds that payment', () => {
      render('FINANCE');
      click(refundButtons().find((button) => button.getAttribute('aria-label') === G1_NAME)!);
      choose('CASH');
      submit();
      expect(panel.refunds[0]!.options.variables.input).toMatchObject({ paymentId: 'g1', amountMinorUnits: 12500 });
    });
  });
  ```

  `rows()`, `choose()`, `submit()` and `click()` are the file's existing helpers.
- [ ] **Step 2: Failing HTML assertions.**
  - In `laundry-order-page.render.test.tsx`, after `expect(refundButtonNames(invoice)).toHaveLength(2);`, add:

    ```tsx
    expect(refundButtonNames(invoice)).toEqual([
      'Refund ₱100.00 Cash payment of Nov 1, 2026, 9:00 AM',
      'Refund ₱100.00 Cash payment of Nov 1, 2026, 9:00 AM',
    ]);
    ```

    The two fixture rows are identical, which is the residual case the spec accepts (author call 2).
  - In `laundry-invoice-payment.render.test.tsx`'s positive control, add `expect(refundButtonNames(html)).toEqual(['Refund ₱100.00 Cash payment of Nov 1, 2026, 9:00 AM']);`.
- [ ] **Step 3: Run and see them fail.** Use the Task 1 Step 5 command. Expected: 6 tests fail. They are the four new panel tests, `forwards the role and viewer id to the payments panel`, and `FINANCE may refund the same refundable payment (positive control for case 5, #232)`. The last two fail only on their new `toEqual` name assertion. The buttons still show "Refund payment" and have no `aria-label`, and the fourth panel test fails because `find()` returns `undefined`. Every other test passes.
- [ ] **Step 4: Copy.** In `packages/web/src/i18n/messages/en/laundry.ts`, inside `payments`, add `refundAction: 'Refund',` and `refundActionLabel: 'Refund {amount} {method} payment of {paidAt}',`. Keep the object's existing alphabetical key order: both go immediately before `refundOf`.
- [ ] **Step 5: Component.** In `invoice-payments-panel.tsx`, inside `history.payments.map((row) => { … })`:
  - Compute three values once per row:
    - `const amountText = formatMinorUnits(row.type === 'REFUND' ? -row.amountMinorUnits : row.amountMinorUnits);`
    - `const methodText = t(\`payments.method.${row.method}\`);`
    - `const paidAtText = formatManilaDateTime(row.paidAt as string);`
  - Render the Paid at, Method and Amount cells from these three values instead of their inline expressions.
  - On the Refund `Button`, set `aria-label={t('payments.refundActionLabel').replace('{amount}', amountText).replace('{method}', methodText).replace('{paidAt}', paidAtText)}`. Change its child from `t('payments.dialog.refundTitle')` to `t('payments.refundAction')`.

  Leave `describe()` (used by "Refund of …"), the dialog, and `canRefundPayment` untouched.
- [ ] **Step 6: Run and see them pass.** Use the Task 1 Step 5 command. Expected: every test in the three files passes, including all of Task 1's.
- [ ] **Step 7: Repeat the mutation run after the change (evidence for invariant 6, outside the commit).** With Step 5 applied, re-apply the Task 1 Step 6 break (a Refund button on every `PAYMENT` row, whatever the role, status or refundable amount). Re-run the Task 1 Step 5 command.
  - **Expected to fail:** the same tests Task 1 Step 6 lists.
  - **Expected to keep passing:** the positive controls.

  This run shows the negative checks fail against the new label-and-name markup. The matchers' attribute keep-condition is confirmed at M7 by inspection (Review Focus 1). Record the result, then revert the break. `git diff` must show only the Step 1–5 edits. **The break is not committed.**
- [ ] **Step 8: Commit.** Add the two source files and the three test files, then `git commit -m "fix(web): name each payment Refund button after its payment (#232)"`.

### Task 3: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `pnpm --filter web exec tsc --noEmit`. Expected: exit 0.
- [ ] **Step 2:** `pnpm run lint`. Expected: exit 0.
- [ ] **Step 3:** `pnpm run test`. Expected: every package's tests pass. This is the CI `test` job's command.
- [ ] **Step 4:** `git diff main --stat`. Expected: only the five Scope files, plus the spec and plan committed in Task 0 Step 3.
- [ ] **Step 5 (recommended, not required; spec §8):** if a local stack is available, open an invoice with two refundable payments and check in the accessibility tree that the two Refund buttons have distinct names, as in #209 row C1. Record the result, or record "not run".

## Traceability

| Spec requirement | Task |
| --- | --- |
| §4.1 visible label, `aria-label`, props unchanged | Task 2 Steps 1, 5 |
| §4.2 message copy; dialog keys unchanged | Task 2 Step 4; Global Constraints |
| §4.3 one source for row values | Task 2 Step 5; Step 1 third test |
| §4.4 worked-example semantics (payment amount, not refundable) | Task 2 Step 1 (`P1`) |
| §5.1 Label in Name | Task 2 Step 1 second test |
| §5.2, §5.3, §5.5 | Task 2 Step 5; Task 3 Steps 1–2 |
| §5.4 gating and dialog unchanged | Task 1 (characterization), Task 2 Step 1 fourth test |
| §5.6, §8.4 non-vacuous negatives with positive controls | Task 1 Steps 1–6; Task 2 Step 7 |
| §8.1 distinct names, new non-Cash fixture | Task 2 Step 1 (`G1`) |
| §8.2 label and Label in Name | Task 2 Step 1 |
| §8.3 name maps to the right row | Task 2 Step 1 |
| §8.5 positive checks updated | Task 1 Steps 1–2; Task 2 Step 2 |
| §8.6 typecheck, lint, tests | Task 3 |
| Spec §11 deferrals (tie-breaker; #209 re-run) | Not implemented. Task 3 Step 5 is optional evidence only. |

## Risks (execution only)

- **Worktree dependencies:** the worktree has no `node_modules` until Task 0.
- **Mutation runs:** Task 1 Step 6 and Task 2 Step 7 apply the break to the source file only. Revert it before staging.
- **Case 5 amount assertions:** in `laundry-invoice-payment`, case 5 might interact with the added row. Task 1 Step 5 says to stop rather than weaken those checks.
- **Shared stash:** the stash stack is shared with other worktrees. Don't stash during the Task 1 Step 6 mutation run; revert the break by hand or with `git checkout -- <file>` on the source file only.

## Appendix A. M5 review records

These are condensed records of the two independent reviewer reports, with the evidence as reported. Both reviewers were fresh agents that did not author the plan or the spec, and both worked read-only on the repository.

### A.1 Round 1, on revision 1 (SHA-256 `6f952b0e…485b9c`): Returned for Revision

**Blocking:**
- **P1** (executability). `REFUNDABLE_PAYMENT` listed `invoiceId` before `id`. `contextforge/record-key-order` ranks `id`=0, `*Id`=1 and every other key 2 (`tooling/eslint.contextforge.mjs:21-29`), and it is enabled for `apps/web` (`:398-406`; `apps/web/eslint.config.mjs:10`). An ESLint stdin run gave `3:3 error Expected 'id' to come before 'invoiceId'`.
- **P2** (TDD). Task 2's third test passed on unchanged code. The row cells already render the fragments (`invoice-payments-panel.tsx:168,177,179`), and `expect(P1_NAME).not.toContain('₱200.00')` compared two literals.

**Non-blocking:**
- **P3:** Task 0 was typed `configuration`, but under convention C1 a dependency install is not a live setting.
- **P4:** Review Focus 1 overclaimed what the Task 1 mutation proves.

**Info:**
- **P5:** a misspelled `refundAction` is caught only by the label test.
- **P6:** `G1.paidAt` was later than the faked clock (`:55`).
- **P7:** `refundButtons()` also matches the dialog's submit button while the dialog is open.
- **P8:** Task 3's type and when the documents get committed.

**Verified with no finding:**
- literal names, byte for byte;
- `renderToStaticMarkup` writes `₱` and commas raw in `aria-label`;
- `sort-keys` placement of the new keys;
- helpers and fixtures; `case 5` still holds with the added row;
- the Task 1 mutation's failure list is complete;
- commands match CI.

All P1–P8 were resolved in revision 2.

### A.2 Round 2, on revision 2 (SHA-256 `a44c30ba…647df5`): Accepted, no blocking findings

**Method:** the reviewer used a `git archive` scratch copy of `7585658`, with the main checkout's `node_modules` symlinked in read-only. It applied every plan edit as written, and implemented the contract-only helpers in the most direct way. No repository, worktree or `node_modules` file was written. The scratch copy was deleted afterwards.

**Results:**
- **Baseline:** 164/164 passed. After Task 1, 165/165 passed, and `case 5` held.
- **Task 1 Step 6 mutation:** exactly six tests failed.
  - Panel: `REFUNDED`, `CUSTOMER_SUPPORT`, `ANALYST`, `VOID`.
  - Order page: ANALYST.
  - Invoice-payment: `case 5`.
  - Every positive control passed.
- **Task 2, before the change:**
  - test 1 got `[null, null]`;
  - test 2 got `'Refund payment'`;
  - test 3 got `null`;
  - test 4 threw a `TypeError` from `find()`;
  - both HTML name assertions failed.
- **Task 2, after the change:** 169/169 passed.
- **Task 2 Step 7 mutation:** the same six tests failed.
- **Lint and types:** ESLint was clean on the three test files, the component and `laundry.ts`. `tsc --noEmit -p apps/web` exited 0, and a planted type error was caught.
- **Names:** literal names matched on Node 20.18.1, 20.20.0, 22.23.2 and 24.23.0.

**Findings:**
- **P2-1** (non-blocking): Task 2 Step 3's expected result contradicted itself. Corrected in revision 3.
- **P2-2** (non-blocking): the plan overclaimed what Step 7 proves about the attribute keep-condition. Reworded in revision 3; that condition is confirmed at M7 by inspection.
- **P2-3** (info): the label test's loop would be vacuous with zero buttons, but test 1 pins two. No change.
- **P2-4** (info): the SHA-256 was supplied after dispatch and matches. No change.

