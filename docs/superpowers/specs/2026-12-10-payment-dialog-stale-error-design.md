# Payment Dialog: Clear a Stale Submit Error — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-10 (revision 2) |
| Revision | 2 — 2026-12-10. Applies M3 round 1 findings R1-1 to R1-4 (§1.1, §1.2, §3, §4, §5, §7). Revision 1 (SHA-256 `0b9ef7546b6cc8e105d0956fb12ef787f6a20f0aa2a40925886a9a9f8540cdb3`) was the subject of M3 round 1. |
| Date | 2026-12-10 |
| Document kind | Architecture RFC (web presentation contract) |
| Tracking issue | [#231](https://github.com/rexescario-dev/clensy-platform/issues/231): fix(web): refund dialog keeps a stale server error after the next validation failure. Found by the [#209](https://github.com/rexescario-dev/clensy-platform/issues/209) browser check (row B1). |
| Baseline | `main` at `bcf92adcb4c6124edad3af57b66652539f2dc511` |
| Depends on (Accepted) | [Laundry Invoice Payments & Refunds](2026-11-02-laundry-payments-design.md) (#39). **Extended:** §4.10 says a failed write shows "inline alert with the server message". This spec adds when that alert is hidden again. Nothing else in #39 changes: commands, amounts, gating, idempotency keys, lock behaviour, GraphQL and data all stay the same. [Dashboard UX Foundation](2026-08-17-dashboard-ux-foundation-design.md). **Relied upon:** `FormDialog` (`@clensy/ui`) and its submit and close behaviour stay unchanged. [`@clensy/ui` as the Shared UI System](2026-09-16-shadcn-ui-boundary-design.md) (#57). **Relied upon:** no new UI import. |
| Followed by | None. |
| Pre-M2 decision | Owner, 2026-12-10 (brainstorm), approved for documentation: (1) clear the error when any of the four fields changes; (2) clear it at the start of every submit-handler call, before application validation; (3) keep the lock-reason behaviour; (4) do not change the shared mutation hook. Two approaches were rejected: clearing on submit only, because it misses the reported repro (§1.2), and resetting the hook's `error`. |
| M3 history | **Round 1: Accepted, no blocking findings.** 2026-12-10, on revision 1. The reviewer was a fresh agent that had not authored the spec, and it reviewed against `main` at `bcf92ad`. It ran the existing panel test file (38/38 passing) and confirmed that T1–T4 fail on `main` on their "no alert" assertion. Non-blocking findings: **R1-1** (medium): rule 2 *can* be observed on its own, through a clock moving backwards after a write-stage failure, because `pastManilaInstant` compares against the live `Date.now()`; add a test. **R1-2** (low): an in-flight-guard refusal does not set the hook's `error`. **R1-3** (low): say what happens to an edit made while a write is in flight. **R1-4** (low): give full paths for the host tests. Revision 2 applies all four (§1.1, §1.2, §3, §4, §5, §7; new test T5). Revision 2 has **not** had another independent M3 review: its changes are the corrections the round 1 reviewer specified, applied by the author. |
| M3 decision | **Accepted** — 2026-12-10, by the owner, on M3 round 1's Accept, with R1-1 to R1-4 applied in revision 2 (committed in `0b7fc57`; SHA-256 `9a61e73af53ec3b5053e55801754b8afaadf172dfe3201e95b603c00d3906cd1`; that value is from before this row and the Status row were filled in). The owner judged that a second independent review is not needed for these reviewer-requested corrections. **§7.2 accepted:** a field edit also hides a previous lock-refusal reason; the next submit rechecks the lock and shows the reason if it is still held. T1–T5 accepted, including T5's clock-rollback case. The existing lock-reason and retry-key tests stay unchanged, and all five new tests must be shown failing before the fix. This decision authorizes M4 planning only. M6 needs M5 acceptance and the owner's authorization. No push, PR or publication is authorized. |

---

## 1. Primary question and thesis

**Question:** After a write fails, the record and refund payment dialogs show an error alert. When should that alert disappear, so that it never sits next to a problem from a later attempt?

**Thesis:** The alert describes only the latest write attempt. It is hidden as soon as the user edits any field, and as soon as a new submit is handled. It reappears only when a later write attempt fails. The fix lives entirely in the dialog's own visibility flag. The shared mutation hook and its `error` value do not change.

### 1.1 Current behaviour (on `main` at `bcf92ad`)

- `apps/web/components/billing/invoice-payments-panel.tsx` defines `InvoicePaymentsPanel` and its private `PaymentDialog`.
  - One `PaymentDialog` serves both **Record payment** and **Refund** (`refund` prop).
  - The panel is mounted on the laundry order page (`apps/web/components/laundry/laundry-invoice-payment.tsx`) and in the billing invoice drawer (`apps/web/app/app/billing/page.tsx`). A fix in the dialog therefore covers both dialogs on both surfaces.
- The dialog renders `<p role="alert">{serverError}</p>` when `failed && serverError`.
  - `serverError` is `useInvoicePaymentMutations().error` (`apps/web/lib/use-invoice-payment-mutations.ts`). It holds one of three things: the server message, the fallback copy, or the lock-refusal reason (`payments.error.locked`). The hook sets it to `null` when a write starts, and replaces it when a write fails or the page lock refuses it. A refusal by the hook's in-flight guard leaves it unchanged.
  - `failed` is local dialog state. It becomes `true` when `onSubmit` returns `false`.
- `handleSubmit` runs application validation first (amount, method, paid-at). If validation fails, it returns early. Only once validation passes does it call `setFailed(false)` and then `onSubmit`.
  - So a resubmit that fails application validation leaves `failed === true`, and the old alert stays visible next to the new inline error.
- None of the four field `onChange` handlers touch `failed`.
- The dialog is remounted per open (`key={dialog.session}`), so reopening already starts with no alert. This spec does not change that.

### 1.2 The native-validation gap

The issue's step 4 clears **Amount** and submits. Amount has the HTML `required` attribute, so the browser blocks the submit event. `FormDialog`'s `onSubmit` never runs, and neither does `handleSubmit`.

- A fix that only clears the alert in `handleSubmit` would therefore not fix the reported case.
- Clearing the alert on a field edit does fix it: emptying Amount is an edit, and every browser-blocked state is reached through an edit.

After a failed write, every field has just passed application validation. Without an edit, nothing changes before the next attempt:
- the refund cap is fixed when the dialog opens (`dialog.payment`);
- an edited paid-at that was in the past stays in the past.

So a browser-blocked submit is reachable only after an edit. An application-invalid submit is too, with one exception:
- `pastManilaInstant` compares an edited paid-at with the live `Date.now()`, while the native `max` is fixed when the dialog opens.
- If the clock moves backwards after a write-stage failure (an NTP or manual correction), an edited paid-at that passed both checks can fail application validation with no new edit.
- In that case only rule 2 (§4) hides the alert.

## 2. Scope

### In scope (normative)

- When `PaymentDialog` shows and hides its submit-error alert (§4), for both Record payment and Refund.
- Regression tests in `apps/web/lib/invoice-payments-panel.render.test.tsx` (§5).

### Informative

- Both host surfaces (order page, billing drawer) inherit the change through the shared component. Their tests need no change.

### Out of scope

- `useInvoicePaymentMutations` (`apps/web/lib/use-invoice-payment-mutations.ts`), including when `error` is set or reset.
- `FormDialog` and every other `@clensy/ui` component.
- Inline validation messages (amount, method, paid-at): their text, and when they appear and clear.
- Native constraint attributes (`required`, `max`, `maxLength`) and `noValidate`.
- Message copy, i18n keys, the lock, idempotency keys, gating, GraphQL and the API.
- Any other dialog or form in the application, even one with a similar pattern.
- Refactoring the panel or the dialog beyond what §4 requires.

## 3. Terminology

- **Submit-error alert:** the `role="alert"` paragraph inside `PaymentDialog`. Its text is the hook's `error`: a server message, the fallback copy, or the lock-refusal reason.
- **Write-stage failure:** a handled submit that passes application validation, then has `onSubmit` return `false`. That covers a server or network error, and a refusal by the page lock or the hook's in-flight guard. An in-flight-guard refusal leaves the hook's `error` unchanged; while the original write is pending that value is `null`.
- **Field edit:** a change event, delivered through React's `onChange`, on any of the four dialog fields: method (`payment-method`), amount (`payment-amount`), reference (`payment-reference`), paid at (`payment-paid-at`).
- **Handled submit:** a call to `PaymentDialog`'s submit handler, made by `FormDialog`'s `onSubmit`. A submit blocked by the browser's native validation is not a handled submit.

## 4. Behaviour (normative)

1. **Edit hides.** A field edit on any of the four fields MUST hide the submit-error alert.
2. **Submit hides.** A handled submit MUST hide the submit-error alert before application validation runs.
   - This applies to every handled submit, including one that then fails application validation.
   - The existing early return while `submitting` is true MAY stay before this step. The alert is already hidden while a write is in flight, so the order makes no visible difference.
3. **Only a write-stage failure shows.** After the alert has been hidden, it MUST NOT reappear until a later handled submit ends in a write-stage failure. It then shows the hook's current `error`, as on `main`. A `null` `error` renders no alert.
   - *Informative:* the fields stay editable while a write is in flight. An edit then changes nothing, because the alert is already hidden. If that write then fails, rule 3 shows its error even though the fields have since changed. This is intended: the error describes the attempt that was sent.
4. **Lock reason preserved.** A write-stage failure caused by a page-lock refusal MUST still show the lock-refusal reason. That holds even when an earlier attempt showed a server message: the alert shows the new reason, never the old message.
   - The existing test "a submit refused by the lock shows the lock reason, not a stale error, and sends nothing" MUST pass unchanged.
   - By rule 1, a field edit after a lock refusal also hides the lock reason. The next submit asks for the lock again, and shows the reason again if it is still refused (author call, §7.2).
5. **No other change.**
   - Inline validation messages appear and clear exactly as on `main`.
   - The retry path keeps its idempotency key: the existing test "a retry keeps the key; after success a reopened dialog has a new key" MUST pass unchanged.
   - `useInvoicePaymentMutations` MUST NOT change. The dialog controls visibility only through its own state.
   - No new import, message key, DOM element or ARIA attribute is added.
6. **Both dialogs, both surfaces.** Rules 1–5 apply to the Record payment and Refund dialogs alike, on the laundry order page and in the billing drawer.

## 5. Verification contract

New tests go in `apps/web/lib/invoice-payments-panel.render.test.tsx` and use its existing helpers: `render`, `openRecord`, the refund-button helpers, `choose`, `type`, `submit`, `dialog`, and the deferred `records` and `refunds` with `reject`. "No alert" means `dialog().querySelector('[role="alert"]')` is `null`.

Each test produces a write-stage failure first, by rejecting the deferred mutation with a server message. It then asserts that this message is visible before taking the next step.

| ID | Dialog | Scenario | Must assert |
| --- | --- | --- | --- |
| T1 | Refund | Server error, then a field edit. Cover **each** of the four fields, for example with `it.each`. | No alert after the edit. No further refund request. |
| T2 | Refund | Server error, then edit Amount to a value that fails application validation, then submit. | The inline validation message is shown. No alert. Still exactly one refund request. |
| T3 | Record payment | Server error, then a field edit. At least one field is enough. | No alert after the edit. |
| T4 | Record payment | Server error, then edit Amount to a value that fails application validation, then submit. | The inline validation message is shown. No alert. Still exactly one record request. |
| T5 | Record payment | Edit paid-at to a past time and choose a method; submit; server error. Then move the faked system time (`vi.setSystemTime`) to before the edited paid-at, and submit again with no edit. | The paid-at inline error is shown. No alert. Still exactly one record request. |

**Failing first.** Each of T1–T5 MUST be run against the unmodified `PaymentDialog` before the fix and observed failing on its "no alert" assertion, not on setup. The M6 record keeps that evidence.

**Unchanged tests.** The existing lock-reason test and retry-key test (§4.4, §4.5) MUST pass without modification. The rest of the file, and the host test files `apps/web/lib/laundry-invoice-payment.render.test.tsx`, `apps/web/lib/laundry-order-page.render.test.tsx` and `apps/web/lib/billing-page.render.test.tsx`, MUST pass without modification.

**Limit of the tests (informative).**
- The tests dispatch `submit` directly, which bypasses native validation. The browser-blocked repro of §1.2 is covered by rule 1, which T1 and T3 test.
- T2 and T4 check rules 1 and 2 together, because their resubmit follows an edit. Rule 2 is observable on its own only through the clock case in §1.2, and T5 tests that case. T5 fails on `main`, and it also fails with a fix that applies rule 1 only.

## 6. Goals and non-goals

**Goals**
- No stale submit error is ever shown next to a later problem in either payment dialog.
- The reported browser repro (#231 steps 1–4) shows only the browser's own "Please fill out this field." message.

**Non-goals**
- Changing what the error says, how it is computed, or the hook that holds it.
- Changing native or application validation.
- Fixing similar patterns in other dialogs. That would be a separate issue.

**Anti-goals** (a failure even if the alert clears)
- A lock refusal that shows no reason, or shows an earlier server message.
- A changed idempotency key on retry.
- Any change to what is sent to the server.

## 7. Rationale and author calls

1. **Dialog state, not the hook.** The hook's `error` already resets correctly when each write starts. The stale display comes only from the dialog's `failed` flag. Changing the hook would affect the lock-reason path and every hook consumer. Fixing the flag in the dialog is the smallest change. (Owner decision.)
2. **An edit also hides a lock reason.** The lock reason describes a past attempt, just as a server message does. Treating every submit-error alert alike keeps one simple rule, and the next submit re-checks the lock. *Author call:* the reviewer or owner may require edits to hide only server and fallback messages, but that would need the dialog to tell the message kinds apart, which it cannot do today without touching the hook.
3. **Hide on every field, including reference.** Reference cannot cause a validation error. It is still part of what the next attempt sends, so an edit means the user has moved on from the failed attempt. (Owner decision.)
4. **Submit-start hiding.** The owner asked for it. It is also needed in practice: a clock moving backwards can make a resubmit fail application validation without an edit (§1.2, T5). It also keeps the rule correct if a future change adds another such case, for example a cap that updates while the dialog is open.

## 8. Acceptance criteria for this specification

This Draft may move to Accepted when M3 finds that:
- §4 states when the alert shows and hides precisely enough that M4 does not invent behaviour, for both dialogs;
- the lock-reason and retry-key behaviours are explicitly preserved, and the tests that guard them are named;
- §5 names the regression tests and makes failing first a requirement;
- scope excludes the shared hook, `FormDialog`, validation and copy;
- the relationship to #39 §4.10 is stated as an extension that does not change it.
