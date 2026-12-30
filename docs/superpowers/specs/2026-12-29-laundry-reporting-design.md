# Laundry Reporting & Operational Insights — Specification

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-29 (M3 round 3, on revision 3). Revision 4 records the acceptance only. The owner's confirmation of the §5.1 calls is still required before M4 (§9). |
| **M3 decision** | **Accepted** — 2026-12-29, no design blockers. This decision does not authorize implementation or source changes. |
| **M3 record** | **Round 1** (fresh independent reviewer, 2026-12-29, reviewed revision 1, SHA-256 `f5a3dc02c9241383444762bdd463b41ad8084c7032f83ddf9011ecb199011d26`): **Returned for Revision**, two blocking findings: B1, the list of later facts that move a past period was stated as complete but was not; B2, the paged lists departed from a MUST of the paginated-collections RFC without saying so. There were also five non-blocking notes. The reviewer verified the source facts against the code, every §4.12 figure and every reconciliation. It ran no tests. **Round 2** (same reviewer, 2026-12-29, re-read all of revision 2, SHA-256 `344c1326593a1da03a96658da145063e3d9fd56e6ca88e5e9ee40d79516f6364`): **Returned for Revision**, two blocking findings, each the remainder of a round 1 finding: the back-dated payment row of §4.2 rule 8 left out two figures of §4.8, and the plain-list breakdowns are collections under the RFC's own definition, so they need a declared exception too. There were three non-blocking notes. **Round 3** (same reviewer, 2026-12-29, re-read revision 3, SHA-256 `71c14b3f1f6b54c16b2b9f0d3744f971f4613396f9bf37df44ff9de81840c612`): **Accepted**, no design blockers and no notes. No tests, queries or query plans were run, so the §4.10 conditions are untested. |
| **Revision history** | Revision 1: first draft. Revision 2 applies round 1 and changes no owner decision, definition or §4.12 figure. **B1:** §4.2 rule 8 is restated per report, and §4.11 and §7 follow it. **B2:** the exception to the paginated-collections RFC is stated in full (§4.9), the header relationship is corrected, and it is listed for the owner (§5.1 call 11). Notes: calls 3 and 4 are extended and calls 12–15 added (§5.1); §6 lists every extra field and the §4.5 narrowing; the index and timing evidence is made checkable (§4.10); a missing promotion id fails the report (§4.7). Revision 3 applies round 2 and changes no owner decision, definition or §4.12 figure: rule 8 names every §4.8 figure each fact moves; the breakdowns are declared as a second exception (header, §4.9, §5.1 call 11, §7); the two narrowed ticket criteria are listed for the owner (§5.1 calls 16–17); §4.10 says which missed evidence comes back; and the page text mentions rejections (§4.11). Revision 4 records the M3 decision and changes no behavior. |
| **Kind** | Architecture RFC: product behavior and contracts for this slice. Not a process specification. |
| **Date** | 2026-12-29 |
| **Tracking** | [#43](https://github.com/rexescario-dev/clensy-platform/issues/43) "Laundry Reporting & Operational Insights". |
| **Depends on** | [Phase 1 design](2026-08-14-clensy-platform-phase1-design.md). **Constrained by** its §2.4 and §2.6: a cross-module read layer owns no domain objects or tables and reads other modules only through their application read contracts. [Laundry orders & lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) (Accepted, #37, with amendments). **Relies upon** it: an order's lines are written once, together, when it is priced, never change, and carry a frozen description; `weightGrams` is locked once `PRICED`; an order's customer never changes. [Laundry invoices](2026-09-06-laundry-invoices-design.md) (Accepted, #38, with Amendments #39, #222, #42). **Relies upon** it: `issueDate`, the amounts and the lines never change, and fee lines are told apart by `kind`. [Invoice payments & refunds](2026-11-02-laundry-payments-design.md) (Accepted, #39). **Relies upon** it: payment rows are append-only, `paidAt` is when the money moved, and a negative amount due is a credit. [Invoice voiding](2026-12-09-invoice-voiding-design.md) (Accepted, #222). **Relies upon** its §4.9: `VOID` invoices are not receivables. Only an invoice with net paid 0 can be voided. [Laundry logistics](2026-12-11-laundry-logistics-design.md) (Accepted, #42). **Relies upon** its append-only event history (§4.6). [Customer history & loyalty](2026-12-24-customer-laundry-history-loyalty-design.md) (Accepted, #41). **Relies upon** billing's amount-due rule and its receivable rule (§3, §4.3). Its loyalty figures are not used here. [Laundry promotions](2026-12-26-laundry-promotions-design.md) (Accepted, #40). **Relies upon** the applied-promotion snapshot and the invoice's pointer to it (§4.2, §4.8). [Paginated GraphQL collections](2026-08-28-paginated-graphql-collections-design.md) (Accepted). **Constrained by** its paging policy and connection shape, with two stated **exceptions** for calculated report rows (§4.9): the paged report lists depart from its `filter`/`sorting` and read-stack rules, and the fixed breakdowns inside a report depart from its connection requirement. The RFC is otherwise unchanged. [Multi-tenant architecture](2026-09-23-multi-tenant-architecture-design.md) (Accepted, with the #106 amendment). **Relies upon** its tenant predicate, roles, root-operation authorization and release gate. [Dashboard UX foundation](2026-08-17-dashboard-ux-foundation-design.md), [Reusable `DataTable`](2026-09-19-reusable-data-table-design.md), [`@clensy/ui` as the shared UI system](2026-09-16-shadcn-ui-boundary-design.md), [Role-aware typed URLs](2026-10-04-role-aware-typed-urls-design.md) and [Web i18n architecture](2026-09-13-web-i18n-architecture-design.md) (Accepted, with amendments). **Relies upon** them for the new page (§4.11); the platform time zone is Asia/Manila. |
| **Followed by (informative)** | [#44](https://github.com/rexescario-dev/clensy-platform/issues/44) Laundry Dashboard, which may read these reports. |
| **Source-material note** | #43 cites a "Laundry Module Discovery report, §14, §17". As the #37, #38, #40 and #41 specifications record, that document is not retrievable. The ticket also asks to mirror "the existing dashboard module"; that module was planned in Phase 1 §2.4 but never built, so this specification follows the Phase 1 rule itself. It is built from the ticket, the Accepted specifications above, the code on `main` at `a6c2263`, and the owner decisions below. |
| **Governing process** | [Standardized Agent Workflows](../../workflows/specs/agent-workflow-design.md), stage M2. |

**Owner decisions (2026-12-29):**

- **D1 — Revenue is dated by invoice issue date, and `VOID` invoices are excluded.** A void removes the invoice from the period it was issued in, even if that period is over. Its replacement counts in the period the replacement was issued.
- **D2 — The customer ranking measures what happened in the range.** Money kept is payments minus refunds dated in the range, so it adds up to the payment report and can be negative. Orders are counted by the date they were created.
- **D3 — The slice includes the GraphQL reports and a Reports page** at `/app/reports`.
- **D4 — Reports are for `TENANT_OWNER`, `OPS_MANAGER`, `FINANCE` and `ANALYST`**, the customer ranking included. `SCHEDULER` and `CUSTOMER_SUPPORT` have no access.

---

## 1. Primary question and thesis

**Question:** How does the business see its laundry revenue, money received, workload, popular services, discounts, customers and deliveries for a period, in figures that agree with each other and that later catalog, price or promotion edits cannot change?

**Thesis:** Every report is calculated when it is read, for one tenant and one bounded range of Manila dates, from rows that record what happened. Each figure has one source, one date that places it in a period, and one owning module. Reports that show the same quantity use the same definition, so they reconcile exactly. Nothing is stored, and no live catalog, price or promotion data is read.

## 2. Scope

### In scope (normative)

- Eight read-only GraphQL reports (§4.3–§4.9).
- A read contract in each module that owns the data, and a reporting module that combines them (§4.10).
- A Reports page (§4.11).
- Indexes, where a report needs one to stay bounded (§4.10).
- Classification of every new root operation in the existing authorization and tenant-isolation guards.

### Out of scope (normative)

- A report builder, saved reports, scheduled reports, exports (CSV, PDF) and printing.
- Charts and real-time figures (#44).
- Stored aggregates, materialized views, caches and closed accounting periods.
- Any write, any new table, and any change to how orders, invoices, payments, promotions or logistics behave.
- Bookings and cleaning jobs. Every figure covers laundry only.
- Sorting or new columns on the customers page, and any loyalty tier.
- Tax, cost and profit: the platform records none of them.
- Reports across tenants.

## 3. Terminology

- **Range** — a start date and an end date, both inclusive, as Manila calendar dates (§4.1).
- **In the range** — an instant at or after 00:00 Manila on the start date and before 00:00 Manila on the day after the end date.
- **Counted invoice** — an invoice whose `paymentStatus` is not `VOID` and whose `issueDate` is in the range (D1).
- **Pricing time** — when an order's lines were written. One order's lines share one pricing time, and it never changes.
- **Processed order** — an order priced in the range and not currently `CANCELLED`.
- **Created order** — an order created in the range and not currently `CANCELLED` or `REJECTED`.
- **Gross** — the sum of an invoice's `ORDER_LINE` amounts: services and add-ons, before fees and discount.
- **Fees** — the sum of its collection-fee and return-delivery-fee lines.
- **Subtotal** — gross plus fees: the invoice's `subtotalMinorUnits`.
- **Discount** — the invoice's `discountMinorUnits`.
- **Net** — subtotal minus discount: the invoice's `totalMinorUnits`. Net is what was billed, not what was received.
- **Received**, **refunded** — the sums of `COMPLETED` payment rows of type `PAYMENT` and `REFUND` whose `paidAt` is in the range. **Kept** is received minus refunded.
- **Receivable invoice** — as in #41 §3: neither `VOID` nor `REFUNDED`.

## 4. Behavioral contracts

### 4.1 The range

1. Every report takes a start date and an end date in the form `YYYY-MM-DD`. Both are required.
2. The range covers at most 366 days, counting both ends. One day is allowed. Dates run from 2000-01-01 to 2099-12-31. Future dates are allowed and simply have no data yet.
3. A date that is malformed or not a real date, a start after the end, a range that is too long or a date outside those years is refused with 400 `BAD_REQUEST` before any data is read.
4. Range edges and buckets (§4.3) are computed in Asia/Manila, whatever the server's or browser's time zone.

### 4.2 Shared rules

1. Every report covers the caller's tenant only.
2. Reports MUST NOT write anything and MUST NOT take a lock that blocks a write.
3. All figures in one response come from one consistent snapshot of committed data. Two separate requests may straddle a write.
4. Money is integer minor units and weight is integer grams, summed exactly. Results MUST be exact up to `Number.MAX_SAFE_INTEGER`; beyond it the report fails rather than return a rounded figure. These fields MUST NOT use GraphQL's 32-bit `Int`.
5. Invoice money is always shown as gross, fees, subtotal, discount and net, or as a subset with those names. No field is called just "total" or "revenue".
6. Reports MUST NOT read `Service`, `AddOn`, `PricingRule` or `Promotion` data. Names come from frozen snapshots (§4.6, §4.7).
7. A range with no data gives zeros, or an empty list. It is not an error.
8. **Figures are as recorded now.** Snapshot amounts never change, and editing the catalog, prices or promotions never moves a figure. A past period's figures can still move when one of these is recorded later:

   | Later fact | Figures it can move |
   | --- | --- |
   | An invoice is voided (D1) | everything over counted invoices: §4.3 revenue, §4.5, §4.7, and fees billed in §4.9 |
   | A priced order is cancelled | §4.3 volume, §4.6, and in §4.8 the created orders, the customers with one, and who is ranked |
   | An unpriced order is cancelled or rejected | in §4.8 the created orders, the customers with one, and who is ranked |
   | A payment or refund dated inside the period is recorded after it, which #39 allows | §4.3 payments, §4.4, and in §4.8 received, refunded, kept, the customers with a received payment, and who is ranked |
   | Any payment or refund, whatever its date, on an invoice billed in the period | §4.5, which shows today's standing |

   One event can match more than one row: a back-dated payment on an invoice billed in the same period matches the last two. Logistics event counts never move for a past period.

### 4.3 Period summary: `laundryPeriodSummary`

Takes the range and a granularity: `DAY`, `WEEK` or `MONTH`. Returns totals for the range, and the same figures for each bucket:

| Group | Figures | Placed in a period by |
| --- | --- | --- |
| Revenue | counted invoices, gross, fees, subtotal, discount, net | `issueDate` |
| Payments | received, refunded, kept | `paidAt` |
| Volume | processed orders, total weight in grams | pricing time |

- Weeks run Monday to Sunday and months are calendar months. A bucket that crosses an edge of the range is cut at that edge, and each bucket returns its own first and last date.
- Every bucket is returned, oldest first, including empty ones. The limit in §4.1 keeps this to 366 buckets at most, so the list is bounded and is not paged (§4.9, exception 2).
- Each total equals the sum of its buckets.
- Payments include rows on invoices that were voided later. Money that moved is reported when it moved, and a voided invoice's payments and refunds cancel out over time, because only an invoice with net paid 0 can be voided.
- Net and kept answer different questions, billed and received, and are never subtracted from each other.

### 4.4 Payments: `laundryPaymentReport`

Received, refunded and kept for the range, in total and for each payment method. Every method is returned, including those with no activity. A refund counts under its own method, which may differ from the original payment's.

**Reconciliation.** The totals equal the sums over the tenant's `COMPLETED` payment rows with `paidAt` in the range, exactly, and equal the payments group of §4.3 for the same range.

### 4.5 Paid and unpaid: `laundryReceivablesReport`

How the invoices billed in the range stand now. Over the counted invoices:

- For each payment status except `VOID`, including statuses with no invoice: the number of invoices, their net, and the amount paid on them to date.
- **Outstanding**: the sum of positive amounts due over the receivable ones.
- **Credit**: the sum of the absolute value of negative amounts due over the receivable ones. It is never netted against outstanding.

Rules:

1. The amount due and the receivable rule MUST be billing's existing ones, not a second formula.
2. The nets over all statuses sum to the net of §4.3 for the same range.
3. The amount paid here is all money ever kept on these invoices, whenever it moved. It is not the received figure of §4.4, which covers money moved in the range on any invoice. The page says so (§4.11).

### 4.6 Service and add-on usage: `laundryServiceUsageReport`

A paged list over the lines of processed orders, with one row per service and one per add-on, identified by the id stored on the line.

| Field | Rule |
| --- | --- |
| Kind and id | Service or add-on, and the line's `serviceId` or `addOnId`, used only for grouping |
| Name | The frozen description on the item's most recent line in the range (latest pricing time, then highest line id) |
| Orders | Distinct processed orders with the item |
| Weight | Grams on its `PER_KG` lines |
| Items | Quantity on its `PER_ITEM` lines |
| Line amount | The sum of its line amounts, before fees and discount |

- An item renamed during the range is one row. `FLAT` and `PER_SERVICE` lines add to orders and line amount only.
- Order: most orders first, then highest line amount, then kind (service first), then id.
- Line amount is work priced, dated by pricing. It does not have to equal the gross of §4.3, which is work billed, dated by invoice.

### 4.7 Promotion usage: `laundryPromotionUsageReport`

A paged list over the counted invoices whose discount is above 0, with one row per promotion, found through the invoice's applied promotion and that snapshot's `promotionId`.

| Field | Rule |
| --- | --- |
| Promotion id | For grouping |
| Name and code | From the most recently applied snapshot among the row's invoices (latest `appliedAt`, then highest id) |
| Invoices | The number of those invoices |
| Customers | Distinct customers on those invoices |
| Discount | The sum of the invoices' discounts |

- Order: highest discount first, then most invoices, then promotion id.
- The discounts over all rows sum to the discount of §4.3 for the same range. Every applied promotion written today carries its `promotionId`. If a discounted invoice cannot be traced to one, the report fails rather than leave the discount out.
- This is discount actually billed. A promotion applied to an order that has no counted invoice is not included, so the number can differ from the redemption count on the promotions page.

### 4.8 Customer activity

**`laundryCustomerActivity`** returns three numbers for the range: customers with at least one created order, customers with at least one received payment, and the number of created orders.

**`laundryCustomerRanking`** is a paged list. A customer is included with at least one created order in the range, or at least one `COMPLETED` payment row dated in it.

| Field | Rule |
| --- | --- |
| Customer id and full name | The name is the customer's current name: it identifies the person and is not a historical figure. No other customer field is exposed. |
| Received, refunded, kept | §3, over payment rows on the customer's invoices |
| Orders | The customer's created orders |

- The caller chooses the order: money kept (default) or number of orders, highest first.
- Ties are broken by the other value, highest first, then by customer id. The order is therefore total, and customers with equal values keep their places across pages while the data does not change.
- Kept can be negative: a refund in the range of a payment made before it (D2). Such customers rank below those at zero.
- The kept values over all rows sum to the kept total of §4.4 for the same range, and the orders to the created orders above.
- These are not the loyalty figures of #41, which cover a customer's whole history.

### 4.9 Delivery activity, and the GraphQL surface

**`laundryDeliveryReport`** returns, for each direction (collection, return delivery):

- **Trips requested, completed, failed and cancelled**: the number of `CREATED`, `COMPLETED`, `FAILED` and `CANCELLED` logistics events that occurred in the range. A trip that fails twice and then succeeds counts two failures and one completion. A trip requested in one period may finish in another, so the four numbers do not have to balance.
- **Fees billed**: the sum of that direction's fee lines on counted invoices. The two directions sum to the fees of §4.3 for the same range.

**Surface.** The eight queries are `laundryPeriodSummary`, `laundryPaymentReport`, `laundryReceivablesReport`, `laundryServiceUsageReport`, `laundryPromotionUsageReport`, `laundryCustomerActivity`, `laundryCustomerRanking` and `laundryDeliveryReport`. They are separate so that one can fail without the others.

- **Roles:** the four of D4, for every query. The API refuses every other role as `Forbidden`.
- `FINANCE` sees customer names in the ranking, as it already does on invoices. It still cannot open customers. The ranking exposes two scalar fields and no `Customer` relation, so no further customer data is reachable through it.
- **Paging:** the three lists (usage, promotions, ranking) are root offset connections with `nodes`, `pageInfo` and `totalCount`, using the platform paging policy: default 20, and a larger limit than 100 is clamped to 100. Each has a total order. The ranking's order choice is its own argument.
- **Exception 1 to the paginated-collections RFC: the paged lists.** For these three lists only, this specification departs from two rules of that RFC's §4.1: that collection queries expose `filter` and `sorting`, and that they are served by the nestjs-query read stack (`ReadResolver` over an entity). Those rules assume rows stored in a table. A report row is calculated for a range, has no entity, and has a defined order that is part of its meaning. Everything else in the RFC still holds: offset paging, the 20/100 policy with clamping from the one platform source, the connection shape, root `totalCount`, a unique tie-breaker, and no unpaginated alternative. The exception does not extend to any list of stored records.
- **Exception 2: fixed breakdowns.** The buckets of §4.3 and the rows by payment method, payment status and direction are also collections by the RFC's definition (its §3). For these four only, this specification departs from the RFC's requirement that every collection be an offset connection (its §4.1 and §6 item 2), and returns plain lists inside one report object. The request alone decides which rows exist, never how much data there is, and every one is always returned, up to 366 buckets. A page of 20 would break the rule that totals equal the sum of the rows shown.
- No mutation, and no relation field on an existing type, is added.

### 4.10 Ownership and bounds

**Ownership.** Each quantity is calculated by the module that owns its rows, behind a read-only application contract that names no reporting concept:

| Module | Supplies |
| --- | --- |
| Billing | invoice amounts, fees, receivables, discounted invoices, and which customer an invoice belongs to |
| Payments | payment and refund sums |
| Laundry | processed orders, weight, line usage, created orders |
| Promotions | applied-promotion snapshots |
| Logistics | event counts |
| Customers | current names, for the ids on one page |

- A new `modules/reporting` combines these, and owns the range, ordering, paging and GraphQL. It has no table, and MUST NOT read another module's tables, entities or repositories (Phase 1 §2.6).
- No other module may import `modules/reporting`. An automated import-boundary test enforces both rules.
- Where a list combines modules (ranking, promotion usage), reporting may merge the contracts' results in memory before it cuts the page. That set is bounded by the range: at most one entry per customer, invoice or promotion active in it.

**Bounds.** Every report MUST filter by tenant and range in the database, and each filter MUST have an index that supports it. An index may be added where none fits. The database may still choose a sequential scan when a range covers a large share of a table; the evidence below shows that short ranges do not. This slice adds no other schema change.

**Performance evidence.** Against one tenant with 50,000 orders spread evenly over three years, with their lines, invoices, payments and events, M6 MUST record the query plan and time of every statement for a 31-day and a 366-day range. For the 31-day range, no plan may scan an orders, lines, invoices, payments or events table sequentially. For the 366-day range, each report MUST finish within one second, measured as the API service call on a developer machine against the local e2e PostgreSQL after `ANALYZE`; the machine is recorded with the result. This is evidence for M7, not a timed test in CI. If either condition is missed, the result is documented and comes back as an amendment to this specification before any stored aggregate is added.

### 4.11 Web: the Reports page

`/app/reports`, titled "Reports", is the last entry in the Operations navigation group, for the four roles of D4. The sketch is illustrative.

```text
Reports
[Today] [This week] [This month] [Last month]   From 2026-12-01  To 2026-12-29   By [Week v]

Billed                               Money received               Volume
  Gross      Fees     Subtotal         Received  ₱41,000.00         Orders  212
  Discount   Net                       Refunded   ₱1,300.00         Weight  1,240.5 kg
                                       Kept      ₱39,700.00
By period      | Invoices | Gross | Fees | Subtotal | Discount | Net | Received | Refunded | Kept | Orders | Weight
Payment methods | Paid and unpaid | Services and add-ons | Promotions | Customers | Deliveries
```

- **Range:** the four presets and two date fields, in Manila dates. The default is this month, from its first day to today. "This week" starts on Monday and also ends today. An invalid range shows a message next to the fields and sends no request.
- **State in the URL:** range, granularity, ranking order and each list's page. A refresh or a shared link restores them, and invalid values fall back to the defaults. Changing the range returns every list to its first page, and changing the ranking order returns the ranking to its first page.
- **Sections:** each report has its own loading, empty and error state. If one fails, the others still show.
- **Labels:** billed and received are never both called "revenue". Paid and unpaid says that it shows how these invoices stand now, and that its paid amount can include money received outside the range. The page says that figures are as recorded now, and that later voids, cancellations, rejections, payments and refunds can change a past period (§4.2 rule 8).
- **Customers:** a row links to the customer only for roles that can open customers, which excludes `FINANCE`.
- Negative money shows a minus sign, not color alone. Weight is shown in kilograms.
- Tables only, built from `@clensy/ui` components, with all text in the message catalogue.

### 4.12 Worked example

Two customers, Ana and Ben. Both orders were created and priced on 30 November.

- **Ana:** services and add-ons ₱1,000, collection fee ₱100, promotion X takes ₱100. Invoiced and paid ₱1,000 on 30 November. ₱300 is refunded on 5 December.
- **Ben:** services ₱1,000. Invoiced on 30 November with no discount. On 5 December the unpaid invoice is voided, promotion Y (₱200 off) is applied and a replacement is issued. It is unpaid.

Reports read on 6 December:

| Figure | November | December |
| --- | --- | --- |
| Counted invoices | 1 | 1 |
| Gross | ₱1,000 | ₱1,000 |
| Fees | ₱100 | ₱0 |
| Subtotal | ₱1,100 | ₱1,000 |
| Discount | ₱100 (X) | ₱200 (Y) |
| Net | ₱1,000 | ₱800 |
| Received / refunded / kept | ₱1,000 / ₱0 / ₱1,000 | ₱0 / ₱300 / −₱300 |
| Outstanding | ₱300 | ₱800 |
| Processed orders | 2 | 0 |
| Ranking by money kept | Ana ₱1,000 (1 order), Ben ₱0 (1 order) | Ana −₱300 (0 orders) |

Read on 4 December instead, November would show 2 counted invoices, gross ₱2,000 and net ₱2,000. Ben's void moved his ₱1,000 out of November (D1).

## 5. Rationale

- **Calculate on read.** The ticket rules out stored aggregates unless profiling shows a need. It also means that voids, refunds and back-dated payments appear with no synchronization, as #41 already decided for customer figures.
- **One date per fact.** Billing, receiving money and doing the work happen on different days. Giving each its own recorded date is what lets the payment report match the ledger and the revenue report match the invoices.
- **Pricing time for volume.** It is stored on immutable rows and always falls after weighing. The order has no weighing or completion date, and adding one would leave existing orders without it.
- **Discounts from invoices.** Counting discount where it was billed makes the promotion report add up to the revenue discount. Counting applications would include orders never invoiced.
- **Contracts per module.** Phase 1 §2.6 names cross-module table access as the shortcut most likely to creep in. The cost is an in-memory merge for two lists, bounded by the range.
- **Fees shown apart from gross.** Otherwise gross and subtotal would always be equal, and the ticket asks for them as distinct figures.
- **Separate queries.** The page stays useful when one report fails, and #44 can reuse any one of them.

### 5.1 Author calls for the owner

These follow from the ticket and D1–D4 but are not dictated by them. The owner confirms or changes each before M4.

1. **Gross means services and add-ons only; fees are their own figure**, and subtotal is the two together (§3).
2. **Volume and service usage are dated by when the order was priced** (§4.3, §4.6).
3. **Cancelled orders are left out** of volume and usage, and cancelled and rejected orders out of the order counts. Lost, damaged and refunded orders stay in, because the shop took the work. Orders still awaiting collection count as created, because the customer placed them (§3).
4. **Promotion usage counts invoiced discounts**, not applications, and a customer or invoice counts once per promotion (§4.7).
5. **Paid and unpaid shows today's standing** of the invoices billed in the range, not their standing on the range's last day (§4.5).
6. **A range is at most 366 days**, and weeks start on Monday (§4.1, §4.3).
7. **Delivery activity reads the logistics event history.** The ticket's four source tables hold nothing about trips (§4.9).
8. **The ranking shows the customer's current name** (§4.8).
9. **No export and no charts** in this slice (§2).
10. **The performance bar is one second per report** at 50,000 orders (§4.10).
11. **Two narrow exceptions to the Accepted paginated-collections RFC** (§4.9): the three paged lists have no `filter` or `sorting` and are not entity reads; and the period buckets and the rows by payment method, payment status and direction are plain lists, not paged connections.
12. **Customer activity shows three figures**: customers with orders, customers who paid, and orders created (§4.8).
13. **A customer who paid or was refunded but placed no order in the range is still ranked**, and ties are broken by the other value (§4.8).
14. **Delivery activity counts events, not orders**, so one trip that fails twice counts as two failures (§4.9).
15. **Two consequences of D1.** A fully refunded invoice stays in the billed figures at its full net; the refund shows only under payments. A cancelled order's invoice also stays in them until staff void it, although the order has left volume and usage.
16. **Only the period summary shows gross, subtotal, discount and net together.** The other reports show the one amount they are about, by name. This narrows a ticket criterion (§6).
17. **A very long range may be read sequentially.** "No full-table scans" is proven on a 31-day range. This narrows a ticket criterion (§6).

## 6. Ticket items replaced or narrowed

| #43 text | Replaced by |
| --- | --- |
| "mirrors the existing dashboard module's read-only orchestration convention" | The Phase 1 §2.4 rule: that module was never built (§4.10) |
| "Every report reads from `LaundryOrderLine`, `InvoiceLine`, `AppliedPromotion`, and `Payment`" | Those rows, plus fields the four do not hold: the invoice's date, amounts, amount paid, status, customer and applied-promotion pointer; the order's creation time, status, weight and customer; logistics events; and the customer's current name, which is read live. None is live catalog, price or promotion data (§4.2 rule 6). |
| "Gross, subtotal, discount, and net amounts are reported as distinct figures wherever a report shows money" | All of them appear in the period summary (§4.3). The other reports show only the amounts they are about, each under its own name: §4.5 shows net, §4.6 line amount, §4.7 discount and §4.9 fees. None is an unnamed total (§4.2 rule 5). |
| "no full-table scans" | An index for every filter, proven on a 31-day range; a very long range may still be read sequentially (§4.10). |
| Definition of done: application and GraphQL only | D3 adds the Reports page |

Every other acceptance criterion in the ticket stands.

## 7. Required product tests

- **Calculations:** each report against seeded data with known results, including every row of §4.12; zero-discount, fee-only and zero-total invoices; an overpaid and a fully refunded invoice in §4.5; each pricing unit in §4.6.
- **History does not change:** after seeding, rename and reprice services and add-ons, replace pricing rules, and edit and deactivate promotions. Every report returns the same result as before.
- **Reconciliation:** payment totals equal raw payment-row sums, including payments on an invoice that was later voided; and every equality stated in §4.3, §4.4, §4.5, §4.7, §4.8 and §4.9.
- **Later facts:** each row of the §4.2 rule 8 table moves the figures it names and no others, and an event that matches two rows moves both sets.
- **Ranking:** partial refund, full refund, a refund of an earlier period's payment (negative), both orders, equal values across a page boundary, and a customer with payments but no orders in the range and the reverse. A discounted invoice with no traceable promotion fails the promotion report.
- **Dates:** instants one millisecond either side of Manila midnight at both edges; buckets cut at the range's edges; a week and a month crossing a year end; 366 days accepted and 367 refused; each refusal in §4.1.
- **Names:** an item renamed during the range is one row with the newer frozen name.
- **Exactness:** money and weight sums above the 32-bit range.
- **Paging:** default 20, clamping to 100, `totalCount`, and empty lists. The collection guard records both §4.9 exceptions by name: the three paged lists and the four breakdowns.
- **Access:** each role for each query; another tenant's records never affect a figure; all eight queries classified in the root-operation inventory, release-gate role matrix and probes, tenant-read sweep and schema guard.
- **Boundaries and safety:** the import boundary (§4.10); running every report writes nothing.
- **Bounds:** the evidence required by §4.10.
- **Web:** presets, custom and invalid ranges, URL restore and fallback, page resets, one section failing alone, empty states, negative money, the customer link by role, navigation visibility by role, and correct Manila dates from a browser in another time zone.

## 8. Deferrals

- Exports, scheduled reports and charts.
- Closed accounting periods, and figures as they stood on a past date.
- New versus returning customers, average turnaround time and per-staff figures.
- Stored aggregates, only if §4.10's evidence shows a need.

## 9. Acceptance criteria for this specification

This document may move from Draft to Accepted when M3 confirms that:

1. it applies D1–D4 without adding a financial rule beyond those listed in §5.1;
2. the row, date and immutability facts it relies on match the Accepted specifications and the code;
3. every §4.12 figure follows from the stated rules;
4. every stated reconciliation follows from the definitions;
5. every dependency relationship is stated honestly, and no Accepted specification is contradicted;
6. M4 can plan without inventing behavior.

The owner confirms or changes the §5.1 calls before M4 begins. *(Pending.)*
