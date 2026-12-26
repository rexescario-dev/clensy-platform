# Laundry Promotions & Discounts — Specification

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-26 (M3 round 2, on revision 2). Revision 3 records the acceptance and applies wording only. The owner's confirmation of the §5.1 calls is still required before M4 (§9). |
| **M3 decision** | **Accepted** — 2026-12-26, no design blockers. This decision does not authorize implementation or source changes. |
| **M3 record** | **Round 1** (fresh independent reviewer, 2026-12-26, reviewed revision 1, SHA-256 `7d550ffb1fb4c70a5e0c906a936cacf52edcd301d19feaee25f359e69ba43d35`): **Returned for Revision**, two blocking findings: B1, date entry contradicted the Accepted Asia/Manila platform time zone; B2, two refusal precedences were undefined. There were also twelve non-blocking notes. The reviewer verified the code claims, every §4.4 example and the §4.7 lock order. It ran no tests. **Round 2** (same reviewer, 2026-12-26, re-read all of revision 2, SHA-256 `8f13493f08a8c2ab7858088833c629619a4e155ce44238593d7d8c2b1771b9f3`): **Accepted**, no design blockers. B1 and B2 are resolved, the renumbered rules and their cross-references are consistent, and the applied notes add no contradiction. There were five non-blocking notes. |
| **Revision history** | Revision 1: first draft. Revision 2 applies the round 1 findings, adds no owner decision and changes no §4.4 figure. **B1:** dates are entered and shown in Asia/Manila (§4.12), and the i18n spec and #39 are cited. **B2:** the full check order for apply and for remove is stated (§4.6, §4.7). It also applies the non-blocking notes: a zero discount gets its own reason, `PROMOTION_NO_DISCOUNT` (§4.6 rule 13, §5.1 call 3); apply time is read after the locks (§4.5); management writes take the promotion lock and never write the counter, and two more consequences are listed (§4.7); both invoice ceiling checks stay (§4.8); zero-total invoices are described (§4.8); the list filter is defined (§4.9); `serviceId` validation is defined (§4.3); audit payloads are named (§4.11); and the loyalty import-boundary test is extended and the header completed (§7, header). Revision 3 records the M3 decision and applies round 2 notes 1–3, and changes no behavior. Rules 2–3 read the promotion under its lock, so a code edited concurrently is judged against the committed code (§4.7). The remove-versus-apply race is named in §7, and §4.10 names which unknown promotion is not found. |
| **Kind** | Architecture RFC: product behavior and contracts for this slice. Not a process specification. |
| **Date** | 2026-12-26 |
| **Tracking** | [#40](https://github.com/rexescario-dev/clensy-platform/issues/40) "Promotions & Discounts for Laundry Orders". |
| **Depends on** | [Laundry orders & lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) (Accepted, #37, with Amendments #164, #182, #42). **Relies upon** it: an order's customer never changes, `totalMinorUnits` is frozen once `PRICED`, `weightGrams` is locked once `PRICED`, and an order has exactly one base-service line. `LaundryOrder` gains no field. [Laundry invoices](2026-09-06-laundry-invoices-design.md) (Accepted, #38, with Amendments #39, #222, #42). Invoice dates are Asia/Manila-local (its §3). **Extends** it: generation fills `discountMinorUnits`, which #38 reserved for #40 (its §2, §4.5), and the invoice gains two nullable snapshot fields (§4.8). Every other #38 invariant is relied upon unchanged, including `0 <= discount <= subtotal` and the immutability of the commercial snapshot. [Invoice payments & refunds](2026-11-02-laundry-payments-design.md) (Accepted, #39). **Relies upon** it: amount due and payment status are derived from the invoice total and net paid, including a zero total (§4.8), and the web enters instants in Asia/Manila. [Invoice voiding](2026-12-09-invoice-voiding-design.md) (Accepted, #222). **Relies upon** it: an order has at most one active invoice, and a replacement is generated under the ordinary rules. [Laundry logistics](2026-12-11-laundry-logistics-design.md) (Accepted, #42). **Relies upon** it: fee lines are invoice lines, outside the order's own total. [Laundry catalog foundation](2026-09-06-laundry-catalog-foundation-design.md) (Accepted, #36). **Relies upon** it for `Service` and for the snapshot-plus-soft-pointer pattern (`pricingRuleId`). [Customer history & loyalty](2026-12-24-customer-laundry-history-loyalty-design.md) (Accepted, #41). **Constrained by** its §4.5: promotion code MUST NOT import `modules/loyalty`. Its figures read billing's net paid and amount due, so they reflect discounts with no change. [Multi-tenant architecture](2026-09-23-multi-tenant-architecture-design.md) (Accepted, with the #106 amendment). **Relies upon** its tenant predicate, roles, root-operation authorization and release gate. [Malformed IDs and error reasons](2026-12-11-error-contracts-dialog-height-design.md) (Accepted, #272). **Relies upon** its §4 for malformed ids and its §5.2 reason contract, adding new reasons as §5.2 allows (§4.10). [Dashboard UX foundation](2026-08-17-dashboard-ux-foundation-design.md), [Reusable `DataTable`](2026-09-19-reusable-data-table-design.md), [`@clensy/ui` as the shared UI system](2026-09-16-shadcn-ui-boundary-design.md) and [Role-aware typed URLs](2026-10-04-role-aware-typed-urls-design.md) (Accepted, with amendments). **Relies upon** them for the new page and its navigation entry (§4.12). [Web i18n architecture](2026-09-13-web-i18n-architecture-design.md) (Accepted). **Relies upon** it: the platform time zone is Asia/Manila, and new text goes through the message catalogue (§4.12). |
| **Followed by (informative)** | Stacking and exclusion rules; customer-segment, first-transaction and loyalty-tier eligibility (§8). |
| **Source-material note** | #40 cites a "Laundry Module Discovery report, §8, §10". As the #37, #38 and #41 specifications record, that document is not retrievable. This specification is built from the ticket, the Accepted specifications above, the code on `main` at `d808d95`, and the owner decisions below. |
| **Governing process** | [Standardized Agent Workflows](../../workflows/specs/agent-workflow-design.md), stage M2. |

**Owner decisions (2026-12-26):**

- **D1 — The discount applies to the order's own priced total.** The discount base, and the minimum-order-amount check, is `LaundryOrder.totalMinorUnits`: the base service and its add-ons. Collection and return-delivery fees are never discounted and never count towards the minimum.
- **D2 — A promotion changes only while the order is billable and not yet invoiced.** Staff may apply or remove a promotion while the order's status is in the range invoice generation accepts (`PRICED` to `COMPLETED`, without the exceptional exits) and the order has no active (non-`VOID`) invoice. Voiding the invoice reopens the order to change, and a replacement invoice copies the discount again.
- **D3 — A use is released only when staff remove the promotion.** Removal before invoicing lowers the promotion's redemption count and the customer's use count. Cancelling or rejecting an order, or voiding an invoice, releases nothing by itself.
- **D4 — Percentage discounts round half up** to a whole minor unit (15% of ₱333.33 = ₱50.00).

---

## 1. Primary question and thesis

**Question:** How do staff take money off a laundry order through a promotion they can edit, schedule and switch off, while the discount the customer actually received stays fixed forever?

**Thesis:** Split the two concerns, as pricing already does. A `Promotion` is mutable tenant master data. Applying one to an order writes an `AppliedPromotion`: an immutable snapshot of the promotion's terms and of the computed discount, with a soft pointer back for traceability. Eligibility is checked once, at apply time, by a fixed list of independent rules; no background job is needed. Usage limits are enforced under a lock in the same transaction that writes the snapshot and moves a stored counter. Invoice generation copies the snapshot's discount into the `discountMinorUnits` field #38 reserved, so the invoice is self-contained and nothing about the promotion can change it later.

## 2. Scope

### In scope (normative)

- A new `modules/promotions` owning `Promotion` and `AppliedPromotion` (§4.1, §4.2).
- Creating, editing, deactivating and reactivating promotions (§4.3).
- Applying a promotion to a laundry order by code or by selection, and removing it (§4.5–§4.7).
- Concurrency-safe total and per-customer usage limits (§4.7).
- Invoice generation copying the applied discount (§4.8).
- GraphQL operations, machine-readable refusal reasons, audit events, and their classification in the existing authorization and tenant-isolation guards (§4.9–§4.11).
- Web: a promotions management page, and a Promotion section on the laundry order page (§4.12).

### Out of scope (normative)

- More than one active promotion per order (stacking), and exclusion rules. The schema MUST NOT prevent stacking later (§4.2).
- Eligibility by customer segment, first transaction or loyalty tier (§8).
- Discounts on logistics fees (D1), on individual lines, or on anything but laundry orders (bookings, cleaning jobs).
- Automatic promotions: nothing is applied without a staff action.
- Free-form staff discounts not backed by a `Promotion`.
- Maximum-discount caps on a percentage ("20% up to ₱200"), buy-X-get-Y, free add-ons.
- Deleting a promotion. A promotion is deactivated instead.
- Customer-facing promo-code entry. Staff enter codes on the customer's behalf.
- Any change to the laundry order's status lifecycle, its lines or `totalMinorUnits`, to payments, refunds or voiding, or to the #41 figures' rules.
- Reporting on promotion use (#43).

## 3. Terminology

- **Promotion** — a tenant's mutable definition of a discount and its conditions (§4.1).
- **Applied promotion** — one application of a promotion to one order: an immutable snapshot (§4.2). It is **in effect** until it is removed, and **removed** afterwards.
- **Discount base** — the order's `totalMinorUnits` at apply time (D1). Frozen, because pricing is.
- **Applied discount** — the `discountMinorUnits` of the order's in-effect applied promotion, or 0 when it has none.
- **Redemption** — an in-effect applied promotion. A promotion's **redemption count** is the number of its in-effect applied promotions; a customer's **use count** of a promotion is the number of those belonging to the customer's orders.
- **Billable order** — an order whose `totalMinorUnits` is not null and whose status is not `AWAITING_COLLECTION`, `CANCELLED`, `REJECTED`, `LOST`, `DAMAGED` or `REFUNDED`: the set #38 generation accepts (invoices spec §4.3).
- **Active invoice** — an invoice whose `paymentStatus` is not `VOID` (#222).
- **Changeable order** — a billable order with no active invoice (D2).
- **Basis points** — hundredths of a percent: 1,250 = 12.5%.
- **Apply time** — the single server clock reading taken by one apply call (§4.5).

## 4. Behavioral contracts

### 4.1 `Promotion`

Tenant-owned master data. Every field except the counter is editable (§4.3).

| Field | Rule |
| --- | --- |
| `name` | Trimmed, 1–100 characters. Not unique. |
| `code` | Optional. Trimmed and stored upper-case; 3–32 characters from `A–Z`, `0–9`, `-`, `_`. Unique within the tenant, ignoring case; a duplicate is a conflict. Two tenants may use the same code. |
| `discountType` | `PERCENTAGE` or `FIXED_AMOUNT`. |
| `discountValue` | Integer. For `PERCENTAGE`, basis points 1–10,000. For `FIXED_AMOUNT`, minor units 1–2,147,483,647. |
| `startsAt` | Required instant. |
| `endsAt` | Optional instant, later than `startsAt`. Null means open-ended. |
| `status` | `ACTIVE` or `INACTIVE`. Set by staff, never by time. |
| `minOrderAmountMinorUnits` | Optional integer 1–2,147,483,647. |
| `minWeightGrams` | Optional integer ≥ 1. |
| `serviceId` | Optional. A service of the same tenant. |
| `usageLimit` | Optional integer ≥ 1. Null means unlimited. |
| `perCustomerLimit` | Optional integer ≥ 1. Null means unlimited. |
| `redemptionCount` | Integer ≥ 0, maintained only by apply and remove (§4.7). Never a client input. |

**Invariant P1.** At every commit, `redemptionCount` equals the number of the promotion's in-effect applied promotions.

**Derived state** (for display and for the selection list; never stored), evaluated at a given instant, first match wins:

1. `INACTIVE` status → **Inactive**.
2. Before `startsAt` → **Scheduled**.
3. At or after `endsAt` → **Ended**.
4. `usageLimit` set and `redemptionCount >= usageLimit` → **Used up**.
5. Otherwise → **Running**.

### 4.2 `AppliedPromotion`

Written by apply. After insertion its snapshot fields never change; removal only fills the removal fields.

| Field | Rule |
| --- | --- |
| `tenantId`, `laundryOrderId` | The order's. The order belongs to the tenant (tenant-aware FK). |
| `customerId` | Copied from the order at apply time. Immutable, as the order's is. |
| `promotionId` | Soft pointer to the originating promotion, for traceability, with no foreign key: the same pattern as `pricingRuleId` on a line's pricing snapshot. The column is nullable, so that a later slice may delete promotions, but every row this slice writes sets it, and removal uses it to find the promotion whose count it lowers. |
| Snapshot | The promotion's `name`, `code`, `discountType` and `discountValue` at apply time; the `discountBaseMinorUnits`; and the computed `discountMinorUnits`. |
| `appliedAt`, `appliedBy` | When and by whom. |
| `removedAt`, `removedBy` | Null while in effect. Set once, by removal. |

- **Invariant A1.** No operation changes a snapshot field. Editing, deactivating or reactivating the promotion, a catalog change, re-reading the order, or generating or voiding an invoice leaves every snapshot field as it was.
- **Invariant A2.** At most one in-effect applied promotion per order, in this slice. This is an application rule enforced under the order lock (§4.7). The database MUST NOT enforce it with a unique constraint or index, so that stacking can later be allowed by changing the rule alone.
- **Invariant A3.** `0 <= discountMinorUnits <= discountBaseMinorUnits`.
- Removed rows are kept. They are the record of what was applied and taken off.

### 4.3 Managing promotions

- **Create.** Every field of §4.1 except `redemptionCount` (0) and `status` (`ACTIVE`). A start in the future schedules the promotion; there is no separate scheduling operation.
- **Update.** Any subset of the editable fields, validated together as on create. Allowed in any state and after redemptions. Setting `usageLimit` or `perCustomerLimit` below the current counts is allowed: no further use is then possible, and existing redemptions stay. Clearing an optional field removes that condition.
- **`serviceId`.** On create or update, a `serviceId` that is missing or belongs to another tenant is refused with 400 and reason `PROMOTION_SERVICE_UNKNOWN`. An inactive service is accepted: being inactive does not stop existing orders from carrying that service.
- **Concurrency.** Update, deactivate and reactivate take the promotion's row lock, validate the combined result after taking it (so `endsAt > startsAt` holds after concurrent partial updates), and never write `redemptionCount`.
- **Deactivate / reactivate.** Sets `status`. Idempotent: deactivating an inactive promotion succeeds and changes nothing.
- None of these touches an applied promotion (A1) or an invoice.

### 4.4 Discount calculation

Pure integer arithmetic over the discount base `B` (an integer ≥ 0):

- `FIXED_AMOUNT` value `V`: `min(V, B)`.
- `PERCENTAGE` value `P` basis points: `B × P / 10,000`, rounded half up (D4), as the integer `floor((B × P + 5,000) / 10,000)`. Since `B ≤ 2,147,483,647` and `P ≤ 10,000`, the product stays below `Number.MAX_SAFE_INTEGER`. The result never exceeds `B`.

**Worked examples:**

| Base | Promotion | Exact | Discount |
| --- | --- | --- | --- |
| ₱333.33 | 10% (1,000 bp) | ₱33.333 | ₱33.33 |
| ₱333.33 | 15% (1,500 bp) | ₱49.9995 | ₱50.00 |
| ₱100.04 | 12.5% (1,250 bp) | ₱12.505 | ₱12.51 |
| ₱100.03 | 12.5% (1,250 bp) | ₱12.50375 | ₱12.50 |
| ₱0.01 | 40% (4,000 bp) | ₱0.004 | ₱0.00 → refused (§4.6 rule 13) |
| ₱500.00 | 100% (10,000 bp) | ₱500.00 | ₱500.00 |
| ₱80.00 | ₱100.00 fixed | — | ₱80.00 |
| ₱1,200.00 | ₱100.00 fixed | — | ₱100.00 |

### 4.5 Applying a promotion

Staff apply to one order either:

- **by code** — the code is trimmed and matched ignoring case, within the caller's tenant; or
- **by selection** — by promotion id. Only a promotion **without** a code may be applied by selection. A promotion with a code is applied only by entering the code, so a code keeps its meaning as something the customer presents.

One apply call takes one clock reading, **apply time**, after it holds both locks (§4.7), and uses it for every date check. A wait for a lock therefore cannot carry an apply past `endsAt` with an earlier reading. It writes, in one transaction: the applied promotion, the counter increment and one audit event. A refusal writes nothing.

### 4.6 Eligibility

Eligibility is a fixed, ordered list of independent rules. Each rule sees a read-only context (the order's id, customer, status, discount base, weight, base service and active-invoice flag; the promotion; the counts; the apply time) and either passes or names one refusal reason. The first failing rule decides the refusal. New rules can be added to the list without changing existing ones. No rule may read loyalty data (#41 §4.5).

| # | Rule | Refused when | Outcome |
| --- | --- | --- | --- |
| 1 | Order found | The order is missing or another tenant's | Not found |
| 2 | Promotion found | By code: no promotion in the caller's tenant has that code. By selection: the promotion id is missing or another tenant's | By code: `PROMOTION_CODE_UNKNOWN`. By selection: not found |
| 3 | Selectable | By selection: the promotion has a code | `PROMOTION_CODE_REQUIRED` |
| 4 | Order changeable: status | The order is not billable | `ORDER_NOT_BILLABLE` |
| 5 | Order changeable: invoice | The order has an active invoice | `ORDER_HAS_ACTIVE_INVOICE` |
| 6 | One per order | The order already has an in-effect applied promotion (A2) | `ORDER_HAS_PROMOTION` |
| 7 | Active | `status` is `INACTIVE` | `PROMOTION_INACTIVE` |
| 8 | Started | Apply time is before `startsAt` | `PROMOTION_NOT_STARTED` |
| 9 | Not ended | `endsAt` is set and apply time is at or after it | `PROMOTION_ENDED` |
| 10 | Minimum amount | `minOrderAmountMinorUnits` is set and the base is below it | `PROMOTION_MINIMUM_NOT_MET` |
| 11 | Minimum weight | `minWeightGrams` is set and the order's weight is below it | `PROMOTION_MINIMUM_WEIGHT_NOT_MET` |
| 12 | Service | `serviceId` is set and differs from the order's base-service line | `PROMOTION_SERVICE_MISMATCH` |
| 13 | Non-zero discount | The computed discount (§4.4) is 0 | `PROMOTION_NO_DISCOUNT` |
| 14 | Total limit | `usageLimit` is set and `redemptionCount >= usageLimit` | `PROMOTION_USAGE_LIMIT_REACHED` |
| 15 | Customer limit | `perCustomerLimit` is set and the customer's use count `>= perCustomerLimit` | `PROMOTION_CUSTOMER_LIMIT_REACHED` |

The rules run in this order, and every apply call runs them all until one fails, so a refusal always names exactly one outcome. For example, an unknown promotion id on a cancelled order is not found (rule 2), not `ORDER_NOT_BILLABLE`.

Notes:

- The window is half-open: a promotion can be applied **exactly at** `startsAt`, and cannot **exactly at** `endsAt`.
- A missing order and another tenant's order are not distinguished (rule 1), as for every laundry operation; the same holds for a selected promotion (rule 2).
- Minimum amount and weight are inclusive: an order exactly at the minimum qualifies.
- The service rule compares the order's single base-service line. Add-ons are never compared.
- Eligibility is checked only at apply time. Later edits, deactivation, the end date passing or the limit being lowered never remove or change an in-effect applied promotion, and invoice generation does not re-check eligibility.

### 4.7 Removal, locking and limits

**Remove.** Staff remove the in-effect applied promotion of a changeable order. In one transaction: the removal fields are set, the promotion's `redemptionCount` falls by one (D3), and one audit event is written. Checks, in order, first failure decides:

1. The order is missing or another tenant's → not found.
2. The order is not billable → `ORDER_NOT_BILLABLE`.
3. The order has an active invoice → `ORDER_HAS_ACTIVE_INVOICE`.
4. The order has no in-effect applied promotion → `ORDER_HAS_NO_PROMOTION`.

Removal does not depend on the promotion's current state: an inactive, ended or edited promotion's use is released the same way.

**Locks.** Apply, remove and invoice generation each take the order's row lock first, the same lock generation and logistics fee changes already take. Apply and remove then lock the promotion row. Every code path takes the two locks in that order. Rules 4–6 and the snapshot read the order under its lock; rules 2–3 and 7–15 and the counter read the promotion under its lock. By code, the promotion is found and locked together, so a code edited concurrently is judged against the code as committed: an apply under a code that no longer matches is `PROMOTION_CODE_UNKNOWN`. Promotion management writes take only the promotion lock (§4.3); generation and logistics writes take only the order lock.

Consequences, each of which MUST hold:

1. **Total limit.** Two applications of one promotion with one use left, on different orders, at the same time: exactly one succeeds; the other is refused with `PROMOTION_USAGE_LIMIT_REACHED`. The count never exceeds the limit.
2. **Customer limit.** The same for two orders of one customer with one customer use left: `PROMOTION_CUSTOMER_LIMIT_REACHED`.
3. **One per order.** Two applications to one order at the same time: one succeeds; the other is refused with `ORDER_HAS_PROMOTION`.
4. **Apply versus generation.** If generation commits first, apply is refused with `ORDER_HAS_ACTIVE_INVOICE`. If apply commits first, the invoice carries its discount. An invoice never misses a discount applied before it, and no discount appears after an invoice without a void.
5. **Remove versus apply** of the same promotion elsewhere at its limit: the count is always P1-correct.
6. The counter changes only together with an applied promotion row, in the same transaction (P1). A read never computes it from rows, and no management write saves it.
7. **Remove versus generation.** If generation commits first, removal is refused with `ORDER_HAS_ACTIVE_INVOICE` and the invoice carries the discount. If removal commits first, the invoice has no discount.
8. **Management versus apply.** An update, deactivation or reactivation and an apply of the same promotion are serialized: the apply is judged entirely against the terms before or entirely against the terms after, never a mixture, and P1 holds.

**After the order closes.** A cancelled, rejected, lost, damaged or refunded order is not changeable, so its in-effect applied promotion stays, and so does its redemption (D3). A completed order with an active invoice is not changeable either.

### 4.8 Invoice generation

Generation reads the order's applied discount under the order lock and writes, on the new invoice:

- `discountMinorUnits` = the applied discount (0 when none). Because the base is the order's total and every invoice subtotal is that total plus fees ≥ 0, `0 <= discount <= subtotal` holds.
- `totalMinorUnits` = `subtotalMinorUnits - discountMinorUnits` (#38 §4.5, unchanged).
- **New, nullable:** `discountDescription`, the snapshot's name and, when present, its code, for example "Welcome 10% (WELCOME10)". Null when there is no discount.
- **New, nullable:** `appliedPromotionId`, a soft pointer to the applied promotion, with no foreign key. Null when there is no discount.

These are part of the invoice's immutable commercial snapshot. Invoices generated before this slice have discount 0 and both new fields null; no backfill.

A **replacement** invoice (#222) reads the applied discount at its own generation. While the order has no active invoice, it is changeable, so staff may first remove or change the promotion. The invoice ceiling checks (#38, `INVOICE_TOTAL_TOO_LARGE`), on the subtotal and on the total, are unchanged. Because the total never exceeds the subtotal, the subtotal check is the binding one, and a discount never makes generation succeed where it failed before.

Lines are unchanged: there is no discount line. The order's `totalMinorUnits` and lines are unchanged.

**Consequences for existing figures (informative).** Amount due, payment status, the customer balance and the loyalty figures already read the invoice's total and net paid, so they reflect the discount with no change to their rules. A promotion that takes the whole order total, on an order with no fees, produces an invoice whose total is 0. Under #39 it stays `UNPAID` with an amount due of 0, and any payment against it makes it `OVERPAID`. Nothing in this slice changes that.

### 4.9 GraphQL surface

| Operation | Kind | Roles |
| --- | --- | --- |
| `promotions` (paged list; filter by name, code and the stored `status`, not by derived state; sort by name, `startsAt`, created) and `promotion(id)` | Query | All six tenant roles |
| `createPromotion`, `updatePromotion`, `deactivatePromotion`, `reactivatePromotion` | Mutation | `TENANT_OWNER`, `OPS_MANAGER` |
| `selectablePromotionsForLaundryOrder(laundryOrderId)`: the code-less promotions that would pass §4.6 for this order now, sorted by name; an empty list when the order is not changeable or already has a promotion; `null` when the order is missing or another tenant's | Query | The apply roles |
| `laundryOrderAppliedPromotion(laundryOrderId)`: the in-effect applied promotion, or null | Query | All six tenant roles |
| `applyPromotionToLaundryOrder` (order id, and exactly one of code or promotion id), `removePromotionFromLaundryOrder` (order id) | Mutation | **Apply roles:** `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `FINANCE` |

- `Invoice` gains `discountDescription` and `appliedPromotionId` (§4.8); `discountMinorUnits` already exists.
- `Promotion.derivedState` (§4.1) is computed at read time with the server clock.
- No relation field is added to `LaundryOrder`, `Customer` or `Invoice` beyond the two scalar fields above, so no existing operation returns more than it does today.
- Money and counts fit GraphQL `Int`.
- A missing promotion or order, or another tenant's, is `null` for the single reads and "not found" for mutations. A malformed id follows #272 §4.

### 4.10 Refusals

Every refusal in §4.6 and §4.7, and `PROMOTION_SERVICE_UNKNOWN` (§4.3), is a 400 `BAD_REQUEST` carrying its reason at `extensions.originalError.reason` (#272 §5), except: an unknown order, or an unknown selected promotion id, is not found (an unknown code is `PROMOTION_CODE_UNKNOWN`, rule 2), and a duplicate code is a conflict (409) with reason `PROMOTION_CODE_TAKEN`. Field validation (§4.1) is 400 with the existing validation shape. The web console recognises refusals by reason, never by message.

### 4.11 Audit

One audit event per successful write, inside its transaction, in the caller's tenant:

| Event | Entity | Metadata |
| --- | --- | --- |
| `promotion.created` | the promotion | its fields after creation |
| `promotion.updated` | the promotion | each changed field, with its value before and after |
| `promotion.deactivated`, `promotion.reactivated` | the promotion | none |
| `promotion.applied`, `promotion.removed` | the applied promotion | the laundry order id, the promotion id, `discountMinorUnits` |

An idempotent no-op deactivate, reactivate, or an update that changes nothing writes no event.

### 4.12 Web

**Promotions page, `/app/promotions`.** A sidebar entry for the six tenant roles. A `DataTable` with server-side pagination: name, code, discount ("10%", "₱100.00 off"), window, derived state, and uses ("3 / 50", or "3" when unlimited). `TENANT_OWNER` and `OPS_MANAGER` get Create and Edit (a `FormDialog`) and Deactivate / Reactivate (a `ConfirmDialog`). Percentages are entered as a percent with up to two decimals and sent as basis points. `startsAt` and `endsAt` are entered and shown in Asia/Manila, the platform time zone, as payment and logistics times are, whatever the browser's own time zone, and sent as instants.

**Order page, `/app/laundry/[id]`.** A Promotion section, shown once the order is priced:

- **In effect:** name, code, discount, and the order total after discount (before fees). The apply roles get Remove (confirmed) while the order is changeable.
- **None, order changeable, apply role:** a code field and a list of selectable promotions. A refusal shows a message specific to its reason next to the field; an outcome the page does not recognise shows a generic failure message.
- **Not changeable:** read-only, with a hint when the reason is an active invoice: void the invoice to change the promotion.

The invoice views (order page and `/app/billing` drawer) show the discount line with `discountDescription` when the discount is above 0. All new text goes through the app's message catalogue, using `@clensy/ui` components only.

## 5. Rationale

- **Snapshot plus soft pointer.** The pricing slices already solved "mutable master data, frozen history" this way. The snapshot holds everything needed to explain the discount, so nothing about the promotion, including its deletion in some later slice, can change history.
- **Discount on the order, copied onto the invoice.** The ticket places the discount before invoicing, and #38 reserved `discountMinorUnits` for it. Copying keeps the invoice a self-contained financial document. The two description fields let an invoice say what the discount was without reaching into promotions.
- **Order total as the base (D1).** It is frozen at `PRICED`, so the discount computed at apply time is final. A base that includes fees would change with a fee edit.
- **Changeable only before invoicing (D2).** An invoice's figures are immutable. Allowing a change after generation would need a credit note, which nothing provides. Voiding already exists for correcting an invoice.
- **Stored counter under a promotion lock.** The ticket asks for an atomic counter in the application transaction, matching `PricingRule`'s concurrency discipline. Locking the promotion row also serialises the per-customer count, which has no stored counter. Taking the order lock first, as generation does, keeps the lock order fixed and lets rule 5 see a generation that has committed.
- **No unique index for one-per-order (A2).** The ticket asks that stacking need no schema removal. The order lock already serialises applications to one order.
- **Eligibility as ordered rules.** The ticket asks for a pluggable rule set. A fixed order gives one deterministic reason per refusal, which tests and the web can rely on.
- **Codes only by code.** If code-gated promotions could be picked from a list, a code would gate nothing.
- **Removal releases a use; closing an order does not (D3).** Removal is a deliberate staff correction. Releasing on cancellation would make the laundry lifecycle write to promotions.
- **No cron.** Every time condition is evaluated against apply time, and derived state is computed on read.

### 5.1 Author calls for the owner

These follow from the ticket and D1–D4 but are not dictated by them. The owner confirms or changes each before M4.

1. **`discountType` replaces the ticket's `type` and `isPercentage`.** The ticket lists both. One enum avoids two fields that could disagree. Percentages are stored as basis points (§4.1).
2. **A promotion with a code can only be applied by entering its code** (§4.5).
3. **A computed discount of 0 is refused** with its own reason, `PROMOTION_NO_DISCOUNT` (§4.6 rule 13), so a use is never spent on nothing.
4. **The window is half-open**: applicable exactly at `startsAt`, not exactly at `endsAt` (§4.6).
5. **Lowering a limit below current use is allowed** and blocks further use (§4.3).
6. **No deletion**; deactivate instead (§2).
7. **Apply roles are `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER` and `FINANCE`**: the pricing roles plus the invoice-generating role. Management is `TENANT_OWNER` and `OPS_MANAGER`, matching the catalog. Reads are all six tenant roles.
8. **The invoice gains `discountDescription` and `appliedPromotionId`** (§4.8).
9. **Invoice generation does not re-check eligibility** (§4.6): an expired or deactivated promotion already applied still discounts the invoice.
10. **Removed applied promotions are kept**, not deleted (§4.2).

## 6. Ticket items replaced or narrowed

| #40 text | Replaced by |
| --- | --- |
| `type` and `isPercentage` fields | `discountType` (§5.1 call 1) |
| "Promotion application UI (order detail, apply-by-code or by selection)" | Selection limited to code-less promotions (§5.1 call 2) |
| "order's/invoice's `AppliedPromotion` snapshot" | The order's `AppliedPromotion` is the snapshot; the invoice copies its discount and description (§4.8) |
| "a promotion can be edited, scheduled, or expired" | Scheduling and expiry are `startsAt`/`endsAt` and derived state, with no job (§4.1) |

Every other acceptance criterion in the ticket stands.

## 7. Required product tests

- **Unit, eligibility:** each rule's pass and refusal, including a zero computed discount; apply time exactly at `startsAt` (passes), one millisecond before (refused), exactly at `endsAt` (refused), one millisecond before (passes); minimum amount and weight exactly at, and one below; service match and mismatch, with add-ons ignored; limits at one below and at the limit; the rule order (an order failing several rules gets the first reason), including an unknown order, and an unknown selected promotion on a non-billable order; a code-gated promotion by selection; the remove check order, including a cancelled order with no promotion (`ORDER_NOT_BILLABLE`) and an invoiced order with no promotion (`ORDER_HAS_ACTIVE_INVOICE`).
- **Unit, calculation:** every §4.4 row; fixed above and below the base; 100%; a base of 0; the half-up boundary in both directions; the largest base with 10,000 bp.
- **Unit, derived state:** each state and the precedence between them.
- **e2e, concurrency:** two applications near the total limit (§4.7 consequence 1); the same for the customer limit (2); two applications to one order (3); apply racing invoice generation, in both orders (4); remove racing an apply of the same promotion at its limit (5); remove racing generation (7); an update lowering the limit racing an apply (8). Races are synchronized, not timed, following the #138 barrier precedent. P1 holds after every race.
- **e2e, immutability:** apply, then edit every promotion field, deactivate it, and let its end date pass; the applied promotion's snapshot and the invoice generated from the order are unchanged. Also: generate, then edit and deactivate; the invoice's discount, total and description are unchanged.
- **e2e, lifecycle:** apply → generate → the invoice carries the discount; void → remove → replacement has no discount; void → apply another → replacement carries the new one; removal releases the use (count and customer count fall); cancelling an order keeps its use.
- **e2e, codes:** unknown code; another tenant's code (unknown); case-insensitive match; duplicate code within a tenant (conflict) and across tenants (allowed).
- **Access:** each role for each operation; another tenant's promotion and order; all new operations classified in the root-operation inventory, release-gate role matrix and probes, tenant-read sweep and schema guard.
- **Boundaries:** `modules/promotions` is added to the #41 loyalty import-boundary test, so it may not import `modules/loyalty`.
- **Management:** `serviceId` unknown or another tenant's (`PROMOTION_SERVICE_UNKNOWN`); validation limits of §4.1; concurrent partial updates keep `endsAt > startsAt`; audit events and their metadata (§4.11).
- **Zero total:** a 100% promotion on an order with no fees produces an invoice with total 0 that is `UNPAID` with amount due 0.
- **Figures:** after a discounted invoice is paid in full, amount due is 0 and the #41 balance and loyalty figures use the discounted total.
- **Web:** the promotions page's list, create, edit (including percentage entry, and dates entered and shown in Asia/Manila from a browser in another time zone), deactivate and reactivate, and role-based controls; the order page's three Promotion states, a refusal message per reason, removal, and the invoice discount line.
- **Regression:** invoice generation for an order with no promotion is unchanged (discount 0, both new fields null).

## 8. Deferrals

- Stacking more than one promotion per order, and exclusion rules: A2 is an application rule so that this needs no schema removal.
- Customer-segment, first-transaction and loyalty-tier eligibility: new rules in the §4.6 list. A loyalty rule would need #41 §4.5 amended, since promotion code may not import loyalty today.
- Percentage caps, line-level or fee discounts, automatic promotions, customer-facing codes, deletion, reporting (#43).

## 9. Acceptance criteria for this specification

This document may move from Draft to Accepted when M3 confirms that:

1. it applies D1–D4 without adding a financial rule beyond those listed in §5.1;
2. the order statuses, invoice rules and locks it relies on match the Accepted specifications and the code;
3. every §4.4 example follows from the stated arithmetic;
4. the §4.7 consequences follow from the lock order and the rules;
5. every dependency relationship is stated honestly, and no Accepted specification is contradicted;
6. M4 can plan without inventing behavior.

The owner confirms or changes the §5.1 calls before M4 begins. *(Pending.)*
