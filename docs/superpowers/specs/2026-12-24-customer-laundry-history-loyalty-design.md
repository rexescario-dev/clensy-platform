# Customer Laundry History, Balance & Loyalty Figures — Specification

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-24 (M3 round 2, on revision 2). Revision 3 records the acceptance and wording only. |
| **M3 decision** | **Accepted** — 2026-12-24. The owner approved all nine §5.1 calls and reconfirmed D1–D4, with acceptance conditional on an M3 review of revision 2, which round 2 completed. This decision does not authorize implementation or source changes. |
| **M3 record** | **Round 1** (fresh independent reviewer, 2026-12-24, reviewed revision 1, SHA-256 `74df613d8dd05cb3d4e2e74cdcb5f384e50c877c8462ce8261f21536bc57179d`): **Accepted**, no design blockers, eight non-blocking notes. The reviewer checked the §4.1 lifecycle, all nine §4.4 examples and every dependency against the code and the Accepted specifications. It ran no tests. **Round 2** (same reviewer, 2026-12-24, re-read all of revision 2, SHA-256 `9e4b8546b22a3a82a56b3cd58c3aeaccf540c9aa61d35470b5c01c42adc39820`): **Accepted**, no design blockers, four non-blocking wording and record notes. |
| **Revision history** | Revision 1: first draft. Revision 2 applies the M3 notes and changes no owner decision or figure: the drawer's own specification is listed as a dependency, and the #38 relationship is restated (header); the customer existence check and the `modules/customers` boundary are stated (§4.5); invoice cells while loading, and Total as an invoice-derived cell, are defined (§4.7); the wireframe is marked illustrative (§4.7); the example rows are described correctly (§4.4); and calls 6–9 are listed for the owner (§5.1). Revision 3 records the M3 decision and the owner's approvals, and applies the four round 2 notes: call 6 carries the owner's presentation-only wording (§5.1), call 8 is limited to the excess (§5.1), the still-loading case joins the web tests (§7), and a status label is added (header). It changes no behavior. |
| **Kind** | Architecture RFC: product behavior and contracts for this slice. Not a process specification. |
| **Date** | 2026-12-24 |
| **Tracking** | [#41](https://github.com/rexescario-dev/clensy-platform/issues/41) "Customer Laundry History & Loyalty Profile". |
| **Depends on** | [Customers & properties](2026-08-15-customers-properties-design.md) (Accepted). **Extends** it: the customer drawer gains read-only sections; `Customer`, its table and its operations are unchanged. [Laundry orders & lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) (Accepted, #37, with amendments). **Relies upon** it: an order's customer never changes. [Laundry invoices](2026-09-06-laundry-invoices-design.md) (Accepted, #38, with Amendments #39, #222, #42). **Extends** it with an additive read surface (§4.3, §4.5), and **relies upon** its invariants unchanged: `customerId` and `laundryOrderId` on an invoice are immutable, and `amountDueMinorUnits` is billing's formula. [Invoice payments & refunds](2026-11-02-laundry-payments-design.md) (Accepted, #39). **Relies upon** it: `amountPaidMinorUnits` always equals net paid (its §4.4, §4.6). [Invoice voiding](2026-12-09-invoice-voiding-design.md) (Accepted, #222). **Relies upon** it: only an invoice with net paid 0 can be voided, an order has at most one active invoice, and readers exclude `VOID` from receivables (its §4.9). [Multi-tenant architecture](2026-09-23-multi-tenant-architecture-design.md) (Accepted, with the #106 amendment). **Relies upon** its tenant predicate, role identifiers, root-operation authorization and release gate. [Malformed IDs](2026-12-11-error-contracts-dialog-height-design.md) (Accepted, #272). **Relies upon** its §4 for malformed ids. [Dashboard UX foundation](2026-08-17-dashboard-ux-foundation-design.md) (Accepted, with Amendment #180). **Relies upon** its §4.4 and §4.7 for the customer drawer at `/app/customers?detail=[id]`. |
| **Followed by (informative)** | [#40](https://github.com/rexescario-dev/clensy-platform/issues/40) Promotions: MUST NOT read loyalty figures (§4.5). |
| **Source-material note** | #41 cites a "Laundry Module Discovery report, §4, §8, §11". As the #37 and #38 specifications record, that document is not retrievable. This specification is built from the ticket, the Accepted specifications above, the code on `main` at `b282745`, and the owner decisions below. |
| **Governing process** | [Standardized Agent Workflows](../../workflows/specs/agent-workflow-design.md), stage M2. |

**Owner decisions (2026-12-24):**

- **D1 — Loyalty follows the money kept, per order.** Paid transactions count distinct orders with a positive net retained amount. Lifetime spend is the net amount retained after refunds. A partial refund lowers spend and keeps the count while anything remains; a full refund removes both. Void invoices contribute nothing, a replacement invoice never counts an order twice, and no refund is deducted twice.
- **D2 — Loyalty is calculated on read.** No `LoyaltyProfile` table, migration, backfill, synchronization call or stored counter. This **supersedes** the ticket's stored entity, post-payment update port and event-idempotency tests.
- **D3 — Loyalty is informational and one-way.** Payment and refund processing never invokes or depends on it, and its failure never affects them. No points, rewards, redemption or discounts.
- **D4 — Outstanding balance follows billing.** It uses billing's own amount due. `REFUNDED` and `VOID` invoices are excluded. A ₱1,000 paid invoice with a ₱100 refund shows ₱100 outstanding. Refunds are never classified as goodwill or correction.

---

## 1. Primary question and thesis

**Question:** How do staff see, from one customer's own view, what laundry that customer has had, what they owe, and how much business they have given, without storing a second copy of any financial fact?

**Thesis:** All three are read-only views over existing records. History reads existing orders and invoices. The balance is a billing-owned read that sums billing's own amount due. The loyalty figures are calculated on each read, from the net paid amount billing already keeps on each invoice, grouped by order. Nothing is written, so refunds, voids, replacements and past payments are reflected with no synchronization.

## 2. Scope

### In scope (normative)

- A customer balance read (§4.3) and a customer loyalty read (§4.4), exposed over GraphQL (§4.6).
- Three read-only sections in the existing customer drawer: balance, loyalty figures and laundry history (§4.7).
- The import boundary that keeps billing, payments and any later promotion code independent of loyalty (§4.5).
- Classification of every new root operation in the existing authorization and tenant-isolation guards.

### Out of scope (normative)

- Any stored loyalty data (D2), and the ticket's `tier` and `pointsBalance` fields: the ticket defines no rule for either, and D3 excludes points.
- Any change to how orders, invoices, payments, refunds or voids behave, or to their tables.
- Refund classification, credit application, write-offs, statements or reminders.
- Bookings and cleaning jobs. Every figure here covers laundry only.
- Search on the customers list. The ticket makes it conditional on need, and laundry intake already searches customers by name, phone and email (#182).
- Reports across customers, rankings, exports and date ranges (#43).
- Wider access for `FINANCE` to customers (§4.6).

## 3. Terminology

- **Active invoice** — an invoice whose `paymentStatus` is not `VOID` (#222). An order has at most one.
- **Net paid** — an invoice's completed payments minus its completed refunds. Stored by billing as `amountPaidMinorUnits` and re-derived from every payment row on each payment write (#39 §4.3). It already includes refunds.
- **Retained amount (of an order)** — the sum of net paid over that order's active invoices; 0 when it has none. Never negative.
- **Amount due** — billing's `amountDueMinorUnits` for one invoice: total minus net paid. Negative when overpaid.
- **Receivable invoice** — an invoice whose `paymentStatus` is neither `VOID` nor `REFUNDED`.
- **Order status versus payment** — an order's operational `PAID` or `REFUNDED` status records no money (#39 §4.8). "Paid" and "refunded" in this document always mean invoice payments.

## 4. Behavioral contracts

### 4.1 Verified financial lifecycle *(informative)*

Checked in the code at `b282745`:

| Event | Effect on net paid | Consequence here |
| --- | --- | --- |
| Invoice generated | 0 | No loyalty effect; the total becomes due |
| Payment recorded | Re-derived, up | The order counts once net paid is above 0 |
| Refund recorded | Re-derived, down, never below 0 | Spend falls; the order stops counting at 0 |
| Invoice voided | Refused unless net paid is already 0 | Voiding never changes a loyalty figure |
| Replacement generated | New invoice starts at 0 | The order still has one active invoice |

Payments and refunds against a `VOID` invoice are refused. `InvoicePaymentWriter` is the only code that changes net paid after generation.

### 4.2 Shared rules

1. Both reads cover exactly one customer in the caller's tenant.
2. Both reads MUST NOT write anything: no row, no audit event, no lock that blocks a payment, refund or void.
3. Each read's figures come from one consistent snapshot of committed data, so the figures in one response never disagree with each other. Two separate reads may straddle a payment.
4. Money is integer minor units, computed exactly. A customer's sums can exceed one invoice's 32-bit limit, so results MUST be exact up to `Number.MAX_SAFE_INTEGER`; beyond it the read fails rather than return a rounded figure.
5. The order's status is never consulted. An unpaid active invoice on a cancelled order is still due until staff void it, and money kept on such an order still counts, as in billing (#39 §4.8).

### 4.3 Outstanding balance

Billing owns this read. Over the customer's receivable invoices:

- **Outstanding** = the sum of every positive amount due.
- **Credit** = the sum of the absolute value of every negative amount due (overpayments).

The two are reported separately and never netted: #39 §4.4 calls a negative due a credit owed to the customer, and no operation applies one invoice's credit to another.

The amount due MUST come from the same billing-owned rule that produces `Invoice.amountDueMinorUnits`, not a second formula. For any customer, outstanding minus credit equals the sum of `amountDueMinorUnits` over their receivable invoices.

Orders with no active invoice contribute nothing, because nothing has been billed.

### 4.4 Loyalty figures

Over the customer's orders:

- **Paid transactions** = the number of distinct orders whose retained amount is greater than 0.
- **Lifetime spend** = the sum of the retained amounts.

Rules:

1. Aggregation is by order, never by invoice, even though at most one active invoice per order exists today.
2. Net paid is read from billing. Loyalty MUST NOT subtract refund rows again, and MUST NOT re-derive net paid from payment rows.
3. Following D1 literally, a deposit on a part-paid invoice counts, because money has been retained. This replaces the ticket's "after an invoice reaches `PAID`" condition.
4. Following D1 literally, an overpayment counts as spend until it is refunded.
5. An order marked `PAID` whose payment was never recorded against an invoice contributes nothing. If staff record that payment later, it counts from then on.
6. A customer with no payments has 0 and 0. That is a normal result, not an error.

**Worked examples** (one customer; a row starting with "…" continues the row above it):

| Situation | Paid transactions | Lifetime spend | Outstanding | Credit |
| --- | --- | --- | --- | --- |
| ₱1,000 invoice, unpaid | 0 | ₱0 | ₱1,000 | ₱0 |
| ₱1,000 invoice, ₱400 paid | 1 | ₱400 | ₱600 | ₱0 |
| ₱1,000 invoice, fully paid | 1 | ₱1,000 | ₱0 | ₱0 |
| … then ₱100 refunded | 1 | ₱900 | ₱100 | ₱0 |
| … then the remaining ₱900 refunded | 0 | ₱0 | ₱0 | ₱0 |
| … then voided, ₱800 replacement generated | 0 | ₱0 | ₱800 | ₱0 |
| … then the replacement fully paid | 1 | ₱800 | ₱0 | ₱0 |
| ₱1,000 invoice, ₱1,200 paid | 1 | ₱1,200 | ₱0 | ₱200 |
| Order A as the row above; order B ₱500 unpaid | 1 | ₱1,200 | ₱500 | ₱200 |

### 4.5 Ownership and boundaries

- **Billing** owns the balance and exposes, through a narrow read-only application contract, the retained amount per order for a customer.
- **Loyalty** is a separate module. It turns that contract's result into the §4.4 figures. It MUST NOT read another module's tables, entities or repositories.
- Loyalty may also use the customers module's existing application service, only to tell a missing customer from one with no orders.
- Dependencies run one way: loyalty depends on billing and customers. `modules/billing`, `modules/payments`, `modules/customers`, `modules/laundry` and `modules/logistics` MUST NOT import anything from loyalty, and neither may later promotion code. An automated import-boundary test enforces this for existing modules, following the source-scan guards payments and logistics already have.
- The retained-amount contract is described in billing's terms and names no loyalty concept.
- `CustomerEntity` and `Customer` gain no field.

### 4.6 GraphQL surface

Two new root queries, separate so that one can fail without the other:

| Query | Argument | Returns |
| --- | --- | --- |
| Customer balance | customer id | outstanding, credit |
| Customer loyalty | customer id | paid transactions, lifetime spend |

- **Roles:** the roles that can open a customer today: `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT`, `ANALYST`. `FINANCE` cannot open customers (customers specification; multi-tenant RFC §4.9 example) and gains nothing here. It keeps the billing screens.
- **Missing customer:** an unknown id, or one belonging to another tenant, returns `null`, matching `customer(id)`. A malformed id follows #272 §4.
- **No relation field** is added to `Customer`, `LaundryOrder` or `Invoice`, so no existing operation returns more than it does today.
- Money fields MUST NOT use GraphQL's 32-bit `Int` (§4.2 rule 4).
- No mutation is added. History needs no new query: orders and invoices can already be filtered by customer, by order and by payment status.

### 4.7 Web: the customer drawer

Three sections are added to the existing `DetailDrawer`, above "Properties", using `@clensy/ui` primitives. The edit form and properties keep their behavior. The sketch is illustrative; the shared components decide the layout and the pager.

```text
Balance
  Outstanding  ₱600.00      Credit  ₱200.00   (credit shown only when above 0)

Loyalty
  Paid transactions  12     Lifetime spend  ₱14,350.00

Laundry history
  Order      Created       Status      Total      Payment          Due
  3fa85f64   20 Dec 2026   Completed   ₱1,000.00  Partially paid   ₱600.00
  9b2c11d0   02 Dec 2026   Received    —          Not invoiced     —
                                                   ‹ 1 2 3 ›
```

- **History** lists every laundry order of the customer, whatever its status, newest first, with server-side pagination. Selecting a row opens `/app/laundry/[id]`.
- **Payment** is the status of the order's active invoice, using the labels and tones the billing page uses. With no active invoice it reads "Not invoiced".
- **Total** is the active invoice's total. With no active invoice it is the order's own total, or "—" before pricing.
- **Due** is the active invoice's amount due, with an overpaid invoice shown as "Overpaid by ₱x", as on the billing page. It is "—" when there is no active invoice, and for a `REFUNDED` invoice, which the balance excludes (D4).
- **Independent failure:** each section has its own loading, empty and error state. If one fails, the customer's details, properties and the other sections still work.
- Payment, Total and Due are invoice-derived cells. Until the invoices load they show a loading state, and if the invoices fail to load they say they are unavailable, while the rows still show. In neither case may they read "Not invoiced", show a zero, or fall back to the order's own total, which can differ because invoices add logistics fees.
- Figures are fetched each time the drawer opens, so a payment recorded elsewhere appears on the next opening.
- New text goes through the app's message catalogue.

## 5. Rationale

- **Calculate on read (D2).** The owner's rules pull a stored profile two ways: updating it inside the payment transaction lets a loyalty fault block a payment, and updating it afterwards lets a fault leave it stale. Calculating removes the choice. It also covers past payments with no backfill.
- **Read billing's net paid instead of the payment rows.** #39 guarantees that it equals the ledger, under a lock. A second sum over payment rows would duplicate that derivation and is the likeliest way to deduct a refund twice.
- **Group by order although one active invoice exists.** The policy is about orders. If a later slice allows several active invoices, the count stays right.
- **A separate loyalty module.** The boundary D3 requires can then be checked by imports. Placing the figures in billing would make billing own a loyalty concept.
- **Two root queries, not fields on `Customer`.** A field would be reachable from every operation that returns a customer, including bookings, orders and invoices, widening roles and running the calculation per row in lists.
- **Credit shown separately.** Netting would hide an unpaid invoice behind an overpayment on another, although staff must refund one and collect the other.

### 5.1 Author calls, approved by the owner

The owner approved all nine on 2026-12-24.

1. **Outstanding and credit are separate**, never netted (§4.3).
2. **`tier` and `pointsBalance` are dropped** (§2).
3. **Order status is ignored**, so an unpaid invoice on a cancelled order stays outstanding until it is voided (§4.2 rule 5).
4. **`FINANCE` gets no access** to the new customer figures (§4.6).
5. **No customers-list search** in this slice (§2).
6. **A fully refunded invoice shows "—" as due** in the history, to match the balance (§4.7). The billing page shows the full total as due for the same invoice, so the two screens differ there. This is a presentation rule only: billing's invoice calculation and screens do not change, and the outstanding balance continues to exclude fully refunded invoices.
7. **A deposit counts as a paid transaction** (§4.4 rule 3), following D1 literally.
8. **An overpayment counts as lifetime spend** until refunded, so the excess above the invoice total appears as both spend and credit (§4.4 rule 4), following D1 literally.
9. **`SCHEDULER` and `ANALYST` see the figures** (§4.6). Both can already read invoices.

## 6. Ticket items replaced

| #41 text | Replaced by |
| --- | --- |
| `LoyaltyProfile` entity: domain, TypeORM entity, 1:1 with `Customer` | D2: calculated figures (§4.4) |
| `tier`, `pointsBalance` | Not built (§2) |
| Loyalty-update port called after payment; "Billing → Loyalty call" test | D3: no such call; the dependency runs from loyalty to billing (§4.5) |
| Update after an invoice reaches `PAID` | D1: any order with money retained (§4.4 rule 3) |
| "Same paid event twice" idempotency test | §7 lifecycle tests |

Every other acceptance criterion in the ticket stands.

## 7. Required product tests

- **Loyalty figures:** first successful payment; deposit; partial refund; full refund; payment after a full refund; overpayment; voided invoice; replacement invoice, unpaid and then paid; several invoices belonging to one order; several orders; no payments.
- **Aggregation by order:** the calculation counts an order once when given more than one retained amount for it, although the database allows only one active invoice.
- **Historical payments:** payments already in the database before the read exists, including back-dated ones, are counted with no backfill step.
- **Balance:** every row of the §4.4 table; the D4 case (₱1,000 paid, ₱100 refunded → ₱100); exclusion of `REFUNDED` and `VOID`; agreement with the sum of `Invoice.amountDueMinorUnits` (§4.3).
- **Large sums:** a customer whose total exceeds the 32-bit range is reported exactly.
- **Read-only:** running both reads leaves invoice, payment, order and audit records unchanged.
- **Independence:** the import boundary (§4.5), and payment and refund succeeding while the loyalty calculation is made to fail.
- **Access:** each role's result for both queries; another tenant's customer returns `null`; another tenant's records never affect a figure; both queries are classified in the existing guards.
- **End to end:** an order completed and paid through the real operations appears in the customer's history with correct figures.
- **Web:** each section's loading, empty, error and populated states; one section failing alone; orders loaded with invoices still loading, and with invoices failing; "Not invoiced", overpaid, refunded and replaced rows; pagination; opening an order.
- **Regression:** existing customer create, list and update behavior.

## 8. Deferrals

- Points, tiers, rewards, redemption and tier-based benefits: each needs its own product rules.
- Applying credit to another invoice.
- Customer figures on list pages, and reporting across customers (#43).

## 9. Acceptance criteria for this specification

This document may move from Draft to Accepted when M3 confirms that:

1. it applies D1–D4 without adding a financial rule beyond those listed in §5.1;
2. the §4.1 lifecycle matches the Accepted specifications and the code;
3. every §4.4 example follows from the stated rules;
4. every dependency relationship is stated honestly, and no Accepted specification is contradicted;
5. M4 can plan without inventing behavior.

The owner confirms or changes the §5.1 calls before M4 begins. *(Met 2026-12-24.)*
