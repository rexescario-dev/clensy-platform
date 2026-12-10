# Laundry Orders & Operational Lifecycle — Specification

| Field | Value |
| --- | --- |
| **Status** | Accepted — 2026-09-06. [Amendment #164](#8-amendment-164--focused-order-workspace) Accepted — 2026-10-10; where §8.4 replaces a sentence in §§1–7, §8.4 governs. [Amendment #182](#9-amendment-182--customer-search-by-name-phone-and-email) Accepted — 2026-12-10; it adds to §8.4.4’s intake customer selection (§9.5). [Amendment #42](#10-amendment-42--collection-intake-and-logistics-coupling) **Draft** — 2026-12-11 (collection intake, `AWAITING_COLLECTION`, logistics-driven transitions); the remainder stays Accepted. Once Amendment #42 is Accepted, where §10 replaces a sentence in §§1–9, §10 governs. |
| **Kind** | Architecture RFC (product behavior/contracts for this slice, not a process specification) |
| **Date** | 2026-09-06 |
| **Tracking** | [#37](https://github.com/rexescario-dev/clensy-platform/issues/37) — milestone M11 (Laundry Orders & Lifecycle); first ticket of the Laundry epic after the #36 prerequisite |
| **Depends on (informative)** | [Laundry Architecture & Catalog Foundation](2026-09-06-laundry-catalog-foundation-design.md) (Accepted) — `PricingRulesService.resolveEffectivePricing(target, asOf)` is consumed directly as a stable injected-service call; `PricingUnit` (`PER_KG \| PER_ITEM \| FLAT \| PER_SERVICE`), the integer-minor-units money convention, and the integer-grams weight convention are all reused verbatim. This specification defines the first `minimumChargeMinorUnits` *calculation* semantics — #36 §4.2/§4.7/§5 explicitly deferred them to this ticket. [Bookings](2026-08-22-bookings-design.md) (Accepted) — `BookingPricingSnapshotEmbeddable`'s `@Column(() => …, { prefix: false })` embedded-value pattern and the "snapshot frozen at creation, never re-read" discipline are copied for `LaundryOrderLine`; `BookingStatus`'s Postgres-`enum` column mechanism is reused. [Jobs & Checklists](2026-08-27-jobs-checklists-design.md) (Accepted) — the `dataSource.transaction` + `runAuditInTransaction` write pattern, the nestjs-query `ReadResolver` / separate `@Resolver` mutation-class split, the nested-offset-connection shape (`Checklist.items`), and the constraint-scoped unique-violation → `ConflictException` helper are all reused. [Admin Foundation](2026-08-14-admin-foundation-design.md) (Accepted) — `AuthGuard`, `@Roles()`, `@CurrentUser()`, `AuditLogger` port + `runAuditInTransaction`, consumed as-is. [Customers & Properties](2026-08-15-customers-properties-design.md) (Accepted) — `CustomersService.getCustomer` read contract; `CustomerEntity` reused as the order's only party reference. [Dashboard UX Foundation](2026-08-17-dashboard-ux-foundation-design.md) (Accepted) — `packages/ui` primitives (`DataTable`, `DetailDrawer`, `StatusBadge`, `FormDialog`, `ConfirmDialog`, `PageHeader`), the `/app/*` shell, the `?detail=` drawer convention, and the `/app/:path*` middleware matcher, consumed as-is. [Paginated nestjs-query GraphQL collections](2026-08-28-paginated-graphql-collections-design.md) (Accepted) — the root-Connection (`totalCount`, default 20, max 100) / nested-offset-connection (no `totalCount`) contract and the `paginated-collections-allowlist.e2e-spec.ts` regression pattern. |
| **Governing process** | [Standardized Agent Workflows](../../workflows/specs/agent-workflow-design.md) — stage M2 |
| **Source-material note** | Issue #37 (and #38–#45) cite a "Laundry Module Discovery report, §7/§8/§15/§19" as an architecture reference. That document does not exist as a retrievable artifact — it is absent from the repository (all branches, full history, deleted files, stashes), the ContextForge runtime tree, the GitHub wiki (never created), gists, and issue comments. Per the developer's instruction, this specification is reconstructed from the #37 ticket body, the Accepted #36 specification, and existing repository patterns; every lifecycle edge not literally present in the ticket text was resolved interactively with the project owner during M2 brainstorming (recorded as ratified decisions in §4.3 and §5). #36 followed the same interactive-resolution pattern for the same reason. |
| **Revision note** | M3 round 1 (reviewer: project owner) returned the draft for four required corrections plus six precision items, not a redesign. Required: (1) `PAID → CANCELLED` removed — since `CANCELLED` is terminal it created a paid order with no path to `REFUNDED`, contradicting `REFUNDED`'s reason for existing; cancellation is now reachable only before payment is recorded, and every `PAID` order retains a path to `REFUNDED` (§4.3, §4.4, §5). (2) `minimumChargeMinorUnits` is now frozen into the per-line pricing snapshot, so a historical line is fully self-contained and re-derivable without reading `PricingRule` (§4.2, §4.5, §4.7, §4.10); `pricingRuleId` is demoted to a soft traceability pointer with no foreign key. (3) The snapshot's `quantity` is stated explicitly to store the canonical input in the unit's integer representation — grams for `PER_KG` — with the `÷1000` kilogram conversion confined to the amount calculation so no fractional value is ever persisted (§3, §4.2, §4.5). (4) The web action set is defined as `matrix-legal ∩ order-local branch predicate (fulfillmentType) ∩ actor RBAC`, with the server authoritative (§4.9). Precision items folded in: `WEIGHED → REJECTED`'s business meaning stated (§4.3 n.6); `REFUNDED` explicitly does not imply `LOST`/`DAMAGED` (§4.3 n.8a); the pre-transaction `getCustomer` read reframed as an error-shape choice with the FK as the correctness mechanism (§4.1); the `unit` Postgres enum is module-local (`laundry_order_line_unit_enum`), not a reuse of catalog's TypeORM-generated `pricing_rule_entity_unit_enum` (§4.10, §5); the concurrency acceptance test now requires a competing-valid-target race as the load-bearing case (§4.6, §6); `fulfillmentType` clarified as *return* fulfillment, not intake logistics (§3, §4.2). |
| **M3 decision** | **Accepted** — 2026-09-06. M3 round 1's four required corrections and six precision items all verified present and consistent across the matrix (§4.3), the verb table (§4.4), pricing (§4.5), validation (§4.8), the migration (§4.10), and rationale (§5) — not merely asserted. Round 2 raised one final verification item — the `baseQuantity` × `unit` interaction — resolved by adding §4.5 step 3a: one quantity-resolution rule applied identically to the base-service line and every add-on line, keyed on the *resolved* `PricingRule.unit`, where `PER_KG` always prices on `order.weightGrams` and a supplied quantity there is silently ignored (not rejected, because the client cannot know the resolved unit in advance), `PER_ITEM` uses the caller's quantity, `FLAT`/`PER_SERVICE` use `1`, and the stored snapshot `quantity` is always the canonical value the amount was computed from. No remaining design blocker; no further design fork. Ready for M4 Implementation Planning. |
| **Amendment #164** | **Accepted** — 2026-10-10 (M3). Tracking [#164](https://github.com/rexescario-dev/clensy-platform/issues/164), parent [#154](https://github.com/rexescario-dev/clensy-platform/issues/154). Slice-local; does not replace this specification. The owner explicitly **confirmed** §8.4.1 (`weightGrams` ≥ 1) and §8.4.2 (frozen line `description`, with approval to plan an additive migration that backfills existing rows). §8.4.3 was revised before merge to keep the Accepted repeated-add-on behavior. M3 precision items folded in: §8.4.2 now states the backfill rule and `not null` for every row; the §2, §4.2, §4.4, §4.8 and §4.9 cross-references point at §8.4. No remaining design blocker. Ready for M4. |
| **Amendment #182** | **Accepted** — 2026-12-10 (M3). Tracking [#182](https://github.com/rexescario-dev/clensy-platform/issues/182), parent [#154](https://github.com/rexescario-dev/clensy-platform/issues/154). Slice-local; amends §8.4.4’s intake customer selection only (§9). M3 round 1 (independent reviewer, 2026-12-10) returned it for one blocking finding, addressed in §9.5.3. M3 round 2 (same reviewer, 2026-12-10): **accepted on design**, with no blocking findings. The owner **confirmed all ten §9.11 author calls without changes** on 2026-12-10. No remaining design blocker. Ready for M4. |

---

## 1. Primary question & thesis

**Question:** The codebase has no laundry-domain aggregate. Intake, weighing, service/add-on selection, operational progress (received → completed), and exceptional outcomes have nowhere to live. Neither `BookingStatus` nor `JobStatus` enforces valid transitions — any status value is accepted unconditionally today. A laundry lifecycle has meaningfully more states and branches and cannot inherit that gap. What does `LaundryOrder` look like as the central operational aggregate, how is its status lifecycle made a *checked* contract (the first in this codebase), and how does each order line capture an immutable price resolved from #36's effective-dated pricing?

**Thesis:** A new `modules/laundry` follows the existing domain → application → infrastructure → presentation layering. `LaundryOrder` is a **customer-only** aggregate (`customerId` required, no `propertyId`) owning intake through completion; `LaundryOrderLine` is one row per priced service or add-on, each embedding an immutable `LaundryOrderLinePricingSnapshot` modeled directly on `BookingPricingSnapshotEmbeddable`. The order moves through a **15-state lifecycle whose every legal edge is defined by an explicit transition matrix (§4.3)** — the single executable contract owned by `LaundryOrderStatusTransitionPolicy` (`canTransition` / `assertTransition`). The public GraphQL surface exposes **one verb-specific mutation per meaningful operation** (`weighLaundryOrder`, `priceLaundryOrder`, `startLaundryProcessing`, …, `cancelLaundryOrder`, `refundLaundryOrder`) — never a generic `transitionLaundryOrderStatus`; every mutation that changes `status` calls `assertTransition(current, target)` immediately before the write. Line pricing is resolved exactly once, at `priceLaundryOrder`, via `PricingRulesService.resolveEffectivePricing` with a single captured `asOf` timestamp, and frozen — the same discipline as `Booking.pricingSnapshot`. Every write goes through `dataSource.transaction` + `runAuditInTransaction` with verb-specific `laundry_order.<verb>` audit actions, and re-reads the order row under a pessimistic write lock so concurrent transitions serialize deterministically. `LaundryOrder` has **no structural coupling** to `Invoice`, `Payment`, `Promotion`, `Delivery`, or `Loyalty` — those are #38–#45.

---

## 2. Scope

### In scope (normative)

- **`modules/laundry`** — a new module in `apps/api/src/modules/laundry`, following the domain / application / infrastructure / presentation layering every other module uses. It imports `CustomersModule` and `CatalogModule` for their exported application services, and `AuditModule`; it never imports another module's entities or repositories (Phase 1 Design §2.6, reaffirmed by Bookings §4.2 and #36).
- **Domain (plain TS, no framework):** `LaundryOrder`, `LaundryOrderLine`, `LaundryOrderLinePricingSnapshot`; the `LaundryOrderStatus` (15 values) and `LaundryFulfillmentType` (2 values) enums; `LaundryOrderStatusTransitionPolicy` and its transition matrix (§4.3); a pure `computeLaundryLineAmount` pricing function with a named integer-safe half-up rounding helper (§4.5).
- **Application:** `LaundryOrdersService` with one command per verb operation (§4.4) — intake, record weight, resolve line pricing, and every status transition — each enforcing the transition matrix through the policy before any status write, inside a transaction, with audit.
- **Infrastructure:** `LaundryOrderEntity`, `LaundryOrderLineEntity` (with the embedded `LaundryOrderLinePricingSnapshotEmbeddable`, `prefix: false`), a Postgres `enum` type per enum, an FK to `customer_entity` (`ON DELETE RESTRICT`), a `CHECK` enforcing one-of-`serviceId`/`addOnId` per line, and one additive migration creating both tables (no backfill — new tables).
- **Presentation (GraphQL only):** a nestjs-query `ReadResolver` exposing `laundryOrders` as a root offset Connection (`totalCount`, default 20, max 100) and `laundryOrder(id)` as a single query; a nested `LaundryOrder.lines` offset Connection (no `totalCount`); a separate `@Resolver` mutation class holding the verb mutations (§4.4); `LaundryOrderType`, `LaundryOrderLineType`, `LaundryOrderLinePricingSnapshotType`, the input types, and `registerEnumType` for both enums; additions to `paginated-collections-allowlist.e2e-spec.ts` (root connection, nested connection, sort fields).
- **Web** (superseded in part by Amendment #164 §8.4.4: detail moves to `/app/laundry/[id]`, intake gets a searchable customer picker): `/app/laundry` — order list (`DataTable` + `StatusBadge`), order detail (`DetailDrawer` showing lines, per-line snapshot, and order total), an intake form (`FormDialog`: customer select + fulfillment type), and per-order action controls that offer exactly the transitions legal from the order's current status (destructive/financial ones behind `ConfirmDialog`). A nav entry under the existing "Operations" group. Built only from existing `packages/ui` primitives — no new list/detail component.
- **Tests:** unit (the transition policy — every illegal edge rejected, every legal edge allowed; `computeLaundryLineAmount` — weight × rate, minimum-charge floor, rounding); e2e against real Postgres (intake → priced golden path; a concurrent status-transition race); frontend list/detail smoke coverage consistent with existing module depth.

### Out of scope (normative)

- `Invoice`, `InvoiceLine`, `Payment`, `Promotion`/discount, `Delivery`/logistics, `Loyalty`/history aggregate — #38–#45. `LaundryOrder` carries the operational payment/fulfillment *states* it needs for its own lifecycle (§4.3) but creates no financial or logistics record and holds no foreign key to any of those future aggregates.
- Item-, tag-, or bag-level tracking of individual garments — a named extension point, not built.
- A `propertyId` on `LaundryOrder` — the order is customer-only (§4.2, §5). Reusing `PropertyEntity` for a laundry address is explicitly rejected (consistent with #42's own framing).
- Re-pricing, snapshot mutation, or any recomputation of a `LaundryOrderLine` after it is created — there is no operation that changes a line's price (§4.5).
- A generic `transitionLaundryOrderStatus(orderId, toStatus)` mutation on the public GraphQL schema — the transition policy may be invoked by an internal service method, but the API exposes only verb-specific mutations (§4.4, §5).
- A REST surface for laundry — GraphQL only (issue #37). The Bookings REST controller is not a precedent to follow here; it exists only as that slice's REST-vs-GraphQL comparison artifact.
- Any change to `BookingStatus`, `JobStatus`, `Booking`/`Job` transition semantics (there are none), `PricingRuleEntity`, `getActivePricing`, `resolveEffectivePricing`'s signature or behavior, or the legacy `active` pricing mechanism.
- Any mechanism that promotes a future-scheduled `PricingRule` into effect — `resolveEffectivePricing` already resolves by date (#36 §5).
- Multi-currency — `*MinorUnits` remain raw integers in the single implicit operating currency (Catalog §5, #36 §2).
- A laundry-vs-cleaning categorization flag on `Service`/`AddOn` — which catalog rows are "laundry" is implicit in which rows an order references (#36 §2, §5).
- Weighing modeled as anything other than one order-level integer-grams value (§4.2, §4.5).

---

## 3. Terminology

- **`LaundryOrder`** — the `modules/laundry` aggregate representing one customer drop-off: who the customer is, how the finished laundry will be **returned** to them (`fulfillmentType`), its measured weight, its priced lines, its lifecycle status, and its frozen total.
- **`LaundryOrderLine`** — one row per priced item on an order: exactly one of a base `Service` (via `serviceId`) or an `AddOn` (via `addOnId`), plus an embedded immutable pricing snapshot. Mirrors `PricingRule`'s own one-of-two-targets shape.
- **Base-service line** — the single `LaundryOrderLine` whose `serviceId` is set. Every priced order has exactly one.
- **Add-on line** — a `LaundryOrderLine` whose `addOnId` is set. An order has zero or more.
- **Pricing snapshot** — a `LaundryOrderLine`-owned value object (`{ rateMinorUnits, unit, quantity, amountMinorUnits, minimumChargeMinorUnits, minimumChargeApplied, pricingRuleId }`) captured once when the line is created and never recomputed — the same guarantee as `Booking.pricingSnapshot`. Self-contained: every number needed to re-derive and audit the line's price is frozen here, so no read of `PricingRule` is ever required (`pricingRuleId` is a soft pointer for traceability, not a data dependency). Not an independently addressable entity.
- **`quantity` (snapshot field)** — the canonical priced input, stored in the pricing unit's **integer** representation: for `PER_KG`, the order's `weightGrams` (grams, *not* fractional kilograms); for `PER_ITEM`, the item count; `1` for `FLAT`/`PER_SERVICE`. The gram→kilogram (`÷1000`) conversion for `PER_KG` lives only inside the amount calculation (§4.5) — it is never persisted.
- **Effective-dated resolution** — #36's `PricingRulesService.resolveEffectivePricing(target, asOf)`: the one `PricingRule` row for a `Service`/`AddOn` whose `[effectiveFrom, effectiveTo)` interval covers `asOf`, or `null`.
- **`asOf`** — the single timestamp captured at the start of the `priceLaundryOrder` command and used for every line's `resolveEffectivePricing` call in that command. One notion of "now" per pricing operation (mirrors #36's `operationNow`).
- **Transition matrix** — the total function `LaundryOrderStatus → Set<LaundryOrderStatus>` in §4.3 defining every legal status edge. The executable contract for `LaundryOrderStatusTransitionPolicy`, its table-driven tests, the mutation tests, and the concurrency test.
- **`LaundryOrderStatusTransitionPolicy`** — the single domain object that owns the matrix. `canTransition(from, to): boolean`; `assertTransition(from, to): void` (throws `BadRequestException` on an illegal edge). No status write anywhere happens without `assertTransition` first.
- **Status transition** vs **state-preserving operation** — a *transition* changes `LaundryOrder.status` and must pass `assertTransition`. A *state-preserving operation* (a re-weigh of an already-`WEIGHED`, not-yet-`PRICED` order) runs through the same service/transaction/audit boundary but does not change `status` and does not consult the policy. The matrix contains no self-edges.
- **`fulfillmentType`** — `PICKUP | DELIVERY`, chosen at intake, immutable. Describes how the **finished** laundry is returned to the customer (they collect it, or it is delivered back), *not* how the order is first received — in this ticket an order is always an in-person drop-off. Selects which branch (`AWAITING_PICKUP` vs `AWAITING_DELIVERY`) is legal out of `READY`. Delivery *logistics* (routes, legs, addresses) are #42; this field only records the customer's stated return preference.
- **Exceptional exit** — a transition to `REJECTED`, `CANCELLED`, `LOST`, `DAMAGED`, or `REFUNDED`. Each is an explicit matrix edge with defined source states — never generic error handling.
- **Fully terminal state** — no outbound matrix edge: `CANCELLED`, `REJECTED`, `REFUNDED`.
- **Success terminal state** — `COMPLETED`: the order was fulfilled; its only outbound edge is the post-hoc `→ REFUNDED` (a later dispute).
- **Semi-terminal state** — `LOST` and `DAMAGED`: the operational incident is terminal, but a single financial-resolution edge to `REFUNDED` remains.
- **Minimum-charge floor** — `minimumChargeMinorUnits`, read from the resolved `PricingRule` and **frozen into the line snapshot**, applied to the line's computed amount **after rounding** (§4.5). `minimumChargeApplied` records whether the floor determined the final amount.

---

## 4. Domain and behavioral contracts

### 4.1 Module placement and cross-module rules

`modules/laundry` follows the established layering. `LaundryOrdersService` (application) reads other modules only through their exported application services:

- `CustomersService.getCustomer(id)` — existence check for the order's `customerId` at intake. Runs **before** the transaction opens (it takes no `EntityManager`), exactly as `BookingsService` does. This pre-transaction read exists for application-level validation and a clean `NotFoundException`; it is **not** the correctness mechanism. Referential integrity is enforced independently by `fk_laundry_order_customer` — if the customer were deleted between the check and the insert, the insert fails on the foreign key and the transaction rolls back. The read closes the common case with a good error message; the FK closes the race.
- `PricingRulesService.resolveEffectivePricing(target, asOf)` — called once per line during `priceLaundryOrder` (§4.5). Also a pre-transaction read (it takes no `EntityManager`); the effective interval that covers a fixed `asOf` cannot change between resolution and the line insert. The resolved rule's values are copied into the immutable line snapshot (§4.2, §4.5), so the line stays correct even if the `PricingRule` row is later changed or removed — there is no foreign key from a line to `pricing_rule_entity` (§4.8, §4.10).

**A database foreign key is not an application-module dependency.** `modules/laundry` owns the scalar `customerId` / `serviceId` / `addOnId` values and depends on the referenced module's *application service* for application-level validation — never on its entity or repository. `LaundryOrderEntity` / `LaundryOrderLineEntity` may declare TypeORM `@ManyToOne` relations to `CustomerEntity` / `ServiceEntity` / `AddOnEntity` as persistence metadata (the Bookings/nestjs-query precedent), but `LaundryModule` MUST NOT register any of those foreign entities on `TypeOrmModule.forFeature` / `NestjsQueryTypeOrmModule.forFeature` — their owning modules stay their sole registrants. Application and command code writes the scalar id, never the relation.

Audit goes through the `AUDIT_LOGGER` port and `runAuditInTransaction`; `modules/laundry` never touches `platform/audit`'s persistence.

### 4.2 Domain objects

**`LaundryOrder`:**

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | UUID, generated, not client-settable |
| `customerId` | `string` | required; references `Customer.id`; FK `ON DELETE RESTRICT`; immutable after creation |
| `fulfillmentType` | `LaundryFulfillmentType` (`PICKUP \| DELIVERY`) | required; set at intake; immutable; describes how the **finished** laundry is returned to the customer (not intake logistics — §3); selects the `READY` branch (§4.3) |
| `status` | `LaundryOrderStatus` | starts at `RECEIVED`; only ever changed through a §4.3 transition |
| `weightGrams` | `number \| null` | `null` until the order is weighed; thereafter an integer ≥ 1 (Amendment #164 §8.4.1; originally “non-negative, 0 permitted”). Locked once the order is `PRICED` |
| `totalMinorUnits` | `number \| null` | `null` until `PRICED`; then the frozen sum of every line's `amountMinorUnits` (§4.5). Never recomputed |
| `createdAt` | `Date` | `@CreateDateColumn` |
| `updatedAt` | `Date` | `@UpdateDateColumn` |

No `propertyId`. No foreign key or nullable id column for `Invoice`, `Payment`, `Promotion`, `Delivery`, or `Loyalty` — a future ticket that needs one adds it then.

**`LaundryOrderLine`:**

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | UUID, generated |
| `laundryOrderId` | `string` | required; FK → `laundry_order_entity`; `ON DELETE CASCADE` (a line has no meaning without its order) |
| `serviceId` | `string \| null` | FK → `service_entity`, `ON DELETE RESTRICT`; exactly one of `serviceId`/`addOnId` non-null (`CHECK (num_nonnulls("serviceId","addOnId") = 1)`, §4.8) |
| `addOnId` | `string \| null` | FK → `add_on_entity`, `ON DELETE RESTRICT` |
| `pricingSnapshot` | `LaundryOrderLinePricingSnapshot` | embedded, immutable (below) |
| `createdAt` | `Date` | `@CreateDateColumn`; nested-connection default sort key |

**`LaundryOrderLinePricingSnapshot`** (plain interface in domain; `LaundryOrderLinePricingSnapshotEmbeddable` with `@Column(() => …, { prefix: false })` and explicit `pricingSnapshot…`-prefixed column names in infrastructure, exactly the `BookingPricingSnapshotEmbeddable` pattern):

| Field | Type | Notes |
| --- | --- | --- |
| `rateMinorUnits` | `number` | integer. The resolved `PricingRule.priceMinorUnits` — copied, never re-read |
| `unit` | `PricingUnit` | the resolved rule's unit. Persisted via a module-local Postgres enum, `laundry_order_line_unit_enum` (§4.10) — the `PricingUnit` *TypeScript* enum is shared from catalog's domain, but the DB type is not catalog's |
| `quantity` | `number` | integer, in the unit's canonical representation: the order's `weightGrams` for a `PER_KG` line; the caller-supplied item count for `PER_ITEM`; `1` for `FLAT`/`PER_SERVICE`. The `÷1000` kg conversion is confined to the amount calculation (§4.5) — a fractional value is never stored here |
| `amountMinorUnits` | `number` | integer, computed once (§4.5) |
| `minimumChargeMinorUnits` | `number \| null` | integer floor, copied verbatim from the resolved rule at pricing time; `null` when the rule carried none. Frozen — makes the snapshot self-contained: given `rateMinorUnits`, `quantity`, `unit`, and this value, `amountMinorUnits` and `minimumChargeApplied` are fully re-derivable with no read of `PricingRule` |
| `minimumChargeApplied` | `boolean` | `true` iff the minimum-charge floor determined `amountMinorUnits` (`raw < minimumChargeMinorUnits`) |
| `pricingRuleId` | `string \| null` | a **soft** traceability pointer to the `PricingRule.id` that priced this line — a plain `uuid` column with **no foreign key** (§4.8, §4.10). Nullable in the schema (a future manual-override path may price with no rule); always populated by this ticket's `priceLaundryOrder`. The snapshot, not the rule, is authoritative for what was charged — the pointer may dangle if the rule is ever removed, and that does not affect the line |

All money is integer minor units; weight is integer grams; **no floating-point column anywhere in either table** (issue #37 acceptance criterion; #45 will add a guard).

### 4.3 The status lifecycle and transition matrix

**`LaundryOrderStatus`** (Postgres `enum`, SCREAMING_SNAKE — the `BookingStatus`/`JobStatus` precedent):

`RECEIVED`, `WEIGHED`, `PRICED`, `AWAITING_PAYMENT`, `PAID`, `PROCESSING`, `READY`, `AWAITING_PICKUP`, `AWAITING_DELIVERY`, `COMPLETED`, `CANCELLED`, `REJECTED`, `LOST`, `DAMAGED`, `REFUNDED`

**`LaundryFulfillmentType`** (Postgres `enum`): `PICKUP`, `DELIVERY`.

**Complete transition matrix** — this table is the contract. `LaundryOrderStatusTransitionPolicy` is a direct, literal encoding of it; any edge not listed is illegal and `assertTransition` rejects it.

| From \\ legal `to` |
| --- |
| **`RECEIVED`** → `WEIGHED`, `REJECTED`, `CANCELLED` |
| **`WEIGHED`** → `PRICED`, `REJECTED`, `CANCELLED` |
| **`PRICED`** → `AWAITING_PAYMENT`, `PAID`, `CANCELLED` |
| **`AWAITING_PAYMENT`** → `PAID`, `CANCELLED` |
| **`PAID`** → `PROCESSING`, `REFUNDED` |
| **`PROCESSING`** → `READY`, `LOST`, `DAMAGED`, `REFUNDED` |
| **`READY`** → `AWAITING_PICKUP`, `AWAITING_DELIVERY`, `LOST`, `DAMAGED`, `REFUNDED` |
| **`AWAITING_PICKUP`** → `COMPLETED`, `LOST`, `DAMAGED`, `REFUNDED` |
| **`AWAITING_DELIVERY`** → `COMPLETED`, `LOST`, `DAMAGED`, `REFUNDED` |
| **`COMPLETED`** → `REFUNDED` |
| **`LOST`** → `REFUNDED` |
| **`DAMAGED`** → `REFUNDED` |
| **`CANCELLED`** → *(none — terminal)* |
| **`REJECTED`** → *(none — terminal)* |
| **`REFUNDED`** → *(none — terminal)* |

Notes that are part of the contract:

1. **Creation.** `receiveLaundryOrder` creates the order at `RECEIVED`. There is no prior state, so no `assertTransition` call — the `BookingStatus.PENDING`-at-create precedent.
2. **Branch constraint out of `READY`.** Both `READY → AWAITING_PICKUP` and `READY → AWAITING_DELIVERY` are matrix-legal, but the verb command additionally enforces `order.fulfillmentType` (§4.4): `markLaundryOrderAwaitingPickup` requires `PICKUP`, `markLaundryOrderAwaitingDelivery` requires `DELIVERY`. The matrix governs status legality; the command governs which branch this order may take.
3. **Prepaid gate.** `PROCESSING` is reachable only from `PAID`. There is no work-before-payment path in this ticket.
4. **Payment branches.** `PRICED → AWAITING_PAYMENT` (payment requested/deferred) and `PRICED → PAID` (paid immediately at drop-off) are both intentional. `AWAITING_PAYMENT → PAID` completes a deferred payment.
5. **`CANCELLED` is legal only *before payment is recorded*** — from `RECEIVED`, `WEIGHED`, `PRICED`, `AWAITING_PAYMENT`. It is **not** legal from `PAID`: once money has been collected, an order that is called off resolves through `REFUNDED`, not `CANCELLED`. This keeps `CANCELLED` unambiguously "called off before any money changed hands," and guarantees every `PAID` order still has a lifecycle path to `REFUNDED` (an earlier draft allowed `PAID → CANCELLED`, which — `CANCELLED` being terminal — stranded collected money with no resolution edge).
6. **`REJECTED`** is legal only at intake and weighing (`RECEIVED`, `WEIGHED`). Its business meaning: *the shop declines to proceed with the order before pricing* — including after weighing, during an intake inspection that reveals the order can't be taken on (unsuitable items, contamination, etc.). `REJECTED` = **refused at intake**; `CANCELLED` = **accepted, then called off before payment**. The two are not interchangeable, and both are pre-payment terminal outcomes.
7. **`LOST`** is legal from `PROCESSING` onward (the shop is actively handling garments). **`DAMAGED`** likewise. Both are semi-terminal: the only edge out is `→ REFUNDED`.
8. **`REFUNDED`** is legal from every state in which money has been collected: `PAID`, `PROCESSING`, `READY`, `AWAITING_PICKUP`, `AWAITING_DELIVERY`, `COMPLETED`, `LOST`, `DAMAGED`. It is terminal. `CANCELLED` (an order called off, pre-payment) and `REFUNDED` (money returned, post-payment) are disjoint outcomes.
   8a. **`REFUNDED` is *financial* resolution and does not imply an operational incident.** Reaching `REFUNDED` directly from `PAID`/`PROCESSING`/`READY`/`AWAITING_*`/`COMPLETED` is a normal path — a refund does **not** require a prior `LOST` or `DAMAGED`, and an implementer must not treat refunds as something that only follows an exceptional state.
9. **No self-edges.** The matrix contains no `X → X`. A re-weigh of a `WEIGHED` order is a state-preserving operation (§4.4), not a transition.
10. **Total function.** Every one of the 15 statuses is a key in the policy map (`CANCELLED`/`REJECTED`/`REFUNDED` map to the empty set; `COMPLETED`/`LOST`/`DAMAGED` map to `{REFUNDED}`), so `canTransition` never throws on an unknown key.

**Lifecycle invariants that follow mechanically from the matrix** (state these in the spec; do not re-derive them in code — they are properties of the table above):

- **Every order that reaches `PAID` has a lifecycle path to `REFUNDED`**, regardless of subsequent operational outcome (`PROCESSING`, `READY`, `AWAITING_*`, `COMPLETED`, `LOST`, `DAMAGED` all have a `→ REFUNDED` edge).
- **No order is ever both paid and cancelled** — `CANCELLED` is unreachable from `PAID` and every later state.
- **`CANCELLED` and `REJECTED` are pre-payment terminal outcomes; `REFUNDED` is the post-payment financial terminal outcome; `COMPLETED` is the successful terminal outcome (with a single post-hoc `→ REFUNDED` edge for a later dispute).**

**`LaundryOrderStatusTransitionPolicy` API:**

```
canTransition(from: LaundryOrderStatus, to: LaundryOrderStatus): boolean
assertTransition(from: LaundryOrderStatus, to: LaundryOrderStatus): void
  // throws BadRequestException(
  //   `Laundry order cannot transition from ${from} to ${to}`)
```

**Load-bearing invariant:** *Every code path that changes `LaundryOrder.status` — service method, resolver, seed, or test helper — MUST call `assertTransition(currentStatus, targetStatus)` immediately before applying the change, on the status value it just read inside the same transaction.* State-preserving operations that do not change `status` are exempt (they have nothing to assert).

### 4.4 Verb operations

Each row is one application command and one GraphQL mutation. All follow the §4.6 transaction/lock/audit pattern. `actorId` is always present (GraphQL-only surface, all mutations behind `AuthGuard`).

| Mutation | Command effect | Extra precondition | RBAC (proposed) | Audit action |
| --- | --- | --- | --- | --- |
| `receiveLaundryOrder(input)` | create order at `RECEIVED`; capture `customerId`, `fulfillmentType` | `CustomersService.getCustomer` must resolve | OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT | `laundry_order.received` |
| `weighLaundryOrder(input)` | if `RECEIVED`: transition `→ WEIGHED` and set `weightGrams`. If already `WEIGHED`: **state-preserving** — update `weightGrams` only, no transition | status ∈ {`RECEIVED`, `WEIGHED`}; `weightGrams` an integer ≥ 1 (Amendment #164 §8.4.1) | OWNER, OPS_MANAGER, SCHEDULER | `laundry_order.weighed` |
| `priceLaundryOrder(input)` | create every `LaundryOrderLine` with a frozen snapshot (§4.5); set `totalMinorUnits`; transition `WEIGHED → PRICED` | status = `WEIGHED`; exactly one `baseServiceId`; each target resolves via `resolveEffectivePricing` (else `BadRequestException`, full rollback) | OWNER, OPS_MANAGER, SCHEDULER | `laundry_order.priced` |
| `markLaundryOrderAwaitingPayment(input)` | transition `PRICED → AWAITING_PAYMENT` | — | OWNER, OPS_MANAGER, FINANCE, CUSTOMER_SUPPORT | `laundry_order.awaiting_payment` |
| `markLaundryOrderPaid(input)` | transition `PRICED \| AWAITING_PAYMENT → PAID` | — | OWNER, OPS_MANAGER, FINANCE, CUSTOMER_SUPPORT | `laundry_order.paid` |
| `startLaundryProcessing(input)` | transition `PAID → PROCESSING` | — | OWNER, OPS_MANAGER, SCHEDULER | `laundry_order.processing_started` |
| `markLaundryOrderReady(input)` | transition `PROCESSING → READY` | — | OWNER, OPS_MANAGER, SCHEDULER | `laundry_order.ready` |
| `markLaundryOrderAwaitingPickup(input)` | transition `READY → AWAITING_PICKUP` | `order.fulfillmentType = PICKUP` (else `BadRequestException`) | OWNER, OPS_MANAGER, SCHEDULER | `laundry_order.awaiting_pickup` |
| `markLaundryOrderAwaitingDelivery(input)` | transition `READY → AWAITING_DELIVERY` | `order.fulfillmentType = DELIVERY` | OWNER, OPS_MANAGER, SCHEDULER | `laundry_order.awaiting_delivery` |
| `completeLaundryOrder(input)` | transition `AWAITING_PICKUP \| AWAITING_DELIVERY → COMPLETED` | — | OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT | `laundry_order.completed` |
| `cancelLaundryOrder(input)` | transition `{RECEIVED, WEIGHED, PRICED, AWAITING_PAYMENT} → CANCELLED` (not legal from `PAID` — §4.3 n.5) | — | OWNER, OPS_MANAGER, CUSTOMER_SUPPORT | `laundry_order.cancelled` |
| `rejectLaundryOrder(input)` | transition `{RECEIVED, WEIGHED} → REJECTED` | — | OWNER, OPS_MANAGER | `laundry_order.rejected` |
| `markLaundryOrderLost(input)` | transition `{PROCESSING, READY, AWAITING_PICKUP, AWAITING_DELIVERY} → LOST` | — | OWNER, OPS_MANAGER | `laundry_order.lost` |
| `markLaundryOrderDamaged(input)` | transition `{PROCESSING, READY, AWAITING_PICKUP, AWAITING_DELIVERY} → DAMAGED` | — | OWNER, OPS_MANAGER | `laundry_order.damaged` |
| `refundLaundryOrder(input)` | transition `{PAID, PROCESSING, READY, AWAITING_PICKUP, AWAITING_DELIVERY, COMPLETED, LOST, DAMAGED} → REFUNDED` | — | OWNER, OPS_MANAGER, FINANCE | `laundry_order.refunded` |

`entityType` for every audit event is `laundry_order`; `entityId` is the order id; actions follow the `entity.verb` convention. The verb-specific action strings **supersede** the ticket's illustrative `laundry_order.status_changed` — an audit trail of business operations, not undifferentiated status writes.

The generic transition (`policy.assertTransition` + status write) is factored into one private `LaundryOrdersService` helper that every status-changing command calls; only that helper writes `status`. It is not exposed as a mutation.

The per-mutation RBAC sets above are a **proposal for M3 to ratify or adjust** — the role list is `OWNER, OPS_MANAGER, SCHEDULER, CUSTOMER_SUPPORT, FINANCE, ANALYST` (`ANALYST` read-only). Reads use the full six-role `VIEW_ROLES` set, matching every other module.

### 4.5 Pricing computation

`priceLaundryOrder` (status `WEIGHED` → `PRICED`) is the only operation that creates lines, and it runs exactly once per order:

1. Capture one `asOf = new Date()` at the start of the command.
2. Validate (shape only): exactly one `baseServiceId`, optional `baseQuantity`; each add-on input has an `addOnId` and optional `quantity`; every supplied quantity is an integer `≥ 1`; `order.weightGrams` is set. How each quantity is actually applied is step 3a.
3. For the base service and each add-on, call `resolveEffectivePricing({ serviceId } | { addOnId }, asOf)`. If any returns `null`, throw `BadRequestException(\`No effective price for …\`)` — the whole command rolls back, no line is created.

3a. **Per-line quantity resolution — one rule, applied identically to the base-service line and every add-on line.** The `unit` on the *resolved* `PricingRule` (never anything the client declares) decides which quantity a line is priced on:

| Resolved `unit` | Line `quantity` used and stored | The caller's `baseQuantity` / add-on `quantity` |
| --- | --- | --- |
| `PER_KG` | `order.weightGrams` (integer grams) — **always**; a supplied quantity **never** overrides it | ignored |
| `PER_ITEM` | the caller's `baseQuantity` (for the base line) or that add-on's `quantity` (for an add-on line); `1` if omitted | used |
| `FLAT` / `PER_SERVICE` | `1` | ignored |

A supplied quantity that ends up ignored is **not an error** — the client cannot know a target's resolved unit in advance (pricing is effective-dated and resolved server-side), so `priceLaundryOrder` silently disregards a `baseQuantity` on a `PER_KG` base service rather than rejecting the call. The only quantity validation is shape: any supplied value must be an integer `≥ 1` (§4.8). The snapshot's `quantity` is always the value in the "used and stored" column above — the canonical quantity the amount was actually computed from, never the raw client input when that differs.

4. For each resolved rule, compute the line via the pure function:

```
computeLaundryLineAmount({
  unit, rateMinorUnits, quantity, minimumChargeMinorUnits,
}): { amountMinorUnits: number; minimumChargeApplied: boolean }
```

- `quantity` fed in is the value resolved in step 3a — `order.weightGrams` (integer grams) for `PER_KG`, the caller's item count for `PER_ITEM`, `1` for `FLAT`/`PER_SERVICE` — and it is stored on the snapshot verbatim.
- `raw`:
  - `PER_KG` → `divideRoundHalfUp(quantity * rateMinorUnits, 1000)` — `quantity` is grams, so this is `grams × rate ÷ 1000`, i.e. kilograms × rate. This is the **only** branch that rounds; `quantity * rateMinorUnits` is an exact integer well inside `Number.MAX_SAFE_INTEGER` for any realistic input (≈ 10⁵ g × 10⁷ ≈ 10¹²). The `÷1000` happens **here only** — `quantity` on the stored snapshot stays the integer gram value.
  - `PER_ITEM` → `quantity * rateMinorUnits` (exact integer, no rounding).
  - `FLAT` / `PER_SERVICE` → `rateMinorUnits` (exact integer, no rounding).
- `floor = minimumChargeMinorUnits ?? 0`.
- `amountMinorUnits = Math.max(raw, floor)`.
- `minimumChargeApplied = raw < floor`.

`divideRoundHalfUp(numerator, denominator)` is a named, unit-tested integer-safe helper — half-up on the fractional part, for non-negative inputs. `Math.round` is **not** used as the monetary abstraction even where it would coincide: the business rule (half-up, then floor) is named and independently testable. An implementer must not "simplify" this to `quantity = weightGrams / 1000` — that would persist a fractional `quantity` and violate the integer-only schema (§4.2).

5. Insert every `LaundryOrderLine` with its frozen snapshot `{ rateMinorUnits, unit, quantity, amountMinorUnits, minimumChargeMinorUnits, minimumChargeApplied, pricingRuleId }` — `minimumChargeMinorUnits` copied verbatim from the resolved rule (or `null`), so the line is re-derivable without `PricingRule`.
6. Set `order.totalMinorUnits = Σ line.amountMinorUnits` — stored and frozen; a historical order retains exactly what was calculated. Never a resolver-computed sum.
7. Transition `WEIGHED → PRICED` (through the §4.3 helper) and emit `laundry_order.priced`.

After `PRICED`, `weightGrams`, every line, and `totalMinorUnits` are immutable. Correcting a mispriced order means cancelling it (legal from `PRICED`, before payment) and receiving a new one; after payment the correction path is `REFUNDED` (§4.3).

### 4.6 Transaction, concurrency, and audit

Every command:

```
return this.dataSource.transaction((manager) =>
  runAuditInTransaction(manager, async () => {
    const order = await manager.findOne(LaundryOrderEntity, {
      where: { id },
      lock: { mode: 'pessimistic_write' },   // SELECT … FOR UPDATE
    });
    if (!order) throw new NotFoundException(...);
    // verb-specific precondition checks
    this.policy.assertTransition(order.status, targetStatus);  // status-changing verbs only
    await manager.update(LaundryOrderEntity, { id }, { status: targetStatus, /* … */ });
    await this.auditLogger.log({ actorId, action: 'laundry_order.<verb>',
                                entityType: 'laundry_order', entityId: id });
    return manager.findOneByOrFail(LaundryOrderEntity, { id });
  }),
);
```

The `pessimistic_write` lock is the concurrency mechanism: two mutations racing on the same order serialize on the row lock; the loser re-reads the winner's committed `status` and its `assertTransition` rejects if that status no longer permits the edge. The required **concurrent status-transition race** e2e (two real Postgres connections, `Promise.allSettled`, the `AdminsService.disable` race test as the shape) must cover **two cases**:

1. **Competing valid targets (load-bearing).** From one starting row at `PAID`, `T1` attempts `PAID → PROCESSING` and `T2` attempts `PAID → REFUNDED` — both individually legal. Assert: exactly one transaction commits; the order's final status is exactly that transaction's target; exactly one corresponding audit event exists; the loser fails with the transition-policy `BadRequestException` (its re-read sees a status from which its target is no longer legal).
2. **Same target.** Both transactions attempt `PAID → PROCESSING`. Assert: one commits, the loser's re-read sees `PROCESSING` and `assertTransition(PROCESSING, PROCESSING)` rejects (no self-edge); the order ends in `PROCESSING` with exactly one audit event.

Audit failures inside the transaction propagate and roll back the whole operation (the `runAuditInTransaction` contract).

### 4.7 GraphQL surface

- **Read** (`LaundryOrderReadResolver`, nestjs-query `ReadResolver` + `Relatable`, the `JobReadResolver` shape):
  - `laundryOrders: LaundryOrderConnection!` — root offset Connection, `{ nodes, pageInfo, totalCount }`, `paging` default `{ limit: 20 }`, max 100, default sort `createdAt DESC, id ASC`.
  - `laundryOrder(id: ID!): LaundryOrder` — single, nullable (the `job`/`customer` precedent).
  - `LaundryOrder.lines: LaundryOrderLineConnection!` — nested offset Connection, `{ nodes, pageInfo }` (no `totalCount`), `paging` default `{ limit: 20 }`, max 100, default sort `createdAt ASC, id ASC` (creation order).
- **Mutations** (`LaundryOrderMutationResolver`, a separate `@Resolver` class — the `JobResolver` split): the 15 verbs in §4.4, each `@UseGuards(AuthGuard)` + `@Roles(...)`, taking a single `input` and returning `LaundryOrderType`.
- **Types:** `LaundryOrderType`, `LaundryOrderLineType`, `LaundryOrderLinePricingSnapshotType` (all seven snapshot fields — `rateMinorUnits`, `unit`, `quantity`, `amountMinorUnits`, `minimumChargeMinorUnits`, `minimumChargeApplied`, `pricingRuleId` — exposed read-only); computed `customer` resolve-field via a batched loader (the `JobResolver.team` DataLoader precedent). `registerEnumType(LaundryOrderStatus, …)` and `registerEnumType(LaundryFulfillmentType, …)`.
- **Inputs:** `ReceiveLaundryOrderInput { customerId: ID!, fulfillmentType: LaundryFulfillmentType! }`, `WeighLaundryOrderInput { orderId: ID!, weightGrams: Int! }`, `PriceLaundryOrderInput { orderId: ID!, baseServiceId: ID!, baseQuantity: Int, addOns: [LaundryOrderAddOnInput!]! }`, `LaundryOrderAddOnInput { addOnId: ID!, quantity: Int }`, and a shared `LaundryOrderRefInput { orderId: ID! }` for the payload-free verbs. `baseQuantity` / `quantity` are honoured only for a line whose resolved `unit = PER_ITEM` (§4.5).
- **Allowlist regression:** `paginated-collections-allowlist.e2e-spec.ts` gains a `ROOT_CONNECTIONS` row (`laundryOrders` / `LaundryOrderConnection` / `LaundryOrderSortFields` / `['createdAt','id']`), a `NESTED_CONNECTIONS` row (`LaundryOrder.lines` / `LaundryOrderLineSortFields` / `['createdAt','id']`), and the generated-CRUD / generic-mutation-name checks must still pass (no `createOneLaundryOrder`, no `transitionLaundryOrderStatus`).

### 4.8 Validation invariants

- **Line target exclusivity** — `CHECK (num_nonnulls("serviceId","addOnId") = 1)` on `laundry_order_line_entity`, hand-added to the migration (TypeORM cannot express a multi-column check), plus an application pre-check for a clean `BadRequestException`. Mirrors #36 §4.7.
- **Exactly one base-service line** — `priceLaundryOrder` requires exactly one `baseServiceId`; enforced in the command (no DB constraint, since it is a per-order cardinality rule across rows).
- **`weightGrams`** — integer ≥ 1 (Amendment #164 §8.4.1); `null` only while status is `RECEIVED`; required for `priceLaundryOrder`.
- **`baseQuantity` / add-on `quantity` inputs** — integer `≥ 1` when provided; default 1; used only when that line's resolved `unit = PER_ITEM`, otherwise ignored (§4.5).
- **`minimumChargeMinorUnits`** — consumed as resolved from the `PricingRule` (#36 already validates it `≥ 0`), then **frozen into the line snapshot** (§4.2). This ticket adds the *application* semantics (§4.5) and the snapshot column.
- **Status / fulfillment / unit enums** — each a Postgres `enum` type (the `BookingStatus` mechanism). `LaundryOrderStatus` → `laundry_order_status_enum`; `LaundryFulfillmentType` → `laundry_fulfillment_type_enum`; the snapshot `unit` → a **module-local** `laundry_order_line_unit_enum` with the same four `PricingUnit` values (§4.10, §5) — *not* catalog's `pricing_rule_entity_unit_enum`. An out-of-range value is a driver error, not reachable through the typed GraphQL surface.
- **Transition legality** — `assertTransition` before every status write (§4.3). No status setter bypasses it.
- **`fulfillmentType` branch** — enforced by `markLaundryOrderAwaitingPickup` / `…AwaitingDelivery` against `order.fulfillmentType`.
- **Immutability post-`PRICED`** — no command mutates `weightGrams`, a line, or `totalMinorUnits` once the order is `PRICED`; there is simply no such operation.
- **FK policies** — `laundry_order.customerId` / line `serviceId` / line `addOnId`: `ON DELETE RESTRICT`. `laundry_order_line.laundryOrderId`: `ON DELETE CASCADE`. `pricingRuleId` has **no foreign key** — it is a soft traceability pointer only (§4.2, §5); the immutable snapshot, not the rule row, is authoritative.

### 4.9 Web — `/app/laundry`

> **Amended by #164 §8.4.4 (Accepted 2026-10-10).** The dedicated `/app/laundry/[id]` order page, the `?detail=` redirect, and the searchable intake picker replace this section’s single route, drawer, and 100-row customer `<select>`. The status-badge tones and the action-set rule below still apply.

One route, built entirely from `packages/ui` primitives and the `/app/*` shell (the `/app/:path*` middleware matcher already covers it):

- **List** — `DataTable` of orders: customer, `fulfillmentType`, status (`StatusBadge`, tones: `RECEIVED`/`WEIGHED`/`PRICED`/`AWAITING_PAYMENT` → neutral; `PAID`/`PROCESSING`/`READY`/`AWAITING_PICKUP`/`AWAITING_DELIVERY` → warning; `COMPLETED` → success; `CANCELLED`/`REJECTED`/`LOST`/`DAMAGED`/`REFUNDED` → danger), weight, total (`formatMinorUnits`), created. Offset pagination, `pageSize` 20, the `bookings/page.tsx` shape.
- **Intake** — `FormDialog`: customer `<select>` (from `useCustomersQuery`, `limit: 100`), `fulfillmentType` `<select>`. Calls `receiveLaundryOrder`.
- **Detail** — `DetailDrawer` (`?detail=<id>`): order header, `weightGrams`, `fulfillmentType`, status, `totalMinorUnits`, and the `lines` connection (service/add-on name, unit, quantity, rate, amount, `minimumChargeMinorUnits`, "min charge applied" flag).
- **Actions** — the drawer offers the buttons whose transition is `(matrix-legal from the current status)` **∩** `(the order-local branch predicate — only fulfillmentType, selecting pickup vs delivery out of READY)` **∩** `(the actor's role permits it)`. The client mirrors the §4.3 matrix and that one branch predicate **for presentation only**, as a small constant; it MUST NOT reimplement any other domain rule. The server is authoritative for every transition, precondition, and authorization check — a client that offers a button the server then rejects is a display bug, not a correctness bug. `weighLaundryOrder` / `priceLaundryOrder` open small forms; payload-free verbs fire directly; `cancel`/`reject`/`lost`/`damaged`/`refund` go through `ConfirmDialog` with explicit, non-euphemistic wording.
- **Nav** — a "Laundry" entry in the sidebar "Operations" group.

Frontend smoke tests cover list render + intake + one transition, at the depth of `bookings`/`jobs` page tests.

### 4.10 Migration

One additive migration, `…-CreateLaundryOrders.ts`. It **creates only laundry-owned objects** — it never creates, alters, or drops anything belonging to `modules/catalog` (in particular, it does **not** touch `pricing_rule_entity_unit_enum`, which is #36's, owned by the `ExtendPricingRuleEffectiveDating` migration).

**`up()` order:**

1. `CREATE TYPE` `laundry_order_status_enum` (15 values), `laundry_fulfillment_type_enum` (`PICKUP`, `DELIVERY`), and `laundry_order_line_unit_enum` (`PER_KG`, `PER_ITEM`, `FLAT`, `PER_SERVICE` — same values as `PricingUnit`, a **separate module-local type**; TypeORM's `@Column({ type: 'enum', enum: PricingUnit })` on the embeddable generates exactly this per-column type, so no cross-module coupling).
2. `laundry_order_entity` — `id uuid pk`, `customerId uuid not null` + FK `fk_laundry_order_customer` → `customer_entity` (`ON DELETE RESTRICT`), `fulfillmentType laundry_fulfillment_type_enum not null`, `status laundry_order_status_enum not null default 'RECEIVED'`, `weightGrams integer null`, `totalMinorUnits integer null`, `createdAt`/`updatedAt timestamptz`. Index on `customerId`, on `status`, and `(createdAt, id)` for the default sort.
3. `laundry_order_line_entity` — `id uuid pk`, `laundryOrderId uuid not null` + FK `fk_laundry_order_line_order` → `laundry_order_entity` (`ON DELETE CASCADE`), `serviceId uuid null` + FK → `service_entity` (`ON DELETE RESTRICT`), `addOnId uuid null` + FK → `add_on_entity` (`ON DELETE RESTRICT`), then the seven `pricingSnapshot…` columns: `pricingSnapshotRateMinorUnits integer not null`, `pricingSnapshotUnit laundry_order_line_unit_enum not null`, `pricingSnapshotQuantity integer not null`, `pricingSnapshotAmountMinorUnits integer not null`, `pricingSnapshotMinimumChargeMinorUnits integer null`, `pricingSnapshotMinimumChargeApplied boolean not null`, `pricingSnapshotPricingRuleId uuid null` (**no FK** — soft pointer, §4.2/§4.8), and `createdAt timestamptz`. `CHECK (num_nonnulls("serviceId","addOnId") = 1)` hand-added. Index on `laundryOrderId` and `(laundryOrderId, createdAt, id)` for the nested sort.

**`down()` order** (dependency-safe, explicit so an executor does not have to infer it): `DROP TABLE laundry_order_line_entity` → `DROP TABLE laundry_order_entity` → `DROP TYPE laundry_order_line_unit_enum` → `DROP TYPE laundry_fulfillment_type_enum` → `DROP TYPE laundry_order_status_enum`. No `pricing_rule_entity_unit_enum` drop — it is not this migration's to drop.

No backfill — both tables are new.

---

## 5. Rationale

- **A new `modules/laundry`, not an extension of `modules/bookings`.** A laundry order and a cleaning booking share almost nothing structurally: no property, a weight, priced *lines* rather than one snapshot, a 15-state checked lifecycle rather than a 4-value free enum, and a different set of dependent modules. Forcing both into one aggregate would make `Booking` carry a large mode-switch. The maximal-reuse precedent this codebase follows is *reuse the shared building blocks* (`Customer`, `Service`/`AddOn`, `PricingRule`, audit, pagination, UI primitives) — which this design does — not *reuse the aggregate*.
- **Payment and fulfillment states live in the single `LaundryOrderStatus` enum.** Issue #37 puts `AwaitingPayment/Paid` and `AwaitingPickup/AwaitingDelivery` directly in the lifecycle, and #38/#39/#42 are out of scope, so there is no `Invoice`/`Payment`/`Delivery` aggregate to hold them. Modelling them as operational status keeps one coherent timeline with one source of truth; when #38/#39/#42 land they attach records *to* these states without a lifecycle change. The alternative — a parallel `paymentState` field now — would fragment the very thing the transition guard exists to make coherent.
- **Verb-specific mutations, one transition policy.** The transition graph must have exactly one authoritative guard (`LaundryOrderStatusTransitionPolicy`) so rules are never duplicated across mutations. But the *public* API should not be a generic `transitionLaundryOrderStatus(orderId, toStatus)`: that makes every graph-valid-but-business-invalid request part of the API contract, gives clients arbitrary state-string manipulation, and leaves no natural home for per-operation preconditions (weight required, pricing computed), RBAC, or audit meaning. Verb mutations put authorization and audit on the *business operation*, give each transition a place to grow side effects later, and keep the guard centralized. This is the developer's explicit M2 decision.
- **The transition matrix is written out in full in the spec (§4.3), not left for the implementation to infer.** It is the executable contract for the policy, its table-driven tests, every mutation test, and the concurrency test. A phrase like "any post-payment state may be refunded" is not good enough — the exact source-state set for `REFUNDED` (and for every other edge) is enumerated so a reviewer and a test author never have to reconstruct intent.
- **`assertTransition` on status change, not on every mutation.** A re-weigh of a `WEIGHED` order is a legitimate correction that does not change status; forcing a `WEIGHED → WEIGHED` self-edge into the matrix just to satisfy "every verb calls the policy" would pollute the guard with non-transitions. The precise invariant — *every status change is preceded by `assertTransition` on the freshly-read status* — is strong enough and keeps the policy semantically clean.
- **`CANCELLED` is reachable only before payment is recorded.** An earlier draft allowed `PAID → CANCELLED`; since `CANCELLED` is terminal, that produced a paid order with no lifecycle path to `REFUNDED`, directly contradicting the reason `REFUNDED` exists. `CANCELLED` now means unambiguously "called off before any money changed hands"; once `PAID`, an order that is called off resolves through `REFUNDED`. This yields the clean invariant *every `PAID` order can always reach `REFUNDED`*, and keeps `CANCELLED`/`REJECTED` (pre-payment) and `REFUNDED` (post-payment) as disjoint terminal outcomes. Deferring "paid but cancelled" to #39 was rejected because #37 claims its lifecycle is a *complete* checked contract.
- **`REJECTED` is meaningful even after weighing.** The shop can take enough custody to weigh an order and still decline it during intake inspection (unsuitable/contaminated items). `REJECTED` = refused at intake; `CANCELLED` = accepted then called off. The spec states this distinction rather than leaving "why is `WEIGHED → REJECTED` legal?" to interpretation.
- **The pricing snapshot is fully self-contained.** It freezes `minimumChargeMinorUnits` alongside `rateMinorUnits`, `quantity`, and `unit`, so `amountMinorUnits` and `minimumChargeApplied` are re-derivable and auditable without ever reading `PricingRule`. `pricingRuleId` is a soft traceability pointer with **no foreign key** — #36 treats `PricingRule` as append-only history, but this module takes no referential dependency on it; the snapshot, not the rule, is authoritative for what was charged, and the pointer is allowed to dangle.
- **`quantity` stores the canonical input in the unit's integer representation** — grams for `PER_KG`, item count for `PER_ITEM`, `1` otherwise. The gram→kilogram (`÷1000`) conversion is confined to the amount calculation, so no fractional value is ever persisted and the integer-only-schema invariant holds for `quantity` too.
- **The snapshot `unit` uses a module-local Postgres enum**, not catalog's `pricing_rule_entity_unit_enum`. That type is a TypeORM-generated, table-scoped artifact owned by #36's migration; reusing it by name would couple laundry's schema and `down()` to catalog's internals and would fight TypeORM's own per-column enum generation. The `PricingUnit` *TypeScript* enum is the shared contract; the DB representation is each module's own.
- **Pessimistic row lock for the transition race.** `SELECT … FOR UPDATE` on the order row inside the transaction is the simplest mechanism that makes concurrent transitions serialize and re-check against committed state. The `AdminsService.disable` race already establishes two-connection concurrency testing in this codebase; there is no need for an advisory lock or an optimistic version column.
- **`asOf` = the pricing-command execution time.** The price a customer pays is the rate in effect when staff prices the order, resolved once and frozen — the same "snapshot at the operation, never re-read" discipline as `Booking.pricingSnapshot`. Using drop-off time instead would require persisting an intent-to-price separate from the priced lines, for no real benefit at this scale.
- **Minimum-charge floor applied *after* rounding, behind a named utility.** The minimum charge is a guarantee about the *printed* (rounded) price. Rounding first, then flooring, is what "the customer is never charged less than X" means operationally. `divideRoundHalfUp` is a named, directly-tested function rather than an inline `Math.round` so the monetary rule is explicit and cannot be silently changed by a future edit that "simplifies" the arithmetic. #36 deliberately left this decision to this ticket.
- **Customer-only order.** Nothing in #37 needs a property; laundry is a drop-off, not a site visit. #42 explicitly rejects reusing `PropertyEntity` for the delivery address. Adding a nullable `propertyId` now would be speculative.
- **`fulfillmentType` is *return* fulfillment, chosen at intake.** The `READY` branch needs a discriminator, and the customer states "I'll collect it" vs "deliver it back" when they drop off. It records only that stated preference — not how the order was received (always an in-person drop-off here) and not delivery logistics (routes/legs/addresses, which are #42). It is the one structural field #37's "fields needed to receive their eventual foreign keys" clause anticipates for #42.
- **A database FK is not a module dependency.** Stated explicitly (§4.1) so an M4 worker does not register `CustomerEntity`/`ServiceEntity`/`AddOnEntity` in `LaundryModule` on the strength of the schema-level foreign keys. And the pre-transaction `getCustomer` read is framed as an error-shape/UX choice with `fk_laundry_order_customer` as the actual check/write-race guard — more robust than resting on "Customer has no delete today," which a future ticket could invalidate.
- **`LOST`/`DAMAGED` semi-terminal.** The operational incident is a real terminal outcome that must remain visible in the status; but the customer is owed money, so a single `→ REFUNDED` edge is the honest financial resolution. Making them fully terminal would force the refund to be invisible until #39.
- **`totalMinorUnits` stored and frozen.** Consistent with the immutable per-line snapshots — a historical order must show exactly what was charged, not a sum recomputed against whatever the lines say later (they cannot change, but the discipline is the point).
- **Nested `lines` as an offset Connection, not a plain list.** The platform collection contract (root Connection / nested offset Connection) is enforced by an allowlist regression test; a one-off `[LaundryOrderLineType!]!` list would be the first exception and would fail that test's intent. Lines per order are few, but consistency wins.
- **The discovery report's absence is disclosed, not papered over.** Every reconstructed lifecycle edge is marked and was ratified by the project owner in M2; M3 review has the full matrix in front of it rather than an implementation that quietly invented edges.

---

## 6. Acceptance criteria (for this specification)

- The complete 15-state transition matrix (§4.3) is unambiguous: for every ordered pair of statuses it is decidable from the table alone whether the edge is legal, with no "any post-X state" phrasing left to interpret.
- Every reconstructed decision (RA-1 re-weigh as state-preserving; RA-2 dual payment branches; RA-3 prepaid gate; RA-4 `fulfillmentType` branch; RA-5 the exceptional-exit source sets; RA-6 `LOST`/`DAMAGED` semi-terminal) is recorded with its rationale and traceable to the M2 brainstorming decisions, not silently embedded.
- The lifecycle invariants (§4.3) — every `PAID` order can reach `REFUNDED`; no order is both paid and cancelled; `CANCELLED`/`REJECTED` are pre-payment terminal and `REFUNDED` is post-payment terminal — are stated and follow mechanically from the matrix, not re-derived in code.
- The pricing snapshot's field list (§4.2, including `minimumChargeMinorUnits`) is sufficient to reproduce and audit a line's price with **no read of `PricingRule`**; `pricingRuleId` has no foreign key.
- The `computeLaundryLineAmount` contract (§4.5) is precise enough to write the required unit tests without further design: `PER_KG` (grams × rate ÷ 1000) with half-up rounding then the floor; `PER_ITEM` count × rate; `FLAT`/`PER_SERVICE` flat rate; `minimumChargeApplied` true exactly when the floor beat the computed amount; a `0`-gram `PER_KG` order floored to the minimum; `quantity` persisted as an integer in every case.
- The per-line quantity-resolution rule (§4.5 step 3a) is unambiguous for every `unit`: `baseQuantity` / add-on `quantity` apply only to a line whose *resolved* rule is `PER_ITEM`; a `PER_KG` line is always priced on `order.weightGrams` and a supplied quantity there is silently ignored, not an error; the stored snapshot `quantity` is always the canonical value used in the calculation.
- The concurrency mechanism (§4.6 pessimistic write lock) is specified concretely enough for the e2e test, **including the competing-valid-target race (`PAID → PROCESSING` vs `PAID → REFUNDED`) as the load-bearing case** plus a same-target race.
- The GraphQL surface (§4.7) matches the existing pagination/connection conventions exactly, verifiable against `paginated-collections-allowlist.e2e-spec.ts`'s patterns, and adds no generated-CRUD or generic-transition mutation.
- No contradiction with the Accepted #36, Bookings, or Jobs specifications: `resolveEffectivePricing`, `getActivePricing`, `PricingRuleEntity` (including its `pricing_rule_entity_unit_enum`, untouched by the laundry migration), `BookingStatus`, `JobStatus`, and the legacy `active` pricing mechanism are all consumed unchanged.
- The "no floating-point column" and "integer minor units / integer grams" invariants are stated for every column both new tables introduce.
- The per-mutation RBAC proposal (§4.4) is explicit enough for M3 to ratify or amend without re-deriving it.

---

## 7. Non-goals

- `Invoice`, `InvoiceLine`, `Payment`, `Promotion`, `Delivery`, `Loyalty`, or any structural foreign key to them — #38–#45. `LaundryOrder` carries only the operational payment/fulfillment *states* its own lifecycle needs.
- Item/tag/bag-level garment tracking — a named extension point.
- A generic `transitionLaundryOrderStatus` mutation on the public schema; a REST surface for laundry; a `propertyId` on the order.
- Re-pricing, snapshot mutation, or any post-`PRICED` recomputation of a line, weight, or total.
- A foreign key from a line to `pricing_rule_entity` — `pricingRuleId` is a soft pointer only (§4.2, §5).
- Any change to `Booking`/`Job`/`PricingRule` contracts, the legacy `active` pricing path, `resolveEffectivePricing`'s signature, or catalog's `pricing_rule_entity_unit_enum`.
- Multi-currency; tiered/banded pricing; a scheduled-pricing promotion mechanism; a laundry-vs-cleaning catalog flag.
- Work-before-payment (`AWAITING_PAYMENT → PROCESSING`); cancellation once an order is `PAID` (replaced by the `REFUNDED` path); cancellation after processing begins; a direct `READY → COMPLETED` edge — all considered and declined in M2/M3 (§5, §4.3).
- Implementation sequencing, task breakdown, and the TDD plan — M4.

---

## 8. Amendment #164 — Focused order workspace

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-10-10 (M3). §8.4.1 and §8.4.2 explicitly confirmed by the owner. |
| **Date** | 2026-10-10 |
| **Tracking** | [#164](https://github.com/rexescario-dev/clensy-platform/issues/164), under [#154](https://github.com/rexescario-dev/clensy-platform/issues/154) |
| **Kind** | Slice-local amendment of this architecture RFC. Not a second specification. |
| **Depends on** | This specification (Accepted 2026-09-06). [Laundry invoices](2026-09-06-laundry-invoices-design.md) (Accepted) for the frozen `InvoiceLine.description` precedent and for the rule that generation does not settle the invoice. |

### 8.1 Question and thesis

**Question:** The Accepted web contract (§4.9) puts intake, weighing, pricing, invoicing, and lifecycle actions in one list page and a `?detail=` drawer. The agreed workspace is a list, a creation modal, and a dedicated order page, including several temporary weight entries that still persist as one `weightGrams`. Which of those changes are presentation only, and which ones alter validation or stored data?

**Thesis:** The lifecycle matrix, verb RBAC, pricing formula, prepaid-processing rule, and post-`PRICED` immutability stay as Accepted. The web end state replaces the drawer. Two owner recommendations change the contract if, and only if, M3 confirms them: `weighLaundryOrder` rejects a zero weight, and each priced line freezes the catalog name in a new snapshot field. Neither is implemented, and no migration is written, before that confirmation.

### 8.2 What this amendment changes, and what it does not

On acceptance, the sentences in §8.4 replace the cited Accepted sentences. They do not replace anything else.

Unchanged, and still Accepted whether or not this amendment is accepted:

- The §4.3 matrix, including no self-edges. Re-weigh of a `WEIGHED` order remains a state-preserving update of `weightGrams`.
- §4.4 RBAC and every verb precondition other than the `weightGrams` precondition on `weighLaundryOrder`. `priceLaundryOrder` keeps its Accepted inputs and preconditions, including how it handles a repeated `addOnId` (§8.4.3).
- §4.5 amount calculation, quantity resolution, and post-`PRICED` immutability of weight, lines, and `totalMinorUnits`.
- `computeLaundryLineAmount` still defines the 0-gram `PER_KG` case (Accepted §6). Under §8.4.1, that case is no longer reachable through `weighLaundryOrder`. The pure function’s definition does not change.
- Invoice generation, `paymentStatus: UNPAID` at generation, and the absence of a payment-recording mutation. Recording money against an invoice stays [#39](https://github.com/rexescario-dev/clensy-platform/issues/39).
- No bag, basket, or batch table. Several weight-entry rows are client input only. They are summed to one integer `weightGrams` and are not persisted.
- No audit-event read API. The order page may show `createdAt`, `updatedAt`, and current status. It must not present that as an event history.
- No inline customer creation in the intake modal.
- No second pricing implementation. The preview (§8.4.5) calls the same `resolveEffectivePricing` and `computeLaundryLineAmount` path and writes nothing.

### 8.3 Schema finding for line names

Investigated against the current model. No name is stored on a laundry line.

`LaundryOrderLinePricingSnapshot` and `LaundryOrderLinePricingSnapshotEmbeddable` persist only `rateMinorUnits`, `unit`, `quantity`, `amountMinorUnits`, `minimumChargeMinorUnits`, `minimumChargeApplied`, and `pricingRuleId`. `LaundryOrderLine` also stores `serviceId` or `addOnId`, foreign keys to the live catalog row (`ON DELETE RESTRICT`). Those ids keep the row from being deleted. They do not keep the name. A later rename of `Service.name` or `AddOn.name` changes any label read from the catalog.

`InvoiceLine.description` is the existing frozen-name pattern: a string copied at invoice generation (`Service.name`, or `AddOn.name + " (add-on)"`), with no foreign key back to the catalog. That string is not on the laundry line, so an invoice cannot be used as the order page’s source before an invoice exists, and it is not created until generation.

A frozen name on the order line therefore needs a new column. This amendment does not add that column. M3 acceptance of §8.4.2 is the approval to plan an additive migration. Existing rows cannot be repaired to the name that was current at pricing time, because that name was never stored. A backfill can only copy the catalog name at migration time, and must say so. The owner chose that backfill (§8.4.2).

M3 confirmed the column, so the live-label fallback is not used. Invoice descriptions stay frozen as before.

### 8.4 Replacements

These are the only normative changes. They are in force since M3 accepted this amendment on 2026-10-10. The owner explicitly confirmed §8.4.1 and §8.4.2. The other bullets were accepted with the amendment as a whole.

#### 8.4.1 Positive weight — confirmed

Replace §4.2 `weightGrams` note “thereafter a non-negative integer (0 permitted)” and the §4.4 / §4.8 precondition “non-negative integer”.

Contract: `weightGrams` is `null` until the order is weighed, and thereafter an integer **≥ 1**. `weighLaundryOrder` rejects `0` and any negative or non-integer with `BadRequestException`. `WeighLaundryOrderInput.weightGrams` uses that same minimum. The UI rejects blank, non-numeric, zero, and negative entries and must not be the only check.

Confirmed by the owner at M3 (2026-10-10): every order that leaves `RECEIVED` has a positive measured weight. Orders already stored with `weightGrams = 0` are not rewritten; the rule applies to `weighLaundryOrder` calls from acceptance on.

#### 8.4.2 Frozen line description — confirmed

Add one field to `LaundryOrderLinePricingSnapshot`:

| Field | Type | Notes |
| --- | --- | --- |
| `description` | `string` | The catalog name copied once at `priceLaundryOrder`. Base service: `Service.name`. Add-on: `AddOn.name + " (add-on)"`, the same string [#38](https://github.com/rexescario-dev/clensy-platform/issues/38) freezes onto `InvoiceLine.description`. Not a foreign key. A later catalog rename does not change it. |

`priceLaundryOrder` copies it inside the same transaction that inserts the line. If the catalog row cannot be read, the command fails and rolls back, matching invoice generation’s missing-name guard. The order page and the price preview show this frozen string after pricing. They do not re-read `Service.name` / `AddOn.name` for a priced line.

Persistence is an additive column on `laundry_order_line_entity` (proposed name `pricingSnapshotDescription`, `text not null`). The migration backfills every existing line with the catalog name current **at migration time**, using the same string rule (`Service.name`, or `AddOn.name + " (add-on)"`), then enforces `not null`. A backfilled value is the name at migration, not the name at pricing (§8.3). The migration must say so in a comment. The snapshot's GraphQL type exposes `description`. Pricing amounts and authorization do not change.

The migration is planned in M4 and authored in M6. Applying it to staging or production follows the project's established manual schema-change process.

Preview of a not-yet-priced order always uses the current catalog name, because nothing has been frozen yet.

#### 8.4.3 Repeated add-ons — no change

This amendment does not change how `priceLaundryOrder` treats a repeated `addOnId`. The Accepted §4.4 and §4.8 preconditions stand: the server prices each `addOns` entry as its own line, as it does today. The preview in §8.4.5 does the same, so an estimate never disagrees with the committed price. The order page may offer each add-on once in its picker. That is presentation only. It is not a server rule and must not be described as one. A server-side rejection of repeated add-ons is deferred (§8.6) until a product decision explicitly authorizes changing pricing behavior.

#### 8.4.4 Web end state

Replace §4.9’s “one route” and “Detail — `DetailDrawer` (`?detail=<id>`)” as the primary detail experience. Also replace the intake control that is a customer `<select>` limited to 100 rows.

End state:

- `/app/laundry` is the list: server-side filter on customer name, status, and fulfillment type; sort on the existing `LaundryOrderSortFields`; human-readable status and fulfillment labels; `formatMinorUnits` for money; kilograms rendered from integer grams; offset page size 20; a row opens `/app/laundry/[id]`.
- Intake stays a `FormDialog` on the list. Customer selection can reach any customer the customers query returns, not only the first 100. (Amendment #182 §9, Accepted 2026-12-10, defines how customer search and result rows meet this.) Fulfillment is `PICKUP` (customer pickup) or `DELIVERY`, chosen at intake and immutable. The form says that the choice is fixed and that delivery does not schedule a route. Creating a customer inline is out of scope. Success opens `/app/laundry/[id]` for the new order.
- `/app/laundry/[id]` is the order workspace: back link to the list, customer, order id, fulfillment, status, progress through the §4.3 happy path (the `AWAITING_PAYMENT` branch is shown when that is the status, not as a required step), summary, weighing, services, price, invoice, and lifecycle actions. `AWAITING_PICKUP` and `AWAITING_DELIVERY` stay mutually exclusive by `fulfillmentType`.
- `/app/laundry?detail=<id>` redirects to `/app/laundry/[id]`, so existing links keep working. The `DetailDrawer` is not the primary detail experience; it is removed once the order page is verified.
- Weighing UI may show multiple temporary rows. The client sums them, in whole grams, at most three decimal places of kilograms, and submits one `weightGrams`. The server remains authoritative. Re-weigh stays legal only in `RECEIVED` and `WEIGHED`.
- Services follow §4.5 step 3a. A `PER_KG` line shows weight and no item quantity. A `PER_ITEM` line shows an item count. `FLAT` / `PER_SERVICE` show no quantity. The client does not compute the amount.
- Before `priceLaundryOrder`, displayed amounts are an estimate from §8.4.5. Confirming price is `priceLaundryOrder`, once. After `PRICED`, the page shows the frozen snapshot, not a new estimate.
- Invoice generation stays the Accepted `generateInvoiceFromOrder` rules. Marking the order `PAID` or `AWAITING_PAYMENT` is a laundry lifecycle verb. Neither action records an invoice payment. `PROCESSING` remains reachable only from `PAID`.
- Action buttons are the §4.3 matrix intersected with the fulfillment branch and the actor’s §4.4 role. `cancel`, `reject`, `lost`, `damaged`, and `refund` require an explicit confirmation. The client mirror is presentation only.

§4.9’s status-badge tones stay as Accepted.

#### 8.4.5 Price preview

Add a read, not a mutation:

`previewLaundryOrderPrice(input: PriceLaundryOrderInput!): LaundryPricePreview!`

- Same input and same quantity-resolution and amount rules as `priceLaundryOrder` (§4.5), including ignoring a quantity unless the resolved unit is `PER_ITEM`.
- Allowed only when status is `WEIGHED` and `weightGrams` is set. Otherwise `BadRequestException`.
- Does not insert lines, change status, set `totalMinorUnits`, emit `laundry_order.priced`, generate an invoice, or mark an order paid.
- Authorization matches `priceLaundryOrder` (TENANT_OWNER, OPS_MANAGER, SCHEDULER).
- Each returned line includes the current catalog name (§8.4.2’s string rule), `unit`, canonical `quantity`, `rateMinorUnits`, `amountMinorUnits`, `minimumChargeMinorUnits`, and `minimumChargeApplied`, plus the estimated total (sum of line amounts). The result is an estimate. The committed total remains `LaundryOrder.totalMinorUnits` after pricing.
- A repeated `addOnId` is handled exactly as `priceLaundryOrder` handles it (§8.4.3). The preview adds no precondition of its own.

This read does not expose `PricingRule.unit` on the catalog `PricingRule` type. The preview payload carries the unit for that quote only.

### 8.5 Acceptance criteria for this amendment

M3 may accept the amendment only when all of the following are true:

- A reviewer can see, from §8.2 and §8.4 alone, which Accepted sentences change and which do not.
- §8.4.1 is either explicitly confirmed or explicitly declined. Silence is not acceptance of a zero-weight change.
- §8.4.2 is either explicitly confirmed, including approval to plan the additive column, or explicitly declined in favor of live catalog labels. Silence is not approval to migrate.
- The preview (§8.4.5) is specified as a non-write, and it uses the existing amount function rather than a second formula.
- Temporary weight rows are specified as not persisted.
- No task breakdown or implementation sequence is required to understand the contract.

### 8.6 Deferrals

- Inline customer creation.
- An audit-event query, and any timeline that would require one.
- Recording invoice payments ([#39](https://github.com/rexescario-dev/clensy-platform/issues/39)).
- Persisted per-bag weights.
- Editing a price after `PRICED`.
- Rejecting a repeated `addOnId` on `priceLaundryOrder` (§8.4.3). This needs its own product decision, because it changes Accepted pricing behavior.
- Implementation planning (M4) and any code or migration (M6) follow this acceptance through the workflow. M3 acceptance is not itself a code or schema change.

---

## 9. Amendment #182 — Customer search by name, phone and email

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-10 (M3). |
| **M3 decision** | **Accepted** — 2026-12-10. Round 1 (independent reviewer) returned the Draft for one blocking finding: the discoverability guarantee versus the `@`-only trigger for the exact read. Resolved in §9.5.3. Round 2 (same reviewer) found no design blocker and verified every dependency relationship (amends #164 §8.4.4; relies on Paginated collections, Multi-Tenant §4.2/§4.4/§4.5, Customers & Properties §4.1/§4.7). Round 2 precision notes are folded in with no design change. The owner confirmed all ten §9.11 author calls without changes on 2026-12-10 (§9.9 bullet 6). This decision does not start implementation; M4 Implementation Planning is next. |
| **Revision note** | M3 round 1 (independent reviewer, 2026-12-10) returned the Draft for one blocking finding. The discoverability guarantee covered every non-empty email, but the exact-email read ran only when T contained `@`. Customers & Properties §4.7 forbids assuming email syntax. Fixed: the exact-email read now runs for every non-empty T, and empty-email rows are stated as a known residual (§9.5.3). Non-blocking notes folded in: Multi-Tenant §4.2 relation-field rules cited, which largely settle A1 (§9.2, §9.5.6); intake roles corrected to include `CUSTOMER_SUPPORT` (§9.5.6); `mergeFilter` order corrected (§9.2); a numeric performance bar (§9.5.7); data changing between the two reads accepted (§9.5.4); empty-email selected line and accessible name (§9.5.5); the separator is presentational, wrapping needs explicit word breaking, and the shared combobox gains an optional description (§9.5.5); `schema.gql` described as generated (§9.2); a worked example of the pin’s purpose (§9.8). M3 round 2 precision notes folded in, with no design change: the whitespace-padded email residual (§9.5.3); “per read” defined for the performance bar, covering the combined load of every search (§9.5.7); the §9.2 assumptions heading; non-numeric order in the worked examples (§9.8). |
| **Date** | 2026-12-10 |
| **Tracking** | [#182](https://github.com/rexescario-dev/clensy-platform/issues/182), under [#154](https://github.com/rexescario-dev/clensy-platform/issues/154). Follows [#160](https://github.com/rexescario-dev/clensy-platform/issues/160) / PR #179. |
| **Kind** | Slice-local amendment of this architecture RFC. Not a second specification. |
| **Depends on** | This specification, including Amendment #164 §8.4.4 (Accepted): **amends** §8.4.4’s intake customer selection. [Paginated nestjs-query GraphQL collections](2026-08-28-paginated-graphql-collections-design.md) (Accepted): **relies on** its platform invariant (every collection is an offset connection, root `totalCount`, default 20 / max 100) and its per-DTO filter allowlist. This amendment adds two fields to the `Customer` allowlist. [Multi-Tenant Architecture](2026-09-23-multi-tenant-architecture-design.md) (Accepted): **relies on** §4.5 (tenant read authorizer), §4.4 (per-tenant, case-insensitive customer email uniqueness) and the §4.2 relation-field rules from #106: rule 1, a relation field is authorized by its root operation, and rule 4, relation filters belong to the root operation. None is changed. [Customers & Properties](2026-08-15-customers-properties-design.md) (Accepted): **relies on** §4.1 / §4.7 (`fullName`, `email`, `phone` required and non-empty). The customer write contract does not change. |
| **Owner direction** | Given 2026-12-10 for #182: show the email on every result; search on the server by name, phone and email; keep the 20-result limit unless there is a concrete reason to change it; email search makes every customer reachable even when more than 20 share a name; no address, “customer since” or other new attribute for telling customers apart; no load-more or pagination unless shown necessary; no new column or migration unless shown necessary; phone is not an identifier. |

### 9.1 Question and thesis

**Question:** §8.4.4 requires intake customer selection to reach any customer the customers query returns. #160 met that with a name-only search: a contains match on `fullName`, 20 results, and a “More customers match…” line. Two gaps remain. Namesakes who share a phone render identically. More than 20 customers with an identical full name cannot be narrowed by name, so some cannot be reached. How should search and result rows behave so that every customer can be reached and told apart, without a load-more control, a new attribute, or a schema change?

**Thesis:** Email is required and unique per tenant (case-insensitive), so it is the identifier. Every result row shows it. The search is still the root `customers` connection, and its filter allowlist gains `email` and `phone`. One search text is matched, as a case-insensitive literal contains, against name OR phone OR email, with the same 20-row page and the same `totalCount`-based “more” line. For every search, a second read on the same connection looks for the customer whose email equals the text, ignoring case, and pins that customer first. Typing a customer’s complete stored email therefore always shows that customer, whatever the other matches are. Tenant scoping and authorization stay with the existing `customers` read.

### 9.2 Findings

Verified against `main` at `bcf92ad` (2026-12-10) unless marked as an assumption.

**Email (verified).**
- `CreateCustomerInput.email` has `@IsEmail()` and is required (`apps/api/src/modules/customers/presentation/graphql/create-customer.input.ts`). `UpdateCustomerInput` is `PartialType(CreateCustomerInput)`, so a supplied email is validated the same way.
- `CustomersService.assertValid` rejects an empty or whitespace-only `email`, `fullName` or `phone` on create and on the resulting state after update (`apps/api/src/modules/customers/application/services/customers.service.ts`).
- `uq_customer_tenant_email` is a unique expression index on `("tenantId", lower(email))`. It was created by migration `1790265191400-AddCustomerPropertyTenant`, which aborts if duplicates exist (`apps/api/src/platform/database/customer-email-duplicates.ts`). `CustomersService.translateUniqueViolation` maps a violation to `ConflictException`.
- The column is `NOT NULL` with no `CHECK` against `''`. A row written outside `CustomersService`, such as a fixture or a direct insert, could hold an empty email. The unique index allows at most one such row per tenant. Email is stored as entered: case is preserved, and only the index lowercases.

**Phone (verified).**
- `phone` is a required `@IsString()` input. `assertValid` rejects empty or whitespace-only values. The column is `NOT NULL` with no `CHECK`, so a row written outside the service could be empty.
- There is no phone normalization anywhere in `apps/api/src`: no formatting, digit stripping or canonical form. Phone is stored exactly as typed. It is not unique, and Customers & Properties §2 says households can share contact details.

**Search today (verified).**
- `useLaundryCustomerSearch` / `laundryCustomerSearchVariables` (`apps/web/lib/use-laundry-customer-search.ts`) send `customers(filter: { fullName: { iLike: "%<escaped text>%" } }, paging: { limit: 20 }, sorting: [fullName ASC, id ASC])` after a 300 ms debounce on the trimmed text. `escapeLikePattern` (`apps/web/lib/laundry-order-list-query.ts`) escapes `\`, `%` and `_`. `truncated` is `totalCount > nodes.length`.
- `LaundryCustomerPicker` (`packages/web/src/laundry/laundry-customer-picker.tsx`) renders `fullName`, then `phone`, or `email` when `phone` is `''`. After a selection, `CreateLaundryOrderDialog` (`apps/web/components/laundry/create-laundry-order-dialog.tsx`) puts only `option.fullName` back in the input.
- Copy (`packages/web/src/i18n/messages/en/laundry.ts`, `create.customer.*`): `more` = “More customers match. Type more of the name to narrow the search.”

**API (verified).**
- `CustomerType` (`apps/api/src/modules/customers/presentation/graphql/customer.type.ts`) has `@FilterableField` on `fullName` and `createdAt` only. `email` and `phone` are plain `@Field`s. In the generated schema (`apps/api/src/schema.gql`, git-ignored and produced at build), `CustomerFilter` = `and`, `or`, `id`, `fullName`, `createdAt`, and `CustomerSortFields` = `createdAt`, `fullName`, `id`.
- The root `customers` query (`CustomerReadResolver`) is an offset connection with `totalCount`, roles `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT`, `ANALYST`, under `AuthGuard`.
- Tenant scope: `@Authorize(tenantReadAuthorizer())` returns `{ tenantId: { eq: principal.tenantId } }`, or `{ id: { is: null } }` for a principal without a tenant. In `ReadResolver.queryMany`, nestjs-query 9.5.0 calls `mergeQuery(query, { filter: authorizeFilter })`. `mergeQuery` passes the client filter as `base`, and `mergeFilter(base, source)` returns `{ and: [authFilter, clientFilter] }`, or the non-empty side alone when the other is empty (`@ptc-org/nestjs-query-core` `query.helpers.js`, `filter.helpers.js`). The TypeORM `WhereBuilder` puts every `and` / `or` group in its own brackets (`filterAnd`, `filterOr`, `createBrackets`). A client `or` therefore compiles to `(… OR … OR …) AND ("tenantId" = $t)` and cannot widen the tenant scope. The same merged filter feeds `totalCount`.
- The same `CustomerType` filterable fields generate three relation filter types: `BookingFilterCustomerFilter`, `InvoiceFilterCustomerFilter` and `LaundryOrderFilterCustomerFilter` (`@FilterableRelation('customer', () => CustomerType)` on `booking.dto.ts`, `invoice.type.ts`, `laundry-order.type.ts`). Their read roles add `FINANCE`, which is not in the `customers` read roles.
- The paginated-collections RFC (Accepted) makes every new collection a nestjs-query offset connection. A custom `searchCustomers` list resolver would introduce a non-conforming collection.

**Assumptions and partly verified items.**
- **A1 (largely established).** Every role that can use the three relation filters can already read `customer { email phone }` through that relation. Accepted Multi-Tenant §4.2 rules 1 and 4 say a relation field and its filter are authorized by the root operation. Its §4.9 worked example has FINANCE reading `invoice(id) { customer { fullName email } }`. No customer relation carries `@Roles` (`booking.dto.ts`, `invoice.type.ts`, `laundry-order.type.ts`). `apps/api/test/relation-field-authorization.e2e-spec.ts` already selects `customer { email }` as FINANCE on an invoice, but asserts only `id`. Not yet covered by a test: `phone`, and the `bookings` and `laundryOrders` relations (§9.7 test 4).
- **A2.** Tenant customer counts stay within what a sequential contains scan serves interactively. #160 already relies on this for `fullName`. No measurement exists yet.

### 9.3 What this amendment changes, and what it does not

On acceptance, §9.5 adds to §8.4.4. It replaces nothing else.

Changed:
- `Customer`’s filter allowlist gains `email` and `phone` (§9.5.1).
- Intake customer search matches name, phone and email (§9.5.2). An exact email match is pinned first (§9.5.3).
- Result rows always show the email. After a selection, the dialog shows which customer is selected (§9.5.5).
- Search copy: the “more” line and a hint (§9.5.5).

Unchanged and still Accepted:
- §8.4.4’s guarantee sentence. This amendment states how it is met.
- The `customers` connection: offset paging, default 20 / max 100, root `totalCount`, its roles, its default sort, and its tenant authorizer.
- 20 results per search, no load-more control, and the 300 ms debounce. An empty input sends no query.
- The customer write contract: required fields, `IsEmail`, per-tenant case-insensitive email uniqueness. No column, index or migration.
- The laundry order list’s customer-name search (§8.4.4 first bullet). It keeps filtering on `customer.fullName` only.
- The `/app/customers` page and every other customer workflow.
- No inline customer creation (§8.6).

### 9.4 Terminology

- **Search text (T):** the picker input with surrounding whitespace trimmed. Empty T sends no query (unchanged).
- **Literal contains:** case-insensitive `ILIKE '%' || escape(T) || '%'`, where `escape` neutralizes `\`, `%` and `_` exactly as `escapeLikePattern` does. Every character of T is literal.
- **Exact email match:** case-insensitive equality of the whole `email` with T, expressed as `ILIKE escape(T)` with no wildcards. Because email is unique per tenant ignoring case, at most one customer in the tenant matches.
- **Pinned customer:** the customer found by an exact email match.

### 9.5 Normative additions

#### 9.5.1 Filter allowlist

- `CustomerType.email` and `CustomerType.phone` MUST become filterable with the standard nestjs-query `StringFieldComparison`. `CustomerFilter` then includes `email` and `phone`. No other field is added.
- As a consequence of the library, `CustomerSortFields` and the three relation filter types (§9.2) gain the same two fields. This is accepted only under §9.5.6’s condition. The intake search MUST NOT depend on sorting by them.
- No custom resolver, custom query or second collection type is added. The search is the root `customers` connection.
- The change is additive. Existing operations and their results are unchanged.

#### 9.5.2 Search matching

For a non-empty T, the intake search requests the `customers` connection with:

- filter: `or: [ fullName literal-contains T, phone literal-contains T, email literal-contains T ]`;
- `paging.limit` 20;
- sort `fullName ASC, id ASC` (unchanged).

Rules:
1. **One term.** T is matched as a whole against each field. It is not split on whitespace, so `Ana 0101` matches only a field that contains that exact text. A customer matches if any one field matches.
2. **Case-insensitive** on every field.
3. **Phone is matched as stored.** No digit stripping. `5550101` does not match a stored `555-0101`. Phone matches can narrow the list and help reach a customer, but they are never the identifier (§9.10).
4. **Literal text.** `%`, `_` and `\` in T match themselves.
5. A match on any field counts toward `totalCount`.

#### 9.5.3 Exact email pin

For every non-empty T, the search MUST also request the `customers` connection with filter `email` exact-email-match T and `paging.limit` 1. This is a second read of the same connection, under the same authorizer. It does not depend on what T looks like: email syntax is not assumed (Customers & Properties §4.7).

- If it returns a customer, that customer is the **first** option. The contains results follow in their order, without that customer, and the list holds at most 20 options in total.
- The pinned customer always also satisfies the contains filter, because an email equal to T contains T. So the pin never shows a customer the contains rule would exclude.
- Options appear only when both reads have settled for the current T. While either is loading, the state is `loading`. If either fails, the state is `error`. The rule that results for an older T are never shown for a newer T still holds.
- The exact read needs only the node. Whether it reuses the shared `Customers` operation, which selects `totalCount`, or a leaner operation is presentation and is left to M4.

**Discoverability guarantee:** for a customer C in the tenant whose stored `email` is non-empty and has no leading or trailing whitespace, typing C’s complete stored email, in any letter case, shows C as the first option. Every customer written through the API has such an email: `assertValid` rejects an empty email, and `IsEmail` rejects surrounding whitespace (§9.2).

**Known residual:** a row with an empty or whitespace-padded `email` can exist only if it was written outside the API (§9.2). T is trimmed (§9.4), so a padded email never matches exactly. The unique index allows at most one empty-email row per tenant. Such rows are outside the guarantee. It is still reachable by name or phone text when that text matches 20 or fewer customers. Closing this needs the database `CHECK` deferred in §9.10. §8.4.4’s “any customer” sentence is met for every customer written under the customer write contract.

#### 9.5.4 Result count and the “more” line

- `truncated` is true when the contains read’s `totalCount` is greater than the number of options shown. Because the contains read’s `totalCount` includes the pinned customer, this stays correct whether or not that customer was on the contains page.
- When `truncated`, the list shows the “more” line (§9.5.5). The cap stays 20. No load-more control.
- With the pin, a complete email always reaches its customer, and name, phone or email text narrows the rest. Nothing found in recon requires a larger cap or paging.
- The two reads are separate statements. If a customer is edited between them, the pinned customer may be missing from the contains `totalCount`, and `truncated` can be off by one for that search. This is accepted. No extra handling is required, and the next search is correct.

#### 9.5.5 Result rows, selection and copy

- **Every option shows the email.** Line 1: `fullName`. Line 2: `phone · email` when `phone` is non-empty, otherwise `email` alone. If a row has an empty `email` (possible only for data written outside the service, §9.2), line 2 shows `phone` alone. The ` · ` separator is presentational and MUST be hidden from assistive technology.
- Long emails wrap inside the list. They MUST NOT be cut off with an ellipsis, and MUST NOT overflow the popup, because the end of an address can be what tells two customers apart. An address has few natural break points, so this needs explicit word breaking.
- The option’s accessible name MUST include the name, the phone when non-empty, and the email when non-empty, in that order. Two namesakes therefore differ for screen-reader users as well.
- **After a selection,** the input keeps showing `fullName` (unchanged), and the dialog MUST show the selected customer’s email beneath the input while that selection is held. It is cleared when the selection is cleared under the Accepted rule that any edit clears a selection. The text is programmatically associated with the input through `aria-describedby`. When the selected customer’s email is empty, no selected line is shown.
- The combobox is shared with the catalog pickers (#158). It gains an optional description. The error, the hint and the selected line MUST coexist in the input’s `aria-describedby`. Catalog pickers that pass no description are unchanged.
- **Copy (en):**
  - `create.customer.more` → “More customers match. Type more of the name, phone or email to narrow the search.”
  - a new hint below the label, associated through `aria-describedby`: “Search by name, phone or email.”
  - a new selected line: “Selected: {email}”. `t()` has no interpolation today, so M4 decides how the email is placed after a fixed “Selected:” label. That choice changes presentation only.
  - `empty`, `error`, `searching` and `label` are unchanged.

#### 9.5.6 Tenant isolation and authorization

- Both reads go through the root `customers` connection. They MUST NOT bypass `tenantReadAuthorizer`, `AuthGuard` or the `customers` roles. No tenant id comes from the client.
- The client’s `or` group MUST stay inside the authorizer’s `and`. A regression test (§9.7) MUST show that an `or` matching only another tenant’s customer’s email or phone returns no node and `totalCount` 0.
- The intake roles of `receiveLaundryOrder` (`TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT`; §4.4) are a subset of the `customers` read roles. No role is added or removed.
- **Relation-filter condition (A1).** Multi-Tenant §4.2 rules 1 and 4 already authorize relation fields and relation filters by the root operation (§9.2). The implementation MUST still include a test (§9.7 test 4) showing that a role able to query `bookings`, `invoices` or `laundryOrders` can select `customer { email phone }` in its own tenant. Then the widened relation filters reveal nothing those roles cannot already read, and the widening is accepted. If that test fails, the amendment returns to M2. M4 MUST NOT hide fields per relation by inventing its own mechanism.

#### 9.5.7 Performance

- No index or migration. Contains matching on three columns is a sequential scan within the tenant, as the Accepted `fullName` search already is. The exact-email read uses `ILIKE` without wildcards, which does not use `uq_customer_tenant_email`. It is bounded to one tenant’s rows.
- M4 MUST record, as evidence, the query plan and timing of both reads, including the contains read’s `totalCount`, against a single tenant seeded with at least 10,000 customers. The bar applies to each SQL statement a search sends: the contains node query, its `totalCount` count, the exact-email query, and that read’s count if M4 reuses an operation that selects `totalCount`. Each statement MUST have a database execution time under 100 ms at p95 over at least 20 runs of representative texts. The evidence MUST also report the sum of all statements for one search, because every debounced search sends all of them. If the evidence misses the bar, M4 returns to M2 with that evidence. A trigram index, or an exact-email filter that uses the existing `lower(email)` index, is then a separate decision.

### 9.6 Approaches and rationale

| Approach | Outcome |
| --- | --- |
| **A. Extend the `customers` filter allowlist with `email` and `phone`, OR-match in the client, pin an exact email with a second read of the same connection, for every search text.** | **Chosen.** It stays inside the paginated-collections invariant and the existing tenant authorizer, with no new endpoint, column or migration. The pin turns the owner’s discoverability requirement into a guarantee, not a likelihood. Cost: the library widens three relation filters and one sort enum (§9.5.6 gates this), and every search sends two reads. |
| B. A dedicated `searchCustomers(text)` query with server ranking and digit-normalized phone matching. | Rejected. A custom list resolver violates the platform rule that every new collection is a nestjs-query offset connection. Ranking and `regexp_replace` matching would need SQL outside the read stack, and tenant scoping would be hand-written instead of the shared authorizer. |
| C. Contains-only search (A without the pin), or a pin only when T contains `@`. | Rejected. A complete email is still a contains pattern. If more than 20 other customers’ names, phones or emails contain it, the owner of that email can fall off the page. That is unlikely but possible, and the owner asked for a guarantee. An `@` trigger would assume email syntax, which Customers & Properties §4.7 forbids (M3 round 1). |
| D. Load-more or paging in the picker. | Rejected by owner direction. Not needed once the pin exists. |
| E. A stored normalized phone column for digit-only matching. | Rejected for this slice. It needs a migration, and phone is not the identifier. Deferred (§9.10). |
| F. Show an address or “customer since” to tell namesakes apart. | Rejected by owner direction. Email already does this, because it is unique. |

### 9.7 Required regression coverage

These are product tests the implementation MUST include. They are not this document’s acceptance criteria (§9.9).

1. **API e2e, matching:** a `SCHEDULER` in tenant T1 finds a customer by a name fragment, a phone fragment as stored, and an email fragment, each in mixed case. A `%` or `_` in the text matches literally.
2. **API e2e, exact email:** with more than 20 namesakes in T1 who share a phone, and more than 20 other customers whose emails contain the target email as a substring, the exact read for the target’s complete email in changed case returns exactly that customer. The contains read counts that customer in its `totalCount`.
3. **API e2e, tenant isolation:** an `or` filter on `email` or `phone` that matches only a T2 customer returns no node and `totalCount` 0 for a T1 principal. A principal without a tenant gets no rows.
4. **API e2e, relation condition (§9.5.6):** the A1 check for `bookings`, `invoices` and `laundryOrders` readers.
5. **Schema allowlist:** `CustomerFilter` exposes exactly `and`, `or`, `id`, `fullName`, `createdAt`, `email`, `phone`. The paginated-collections allowlist test still passes for `customers`.
6. **Web, search variables:** the contains filter and the exact-email filter for every non-empty T, including a T with no `@`; escaping in both reads; no read for an empty T.
7. **Web, merge:** pinned first; no duplicate; at most 20 options; `truncated` per §9.5.4 when the pinned customer is on the contains page and when it is not; `loading` until both reads settle; `error` if either fails; no stale options for an older T.
8. **Web, rows:** line 2 is `phone · email`, `email` alone when phone is empty, or `phone` alone when email is empty. Two namesakes sharing a phone render different rows. The accessible name includes the email and not the separator. A long email wraps within the popup.
9. **Web, selection and copy:** the selected email line appears after a selection and clears on edit, and is absent for an empty email. The new hint and “more” copy render. Error, hint and selected line are all in `aria-describedby`. A catalog picker with no description is unchanged.
10. **Unchanged behavior:** the laundry order list search still filters on customer name only. Empty input sends no query.

### 9.8 Worked examples

Rows within a page follow `fullName ASC, id ASC`, and `id` is a UUID, so “first 20” and “19 of the 30” are not in numeric order. Fixtures MUST NOT assume numeric order.

Tenant T1 holds 25 customers named “Ana Reyes”, all with phone `555-1`, and emails `ana01@example.com` … `ana25@example.com`. It also holds “Ben Cruz”, phone `(555) 010-3`, email `ben@example.com`.

| T | Reads | Options shown | More line |
| --- | --- | --- | --- |
| `ana reyes` | contains + exact (no match) | First 20 Ana Reyes rows by `fullName, id`, each `555-1 · anaNN@example.com` | Yes (25 > 20) |
| `ana2` | contains + exact (no match) | `ana20@` … `ana25@` (6 rows) | No |
| `ANA25@EXAMPLE.COM` | contains + exact | Ana Reyes `ana25@example.com` (pinned, the only contains match) | No |
| `jo@x.com`, with T1 also holding 30 customers `a1jo@x.com` … `a30jo@x.com` and one `jo@x.com` (Jo Lim) | contains + exact | Jo Lim first (pinned), then 19 of the 30 others | Yes (31 > 20) |
| `555-1` | contains + exact (no match) | 20 of 25 Ana Reyes rows. Ben is not matched (`(555) 010-3` does not contain `555-1`) | Yes |
| `5550103` | contains + exact (no match) | None. Phone is matched as stored (§9.5.2 rule 3) | No |
| `ana@` | contains + exact (no match) | None. No email contains `ana@`, and none equals it | No |

### 9.9 Acceptance criteria for this amendment

M3 may accept this amendment only when all of the following hold:

- From §9.3 and §9.5 alone, a reviewer can see which sentences are added and which Accepted contracts stay unchanged.
- The search semantics (§9.5.2–§9.5.4) are complete enough that M4 invents no matching, ordering, count or state rule.
- The discoverability guarantee (§9.5.3) is stated and follows from verified facts (§9.2), not from assumptions.
- Tenant isolation and authorization (§9.5.6) rely on the existing authorizer, with a stated regression test. The relation-filter widening is either gated, as here, or rejected.
- No new collection type, column, index or migration is introduced, in line with the paginated-collections RFC and the owner direction.
- The author calls in §9.11 are each confirmed or declined by the owner.
- No task breakdown or implementation sequence is needed to understand the contract.

### 9.10 Deferrals

- Digit-only or normalized phone matching. This needs a stored normalized value or SQL outside the read stack. Phone is not an identifier.
- Multi-term search, where each word must match some field.
- A trigram or other index for contains search, or switching the exact-email read to the `lower(email)` index. Only if §9.5.7’s evidence requires it.
- Email or phone search on the laundry order list, `/app/customers`, bookings or invoices.
- Database `CHECK` constraints against an empty or whitespace-padded `email`, or an empty `phone`. These are write-contract changes for the customers module.
- Inline customer creation (§8.6, unchanged).

### 9.11 Author calls for owner confirmation

Owner direction (header row) fixed the outcome. These are the author’s choices about how to deliver it. **All ten confirmed by the owner, without changes, on 2026-12-10.**

1. **Approach A** (§9.6): extend the `customers` filter and pin an exact email with a second read, instead of a custom search endpoint.
2. **Exact-email pin on every search** (§9.5.3), instead of contains-only search, or a pin only when T contains `@`. Cost: two reads per search.
3. **One-term matching** (§9.5.2 rule 1). Multi-term search is deferred.
4. **Phone matched as stored**, with no digit normalization (§9.5.2 rule 3).
5. **Selected-customer email line** after a selection (§9.5.5). This goes slightly past “every search result”, because without it the dialog shows only a name that namesakes share.
6. **Row format** `phone · email`, with emails wrapping rather than cut off (§9.5.5).
7. **Copy:** the revised “more” line and the new hint (§9.5.5).
8. **Relation-filter widening accepted under the A1 check** (§9.5.6).
9. **Performance bar** (§9.5.7): under 100 ms database time per read, p95, at 10,000 customers in one tenant, as the bar for “no index”.
10. **Empty or whitespace-padded email residual** (§9.5.3): accepted for now, with the `CHECK` constraint deferred (§9.10).

## 10. Amendment #42 — collection intake and logistics coupling

| Field | Value |
| --- | --- |
| **Status** | **Draft** — 2026-12-11. Goes to M3 together with the [#42 specification](2026-12-11-laundry-logistics-design.md) and Amendment #42 to the [laundry invoices spec](2026-09-06-laundry-invoices-design.md#11-amendment-42--logistics-fee-lines). None moves to Accepted without the others. |
| **Date** | 2026-12-11 |
| **Tracking** | [#42](https://github.com/rexescario-dev/clensy-platform/issues/42) |
| **Kind** | Slice-local amendment of this architecture RFC. Not a second specification. |
| **Depends on** | This specification (Accepted, with Amendments #164 and #182). [Laundry collection & return delivery logistics](2026-12-11-laundry-logistics-design.md) (Draft, #42), which owns legs, their commands, fees and the web Logistics section. This section records only the delta to the order contract. |

### 10.1 What this amendment changes

1. **New status `AWAITING_COLLECTION`** (§4.3). `LaundryOrderStatus` has 16 values. It means: the order is booked and staff will collect the laundry; the shop does not hold it yet. `RECEIVED` keeps its meaning: the laundry is in the shop's custody.
2. **Matrix row added** (§4.3): **`AWAITING_COLLECTION`** → `RECEIVED`, `CANCELLED`. No other row changes. No edge leads into `AWAITING_COLLECTION`; it is only a creation status.
3. **Note 1 "Creation"** (§4.3) becomes: `receiveLaundryOrder` creates the order at `RECEIVED` when `intakeMethod = DROP_OFF`, and at `AWAITING_COLLECTION` when `intakeMethod = COLLECTION`. Neither is a transition, so neither calls `assertTransition`.
4. **Note 5 "`CANCELLED`"** (§4.3): `CANCELLED` is also legal from `AWAITING_COLLECTION`, which is before payment. The invariant "no order is ever both paid and cancelled" still holds.
5. **Note 6 "`REJECTED`"** is unchanged: rejection is an intake-inspection outcome, and the shop cannot inspect laundry it does not hold. An `AWAITING_COLLECTION` order the shop declines is cancelled.
6. **Note 10 "Total function"**: every one of the 16 statuses is a key in the policy map.
7. **New immutable field `intakeMethod`** (§4.2): `DROP_OFF | COLLECTION`, required, set at intake, never changed. Existing orders are `DROP_OFF`. It does not affect `fulfillmentType`, and `fulfillmentType`'s meaning (how finished laundry goes back; `PICKUP` = the customer collects it at the shop) is unchanged.
8. **`receiveLaundryOrder` input** (§4.4, §4.7) gains `intakeMethod`, `collection` and `returnDelivery`, as defined in #42 §4.9. Intake creates the order and its legs in one transaction.
9. **Logistics-driven transitions** (§4.4). `AWAITING_COLLECTION → RECEIVED` when the collection leg completes (audit `laundry_order.collected`) or is cancelled because the customer brought the laundry in (audit `laundry_order.received_without_collection`), and `AWAITING_DELIVERY → COMPLETED` when the return leg completes (audit `laundry_order.completed`), happen through a narrow laundry service that the logistics module calls inside its own transaction (#42 §4.7). That service asserts the transition as every other status write does. There is no public `markLaundryOrderCollected` mutation: the only ways to reach `RECEIVED` from `AWAITING_COLLECTION` are completing or cancelling the collection leg.
10. **`completeLaundryOrder` guard** (§4.4). From `AWAITING_DELIVERY`, it is refused while the order has an open return-delivery leg, one that is neither completed nor cancelled (#42 §4.7). `AWAITING_PICKUP → COMPLETED`, and `AWAITING_DELIVERY → COMPLETED` for an order with no leg, are unchanged.
11. **`laundryOrderActions` and the web** (§4.9, §8.4.4). `AWAITING_COLLECTION` gets a neutral status tone and label. The progress display starts with "Awaiting collection" for `COLLECTION` orders only. The order Actions section offers Cancel from `AWAITING_COLLECTION`, and does not offer Complete for an `AWAITING_DELIVERY` order whose return leg is open. The intake form's "delivery does not schedule a route" note is replaced by the return-delivery block (#42 §4.13).
12. **Migration** (§4.10): `laundry_order_status_enum` gains `AWAITING_COLLECTION`; `laundry_intake_method_enum` and `laundry_order_entity.intakeMethod NOT NULL DEFAULT 'DROP_OFF'` are added.
13. **Remainder sentences this amendment supersedes.** Where any of the following still say what is listed, items 1–12 govern:
    - §1 thesis: "a 15-state lifecycle", and "no structural coupling to … `Delivery`". The order is still not structurally coupled: it holds no leg id, and legs live in `modules/logistics`. Logistics drives two transitions through laundry's own service.
    - §3 `fulfillmentType`: "in this ticket an order is always an in-person drop-off". An order is now a drop-off or a collection (`intakeMethod`).
    - §4.3: "15 statuses" and the 15-value enum list.
    - §5 rationale "Customer-only order … laundry is a drop-off": a collection order is still customer-only; its address lives on the leg, not the order.
    - §8.4.4: "delivery does not schedule a route".
    - §2 and §4.10: "15 values" of `laundry_order_status_enum`; it has 16.
    - §4.2: `status` "starts at `RECEIVED`"; it starts at `RECEIVED` or `AWAITING_COLLECTION` (item 3).
    - §4.4 `receiveLaundryOrder` row ("create order at `RECEIVED`"), per item 3; and the `cancelLaundryOrder` row's source set, which gains `AWAITING_COLLECTION` (item 4). `cancelLaundryOrder`'s roles are unchanged.
    - §4.4 `completeLaundryOrder` row: it gains the guard in item 10.
    - §4.7: the `ReceiveLaundryOrderInput` shape, per item 8.
    - §6: "15-state matrix".
    - §4.9 Actions (kept by §8.4.4): the client action set is "(matrix-legal) ∩ (the order-local branch predicate — only `fulfillmentType`) ∩ (role)", and the client "MUST NOT reimplement any other domain rule". It becomes: (matrix-legal) ∩ (the `fulfillmentType` branch predicate) ∩ (**the open-return-leg predicate**: Complete is not offered from `AWAITING_DELIVERY` while the order has a return-delivery leg that is neither completed nor cancelled) ∩ (role). The open-return-leg predicate is the one added presentation predicate. The client still reimplements no other domain rule, and the server stays authoritative.
    - §8.4.4 progress "through the §4.3 happy path": for a `COLLECTION` order the path starts at `AWAITING_COLLECTION` (item 11).

### 10.2 What it does not change

Every other matrix row and note, including the prepaid gate (`PROCESSING` only from `PAID`) and the `fulfillmentType` branch out of `READY`. Pricing, weighing (still from `RECEIVED` and `WEIGHED` only, so it is refused for `AWAITING_COLLECTION` by the matrix alone), roles of every existing verb, and Amendments #164 and #182 except where item 11 names them. Existing orders need no backfill beyond the column default.

### 10.3 Acceptance for this amendment

- M3 checks it against the whole matrix, notes 1–10, the invariants, the roles, the progress display, invoice eligibility and the existing lifecycle tests.
- M3 accepts it together with the #42 specification and Amendment #42 to the invoices spec.
