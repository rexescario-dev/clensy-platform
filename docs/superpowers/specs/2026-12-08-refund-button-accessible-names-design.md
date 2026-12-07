# Distinct Accessible Names for Payment-History Refund Buttons — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 3) |
| Revision | 3 — 2026-12-08. Wording only: M3 round 2 findings R2-1, R2-2 and R2-3. Revision 2 (SHA-256 `f55c4b597ad7d954989427c0f5e956cc139c071e67036e6948f6b0bf78186eb0`) was the subject of M3 round 2. |
| Date | 2026-12-08 |
| Document kind | Architecture RFC (web presentation contract) |
| Tracking issue | [#232](https://github.com/rexescario-dev/clensy-platform/issues/232) — fix(web): Refund buttons in payment history have identical accessible names. Found by the [#209](https://github.com/rexescario-dev/clensy-platform/issues/209) browser check (row C1). |
| Depends on (Accepted) | [Laundry Payments & Financial Lifecycle](2026-11-02-laundry-payments-design.md) (#39). **Constrained:** its §4.10 web panel changes the payment-history Refund action's visible label and gives it a row-specific accessible name. Nothing else in #39 changes: not refund gating, the refund dialog, the commands, GraphQL or data. [Single-App i18n Provider](2026-10-02-single-app-i18n-provider-design.md). **Relied upon:** the new copy goes in `@clensy/web` messages. [`@clensy/ui` as the Shared UI System](2026-09-16-shadcn-ui-boundary-design.md) (#57). **Relied upon:** its §4.1 rule that `apps/web` uses UI only through `@clensy/ui`'s public API. Invariant 5 relies on it. |
| Followed by | None. |
| Pre-M2 decision | Owner, 2026-12-08 (brainstorm): **Option A**. The visible label is "Refund"; the accessible name includes amount, method and date; the name MUST use the same formatted values the row displays. Option B, keeping the visible "Refund payment" and appending details, was rejected. |
| M3 history | **Round 1 — Returned for Revision**, 2026-12-08. The independent reviewer was a fresh agent that did not author the spec. **Blocking finding (completeness):** the affected-test inventory named only the panel test. `laundry-order-page.render.test.tsx` and `laundry-invoice-payment.render.test.tsx` also depend on the old label, and two negative gating checks would have become vacuous. **Non-blocking:** literal English test expectations; no Testing Library in the repository; cite the UI-boundary spec; ordering rule for future locales; `amountText` definition; the note in worked example 2; a new test fixture is needed. Revision 2 resolves all of them (§8, §1.1, §3, §4.3, §4.4, §5). Revision 2 also found that the `laundry-invoice-payment` negative check was already vacuous before this change (§1.1). All three author calls in §7 were confirmed by the reviewer and are unchanged. **Round 2 — Accepted, no blocking findings**, 2026-12-08, on revision 2. The reviewer was a fresh agent that had not authored the spec or seen the round 1 report, and it reviewed against `main` at `7585658`. **R2-1** (non-blocking): the matcher must read `aria-label` in rendered-HTML tests, and positive controls must use the same matcher. Addressed in revision 3 (§3, §8.4). **R2-2** (non-blocking): tenant overrides are roles-only, so only application-owned overrides can reach these keys. Addressed in revision 3 (§4.2, §9). **R2-3** (info): mock citation corrected in revision 3 (§1.1). **R2-4** (info): worked examples verified byte for byte on Node 20, 22 and 24. No change required. Review records: Appendix A. Revision 3 has **not** had another independent M3 review. Its changes are the wording corrections the round 2 reviewer specified, applied by the author. |
| M3 decision | **Accepted** — 2026-12-08, by the owner, on M3 round 2's Accept, with R2-1 to R2-3 applied in revision 3. **Owner decision: Option A** (visible "Refund"; the accessible name includes amount, method and date, reusing the row's displayed values). The owner confirms that §4.1–§4.2 record Option A. All three author calls in §7 stand. This decision does not authorize M4 planning or implementation; each needs its own owner authorization. |

---

## 1. Primary question and thesis

**Question:** Every Refund button in the invoice payments panel is named "Refund payment". How should each one be named so assistive-technology users can tell which payment it refunds, without breaking voice control?

**Thesis:** The button's visible text becomes **"Refund"**. Its accessible name, set with `aria-label`, comes from a message template. In English it starts with that visible word and names the row's amount, method and date: "Refund ₱5.00 Cash payment of Nov 14, 2026, 9:34 AM". The three values are the exact strings the row shows in its Amount, Method and Paid at cells. Each is computed once per row and used by both the cell and the name. The refund dialog is unchanged.

### 1.1 Background (state on `main` at `7585658`)

- `apps/web/components/billing/invoice-payments-panel.tsx` renders the payment history table. It is mounted on the laundry order page's "Invoice and payment" section and in the billing invoice drawer, so fixing the component fixes both.
- Each row's actions cell renders a `Button` from `@clensy/ui` when `canRefundPayment(role, status, row)` is true. That means:
  - a `PAYMENT` row with a positive refundable amount;
  - viewed by `TENANT_OWNER` or `FINANCE`;
  - on an invoice that is not `VOID`.

  The button's text, and so its accessible name, is `t('payments.dialog.refundTitle')` = "Refund payment". That is the same key as the refund dialog's title.
- The row's cells show:
  - Paid at: `formatManilaDateTime(row.paidAt)`;
  - Method: `t('payments.method.<METHOD>')`;
  - Amount: `formatMinorUnits(±row.amountMinorUnits)`, negated for `REFUND` rows.
- English (`packages/web/src/i18n/messages/en/laundry.ts`) is the only locale. `t(key)` returns the key itself when the message is missing (`packages/web/src/i18n/use-clensy-translations.ts`). Interpolation in this panel uses `t(key).replace('{placeholder}', value)`.
- The order page also has an unrelated **"Refund order"** button (`laundry.ts` `refund: 'Refund order'`). It has no `aria-label`.
- **Tests that depend on the old label.** The repository has no Testing Library. Tests inspect the DOM or rendered HTML directly.

  | File | Uses of "Refund payment" | How buttons are found |
  | --- | --- | --- |
  | `apps/web/lib/invoice-payments-panel.render.test.tsx` | :242 (`REFUNDED` shows none), :269 (role gating, positive and negative), :276 (`VOID` shows none), :431, :463, :476 (open the refund dialog) | `buttons(text)`: `<button>` elements whose trimmed `textContent` equals `text` (:132–134) |
  | `apps/web/lib/laundry-order-page.render.test.tsx` | :936 (FINANCE sees two), :944 (ANALYST sees none) | `buttonLabels(html)`: the inner HTML of each `<button>` in the rendered markup (:849–851) |
  | `apps/web/lib/laundry-invoice-payment.render.test.tsx` | :243 (ANALYST may "neither record nor refund": `html` does not contain "Refund payment") | substring of the rendered HTML |

  **Pre-existing gap.** The `laundry-invoice-payment` mock always returns `payments: { nodes: [] }`: `laundry-invoice-payment.render.test.tsx:22–47` (nodes at :34). No Refund button can render there for any role, so the :243 check is vacuous even on `main`.

## 2. Scope

### In scope (normative)

- The Refund button in each payment-history row of `InvoicePaymentsPanel`: its visible text and accessible name (§4).
- Two new `laundry` message keys in `@clensy/web` (§4.2).
- Test changes in **all three** files listed in §1.1, under the verification contract in §8:
  - new assertions for the new names;
  - positive assertions updated to the new names;
  - every negative "no Refund button" check made able to fail.

### Informative

- The fix reaches both mount points (the order page and the billing drawer) through the one shared component. No host code changes.

### Out of scope (normative)

- The refund dialog. Its title ("Refund payment"), submit label, notice and fields are unchanged.
- The Record payment button, the Load more button, the order page's "Refund order" button, and other controls.
- Refund gating (`canRefundPayment`), the refund flow, GraphQL, API, data and audit.
- Adding locales other than English.
- Changing how dates, amounts or methods are formatted anywhere.
- Adding Testing Library or any other test dependency.
- Re-running the #209 browser check in a browser or end to end. It is informative evidence, not a gate (§8).

## 3. Terminology

- **Visible label:** the text rendered inside the button.
- **Accessible name:** the name assistive technology announces. Here it comes from the button's `aria-label`. The button has no `aria-labelledby`, so the `aria-label` value is the accessible name.
- **Row display values:** for one payment row, the three strings rendered in its cells:
  - `amountText`: exactly the string rendered in the row's Amount cell. For a `PAYMENT` row, the only kind that can show a Refund button, that is `formatMinorUnits(row.amountMinorUnits)`, a positive amount.
  - `methodText`: exactly the string rendered in the Method cell, `t('payments.method.<row.method>')`.
  - `paidAtText`: exactly the string rendered in the Paid at cell, `formatManilaDateTime(row.paidAt)`.
- **Label in Name:** WCAG 2.2 SC 2.5.3. A component's accessible name contains its visible text label. Placing that text first is best practice.
- **Refund-capable button matcher (tests only):** a check that counts a `<button>` as a payment Refund button when either is true:
  - its visible text is exactly "Refund";
  - its `aria-label` starts with "Refund ".

  It also treats any remaining visible "Refund payment" as a match. It does not match the order page's "Refund order" button, whose visible text is not exactly "Refund" and which has no `aria-label`.

  In rendered-HTML tests the matcher MUST read both the button's inner text and the `aria-label` attribute in its opening tag. `laundry-order-page`'s existing `buttonLabels` returns inner HTML only and is not sufficient on its own.

## 4. Contracts

### 4.1 Button

For every row where `canRefundPayment(role, status, row)` is true, the Refund button:

1. renders the visible label `t('payments.refundAction')`, which is **"Refund"** in English;
2. has `aria-label` set to `t('payments.refundActionLabel')`, with `{amount}`, `{method}` and `{paidAt}` replaced by that row's `amountText`, `methodText` and `paidAtText`;
3. keeps its existing `type`, `size`, `variant`, `disabled` and `onClick`.

### 4.2 Message copy (`packages/web/src/i18n/messages/en/laundry.ts`, under `payments`)

| Key | English |
| --- | --- |
| `payments.refundAction` | `Refund` |
| `payments.refundActionLabel` | `Refund {amount} {method} payment of {paidAt}` |

- `payments.dialog.refundTitle` and `payments.dialog.refundSubmit` are unchanged, and the dialog still uses them.
- Word order lives in the template, so a later locale can reorder the placeholders and the label word to suit its grammar.
- The two keys must stay in agreement by hand: the label template has to contain the visible label in every locale and in any application-owned override (`APP_I18N_OVERRIDES`, single-app i18n spec §4.1); tenant-sourced overrides are roles-only and cannot reach these keys. Nothing in the i18n setup links them. For English, the §8 tests are the guard.

### 4.3 One source for row display values

Each row computes `amountText`, `methodText` and `paidAtText` once, and its cells and the button's `aria-label` both use them. So the name can't drift from what the row shows; this is the owner's pre-M2 requirement.

The Amount cell keeps its current sign handling, a negative amount for `REFUND` rows. `amountText` is that cell's string, whatever the row type. It reaches the name only on `PAYMENT` rows, where it is positive.

### 4.4 Worked examples

| Row as displayed (Paid at · Type · Method · Amount) | Visible label | Accessible name |
| --- | --- | --- |
| Nov 14, 2026, 9:34 AM · Payment · Cash · ₱5.00 | Refund | Refund ₱5.00 Cash payment of Nov 14, 2026, 9:34 AM |
| Nov 14, 2026, 9:40 AM · Payment · GCash · ₱300.00 ¹ | Refund | Refund ₱300.00 GCash payment of Nov 14, 2026, 9:40 AM |
| Nov 14, 2026, 10:02 AM · Payment · Bank transfer · ₱1250.00 | Refund | Refund ₱1250.00 Bank transfer payment of Nov 14, 2026, 10:02 AM |
| A `REFUND` row, or a fully refunded payment | — (no button, as today) | — |

¹ *Explanatory context, not row content:* ₱100.00 of this payment has already been refunded. The row does not show that; the separate `REFUND` row shows "Refund of …". The name still gives the payment's own amount as its Amount cell shows it, ₱300.00, and not the ₱200.00 still refundable. The dialog still pre-fills and caps the refundable amount (#39 §4.10).

The date and amount strings are exactly what `formatManilaDateTime` (`en-PH`, Asia/Manila) and `formatMinorUnits` (no thousands separator) return on `main` at `7585658`, checked against both helpers. §4.3 requires reusing those helpers, so a later change to either one carries into the name.

## 5. Invariants (MUST / MUST NOT)

1. Each Refund button's accessible name MUST contain its visible label (SC 2.5.3). In English it MUST start with it. This spec does not require English word order of other locales.
2. The accessible name MUST include the row's amount, method and paid-at, taken from the same row display values its cells render (§4.3). It MUST NOT format them separately.
3. All button copy MUST come from `@clensy/web` messages. The component MUST NOT contain literal English.
4. Changes to the visible label and name MUST NOT change refund gating, the dialog, or which payment the dialog refunds.
5. The component MUST keep using `Button` from `@clensy/ui` and MUST NOT import shadcn/ui directly ([`@clensy/ui` boundary spec](2026-09-16-shadcn-ui-boundary-design.md) §4.1).
6. After this change, every test that asserts a role or invoice state shows **no** Refund button MUST be able to fail. If a Refund button rendered in that test's setup, the assertion would fail (§8.4).

## 6. Goals and non-goals

**Goals**
- Screen-reader and voice-control users can tell the Refund buttons apart and know which payment each one refunds (WCAG 2.4.6; 2.4.9 applied by analogy).
- Voice users can activate a button by saying its visible label, "Refund" (SC 2.5.3).
- The fix covers both mount points.
- Refund authorization coverage in tests is kept: no positive or negative check is lost or made vacuous.

**Non-goals**
- Renaming or restructuring the refund dialog.
- Unique names when two payments share amount, method and paid-at minute (§7, author call 2).
- A general accessibility audit of the panel or of other row actions.

**Anti-goals**
- A name that disagrees with what the row shows, such as a different date or currency format, or a refundable amount the row doesn't display.
- Copy assembled in code from fragments instead of one translatable template.
- Tests that pass because a translation key is missing, or because no Refund button could have rendered.

## 7. Rationale and author calls

The M3 round 1 reviewer confirmed all three author calls. They are unchanged.

- **Option A over B (owner decision).** "Refund ₱5.00 Cash payment of …" reads naturally, matches the ticket's example and starts with the visible word. B kept "Refund payment" visible but produced a stilted name. In the table, the row and its column headers give sighted users the context a short "Refund" leaves out.
- **`aria-label` (author call 1).** It is preferred over `aria-labelledby` and over visually hidden text:
  - One templated string lets each locale control word order and keeps the button self-contained.
  - Pointing at cell ids would need ids on every row's cells and would follow DOM order, not a sentence.
  - Visually hidden text would split the copy across elements inside `@clensy/ui`'s `Button`.
  - `Button` spreads its props onto a native `<button>` (`packages/ui/src/base/button.tsx`), so `aria-label` reaches the DOM.
- **Identical rows (author call 2).** Two payments with the same amount, method and minute would share a name. Accepted as a rare residual. Adding the optional reference or "Recorded by" would lengthen every name and add an empty-value case.
- **Payment amount, not refundable amount (author call 3).** It follows from the owner's rule that the name uses values the row displays. The row doesn't display the refundable remainder.

## 8. Verification contract

Tests use the repository's existing raw-DOM / rendered-HTML style. They read the button's `aria-label` attribute as its accessible name. There is no `aria-labelledby`, so the two are the same. **Expected accessible names are literal English strings.** The §4.2 template text is written out with each fixture's values. Tests MUST NOT build expected names from the `t(...)` lookup the component uses, because a missing key renders the key and would match itself. The formatter helpers MAY be used to produce the value strings, or the strings MAY be written literally.

1. **Distinct names (panel test).** `apps/web/lib/invoice-payments-panel.render.test.tsx` renders a refund-capable role with two refundable `PAYMENT` rows that differ in amount, method and paid-at.
   - Both existing payment fixtures (`P1`, `P2`) are `CASH`, so the test needs a new payment fixture with a different method, for example `GCASH`.
   - Exactly two Refund buttons render.
   - Their `aria-label`s are distinct, and each equals the literal English name for its row.
2. **Label and Label in Name.** Each such button's trimmed visible text is exactly "Refund", and its `aria-label` starts with "Refund ".
3. **Name maps to the right row.** Activating the second row's button (found by its `aria-label`) opens the refund dialog for that payment, and its id is sent on submit.
4. **Negative checks stay meaningful.** Each of these MUST use the §3 refund-capable button matcher, not the absence of the string "Refund payment":
   - panel test :242 (`REFUNDED`), :269 (role gating, the negative branch), :276 (`VOID`);
   - `laundry-order-page.render.test.tsx` :944 (ANALYST);
   - `laundry-invoice-payment.render.test.tsx` :243 (ANALYST).

   Every negative check MUST rest on a positive control: the same matcher finds at least one Refund button in the same file, for `FINANCE` or `TENANT_OWNER` with a refundable `PAYMENT` row on an invoice that is not `VOID`. The positive control named for each file MUST use the same matcher implementation as that file's negative checks. Beyond that, the setup depends on which condition the check isolates:
   - **Role checks** (panel :269 negative branch, `laundry-order-page` :944, `laundry-invoice-payment` :243) MUST run with at least one refundable `PAYMENT` row on an invoice that is not `VOID`. Then only the role keeps the button away. Positive controls:
     - in the panel test, the gating table's positive branch;
     - in `laundry-order-page`, the FINANCE half of the same test;
     - in `laundry-invoice-payment`, its mocked payment history MUST give the ANALYST case at least one refundable `PAYMENT` row, and the file MUST gain a positive control for `TENANT_OWNER` or `FINANCE` under the same mock. This closes the gap in §1.1.
   - **The `VOID` check** (panel :276) MUST run with a refund-capable role and a refundable `PAYMENT` row (it does today, with `TENANT_OWNER` and `P1`), so `VOID` is the only reason there is no button.
   - **The `REFUNDED` check** (panel :242) keeps its fixture: a fully refunded payment with a refundable amount of 0, viewed by `FINANCE`. Its point is that the fully refunded payment shows no button. It does not have to add a refundable row. Its guard is the positive control.
5. **Positive checks updated.** These find buttons by the new label or name, with their meaning unchanged:
   - panel test :269 (positive branch), :431, :463, :476;
   - `laundry-order-page.render.test.tsx` :936 (FINANCE sees exactly two Refund buttons).

   Where a test checks names, it uses the literal English strings.
6. The repository's web typecheck, lint and test commands pass.

A manual accessibility-tree check, as in #209 row C1, is recommended M6 evidence but is not required here.

## 9. Traceability

| Document | Relationship |
| --- | --- |
| [Laundry Payments & Financial Lifecycle](2026-11-02-laundry-payments-design.md) §4.10 | **Constrained.** Only the Refund action's label and name change. Every other §4.10 contract is relied upon unchanged. §4.10 calls the action "Refund", and this spec's visible label matches it. |
| [Single-App i18n Provider](2026-10-02-single-app-i18n-provider-design.md) | **Relied upon.** Copy goes in `@clensy/web` `laundry` messages. Overrides are partial (application-owned, `deepMerge`d), so the two keys are kept in agreement by hand (§4.2). |
| [`@clensy/ui` as the Shared UI System](2026-09-16-shadcn-ui-boundary-design.md) §4.1 | **Relied upon.** `apps/web` uses `Button` only through `@clensy/ui` (invariant 5). |
| #209 browser check, row C1 | Source of the defect (informative). |

## 10. Acceptance criteria (for this specification)

This Draft may move to Accepted after M3 when:

1. The owner confirms §4.1–§4.2 (visible "Refund" and the name template) as recording the Option A decision.
2. Author calls 1–3 in §7 stand (the round 1 reviewer confirmed them).
3. The §8 verification contract is accepted as meeting #232's three acceptance criteria:
   - the name includes amount, method and date (§4.1, invariant 2);
   - the text comes from `@clensy/web` (§4.2, invariant 3);
   - a component test asserts distinct names for two payments (§8.1).

   It must also keep refund authorization coverage non-vacuous across all three affected test files (§8.4, invariant 6).
4. The round 1 blocking finding is resolved, and the round 1 non-blocking observations are resolved or explicitly declined.

## 11. Explicit deferrals

- A reference or other tie-breaker in the name for otherwise-identical rows (author call 2).
- Re-running the #209 browser check on a rebuilt image.

## Appendix A. M3 review records

These are condensed records of the two independent reviewer reports, with their evidence as reported. Both reviewers were fresh agents that did not author this spec, and both worked read-only.

### A.1 Round 1, on revision 1: Returned for Revision

**Blocking.** Completeness of the scope and verification contract, and the accuracy of §1.1.
- `apps/web/lib/laundry-order-page.render.test.tsx:936` expects two "Refund payment" buttons, so it would fail.
- `:944` (ANALYST, `not.toContain('Refund payment')`) and `apps/web/lib/laundry-invoice-payment.render.test.tsx:243` would keep passing but stop testing anything.

Required: list every dependent test, and require that negative gating checks still fail if a Refund button appears. Resolved in revision 2.

**Non-blocking, all resolved in revision 2:**
1. `amountText` was defined inconsistently with the signed Amount cell (`invoice-payments-panel.tsx:179`).
2. There is no Testing Library in the repository. Tests use raw DOM, for example `buttons()` at `invoice-payments-panel.render.test.tsx:132–134`.
3. Expectations should be literal English, because `t()` returns the key when the message is missing (`packages/web/src/i18n/use-clensy-translations.ts:14–17`).
4. Future-locale word order, and keeping the two keys in agreement.
5. Cite `2026-09-16-shadcn-ui-boundary-design.md`.
6. Worked example 2's refunded amount is not displayed in the row (`invoice-payments-panel.tsx:171–174`).
7. A new fixture is needed, because `P1` and `P2` are both `CASH` (`invoice-payments-panel.render.test.tsx:89, 98`).
8. No action: the #39 §4.10 relationship.
9. No action: `.replace` and `$` patterns.

**Confirmed:**
- author calls 1–3;
- `Button` forwards `aria-label` (`packages/ui/src/base/button.tsx:43–62`);
- the worked examples are exact.

### A.2 Round 2, on revision 2 (SHA-256 `f55c4b59…86eb0`): Accepted, no blocking findings

**R2-1** (non-blocking). `laundry-order-page.render.test.tsx:849–851` `buttonLabels` returns inner HTML only. `laundry-invoice-payment.render.test.tsx:132–134` `buttons()` returns the whole element. Addressed in revision 3 (§3, §8.4).

**R2-2** (non-blocking). Tenant overrides are roles-only and `en`-only, per the `2026-10-03-tenant-label-overrides-design.md` M3 row. The author separately verified `apps/web/lib/tenant-label-overrides.ts:12–22`, which returns `{ roles }` only; that check is not part of the reviewer's report. The only route to these keys is `APP_I18N_OVERRIDES = {}` (`apps/web/lib/clensy-i18n-overrides.ts:8`), merged by `deepMerge` (`packages/web/src/i18n/i18n-context.tsx:14`). Addressed in revision 3 (§4.2, §9).

**R2-3** (info). The mock is at `laundry-invoice-payment.render.test.tsx:22–47`, with `nodes: []` at :34. Corrected in revision 3 (§1.1).

**R2-4** (info). Worked examples match byte for byte, with U+0020 only and no U+202F, on Node v20.18.1, v20.20.0, v22.23.2 and v24.23.0. CI uses Node 20. No change.

**Verified with no finding:**
- **Test list complete:** "Refund payment" appears only at the cited lines in the three test files.
- **Negative checks can fail:** each has a positive control. The VOID and REFUNDED exceptions match `canRefundPayment` (`apps/web/lib/invoice-payments.ts:36–48`).
- **No false matches:** the matcher can't hit "Refund order" or the dialog's submit button.
- **Message keys:** the new keys collide with none.
- **UI boundary:** the boundary spec's §4.1 exists and supports the cited rule.
- **No #227 overlap:** nothing in the spec depends on the uncommitted #227 plan edit.
- **Ready for M4:** M4 has no normative semantics to invent.
