# Laundry Collection & Return Delivery Logistics Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. **M5 has Accepted this plan. M6 was authorized by the owner on 2026-12-11 and is complete (see "M6 execution record").**

| Field | Value |
| --- | --- |
| Status | **Accepted** (M5 round 4), 2026-12-11 — M4 revision 4. M6 Complete; M7 Approved for merge (fresh review of the updated head plus the R7/R7b remediation, `m7-review-n-r2.md`; see "Branch update against main and M7 on the new head"); M8 N/A; M9 Complete; M10 N/A. **M6 Complete** 2026-12-11 (owner-authorized, subagent by subagent with a fresh reviewer per task). Committed in eight grouped commits on the owner's request and opened as [PR #273](https://github.com/rexescario-dev/clensy-platform/pull/273), then updated against `main` with the owner's approval. |
| M5 history | **Round 1** (2026-12-11, fresh independent reviewer, read-only, nothing executed; reviewed revision 1 uncommitted): **Returned for Revision**. Four blockers: (1) the new root operations are 8 mutations + 2 queries = 10, not 11 (counts 66 → 76, 68 → 78); (2) `laundry.module.di.spec.ts`, `billing.module.di.spec.ts` and `tenant-read-authorizers` turn red in Tasks 3–7 and were in no task, and the module-graph spec asserted edges before they exist; (3) Task 9 missed the direct `LaundryOrdersService` constructions and `receive` callers in seven suites, which `tsc` also type-checks; (4) Task 10 and Task 7 case 6 pin already-correct behavior without characterization records, and two named break runs would not make their tests fail. Decisions a, m, s, w, x, y verified. Revision 2 resolves all four and applies the non-blocking notes: see "M5 round 1 resolution". **Round 2** (same reviewer, revision 2): **Returned for Revision**. B1–B3 and most of B4 verified resolved. One blocker: the breaks for concurrency cases 3 and 5 disabled only the unique-index backstop, which the order lock and the in-transaction check keep from being reached, so the cases would still pass. Revision 3 restates both breaks and applies round 2 notes 1–5: see "M5 round 2 resolution". **Round 3** (same reviewer, revision 3): **Returned for Revision**. The round 2 blocker and notes verified resolved; one new blocker: Task 10 case 2 expected `SCHEDULED` after a fail, but scheduling from `FAILED` emits `RESCHEDULED` (spec §4.5). Revision 4 corrects that one word. **Round 4** (same reviewer, revision 4): **Accepted**, no plan blockers. Every round 1–3 verification still holds (counts 76 and 78, acyclic wiring, DI overrides, caller lists, characterization breaks, owner clarifications 1 and 2, web coverage, closeout inventory). Carried forward: the two "Notes for M9"; the case 3 break must read the existing leg outside the aborted transaction (an M6 edit); M7 needs a fresh independent reviewer on the most capable model. |
| Date | 2026-12-11 |
| Tracking issue | [#42](https://github.com/rexescario-dev/clensy-platform/issues/42) "Pickup, Delivery & Logistics for Laundry Orders" |
| Branch | `feat/42-laundry-logistics` (worktree `.worktrees/42-laundry-logistics`). It carries the Accepted spec, both Amendments #42, this plan and the implementation. One PR for spec, plan and implementation (process spec §2.8). |
| Implements (Accepted) | [Laundry Collection & Return Delivery Logistics](../specs/2026-12-11-laundry-logistics-design.md), **Accepted** 2026-12-11 (M3 round 3, fresh independent reviewer; owner confirmed §5.1 calls 1–13 and 4a with two clarifications, revision 4). [Amendment #42 to the lifecycle spec](../specs/2026-09-06-laundry-orders-lifecycle-design.md#10-amendment-42--collection-intake-and-logistics-coupling) (§10) and [Amendment #42 to the invoices spec](../specs/2026-09-06-laundry-invoices-design.md#11-amendment-42--logistics-fee-lines) (§11), Accepted with it. |
| Relies on (Accepted) | #39 payments (unchanged), #222 invoice voiding (unchanged), Customers & properties, Multi-tenant architecture (§4.2 relation fields, §4.4 composite FKs, release gate), Admin foundation. The [#222 plan](2026-12-09-invoice-voiding-plan.md) for the row-lock test helper and the migration-suite pattern. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. File names, helper names, copy keys, constraint names, error-message wording not fixed by the spec, task order and test layout are planning decisions, not product semantics. |
| Scope | `apps/api` (new `modules/logistics`; `modules/laundry`, `modules/billing`, `modules/customers` (one read), `modules/admins` (two reads); one migration; tests, release-gate fixtures and guard suites), `packages/client`, `packages/web`, `apps/web`, `docs/development/database-migrations.md`. No change to `modules/payments` or `@clensy/ui`. No new dependency. |
| Package names | `pnpm --filter api` is `apps/api`; `pnpm --filter web` is `apps/web`; `pnpm --filter @clensy/web` is `packages/web`; `pnpm --filter @clensy/client` is `packages/client`. |
| Pre-validation | **None.** No code in this plan ran before M5. Every `Expected:` line is a prediction until M6 records the result. |
| M7 | Application code, authorization, tenant isolation and schema change: `CLAUDE.md` requires a **fresh independent reviewer** on the most capable model, given the Accepted spec, this plan and the branch diff. |

**Goal:** Staff can book a collection of a customer's laundry and a return delivery of finished laundry, schedule, assign, start, complete, fail, retry and cancel each trip, see its full history, and have each non-zero trip fee invoiced exactly once.

**Architecture:** A new `modules/logistics` is split into a **core** Nest module (entities, leg writer, reads; no laundry dependency) and a **commands** module (leg commands and GraphQL; depends on laundry and billing). Laundry imports the core to create legs at intake and to guard `completeLaundryOrder`; billing imports the core to read fees. Logistics moves the order only through two new narrow `LaundryOrdersService` methods that take the caller's `EntityManager`. Every logistics write locks the order row first, then the leg. Invoice generation moves inside its transaction under the same order lock and copies fees as `kind`-tagged lines.

**Tech Stack:** NestJS 11, TypeORM (PostgreSQL), `@nestjs/graphql` + `@ptc-org/nestjs-query` 9.5, Jest (unit + e2e); Next.js / React, Apollo client codegen, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-laundry-logistics-design.md`, plus §10 of the lifecycle spec and §11 of the invoices spec. Executors read all three.

---

## Global Constraints

Copied from the Accepted spec. Every task includes them implicitly.

- Legs: at most one per `(tenantId, laundryOrderId, direction)`; directions `COLLECTION`, `RETURN_DELIVERY` (spec §3, §4.2). Statuses `UNSCHEDULED`, `SCHEDULED`, `EN_ROUTE`, `COMPLETED`, `FAILED`, `CANCELLED`; transitions exactly spec §4.4's table; `COMPLETED` and `CANCELLED` final; no `EN_ROUTE → SCHEDULED`.
- Address snapshot limits (spec §4.3), after trimming: `addressLabel` 1–100, `addressLine1` 1–200, `addressLine2` ≤200 or `null`, `city` 1–100, `region` 1–100, `postalCode` 1–20, `accessNotes` ≤1000 or `null`. Never truncated. The database, the GraphQL validation and the web form enforce the same limits; which layer checks which rule is spec §4.3 "Validation responsibilities" (M9 clarification). Exactly one of `propertyId` / `address` per leg input.
- Copied property that breaks a rule → `BadRequestException("Saved address field <field> is not valid for delivery: <rule>")`; property missing, other tenant or other customer → `NotFoundException`.
- Fee: integer, `0 ≤ fee ≤ 2_147_483_647`. Reasons (fail, cancel): trimmed, 1–500 characters.
- Status-from error: `BadRequestException("Laundry logistics leg cannot <verb> from <STATUS>")`. Final order: `BadRequestException("Laundry order is <STATUS>; its logistics legs can no longer change")` for `CANCELLED`, `REJECTED`, `REFUNDED`, `LOST`, `DAMAGED`, `COMPLETED`, except fee change on `COMPLETED`. Guard: `BadRequestException("Complete or cancel the return delivery to complete this order")`.
- Fee lock: `ConflictException` on fee change while the order has a non-`VOID` invoice; a non-zero fee on `createLaundryReturnDeliveryLeg` likewise refused; a zero fee allowed and the invoice is not touched.
- Lock order: order row (`pessimistic_write`), then leg row. Generation: order row, then reads legs unlocked.
- Roles (spec §4.9): `laundryLogistics` all six tenant roles; `assignableLaundryLogisticsStaff` O/OM/S; leg create, schedule, assign, start, fail, cancel O/OM/S; complete O/OM/S/CS; fee change O/OM/F; `receiveLaundryOrder` unchanged (O/OM/S/CS); a CS intake with `assignedStaffId` → `ForbiddenException`; CS may set `scheduledAt` at intake. `SUPER_ADMIN` is in no list.
- Audit: `laundry_logistics.<verb>` with `entityType: 'laundry_logistics'`; order transitions `laundry_order.collected`, `laundry_order.received_without_collection` (metadata `{ legId, reason }`), `laundry_order.completed` (metadata `{ via: 'return_delivery', legId }`); `laundry_order.received` gains metadata `{ intakeMethod }`.
- Event `actorStaffId` is always the authenticated caller (`user.id`), never the leg's assignment (owner clarification, spec §4.6).
- Invoice fee lines: `kind` `COLLECTION_FEE` / `RETURN_DELIVERY_FEE`, `description` `"Collection"` / `"Return delivery"`, `quantity 1`, `unit FLAT`, rate = amount = fee; zero fee → no line. `Invoice.lines` default sort `kind ASC, createdAt ASC, id ASC`.
- Migration: `ADD VALUE IF NOT EXISTS 'AWAITING_COLLECTION'` and nothing in the same run names that value. No `forwardRef`, no module cycle. No TypeORM relation decorator on a staff column (id-only FK).
- Every task's commit boots `AppModule` and leaves every pre-existing suite it touches passing. Every e2e command runs against a Test database (a name ending `_test`; the default `clensy_test` when `DB_NAME` is unset — `docs/development/testing-and-ci.md`), never the dev database `clensy`. `globalSetup` migrates it, so no separate `migration:run` is needed.
- App code goes through `@clensy/ui`; never import shadcn/ui directly (project memory). Use the `ui-ux` and `javascript-conventions` skills in M6.

## Review Focus

Failure modes the spec implies that are most likely to bite a real user. Each has a pinned test in the named task.

1. **A double click on "Complete", or a retry after a lost response.** The second request is refused (`cannot complete from COMPLETED`), the order moves once, one `COMPLETED` event and one audit row exist. Pinned: Task 6 Step 1 case 9; Task 14 Step 1 (the hook drops a second submit while in flight and refetches after a failure).
2. **A saved address with a blank city or a 250-character line, chosen at intake.** Nothing is created — neither the order nor any leg — and the message names the field. Pinned: Task 4 Step 1 cases 3–4; Task 9 Step 1 case 6.
3. **A time typed on the web is read back as a different time.** The web sends Manila wall time as an instant with `+08:00` and shows it back in Manila time. Pinned: Task 13 Step 1 (the intake mapper) and Task 14 Step 1 (the leg card), with 23:30 crossing UTC midnight.
4. **Staff disabled after being assigned.** The leg keeps the assignment and shows it marked disabled; assigning a disabled account is refused; the assignable list omits it. Pinned: Task 6 Step 1 case 7; Task 4 Step 1 case 10; Task 14 Step 1.
5. **The order is cancelled while its collection trip is on the road.** The leg stays `EN_ROUTE`, every further leg command is refused with the final-order message, and the page shows the leg inactive with no actions. Pinned: Task 6 Step 1 case 12; Task 14 Step 1.

---

## Planning decisions for M5 to confirm

| # | Decision | Why |
| --- | --- | --- |
| a | **Module wiring (spec §4.1).** `LogisticsCoreModule` (`modules/logistics/logistics-core.module.ts`) registers both logistics entities, imports `AuditModule`, `CustomersModule`, `AdminsModule`, and exports `LaundryLogisticsLegWriter` and `LaundryLogisticsReader`. It imports nothing from laundry or billing. `LogisticsModule` (`modules/logistics/logistics.module.ts`) imports `LogisticsCoreModule`, `LaundryModule`, `BillingModule`, `AdminsModule`, `AuditModule`, and provides `LaundryLogisticsService` and the resolvers; `AppModule` imports it. `LaundryModule` and `BillingModule` each add `LogisticsCoreModule` to their imports. Edges: Laundry→Core, Billing→Laundry, Billing→Core, Logistics→{Core, Laundry, Billing}. Acyclic; no `forwardRef`. | Spec §4.1 option "a logistics core with no laundry dependency". Intake and the `completeLaundryOrder` guard run inside laundry's transaction by calling the core with laundry's `EntityManager`. |
| b | **Core takes plain refs, never laundry types.** `LogisticsOrderRef = { id: string; tenantId: string; customerId: string }` is defined in `modules/logistics/domain/logistics-order-ref.ts`. Laundry builds it from its locked row. | Keeps the core free of laundry imports (enforced by Task 4's module-graph spec). |
| c | **Narrow laundry service (spec §4.7)** — three new public methods on `LaundryOrdersService`: `lockOrderForLogistics(manager, orderId, tenantId): Promise<LaundryOrderForLogistics>` (pessimistic lock by `{ id, tenantId }`, `NotFoundException` if missing; returns `{ id, tenantId, customerId, status, fulfillmentType, intakeMethod }`); `transitionForLogistics(manager, t: { orderId; tenantId; expectedStatus; targetStatus; action; actorId; metadata? }): Promise<void>` (re-locks — a no-op wait inside the same transaction — refuses unless `status === expectedStatus` with `BadRequestException("Laundry order is <STATUS>, not <EXPECTED>")`, then calls the existing private `transition`, which asserts the policy and audits; `transition` gains an optional `metadata` parameter it passes to `audit`); `lockOrderForInvoicing(manager, orderId, tenantId): Promise<OrderForInvoicing \| null>` (the existing projection, read under lock on the given manager). `getOrderForInvoicing` is removed once billing no longer calls it (M6 greps for other callers first). | Spec §4.7 and #38 §11.1 items 4, 7. `transition` stays "the only place `LaundryOrder.status` is written by a transition". |
| d | Laundry's private `audit(actorId, action, entityId, tenantId, metadata?)` gains the optional `metadata` (spec §4.12). | Spec. |
| e | **Leg command skeleton** (`LaundryLogisticsService.runLegCommand`): `dataSource.transaction(m => runAuditInTransaction(m, async () => { leg = m.findOneBy(LaundryLogisticsEntity, { id, tenantId }) → NotFound "Laundry logistics leg <id> not found"; order = laundry.lockOrderForLogistics(m, leg.laundryOrderId, tenantId); leg = m.findOne(… { lock: pessimistic_write }); body(m, order, leg) }))`. **Check order inside `body`:** (1) final order status (fee change exempts `COMPLETED`); (2) `LaundryLogisticsLegPolicy.assert(verb, leg.status)`; (3) the direction's order-status precondition (spec §4.4 table); (4) the no-op checks (same time, same staff, same fee); (5) input rules that need the database (staff active, fee lock). First failure wins. | Spec §4.5 order "resolve, lock order, re-read leg, check, write". Fixing the order makes the e2e messages deterministic. |
| f | **Leg policy** `LaundryLogisticsLegPolicy.assert(verb: LegVerb, from): LaundryLogisticsStatus` returns the target status. `LegVerb = 'schedule' \| 'assign staff' \| 'start' \| 'complete' \| 'fail' \| 'cancel'`. `schedule`: UNSCHEDULED/SCHEDULED/FAILED→SCHEDULED; `assign staff`: UNSCHEDULED/SCHEDULED/EN_ROUTE/FAILED→same; `start`: SCHEDULED→EN_ROUTE; `complete`: EN_ROUTE→COMPLETED; `fail`: SCHEDULED/EN_ROUTE→FAILED; `cancel`: UNSCHEDULED/SCHEDULED/EN_ROUTE/FAILED→CANCELLED. Fee change does not consult the policy (any status). The verb string is the `<verb>` in the spec's message. | Spec §4.4 "one domain policy object … every status write asserts it first". |
| g | **Order-precondition messages** (not fixed by the spec): start/complete with the wrong order status → `BadRequestException("A <collection\|return delivery> leg can <start\|complete> only while the order is <AWAITING_COLLECTION\|AWAITING_DELIVERY>")`; cancel of a collection leg when the order is not `AWAITING_COLLECTION` → the same shape with "be cancelled". Same-time reschedule → `"The leg is already scheduled for that time"`; same staff → `"That staff member is already assigned"` (or `"No staff member is assigned"` for a null-on-null); same fee → `"The fee is already <₱x.xx>"`; staff not assignable → `BadRequestException("Staff member <id> cannot be assigned")`; fee lock → `ConflictException("This order has an active invoice; void it before changing a logistics fee")`; return leg exists → `ConflictException("This order already has a return delivery")`. Peso formatting uses integer arithmetic (the #222 `formatPesos` shape, duplicated in logistics domain). | Fixed strings let e2e and web tests assert them. |
| h | **Sequence allocation:** `SELECT COALESCE(MAX("sequence"), 0) + 1 FROM "laundry_logistics_event_entity" WHERE "legId" = $1`, run inside the transaction after the order lock, once per appended event (several events of one command take consecutive values). `uq_laundry_logistics_event_leg_sequence` backs it. | Spec §4.6. Every event writer holds the order lock, so MAX+1 is race-free; the index turns a bug into a loud failure. |
| i | **Event rows written by `LaundryLogisticsLegWriter.appendEvent(manager, leg, type, actorStaffId, reason?)`**, which copies `status`, `scheduledAt`, `assignedStaffId`, `feeMinorUnits` from the leg as it stands after the write. Creation writes the leg in its final state, then appends `CREATED` with `{ status: UNSCHEDULED, scheduledAt: null, assignedStaffId: null }`, then `SCHEDULED` (status `SCHEDULED`, the time, no staff) when a time was given, then `STAFF_ASSIGNED` when staff was given — each with "the state after its own step" (spec §4.6). `appendEvent` takes an optional state override for creation. No code path updates or deletes an event; no database trigger (spec §4.6 makes it optional; #39 precedent). | Spec §4.6. |
| j | **Audit per command** (spec §4.12): one `laundry_logistics.<verb>` per command, `entityId` = leg id, metadata always includes `{ laundryOrderId, direction }` plus: created `{ feeMinorUnits, scheduledAt, assignedStaffId, sourcePropertyId }`; scheduled `{ scheduledAt }`; rescheduled `{ scheduledAt, previousScheduledAt }`; staff_assigned `{ assignedStaffId, previousAssignedStaffId }`; staff_unassigned `{ previousAssignedStaffId }`; en_route `{}`; completed `{ completedAt }`; failed `{ reason }`; cancelled `{ reason }`; fee_changed `{ feeMinorUnits, previousFeeMinorUnits }`. Dates as ISO strings. Creation at intake emits only `laundry_logistics.created` per leg (its metadata carries the time and staff). | Spec §4.12 "metadata carrying the changed values (and the previous values …)". |
| k | **Staff reads** in `AdminsService`: `findAssignableStaff(manager, staffId, tenantId): Promise<{ id; email; isActive } \| null>` (returns only an active, `TENANT`-scoped account of that tenant) and `listAssignableStaff(tenantId): Promise<Array<{ id; email }>>` (active, tenant-scoped, ordered by `email ASC`). Logistics core uses the first; the `assignableLaundryLogisticsStaff` query uses the second. Display of an assigned or acting account (which may since be disabled) uses `findStaffByIds(tenantId, ids): Promise<Array<{ id; email; isActive }>>`. | Spec §4.5 "active, in the caller's tenant, with a tenant scope"; §4.9 minimal `{ id, email, isActive }`. `AdminUserEntity` stays registered only by `AdminsModule`. |
| l | **Property read in the transaction:** `PropertiesService.getPropertyForCopy(manager, propertyId, tenantId): Promise<Property \| null>`. The core checks `property.customerId === order.customerId`. | Spec §4.3 "reads the property inside the write transaction, scoped by tenant". |
| m | **GraphQL shapes** are plain `@ObjectType`s served by one custom root, not nestjs-query DTOs: `LaundryLogistics { id, laundryOrderId, direction, address: LaundryLogisticsAddress!, sourcePropertyId, feeMinorUnits, scheduledAt, assignedStaff: LaundryLogisticsStaff, status, completedAt, lastFailureReason, createdAt, updatedAt, events: [LaundryLogisticsEvent!]! }`; `LaundryLogisticsEvent { id, sequence, type, status, scheduledAt, assignedStaff, feeMinorUnits, reason, actorStaff: LaundryLogisticsStaff!, occurredAt }`; `LaundryLogisticsStaff { id, email, isActive }`; `StaffOption { id, email }`. The service loads legs, events and the staff map in three tenant-scoped queries and the mapper builds the tree; there is no field resolver. **`tenantId` is not exposed** on any of these types. | Spec §4.9. Not exposing `tenantId` follows the laundry-billing guard's Case 0 rule for laundry types (`laundry-billing.tenant-isolation.e2e-spec.ts:359–404`), which Task 8 extends to `LaundryLogistics*`. Spec §4.9 says "all §4.2 fields"; **M5 to confirm this is a representation choice and not a spec change** (if M5 judges otherwise, the spec returns to M3 for one sentence). |
| n | **Mutation names and return types:** `createLaundryReturnDeliveryLeg(input): LaundryLogistics!`, `scheduleLaundryLogisticsLeg`, `assignLaundryLogisticsStaff`, `startLaundryLogisticsLeg`, `completeLaundryLogisticsLeg`, `failLaundryLogisticsLeg`, `cancelLaundryLogisticsLeg`, `changeLaundryLogisticsFee` — each returns the updated `LaundryLogistics!` with its events. The client refetches the order after complete and cancel. None matches the generated-CRUD or relation name patterns of `paginated-collections-allowlist.e2e-spec.ts:133–134`. | Spec §4.9 names. |
| o | **Inputs** (`modules/logistics/presentation/graphql/logistics.inputs.ts`): `LaundryLogisticsAddressInput` (the seven fields; `@Transform` trims each string first, then `@IsString()` + `@MaxLength(n)` per field, `@IsOptional()` on the two optional ones, so a padded value that fits after trimming is not refused at the DTO; the domain re-runs trimming, minimums and maximums, so a copied property gets the same rules); `LaundryLogisticsLegInput { propertyId?: ID; address?: LaundryLogisticsAddressInput; feeMinorUnits: Int (@IsInt @Min(0) @Max(2147483647)); scheduledAt?: DateTime (@IsDate); assignedStaffId?: ID }`; `CreateLaundryReturnDeliveryLegInput { laundryOrderId: ID } & leg fields`; `ScheduleLaundryLogisticsLegInput { legId, scheduledAt }`; `AssignLaundryLogisticsStaffInput { legId, assignedStaffId: ID (nullable) }`; `LaundryLogisticsLegRefInput { legId }`; `LaundryLogisticsReasonInput { legId, reason: String (@IsString) }`; `ChangeLaundryLogisticsFeeInput { legId, feeMinorUnits }`. `ReceiveLaundryOrderInput` gains `intakeMethod?: LaundryIntakeMethod` (default `DROP_OFF`), `collection?: LaundryLogisticsLegInput`, `returnDelivery?: LaundryLogisticsLegInput` (`@ValidateNested`, `@Type`). Id fields use `@IsString()` (the `CreateBookingInput` convention). | class-validator's `MaxLength` counts a surrogate pair as one character (M5 round 1 note), matching the domain's code points (decision p). |
| p | Lengths are counted in **Unicode code points** (`[...s].length`) after `trim()`, on server and web, for the address fields and reasons. | #222 decision b; matches PostgreSQL `varchar(n)` character semantics. |
| q | **Intake validation order** in `LaundryOrdersService.receive`: (1) `collection` present iff `intakeMethod = COLLECTION`, `returnDelivery` present iff `fulfillmentType = DELIVERY` → `BadRequestException("collection is required when intakeMethod is COLLECTION")` / `"… is not allowed …"`, same for `returnDelivery`; (2) an `assignedStaffId` in either leg input from a role outside O/OM/S → `ForbiddenException("Your role cannot assign staff")`; (3) the existing customer lookup; (4) the transaction: insert order (`AWAITING_COLLECTION` or `RECEIVED`), audit `laundry_order.received` `{ intakeMethod }`, then the collection leg, then the return leg, each through `LaundryLogisticsLegWriter.createLeg`. `ReceiveLaundryOrderCommand` gains `actorRole: Role`, `intakeMethod`, `collection?`, `returnDelivery?`. The role set constant `LOGISTICS_ASSIGN_ROLES` lives in `modules/logistics/domain/logistics-roles.ts` and the resolver role lists use the same constants. | Spec §4.9, §4.10 "a leg validation failure creates nothing". |
| r | **`completeLaundryOrder` guard:** `transitionVerb` gains an optional async precondition `(manager, order) => Promise<void>`. `complete` passes one that, when `order.status === AWAITING_DELIVERY`, calls `LaundryLogisticsReader.hasOpenReturnLeg(manager, order.id, order.tenantId)` and throws the guard message. Runs under the order lock. | Spec §4.7. |
| s | **`AWAITING_COLLECTION` position.** The TypeScript enum lists it first. The migration adds it with `ADD VALUE IF NOT EXISTS 'AWAITING_COLLECTION' BEFORE 'RECEIVED'`, so a status sort places it first; existing values keep their relative order (`laundry-order-list-filters.e2e-spec.ts:157–216` unchanged). | Lifecycle order; no existing row changes. |
| t | **Migration** `1791216000000-CreateLaundryLogistics` (class `CreateLaundryLogistics1791216000000`, first export). Constraint names: `fk_laundry_logistics_tenant`, `fk_laundry_logistics_order_tenant`, `fk_laundry_logistics_assigned_staff_tenant`, `uq_laundry_logistics_order_direction`, `uq_laundry_logistics_id_tenant`, `ck_laundry_logistics_fee`, `ck_laundry_logistics_scheduled_at`, `ck_laundry_logistics_completed_at`; `fk_laundry_logistics_event_tenant`, `fk_laundry_logistics_event_leg_tenant`, `fk_laundry_logistics_event_assigned_staff_tenant`, `fk_laundry_logistics_event_actor_tenant`, `uq_laundry_logistics_event_leg_sequence`, `ck_laundry_logistics_event_sequence` (`sequence >= 1`); index `uq_invoice_line_fee_kind` on `invoice_line_entity ("invoiceId", kind) WHERE kind <> 'ORDER_LINE'`. Columns: `varchar(100)` label/city/region, `varchar(200)` lines, `varchar(20)` postal code, `varchar(1000)` notes, `varchar(500)` `lastFailureReason` and event `reason`. All FKs `ON DELETE RESTRICT`. `down()` refuses (count in the message, before any DDL) while any leg exists, any order has `intakeMethod = 'COLLECTION'` or `status = 'AWAITING_COLLECTION'`, or any invoice line has `kind <> 'ORDER_LINE'`; then drops everything it created. The enum value `AWAITING_COLLECTION` is left in place by `down()` (PostgreSQL cannot drop an enum value without rebuilding the type, and no row uses it after the refusal check); the docs say so. | Spec §4.11. The CHECKs name only new logistics enum values (spec §4.11 rule). |
| u | **Test cleanup.** `removeTestTenants` deletes `laundry_logistics_event_entity`, then `laundry_logistics_entity`, both by `tenantId`, before `laundry_order_entity` (line 89). The admins suites' explicit no-`CASCADE` `TRUNCATE` list becomes `"laundry_logistics_event_entity", "laundry_logistics_entity", "payment_entity", "invoice_line_entity", "invoice_entity", "admin_user_entity"` and its comment names the new staff FKs. `laundry.service.e2e` and `billing.service.e2e` `TRUNCATE … CASCADE` lists add both logistics tables explicitly. New logistics suites take the laundry DB test lock (`laundry-db-test-lock.ts`); suites that also write invoices take the billing lock first, then the laundry lock (the `remove-test-tenants` order). | Agent-verified guard inventory (M4 recon): admins suites `:86–88` / `:78–80`. |
| v | **Release-gate world.** `Fixtures.logisticsLeg(world, { direction, status })` inserts a leg on the world's order plus one `CREATED` event (actor = the world's owner). `buildTenantWorld` calls it once per tenant, so both tables have rows (the Fixture test at `two-tenant-release-gate.e2e-spec.ts:101–122`); `Fixtures.laundryOrder` gains an `intakeMethod` option (default `DROP_OFF`). | Not `LAZILY_WRITTEN_TABLES`: these tables are written by fixtures directly. |
| w | **Rollback test mechanism** (spec §4.7, §7): the test installs a temporary trigger on `laundry_order_entity` — `BEFORE UPDATE … FOR EACH ROW WHEN (NEW."id" = '<order id>' AND NEW."status" = 'RECEIVED') EXECUTE FUNCTION test_fail_order_update()` raising an exception — runs `cancelLaundryLogisticsLeg` (and separately `completeLaundryLogisticsLeg`), asserts a 500-class error, and that the leg row, the event count and the audit rows for that leg are unchanged, then drops the trigger and function in `finally`. | Forces exactly the order write to fail, after the leg write, with no production test hook. |
| x | **Concurrency helper:** `row-lock-holder.ts` gains `holdLaundryOrderRowLock(dataSource, orderId)` (same shape as `holdInvoiceRowLock`). Ordered cases hold the order row, start call X, `waitForLockWaiters(1)`, start Y, `waitForLockWaiters(2)`, release. | #222 decision f. Every command in scope waits on the order row. |
| y | **Billing generation restructure** (#38 §11.1 item 7): the whole body of `generateFromOrder` moves into the transaction, in this order: `lockOrderForInvoicing` (NotFound) → `assertEligible` → active check (`ConflictException`) → predecessor lookup → `buildLinePayloads` → `LaundryLogisticsReader.listFeesForInvoicing(manager, orderId, tenantId)` → fee payloads → totals → number allocation → saves → audit. The pre-transaction `existing` check is removed (the in-transaction check plus the index remain). `EXCLUDED_STATUSES` gains `AWAITING_COLLECTION`. Order lines get `kind: ORDER_LINE`; fee lines are appended after them. `isInvoiceGenerationConflict` is unchanged: `uq_invoice_line_fee_kind` is a programming-error index and is rethrown (500). | #38 §11.1 items 2–8. |
| z | **Fee lock read:** `InvoicesService.hasActiveInvoice(manager, laundryOrderId, tenantId): Promise<boolean>` (`paymentStatus <> 'VOID'`). | Spec §4.8 "narrow billing read". |
| aa | **Pay-on-delivery button.** `InvoicePaymentsPanel` gains an optional `recordPaymentRequest?: number`. When the number changes to a new non-zero value and `canRecordPayment(role, status)` holds, the panel opens its own Record payment dialog (no new dialog). The laundry page's notice increments it and scrolls to the invoice section. | Recon: the dialog is private to the panel (`invoice-payments-panel.tsx:58–112,280`). Reuses it unchanged (D11). |
| ab | **Web time handling** reuses `apps/web/lib/manila-time.ts`: `manilaDateTimeLocalToIso(value)` (`"2026-12-12T09:30"` → `"2026-12-12T09:30:00+08:00"`, `null` for any other shape) and `toManilaDateTimeLocal(instant)`, plus the module's Manila formatter for display. Inputs are native `datetime-local`. No new helper. | Spec §4.5 "shown in Manila time". The #39 helpers have exactly these semantics (M5 round 1 note). |
| ac | **Web fee input** uses `parsePesosToMinorUnits` (`apps/web/lib/format-price.ts:16`); `0` is valid; the maximum is `2_147_483_647`. | Existing parser. |
| ad | **Web structure.** Pure rules in `packages/web/src/laundry/laundry-logistics-actions.ts` (`laundryLogisticsLegActions`, `hasOpenReturnLeg`, `isLegInactive`); `laundryOrderActions(status, fulfillmentType, role, openReturnLeg = false)` gains the open-return-leg predicate; progress gains `intakeMethod`. A new page section id `logistics` is inserted after `overview` in `LAUNDRY_ORDER_SECTIONS`. The mutation-lock owner union gains `'logistics'`. Copy under a new `logistics` key in `packages/web/src/i18n/messages/en/laundry.ts` (the only locale). | Recon of the web surfaces. |
| ae | The billing drawer (`apps/web/app/app/billing/page.tsx:293–309`) labels a fee line from `kind` (`t('logistics.invoiceLine.<kind>')`) and an order line from `description` as today. The laundry page renders no invoice lines today and does not start to. | Spec §4.13 "Invoice view". |

## File map

| File | Responsibility |
| --- | --- |
| `apps/api/src/modules/logistics/domain/*.ts` | `laundry-logistics-direction.ts`, `laundry-logistics-status.ts`, `laundry-logistics-event-type.ts`, `laundry-logistics.ts` (leg interface), `laundry-logistics-event.ts`, `laundry-logistics-address.ts` (`normalizeAddressSnapshot`), `laundry-logistics-reason.ts` (`normalizeLegReason`), `laundry-logistics-fee.ts` (`isValidFee`, `formatPesos`), `laundry-logistics-leg-policy.ts`, `logistics-order-ref.ts`, `logistics-roles.ts` |
| `apps/api/src/modules/logistics/infrastructure/persistence/{laundry-logistics.entity,laundry-logistics-event.entity,laundry-logistics-address.embeddable}.ts` | Entities |
| `apps/api/src/modules/logistics/application/services/{laundry-logistics-leg-writer,laundry-logistics-reader,laundry-logistics.service}.ts`, `…/commands/*.command.ts` | Core writer and reads; commands service |
| `apps/api/src/modules/logistics/presentation/graphql/{logistics.types,logistics.inputs,logistics.resolver,mappers}.ts` | GraphQL |
| `apps/api/src/modules/logistics/{logistics-core.module,logistics.module}.ts`, `apps/api/src/app/app.module.ts` | Wiring (decision a) |
| `apps/api/src/modules/logistics/tests/**` | Unit specs, module-graph spec |
| `apps/api/src/modules/laundry/**` | Status, intake method, policy row, narrow service, intake, guard, inputs, `LaundryOrder.intakeMethod` |
| `apps/api/src/modules/billing/**` | `InvoiceLineKind`, line `kind`, in-transaction generation, fee lines, `hasActiveInvoice`, `InvoiceLineType.kind` |
| `apps/api/src/modules/customers/application/services/properties.service.ts`, `apps/api/src/modules/admins/application/services/admins.service.ts` | One property read; three staff reads |
| `apps/api/src/platform/database/migrations/1791216000000-CreateLaundryLogistics.ts`, `apps/api/src/platform/database/data-source.ts` | Migration; CLI entity list |
| `apps/api/test/create-laundry-logistics.migration.e2e-spec.ts` | Migration suite |
| `apps/api/test/logistics.service.e2e-spec.ts`, `logistics.e2e-spec.ts`, `logistics.concurrency.e2e-spec.ts`, `logistics-billing.e2e-spec.ts`, `logistics.tenant-isolation.e2e-spec.ts` | New API e2e |
| `apps/api/test/helpers/{seed-tenant-admin,row-lock-holder}.ts`, `apps/api/test/release-gate/{role-matrix,two-tenant-world,probes/index,probes/logistics}.ts`, `root-operation-inventory.ts` | Fixtures, gate |
| Existing suites (Task 3, 8, 9 Files lists) | Coupled updates |
| `docs/development/database-migrations.md` | Registered entities; hand-written objects |
| `packages/client/src/operations/{logistics,laundry,billing}.graphql`, `packages/client/src/generated/graphql.ts`, `packages/client/src/laundry-operations.test.ts` | Client |
| `packages/web/src/laundry/*`, `packages/web/src/i18n/messages/en/laundry.ts` | Pure rules, progress, status, fieldsets, copy |
| `apps/web/components/laundry/{create-laundry-order-dialog,laundry-logistics-section,laundry-logistics-leg-card,laundry-logistics-leg-dialogs,laundry-logistics-address-fields,pay-on-delivery-notice}.tsx`, `apps/web/components/billing/invoice-payments-panel.tsx`, `apps/web/lib/{use-laundry-logistics,laundry-order-page,use-laundry-mutation-lock}.ts`, `apps/web/app/app/laundry/[id]/page.tsx`, `apps/web/app/app/billing/page.tsx` | Web |

---

## Task 1: Logistics domain

**Type:** `code` · **Spec:** §3, §4.2–§4.6

**Files:**
- Create: the `modules/logistics/domain/*.ts` files in the file map.
- Test: `apps/api/src/modules/logistics/tests/domain/{laundry-logistics-leg-policy,laundry-logistics-address,laundry-logistics-reason,laundry-logistics-fee}.spec.ts`

**Interfaces:**
- Produces: enums `LaundryLogisticsDirection { COLLECTION, RETURN_DELIVERY }`, `LaundryLogisticsStatus { UNSCHEDULED, SCHEDULED, EN_ROUTE, COMPLETED, FAILED, CANCELLED }`, `LaundryLogisticsEventType` (the ten values of spec §4.6, that order). Interfaces `LaundryLogistics`, `LaundryLogisticsAddressSnapshot`, `LaundryLogisticsEvent` (spec §4.2, §4.3, §4.6 fields). `ADDRESS_LIMITS` (the §4.3 table). `normalizeAddressSnapshot(raw: RawAddress): { ok: true; address: LaundryLogisticsAddressSnapshot } | { ok: false; field: keyof LaundryLogisticsAddressSnapshot; rule: 'required' | 'tooLong' }`. `REASON_MAX_LENGTH = 500`; `normalizeLegReason(raw): { ok: true; reason } | { ok: false; error: 'empty' | 'tooLong' }`. `MAX_FEE_MINOR_UNITS = 2_147_483_647`; `isValidFee(n: number): boolean`; `formatPesos(minor: number): string`. `LaundryLogisticsLegPolicy` (decision f) with `LegVerb`. `LogisticsOrderRef` (decision b). `LOGISTICS_OPERATE_ROLES`, `LOGISTICS_COMPLETE_ROLES`, `LOGISTICS_FEE_ROLES`, `LOGISTICS_ASSIGN_ROLES` (= operate), `LOGISTICS_VIEW_ROLES` (spec §4.9).

- [ ] **Step 1: Write the failing tests.**
  - Policy: a 6×6 sweep per verb against an `EXPECTED` table copied from spec §4.4 / decision f; every refused pair throws `BadRequestException` with message `Laundry logistics leg cannot <verb> from <STATUS>` (for example `cannot start from FAILED`, `cannot complete from SCHEDULED`); `EN_ROUTE` + `schedule` throws (no `EN_ROUTE → SCHEDULED`); `COMPLETED` and `CANCELLED` refuse every verb.
  - Address: trims every field; `addressLine2: '   '` → `null`; `accessNotes: ''` → `null`; `city: '  '` → `{ ok: false, field: 'city', rule: 'required' }`; `'a'.repeat(200)` line ok, 201 → `tooLong`; `postalCode` 20 ok / 21 `tooLong`; `accessNotes` 1000 ok / 1001 `tooLong`; `'😀'.repeat(100)` label ok (code points, decision p); the first failing field in the §4.3 table order is reported.
  - Reason: `'  Gate closed  '` → `'Gate closed'`; `'   '` → `empty`; 500 ok, 501 `tooLong`; 500 emoji ok.
  - Fee: `0`, `150`, `2_147_483_647` valid; `-1`, `1.5`, `2_147_483_648`, `NaN` invalid. `formatPesos(15050)` → `'₱150.50'`, `formatPesos(5)` → `'₱0.05'`.
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/logistics/tests/domain`. Expected: FAIL (modules not found).
- [ ] **Step 3: Implement** the domain files (plain TS; `@nestjs/common` exceptions only in the policy, the `LaundryOrderStatusTransitionPolicy` precedent).
- [ ] **Step 4: Run** the Step 2 command and `pnpm --filter api exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): logistics domain rules`.

## Task 2: Laundry domain — `AWAITING_COLLECTION`, `intakeMethod`, matrix row

**Type:** `code` · **Spec:** lifecycle §10.1 items 1–7

**Files:**
- Create: `apps/api/src/modules/laundry/domain/laundry-intake-method.ts`
- Modify: `laundry-order-status.ts` (first value, decision s), `laundry-order-status-transition-policy.ts` (row `AWAITING_COLLECTION: [RECEIVED, CANCELLED]`), `laundry-order.ts` (`intakeMethod: LaundryIntakeMethod`, with the immutability comment), `apps/api/src/modules/laundry/tests/domain/laundry-order-status-transition-policy.spec.ts` (`EXPECTED` row, "16x16" in the comment line 9 and `describe` line 40, "16 statuses" line 106, `toHaveLength(16)` line 110)

**Interfaces:**
- Produces: `LaundryIntakeMethod { DROP_OFF = 'DROP_OFF', COLLECTION = 'COLLECTION' }` (registered as a GraphQL enum in Task 9). `LaundryOrder.intakeMethod`, and the matching `LaundryOrderEntity` column `@Column({ type: 'enum', enum: LaundryIntakeMethod, enumName: 'laundry_intake_method_enum', default: LaundryIntakeMethod.DROP_OFF })`, added together so `LaundryOrderEntity implements LaundryOrder` compiles.
- **Exception to "every commit boots":** this commit adds an entity column whose migration is Task 3, so it runs unit tests and `tsc` only; Task 3 must be the next commit, and its Step 5 is the boot and e2e check for both.

- [ ] **Step 1: Update the policy spec** with the new row, `AWAITING_COLLECTION → RECEIVED` and `→ CANCELLED` legal, every other target refused, nothing leads into `AWAITING_COLLECTION`, 16 statuses.
- [ ] **Step 2: Run** `pnpm --filter api test -- laundry-order-status-transition-policy`. Expected: FAIL.
- [ ] **Step 3: Implement** the enum value, the row, `LaundryIntakeMethod`, the domain field and entity column.
- [ ] **Step 4: Run** `pnpm --filter api test` and `pnpm --filter api exec tsc --noEmit`. Expected: PASS (unit only; the schema change lands with the migration in Task 3).
- [ ] **Step 5: Commit** `feat(42): AWAITING_COLLECTION status and intake method in the laundry domain`.

## Task 3: Persistence and migration

**Type:** `code` · **Spec:** §4.2, §4.3, §4.6, §4.11; lifecycle §10.1 item 12; invoices §11.1 item 1

**Files:**
- Create: the three logistics persistence files, `logistics-core.module.ts` (shell: `TypeOrmModule.forFeature([LaundryLogisticsEntity, LaundryLogisticsEventEntity])` only, so `autoLoadEntities` and the fixtures see the entities), `1791216000000-CreateLaundryLogistics.ts`, `apps/api/src/modules/billing/domain/invoice-line-kind.ts`, `apps/api/test/create-laundry-logistics.migration.e2e-spec.ts`
- Modify: `laundry.module.ts` (imports `LogisticsCoreModule`, the first edge of decision a), `invoice-line.ts` (`kind`), `invoice-line.entity.ts` (`kind` column, enum `invoice_line_kind_enum`, default `ORDER_LINE`, header comment naming `uq_invoice_line_fee_kind` as hand-written), `invoices.service.ts` (order lines get `kind: InvoiceLineKind.ORDER_LINE`, so nothing relies on the default), `data-source.ts` (two entities), `apps/api/test/helpers/seed-tenant-admin.ts`, `admins.service.e2e-spec.ts`, `admins.service.disable-concurrency.e2e-spec.ts`, `laundry.service.e2e-spec.ts`, `billing.service.e2e-spec.ts` (decision u), `apps/api/test/release-gate/two-tenant-world.ts` (decision v), `apps/api/test/remove-test-tenants.e2e-spec.ts` (adds one leg and one event to its graph and asserts both are removed), `apps/api/src/modules/laundry/tests/laundry.module.di.spec.ts` (the fake `DataSource` gains what `TypeOrmModule.forFeature` needs, or the spec overrides the two logistics repository tokens, `getRepositoryToken(LaundryLogisticsEntity)` and `getRepositoryToken(LaundryLogisticsEventEntity)`, as it does the laundry ones), `apps/api/test/tenant-read-authorizers.e2e-spec.ts` (`CUSTOM_SURFACE_ENTITIES` gains `LaundryLogisticsEntity` and `LaundryLogisticsEventEntity`, reason "Read only via `laundryLogistics`; LaundryLogisticsService scopes by the principal tenant (#42)" — moved here from Task 8 so the guard never goes red), `docs/development/database-migrations.md` (registered entities line 23; a `### 1791216000000-CreateLaundryLogistics` section in the CreatePayments style)

**Interfaces:**
- Produces: `LaundryLogisticsEntity implements LaundryLogistics` (embedded `LaundryLogisticsAddressEmbeddable` with `prefix: false` so columns are flat), `LaundryLogisticsEventEntity implements LaundryLogisticsEvent`; plain `@Column`s for `assignedStaffId`, `actorStaffId`, `sourcePropertyId`, `laundryOrderId`, `legId` (no relation decorators). `InvoiceLineKind { ORDER_LINE, COLLECTION_FEE, RETURN_DELIVERY_FEE }`. `Fixtures.logisticsLeg(world, opts)`.

- [ ] **Step 1: Write the failing migration suite**, in the `add-invoice-voiding.migration.e2e-spec.ts` pattern (`ScratchDatabases`, `migrationsBefore('1791216000000')`). Seed two tenants with a staff admin, a laundry order, an invoice and a line, then run `up`. Cases:
  1. `up` succeeds; existing orders have `intakeMethod = 'DROP_OFF'`; existing lines `kind = 'ORDER_LINE'`.
  2. After `up` commits, a new transaction can insert an order with `status = 'AWAITING_COLLECTION'`; `enum_range` lists it immediately before `RECEIVED`.
  3. Each decision t constraint and index exists (names asserted from `pg_constraint` / `pg_indexes`); `uq_invoice_line_fee_kind`'s definition contains `WHERE (kind <> 'ORDER_LINE'`.
  4. `ck_laundry_logistics_scheduled_at`: null `scheduledAt` accepted for `UNSCHEDULED` and `CANCELLED`, rejected for `SCHEDULED`, `EN_ROUTE`, `FAILED`, `COMPLETED`.
  5. `ck_laundry_logistics_completed_at` rejects `COMPLETED` without `completedAt` and `completedAt` on a non-`COMPLETED` leg. `ck_laundry_logistics_fee` rejects `-1`.
  6. Composite FKs reject: a leg on the other tenant's order; an assigned staff id of the other tenant; an event on the other tenant's leg; an actor of the other tenant.
  7. `uq_laundry_logistics_order_direction` rejects a second `COLLECTION` leg on one order; `uq_laundry_logistics_event_leg_sequence` rejects a duplicate `(legId, sequence)`.
  8. `uq_invoice_line_fee_kind` rejects a second `COLLECTION_FEE` line on one invoice and accepts two `ORDER_LINE` lines.
  9. Varchar limits: a 201-character `addressLine1` is rejected by the column.
  10. `down` refuses (no change, message names the condition and count) with a leg present; with a `COLLECTION` order; with a fee line. On a clean database, `down` drops every object `up` created and leaves `AWAITING_COLLECTION` in the enum.
- [ ] **Step 2: Run** `pnpm --filter api test:e2e -- create-laundry-logistics`. Expected: FAIL.
- [ ] **Step 3: Implement** the entities, `InvoiceLineKind` and the migration (raw SQL, CreatePayments style; header comment lists entity metadata vs hand-written objects and repeats the "first export" rule and the "value not used in the same run" rule).
- [ ] **Step 4: Fixtures and cleanup** (decisions u, v); docs.
- [ ] **Step 5: Run** `pnpm --filter api test`, `pnpm --filter api exec tsc --noEmit`, and `pnpm --filter api test:e2e -- create-laundry-logistics remove-test-tenants admins.service laundry.service billing.service two-tenant-release-gate tenant-snapshot migration-files tenant-read-authorizers`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(42): logistics tables, intake method and invoice line kind migration`.

## Task 4: Logistics core — leg writer, reads, staff and property reads

**Type:** `code` · **Spec:** §4.1, §4.3, §4.5 (create), §4.6, §4.8 (fees read), §4.12

**Files:**
- Create: `laundry-logistics-leg-writer.ts`, `laundry-logistics-reader.ts`, `apps/api/src/modules/logistics/tests/logistics.module-graph.spec.ts`, `apps/api/test/logistics.service.e2e-spec.ts` (first cases)
- Modify: `logistics-core.module.ts` (imports, providers, exports of decision a), `admins.service.ts` (decision k), `properties.service.ts` (decision l), their unit specs, `laundry.module.di.spec.ts` (overrides for what the core now imports: `AdminsModule`'s `AdminUserEntity` and `TenantEntity` repositories, and the `AUDIT_LOGGER` the writer injects, as the spec already does for laundry)

**Interfaces:**
- Consumes: Task 1 domain; Task 3 entities.
- Produces:
  - `LaundryLogisticsLegWriter.createLeg(manager, order: LogisticsOrderRef, direction, input: LegCreateInput, actorStaffId: string): Promise<LaundryLogisticsEntity>` where `LegCreateInput = { propertyId?: string; address?: RawAddress; feeMinorUnits: number; scheduledAt?: Date | null; assignedStaffId?: string | null }`. Validates exactly-one address source, fee, staff (`findAssignableStaff`), resolves and normalizes the address, inserts, appends events (decision i), audits `laundry_logistics.created` (decision j).
  - `LaundryLogisticsLegWriter.appendEvent(manager, leg, type, actorStaffId, reason?: string | null, stateOverride?)`; `nextSequence` (decision h) is private.
  - `LaundryLogisticsLegWriter.audit(actorId, action, leg, metadata)`.
  - `LaundryLogisticsReader.hasOpenReturnLeg(manager, orderId, tenantId): Promise<boolean>`; `findLeg(manager, orderId, tenantId, direction): Promise<LaundryLogisticsEntity | null>`; `listFeesForInvoicing(manager, orderId, tenantId): Promise<Array<{ legId: string; direction: LaundryLogisticsDirection; feeMinorUnits: number }>>` (COLLECTION first); `listLegsWithEvents(orderId, tenantId): Promise<LegWithEvents[]>` (legs by direction, events by `sequence ASC`).
  - Admins and properties reads (decisions k, l).

- [ ] **Step 1: Write the failing tests.** Module graph spec (static, reads module source files): `logistics-core.module.ts` imports nothing from `modules/laundry` or `modules/billing`; no file under `modules/{laundry,billing,logistics}` contains `forwardRef`; the edges that exist at this task hold (Laundry→Core). Task 6 extends the spec with Logistics→{Core, Laundry, Billing}, and Task 7 with Billing→Core; each extension is that task's first failing assertion. Service e2e (`logistics.service.e2e-spec.ts`, Nest testing module with `AppModule`, the laundry lock; orders inserted through `LaundryOrdersService.receive` as `DROP_OFF`/`PICKUP`, then legs created through `createLeg` inside a test transaction):
  1. A typed address creates an `UNSCHEDULED` leg with events `[CREATED]`, sequence `[1]`, and one `laundry_logistics.created` audit row.
  2. `scheduledAt` + `assignedStaffId` create a `SCHEDULED` leg with events `CREATED(UNSCHEDULED, null, null)`, `SCHEDULED(SCHEDULED, t, null)`, `STAFF_ASSIGNED(SCHEDULED, t, s)`, sequences `1, 2, 3`.
  3. A `propertyId` copies and trims the property's fields and sets `sourcePropertyId`; then `PropertiesService.update` on that property leaves the leg's address unchanged (spec §7 independence).
  4. A property with `city = ' '` (inserted directly) → `BadRequestException('Saved address field city is not valid for delivery: required')`; a 201-character line → `…: too long`; nothing inserted.
  5. A property of another customer, of another tenant, or missing → `NotFoundException`.
  6. Both `propertyId` and `address`, or neither → `BadRequestException`.
  7. A disabled staff account, another tenant's staff, or a platform admin → `BadRequestException('Staff member <id> cannot be assigned')`.
  8. `hasOpenReturnLeg` is true for `UNSCHEDULED`/`SCHEDULED`/`EN_ROUTE`/`FAILED` return legs and false for `COMPLETED`, `CANCELLED`, a collection leg, or none.
  9. `listFeesForInvoicing` returns both legs, collection first, including zero fees; another tenant's id returns `[]`.
  10. `AdminsService.listAssignableStaff` returns the tenant's active tenant-scoped accounts by email, omitting a disabled account, another tenant's accounts and platform admins; `findStaffByIds` still returns a disabled account with `isActive: false`.
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/logistics src/modules/admins src/modules/customers` and `pnpm --filter api test:e2e -- logistics.service`. Expected: FAIL.
- [ ] **Step 3: Implement** the writer, reader, reads and the full `LogisticsCoreModule`. `AppModule` reaches the core only through `LaundryModule`'s import (Task 3); it does not import the core directly.
- [ ] **Step 4: Run** the Step 2 commands and `tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): logistics core leg writer and reads`.

## Task 5: Laundry narrow service

**Type:** `code` · **Spec:** §4.7; lifecycle §10.1 item 9; invoices §11.1 items 4, 7

**Files:**
- Modify: `laundry-orders.service.ts` (decisions c, d), `apps/api/src/modules/laundry/application/services/laundry-order-for-logistics.ts` (create), `laundry-orders.service.spec.ts`

**Interfaces:**
- Produces: decision c's three methods and `LaundryOrderForLogistics`. `audit(..., metadata?)`.

- [ ] **Step 1: Write the failing unit tests** (mock manager, the existing spec's style): `lockOrderForLogistics` locks `{ id, tenantId }` with `pessimistic_write` and throws `NotFoundException` when missing; `transitionForLogistics` with `expectedStatus` ≠ the locked status throws `BadRequestException('Laundry order is CANCELLED, not AWAITING_COLLECTION')` and writes nothing; with a match it asserts the policy (a spy on `assertTransition` is called with `(AWAITING_COLLECTION, RECEIVED)`), updates the status and audits `{ action, entityType: 'laundry_order', metadata }`; an illegal target (policy refusal) writes nothing; `lockOrderForInvoicing` returns the existing projection read on the given manager under lock, or `null`.
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/laundry`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the Step 2 command, `tsc --noEmit`, and the boot check `pnpm --filter api test:e2e -- laundry.service`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): narrow laundry service for logistics and invoicing`.

## Task 6: Logistics commands

**Type:** `code` · **Spec:** §4.4, §4.5, §4.7, §4.8 (fee lock), §4.10, §4.12

**Files:**
- Create: `laundry-logistics.service.ts`, `application/commands/*.command.ts`, `logistics.module.ts` (providers only; resolvers in Task 8)
- Modify: `invoices.service.ts` (`hasActiveInvoice`, decision z), `invoices.service.spec.ts`, `app.module.ts` (import `LogisticsModule`), `logistics.service.e2e-spec.ts`, `logistics.module-graph.spec.ts` (the `LogisticsModule` edges)

**Interfaces:**
- Consumes: Task 4 writer/reader; Task 5 narrow service; `InvoicesService.hasActiveInvoice`.
- Produces: `LaundryLogisticsService` methods, each taking `{ actorId, tenantId, … }` and returning `Promise<LaundryLogisticsEntity>`: `createReturnDeliveryLeg({ laundryOrderId, ...LegCreateInput })`, `schedule({ legId, scheduledAt })`, `assignStaff({ legId, assignedStaffId: string | null })`, `start({ legId })`, `complete({ legId })`, `fail({ legId, reason })`, `cancel({ legId, reason })`, `changeFee({ legId, feeMinorUnits })`; plus `listForOrder(orderId, tenantId)` and `listAssignableStaff(tenantId)`.

- [ ] **Step 1: Write the failing service e2e cases** (`logistics.service.e2e-spec.ts`; orders at a given status are set up with `receive` and direct status updates in the test, the existing `laundry.service.e2e` style; actors are two staff accounts A and B):
  1. schedule `UNSCHEDULED` → `SCHEDULED`, event `SCHEDULED`; reschedule → event `RESCHEDULED` with the new time; same time → `'The leg is already scheduled for that time'`.
  2. start requires the order status of decision g (return leg while order `PROCESSING` → the start message); start from `UNSCHEDULED` → `cannot start from UNSCHEDULED`.
  3. Collection complete: leg `COMPLETED` with `completedAt`, order `AWAITING_COLLECTION → RECEIVED`, audit `laundry_order.collected`.
  4. Return complete: order `AWAITING_DELIVERY → COMPLETED`, audit `laundry_order.completed` with metadata `{ via: 'return_delivery', legId }`.
  5. Fail → reschedule → start → complete on one row: events `…, FAILED(reason), RESCHEDULED, EN_ROUTE, COMPLETED`, gap-free sequence, `lastFailureReason` kept, fee unchanged in every event.
  6. Fail with `'   '` → `BadRequestException`, nothing written; 501 characters → refused.
  7. assignStaff set → `STAFF_ASSIGNED`; to `null` → `STAFF_UNASSIGNED`; same value → refused; disabled account → refused; an already-assigned account disabled later stays on the leg.
  8. **History actor (owner clarification 1):** leg assigned to A; B starts and completes: those events have `actorStaffId = B`, `assignedStaffId = A`. A leg started with no assignment: actor set, `assignedStaffId` null.
  9. **Retry after success:** a second complete → `cannot complete from COMPLETED`; still one `COMPLETED` event and one `laundry_order.collected` audit (Review Focus 1).
  10. Cancel collection (`SCHEDULED`) → leg `CANCELLED`, order `RECEIVED`, audit `laundry_order.received_without_collection` `{ legId, reason }`, event `CANCELLED` with the reason; fee unchanged. Cancel an `UNSCHEDULED` leg → `scheduledAt` stays null.
  11. Cancel return leg → order stays `AWAITING_DELIVERY`; then `LaundryOrdersService.complete` succeeds; the cancelled leg refuses complete, schedule and cancel (`cannot … from CANCELLED`).
  12. Order cancelled while `AWAITING_COLLECTION` with an `EN_ROUTE` collection leg: the leg is unchanged, and schedule, assign, start, complete, fail, cancel and fee change all fail with `'Laundry order is CANCELLED; its logistics legs can no longer change'` (Review Focus 5).
  13. Fee change: `FEE_CHANGED` event and audit with previous value; same fee refused; allowed on a `CANCELLED` leg; allowed on a `COMPLETED` order with no active invoice; with an active invoice → `ConflictException`.
  14. `createReturnDeliveryLeg`: refused for a `PICKUP` order, a `COMPLETED` or final order, and when a return leg exists (`ConflictException`); a non-zero fee with an active invoice → `ConflictException`; **zero fee with an active invoice is created and the invoice's lines, subtotal and total are unchanged** (owner clarification 2).
  15. A leg id of another tenant → `NotFoundException` for every command.
- [ ] **Step 2: Run** `pnpm --filter api test:e2e -- logistics.service` and `pnpm --filter api test -- invoices.service logistics.module-graph`. Expected: FAIL.
- [ ] **Step 3: Implement** decision e's skeleton and each command. Collection complete/cancel call `transitionForLogistics` with `expectedStatus: AWAITING_COLLECTION, targetStatus: RECEIVED`; return complete with `AWAITING_DELIVERY → COMPLETED`. `createReturnDeliveryLeg` locks the order, checks `fulfillmentType = DELIVERY` and status, calls `findLeg` (the existence check under the lock), then the fee lock for a non-zero fee, then `createLeg`; a unique violation of `uq_laundry_logistics_order_direction` maps to the same `ConflictException`.
- [ ] **Step 4: Run** the Step 2 commands and `tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): logistics leg commands`.

## Task 7: Billing — fee lines, in-transaction generation, `kind` sort

**Type:** `code` · **Spec:** §4.8; invoices §11.1 items 1–9

**Files:**
- Modify: `billing.module.ts` (imports `LogisticsCoreModule`), `invoices.service.ts` (decision y), `invoice-line.type.ts` (`@FilterableField(() => InvoiceLineKind) kind`, `registerEnumType(InvoiceLineKind, { name: 'InvoiceLineKind' })`), `invoice.type.ts` (`lines` default sort `kind ASC, createdAt ASC, id ASC`), `mappers.ts`, `invoices.service.spec.ts` (rewritten for the in-transaction flow: every refusal now happens inside `dataSource.transaction`), `apps/api/test/billing.service.e2e-spec.ts` (its `buildInvoicesService` constructs `InvoicesService` directly and passes the new `LaundryLogisticsReader`; the #222 M5 blocker 2 precedent), `apps/api/test/paginated-collections-allowlist.e2e-spec.ts` (`InvoiceLineSortFields` `['createdAt', 'id', 'kind']`), `apps/api/src/modules/billing/tests/billing.module.di.spec.ts` (`overrideModule(LogisticsCoreModule)` with a fake module that exports a `LaundryLogisticsLegWriter` and a `LaundryLogisticsReader`, since the core also pulls in `AdminsModule`'s repositories; alongside the existing `LaundryModule`/`CustomersModule`/`CatalogModule` overrides at `:61–83`; its `getOrderForInvoicing` mock at `:54` becomes `lockOrderForInvoicing`), `logistics.module-graph.spec.ts` (the Billing→Core edge)
- Create: `apps/api/test/logistics-billing.e2e-spec.ts`

**Interfaces:**
- Consumes: `lockOrderForInvoicing` (Task 5), `listFeesForInvoicing` (Task 4).
- Produces: `InvoiceLine.kind`; GraphQL `InvoiceLine.kind: InvoiceLineKind!`, filterable and sortable.

- [ ] **Step 1: Write the failing tests.**
  - Unit (`invoices.service.spec.ts`): call order on the mock manager — order lock, eligibility, active check, predecessor query, catalog resolution, fee read, number allocation, saves, audit; each refusal (not found, unpriced, `AWAITING_COLLECTION`, active invoice, unresolvable catalog id) rejects inside the transaction callback and `allocateInvoiceNumber` is never reached; fees `[COLLECTION 5000, RETURN_DELIVERY 0]` add exactly one line `{ kind: COLLECTION_FEE, description: 'Collection', quantity: 1, unit: FLAT, rateMinorUnits: 5000, amountMinorUnits: 5000 }` and totals include it; `AWAITING_COLLECTION` is in the excluded list (update the `it.each` lists at `:329–353`).
  - e2e (`logistics-billing.e2e-spec.ts`, billing then laundry locks):
    1. A priced DELIVERY order with a return fee 7500 and a COLLECTION order's collection fee 5000: the invoice has the order lines then `COLLECTION_FEE` then `RETURN_DELIVERY_FEE` (via GraphQL `invoice { lines { nodes { kind } } }` with no sort); totals include both.
    2. Zero fees add no line.
    3. Fee change refused while the invoice is active; after a void (#222, nothing paid) the fee changes; the replacement carries the new fee.
    4. A direct insert of a second `COLLECTION_FEE` line on one invoice fails with `constraint = 'uq_invoice_line_fee_kind'`.
    5. Filtering `lines(filter: { kind: { eq: RETURN_DELIVERY_FEE } })` returns that line only.
    6. A refused generation (unresolvable catalog id) consumes no invoice number (the counter is unchanged). This is already true today (the refusal runs before the transaction), so it is a **characterization test** (see "Characterization tests").
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/billing` and `pnpm --filter api test:e2e -- logistics-billing billing paginated-collections-allowlist`. Expected: FAIL.
- [ ] **Step 3: Implement** decision y and the GraphQL changes. Update the service header comment (correctness mechanisms: order lock, active index, fee-kind index).
- [ ] **Step 4: Run** the Step 2 commands, plus `billing-voiding billing.service payments`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): invoice logistics fee lines under the order lock`.

## Task 8: Logistics GraphQL and live-surface guards

**Type:** `code` · **Spec:** §4.9, §2 (release gate and guards)

**Files:**
- Create: `logistics.types.ts`, `logistics.inputs.ts`, `logistics.resolver.ts`, `mappers.ts` (logistics), `apps/api/test/release-gate/probes/logistics.ts`, `apps/api/src/modules/logistics/tests/graphql/logistics.resolver.spec.ts`
- Modify: `logistics.module.ts` (resolver), `root-operation-inventory.ts` (10 keys, `TENANT`), `role-matrix.ts` (entries citing `Laundry Logistics §4.9`), `probes/index.ts`, `root-operation-authorization.e2e-spec.ts:55` (66 → 76), `two-tenant-release-gate.e2e-spec.ts:147` (68 → 78), `tenant-read-authorizers.e2e-spec.ts` (the two `CUSTOM_SURFACE_ENTITIES` entries are already in place from Task 3; `CUSTOM_OBJECT_FIELDS` gains `LaundryLogistics.address`, `.assignedStaff`, `.events`, `LaundryLogisticsEvent.assignedStaff`, `.actorStaff` with "Plain value built by LaundryLogisticsService for the principal tenant; no resolver (#42)"), `laundry-billing.tenant-isolation.e2e-spec.ts` (the Case 0 type-name regex gains alternatives for every new type and input: `LaundryLogistics`, `CreateLaundryReturnDelivery`, `ScheduleLaundryLogistics`, `AssignLaundryLogistics`, `ChangeLaundryLogistics`; every new root named `…Laundry…` goes in `valueRoots` with its reason, since none returns a Case 0 target type), and the root-operation comment counts

**Interfaces:**
- Consumes: Task 6 service.
- Produces: the 8 mutations and 2 queries (decisions m, n, o) with `@UseGuards(AuthGuard)` and `@Roles(...)` per method, the role constants of Task 1. `laundryLogistics(laundryOrderId)` returns `[]` for a null tenant or an order outside the tenant.

- [ ] **Step 1: Update the guard suites first** so they fail against the current schema (inventory, role matrix, probe file, counts, authorizer and Case 0 lists). Probes: each mutation prepares its own order and leg through `Fixtures` (a leg in the status the verb needs; for `completeLaundryLogisticsLeg` an `EN_ROUTE` collection leg on an `AWAITING_COLLECTION` order); `ok: returnsId` of the leg; `crossTenant` with the victim's leg id (or order id for `createLaundryReturnDeliveryLeg`) → `error 404`. `laundryLogistics`: `listIncludes` the world's leg, cross-tenant `excludes`. `assignableLaundryLogisticsStaff`: `noCrossTenantInput` ("no id input; scoped by the principal tenant"), `ok: listIncludes` the world's owner id.
- [ ] **Step 2: Write the resolver unit spec:** every mutation and query carries `AuthGuard` and exactly the spec §4.9 roles; `actorId` passed to the service is `user.id` for every mutation.
- [ ] **Step 3: Run** `pnpm --filter api test -- src/modules/logistics/tests/graphql` and `pnpm --filter api test:e2e -- root-operation-authorization tenant-read-authorizers laundry-billing.tenant-isolation two-tenant-release-gate paginated-collections-allowlist`. Expected: FAIL.
- [ ] **Step 4: Implement** types, inputs, mappers and the resolver; register enums `LaundryLogisticsDirection`, `LaundryLogisticsStatus`, `LaundryLogisticsEventType`.
- [ ] **Step 5: Run** the Step 3 commands and `pnpm --filter api test:e2e:release-gate`. Expected: PASS.
- [ ] **Step 6: Commit** `feat(42): logistics GraphQL surface and release-gate coverage`.

## Task 9: Intake with legs, `completeLaundryOrder` guard, coupled suites

**Type:** `code` · **Spec:** §4.7, §4.9 intake, §4.10; lifecycle §10.1 items 3, 7, 8, 10

**Files:**
- Modify: `receive-laundry-order.command.ts` (`actorRole: Role` and `intakeMethod: LaundryIntakeMethod` are **required**, so the CS guard fails closed and no caller omits the method; `collection?` and `returnDelivery?` are optional; the resolver fills `intakeMethod` from the input's `DROP_OFF` default), `laundry-order.inputs.ts`, `laundry-order.resolver.ts` (passes `actorRole: user.role`), `laundry-order.type.ts` (`@FilterableField(() => LaundryIntakeMethod) intakeMethod`, `registerEnumType`), laundry `mappers.ts`, `laundry-orders.service.ts` (decisions q, r; the constructor gains `LaundryLogisticsLegWriter` and `LaundryLogisticsReader`), `laundry-orders.service.spec.ts` (constructor mocks for both; every `receive` call passes `actorRole` and `intakeMethod`; the DELIVERY `receive` cases supply `returnDelivery`), `laundry.module.di.spec.ts` (the service's new constructor dependencies resolve), `laundry-order.resolver.spec.ts` (DELIVERY at `:272, 279`)
- Modify (direct service constructions; M5 round 1 blocker 3): `laundry.service.e2e-spec.ts:71–113` (`buildLaundryService`) and `billing.service.e2e-spec.ts:101–112, :171` (`new LaundryOrdersService` inside `buildInvoicesService` and the second construction) pass a `LaundryLogisticsLegWriter` and a `LaundryLogisticsReader` built from the test `DataSource`.
- Modify (direct `.receive(` callers; each passes `actorRole: Role.TENANT_OWNER, intakeMethod: LaundryIntakeMethod.DROP_OFF`): `billing-voiding.e2e-spec.ts`, `billing-voiding.concurrency.e2e-spec.ts`, `payments.e2e-spec.ts`, `payments.concurrency.e2e-spec.ts`, `catalog.tenant-isolation.e2e-spec.ts` (2 calls), `billing.service.e2e-spec.ts`, `laundry.service.e2e-spec.ts` (6 calls), `logistics.service.e2e-spec.ts` (Tasks 4 and 6). M6 re-greps `\.receive(` under `apps/api/test` and `apps/api/src` before the commit and lists any further caller as a deviation.
- Modify (coupled e2e): `laundry.e2e-spec.ts` (DELIVERY receive at `:117` sends a `returnDelivery` with a typed address and fee 0; the golden path at `:197–216` completes through schedule → start → `completeLaundryLogisticsLeg`; the action list at `:217–233` filters `entityType: 'laundry_order'` by order id, so it keeps its current sequence, `laundry_order.completed` now written by the leg completion), `laundry.service.e2e-spec.ts:387`, `laundry-order-list-filters.e2e-spec.ts:105`, `laundry-intake-customer-search.e2e-spec.ts:229` (and `:242` still expects `RECEIVED`), `customers-properties.tenant-isolation.e2e-spec.ts:562` (sends a typed `returnDelivery`, so the cross-tenant customer still yields 404), `apps/api/test/logistics.e2e-spec.ts` (create)

**Interfaces:**
- Consumes: `LaundryLogisticsLegWriter.createLeg`, `LaundryLogisticsReader.hasOpenReturnLeg`.
- Produces: GraphQL `ReceiveLaundryOrderInput { customerId, fulfillmentType, intakeMethod = DROP_OFF, collection, returnDelivery }`; `LaundryOrder.intakeMethod`.

- [ ] **Step 1: Write the failing tests.** Unit: decision q's order — a `COLLECTION` intake without `collection` and a `DROP_OFF` intake with one are refused before the customer lookup; a CS actor with `assignedStaffId` → `ForbiddenException` before the lookup; a CS actor with `scheduledAt` only is accepted; `complete` from `AWAITING_DELIVERY` with an open return leg (mock reader `true`) throws the guard message and writes nothing. e2e (`logistics.e2e-spec.ts`, GraphQL):
  1. `COLLECTION` + `PICKUP` intake creates the order at `AWAITING_COLLECTION` with `intakeMethod: COLLECTION` and one collection leg; `laundry_order.received` metadata `{ intakeMethod: 'COLLECTION' }`.
  2. `weighLaundryOrder` on it is refused (matrix) — **characterization test**.
  3. `COLLECTION` + `DELIVERY` intake creates two legs with independent state: scheduling, assigning and failing the collection leg leaves the return leg's row and events unchanged.
  4. `DROP_OFF` + `DELIVERY` creates `RECEIVED` and one return leg; `DROP_OFF` + `PICKUP` creates no leg, as today.
  5. `completeLaundryOrder` from `AWAITING_DELIVERY` with an open return leg → guard message; after the leg is cancelled it succeeds.
  6. A saved address with a blank city at intake: nothing is created (no order row, no leg) and the message names `city` (Review Focus 2).
  7. A legacy `DELIVERY` order with no leg (inserted directly) completes through `completeLaundryOrder` — **characterization test**.
  8. `markLaundryOrderLost` from `AWAITING_DELIVERY` with an open return leg succeeds and leaves the leg unchanged — **characterization test**.
  9. CS cannot assign at intake (403) but can book a time; CS calling `startLaundryLogisticsLeg` directly → 403; CS completing a leg succeeds; SCHEDULER changing a fee → 403; FINANCE changing a fee succeeds.
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/laundry` and `pnpm --filter api test:e2e -- logistics.e2e laundry laundry-order-list-filters laundry-intake-customer-search customers-properties.tenant-isolation`. Expected: FAIL.
  (`tsc --noEmit` type-checks `test/` too, because `apps/api/tsconfig.json` has no `include`; Step 4 runs it after every caller is updated.)
- [ ] **Step 3: Implement** decisions q and r, the input and type fields, and the coupled suite updates.
- [ ] **Step 4: Run** `pnpm --filter api test`, `pnpm --filter api exec tsc --noEmit`, the Step 2 e2e command plus `laundry.service billing.service billing-voiding payments catalog.tenant-isolation logistics.service`, and `pnpm --filter api test:e2e:release-gate`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): collection intake, return-delivery legs and the completion guard`.

## Task 10: API e2e — atomicity, concurrency, tenant isolation

**Type:** `code` · **Spec:** §4.7 atomicity, §4.10, §7 (atomicity, concurrency, authorization)

**Files:**
- Create: `apps/api/test/logistics.concurrency.e2e-spec.ts`, `apps/api/test/logistics.tenant-isolation.e2e-spec.ts`
- Modify: `apps/api/test/helpers/row-lock-holder.ts` (decision x)

- [ ] **Step 1: Write the tests.**
  - Atomicity (decision w): cancelling a collection leg and completing a collection leg with the forced order-update failure each leave the leg's status, `completedAt`, event count and that leg's audit rows unchanged, and the order still `AWAITING_COLLECTION`.
  - Concurrency (decision x):
    1. Cancel order vs complete collection leg (spec §4.10), both orders. "Cancel first": the completion is refused with the final-order message, and the leg is unchanged. "Complete first": the order is `RECEIVED` with a `COMPLETED` leg, and the cancel then succeeds, because `RECEIVED → CANCELLED` is legal; the order ends `CANCELLED` and the leg stays `COMPLETED`. Assert both outcomes exactly.
    2. Fail and schedule issued together on one `SCHEDULED` leg (decision x ordering: fail first): **both commands succeed**, exactly two new events exist (`FAILED`, then `RESCHEDULED`, since scheduling from `FAILED` is a reschedule, spec §4.5), and the leg's sequences are distinct and gap-free.
    3. Two concurrent `createLaundryReturnDeliveryLeg` for one order: exactly one leg; the other call gets `ConflictException` (owner clarification 2).
    4. Fee change vs generation, both orders: fee first → the invoice line carries the new fee; generation first → the fee change gets `ConflictException`.
    5. Two concurrent generations for one order with a fee: one active invoice with one fee line; the other call gets `ConflictException`.
  - Tenant isolation: tenant A's principal using tenant B's leg id on every mutation → 404 with no write; `laundryLogistics(B's order)` → `[]`; B's property id and B's staff id in A's intake → 404 / 400 with nothing created; a leg payload never contains `tenantId`.
- [ ] **Step 2: Run** `pnpm --filter api test:e2e -- logistics.concurrency logistics.tenant-isolation`. Expected: PASS. These tests are written after Tasks 4–9 implemented the behavior, so every group is a **characterization test** (see "Characterization tests"). A failure is a bug in Tasks 4–9: fix it there in a separate commit and record it as a deviation.
- [ ] **Step 3: Break runs** for every Task 10 group, each as listed in "Characterization tests": outside the commit, restored, never committed, with the failing output recorded in the M6 record.
- [ ] **Step 4: Commit** `test(42): logistics atomicity, concurrency and tenant isolation`.

## Task 11: Client operations

**Type:** `code` · **Spec:** §4.9, §4.13

**Files:**
- Create: `packages/client/src/operations/logistics.graphql`
- Modify: `laundry.graphql` (`LaundryOrderDetail` and `LaundryOrderRow` gain `intakeMethod`; `ReceiveLaundryOrder` input unchanged in shape), `billing.graphql` (`InvoiceDetail.lines` gains `kind`), `packages/client/src/generated/graphql.ts` (regenerated), `packages/client/src/laundry-operations.test.ts`

**Interfaces:**
- Produces: fragment `LaundryLogisticsLeg` (every decision m field, events included); query `LaundryLogistics($laundryOrderId)`; query `AssignableLaundryLogisticsStaff`; the 8 mutations, each returning `...LaundryLogisticsLeg`; generated hooks `useLaundryLogisticsQuery`, `useAssignableLaundryLogisticsStaffQuery`, `use<Name>Mutation`.

- [ ] **Step 1: Write the failing selection test:** `LaundryLogistics` selects `events` with `sequence` and `actorStaff { id email isActive }`; every logistics mutation returns the fragment; `InvoiceDetail` lines select `kind`; `LaundryOrderDetail` selects `intakeMethod`.
- [ ] **Step 2: Run** `pnpm --filter @clensy/client test`. Expected: FAIL.
- [ ] **Step 3: Generate** — boot the API once to write `apps/api/src/schema.gql` (git-ignored), then `pnpm --filter @clensy/client codegen`.
- [ ] **Step 4: Run** `pnpm --filter @clensy/client test` and `pnpm --filter @clensy/client build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): client operations for logistics`.

## Task 12: Web pure rules, status, progress and copy

**Type:** `code` · **Spec:** §4.13; lifecycle §10.1 items 11, 13 (§4.9 rule)

**Files:**
- Create: `packages/web/src/laundry/laundry-logistics-actions.ts` (+ `.test.ts`)
- Modify: `packages/web/src/laundry/laundry-order-status.ts` (`AWAITING_COLLECTION: 'neutral'`), `laundry-order-actions.ts` (`LEGAL_VERBS.AWAITING_COLLECTION = ['cancel']`; fourth parameter), `laundry-order-actions.test.ts` (`SERVER_MATRIX` row; the predicate case), `laundry-progress-steps.ts` (`PROGRESS_SLOT.AWAITING_COLLECTION`; `laundryHappyPathSteps(status, fulfillmentType, intakeMethod)` prepends "Awaiting collection" for `COLLECTION`), `laundry-order-progress.tsx` (+ `intakeMethod` prop), `laundry-order-progress.test.tsx`, `packages/web/src/i18n/messages/en/laundry.ts` (`status.AWAITING_COLLECTION` "Awaiting collection", `progress` step, the `logistics` key tree, `create.intake.*`, `create.fulfillment.description.DELIVERY` without the route sentence), `packages/web/src/index.ts`, `apps/web/lib/laundry-presentation-contract.test.ts` (status record; `logistics` key set), `apps/web/lib/laundry-service-selection.test.ts:78–79` and `apps/web/lib/laundry-price-review.test.ts:35–36` (16), `apps/web/lib/laundry-order-page.render.test.tsx:~1146–1162` (`STATUSES`), `apps/web/lib/laundry-order-page.ts` (`LAUNDRY_PRICED_STATUSES` unchanged — `AWAITING_COLLECTION` is unpriced; assert it)

**Interfaces:**
- Produces: `laundryLogisticsLegActions(leg: { direction; status; assignedStaffId }, order: { status }, role, hasActiveInvoice: boolean): LegActionView[]` where `LegActionView = { action: 'schedule' | 'reschedule' | 'assignStaff' | 'start' | 'complete' | 'fail' | 'cancel' | 'changeFee'; disabledReason?: 'activeInvoice' }`; `hasOpenReturnLeg(legs)`; `isLegInactive(leg, orderStatus)`.

- [ ] **Step 1: Write the failing tests.**
  - Leg actions: every `(status × direction × order status × role)` combination against an oracle built from spec §4.4/§4.9 (independent table in the test, the `SERVER_MATRIX` style): CS sees `complete` only; FINANCE sees `changeFee` only; ANALYST sees nothing; `schedule` vs `reschedule` by status; start/complete only with the order status of decision g; an inactive leg (final order, except `changeFee` on `COMPLETED`) offers nothing; `changeFee` carries `disabledReason: 'activeInvoice'` when an active invoice exists.
  - `laundryOrderActions('AWAITING_DELIVERY', 'DELIVERY', OPS_MANAGER, true)` omits `complete`; with `false` includes it; `AWAITING_COLLECTION` offers `cancel` to the `CANCEL` roles only.
  - Progress: a `COLLECTION` order at `AWAITING_COLLECTION` shows "Awaiting collection" current and 9 steps; at `RECEIVED` that step is done; a `DROP_OFF` order's path is unchanged (8 steps); a `COLLECTION` order cancelled at `AWAITING_COLLECTION` shows the terminal state (spec §7 Web).
- [ ] **Step 2: Run** `pnpm --filter @clensy/web test` and `pnpm --filter web test`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** both test commands, `pnpm --filter @clensy/web build`, `pnpm --filter web exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): web rules for logistics, AWAITING_COLLECTION and progress`.

## Task 13: Web intake dialog

**Type:** `code` · **Spec:** §4.13 intake; §4.9 intake input

**Files:**
- Create: `packages/web/src/laundry/laundry-intake-method-fieldset.tsx` (+ test), `apps/web/components/laundry/laundry-logistics-address-fields.tsx`
- Modify: `create-laundry-order-dialog.tsx`, `packages/web/src/laundry/laundry-fulfillment-fieldset.tsx` (comment), `apps/web/lib/create-laundry-order-form.ts` (create: the form-to-input mapper and validation rules), its test, the dialog's interaction test

**Interfaces:**
- Produces: `buildReceiveLaundryOrderInput(values: CreateLaundryOrderFormValues): ReceiveLaundryOrderInput`; form values gain `intakeMethod`, `collection`, `returnDelivery`, `returnSameAsCollection: boolean`, each leg block `{ addressSource: 'saved' | 'typed'; propertyId; address; fee: string; scheduledAt: string; assignedStaffId }`.

- [ ] **Step 1: Write the failing tests.** Mapper: each of the four `intakeMethod × fulfillmentType` combinations sends exactly the leg fields it requires (spec §7 Web); `DROP_OFF + PICKUP` sends no leg fields; `COLLECTION + DELIVERY` with "same as collection" copies the collection's address source into `returnDelivery` but keeps its own fee; a saved address sends `propertyId` and no `address`; fee `"150.50"` → `15050`, `"0"` → `0`, `""` → a validation error "Enter a fee (0 for free)"; time is sent through `manilaDateTimeLocalToIso` (`'2026-12-12T23:30'` → `'2026-12-12T23:30:00+08:00'`; Review Focus 3), empty → omitted; staff omitted for a CS role (the picker is hidden). Validation mirrors spec §4.3 limits in code points (`city` 101 characters → error on that field). Interaction: choosing "Staff collection" reveals the collection block; choosing Delivery reveals the return block; the fieldset says the choice is fixed; a server 400 naming a field is shown on that field.
- [ ] **Step 2: Run** `pnpm --filter web test -- create-laundry-order` and `pnpm --filter @clensy/web test -- laundry-intake-method-fieldset`. Expected: FAIL.
- [ ] **Step 3: Implement.** Saved addresses come from `useCustomerPropertiesQuery({ skip: customerId === '', variables: { customerId, paging: { limit: 100 } } })` (the bookings page usage); staff from `useAssignableLaundryLogisticsStaffQuery({ skip: !canAssign })`.
- [ ] **Step 4: Run** the Step 2 commands and `pnpm --filter web exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): intake dialog collects logistics details`.

## Task 14: Web Logistics section, pay-on-delivery notice, invoice line labels

**Type:** `code` · **Spec:** §4.13

**Files:**
- Create: `apps/web/lib/use-laundry-logistics.ts` (+ `.hook.test.tsx`), `apps/web/components/laundry/{laundry-logistics-section,laundry-logistics-leg-card,laundry-logistics-leg-dialogs,pay-on-delivery-notice}.tsx`, `apps/web/lib/laundry-logistics-section.render.test.tsx`, `apps/web/lib/pay-on-delivery-notice.render.test.tsx`
- Modify: `apps/web/app/app/laundry/[id]/page.tsx` (section, progress `intakeMethod`, `laundryOrderActions(..., hasOpenReturnLeg(legs))`), `apps/web/lib/laundry-order-page.ts` (section id), `apps/web/lib/use-laundry-mutation-lock.ts` (`'logistics'`), `apps/web/components/billing/invoice-payments-panel.tsx` (decision aa) and its render test, `apps/web/components/laundry/laundry-invoice-payment.tsx` (passes the request through), `apps/web/app/app/billing/page.tsx` (decision ae), `apps/web/lib/laundry-order-page.render.test.tsx`, `laundry-order-page.interaction.test.tsx`

**Interfaces:**
- Consumes: Task 11 hooks; Task 12 rules.
- Produces: `useLaundryLogistics({ orderId, lock, refetchOrder }): { legs; loading; run(action, legId, payload?): Promise<void>; pending; error }` — takes the page lock as owner `'logistics'`, drops a second call while one is in flight, refetches legs after every outcome and the order after complete and cancel; `payOnDeliveryDue(legs, invoice): boolean` (return leg `COMPLETED`, active invoice `PAY_ON_DELIVERY`, amount due > 0).

- [ ] **Step 1: Write the failing tests.**
  - Hook: a second `run` while pending is ignored; failure shows the server message and refetches (Review Focus 1).
  - Section render: per leg, direction, status badge, address, fee, time in Manila (`'2026-12-12T15:30:00.000Z'` shows as 11:30 PM on 12 December; Review Focus 3), staff email with a "disabled" marker for `isActive: false` (Review Focus 4), completed time, latest failure reason; history oldest first with what changed, actor email and time, including reasons; an inactive leg shows no buttons and an "inactive" note; a `DELIVERY` order with no return leg shows "Add return delivery" for O/OM/S only, and not when the order is `COMPLETED` or final (spec §4.5); submitting its dialog calls `createLaundryReturnDeliveryLeg` with the address, fee, time and staff entered; Change fee is disabled with the explanation while an active invoice exists.
  - Dialogs: Mark failed and Cancel leg require a reason; Cancel leg on a collection leg says the order will be marked received; every Cancel leg confirmation says the fee is kept and still invoiced unless changed to zero; Complete is confirmed.
  - Actions section: Complete hidden for `AWAITING_DELIVERY` with an open return leg and shown once it is cancelled.
  - Pay-on-delivery: shown only when `payOnDeliveryDue`; FINANCE sees a "Record payment" button that opens the panel's dialog (asserting the dialog title appears); SCHEDULER sees the notice without the button; nothing is recorded until the dialog is submitted.
  - Billing drawer: a `RETURN_DELIVERY_FEE` line is labelled "Return delivery".
- [ ] **Step 2: Run** `pnpm --filter web test`. Expected: FAIL.
- [ ] **Step 3: Implement.** Components from `@clensy/ui` (`FormDialog`, `ConfirmDialog`, `Button`, `StatusBadge`, `FormField`); native `<select>`, `<textarea>` and `datetime-local` as the codebase does.
- [ ] **Step 4: Run** `pnpm --filter web test`, `pnpm --filter web exec tsc --noEmit`, `pnpm lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(42): logistics section, history and pay-on-delivery notice`.

## Task 15: Full verification, browser check and M6 record

**Type:** `docs/process` (verification replaces TDD)

- [ ] **Step 1: Run the CI set** from the repository root: `pnpm lint`, `pnpm --filter api exec tsc --noEmit`, `pnpm --filter web exec tsc --noEmit`, `pnpm test`, `pnpm build`. Expected: all pass.
- [ ] **Step 2: Run the database suites** against the Test database, never the dev database: `pnpm --filter api test:e2e`. Expected: all pass, including the release gate.
- [ ] **Step 3: Browser check** (the `run` skill; Docker stack):
  1. As SCHEDULER: receive a `COLLECTION` + `DELIVERY` order with a saved address, fee ₱50 and a time; the list badge and progress show "Awaiting collection".
  2. Start and complete the collection: the order shows Received, the step is done, the history shows both events with your email.
  3. Walk the order to Awaiting delivery; fail the return leg with a reason; reschedule; complete: the order is Completed.
  4. As FINANCE on an order with `PAY_ON_DELIVERY`: the notice shows and its button opens Record payment; cancel the dialog: nothing is recorded.
  5. As CUSTOMER_SUPPORT: intake offers no staff picker; on a leg only Complete is offered.
  6. In billing: the invoice shows "Collection" and "Return delivery" lines after the order lines.

  Record what was checked.
- [ ] **Step 4: Append the M6 execution record and Slice Completion Report** to this plan (deviations, break runs, actual command results), per `docs/workflows/conventions/reporting-conventions.md`.
- [ ] **Step 5: Commit** `docs(42): record M6 implementation`.

---

## M5 round 1 resolution

| Finding | Resolution in revision 2 |
| --- | --- |
| B1 operation count | 8 mutations + 2 queries = 10 keys; counts 66 → 76 and 68 → 78 (Task 8 Files; decision n; Task 11). |
| B2a `laundry.module.di.spec.ts` | In Task 3 Files (logistics repository tokens), Task 4 (core imports), Task 9 (constructor dependencies). |
| B2b `billing.module.di.spec.ts` | In Task 7 Files. |
| B2c `tenant-read-authorizers` | The two `CUSTOM_SURFACE_ENTITIES` entries move to Task 3, and Task 3 Step 5 runs the suite. |
| B2d module-graph spec | Asserts only the edges that exist; Tasks 6 and 7 extend it as their first failing assertion. |
| B3 coupled callers | Task 9 lists both direct constructions and every `.receive(` caller; `actorRole` and `intakeMethod` are required on the command; Step 4 runs `test`, `tsc` and the billing, payments, catalog and laundry suites. |
| B4 characterization | Task 10's groups and Task 7 case 6 are labelled; each has a behavioral break that violates its property, with the tests that fail. The two ineffective breaks are replaced. |
| Notes | Decision ab reuses `manila-time.ts`; decision c threads metadata through `transition`; decision o trims before `MaxLength`; Task 9's `laundry.e2e` audit-list note corrected and the `:574/:586` reference dropped; Task 13 covers the four combinations; Task 14 covers the "Add return delivery" submit and hides it for `COMPLETED` and final orders. |

## M5 round 2 resolution

| Finding | Resolution in revision 3 |
| --- | --- |
| Blocker: breaks for concurrency cases 3 and 5 | Each break now also removes the primary mechanism (the existence check under the order lock; the in-transaction active check), so the losing call reaches the index and is reported as success. |
| Note 1 | The Manila-time assertions move from Task 12 to Task 13 (mapper) and Task 14 (leg card); Review Focus 3 points there. |
| Note 2 | Task 7 overrides `LogisticsCoreModule` as a whole. |
| Note 3 | Case 1's predicted break message corrected. |
| Note 4 | Case 2 asserts both commands succeed and exactly two new events exist. |
| Note 5 | The `laundryLogistics` read has its own break; the property and staff cases cite Task 4's failing-first cases. |

## Notes for M9

- **Applied at M9.** Spec §4.9 "all §4.2 fields": add that `tenantId` is not exposed, per the laundry/billing schema guard (decision m; M5 round 1 accepted it as a representation choice).
- **Applied at M9.** Spec §4.10 bullet 3: in the "complete first" order the later cancel succeeds, because `RECEIVED → CANCELLED` is legal; only "cancel first" refuses the completion (Task 10 case 1).
- Added after M7, owner-authorized 2026-12-11, and **applied**: spec §4.3 "Validation responsibilities" (M7 finding M2), and invoices spec §11.1 item 10, the invoice-total ceiling (M7 finding M1, D10). See "M9 record".

## Characterization tests

| Test | Behavior deliberately broken (outside the commit, not committed) | Tests expected to fail |
| --- | --- | --- |
| Task 9 e2e case 2 (weighing refused at `AWAITING_COLLECTION`) | The matrix allows `AWAITING_COLLECTION → WEIGHED` | Case 2 |
| Task 9 e2e case 7 (legacy `DELIVERY` order with no leg completes) | The completion guard treats a `DELIVERY` order with no leg as having an open return leg | Case 7 |
| Task 9 e2e case 8 (lost from `AWAITING_DELIVERY` leaves the leg) | `markLaundryOrderLost` cancels the order's open return leg | Case 8 |
| Task 12 progress case for a `DROP_OFF` order (path unchanged) | The progress path prepends "Awaiting collection" for every order | That case |
| Task 7 e2e case 6 (a refused generation consumes no invoice number) | The invoice number is allocated and committed in its own transaction before the eligibility and catalog checks | Case 6 |
| Task 10 atomicity group | The leg write, its event and its audit row commit in their own transaction, before and independently of the order transition | Both atomicity cases (leg status, event count and audit rows changed) |
| Task 10 concurrency case 1 (cancel vs complete) | Leg commands skip the final-order check | The "cancel first" ordering (the exact final-order message is asserted; the break yields decision g's "A collection leg can complete only while the order is AWAITING_COLLECTION" instead) |
| Task 10 concurrency case 2 (distinct, gap-free sequences) | The next sequence is read at the start of the command, before the order lock | Case 2 (the second command hits `uq_laundry_logistics_event_leg_sequence` and fails) |
| Task 10 concurrency case 3 (one return leg) | `createLaundryReturnDeliveryLeg` skips the existence check under the order lock, and a unique violation of `uq_laundry_logistics_order_direction` is reported as success, returning the existing leg | Case 3 (the losing call is not refused) |
| Task 10 concurrency case 4 (fee vs generation) | Generation reads the fees before taking the order lock | The "fee first" ordering (the invoice carries the old fee) |
| Task 10 concurrency case 5 (concurrent generations) | Generation skips the in-transaction active-invoice check, and a unique violation of `uq_invoice_active_laundry_order` is reported as success, returning the existing invoice | Case 5 (the losing call is not refused) |
| Task 10 tenant-isolation group: cross-tenant leg mutations | Both the leg read and the order lock in leg commands omit the tenant predicate | Every cross-tenant mutation case (the foreign leg changes) |
| Task 10 tenant-isolation group: `laundryLogistics(B's order)` | The legs read omits the tenant predicate | That case (B's legs are returned) |
| Task 10 tenant-isolation group: B's property or staff id in A's intake | Not separately broken: the same rules were written failing first in Task 4 cases 5 and 7 (property and staff reads scoped by tenant); Task 10 repeats them through GraphQL | — |

Each break is stated as behavior; M6 chooses the edit that produces it. Each run is made outside the committed change, restored, and never committed, and its failing output is recorded in the M6 record.

## Traceability

| Spec section | Tasks |
| --- | --- |
| §3 terminology, §4.2 leg fields | 1, 3, 8 |
| §4.3 address snapshot and independence | 1, 4, 9, 13 |
| §4.4 statuses and transitions | 1, 6, 12 |
| §4.5 commands | 4, 6, 8 |
| §4.6 history, actor (owner clarification 1) | 1, 4, 6, 14 |
| §4.7 coupling, atomicity, guard | 5, 6, 9, 10 |
| §4.8 fees and invoicing, fee lock | 6, 7, 10 |
| §4.9 GraphQL, roles, intake input | 8, 9, 11 |
| §4.10 transactions and concurrency | 6, 10 |
| §4.11 database | 3 |
| §4.12 audit | 4, 6, 9 |
| §4.13 web | 12, 13, 14 |
| §7 tests | 1–14 |
| §4.5 `createLaundryReturnDeliveryLeg` (owner clarification 2) | 6, 10, 14 |
| Lifecycle §10.1 items 1–13 | 2, 3, 5, 9, 12, 14 |
| Invoices §11.1 items 1–9 | 3, 7 |
| M3 round 3 hints (test inventory, wiring, `kind` enum in filter and sort) | 3, 8, 9 (inventory); decision a and Task 4 module-graph spec (wiring); Task 7 e2e cases 1 and 5 (`kind`) |

## Deferred / out of scope

Per spec §2 and §9: re-opening a cancelled leg; address correction after creation; proof of delivery; zone or calculated fees; a dispatch view; a supplementary invoice; relaxing the prepaid gate; customer notifications; a general audit read API. The optional append-only trigger (spec §4.6) is not added (decision i).

## Execution / scheduling risks

- The e2e suites truncate and seed tables. Run them only against a Test database (Task 15 Step 2).
- `ALTER TYPE … ADD VALUE` cannot be used in the same migration run; Task 3 case 2 proves the value works in a later transaction. A deployment that batches this migration with a later one that uses the value would fail; none is planned.
- Moving generation into the transaction holds the order row lock while catalog names resolve. Generation is a single staff action; contention is not expected.
- Task 9 changes coupled suites' exact audit lists; M6 updates each to the new sequence rather than loosening to `arrayContaining`.
- Task 10's ordered cases rely on PostgreSQL's first-come, first-served tuple-lock queue (#222 decision f). If a run shows otherwise, M6 stops and reports; it does not loosen the assertion.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `feat/42-laundry-logistics` (local) | Yes | Remove | Automatic once its worktree is removed (`git branch -d`) | — |
| Branch `feat/42-laundry-logistics` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/42-laundry-logistics` | Yes | Remove | Automatic after the evidence archive is verified | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/42/` |
| `.superpowers/sdd/2026-12-11-laundry-logistics-plan/` (if M6 creates it) | Yes | Archive, then remove with the worktree | Automatic (local copy + `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/42/` |
| Database `logistics42_test` (slice-only e2e Test database, M6 deviation D1) | Yes (M6) | Remove | Explicit owner approval at closeout naming `logistics42_test`, separate from approval of this inventory; no active connections | — |
| Scratch databases from the migration suite (`ScratchDatabases`) | Yes, per run | Dropped by the suite itself | None needed (suite-owned) | — |
| Databases `clensy_e2e`, `clensy`, `clensy_test` and any other shared e2e database | No | Keep | Never as part of this closeout | — |
| Docker images, containers, volumes | No | Keep | Never as part of this closeout | — |

## M6 execution record

| Field | Value |
| --- | --- |
| Authorization | Owner, 2026-12-11: M6 subagent by subagent with a fresh independent reviewer per task; no commit, push, PR, merge, deployment or external write. |
| Method | `superpowers:subagent-driven-development`. A fresh implementer per task, then a fresh task reviewer (spec compliance and quality); Important findings went through the fix loop with a scoped re-review. Ledger: `.superpowers/sdd/2026-12-11-laundry-logistics-plan/progress.md`. |
| Base | `db650ae` (spec revision 3). Nothing was committed: each task was checkpointed as a staged tree (`git add -A && git write-tree`) and reviewed as a tree-to-tree diff. |
| Final tree | `55432fbae4ee7b33b6d0831ddc75c5d6e0de0221` (before this record) |
| Evidence | `.superpowers/sdd/2026-12-11-laundry-logistics-plan/` (briefs, reports, review diffs, `task-10-break-runs/`, `task-12-break-run.md`, `evidence/`); archive location `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/42/` (closeout inventory). |

### Tasks

| Task | Checkpoint trees | Review | Fix rounds |
| --- | --- | --- | --- |
| 1 Logistics domain | `d5f8037..33a9c7f` | Approved | 1 (`formatPesos` matches the #222 shape: no thousands separator) |
| 2 Laundry domain | `33a9c7f..83c9c1a` | Approved | 0 |
| 3 Persistence and migration | `83c9c1a..1b55b3a` | Approved | 0 |
| 4 Core writer, reader, staff and property reads | `1b55b3a..08ac1b3` | Approved | 0 |
| 5 Laundry narrow service | `08ac1b3..e7db428` | Approved | 0 |
| 6 Logistics commands | `e7db428..57ecd82` | Approved | 0 |
| 7 Billing fee lines | `57ecd82..1573327` | Approved after fix | 1 (catalog reads moved onto the transaction manager; see D3) |
| 8 GraphQL surface and guards | `1573327..1ccbbc7` | Approved | 0 |
| 9 Intake with legs, completion guard | `1ccbbc7..394d161` | Approved | 0 |
| 10 Atomicity, concurrency, tenant isolation | `394d161..468522b` | Approved | 0 (all characterization tests passed first run; no Task 4–9 bug found) |
| 11 Client operations | `468522b..a94b12e` | Approved | 0 (generated file reproduces byte-identically from codegen) |
| 12 Web rules | `a94b12e..47dbb1e` | Approved | 0 |
| 13 Intake dialog | `47dbb1e..5056d1e`, then `2cf4103..55432fb` | Approved after fixes | 2 (saved-address error focus and association; dialog height and fieldset overflow from the browser check, D8) |
| 14 Logistics section, notice, line labels | `5056d1e..2cf4103` | Approved | 0 |
| 15 Verification and this record | — | — | — |

### Deviations

| ID | Deviation | Reason |
| --- | --- | --- |
| D1 | e2e ran on a slice-only Test database `logistics42_test`, not the shared `clensy_test`; added to the closeout inventory. | Keeps this branch's migration out of the shared Test database. |
| D2 | Address fields are flat columns on `LaundryLogisticsEntity`; `laundry-logistics-address.embeddable.ts` was not created. | Identical schema; Task 1's `LaundryLogistics` interface extends the snapshot, so an embedded property would not type-check. |
| D3 | `ServicesService.getServicesByIds` and `AddOnsService.getAddOnsByIds` gained an optional `EntityManager`; generation passes its transaction manager. | Invoices §11.1 item 7 ("all run inside it, after the order lock"); a second pool connection while holding the order lock could exhaust the pool. |
| D4 | The `laundryLogistics` cross-tenant probe uses a new release-gate form `emptyList` instead of `excludes`. | `excludes` requires the count to equal the caller's whole own-table count, which a per-order list cannot meet. The never-existed-id control still runs. |
| D5 | Task 9 also updated `logistics-billing.e2e-spec.ts` (a `.receive(` caller), which now uses real intake. | Required for `tsc`; it closes a Task 7 review item. |
| D6 | Break 7 (tenant predicates removed from leg commands) produced a 500, rolled back by `fk_laundry_logistics_event_actor_tenant`, rather than "the foreign leg changes". | The composite FK is a second layer; every cross-tenant case still failed as required. |
| D7 | Task 12 also fixed the `laundry-weighing-editor.interaction.test.tsx` fixture (`intakeMethod`). | An orphan file from Task 11's new selection. |
| D8 | The intake dialog's fields sit in a viewport-capped scroll region inside #42's own dialog; the shared `@clensy/ui` `Modal` is unchanged. | The browser check found "Create order" off-screen for Staff collection + Delivery. A shared `Modal` max-height fix is recommended as separate work. |

Other additions accepted at task review: `LaundryLogisticsService.findStaff` and `TenantWorld.logisticsLegId` (Task 8), `canAssignLaundryLogisticsStaff` and a dialog `role` prop (Task 13), `laundry-logistics-actions.ts` (Task 12), the generic `confirm.complete` key removed and `confirm.cancel` renamed `confirm.cancelReturnDelivery` (Task 14).

### Break runs (characterization tests)

Every row of "Characterization tests" was run outside the change, restored (verified with `cmp`), and never kept.

| Row | Result |
| --- | --- |
| Task 9 case 2 | The matrix allowing `AWAITING_COLLECTION → WEIGHED` alone did not break it (`weigh` checks `RECEIVED` itself); with `weigh` also accepting it, only case 2 failed. |
| Task 9 case 7 | Only case 7 failed ("Complete or cancel the return delivery to complete this order"). |
| Task 9 case 8 | Only case 8 failed. |
| Task 12 progress (`DROP_OFF`) | 49 of 84 progress tests failed, including "leaves a DROP_OFF order at eight steps". Run during Task 15. |
| Task 7 case 6 | Failed: invoice counter Expected 2, Received 3. |
| Task 10 atomicity | Both cases failed. |
| Task 10 case 1 | "Cancel first" failed with decision g's message instead of the final-order message, as predicted. |
| Task 10 case 2 | Failed on `uq_laundry_logistics_event_leg_sequence`. |
| Task 10 case 3 | With the existence check skipped and the index violation returned as success, the losing call was not refused. |
| Task 10 case 4 | "Fee first" failed: the invoice carried the old fee. |
| Task 10 case 5 | With the in-transaction active check skipped and the index violation returned as success, the losing call was not refused. |
| Task 10 cross-tenant mutations | Every case failed (404 → 500; see D6). |
| Task 10 `laundryLogistics(B's order)` | Failed; the service read returned B's leg. |
| Return-leg unique-violation backstop (unit, Task 6 review item) | Failed when the mapping was removed. |

The Task 10 concurrency suite passed 5 consecutive runs.

### Verification (Task 15)

| Command | Result |
| --- | --- |
| `pnpm lint --force` | exit 0. The plain `pnpm lint` replayed a turbo cache shared across worktrees; `--force` was used. Lint `--fix` changed no file. |
| `pnpm --filter api exec tsc --noEmit`, `pnpm --filter web exec tsc --noEmit` | exit 0 |
| `pnpm test --force` | exit 0. api 104 suites / 1711 tests; web 3026 (3028 after the D8 fix); `@clensy/web` 1863; `@clensy/client` 19. |
| `pnpm build --force` | exit 0 |
| `DB_NAME=logistics42_test pnpm --filter api test:e2e` | 76 suites passed, 1 skipped (opt-in perf); 871 tests passed, 1 skipped. Release gate 12/12. |
| After the D8 fix (web files only) | `pnpm --filter web test` 3028/3028, `pnpm --filter @clensy/web test` 1863/1863, web `tsc` and lint clean. |

The pg `DeprecationWarning: Calling client.query() when the client is already executing a query` in e2e output comes from the pre-existing migration suites `add-laundry-billing-tenant.migration` and `add-job-checklist-tenant.migration` (unrelated to #42).

### Browser check (Task 15 Step 3)

The API ran locally from this worktree on port 3400 against `logistics42_test`, and the web app on port 3401 (`NEXT_PUBLIC_API_URL`). The Docker stack and the dev database `clensy` were not used, so this branch's migration was not applied to a shared database. All six checks PASS: (1) a SCHEDULER intake of `COLLECTION` + `DELIVERY` with a saved address, ₱50 and a time shows "Awaiting collection" in the list badge and progress; (2) start and complete the collection: Received, step done, history shows both events with the actor's email; (3) to Awaiting delivery, fail the return leg with a reason, reschedule, complete: Completed; (4) FINANCE sees the pay-on-delivery notice, its button opens Record payment, cancel records nothing; (5) CUSTOMER_SUPPORT has no staff picker at intake and only Complete on a leg; (6) the invoice shows "Collection" and "Return delivery" after the order lines. The check found the dialog-height bug fixed under D8 and a fieldset overflow fixed with it. Screenshots: `evidence/screenshots/`.

### Observations for M7

The ledger lists each task's deferred Minor findings for M7 triage. Notable: no `MAX_MINOR_UNITS` guard on invoice totals with fees (an int4 overflow surfaces as a rolled-back 500; the spec keeps `computeInvoiceTotals` unchanged); a malformed uuid id surfaces as a 500, consistent with existing services; GraphQL inputs do not enforce the reason maximum or address-field minimums (plan decision o: the domain and the database refuse them, nothing truncates); `createLaundryReturnDeliveryLeg` checks the fee lock before fee validity; Prettier formatting differs in three Task 13 files (CI does not run Prettier).

## Slice Completion Report (M6)

| Field | Result |
| --- | --- |
| Slice | #42 Laundry collection and return-delivery logistics |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/42 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | Pending |
| M8 | Pending |
| M9 | Pending |
| Branch | `feat/42-laundry-logistics` |
| PR | n/a (no PR; not authorized) |
| Status | **Ready for M7** |

### Shipped

- Staff collection at intake: an order can start `AWAITING_COLLECTION` with a collection leg; completing the collection receives the order.
- Return-delivery legs for `DELIVERY` orders, including adding one after intake; the order cannot complete while its return leg is open.
- Leg commands (schedule, assign staff, start, fail, complete, cancel, change fee) with an append-only history recording the actor separately from the assignee, and audit rows.
- Fee lines (Collection, Return delivery) on invoices, generated inside the transaction under the order lock; a fee lock while an invoice is active.
- GraphQL surface with §4.9 roles, release-gate probes and tenant-isolation guards.
- Web: the intake choice and leg blocks, the Logistics section with role- and status-driven actions and history, the pay-on-delivery notice, invoice line labels, progress for collected orders.

### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** |
| Typecheck | **Passed** |
| Lint | **Passed** |
| Build | **Passed** |
| Package validation | N/A |

### Next Gate

**M7 — Code Review**

## M7 record

| Round | Subject | Reviewer | Decision | Record |
| --- | --- | --- | --- | --- |
| 1 | Uncommitted staged tree `121320534c6b3bf8a3befe330b0770f720d96eab` (diff from `db650ae`) | Fresh independent agent, most capable model (not a self-review) | **Approved for merge**: 0 Blocker, 0 Important, 12 Minor (M1–M12) | `.superpowers/sdd/2026-12-11-laundry-logistics-plan/m7-review.md`, kept unchanged as historical evidence (sha256 `fdebb01e8c8ad4f28a0c1afbc43502715287a7d39a8c7c03db1cec31aa7f9bcc`) |
| 2–3 | Revised tree after the remediation below | Fresh independent agent, most capable model | Round 2 Returned for Revision (I1); round 3 **Approved for merge** on `4f96a29d6077a7178caa99fbdd6ed6605cc5a31a` | `.superpowers/sdd/2026-12-11-laundry-logistics-plan/m7-review-r2.md` |

The round 1 approval does not carry to the revised tree. The tree changed, so M7 was repeated as a fresh review.

## M7 remediation (owner request, 2026-12-11)

The owner asked for every actionable M7 finding and every in-scope follow-up observation to be resolved before M8, with no commit, push, PR or external write. Method: one API implementer (R1) and one web implementer (R2), each test-first (red, then green, recorded), a controller run of the full CI set, a browser check (R3), a web follow-through for M1 (R4) with a browser recheck (R5), then a fresh independent review of the whole revised slice. Records: `.superpowers/sdd/2026-12-11-laundry-logistics-plan/rem-{1,2,3}-brief.md`, `rem-{1,2,3}-report.md`, `evidence/rem1-*`, `evidence/rem2-*`, `evidence/rem-verify/`, `evidence/rem3-*`.

### Finding-by-finding resolution

| # | Finding (m7-review.md §4) | Disposition | Change | Regression evidence |
| --- | --- | --- | --- | --- |
| M1 | Invoice totals have no int4 guard; above ₱21,474,836.47 is a Postgres 22003 500 | **Fixed** (D10) | `billing/domain/invoice-limits.ts` (new `MAX_INVOICE_MINOR_UNITS = 2_147_483_647`, billing-local, no payments import); `invoices.service.ts` refuses `BadRequestException('Invoice total exceeds the maximum of ₱21,474,836.47')` after `computeInvoiceTotals` (unchanged) and before invoice-number allocation. Web (R4, after the browser check showed only the generic "Unable to generate invoice."): `use-generate-laundry-invoice.ts` classifies that exact server message as `totalTooLarge`, and the page shows "The invoice total would exceed the maximum of ₱21,474,836.47. Lower a fee and try again." in the same `role="alert"`. Every other failure keeps the generic copy, and no arbitrary server text is shown. | Unit: exactly the bound passes, one more is refused, allocation is not reached. e2e `logistics-billing` test 8: 400 with the message, no invoice and no line rows, counter unchanged, no `invoice.generated` audit; lower the fee and generation succeeds with the counter +1. Break: guard removed → 22003, test fails (`evidence/rem1-M1-break.txt`). Web hook and render tests red-first (`evidence/rem4-red.txt`). Browser R5 PASS |
| M2 | GraphQL inputs do not enforce the reason maximum or address-field minimums | **Not changed; owner decision requested** | — | Plan decision o (Accepted at M5) fixes these decorators. The domain refuses every case with a 400 and nothing written, so the observable contract is identical. Changing the inputs would amend decision o. An M9 sentence would exceed the owner's two-clarification M9 limit. **Resolved at M9 (owner-authorized 2026-12-11):** spec §4.3 "Validation responsibilities" documents the implemented split; no code change. |
| M3 | `createLaundryReturnDeliveryLeg` read the fee lock before validating the fee (409 instead of 400) | **Fixed** | `laundry-logistics.service.ts` validates the fee before the transaction, with the writer's message (as `changeFee`) | Unit: -1, 1.5 and 2_147_483_648 on an invoiced order → 400, and the fee lock, transaction and writer are not called; a valid non-zero fee still → 409. Red: 3 failed with 409 (`evidence/rem1-M3-red.txt`) |
| M4 | A COMPLETED order's leg says "inactive" beside an enabled Change fee | **Fixed** (copy only; actions unchanged) | `laundry-logistics-leg-card.tsx`; new key `logistics.inactiveCompleted`: "This order is completed. Only the fee can still be corrected." | Render test: COMPLETED shows the new note and Change fee; CANCELLED shows the old note and no Change fee. Red-first (`evidence/rem2-all-red.txt`) |
| M5 | The Complete dialog's server error is not announced | **Fixed** | `laundry-logistics-leg-dialogs.tsx`: the Complete confirmation is a `FormDialog` with a separate `ServerError` (`role="alert"`). `@clensy/ui` `ConfirmDialog` has no error slot and is shared, so it is unchanged. The confirm button changes from destructive to default styling; completing is not destructive. | Test: the alert holds the message, the description does not, and the dialog stays open. Red-first |
| M6 | A failed legs load has no retry | **Fixed** | `laundry-logistics-section.tsx` Retry (`@clensy/ui` Button, `logistics.retry`); `use-laundry-logistics.ts` exposes `refetch()`. DELIVERY Complete stays hidden while the legs are unresolved (the safe direction). | Section, page and hook tests: the alert and Retry show, Retry refetches, the legs render, and Complete appears after success. Red-first |
| M7 | `hasActiveInvoice` is false while invoices load | **Fixed** | `apps/web/app/app/laundry/[id]/page.tsx`: `hasActiveInvoice={invoices === undefined \|\| Boolean(active)}` (unresolved = locked) | Page tests: loading and errored → disabled; resolved with none → enabled; active → disabled. Red-first |
| M8 | `LaundryOrdersService.lineRepository` is unused | **Fixed** | Injection removed. Test constructions updated in `laundry-orders.service.spec.ts`, `laundry.service.e2e-spec.ts` and `billing.service.e2e-spec.ts`. The assertion `lineRepository.find not called` went with the dependency; the `manager.find(LaundryOrderLineEntity …)` assertion remains. | tsc, full unit and e2e green |
| M9 | A malformed uuid id is a Postgres 22P02 500 | **Not changed; separate follow-up** | — | Cross-cutting. Plan decision o and the repository convention (`create-booking.dto.ts` rationale) use `@IsString()` on ids. Recommended follow-up slice: a global 22P02 → 400 mapping, or an `@IsUUID` policy across modules. |
| M10 | Web files are not Prettier-formatted | **Justified; no change** | — | There is no web Prettier config and CI does not run Prettier (ESLint only, clean). Pre-existing web files differ from default Prettier too, so formatting #42's files alone would make them diverge from their neighbours. A repository-wide formatting decision is separate. |
| M11 | Skipped per-task Commit steps are not a listed deviation | **Recorded** | D9 below | — |
| M12 | (a) Module-graph spec omits Admins and Audit; (b) the saved-address message names the leg field `addressLabel` | (a) **Fixed** (test hardening); (b) **Justified; no change** | (a) `logistics.module-graph.spec.ts`: Admins and Audit must import no Laundry, Billing, Logistics or LogisticsCore module and reach no file under those modules. (b) — | (a) An edge into Laundry or Logistics was already caught indirectly. A temporary Admins/Audit → `LogisticsCoreModule` edge was not caught before the fix (`evidence/rem1-M12a-red.txt`) and is caught after it (`rem1-M12a-caught.txt`); files restored, `cmp` identical. (b) Spec §4.3 says only `<field>`. The snapshot field is what is being validated. No test or web mapping depends on the label case. |

### Follow-up observations (M6/M7 completion report)

| Observation | Disposition |
| --- | --- |
| Invoice totals above about ₱21.47M give a server error | = M1, fixed |
| The Complete dialog's error is not announced | = M5, fixed |
| No retry after a failed legs load | = M6, fixed |
| The shared `@clensy/ui` `Modal` (`packages/ui/src/base/modal.tsx`) has no height limit | **Separate follow-up; not changed** (owner instruction). Evidence: the panel at `:30` is `w-full max-w-lg … p-6` with no `max-h` or `overflow`, inside a centred overlay (`:21`, `flex items-center`), so content taller than the viewport overflows top and bottom unreachably (#42 browser check BUG-1; worked around locally under D8). Reach: `invoice-void-dialog.tsx` uses `Modal` directly, and every `FormDialog` and `ConfirmDialog` consumer inherits the unbounded panel through it. That is 13 non-test files in `apps/web`, including this slice's converted Complete dialog (round 2 review, N5). Rationale: a shared-component change affects slices outside #42 and needs its own review. |
| M9 clarifications | The two "Notes for M9", plus D9 and D10 as deviations. The owner later authorized two more (M2, and the D10 ceiling in invoices §11); see "M9 record". |

Ledger "Observation" items in m7-review.md §5 not listed above remain recorded there as non-blocking test-hygiene and copy notes. None is a defect in shipped behavior, and none is changed by this remediation.

### Further deviations

Deviation ids D1–D10 are this plan's own numbering. They are unrelated to the specification's decision labels, such as the spec's "Fee lock (D10)" (round 2 review, N6).

| ID | Deviation | Reason |
| --- | --- | --- |
| D9 | The per-task "Commit" steps (Tasks 1–15) were not executed; each task was checkpointed as a staged tree. | The owner has not authorized commits (M7 finding M11). |
| D10 | `generateInvoiceFromOrder` refuses a subtotal or total above 2_147_483_647 with a 400 before number allocation. | Owner-requested remediation of M1. It turns a rolled-back 500 into a controlled error. `computeInvoiceTotals` is unchanged (invoices §11.1 item 3). Documented at M9 (owner-authorized 2026-12-11) as invoices spec §11.1 item 10. |

### Verification on the revised tree (controller, `--force`; `evidence/rem-verify/`)

| Command | Result |
| --- | --- |
| `pnpm lint --force` | exit 0 (6/6 tasks) |
| `pnpm --filter api exec tsc --noEmit` / `pnpm --filter web exec tsc --noEmit` | exit 0 / exit 0 |
| `pnpm test --force` | exit 0: api 104 suites / 1719; web 77 files / 3038 (3044 after R4, `rem-verify2/`); `@clensy/web` 1863; `@clensy/client` 19; `@clensy/ui` 124; `@clensy/validation` 79 |
| `pnpm build --force` | exit 0 (7/7) |
| After R4 (web files only; `evidence/rem-verify2/`) | `pnpm lint --force`, web `tsc`, `pnpm test --force` (api 1719, web 3044, `@clensy/web` 1863, client 19, ui 124, validation 79), `pnpm build --force`: all exit 0. The API is unchanged since the e2e run. |
| `DB_NAME=logistics42_test pnpm test:e2e` (apps/api) | exit 0: 76 suites / 872 passed, 1 skipped (opt-in perf) |
| `DB_NAME=logistics42_test pnpm test:e2e:release-gate` | 12/12 |

Role and tenant paths: the full e2e run includes `logistics.tenant-isolation`, `laundry-billing.tenant-isolation`, the role matrix and the release gate, all green. No resolver role list, tenant predicate or lock order changed.

### Browser check (R3)

The Task 15 method was used: the API from this worktree on :3400 against `logistics42_test`, and the web app on :3401. The Docker stack and the dev database were untouched. Only the agent's own PIDs were stopped, and git status was identical before and after.

| Check | Result |
| --- | --- |
| M6: a forced `laundryLogistics` failure, then Retry | **PASS**: the "Unable to load logistics." alert and Retry show, with no Complete order. After Retry the legs render, and Complete order appears (AWAITING_DELIVERY, return leg cancelled). |
| M5: the leg is cancelled via the API while its Complete dialog is open, then Confirm | **PASS**: the dialog stays open, with role=alert "Laundry logistics leg cannot complete from CANCELLED". |
| M7: the invoices response is delayed | **PASS**: Change fee is disabled while pending and enabled once the response resolves with no invoice. |
| M4: leg on a COMPLETED order, and on a CANCELLED order | **PASS**: the new note plus Change fee; the old inactive note and no Change fee. |
| M1 (R3) | **FAIL, then fixed**: the API refused and wrote nothing, but the UI showed only the generic text. This led to R4. |
| M1 (R5, after R4): fee 2147483647 plus a priced line, generated as FINANCE | **PASS**: `alert: The invoice total would exceed the maximum of ₱21,474,836.47. Lower a fee and try again.`. 0 invoice rows for the order. After lowering the fee in the UI, INV-2026-000164 was generated. A forced `{"errors":[{"message":"boom"}]}` still shows "Unable to generate invoice." |

Records: `rem-3-report.md`, `rem-5-report.md`, and the screenshots in `.superpowers/sdd/2026-12-11-laundry-logistics-plan/evidence/rem3-screenshots/` and `…/evidence/rem5-screenshots/`.

### M7 round 2

Fresh independent reviewer (most capable model; did not implement), subject tree `d88e6798cc0063ad37ca03eaca004f6e8b64133b`. Record: `.superpowers/sdd/2026-12-11-laundry-logistics-plan/m7-review-r2.md`.

- **Decision:** Returned for Revision: 0 Blocker, 1 Important (I1), 6 Minor (N1–N6).
- **Original findings:** the reviewer agreed with every M1–M12 disposition, and with the M2 and M9 escalations. It broke M1 and M7 itself, and their tests failed.
- **Regressions:** none found in tenant isolation, roles, transactions, invoice totals, audit, module direction, the Complete dialog conversion or the web error classification.

| # | Round 2 finding | Disposition |
| --- | --- | --- |
| I1 | Three R5 screenshots were staged at the repository root (`evidence/rem5-screenshots/`, because the controller's brief gave a relative path) | **Fixed**: moved into `.superpowers/sdd/…/evidence/rem5-screenshots/`. `git diff --name-status d88e679 09ec5e0` shows exactly three `D` lines. |
| N1 | While invoices are unresolved, the disabled Change fee hint says "has an active invoice" | **Fixed** (R6): optional `invoicesUnresolved` prop and new key `logistics.feeLockUnknown` ("The fee can be changed once the invoice status has loaded."). Still disabled, and the active-invoice copy is unchanged. Two page assertions written for M7's loading and error cases now expect the new copy. Red-first (`evidence/rem6-red.txt`). |
| N2 | `void query.refetch()` can leave an unhandled rejection | **Fixed** (R6): `.catch(() => undefined)`; the query's error state drives the UI. Test asserts the handler is attached. |
| N3 | The web copy depends on the exact API message, held as a duplicated literal | **Justified; no change.** A wording drift falls back to the safe generic copy. A shared constant or an `extensions` error code would add a cross-package contract beyond this slice. Recorded as a follow-up candidate. |
| N4 | The invoices service header comment omits the total-bound refusal | **Fixed** (R6), comment only. |
| N5 | The shared-Modal follow-up understates its reach | **Fixed** in this record (13 `FormDialog`/`ConfirmDialog` consumers). |
| N6 | The plan id D10 collides with the spec's "Fee lock (D10)", and invoices §11 does not describe the bound | **Fixed** (ids qualified as this plan's own). Describing the bound in §11 was done at M9 (owner-authorized): invoices spec §11.1 item 10. |

Verification after R6 (`.superpowers/sdd/2026-12-11-laundry-logistics-plan/evidence/rem-verify3/`): `pnpm lint --force`, api and web `tsc`, `pnpm test --force` (api 1719, web 3048, `@clensy/web` 1863, client 19, ui 124, validation 79) and `pnpm build --force` all exit 0. The API change is comment-only since the full e2e run (76 suites / 872 passed, 1 skipped) and the release gate (12/12).

**Round 3 (scoped re-review, same independent reviewer):** **Approved for merge**: 0 Blocker, 0 Important, 0 new Minor. Subject tree `4f96a29d6077a7178caa99fbdd6ed6605cc5a31a`; the reviewer confirmed it with `git write-tree`, with no root-level `evidence/` and no unstaged changes. The reviewer agreed with every I1 and N1–N6 disposition. A break run on the N1 lock made the two updated page assertions and one section test fail. Record: `m7-review-r2.md` "Round 3 (scoped)".

After that approval, the controller filled in this paragraph. That is the only change after the approved tree, and it touches only this plan file. A later commit carries the approval only if `git diff --name-only 4f96a29 <commit-tree>` lists this plan file and nothing else.

### M8 — Refactoring: N/A (2026-12-11)

The only M8 candidate was `LaundryOrdersService.lineRepository`, which was unused. It was removed during the M7 remediation (finding M8, see "Finding-by-finding resolution"), with tests updated and tsc, unit and e2e green. No other refactoring was identified, so M8 is N/A.

## M9 record

**Scope.** The owner authorized two documentation clarifications on 2026-12-11. They were applied before M8, by owner instruction (M8 had not run then; it is N/A, see "M8" below). No implementation, test or configuration file changed. Paths edited:
- `docs/superpowers/specs/2026-12-11-laundry-logistics-design.md`: §4.3 "Validation responsibilities" and a revision-history note.
- `docs/superpowers/specs/2026-09-06-laundry-invoices-design.md`: §11.1 item 10 and a Status note.
- This plan: the Global Constraints address line; the M2, D10, N6 and "M9 clarifications" rows; "Notes for M9"; and this record.

| Clarification | Cause (traceability) | Checked against |
| --- | --- | --- |
| Logistics spec §4.3 "Validation responsibilities" | M7 finding M2. Plan decision o. | `logistics.inputs.ts`: address `@Transform(trim)` + `@MaxLength`; `LaundryLogisticsReasonInput.reason` `@IsString()` only. `laundry-logistics.service.ts` `normalizeReason` runs before `runLegCommand`. `laundry-logistics-leg-writer.ts` `normalizeAddressSnapshot` runs inside `createLeg`, before `manager.save(leg)`. Entity `varchar` lengths come from `ADDRESS_LIMITS` and `REASON_MAX_LENGTH`. Web: `create-laundry-order-form.ts` (required fields and `LOGISTICS_ADDRESS_LIMITS`, counted in code points) and `validateVoidReason` (1–500, code points), used by the leg reason dialog. |
| Invoices spec §11.1 item 10, invoice-total ceiling | M7 finding M1, deviation D10 | `invoice-limits.ts` `MAX_INVOICE_MINOR_UNITS = 2_147_483_647`. `invoices.service.ts`: the guard sits after `computeInvoiceTotals` and before `allocateInvoiceNumber`, with message "Invoice total exceeds the maximum of ₱21,474,836.47". Unit tests "accepts a total of exactly 2_147_483_647" and "refuses a total one above the bound, before number allocation and any save". `logistics-billing.e2e-spec.ts` test 8: no invoice, line or audit row, counter unchanged, success after the fee is lowered. Web copy `laundry.ts`; browser check R5. |

The two original "Notes for M9" bullets (`tenantId` not exposed; §4.10 complete-then-cancel) were open at that point and are applied below ("M9 outcome"). M7's approval covers implementation tree `4f96a29d6077a7178caa99fbdd6ed6605cc5a31a`. This M9 update changes documentation only, and no implementation file differs from that tree.

### M9 outcome (2026-12-11)

```text
Decision: Complete
Subject: branch feat/42-laundry-logistics, uncommitted at the time of this record (base db650ae; not merged, not pushed). It was committed afterwards, see the header Status row
Accepted specification: docs/superpowers/specs/2026-12-11-laundry-logistics-design.md (revision 4 + M9 clarifications), with Amendment #42 in the lifecycle spec (§10) and the invoices spec (§11)
Accepted implementation plan: docs/superpowers/plans/2026-12-11-laundry-logistics-plan.md (revision 4)
M7: Approved for merge (round 3, implementation tree 4f96a29d6077a7178caa99fbdd6ed6605cc5a31a)
M8: N/A, see "M8" above
Documentation scope:
- docs/superpowers/specs/2026-12-11-laundry-logistics-design.md
- docs/superpowers/README.md
- docs/history/shipped-slices.md
- docs/features/laundry.md
- packages/web/README.md
- this plan (header Status row, "Notes for M9", M8, M9, M10 and completion report)
Updated artifacts:
- logistics spec §4.9 ← "Notes for M9" bullet 1: `tenantId` is not a GraphQL field (checked against logistics.types.ts header comment and the type's fields, and the laundry order type's comment)
- logistics spec §4.10 bullet 3 ← "Notes for M9" bullet 2: complete-first then cancel succeeds, cancel-first refuses the completion (checked against logistics.concurrency.e2e-spec.ts cases 1a and 1b); revision-history row gets an M9 note
- docs/superpowers/README.md ← spec Accepted: new index row; Amendment #42 named on the "Laundry orders & lifecycle" and "Laundry invoices" rows; plans count 92 → 93 (93 files in plans/ on this branch at the time; 94 after the update against `main` brought in #247's plan, commit `97cdf3b`)
- docs/history/shipped-slices.md ← new section "Laundry collection & return delivery logistics (#42)": statuses and intake, operations and roles, order coupling, completion guard, fee lines and fee lock, in-transaction generation, invoice-total ceiling, migration 1791216000000-CreateLaundryLogistics
- docs/features/laundry.md ← lifecycle diagram and intake method; new "Collection and return delivery (#42)" section with "Invoices and fee lines" and the ceiling; spec links
- packages/web/README.md ← LaundryIntakeMethod, the laundry-logistics-actions exports (packages/web/src/index.ts lines 28–40), LaundryIntakeMethodFieldset, the collection step in progress
Editorial changes:
- None
Content updates:
- Everything listed under "Updated artifacts"; "Notes for M9" bullets 1 and 2 marked applied; the M9 record's "open" sentence and the "M8 has not run" wording brought up to date
Verification:
- Links and anchors: every relative link and anchor in the six edited files resolves (script run on all six, 0 failures)
- Heading hierarchy: no jumps in any of the six files (same script); headings added: shipped-slices H2, laundry.md H2 and H3, plan H3 and one H2
- Status consistency: the index row "Accepted" matches the logistics spec's Status row (Accepted); the two amended rows match their Status rows naming Amendment #42
- Contradictions: no conflict with the plan's earlier sections (M6/M7 records state "M8 Pending"/"M9 Pending" as of their time, in the M6 completion report, which is historical)
- Code checks: roles against logistics-roles.ts and role-matrix.ts; the guard message and ceiling message against laundry-orders.service.ts and invoices.service.ts; the migration name against the migrations directory; web exports against packages/web/src/index.ts
- Scope: `git status --porcelain` and `git diff --name-only` before and after differ by exactly four paths (`docs/features/laundry.md`, `docs/history/shipped-slices.md`, `docs/superpowers/README.md`, `packages/web/README.md`). The logistics spec and this plan were already modified before M9 and are the other two scope paths; no other file changed
- Formatting: prettier not run; the edits follow the surrounding style
Gate: Documentation complete. Code/behavior/contracts unchanged by this stage.
```

### M10 — Workflow validation: N/A (2026-12-11)

No workflow asset changed. `git diff --name-only 7686f09 -- docs/workflows workflow.yaml .claude` prints nothing, and `git status --porcelain -- docs/workflows workflow.yaml .claude` prints nothing. Per CLAUDE.md and the #231 and #247 precedents, M10 is N/A.

## Slice Completion Report (M9–M10)

| Field | Result |
| --- | --- |
| Slice | #42 Laundry collection and return-delivery logistics |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/42 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved for merge** (round 3, tree `4f96a29d6077a7178caa99fbdd6ed6605cc5a31a`) |
| M8 | N/A |
| M9 | **Complete** |
| M10 | N/A |
| Branch | `feat/42-laundry-logistics` |
| PR | n/a at the time of this report; later [PR #273](https://github.com/rexescario-dev/clensy-platform/pull/273) |
| Status | **Ready for PR** |

### Shipped

- Documentation of the shipped slice: the two original "Notes for M9" applied to the logistics spec, the spec index and plan count, the shipped-slices note, the laundry feature page and the `@clensy/web` README.

### Validation

| Check | Result |
| --- | --- |
| Tests | N/A (documentation only; M6/M7 results stand) |
| Typecheck | N/A |
| Lint | N/A |
| Build | N/A |
| Package validation | N/A |
| Link, anchor and heading check | **Passed** |

### Next Gate

**PR** (owner request required; nothing is committed, pushed or merged).

## Branch update against main and M7 on the new head

After the M9–M10 report the owner asked for the slice to be committed by logical group and opened as a PR. The eight commits `6e46efc..cbd540a` were pushed and opened as [PR #273](https://github.com/rexescario-dev/clensy-platform/pull/273). Their tree differs from the round 3 approved tree `4f96a29` only in seven documentation files. The readiness run (CLAUDE.md "Merge preflight") found the PR `BEHIND`. The owner approved the update push, and the branch was updated with `git merge --no-ff origin/main` and an ordinary push. There was no rebase and no force-push.

| Value | |
| --- | --- |
| A (approved head) | `cbd540ae7a59f5b4190a52836f521cf5564d0254` |
| M (merge base) | `7686f09f211e1afac37c81fdad4628dff7f9b027` |
| B (`main` merged in) | `593e4309c160f9267b2ef83be54d048524fd29ec` (#247 jobs status labels) |
| N (new head) | `97cdf3bc7eced4a791998afe92559edbbd8daa84`: merge `374e556`, then `97cdf3b`, which sets the spec index plan count to 94 |
| `git diff M A \| git patch-id --stable` | `e688f7f6953ba39dd7fe213b773340f4059f6f5b` |
| `git diff B N \| git patch-id --stable` | `27319e3be000fd014a26f983890a49173c4e4867` |
| `git diff --no-renames --name-only M B` | The 13 files of #247: `apps/web/app/app/jobs/page.tsx`, `apps/web/lib/jobs-status-labels.render.test.tsx`, `docs/superpowers/README.md`, `docs/superpowers/plans/2026-12-11-jobs-status-labels-plan.md`, `docs/superpowers/specs/2026-12-10-jobs-status-labels-design.md`, `packages/web/README.md`, `packages/web/src/bookings/booking-data-table.test.tsx`, `packages/web/src/bookings/booking-data-table.tsx`, `packages/web/src/i18n/messages.ts`, `packages/web/src/i18n/messages/en/jobs.ts`, `packages/web/src/index.ts`, `packages/web/src/jobs/job-status-labels.test.ts`, `packages/web/src/jobs/job-status-labels.ts` |
| `git diff --no-renames --name-only M A` | The slice's 172 files |

| Carry-over condition (step 4) | Outcome |
| --- | --- |
| 1. No conflicts | **Pass** |
| 2. Identical patch ID | **Fail** |
| 3. No overlap | **Fail**: `docs/superpowers/README.md`, `packages/web/README.md` and `packages/web/src/index.ts` are in both lists |
| 4. No dependency or shared-configuration file | **Pass** |

The approval did not carry over, so M7 was repeated on N as a fresh, independent review on the most capable model (`.superpowers/sdd/2026-12-11-laundry-logistics-plan/m7-review-n.md`).
- **Result: Approved for merge** on `97cdf3b`, with 0 Critical, 0 Important and 2 Minor findings.
- The slice diffs `M..A` and `B..N` differ only in the plan count line. The merged `packages/web/src/index.ts` keeps both the jobs and the logistics exports.

Local checks on N before the push (`evidence/update-verify/`):
- api lint: exit 0;
- api unit tests: 1719 passed;
- api e2e: 872 passed, 1 skipped.

All four required PR checks then passed on N, and the readiness run reported `CLEAN`.

### M7 on N: resolution of the two Minor findings (owner request, 2026-12-11)

| Finding | Resolution |
| --- | --- |
| **1. The plan record is stale on N.** The Status row says "Uncommitted", the M9 outcome subject says "uncommitted", the plan count is 93, and the branch update is not recorded. | **Fixed (docs).** The Status and Branch rows are brought up to date. The M9 outcome and the M9–M10 report keep their wording as of their time, with a pointer to the later state (committed; count 94). This section records the branch update with every value step 4 requires. The M6 completion report is historical and unchanged. |
| **2. The saved-address pickers show at most 100 properties.** The server's `PLATFORM_PAGE_MAX` is 100, and the pickers ignored `pageInfo.hasNextPage`. | **Fixed (R7).** The picker now says when the list is truncated instead of hiding it silently, following the order page's existing truncation pattern (`hasMoreInvoices`, order lines). `SavedAddressState` `ready` carries `hasMore` from `customerProperties.pageInfo.hasNextPage` in both the intake dialog and the Add return delivery dialog. When it is true, a notice reads "Only the first 100 saved addresses are listed. To use another, choose “Enter an address” and type it in." (`logistics.address.savedTruncated`), and the select's `aria-describedby` includes it. No server, GraphQL operation, @clensy/ui or shared dialog change. No requirement changes: spec §4.13 still offers a saved address or a typed one. |

R7 evidence (`.superpowers/sdd/2026-12-11-laundry-logistics-plan/rem7-report.md`):
- **Red first:** a new test in `laundry-logistics-section.render.test.tsx` and one in `laundry-list-page.interaction.test.tsx` failed before the change (2 failed, 92 passed).
- **Green after the change:** the three touched files pass, 100 tests. `laundry-presentation-contract.test.ts` gains the new key in its key union.
- **Break run:** forcing `hasMore: false` in the Add return delivery dialog makes its new test fail. The break was restored.
- **Static checks:** web and @clensy/web typecheck and lint exit 0.

**R7b** resolves the round's second Minor finding: the page size 100 was written in three places. `SAVED_ADDRESS_PAGE_LIMIT = 100` (`laundry-logistics-address-fields.tsx`, matching the server's `PLATFORM_PAGE_MAX`) is now used by both queries. The copy reads "Only the first {max} saved addresses are listed. …", and `{max}` is filled in where the notice is built. The rendered text is unchanged, and the existing tests still assert "100".

**Verification on the revised tree:**
- R7, `evidence/rem7-verify/`: `pnpm lint --force`, `pnpm test --force` and `pnpm build --force` all exit 0. Tests passed: api 1719, web 3061, @clensy/web 1867, client 19, ui 124, validation 79.
- R7b, `evidence/rem7b-verify/`: lint, test and build for `web` and `@clensy/web` exit 0. Tests passed: web 3061, @clensy/web 1867.
- API e2e was not re-run, because no API file changed after `evidence/update-verify/` (872 passed, 1 skipped).

### M7 on the revised tree

| Round | Subject | Reviewer | Result | Record |
| --- | --- | --- | --- | --- |
| N | `97cdf3b` (branch update) | Fresh independent agent, most capable model | **Approved for merge**: 0 Critical, 0 Important, 2 Minor | `.superpowers/sdd/2026-12-11-laundry-logistics-plan/m7-review-n.md` |
| N r2 | `97cdf3b` plus the R7 and plan-record changes | Fresh independent agent, most capable model (not the implementer) | **Approved for merge**: 0 Critical, 0 Important, 2 Minor. (1) The plan must cite this review, the new head and the update evidence: resolved by this M9 record. (2) The 100 was duplicated: resolved by R7b. | `.superpowers/sdd/2026-12-11-laundry-logistics-plan/m7-review-n-r2.md` |
| N r2, R7b re-review | the same reviewer, scoped to R7b | the same | **Approved for merge**: Minor 2 resolved, no new findings | the same file, "R7b re-review" section |

After the review, `docs/features/laundry.md` gained one sentence on the saved-address picker, as part of M9; this plan also changed. Those are the only changes, and they are committed together with the R7 and R7b code.

### M8 — Refactoring: N/A (R7/R7b)

R7b already removed the one duplication the review found, and no other refactoring candidate was identified, so M8 is N/A.

### M9 — Documentation: Complete (R7/R7b)

- `docs/features/laundry.md`, Legs bullet: staff pick a saved address or type one in. The picker lists the first 100 and says when there are more.
- This plan:
  - the header Status and Branch rows;
  - pointers from the M9 outcome and the M9–M10 report to the later state;
  - this section, with the citations M7 asked for.
- The spec is unchanged: §4.13 already offers a saved address or a typed one, and the notice adds no requirement. The spec index, shipped slices and `packages/web/README.md` are unchanged; the new constant is app-internal, not a `@clensy/web` export.

### M10 — Workflow validation: N/A (R7/R7b)

No workflow asset changed: `git diff --name-only HEAD -- docs/workflows workflow.yaml .claude` and `git status --porcelain` on the same paths print nothing.

## Slice Completion Report (M7–M10, after the branch update)

| Field | Result |
| --- | --- |
| Slice | #42 Laundry collection and return-delivery logistics |
| M7 | **Approved for merge** (fresh review of `97cdf3b` plus R7/R7b, `m7-review-n-r2.md`) |
| M8 | N/A |
| M9 | **Complete** |
| M10 | N/A |
| Branch | `feat/42-laundry-logistics` |
| PR | [#273](https://github.com/rexescario-dev/clensy-platform/pull/273) |
| Status | **Ready to commit and push**, pending the owner's approval. After the push: the four required checks, then the readiness run. |
