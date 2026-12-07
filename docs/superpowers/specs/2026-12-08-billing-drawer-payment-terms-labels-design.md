# Translated Payment Terms in the Billing Invoice Drawer — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 2) |
| Revision | 2 — 2026-12-08. Wording only: M3 round 1 non-blocking findings R1-1, R1-2 and R1-3. Revision 1 was the subject of M3 round 1. |
| Date | 2026-12-08 |
| Document kind | Architecture RFC (web presentation contract) |
| Tracking issue | [#233](https://github.com/rexescario-dev/clensy-platform/issues/233): fix(web): billing drawer shows payment terms as raw values. Found by the [#209](https://github.com/rexescario-dev/clensy-platform/issues/209) browser check (row O1). Related: [#166](https://github.com/rexescario-dev/clensy-platform/issues/166). |
| Depends on (Accepted) | [Laundry Invoices](2026-09-06-laundry-invoices-design.md) (#38). **Constrained:** its `/app/billing` invoice drawer shows the invoice's terms (§2, Web; the drawer header in §4.10, Detail). This spec fixes how the terms *value* is presented. Nothing else in #38 changes: not the `InvoicePaymentTerms` enum, its GraphQL type, generation, or immutability. [Web i18n Architecture](2026-09-13-web-i18n-architecture-design.md). **Relied upon:** user-facing copy comes from `@clensy/web` messages. [Single-App i18n Provider](2026-10-02-single-app-i18n-provider-design.md). **Relied upon:** `/app/*` pages read messages through `useClensyTranslations`, under the one app provider. [Laundry Payments & Financial Lifecycle](2026-11-02-laundry-payments-design.md) (#39). **Relied upon only:** its §4.8 says terms are informational, and this spec changes no behavior that depends on terms. Its §4.10 "Existing billing screens" bullet moved this drawer's payment status badge from the raw enum to the translated label the laundry page uses. This spec applies the same pattern to the terms value (§5). |
| Followed by | None. |
| Pre-M2 decision | Owner, 2026-12-08 (brainstorm): **Option A, values only.** Translate the payment-terms value through `paymentTerms.*`. Keep the drawer's "Payment terms" row label unchanged. Add no translation keys. Change no other drawer label. Do not widen the slice into general drawer localization. Option B (also translating this row's label) and Option C (translating every drawer label) were rejected for this slice. The owner suggested a separate follow-up issue for the drawer's labels (§9). |
| M3 history | **Round 1 — Accepted, no blocking findings**, 2026-12-08, on revision 1. The reviewer was a fresh agent, on the most capable model, that did not author the spec. It reviewed against `main` at `0ecfcab` and verified every §1.1 citation in the code. It confirmed that §6 is achievable: the test harness falls back to the default English messages, and the `PAY_NOW` negative check fails on `main`, so it is not vacuous. Non-blocking: **R1-1** (info) cite #39 §4.10's "Existing billing screens" precedent. **R1-2** (info) cite #38 §4.10, where the drawer header names `paymentTerms`. **R1-3** (non-blocking) invariant 3 should say "labels and values". Revision 2 applies all three (dependency row, §4.2). Revision 2 has **not** had another independent M3 review. Its changes are the wording corrections the reviewer specified, applied by the author. |
| M3 decision | **Accepted** — 2026-12-08, by the owner, on revision 2, on M3 round 1's Accept with R1-1 to R1-3 applied. The owner found the three wording changes appropriate and found that they do not alter the approved scope (Option A, values only). This decision does not authorize implementation. M4 planning is authorized separately, and M6 needs M5 acceptance first. |

---

## 1. Primary question and thesis

**Question:** How should the billing invoice drawer present an invoice's payment terms?

**Thesis:** The drawer's Payment terms value is the translated label `t('paymentTerms.<value>')` from the `laundry` namespace. These are the same message keys the laundry order page uses for the same field. The row label, the other rows, the message catalog and the data are unchanged.

### 1.1 Background (state on `main` at `0ecfcab`)

- `apps/web/app/app/billing/page.tsx:181` renders the drawer's Payment terms value as `{invoice.paymentTerms}`. Users see the raw GraphQL enum value: `PAY_NOW`, `PAY_ON_DELIVERY` or `PAY_ON_COMPLETION`.
- The drawer component already calls `useClensyTranslations('laundry')` (`page.tsx:137`). It uses that translator for the Payment status badge: `` t(`invoicePaymentStatus.${invoice.paymentStatus}`) `` (`page.tsx:191`).
- The laundry order page shows the same field translated: `` t(`paymentTerms.${invoice.paymentTerms}`) `` (`apps/web/components/laundry/laundry-invoice-payment.tsx:218`, from #166), with the same `laundry` translator.
- The English catalog (`packages/web/src/i18n/messages/en/laundry.ts:248–252`) maps `PAY_NOW` → "Pay now", `PAY_ON_COMPLETION` → "Pay on completion", `PAY_ON_DELIVERY` → "Pay on delivery". The file's header comment states the convention: keys are the GraphQL enum values, so screens resolve `` t(`paymentTerms.${value}`) `` with no mapping table.
- `apps/web/lib/laundry-presentation-contract.test.ts:52` asserts, at the type level, that the keys of `paymentTerms` equal `InvoicePaymentTerms`. So every value the API can return has a message.
- `t(key)` returns the key itself when no message exists (`packages/web/src/i18n/use-clensy-translations.ts:14–17`).
- **Hardcoded labels.** Every drawer row label is a hardcoded English string, "Payment terms" included. This slice leaves them alone (§2).
- **Existing test.** `apps/web/lib/billing-page.render.test.tsx` renders the real page with the Apollo hooks mocked. Its `useInvoiceQuery` mock always returns `paymentTerms: 'PAY_NOW'` (:78). No current test asserts the Payment terms value.

## 2. Scope

### In scope (normative)

- The value cell of the billing invoice drawer's Payment terms row (§4).
- One new assertion in `apps/web/lib/billing-page.render.test.tsx` (§6).

### Out of scope (normative)

- The "Payment terms" row label and every other drawer label. They stay hardcoded English (owner decision; follow-up in §9).
- Message catalog changes. No key is added, renamed or reworded.
- The laundry order page, which already translates terms.
- The `InvoicePaymentTerms` enum, GraphQL, API, data, and any behavior that depends on terms.
- The billing list table, which has no terms column.
- Locales other than English.
- Re-running the #209 browser check. It is informative evidence, not a gate.

## 3. Terminology

- **Payment terms value:** the `<dd>` text that follows the drawer's "Payment terms" `<dt>`.
- **Terms label:** the message `laundry.paymentTerms.<InvoicePaymentTerms>`, for example "Pay now" for `PAY_NOW`.

## 4. Design

### 4.1 Presentation

For a loaded invoice, the Payment terms value MUST be exactly `` t(`paymentTerms.${invoice.paymentTerms}`) ``, where `t` is the drawer's existing `useClensyTranslations('laundry')` translator.

| `invoice.paymentTerms` | Payment terms value (en) |
| --- | --- |
| `PAY_NOW` | Pay now |
| `PAY_ON_COMPLETION` | Pay on completion |
| `PAY_ON_DELIVERY` | Pay on delivery |

### 4.2 Invariants

1. The drawer MUST NOT show a raw `InvoicePaymentTerms` value as the Payment terms value.
2. The drawer and the laundry order page MUST resolve the same invoice's terms through the same message key, `laundry.paymentTerms.<value>`. A message change, or an application-owned override (`APP_I18N_OVERRIDES`), therefore reaches both screens.
3. The "Payment terms" row label, and every other drawer row's label and value, MUST be unchanged, in text and in order.
4. `@clensy/web` messages MUST be unchanged.
5. The change MUST NOT add a mapping table, helper or component for terms. The existing `t` call convention is the whole mechanism.

## 5. Rationale

- **The keys already exist and are enforced.** The catalog convention and the presentation-contract type test make `t('paymentTerms.<value>')` total over the enum. A local mapping, or a shared helper for one call site, would duplicate that guarantee.
- **The same translator is already in scope.** The drawer translates its status badge with the same pattern. So the fix follows the code next to it.
- **Values only (owner decision).** Translating only this row's label would leave it the single translated label in a hardcoded list. Translating the whole drawer is a separate, larger slice (§9).

## 6. Verification contract

`apps/web/lib/billing-page.render.test.tsx` MUST gain a drawer assertion that:

- finds the Payment terms value through the "Payment terms" `<dt>` (the same `dt` → next sibling approach the file already uses for Payment status);
- expects exactly "Pay now" for the existing `PAY_NOW` fixture;
- expects the drawer's text not to contain `PAY_NOW`.

The existing English-literal style matches the file. The current suite must keep passing unchanged. Asserting more than one term is allowed but not required (owner decision: `PAY_NOW` is enough).

## 7. Worked example

An invoice `INV-2026-000001` with `paymentTerms: PAY_ON_DELIVERY`, opened at `/app/billing?detail=<id>`:

- before: `Payment terms   PAY_ON_DELIVERY`
- after: `Payment terms   Pay on delivery`. This is the same text the order page's invoice section shows for that invoice.

## 8. Non-goals

- Making the drawer fully localizable.
- Changing how terms are chosen, stored, or what they mean.
- Adding test dependencies or a browser/end-to-end check.

## 9. Follow-ons (explicit deferrals)

- **Billing drawer labels.** Move every hardcoded drawer label ("Customer", "Laundry order", "Payment terms", "Issued", "Due", "Payment status", "Subtotal", and so on) onto messages. The owner suggested this as a separate issue. It is not created by this spec.

## 10. Acceptance criteria (for this specification)

This specification may move from Draft to Accepted when Design Review (M3) confirms that:

1. It records the owner's Option A decision and its exclusions faithfully.
2. §4.1 fixes the presentation with no semantics left for M4 to invent.
3. §1.1's background matches `main` at `0ecfcab`.
4. The dependencies are cited with honest relationships, and the spec contradicts none of them.
5. §6 is specific enough for M4 to plan the test, and it satisfies issue #233's acceptance criterion "A test asserts the label for at least one term."
