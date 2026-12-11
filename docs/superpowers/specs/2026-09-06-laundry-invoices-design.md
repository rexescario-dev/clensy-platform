# Laundry Invoices & Billing Document — Specification

| Field | Value |
| --- | --- |
| **Status** | Accepted — 2026-09-06. [Amendment #39](#9-amendment-39--payment-recording) Accepted — 2026-11-02; where §9 replaces a sentence in §§1–8, §9 governs. [Amendment #222](#10-amendment-222--invoice-voiding-and-replacement) Accepted — 2026-12-09; where §10 replaces a sentence in §§1–9, §10 governs. [Amendment #42](#11-amendment-42--logistics-fee-lines) Accepted — 2026-12-11 (logistics fee lines); where §11 replaces a sentence in §§1–10, §11 governs. §11.1 item 10 (invoice-total ceiling) was added as an owner-authorized M9 clarification on 2026-12-11; it documents the implemented behavior. |
| **Kind** | Architecture RFC (product behavior/contracts for this slice, not a process specification) |
| **Date** | 2026-09-06 |
| **Revision note** | M3 round 1 (reviewer: project owner) returned the Draft with ten corrections plus commentary — not a redesign: whole-invoice-immutability wording split into an immutable commercial snapshot vs. the #39-mutable `amountPaidMinorUnits` / `paymentStatus` (§1, §3, §4.4, §4.8); thesis reworded to "`PRICED` or any later status" (§1); `customerId` reframed as a stable association, not a customer-identity snapshot (§3, §5); an explicit non-empty-`order.lines` eligibility guard so zero-line invoices are structurally impossible (§4.3); unresolvable catalog id → `BadRequestException` before the write transaction (§4.4); `uq_invoice_laundry_order` → `ConflictException` vs. `uq_invoice_number` → propagated integrity error (§4.6, §4.8); invoice reads guarded by `AuthGuard` + `VIEW_ROLES` at every entry point (§4.7); `0 <= amountPaid <= total` stated as an application/domain invariant, not a DB `CHECK` (§4.5); `VOID` annotated as an invoice-lifecycle state, not a payment outcome (§3); the future-correction-document concern demoted to a secondary benefit (§4.4, §5). M3 round 2 resolved the two decisions round 1 had deferred (see M3 decision). |
| **M3 decision** | **Accepted** — 2026-09-06. Round 1's ten corrections and commentary all verified folded in and consistent across §1/§3/§4/§5/§6/§8. Round 2 settled the two deferred normative decisions: **(1) later-status eligibility** — invoice generation is permitted for an order from `PRICED` through `COMPLETED` inclusive (`PRICED`, `AWAITING_PAYMENT`, `PAID`, `PROCESSING`, `READY`, `AWAITING_PICKUP`, `AWAITING_DELIVERY`, `COMPLETED`) and rejected from every exceptional state (`CANCELLED`, `REJECTED`, `LOST`, `DAMAGED`, `REFUNDED`); the rule is framed as an ordinary-fulfilment range so a future #37 fulfilment state does not silently become billable (§4.3, §5). **(2) invoice-number year** — the Philippines business-local calendar year (`Asia/Manila`), not the UTC year; `issueDate` remains the UTC `timestamptz` instant and only the `{YYYY}` prefix is converted (§3, §4.5, §5). No remaining architectural decision for M4 to invent — the outstanding work is implementation planning (files, migration mechanics, resolver/service structure, test cases, sequencing). Ready for M4 Implementation Planning. |
| **Amendment #39** | **Accepted** — 2026-11-02 (M3), by the project owner, together with the [#39 payments specification](2026-11-02-laundry-payments-design.md). **Evidence limitation:** this is maintainer acceptance based on the author's self-review and the revision evidence. No independent review was performed, and the test expectations in that specification's §7 are documented, not executed. Tracking [#39](https://github.com/rexescario-dev/clensy-platform/issues/39). Widens the `amountPaidMinorUnits` invariant and adds two `InvoicePaymentStatus` values for payment recording; see §9. The remainder stays Accepted. |
| **Tracking** | [#38](https://github.com/rexescario-dev/clensy-platform/issues/38) — Billing: Invoices for Laundry Orders; the Laundry epic ticket after [#37](https://github.com/rexescario-dev/clensy-platform/issues/37) |
| **Depends on (informative)** | [Laundry Orders & Operational Lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) (Accepted) — a `LaundryOrder` must have been priced (frozen `totalMinorUnits`, immutable `LaundryOrderLine` rows with their pricing snapshots) before an invoice can be generated from it; this specification consumes `LaundryOrdersService` as an injected application service and reads the order + its lines through **one new additive read method** (§4.1), never through laundry's repositories or entities. [Laundry Architecture & Catalog Foundation](2026-09-06-laundry-catalog-foundation-design.md) (Accepted) — the `PricingUnit` TypeScript enum (`PER_KG \| PER_ITEM \| FLAT \| PER_SERVICE`) and the integer-minor-units money convention are reused verbatim; `ServicesService.getServicesByIds` is consumed and a sibling `AddOnsService.getAddOnsByIds` is added (§4.1). [Bookings](2026-08-22-bookings-design.md) (Accepted) — the "snapshot frozen at creation, never re-read" discipline is copied for `InvoiceLine`. [Jobs & Checklists](2026-08-27-jobs-checklists-design.md) (Accepted) — the `dataSource.transaction` + `runAuditInTransaction` write pattern, the nestjs-query `ReadResolver` / separate `@Resolver` mutation-class split, the nested-offset-connection shape, and the constraint-scoped unique-violation → `ConflictException` helper are all reused. [Admin Foundation](2026-08-14-admin-foundation-design.md) (Accepted) — `AuthGuard`, `@Roles()`, `@CurrentUser()`, the `Role` enum, `AuditLogger` port + `runAuditInTransaction`, and the two-connection concurrency test shape (`AdminsService.disable`) consumed as-is. [Customers & Properties](2026-08-15-customers-properties-design.md) (Accepted) — `CustomersService` read contract; `CustomerEntity` reused only as a foreign-key target. [Dashboard UX Foundation](2026-08-17-dashboard-ux-foundation-design.md) (Accepted) — `packages/ui` primitives (`DataTable`, `DetailDrawer`, `StatusBadge`, `FormDialog`, `PageHeader`), the `/app/*` shell, the `?detail=` drawer convention, `formatMinorUnits`, and the `/app/:path*` middleware matcher, consumed as-is. [Paginated nestjs-query GraphQL collections](2026-08-28-paginated-graphql-collections-design.md) (Accepted) — the root-Connection (`totalCount`, default 20, max 100) / nested-offset-connection (no `totalCount`) contract and the `paginated-collections-allowlist.e2e-spec.ts` regression pattern. |
| **Followed by (informative)** | [#39](https://github.com/rexescario-dev/clensy-platform/issues/39) Payments & Financial Lifecycle — records money-movement events against an `Invoice` and drives `amountPaidMinorUnits` / `paymentStatus`; **this ticket produces neither**. [#40](https://github.com/rexescario-dev/clensy-platform/issues/40) Promotions & Discounts — computes the applied-discount amount that will feed `discountMinorUnits`; **this ticket fixes `discountMinorUnits` at `0`**. [#41](https://github.com/rexescario-dev/clensy-platform/issues/41) Customer Laundry History & Loyalty — reads across `LaundryOrder` / `Invoice` for balances; `Invoice.customerId` (§4.2) exists partly to serve it. |
| **Governing process** | [Standardized Agent Workflows](../../workflows/specs/agent-workflow-design.md) — stage M2 |
| **Source-material note** | Issue #38 cites a "Laundry Module Discovery report, §8/§12/§14". As recorded in the Accepted #37 specification, that document does not exist as a retrievable artifact anywhere (repository history, ContextForge runtime tree, GitHub wiki, gists, issue comments). Per the same developer instruction that governed #36 and #37, this specification is reconstructed from the #38 ticket body, the Accepted #36/#37 specifications, the #39–#42 ticket bodies (for boundary-setting only), and existing repository patterns. Every decision not literally present in the ticket text was resolved interactively with the project owner during M2 brainstorming and is recorded with its rationale in §5. |

---

## 1. Primary question & thesis

**Question:** Nothing in the codebase models an invoice, an invoice line, a subtotal / discount / total, or a payment status. `LaundryOrder` (#37) tracks operational state — including the operational `AWAITING_PAYMENT` / `PAID` / `REFUNDED` lifecycle states it needs for its own transitions — but it deliberately carries no financial *document*. A financial document has its own identity (a unique human-readable number), its own immutability guarantees (its displayed values must never change when catalog, pricing, or promotion data changes afterward), and its own lifecycle (a payment state that later tickets will drive). Where does that document live, how is it generated from a priced order as an immutable billing snapshot (with a payment state left open for #39 to move), and what is the smallest payment-state model that #39 can build on without remodelling anything?

**Thesis:** A new `modules/billing` follows the established domain → application → infrastructure → presentation layering. `Invoice` is generated **once** from a `LaundryOrder` whose pricing has been frozen — `PRICED` or any later status — by **copying** — not referencing — each `LaundryOrderLine`'s resolved figures into an `InvoiceLine` row whose `description` is the catalog `Service` / `AddOn` name **frozen at generation time**. An invoice is an immutable *billing snapshot*: its identity, customer reference, pricing, discount, terms, dates, and line rows never change after generation; `amountPaidMinorUnits` and `paymentStatus` are the only fields any later ticket (#39) may move. An `Invoice` has exactly one originating `LaundryOrder` (a database `UNIQUE` constraint, not an application pre-check, is the correctness mechanism); regeneration, correction, voiding, and reissue are **out of scope**. `invoiceNumber` is drawn from a dedicated PostgreSQL sequence and rendered `INV-{issueYear}-{6-digit}`; the sequence is global, never resets, and is expected to contain gaps. All monetary arithmetic is integer minor units; `computeInvoiceTotals` is a pure, deterministic function. In this ticket `discountMinorUnits` is always `0`, `amountPaidMinorUnits` is always `0`, `paymentStatus` is always `UNPAID`, and `amountDueMinorUnits` is **derived, never stored**. The single mutation, `generateInvoiceFromOrder`, is gated to `FINANCE` or `OWNER`. `Invoice` has **no structural coupling** to `Payment` (#39), `Promotion` / `AppliedPromotion` (#40), loyalty (#41), or logistics (#42), and adds **no field** to the Accepted `LaundryOrder` aggregate.

---

## 2. Scope

### In scope (normative)

- **`modules/billing`** — a new module in `apps/api/src/modules/billing`, following the domain / application / infrastructure / presentation layering every other module uses. It imports `LaundryModule`, `CatalogModule`, and `CustomersModule` for their exported application services, and `AuditModule`; it never imports another module's entities or repositories (Phase 1 Design §2.6, reaffirmed by Bookings §4.2, #36, and #37 §4.1).
- **Domain (plain TS, no framework):** `Invoice`, `InvoiceLine`; the `InvoicePaymentStatus` (4 values) and `InvoicePaymentTerms` (3 values) enums; a pure `computeInvoiceTotals` function; a pure `formatInvoiceNumber` function; the monetary invariants of §4.5.
- **Application:** `InvoicesService.generateFromOrder` — the single command; plus invoice read helpers. One new **additive** read method on `LaundryOrdersService` (`getOrderForInvoicing`, §4.1) and one new **additive** read method on `AddOnsService` (`getAddOnsByIds`, §4.1). No other change to `modules/laundry` or `modules/catalog`.
- **Infrastructure:** `InvoiceEntity`, `InvoiceLineEntity`; a PostgreSQL `enum` type per enum; a PostgreSQL `SEQUENCE` for invoice numbering; an FK to `laundry_order_entity` (`ON DELETE RESTRICT`) that is **also `UNIQUE`**, an FK to `customer_entity` (`ON DELETE RESTRICT`), an FK from line → invoice (`ON DELETE CASCADE`), a `UNIQUE` on `invoiceNumber`; one additive migration creating the sequence, the enum types, and both tables (no backfill — new tables).
- **Presentation (GraphQL only):** a nestjs-query `ReadResolver` exposing `invoices` as a root offset Connection (`totalCount`, default 20, max 100) and `invoice(id)` as a single nullable query; a nested `Invoice.lines` offset Connection (no `totalCount`); a separate `@Resolver` mutation class holding `generateInvoiceFromOrder`; `InvoiceType` (with a computed `amountDueMinorUnits`), `InvoiceLineType`, the input type, and `registerEnumType` for both enums; batched `customer` and `laundryOrder` resolve-fields; additions to `paginated-collections-allowlist.e2e-spec.ts`.
- **Web:** a new `/app/billing` route — invoice list (`DataTable` + `StatusBadge`) and invoice detail (`DetailDrawer` showing header, amounts, terms, dates, and the lines connection) — plus a nav entry; and an additive **"Invoice" section on the existing `/app/laundry` order detail drawer** — a "Generate invoice" control (with a `paymentTerms` select) when the order is eligible and has no invoice, and the invoice number / total / link once one exists. Built only from existing `packages/ui` primitives.
- **Tests:** unit (`computeInvoiceTotals`; `formatInvoiceNumber`; `InvoicesService.generateFromOrder` — snapshot immutability, eligibility rejection, regeneration `Conflict`, RBAC); e2e against real Postgres (golden path; the historical-immutability scenario from the ticket's acceptance criteria; an authorization test; a concurrent-generation race); frontend list/detail/generate smoke coverage at the depth of `bookings` / `jobs` / `laundry`.

### Out of scope (normative)

- **Payment recording** — `Payment`, payment methods, partial payments, refunds, and **any mutation of `amountPaidMinorUnits` or `paymentStatus` after generation** — #39. This ticket writes `amountPaidMinorUnits = 0` and `paymentStatus = UNPAID` once, at generation, and never changes them.
- **Promotion / discount computation** — `Promotion`, `AppliedPromotion`, promo codes, eligibility logic — #40. This ticket writes `discountMinorUnits = 0` and the generation operation accepts **no** discount input.
- **Tax** — no `taxMinorUnits` column or field is introduced. When tax becomes a real requirement it arrives with its own calculation and source semantics, not as a dead placeholder.
- **Invoice correction, regeneration, voiding, reissue, editing, or deletion** — there is exactly one generation operation and no other invoice-mutating operation. `InvoicePaymentStatus.VOID` is defined in the enum for the eventual lifecycle but **no operation in this ticket produces it**.
- **A credit note / adjustment document** — the deliberate line copy (§4.4) exists so a *future* correction never has to mutate the operational order line; this ticket builds no correction path.
- **Any field, column, relation, or lifecycle change on `LaundryOrder` / `LaundryOrderLine`** — the Accepted #37 aggregate is untouched. The only laundry-module change is one additive read method (§4.1).
- **Multi-currency** — `*MinorUnits` remain raw integers in the single implicit operating currency.
- **A dedicated print or PDF rendering pipeline** — none is introduced. Browser printing of the `DetailDrawer` is sufficient for #38; a real document-rendering pipeline is a later ticket if ever needed.
- **Customer-facing invoice access** — the GraphQL surface and the web route are staff-only, behind `AuthGuard`, exactly like every other module.
- **Item-, tag-, or bag-level line breakdown** — an `InvoiceLine` corresponds one-to-one to a `LaundryOrderLine` (one base service, zero-or-more add-ons); nothing finer.
- **A REST surface for billing** — GraphQL only, consistent with #37.

---

## 3. Terminology

- **`Invoice`** — the `modules/billing` aggregate: a financial document generated from exactly one priced `LaundryOrder`. Its commercial snapshot — number, customer reference, subtotal / discount / total, payment terms, issue and (optional) due dates, and its line rows — is immutable after generation. `amountPaidMinorUnits` and `paymentStatus` are intentionally mutable, driven by the future #39 payment lifecycle; #38 never changes them after writing `0` / `UNPAID`.
- **`InvoiceLine`** — one row per priced item on the invoice: a **copy** of the corresponding `LaundryOrderLine`'s figures (`quantity`, `unit`, `rateMinorUnits`, `amountMinorUnits`) plus a `description` string frozen from the catalog `Service` / `AddOn` name at generation. Not an independently addressable entity. Holds **no** foreign key or id pointer to `service_entity` / `add_on_entity` / `pricing_rule_entity` / `laundry_order_line_entity` — it is a self-contained snapshot.
- **Generation** — the one-time act, performed by `InvoicesService.generateFromOrder`, of creating an `Invoice` and its `InvoiceLine` rows from a `LaundryOrder`. There is no "regeneration".
- **Eligible order** — a `LaundryOrder` from which an invoice may be generated: `order.totalMinorUnits !== null` (⟺ the order has passed `PRICED`; #37 §4.2 makes this signal authoritative — the field is `null` before `PRICED` and frozen after), `order.status` is in the ordinary-fulfilment range `PRICED … COMPLETED` and not one of the excluded exceptional states, and `order.lines` is non-empty (§4.3). An order that already has an `Invoice` is not eligible (a second attempt is a `Conflict`).
- **`InvoicePaymentStatus`** — `UNPAID | PARTIALLY_PAID | PAID | VOID`. The full vocabulary is defined now; this ticket only ever writes `UNPAID`. #39 owns the transitions among the first three; the operation that produces `VOID` is a later ticket. Note `VOID` is really an *invoice lifecycle* state, not a payment outcome — it is kept in this enum because the ticket's requested model puts it here (§5); a future developer must not read it as "the payment was voided".
- **`InvoicePaymentTerms`** — `PAY_NOW | PAY_ON_COMPLETION | PAY_ON_DELIVERY`. An explicit field, supplied at generation, never inferred from status. Determines `dueDate` (§4.5).
- **`invoiceNumber`** — a unique, human-readable string `INV-{issueYear}-{NNNNNN}` where `issueYear` is the four-digit **Philippines business-local (`Asia/Manila`) calendar year** of `issueDate` and `NNNNNN` is a zero-padded value from the `billing_invoice_number_seq` PostgreSQL sequence. The sequence is **global** (it does not reset per year — `issueYear` is presentation only) and **gap-tolerant** (a rolled-back generation burns its drawn value; this is expected and must not be "fixed" into a gapless counter table).
- **`subtotalMinorUnits`** — `Σ` of every `InvoiceLine.amountMinorUnits`. Integer, `>= 0`.
- **`discountMinorUnits`** — an invoice-level integer discount, `0 <= discountMinorUnits <= subtotalMinorUnits`. Always `0` in this ticket (§4.5). #40 will populate it.
- **`totalMinorUnits`** — `subtotalMinorUnits - discountMinorUnits`. Integer, `>= 0`. Equals `subtotalMinorUnits` in this ticket.
- **`amountPaidMinorUnits`** — integer, `0 <= amountPaidMinorUnits <= totalMinorUnits`. Always `0` at generation; #39 drives it thereafter.
- **`amountDueMinorUnits`** — `totalMinorUnits - amountPaidMinorUnits`. **Derived, never persisted** — computed in the GraphQL type and any web/read consumer. Equals `totalMinorUnits` in this ticket.
- **`issueDate`** — a single UTC timestamp captured once at generation start and persisted as `timestamptz`; the invoice's "as-of" moment. The invoice-number `issueYear` is this instant's calendar year **in `Asia/Manila`** — so an issuance at 00:30 Manila on 1 January carries the new year's prefix even though the UTC instant is still 31 December (§4.5, §5).
- **`dueDate`** — `nullable`. `PAY_NOW` → `issueDate`; `PAY_ON_COMPLETION` / `PAY_ON_DELIVERY` → `null` (the triggering lifecycle date is not known at generation). No net-N term and no automatic default are introduced.
- **`customerId` (on `Invoice`)** — a stable customer **association**, copied from `order.customerId` at generation and immutable thereafter, so the invoice can be queried by customer (#41) without traversing back through `LaundryOrder`. It is a foreign-key reference only — #38 introduces **no** customer-identity snapshot; the customer's current name / phone / email / address remain live reads from `CustomerEntity` when displaying an invoice.

---

## 4. Domain and behavioral contracts

### 4.1 Module placement and cross-module rules

`modules/billing` follows the established layering. `InvoicesService` (application) reads other modules only through their exported application services:

- **`LaundryOrdersService.getOrderForInvoicing(id)`** — **new, additive**. Returns the `LaundryOrder` plus its `LaundryOrderLine` rows (each line's `serviceId` / `addOnId` and its frozen `pricingSnapshot` — `quantity`, `unit`, `rateMinorUnits` (as `pricingSnapshot.rateMinorUnits`), `amountMinorUnits`), or `null` if the order does not exist. A read-only projection shaped for invoicing; it does **not** expose laundry's repositories, and it changes **no** existing `LaundryOrdersService` method or `LaundryOrder` contract. This is the only modification to `modules/laundry`. Rationale: #37 §4.1 already establishes that a database foreign key is not a module dependency and that cross-module reads go through the owning module's application service; `getOrderForInvoicing` is that service call for billing.
- **`ServicesService.getServicesByIds(ids)`** — existing. Resolves base-service line descriptions.
- **`AddOnsService.getAddOnsByIds(ids)`** — **new, additive**. `AddOnsService` today exposes only an unfiltered list (its header documents the deliberate absence of a by-id read); this adds the batch-by-ids read, mirroring `ServicesService.getServicesByIds` exactly (`findBy({ id: In(ids) })`). Resolves add-on line descriptions. No other catalog change.
- **`CustomersService`** — not called at generation. `order.customerId` is copied directly and its integrity is enforced by `fk_invoice_customer`; the customer's existence was already validated when the order was received (#37 §4.1). Displaying an invoice reads the customer through the GraphQL `customer` resolve-field.

`InvoiceEntity` / `InvoiceLineEntity` may declare TypeORM `@ManyToOne` relations to `LaundryOrderEntity` / `CustomerEntity` as persistence metadata (the #37 precedent), but `BillingModule` MUST NOT register `LaundryOrderEntity` / `CustomerEntity` / `LaundryOrderLineEntity` on `TypeOrmModule.forFeature` / `NestjsQueryTypeOrmModule.forFeature` — their owning modules stay their sole registrants. `InvoiceLineEntity` declares **no** relation to any catalog entity.

Audit goes through the `AUDIT_LOGGER` port and `runAuditInTransaction`; `modules/billing` never touches `platform/audit`'s persistence.

### 4.2 Domain objects

**`Invoice`:**

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | UUID, generated, not client-settable |
| `invoiceNumber` | `string` | unique; `INV-{issueYear}-{NNNNNN}` (§3, §4.6); generated, not client-settable |
| `laundryOrderId` | `string` | required; references `LaundryOrder.id`; FK `ON DELETE RESTRICT`; **`UNIQUE`** — at most one invoice per order (§4.3); immutable after creation |
| `customerId` | `string` | required; copied from `order.customerId` at generation; FK → `customer_entity` `ON DELETE RESTRICT`; a reference, immutable after creation (§3) |
| `subtotalMinorUnits` | `number` | integer `>= 0`; `Σ InvoiceLine.amountMinorUnits`; frozen |
| `discountMinorUnits` | `number` | integer; `0 <= x <= subtotalMinorUnits`; **always `0` in this ticket** (§4.5); frozen |
| `totalMinorUnits` | `number` | integer `>= 0`; `subtotalMinorUnits - discountMinorUnits`; frozen |
| `amountPaidMinorUnits` | `number` | integer; `0 <= x <= totalMinorUnits`; **always `0` at generation** (§4.5); #39 drives it |
| `paymentStatus` | `InvoicePaymentStatus` | **always `UNPAID` at generation** (§4.5); #39 drives it; PG enum `invoice_payment_status_enum` |
| `paymentTerms` | `InvoicePaymentTerms` | required; supplied at generation; immutable; PG enum `invoice_payment_terms_enum` |
| `issueDate` | `Date` | captured at the start of `generateFromOrder`; frozen |
| `dueDate` | `Date \| null` | `issueDate` for `PAY_NOW`, else `null` (§4.5); frozen |
| `createdAt` | `Date` | `@CreateDateColumn` |
| `updatedAt` | `Date` | `@UpdateDateColumn` |

`amountDueMinorUnits` is **not** a column — it is `totalMinorUnits - amountPaidMinorUnits`, computed on read (§4.7). No foreign key or nullable id column for `Payment`, `Promotion`, `AppliedPromotion`, loyalty, or logistics — a future ticket that needs one adds it then.

**`InvoiceLine`:**

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | UUID, generated |
| `invoiceId` | `string` | required; FK → `invoice_entity`; `ON DELETE CASCADE` (a line has no meaning without its invoice) |
| `description` | `string` | the catalog `Service` / `AddOn` name, resolved and **frozen** at generation (§4.4). Add-on lines are suffixed ` (add-on)` to disambiguate in a flat list |
| `quantity` | `number` | integer; copied verbatim from the source `LaundryOrderLine.pricingSnapshot.quantity` (grams for `PER_KG`, item count for `PER_ITEM`, `1` for `FLAT` / `PER_SERVICE` — #37 §3) |
| `unit` | `PricingUnit` | copied from the source snapshot; PG enum `invoice_line_unit_enum` — a **module-local** type with the same four values, never catalog's `pricing_rule_entity_unit_enum` (#37 §5 precedent) |
| `rateMinorUnits` | `number` | integer; copied from the source snapshot's `rateMinorUnits` |
| `amountMinorUnits` | `number` | integer; copied from the source snapshot's `amountMinorUnits` (the fully-resolved line amount, minimum-charge floor already applied by #37 §4.5) |
| `createdAt` | `Date` | `@CreateDateColumn`; nested-connection default sort key |

`InvoiceLine` carries **no** `serviceId` / `addOnId` / `pricingRuleId` / `laundryOrderLineId`. Everything needed to display and audit the line is frozen in the row itself. The line does **not** copy `minimumChargeMinorUnits` / `minimumChargeApplied` from the source snapshot — `amountMinorUnits` is already the resolved figure and #38 has no operation that would re-derive it.

All money is integer minor units; **no floating-point column anywhere in either table** (issue #38 acceptance criterion).

### 4.3 Invoice-per-order cardinality and eligibility

**Cardinality.** An `Invoice` has exactly one originating `LaundryOrder`, and a `LaundryOrder` has **at most one** `Invoice`. This is enforced by a database `UNIQUE` constraint on `invoice_entity.laundryOrderId` (`uq_invoice_laundry_order`) — **the constraint, not an application pre-check, is the correctness mechanism** (the #37 §4.1 principle: the pre-check gives a clean error for the common case, the constraint closes the race). `generateFromOrder` also does an application pre-check for a clean `ConflictException`; if two calls race past the pre-check, the second `INSERT` fails on `uq_invoice_laundry_order` and the constraint-scoped unique-violation helper (Jobs precedent) translates it to `ConflictException` with the whole transaction rolled back — no partial invoice, no orphan lines, no audit record.

**Eligibility.** `generateFromOrder` requires:

1. `order.totalMinorUnits !== null` — the order has passed `PRICED` (#37 §4.2 makes this the authoritative signal; the value is `null` before `PRICED` and frozen after). A caller must not rely on merely observing a non-null number — the #37 status invariant is what makes it meaningful.
2. `order.status` is in the **ordinary-fulfilment range** and not an excluded exceptional state (M3-settled):
   - **Allowed:** `PRICED`, `AWAITING_PAYMENT`, `PAID`, `PROCESSING`, `READY`, `AWAITING_PICKUP`, `AWAITING_DELIVERY`, `COMPLETED` — i.e. every #37 status from `PRICED` through the success terminal `COMPLETED`, inclusive.
   - **Excluded:** `CANCELLED`, `REJECTED`, `LOST`, `DAMAGED`, `REFUNDED`. `CANCELLED` / `REJECTED` are pre-payment terminals — not a billable event. `LOST` / `DAMAGED` / `REFUNDED` are settlement states where the only document #38 can produce (`UNPAID`, full amount due) would misrepresent the real financial position (money collected and/or owed back); #39 owns settlement.
   - The rule is expressed as *"`PRICED` through `COMPLETED`, minus the excluded exceptional states"* rather than an allow-list of exact strings, so a future #37 ordinary-fulfilment status does not silently become billable (or silently blocked) — M4 encodes it against the #37 status ordering, and any #37 lifecycle change re-enters this spec.
   - Generation does **not** depend on the operational meaning of `PAID`: the #38 invoice is always created `UNPAID`, and reconciling already-collected money is #39's job (§5).
3. No `Invoice` already references `order.id`.
4. `order.lines` is non-empty. #37 §4.5 requires exactly one `baseServiceId` at `priceLaundryOrder`, so every priced order has at least the base-service line and this check can never fail in practice — it is stated as an explicit generation guard (`BadRequestException`) so an empty-line invoice (`subtotal = total = 0`, no `InvoiceLine` rows) is structurally impossible even if a future #37 change relaxed that rule.

A failed eligibility check throws `BadRequestException` (not priced / excluded status / no lines) or `ConflictException` (already invoiced) before any write.

### 4.4 Generation and the deliberate line copy

`generateFromOrder(command: GenerateInvoiceFromOrderCommand)` where `GenerateInvoiceFromOrderCommand = { actorId: string; laundryOrderId: string; paymentTerms: InvoicePaymentTerms }`:

1. Capture one `issueDate = new Date()` at the start of the command.
2. `order = await laundryOrdersService.getOrderForInvoicing(laundryOrderId)`; `NotFoundException` if `null`.
3. Eligibility checks (§4.3) — throw before opening the transaction.
4. Collect the distinct `serviceId`s and `addOnId`s across `order.lines`; `servicesById = ServicesService.getServicesByIds(...)`, `addOnsById = AddOnsService.getAddOnsByIds(...)`. **Every referenced id MUST resolve; if any does not, generation fails with `BadRequestException` before the write transaction opens** — no partial invoice, and no `InvoiceLine` ever enters an invoice with a missing description. In practice this cannot happen (the source `LaundryOrderLine` FKs are `ON DELETE RESTRICT`, #37 §4.10, so a referenced catalog row cannot have been deleted); the guard is stated so the contract does not rest on that and is robust to malformed or stale data.
5. For each `order.lines` entry, build an `InvoiceLine` payload by **copying** from the line's frozen `pricingSnapshot`:
   - `description` = `servicesById.get(line.serviceId).name` for a base-service line; `addOnsById.get(line.addOnId).name + ' (add-on)'` for an add-on line. This string is **frozen** — a later rename of the catalog row never changes it.
   - `quantity` = `snapshot.quantity`; `unit` = `snapshot.unit`; `rateMinorUnits` = `snapshot.rateMinorUnits`; `amountMinorUnits` = `snapshot.amountMinorUnits`. Verbatim copies — **no recomputation**, no call to `resolveEffectivePricing`, no read of `PricingRule`.
6. `{ subtotalMinorUnits, totalMinorUnits } = computeInvoiceTotals({ lineAmountsMinorUnits: [...], discountMinorUnits: 0 })` (§4.5).
7. `dueDate` = `issueDate` if `paymentTerms === PAY_NOW`, else `null`.
8. Inside `dataSource.transaction` + `runAuditInTransaction` (§4.6): draw `nextval('billing_invoice_number_seq')`, format `invoiceNumber`, insert the `Invoice` (`customerId` = `order.customerId`, `subtotalMinorUnits`, `discountMinorUnits: 0`, `totalMinorUnits`, `amountPaidMinorUnits: 0`, `paymentStatus: UNPAID`, `paymentTerms`, `issueDate`, `dueDate`), insert every `InvoiceLine`, emit audit `invoice.generated` (`entityType: 'invoice'`, `entityId: invoice.id`), return the re-read invoice.

**Why the copy is deliberate:** an invoice is a historical financial snapshot, so it must not derive any displayed value from a record that stays mutable after generation — not a `PricingRule`, not a catalog `Service` / `AddOn` row, not the still-operational `LaundryOrderLine`. Copying the resolved figures and freezing the catalog name as `description`, with no FK or id pointer to any of those, is what makes that guarantee hold. A secondary benefit — not a design driver — is that a future correction document (a damaged-item credit, a price dispute) could then be modelled without mutating the operational order line; #38 builds no such path.

After generation, an invoice's commercial snapshot — `invoiceNumber`, `laundryOrderId`, `customerId`, `subtotalMinorUnits`, `discountMinorUnits`, `totalMinorUnits`, `paymentTerms`, `issueDate`, `dueDate` — and every `InvoiceLine` field are immutable. `amountPaidMinorUnits` and `paymentStatus` are the only fields any later ticket (#39) may change; #38 writes them once (`0` / `UNPAID`) and has no operation that touches them again.

### 4.5 Monetary computation and invariants

**`computeInvoiceTotals`** — pure, deterministic, integer-only:

```
computeInvoiceTotals({
  lineAmountsMinorUnits: number[],   // each an integer >= 0
  discountMinorUnits: number,        // integer, 0 in #38
}): { subtotalMinorUnits: number; totalMinorUnits: number }
```

- `subtotalMinorUnits = lineAmountsMinorUnits.reduce((a, b) => a + b, 0)` — an exact integer sum (line amounts are already-resolved integers well inside `Number.MAX_SAFE_INTEGER`).
- Precondition: `0 <= discountMinorUnits <= subtotalMinorUnits`; violation throws (`RangeError` / `BadRequestException` at the call site). In #38 `discountMinorUnits` is always `0`, so this holds trivially; the guard is stated now for #40.
- `totalMinorUnits = subtotalMinorUnits - discountMinorUnits`.
- No rounding, no division, no floating point anywhere in this function — every input and output is an integer.

**`formatInvoiceNumber`** — pure:

```
formatInvoiceNumber(sequenceValue: number, issueYear: number): string
  // `INV-${issueYear}-${String(sequenceValue).padStart(6, '0')}`
```

- `issueYear` is the **Philippines business-local (`Asia/Manila`) calendar year** of `issueDate` (M3-settled, §3, §5) — **not** the UTC year. `issueDate` itself remains the UTC `timestamptz` instant; only this year component is converted. Around local midnight on 1 January the two disagree, and the invoice-numbering year follows the books, which are local. `formatInvoiceNumber` takes the year as an argument so the `Asia/Manila` conversion happens once, in the caller, and is independently testable; M4 chooses the conversion mechanism (`Intl.DateTimeFormat` with `timeZone: 'Asia/Manila'`, or a date library already in the tree).
- `issueYear` is presentation only. The sequence is **not** partitioned or reset by year; `INV-2027-000101` legitimately follows `INV-2026-000100`.
- Zero-padding is to 6 digits; a `sequenceValue` above `999999` simply renders more digits (no wrap, no error).

**Generation invariants** (each `Invoice` produced by #38):

- `subtotalMinorUnits >= 0` and equals `Σ InvoiceLine.amountMinorUnits`.
- `discountMinorUnits === 0`.
- `totalMinorUnits === subtotalMinorUnits`.
- `amountPaidMinorUnits === 0`.
- `amountDueMinorUnits` (derived) `=== totalMinorUnits`.
- `paymentStatus === UNPAID`.
- `dueDate === issueDate` when `paymentTerms === PAY_NOW`, else `dueDate === null`.
- every monetary field is an integer; no floating-point column exists.

**Application / domain invariant** (holds for #38, constrains #39 — **not** a database `CHECK` constraint in this ticket):

- `0 <= amountPaidMinorUnits <= totalMinorUnits`. Enforced at generation by writing `0` (trivially satisfied); no schema `CHECK` is added, matching the project's current convention of not putting money-range checks in the database. #39 owns preserving this as payments and refunds move `amountPaidMinorUnits`, and owns the relationship between `amountPaidMinorUnits` and `paymentStatus` (e.g. `amountPaid === total` implying `PAID`) — #38 asserts nothing about that pairing beyond its own `0` / `UNPAID` starting point.

### 4.6 Transaction, concurrency, and audit

`generateFromOrder`'s write phase:

```
return this.dataSource.transaction((manager) =>
  runAuditInTransaction(manager, async () => {
    // application pre-check: reject if an invoice already references this order
    const existing = await manager.findOneBy(InvoiceEntity, { laundryOrderId });
    if (existing) throw new ConflictException(...);

    const seq = await manager.query(`SELECT nextval('billing_invoice_number_seq') AS n`);
    const invoiceNumber = formatInvoiceNumber(Number(seq[0].n), issueDate);

    const invoice = manager.create(InvoiceEntity, { /* §4.4 step 8 */ });
    await manager.save(invoice);
    //   uq_invoice_laundry_order violation -> ConflictException (expected race, §4.3)
    //   uq_invoice_number    violation -> rethrow as-is (integrity failure, NOT a business conflict)

    for (const line of linePayloads) {
      await manager.save(manager.create(InvoiceLineEntity, { invoiceId: invoice.id, ...line }));
    }
    await this.auditLogger.log({ actorId, action: 'invoice.generated',
                                entityType: 'invoice', entityId: invoice.id });
    return manager.findOneByOrFail(InvoiceEntity, { id: invoice.id });
  }),
);
```

- **The `UNIQUE(laundryOrderId)` constraint is the concurrency guarantee, not the pre-check.** Two `generateFromOrder` calls racing on the same order: both may pass the pre-check; the first `save` commits; the second fails on `uq_invoice_laundry_order`, the constraint-scoped unique-violation helper (Jobs precedent) raises `ConflictException`, and `runAuditInTransaction` rolls the whole second transaction back — no invoice, no lines, no `invoice.generated` audit row. The sequence value drawn by the losing attempt is **burned** (a permanent gap) — expected, per §3.
- **A `uq_invoice_number` violation is a different thing** — the sequence is the sole generator, so a number collision is not an expected business outcome but a sign of a corrupted sequence or database state. It MUST NOT be translated to `ConflictException` (which the caller would read as "this order is already invoiced"); it propagates as-is (a 500-class integrity error) so the real problem is visible.
- Audit failure inside the transaction propagates and rolls the operation back (the `runAuditInTransaction` contract).
- The order row is **not** locked — `generateFromOrder` reads the order (through `getOrderForInvoicing`, outside the transaction) and never writes it. The order's own concurrency is #37's concern; billing takes nothing but a copy.

### 4.7 GraphQL surface

- **Read** (`InvoiceReadResolver`, nestjs-query `ReadResolver` + `Relatable`, the `LaundryOrderReadResolver` shape). **The read resolver, the nested `lines` connection, the `invoice(id)` query, and the `customer` / `laundryOrder` relation fields are all guarded by `AuthGuard` + `@Roles(...VIEW_ROLES)`** — the `guards` / `decorators` options on `ReadResolver`, `@OffsetConnection`, `@FilterableRelation`, and the hand-written `@Query`, exactly as `LaundryOrderReadResolver` does. There is no unauthenticated read path.
  - `invoices: InvoiceConnection!` — root offset Connection, `{ nodes, pageInfo, totalCount }`, `paging` default `{ limit: 20 }`, max 100, default sort `issueDate DESC, createdAt DESC, id ASC`.
  - `invoice(id: ID!): Invoice` — single, nullable, hand-written `@Query` on the mutation resolver class (the `LaundryOrderResolver.laundryOrder` / `one: { disabled: true }` precedent), `@UseGuards(AuthGuard)` + `@Roles(...VIEW_ROLES)`.
  - `Invoice.lines: InvoiceLineConnection!` — nested offset Connection, `{ nodes, pageInfo }` (no `totalCount`), `paging` default `{ limit: 20 }`, max 100, default sort `createdAt ASC, id ASC`.
- **Mutation** (`InvoiceMutationResolver`, a separate `@Resolver` class — the `LaundryOrderResolver` split): `generateInvoiceFromOrder(input: GenerateInvoiceFromOrderInput!): Invoice!`, `@UseGuards(AuthGuard)` + `@Roles(Role.FINANCE, Role.OWNER)`. **This is the only mutation the module adds.**
- **Types:** `InvoiceType` (all `Invoice` fields, plus a computed `amountDueMinorUnits: Int!` resolve-field = `total - amountPaid`); `InvoiceLineType` (all `InvoiceLine` fields, read-only); `registerEnumType(InvoicePaymentStatus, …)` and `registerEnumType(InvoicePaymentTerms, …)`; computed `customer: CustomerType!` and `laundryOrder: LaundryOrderType!` resolve-fields via batched DataLoaders (the `JobResolver.team` precedent), or `@FilterableRelation` if the entity relations suffice.
- **Input:** `GenerateInvoiceFromOrderInput { laundryOrderId: ID!, paymentTerms: InvoicePaymentTerms! }`. `paymentTerms` is a required GraphQL enum — an out-of-range value is rejected by GraphQL validation before reaching the service; the service does not defend against it. The service is responsible for the *semantic* mapping to `dueDate` (§4.5), not for enum validation.
- **VIEW roles:** reads use the full six-role set (`OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT, FINANCE, ANALYST`), matching every other module.
- **Allowlist regression:** `paginated-collections-allowlist.e2e-spec.ts` gains a `ROOT_CONNECTIONS` row (`invoices` / `InvoiceConnection` / `InvoiceSortFields` / `['issueDate','createdAt','id']`), a `NESTED_CONNECTIONS` row (`Invoice.lines` / `InvoiceLineSortFields` / `['createdAt','id']`), and the generated-CRUD / generic-mutation-name checks must still pass (no `createOneInvoice`, no `updateOneInvoice`, no `deleteOneInvoice`).

### 4.8 Validation invariants

- **Invoice-per-order** — `UNIQUE(laundryOrderId)` on `invoice_entity` (`uq_invoice_laundry_order`), plus an application pre-check for a clean `ConflictException` (§4.3, §4.6).
- **`invoiceNumber` uniqueness** — `UNIQUE(invoiceNumber)` (`uq_invoice_number`), defence-in-depth. A violation is treated as an integrity failure, not a business `ConflictException` (§4.6).
- **Eligibility** — `order.totalMinorUnits !== null` and `order.status ∉ excluded set` (§4.3), checked in the command before any write.
- **Monetary fields** — every `*MinorUnits` column is `integer`; the generation invariants of §4.5 hold for every produced invoice; `computeInvoiceTotals` enforces `0 <= discount <= subtotal`.
- **`paymentTerms` / `paymentStatus` / `unit` enums** — each a PostgreSQL `enum` type (the `BookingStatus` mechanism). `InvoicePaymentStatus` → `invoice_payment_status_enum`; `InvoicePaymentTerms` → `invoice_payment_terms_enum`; `InvoiceLine.unit` → module-local `invoice_line_unit_enum` (four `PricingUnit` values, **not** catalog's type).
- **FK policies** — `invoice.laundryOrderId` → `laundry_order_entity` `ON DELETE RESTRICT` **+ `UNIQUE`**; `invoice.customerId` → `customer_entity` `ON DELETE RESTRICT`; `invoice_line.invoiceId` → `invoice_entity` `ON DELETE CASCADE`. No FK from `invoice_line` to any catalog table.
- **Immutability post-generation** — #38 has no operation that mutates any `Invoice` or `InvoiceLine` field after creation. The commercial snapshot (§4.4) is immutable for all time; `amountPaidMinorUnits` / `paymentStatus` are immutable *within #38* but are the designated mutation surface for #39.
- **Authorization** — `generateInvoiceFromOrder` is reachable only by `FINANCE` or `OWNER`; every other authenticated role is forbidden. Reads follow the six-role VIEW set.

### 4.9 Migration

One additive migration, `…-CreateBillingInvoices.ts`. It **creates only billing-owned objects** — it never creates, alters, or drops anything belonging to `modules/laundry`, `modules/catalog`, or `modules/customers`.

**`up()` order:**

1. `CREATE SEQUENCE "billing_invoice_number_seq"` (default `START 1 INCREMENT 1`, no cycle).
2. `CREATE TYPE` `invoice_payment_status_enum` (`UNPAID`, `PARTIALLY_PAID`, `PAID`, `VOID`), `invoice_payment_terms_enum` (`PAY_NOW`, `PAY_ON_COMPLETION`, `PAY_ON_DELIVERY`), `invoice_line_unit_enum` (`PER_KG`, `PER_ITEM`, `FLAT`, `PER_SERVICE` — a separate module-local type; TypeORM's per-column enum generation produces exactly this, no cross-module coupling).
3. `invoice_entity` — `id uuid pk`, `invoiceNumber varchar not null`, `laundryOrderId uuid not null`, `customerId uuid not null`, `subtotalMinorUnits integer not null`, `discountMinorUnits integer not null`, `totalMinorUnits integer not null`, `amountPaidMinorUnits integer not null`, `paymentStatus invoice_payment_status_enum not null`, `paymentTerms invoice_payment_terms_enum not null`, `issueDate timestamptz not null`, `dueDate timestamptz null`, `createdAt`/`updatedAt timestamptz`. `UNIQUE(invoiceNumber)` (`uq_invoice_number`), `UNIQUE(laundryOrderId)` (`uq_invoice_laundry_order`). Index on `customerId`, on `paymentStatus`. FK `fk_invoice_laundry_order` → `laundry_order_entity` (`ON DELETE RESTRICT`), FK `fk_invoice_customer` → `customer_entity` (`ON DELETE RESTRICT`).
4. `invoice_line_entity` — `id uuid pk`, `invoiceId uuid not null` + FK `fk_invoice_line_invoice` → `invoice_entity` (`ON DELETE CASCADE`), `description varchar not null`, `quantity integer not null`, `unit invoice_line_unit_enum not null`, `rateMinorUnits integer not null`, `amountMinorUnits integer not null`, `createdAt timestamptz`. Index on `invoiceId`.

No composite `(issueDate, id)` / `(invoiceId, createdAt, id)` sort index — the #37 §4.10 precedent (bookings / jobs / laundry carry none; the default-sort ORDER BY runs unindexed; a composite index would cause permanent `migration:generate` drift). Any `migration:generate` proposal to touch a non-billing constraint (the documented cross-table drift from earlier hand-added constraints) is removed by hand, not executed.

**`down()` order** (dependency-safe, explicit): drop the two line FKs and the two invoice FKs → `DROP TABLE invoice_line_entity` → `DROP TABLE invoice_entity` → `DROP TYPE invoice_line_unit_enum` → `DROP TYPE invoice_payment_terms_enum` → `DROP TYPE invoice_payment_status_enum` → `DROP SEQUENCE billing_invoice_number_seq`.

No backfill — both tables are new.

### 4.10 Web — `/app/billing` and the laundry drawer section

**`/app/billing`** — one new route, built entirely from `packages/ui` primitives and the `/app/*` shell (the `/app/:path*` middleware matcher already covers it):

- **List** — `DataTable` of invoices: `invoiceNumber`, customer name (from the `customer` resolve-field), `totalMinorUnits` (`formatMinorUnits`), `amountDueMinorUnits` (`formatMinorUnits`), `paymentStatus` (`StatusBadge`; tones: `UNPAID` → neutral, `PARTIALLY_PAID` → warning, `PAID` → success, `VOID` → danger), `issueDate`. Offset pagination, `pageSize` 20, the `bookings/page.tsx` shape.
- **Detail** — `DetailDrawer` (`?detail=<id>`): header (`invoiceNumber`, link to the originating laundry order, `paymentTerms`, `issueDate`, `dueDate`), the amount block (`subtotalMinorUnits`, `discountMinorUnits`, `totalMinorUnits`, `amountPaidMinorUnits`, `amountDueMinorUnits`, `paymentStatus`), and the `lines` connection (`description`, `unit`, `quantity`, `rateMinorUnits`, `amountMinorUnits`).
- **Nav** — a "Billing" (or "Invoices") entry in the sidebar; placed in the existing "Operations" group unless a "Finance" grouping already fits the sidebar structure (M4 detail).
- **No generation form on this route** — the list/detail surface is read-only discovery. Generation happens from the laundry order.

**`/app/laundry` order detail drawer — additive "Invoice" section:**

- When the order is eligible (§4.3) and has no invoice: a "Generate invoice" control — a small form with a `paymentTerms` `<select>` — calling `generateInvoiceFromOrder`. Rendered only for a user whose role is `FINANCE` or `OWNER` (presentation mirror of §4.7; the server is authoritative).
- When an invoice exists: the `invoiceNumber`, `totalMinorUnits`, `paymentStatus`, and a link to `/app/billing?detail=<invoiceId>`.
- The client reads eligibility from the order's `status` / `totalMinorUnits` **for presentation only**; the server re-checks every rule.

**No print / PDF pipeline is introduced.** Browser printing of the `DetailDrawer` is the printable representation for #38.

Frontend smoke tests cover the billing list render, the detail drawer, and the generate-from-order action from the laundry drawer, at the depth of `bookings` / `jobs` / `laundry` page tests.

---

## 5. Rationale

- **A new `modules/billing`, not fields on `LaundryOrder` and not a shared `financials` module.** #37's own rationale applies directly: an invoice and an order share almost nothing structurally, and an invoice has its own identity, its own immutability lifecycle, and its own downstream dependents (#39 payments, #41 balances). Adding `subtotal` / `discount` / `total` / `paymentStatus` columns to the Accepted `LaundryOrder` aggregate would remodel #37 to carry document concerns it deliberately excluded. Bundling #38 + #39 into one `financials` module is premature — #39 has a distinct 1:N payment-event lifecycle with its own state machine; the module boundary is cleaner drawn now.
- **The invoice's commercial figures are a pure snapshot; the line copy is deliberate.** The ticket's central acceptance criterion is that changing `Service` / `AddOn` / `PricingRule` / `Promotion` after generation never alters an existing invoice's displayed values. The governing principle: *a historical financial snapshot must not derive any displayed value from a record that stays mutable after generation.* `InvoiceLine` copies the already-resolved figures out of the `LaundryOrderLine.pricingSnapshot` (which #37 already froze) and freezes the catalog *name* as `description` — with **no** foreign key or id pointer to any catalog or order-line row. `PricingRule` changes cannot reach the invoice because the invoice copied a resolved amount, not a rule reference; catalog renames cannot reach it because `description` is a frozen string. A future correction document (a damaged-item credit) that never has to mutate the operational order line is a *secondary benefit* of this shape, not a reason #38 chose it — #38 designs no correction path and no #39/future billing feature.
- **`amountDueMinorUnits` is derived, never stored.** `total - amountPaid` has one representation. Persisting it alongside `amountPaidMinorUnits` creates two facts that can drift once #39 starts moving `amountPaidMinorUnits`. The GraphQL type and every read consumer compute it.
- **`discountMinorUnits` is `0` and the generation operation takes no discount input.** #40 owns promotion computation and the authority model for who may set a discount. Exposing a caller-supplied `discountMinorUnits` now would put an unvalidated money input into the API before that authority exists; adding a `discountMinorUnits` column to `LaundryOrder` now would remodel the Accepted #37 aggregate for a concern it does not have yet. The `Invoice` schema carries the field (invoices need it), initialised to `0`; #40 wires the computation and may add its own carrier then.
- **The full `InvoicePaymentStatus` vocabulary is defined now; #38 only writes `UNPAID`.** #39 transitions `UNPAID → PARTIALLY_PAID → PAID` without a schema migration just to add enum values. `VOID` is defined for the eventual document lifecycle even though no #38 operation produces it — the state exists in the model before the workflow that reaches it.
- **`paymentTerms` is a required input; `dueDate` is derived, not supplied.** Payment terms are a business decision made at invoicing, so making them required avoids silently imposing a default credit policy. `PAY_NOW` has a deterministic due date (`issueDate`); `PAY_ON_COMPLETION` / `PAY_ON_DELIVERY` depend on lifecycle events that have not happened at generation, so a fabricated date would be wrong — `dueDate` is `null` for them. No net-N term is introduced. Deriving `dueDate` in the domain (rather than accepting it in the input) prevents contradictory requests like `PAY_NOW` with a future due date.
- **`invoiceNumber` from a dedicated PostgreSQL sequence, `INV-{YYYY}-{6-digit}`.** A sequence is the right primitive: unique and concurrency-safe with no application-level lock. Gaps are acceptable and expected — a rolled-back generation burns a value — and trying to make numbers gapless would force a single serialization point (a locked counter row) for a property #38 does not need. The year prefix is operationally useful for staff and customers; it is presentation only and the sequence never resets. A dedicated sequence (not a reused entity-id sequence) plus a `UNIQUE(invoiceNumber)` constraint. **A future maintainer must not "fix" the gaps into a counter table.**
- **One invoice per order, enforced by a `UNIQUE` constraint.** The database constraint — not the application pre-check — is the correctness mechanism for the race, exactly as #37 §4.1 frames the customer-existence check. The pre-check exists only for a clean `ConflictException` in the common case. No regeneration / void / reissue / edit in #38 — those need accounting semantics (what happens to a voided number, how a corrected invoice relates to the original) that this ticket does not define.
- **`customerId` copied as a stable association, not a customer-identity snapshot.** It is copied from the order so the invoice has a stable customer association independent of traversing `Invoice → LaundryOrder → Customer` (which #41 needs for balance queries). The customer's current name / contact / address stay a live read; #38 introduces no customer-identity snapshot on the invoice. That distinction may matter later if invoices must carry legally immutable party / address data — that would be a deliberate later addition, not something #38 half-does.
- **Eligibility is the ordinary-fulfilment range `PRICED … COMPLETED`, minus the exceptional states.** Generation must not depend on the operational meaning of `PAID` — a completed order is the canonical thing to bill (and the `PAY_ON_COMPLETION` path *requires* billing a completed order), so restricting generation to pre-payment states would wrongly couple the document to the payment workflow. But `LOST` / `DAMAGED` / `REFUNDED` are settlement situations where the only document #38 can emit (`UNPAID`, full amount due) actively misrepresents reality, and `CANCELLED` / `REJECTED` are non-events — those five are excluded. Expressing the rule as a status *range* against the #37 ordering (rather than a literal string list) means a future #37 ordinary-fulfilment status is handled predictably and any #37 lifecycle change re-enters this spec rather than silently shifting billing behavior.
- **The invoice-number year is `Asia/Manila`, not UTC.** The platform operates in one locale (₱, Philippines); the invoice-numbering year is an accounting-books concept, and the books are local. An issuance at 00:30 Manila on 1 January is a January invoice of the new year even though its UTC instant is 31 December. `issueDate` stays a UTC `timestamptz` (the correct storage for an instant); only the display year is converted, and `formatInvoiceNumber` takes the year as a parameter so that conversion is a single testable step.
- **`generateInvoiceFromOrder` gated to `FINANCE` or `OWNER`.** The ticket asks for `FINANCE` gating on invoice-mutating operations; `OWNER` is the standing super-role across every module. No wider set — creating a financial document is a finance operation, not a general operations one.
- **The additive `getOrderForInvoicing` read, not direct repository access.** #37 §4.1 establishes that cross-module reads go through the owning module's application service and that a database FK is not a module dependency. `getOrderForInvoicing` is a narrow read-only projection shaped for exactly this consumer; it adds no capability to mutate an order and changes no existing #37 contract. The alternative — billing querying `laundry_order_line_entity` directly — would be the first violation of the module-boundary rule the codebase has held since Phase 1.
- **`InvoiceLine.unit` is a module-local PostgreSQL enum.** The `PricingUnit` TypeScript enum is the shared contract; the database representation is each module's own, exactly as #37 §5 argued for `laundry_order_line_unit_enum` — reusing catalog's table-scoped generated type by name would couple billing's schema and `down()` to catalog internals.
- **No tax field.** The ticket says not to build tax logic and to add a field only if trivially additive. An unused `taxMinorUnits: 0` is a misleading contract — a consumer would reasonably assume tax is supported. When tax is real it arrives with its calculation and source.
- **The discovery report's absence is disclosed, not papered over** — the same discipline #36 and #37 followed.

---

## 6. Acceptance criteria (for this specification)

- The `Invoice` and `InvoiceLine` field lists (§4.2) are complete enough to write the entities and the migration without further design, including which fields are frozen copies, which is derived (`amountDueMinorUnits`), and which PostgreSQL enum / sequence backs each.
- The invoice-per-order rule (§4.3, §4.8) is unambiguous: the `UNIQUE(laundryOrderId)` constraint is named as the correctness mechanism, the application pre-check as a UX affordance, and the race outcome (second attempt → `ConflictException`, full rollback, burned sequence value) is specified.
- The eligibility rule (§4.3) is fully settled: `totalMinorUnits !== null`, `order.status` in `PRICED … COMPLETED` minus `{CANCELLED, REJECTED, LOST, DAMAGED, REFUNDED}`, non-empty `order.lines`, no existing invoice — with the status range expressed against the #37 ordering, not a brittle string allow-list, so a competent M4 encodes it without a policy choice.
- The line copy (§4.4) is precise: every `InvoiceLine` field is a verbatim copy of a `LaundryOrderLine.pricingSnapshot` field except `description`, which is the catalog name frozen at generation; no `InvoiceLine` holds any FK or id pointer to a catalog or order-line row; no amount is recomputed.
- `computeInvoiceTotals` and `formatInvoiceNumber` (§4.5) are specified precisely enough to unit-test without further design: the subtotal sum, the `0 <= discount <= subtotal` guard, `total = subtotal - discount`, integer-only throughout; the number format, 6-digit zero-pad, year-prefix-is-presentation-only, and no per-year reset.
- The generation invariants (§4.5) are enumerated: `subtotal >= 0`, `discount == 0`, `total == subtotal`, `amountPaid == 0`, `amountDue == total`, `paymentStatus == UNPAID`, `dueDate` per `paymentTerms`, all integers.
- The domain invariant `0 <= amountPaidMinorUnits <= totalMinorUnits` is stated as a constraint that #38 satisfies and #39 must preserve.
- The authorization rule (§4.7, §4.8) is stated consistently as **`FINANCE` or `OWNER`** everywhere it appears, and the authorization test covers all three cases: `FINANCE` allowed, `OWNER` allowed, any other authenticated role forbidden.
- The GraphQL surface (§4.7) matches the existing pagination / connection conventions exactly, verifiable against `paginated-collections-allowlist.e2e-spec.ts`, and adds no generated CRUD and exactly one mutation.
- The snapshot test is specified concretely as **two groups** (§4.4, §7): (1) after generation, mutating a referenced `Service` name, a referenced `AddOn` name, and a referenced `PricingRule` price changes **none** of `InvoiceLine.description` / `quantity` / `unit` / `rateMinorUnits` / `amountMinorUnits` / `subtotalMinorUnits` / `discountMinorUnits` / `totalMinorUnits` — the ticket's explicit historical-immutability requirement, with the two mechanisms named (frozen `description` string; copied resolved amount, no rule reference); (2) the generated invoice retains its `customerId`, `paymentTerms`, `issueDate`, and `dueDate` as generation snapshots — the entity creation contract.
- Zero-line invoices are structurally impossible (§4.3 point 4): the eligibility check requires a non-empty `order.lines`, and #37 §4.5 already guarantees a base-service line on every priced order.
- Unresolvable catalog id behavior is defined (§4.4 step 4): generation fails with `BadRequestException` before the write transaction; no `InvoiceLine` with a missing `description` is ever persisted.
- The two unique constraints have distinct failure semantics (§4.6, §4.8): `uq_invoice_laundry_order` → `ConflictException` (expected race); `uq_invoice_number` → propagated integrity error, never `ConflictException`.
- The `amountPaid <= total` relationship is stated as an application/domain invariant satisfied at generation, explicitly **not** a database `CHECK` in #38, with #39 owning its preservation and its pairing with `paymentStatus` (§4.5).
- Invoice reads are stated to be guarded by `AuthGuard` + `VIEW_ROLES` at every entry point — root connection, `invoice(id)`, nested `lines`, relation fields (§4.7).
- `InvoicePaymentStatus.VOID` is annotated as an invoice-lifecycle state (not a payment outcome) that #38 never produces (§3).
- The invoice-numbering year is settled as the `Asia/Manila` business-local calendar year of `issueDate` (§3, §4.5), with `issueDate` itself a UTC `timestamptz`; M4 chooses only the conversion mechanism.
- The migration (§4.9) is specified object-by-object with a dependency-safe `down()` and creates nothing outside `modules/billing`.
- No contradiction with the Accepted #36 / #37 / Bookings / Jobs specifications: `resolveEffectivePricing`, `PricingRuleEntity`, `LaundryOrder` / `LaundryOrderLine` contracts, `BookingStatus`, `JobStatus`, and catalog's `pricing_rule_entity_unit_enum` are all consumed unchanged; the only additive changes are `LaundryOrdersService.getOrderForInvoicing` and `AddOnsService.getAddOnsByIds`.

---

## 7. Tests expected (informative — M4 owns the plan)

- **Unit — `computeInvoiceTotals`:** subtotal is the exact integer sum of line amounts; `discount = 0` path; `total = subtotal - discount`; `0 <= discount <= subtotal` guard rejects an over-large discount; deterministic (same inputs → same output); no floating point.
- **Unit — `formatInvoiceNumber`:** `INV-2026-000042` for `(42, 2026)`; 6-digit zero-pad; `>999999` renders more digits without wrapping; `INV-2027-000101` for `(101, 2027)` (sequence value not reset per year).
- **Unit — `issueYear` conversion:** an `issueDate` instant of `2026-12-31T16:30:00Z` (which is `2027-01-01T00:30 Asia/Manila`) yields `issueYear === 2027`; an instant clearly mid-year yields that year. Tested wherever M4 places the conversion.
- **Unit — `InvoicesService.generateFromOrder`:**
  - **Snapshot immutability** — generate from a priced order (base service + at least one add-on); then rename the referenced `Service`, rename the referenced `AddOn`, and change the referenced `PricingRule`'s `priceMinorUnits`; re-read the invoice; every `InvoiceLine.description` / `quantity` / `unit` / `rateMinorUnits` / `amountMinorUnits` and `subtotalMinorUnits` / `discountMinorUnits` / `totalMinorUnits` are unchanged. (The `PricingRule` change cannot reach the invoice because the amount was copied, not re-resolved; the catalog renames cannot reach it because `description` is frozen.)
  - **Creation contract** — the generated invoice carries the `customerId` from the order, the `paymentTerms` from the input, an `issueDate`, and a `dueDate` consistent with the terms; these are set once and a re-read returns the same values.
  - **Eligibility** — rejects an order with `totalMinorUnits === null` (`BadRequestException`); rejects each excluded status (`CANCELLED`, `REJECTED`, `LOST`, `DAMAGED`, `REFUNDED`); accepts each allowed status (`PRICED` … `COMPLETED`); rejects an order with no lines.
  - **Unresolvable catalog id** — if `getServicesByIds` / `getAddOnsByIds` does not return a row for a referenced id (simulated), generation throws `BadRequestException` and creates no invoice.
  - **Regeneration** — a second `generateFromOrder` for an order that already has an invoice throws `ConflictException`; no second invoice row exists.
  - **RBAC** — allowed for `FINANCE`; allowed for `OWNER`; forbidden for `OPS_MANAGER` / `SCHEDULER` / `CUSTOMER_SUPPORT` / `ANALYST`.
  - **Terms → due date** — `PAY_NOW` → `dueDate === issueDate`; `PAY_ON_COMPLETION` → `dueDate === null`; `PAY_ON_DELIVERY` → `dueDate === null`.
- **e2e (real Postgres):**
  - **Golden path** — receive → weigh → price a laundry order; `generateInvoiceFromOrder`; assert `invoiceNumber` format, `subtotalMinorUnits` / `totalMinorUnits` / `amountPaidMinorUnits` / `amountDueMinorUnits`, `paymentStatus === UNPAID`, and one `InvoiceLine` per order line with the copied figures and the frozen description.
  - **Historical immutability (ticket AC)** — generate; then mutate catalog (`Service` / `AddOn` name) and pricing (`PricingRule`); re-read the invoice via GraphQL; all displayed values unchanged.
  - **Authorization** — a non-`FINANCE`, non-`OWNER` token is rejected by `generateInvoiceFromOrder`.
  - **Concurrent generation race** — two real connections call `generateInvoiceFromOrder` for the same order under `Promise.allSettled` (the `AdminsService.disable` shape): exactly one invoice exists; exactly one call succeeds; exactly one gets `ConflictException`; no orphan `InvoiceLine` rows and no `invoice.generated` audit event from the failed attempt; a sequence gap is acceptable.
  - **Allowlist regression** — `paginated-collections-allowlist.e2e-spec.ts` passes with the new root + nested connection rows and no generated-CRUD mutations for `Invoice`.
- **Frontend smoke** — `/app/billing` list renders; the detail drawer opens from `?detail=`; the "Generate invoice" action on the laundry order drawer creates an invoice and reflects it — at the depth of the `bookings` / `jobs` / `laundry` page tests.

---

## 8. Non-goals

- `Payment`, payment methods, partial payments, refunds, and any post-generation mutation of `amountPaidMinorUnits` / `paymentStatus` — #39.
- `Promotion`, `AppliedPromotion`, promo codes, discount computation, and any caller-supplied discount input — #40. `discountMinorUnits` is `0`.
- Tax of any kind — no field, no logic.
- Invoice correction, regeneration, voiding, reissue, editing, deletion; a credit-note document; the operation that produces `InvoicePaymentStatus.VOID`.
- Any field / column / relation / lifecycle change on `LaundryOrder` / `LaundryOrderLine`; any change to `Booking` / `Job` / `PricingRule` / catalog-enum contracts or `resolveEffectivePricing`'s signature. The only additive changes are `LaundryOrdersService.getOrderForInvoicing` and `AddOnsService.getAddOnsByIds`.
- Persisting `amountDueMinorUnits`; a composite sort index; a REST surface; customer-facing invoice access; a print / PDF pipeline; multi-currency; item / tag / bag-level line breakdown.
- Implementation sequencing beyond what §7 sketches — task decomposition, the TDD ordering, exact file paths, migration timestamp, resolver/service wiring, and the `Asia/Manila` conversion mechanism — belongs to M4, not this document.

---

## 9. Amendment #39 — payment recording

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-11-02 (M3), with the #39 specification. Maintainer acceptance based on self-review; no independent review; tests documented, not executed (see the #39 specification's M3 decision row). |
| **Date** | 2026-11-02 |
| **Tracking** | [#39](https://github.com/rexescario-dev/clensy-platform/issues/39) |
| **Kind** | Slice-local amendment of this architecture RFC. Not a second specification. |
| **Depends on** | This specification (Accepted 2026-09-06). [Laundry Invoice Payments & Refunds](2026-11-02-laundry-payments-design.md) (Accepted 2026-11-02, #39), which owns the payment ledger and the derivation; this section records only the delta to the invoice contract. |

### 9.1 What this amendment changes

1. **`InvoicePaymentStatus` (§3, §4.2, §4.9)** becomes `UNPAID | PARTIALLY_PAID | PAID | OVERPAID | REFUNDED | VOID`. `OVERPAID`: net paid exceeds `totalMinorUnits`. `REFUNDED`: net paid is zero after at least one refund. The PostgreSQL `invoice_payment_status_enum` gains both values. `VOID` keeps its name and its meaning. It is still not produced by any operation. **Ownership (replaces §3's "#39 owns the transitions among the first three"):** #39 owns every transition among `UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERPAID` and `REFUNDED`. `VOID` remains an invoice-lifecycle state, outside #39: no #39 operation enters or leaves it.
2. **The `amountPaidMinorUnits` invariant (§3, §4.2 table, §4.5, §6)** `0 <= amountPaidMinorUnits <= totalMinorUnits` is replaced by: `0 <= amountPaidMinorUnits <= 2147483647` (`MAX_MINOR_UNITS`, the column's PostgreSQL `integer` maximum), always equal to the invoice's net paid (completed payments minus completed refunds), as defined in the #39 specification §4.3–§4.4. A payment that would push net paid above the maximum is rejected (#39 §4.5 B7). It is still not a database `CHECK`.
3. **`amountDueMinorUnits` (§3, §4.7)** keeps its definition `totalMinorUnits − amountPaidMinorUnits`, and is **negative** when the invoice is `OVERPAID`. It is still derived, never stored, and not clamped.
4. **The derived pair's writer.** `amountPaidMinorUnits` and `paymentStatus` move only through billing's payment-write port, which is called only by the #39 payment commands, inside their transaction, under a row lock on the invoice (#39 §4.1, §4.6).
5. **Schema (§4.9).** `invoice_entity` gains `UNIQUE (id, "tenantId")` (`uq_invoice_id_tenant`) as the target of the payment table's composite foreign key.
6. **Web (§4.10).** The payment-status tone list gains `OVERPAID` → warning and `REFUNDED` → neutral. The `/app/billing` list and drawer show translated status labels instead of raw enums, and show a negative amount due as "Overpaid by ₱x" (#39 §4.10).

### 9.2 What it does not change

Generation (§4.3–§4.6), the immutable commercial snapshot, numbering, eligibility, the generation invariants (`amountPaid = 0`, `paymentStatus = UNPAID` at generation), the GraphQL read surface and its roles, and the `generateInvoiceFromOrder` mutation are all unchanged. Acceptance criteria in §6 other than the two bullets on the `amountPaidMinorUnits` invariant (the domain-invariant bullet and the `amountPaid <= total` bullet) are unaffected. Existing invoices need no backfill: with no payment rows, their `(0, UNPAID)` already satisfies the amended invariant.

**Role identifiers (informative, no change).** §4.7 and §4.10 name the pre-tenancy role `OWNER`. The Accepted [multi-tenant RFC](2026-09-23-multi-tenant-architecture-design.md) §4.3 already replaced it with `TENANT_OWNER` in every module role list, and the code on `main` uses `TENANT_OWNER`. This amendment does not restate those lists. It records only that #39 uses the platform identifiers.

### 9.3 Acceptance for this amendment

- M3 accepts it together with the #39 specification. Neither moves to Accepted without the other.

---

## 10. Amendment #222 — invoice voiding and replacement

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-09 (M3 round 2), together with the [#222 specification](2026-12-09-invoice-voiding-design.md), by the fresh independent reviewer's decision recorded in that specification's M3 decision row. Round 1 (2026-12-09) returned it for revision; F1 asked for this section's precedence clause and item 7, which revision 2 added. |
| **Date** | 2026-12-09 |
| **Tracking** | [#222](https://github.com/rexescario-dev/clensy-platform/issues/222) |
| **Kind** | Slice-local amendment of this architecture RFC. Not a second specification. |
| **Depends on** | This specification (Accepted 2026-09-06, with Amendment #39). [Invoice Voiding and Replacement](2026-12-09-invoice-voiding-design.md) (Draft, #222), which owns the void command, its rules and the web. This section records only the delta to the invoice contract. |

### 10.1 What this amendment changes

1. **Cardinality (§4.2 table, §4.3, §4.6, §4.8, §4.9, §6, §7).** "A `LaundryOrder` has at most one `Invoice`" becomes "at most one **active** (non-`VOID`) `Invoice`". `uq_invoice_laundry_order` (`UNIQUE (laundryOrderId)`) is replaced by the partial unique index `uq_invoice_active_laundry_order` on `("tenantId", "laundryOrderId") WHERE "paymentStatus" <> 'VOID'`. It is still the correctness mechanism; the application pre-check is still only a clean error.
2. **Eligibility check 3 (§3, §4.3)** "No `Invoice` already references `order.id`" becomes "no non-`VOID` `Invoice` references `order.id`". Checks 1, 2 and 4 are unchanged, so an order in an excluded status is never re-invoiced.
3. **`VOID` is now produced** (§2, §3, §8, Amendment #39 §9.1 item 1), only by the #222 `voidInvoice` command, only when net paid is zero, and it is terminal. No operation leaves `VOID`.
4. **New fields (§4.2).** `voidedAt`, `voidedByStaffId` and `voidReason` are written once by `voidInvoice`. `replacesInvoiceId` is written once at generation, set by the server, and joins the immutable commercial snapshot (§4.4). Their constraints are in #222 §4.8.
5. **Writers of `invoice_entity` (§4.4, Amendment #39 §9.1 item 4).** Besides generation and the #39 payment port, a billing-owned void port writes `paymentStatus = VOID` and the three void fields, under the #39 invoice lock.
6. **Web (§4.10).** The laundry order section shows the active invoice, void invoices and replacement links, and offers the void action (#222 §4.10).
7. **Remainder sentences this amendment supersedes.** Where any of the following still say one invoice per order, no regeneration, or no voiding, items 1–6 govern:
   - §1 thesis: "generated **once**", and the `UNIQUE` constraint as the one-invoice mechanism. An invoice is still generated once; an order may now have a replacement after a void.
   - §2 out of scope: "regeneration, voiding, reissue" (and the §2 Tests bullet's "regeneration `Conflict`"). Voiding and replacement after a void are now in scope (#222). Regeneration while an active invoice exists is still a `Conflict`. Correction, editing, deletion and credit notes stay out of scope.
   - §3 "Generation": "There is no 'regeneration'". A replacement is a new generation for an order whose invoices are all void, never a regeneration of an existing invoice.
   - §3 `InvoicePaymentStatus`: "the operation that produces `VOID` is a later ticket". It is #222.
   - §4.6 concurrency bullet and code sketch: `UNIQUE(laundryOrderId)` / `uq_invoice_laundry_order` become `uq_invoice_active_laundry_order`, plus `uq_invoice_replaces_invoice` (#222 §4.6 guarantee 4). The "burned sequence value" describes the global sequence that #87 superseded; the per-tenant counter rolls back with the losing transaction.
   - §5 rationale "One invoice per order, enforced by a `UNIQUE` constraint": it now reads one **active** invoice per order, enforced by the partial unique index; the reasoning (the constraint, not the pre-check, closes the race) is unchanged.
   - §6 acceptance bullets on the invoice-per-order rule and on `uq_invoice_laundry_order`'s failure semantics: they apply to `uq_invoice_active_laundry_order` and `uq_invoice_replaces_invoice`.
   - §8 non-goals: "regeneration, voiding, reissue" and "the operation that produces `InvoicePaymentStatus.VOID`" are no longer non-goals, as stated for §2 above.

### 10.2 What it does not change

The commercial snapshot of an existing invoice, numbering (numbers are never reused; a replacement draws a new one), the line copy, the generation invariants (`amountPaid = 0`, `UNPAID`), the roles and input of `generateInvoiceFromOrder`, and the read surface's roles. Amendment #39 is unchanged. Acceptance criteria in §6 are unaffected except where they state one invoice per order, which item 1 above replaces. Existing invoices need no backfill.

### 10.3 Acceptance for this amendment

- M3 accepts it together with the #222 specification. Neither moves to Accepted without the other.

## 11. Amendment #42 — logistics fee lines

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-11, together with the [#42 specification](2026-12-11-laundry-logistics-design.md) and Amendment #42 to the [laundry orders lifecycle spec](2026-09-06-laundry-orders-lifecycle-design.md#10-amendment-42--collection-intake-and-logistics-coupling). The M3 record is in the #42 specification's header. |
| **Date** | 2026-12-11 |
| **Tracking** | [#42](https://github.com/rexescario-dev/clensy-platform/issues/42) |
| **Kind** | Slice-local amendment of this architecture RFC. Not a second specification. |
| **Depends on** | This specification (Accepted, with Amendments #39 and #222). [Laundry collection & return delivery logistics](2026-12-11-laundry-logistics-design.md) (Accepted, #42), which owns legs, fees and the fee lock. This section records only the delta to the invoice contract. |

### 11.1 What this amendment changes

1. **Line kind** (§4.2). `InvoiceLine` gains `kind`: `ORDER_LINE | COLLECTION_FEE | RETURN_DELIVERY_FEE`, persisted as `invoice_line_kind_enum`, `NOT NULL DEFAULT 'ORDER_LINE'`. Existing lines are `ORDER_LINE`. A partial unique index on `("invoiceId", kind) WHERE kind <> 'ORDER_LINE'` allows at most one line of each fee kind per invoice.
2. **Line copy** (§4.4). After copying the order's lines, generation reads the order's logistics fees through the logistics read contract and copies each fee above zero as one line: `kind` by direction, `description` `"Collection"` or `"Return delivery"`, `quantity 1`, `unit FLAT`, `rateMinorUnits = amountMinorUnits = fee`. A zero fee adds no line. The fee is frozen on the invoice line like any other line.
3. **Totals** (§4.5). `subtotalMinorUnits` and `totalMinorUnits` include fee lines. `computeInvoiceTotals` is unchanged. The invoice total may now exceed the order's `totalMinorUnits`, which stays the sum of the order's priced lines.
4. **Order lock at generation** (§4.6). Inside its transaction, generation locks the laundry order row before reading fees, so it serializes with a fee change (#42 §4.8).
5. **Eligibility** (§3, §4.3). `AWAITING_COLLECTION` is added to the statuses that can never be invoiced. It is also unpriced, so check 1 already refuses it.
6. **Replacement** (Amendment #222). A replacement invoice copies the order's current fees, which may differ from the void invoice's only if a fee was changed after the void.
7. **Generation runs inside its transaction** (§4.4, §4.6). Today the order read, eligibility, catalog name resolution and totals run before the write transaction opens. They now all run inside it, after the order lock: read the order, check eligibility, check that no active invoice exists, resolve catalog names, read the fees, build the lines, compute the totals, then write. The #222 rule that the replacement predecessor is looked up after the in-transaction active-invoice check, never before it, still holds. Every refusal (not found, ineligible, active invoice exists, unresolvable catalog id, which is still `400`) is thrown inside the transaction, which rolls back. Nothing is written, and no invoice number is consumed because the per-tenant counter rolls back with it (#222). The error types and messages are unchanged.
8. **Line order** (§4.7, and the paginated-collections allowlist). The `Invoice.lines` default sort becomes `kind ASC, createdAt ASC, id ASC`. Postgres sorts an enum by declaration order, so the order is `ORDER_LINE`, `COLLECTION_FEE`, `RETURN_DELIVERY_FEE`. `kind` becomes a `@FilterableField` on `InvoiceLineType`: in nestjs-query the `InvoiceLineSortFields` enum is built only from filterable fields (the `createdAt` precedent in `invoice-line.type.ts`), so `kind` is both sortable and filterable. The allowlist becomes `['createdAt', 'id', 'kind']`. A client-supplied sort replaces the default, as it does today; the web sends no sort. Filtering lines by `kind` is read-only and under the existing read roles.
9. **Remainder sentences this amendment supersedes.** Where any of the following still say what is listed, items 1–8 govern:
    - §1 thesis: invoice lines are copied from "each `LaundryOrderLine`" only, and "no structural coupling to … logistics (#42)". Lines now also come from logistics fees, read through a contract. The invoice holds no leg id.
    - §4.2: `InvoiceLine` as a copy of a `LaundryOrderLine` only.
    - §8 non-goals: logistics charges.
    - §4.2 `InvoiceLine` fields and §4.10 migration: the `kind` column and the partial unique index are added (item 1).
    - §4.4 step 4, and the matching §6 bullet: an unresolvable catalog id fails "before the write transaction opens". It now fails inside the transaction, which rolls back with nothing written (item 7).
    - §4.6: the pre-transaction reads and the absence of an order lock at generation (items 4 and 7).
    - §4.7: the `Invoice.lines` default sort `createdAt ASC, id ASC`, `InvoiceLineSortFields` `['createdAt', 'id']`, and the line filter fields; `kind` joins both (item 8).
10. **Invoice-total ceiling** (M9 clarification, owner-authorized 2026-12-11; M7 finding M1, #42 plan deviation D10). `subtotalMinorUnits` and `totalMinorUnits` are 32-bit integer columns, so the largest supported invoice total is 2,147,483,647 minor units (₱21,474,836.47).
    - **The check.** Generation computes the totals as item 3 says, and `computeInvoiceTotals` is unchanged. Then, inside the transaction and after the order lock and the fee read, it refuses when the subtotal or the total exceeds that maximum, with `BadRequestException("Invoice total exceeds the maximum of ₱21,474,836.47")` (400). A total of exactly ₱21,474,836.47 is accepted; one minor unit more is refused.
    - **No side effects.** The refusal comes before the invoice number is allocated and before any invoice, invoice line or audit row is written. The transaction rolls back, so no number is consumed. After a fee is lowered, generation for the same order succeeds.
    - **What the user sees.** The invoice card's alert reads "The invoice total would exceed the maximum of ₱21,474,836.47. Lower a fee and try again." Every other generation failure keeps the existing generic message.
    - **Before #42's remediation**, such a total failed as a database error (a 500) and also rolled back.

### 11.2 What it does not change

The commercial snapshot of an existing invoice, numbering, the generation invariants (`amountPaid = 0`, `UNPAID`), the roles and input of `generateInvoiceFromOrder`, the read roles, payment recording (#39) and voiding (#222). Existing invoices are not changed and get no fee lines.

### 11.3 Acceptance for this amendment

- M3 accepts it together with the #42 specification and Amendment #42 to the lifecycle spec.
