# Laundry Collection & Return Delivery Logistics — Specification

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-11, together with [Amendment #42 to the laundry orders lifecycle spec](2026-09-06-laundry-orders-lifecycle-design.md#10-amendment-42--collection-intake-and-logistics-coupling) and [Amendment #42 to the laundry invoices spec](2026-09-06-laundry-invoices-design.md#11-amendment-42--logistics-fee-lines). |
| **M3 history** | **Round 1** (fresh independent reviewer, most capable model, 2026-12-11, reviewed `22390df`): **Returned for Revision**. The design held: D1–D15 applied consistently; lock order, fee-lock race, sequence allocation and tenant isolation sound against the code; §5.1 calls 1–13 and 4a confirmed. Four text defects: **F1** a cancelled, never-scheduled leg broke the `scheduledAt` rule and `CHECK`; **F2** Amendment #42 to #37 did not supersede every remainder sentence it changes, notably §4.9's single client-side branch predicate; **F3** Amendment #42 to #38 did not state the in-transaction generation or the line ordering and its sort contract; **F4** the address rules for a value copied from a property were missing, and the "align with `Property`" sentence was wrong (`Property` has no limits). Eleven non-blocking notes. **Round 2** (same reviewer, 2026-12-11, reviewed revision 2 at `ea009e5`): **Returned for Revision**. F1–F4 and notes 1–11 resolved as required; one new blocker, **R2-F1**: revision 2 made `kind` sortable but not filterable, which nestjs-query cannot do. Three non-blocking notes. **Round 3** (same reviewer, 2026-12-11, reviewed revision 3 at `db650ae`): **Accepted**, no findings; R2-F1 and round 2 notes 1–3 resolved, every dependency relationship re-checked against the code. |
| **M3 decision** | **Accepted** — 2026-12-11, for this specification and both Amendments #42. The owner confirmed all fourteen §5.1 author calls (1–13 and 4a) without change on 2026-12-11, with two clarifications recorded as revision 4 (§4.5, §4.6, §7). Revision 4 changes no decision. The owner authorized M4 Implementation Planning; this decision does not authorize implementation. |
| **Revision history** | Revision 1: first draft (`22390df`). Revision 2 applies M3 round 1 with no change to any owner decision. **F1:** §4.2, §4.4 and §4.11 allow a null `scheduledAt` for `UNSCHEDULED` and `CANCELLED`. **F2:** a precedence clause in the #37 status row, and #37 §10.1 item 13 lists every superseded sentence, including §4.9/§8.4.4's action-set rule, with the open-return-leg predicate as the one added presentation predicate. **F3:** #38 §11.1 items 7–8 state the in-transaction generation and the `kind`-first default sort, with `kind` added to `InvoiceLineSortFields`; item 9 lists the superseded sentences; a precedence clause is in the #38 status row. **F4:** §4.3 states that copied values are trimmed and validated like typed ones, and a non-conforming property is refused naming the field. Non-blocking notes 1–11 are applied (§4.5, §4.6, §4.7, §4.9, §4.12, §4.13, §7, header). Revision 3 applies M3 round 2: **R2-F1** `kind` cannot be sortable without being filterable in nestjs-query, so it becomes a `@FilterableField`, both sortable and filterable (#38 §11.1 items 8–9, §4.8 here); round 2 notes 1–3 applied (§4.13 notice sentence, #38 §11.1 item 7 replacement-lookup order, §7 cancelled-collection progress test). Revision 4 records the owner's two clarifications when confirming the §5.1 calls: **(call 4)** the history records the authenticated staff member who performed each change, separately from the assigned staff member (§4.6); **(call 9)** the boundaries of adding a return-delivery leg after intake, including a zero-fee leg with an active invoice and concurrent requests (§4.5, §7). It also records the owner's note to call 10 that the database, the GraphQL validation and the web form enforce the same limits (§4.3). M9 clarification (2026-12-11, owner-authorized, after M7): §4.3 "Validation responsibilities" states which layer enforces which address and reason rule (M7 finding M2). No behavior changes. M9 clarification (2026-12-11, owner-authorized): §4.9 notes that `tenantId` is not a GraphQL field, and §4.10 states the outcome of each concurrent completion and cancel order. No behavior changes. |
| **Kind** | Architecture RFC: product behavior and contracts for this slice. Not a process specification. |
| **Date** | 2026-12-11 |
| **Tracking** | [#42](https://github.com/rexescario-dev/clensy-platform/issues/42) "Pickup, Delivery & Logistics for Laundry Orders". |
| **Depends on** | [Laundry orders & lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) (Accepted, #37, with Amendments #164 and #182). **Amends** it in place (Amendment #42, its §10): a new starting status `AWAITING_COLLECTION`, a new immutable `intakeMethod` field, and two order transitions driven by logistics. [Laundry invoices](2026-09-06-laundry-invoices-design.md) (Accepted, #38, with Amendments #39 and #222). **Amends** it in place (Amendment #42, its §11): invoices gain logistics fee lines. [Laundry invoice payments & refunds](2026-11-02-laundry-payments-design.md) (Accepted, #39). **Relies upon** it unchanged: payment terms stay informational (its §4.8 rule that `paymentTerms` and `dueDate` never block or allow a write), and the Record payment flow is reused as is. [Invoice voiding & replacement](2026-12-09-invoice-voiding-design.md) (Accepted, #222). **Relies upon** it unchanged: void-and-replace is the correction path for an invoiced fee. [Customers & properties](2026-08-15-customers-properties-design.md) (Accepted). **Relies upon** it: a saved `Property` is a source an address may be copied from; it is never referenced. [Multi-tenant architecture](2026-09-23-multi-tenant-architecture-design.md) (Accepted, with the #106 amendment). **Relies upon** its tenant predicate, composite tenant foreign keys, role identifiers, relation-field authorization rule and two-tenant release gate. [Admin foundation](2026-08-14-admin-foundation-design.md) (Accepted). **Relies upon** its staff accounts and audit logging. |
| **Source-material note** | Issue #42 cites a "Laundry Module Discovery report, §3, §8, §13". As recorded in the #37 and #38 specifications, that document does not exist anywhere retrievable. This specification is built from the #42 ticket body, the Accepted specifications above, the code, and the owner's decisions in the 2026-12-11 brainstorm (D1–D15 below). Where this specification departs from the ticket's wording, D1–D15 record the owner's reason. |
| **Owner decisions (2026-12-11, brainstorm)** | **D1:** an order whose laundry staff will collect starts in a new status, `AWAITING_COLLECTION`, before `RECEIVED`. `RECEIVED` keeps its meaning: the laundry is physically in the shop's custody. **D2:** the two legs are named `COLLECTION` and `RETURN_DELIVERY`, not `PICKUP` / `DROPOFF`, because `fulfillmentType = PICKUP` already means "the customer collects finished laundry at the shop". `fulfillmentType` keeps its meaning and stays immutable. **D3:** `AWAITING_COLLECTION` exits only to `RECEIVED` (by completing the collection leg) or `CANCELLED`. **D4:** completing a collection leg moves the order to `RECEIVED`, and completing a return-delivery leg moves it from `AWAITING_DELIVERY` to `COMPLETED`, each in the same transaction as the leg. **D5:** the two legs have fully independent schedules, staff and status. A failed leg is rescheduled on the same row, and every attempt stays in the history. **D6:** a leg's address is a snapshot fixed at creation. Editing or deleting a saved address never changes it. Rescheduling and reassigning change only the time and the staff member. **D7:** every leg has a fee set when it is created. It is required, and zero means free. The fee is frozen on the leg and later fee-policy changes never reach it. **D8:** legs are created at intake: a collection leg for a collection order, a return-delivery leg for a `DELIVERY` order. **D9:** invoice generation copies each non-zero leg fee as its own invoice line of a logistics kind. A zero fee adds no line. An invoice carries at most one line per leg. A replacement invoice (#222) copies the frozen fee again. **D10:** while an order has an active (non-`VOID`) invoice, its legs' fees cannot change. A fee correction after invoicing goes through void, fee change, then replacement. **D11:** pay-on-delivery stays informational. Completing a delivery never records a payment and never bypasses payment validation; the web offers the existing Record payment dialog when money is still due. **D12 (Approach 1):** a new `modules/logistics` owns the legs and an append-only history table. It moves the order only through a narrow laundry service, and billing reads fees through a narrow logistics read contract. Neither module writes the other's tables. **D13:** the order page shows each leg and its full history (schedule, reschedule, assignment, failure with reason, completion, fee changes). **D14 (from the ticket):** proof of delivery, delivery zones, zone-based fees and a generic delivery platform are out of scope. **D15 (after the builder check):** staff can cancel a leg that is not needed, with a required reason. `CANCELLED` is a final leg status and means the trip was not and will not be performed; the history never records a trip that did not happen. Cancelling a collection leg records that the customer brought the laundry in: the order moves `AWAITING_COLLECTION → RECEIVED` in the same transaction. Cancelling a return-delivery leg leaves the order where it is; staff then use the normal Complete action, under its existing roles. A cancel never changes the fee, and a cancelled leg is never reopened or completed. |
| **Governing process** | [Standardized Agent Workflows](../../workflows/specs/agent-workflow-design.md), stage M2. |
| **Review requested** | The owner asked for an independent M3 review, covering the lifecycle amendment across the whole transition matrix, roles, the progress display, invoice eligibility and the existing lifecycle tests, not only the new enum value. |

---

## 1. Primary question and thesis

**Question:** How does the shop collect laundry from a customer and deliver finished laundry back, so that each trip is scheduled, assigned, completed or failed and retried, charged exactly once, and recorded against an address that never changes after the fact?

**Thesis:** A new module, `modules/logistics`, owns `LaundryLogistics`: at most one **leg** per order per direction (`COLLECTION`, `RETURN_DELIVERY`). Each leg holds a flat address snapshot copied at creation, a frozen fee, an optional schedule time, an optional assigned staff member, and a status (`UNSCHEDULED → SCHEDULED → EN_ROUTE → COMPLETED`, with `FAILED` and back to `SCHEDULED` for a retry). A leg that is not needed is cancelled with a reason (`CANCELLED`, final). Every change appends a row to `LaundryLogisticsEvent`, an append-only history the order page displays. Intake gains an `intakeMethod`: `DROP_OFF` starts the order at `RECEIVED` as today. `COLLECTION` starts it at the new `AWAITING_COLLECTION` status with a collection leg, and the order reaches `RECEIVED` only when that leg completes. A `DELIVERY` order gets a return-delivery leg at intake. Completing that leg completes the order. The leg write and the order transition always share one transaction. Invoice generation copies each non-zero leg fee as a logistics invoice line; fees lock while an active invoice exists. Payment terms stay informational.

## 2. Scope

### In scope (normative)

- **Domain (`modules/logistics/domain`, plain TypeScript):** `LaundryLogistics`, `LaundryLogisticsDirection`, `LaundryLogisticsStatus`, `LaundryLogisticsAddressSnapshot`, `LaundryLogisticsEvent`, `LaundryLogisticsEventType`, the leg status transition policy, the fee rule and the failure-reason rule.
- **Application:** create a leg (at intake, and for an existing `DELIVERY` order that has none, §4.5), schedule and reschedule, assign and unassign staff, start (en route), complete, fail, cancel, change fee. A read of an order's legs with their events. A read of the fees for invoicing.
- **Infrastructure:** two TypeORM entities with an embedded address snapshot, one migration.
- **Presentation:** GraphQL types, inputs, one read query, the leg mutations, and a read of assignable staff (§4.9).
- **Laundry (via Amendment #42 §10):** `AWAITING_COLLECTION`, `intakeMethod`, intake input for both legs, the two logistics-driven transitions, and the `completeLaundryOrder` guard (§4.7).
- **Billing (via Amendment #42 §11):** logistics fee lines at generation, the fee lock.
- **Web:** intake (how the laundry arrives, addresses, fees), a Logistics section on `/app/laundry/[id]` (leg details, actions, history), the progress display and list badge for `AWAITING_COLLECTION`, logistics lines on the invoice view, and the pay-on-delivery prompt.
- **Release gate and guards:** every new operation and table classified in the role matrix, root-operation inventory, tenant snapshot, tenant-read authorizer sweep and the laundry/billing schema guard.

### Out of scope (normative)

- Proof of delivery (photo, signature). No attachment or file-storage infrastructure exists. A later slice may add evidence to a `COMPLETED` event; nothing here blocks that.
- Delivery zones, zone-based or distance-based fees, any fee calculation. `feeMinorUnits` is entered by staff. A future fee service can fill the same field with no schema change.
- A generic delivery platform for other domains (bookings, jobs). This module is laundry-scoped.
- Reusing or referencing `PropertyEntity` for a leg's address.
- Route planning, maps, geocoding, driver apps, customer notifications, customer self-service booking.
- Payment collection coupled to delivery. Pay-on-delivery stays informational (D11). Relaxing the prepaid `PAID → PROCESSING` gate is a separate policy change.
- Editing a leg's address after creation (§9).
- A supplementary invoice for a fee added after invoicing.
- A general audit-log read API (#165). History here comes from the module's own event table.

## 3. Terminology

- **Leg** — one `LaundryLogistics` row: one trip between the shop and the customer for one order, in one direction.
- **`LaundryLogisticsDirection`** — `COLLECTION` (staff collect the customer's laundry and bring it to the shop) or `RETURN_DELIVERY` (staff deliver finished laundry to the customer). At most one leg per `(laundryOrderId, direction)`.
- **`intakeMethod`** (on `LaundryOrder`) — `DROP_OFF` (the customer brings the laundry in; today's only path) or `COLLECTION` (staff collect it). Chosen at intake, immutable. Independent of `fulfillmentType`.
- **`fulfillmentType`** (unchanged) — how finished laundry goes back: `PICKUP` (the customer collects it at the shop) or `DELIVERY` (staff deliver it). "Pickup" in this domain always means this, never staff collection.
- **Address snapshot** — the address fields copied onto a leg at creation. Never re-read from any source.
- **Fee** — `feeMinorUnits`, an integer ≥ 0 set at leg creation. Zero means free.
- **Fee lock** — the rule that a leg's fee cannot change while the order has an active invoice (D10).
- **Event** — one append-only `LaundryLogisticsEvent` row recording a change to a leg.
- **Active invoice** — a non-`VOID` invoice (#222).

## 4. Domain and behavioral contracts

### 4.1 Module placement and boundaries

- `modules/logistics` follows the domain → application → infrastructure → presentation layering.
- **Logistics owns** `laundry_logistics_entity` and `laundry_logistics_event_entity`. No other module reads or writes them except through logistics services.
- **Logistics never writes laundry tables.** It changes an order's status only by calling a narrow laundry application service (§4.7) with its own `EntityManager`, so both writes share one transaction.
- **Billing reads fees** only through a logistics read contract (§4.8), the way it reads orders through `OrderForInvoicing`.
- **Logistics reads "has an active invoice"** only through a narrow billing read (§4.8).
- **No circular Nest module import and no `forwardRef`.** Laundry, logistics and billing all need something from each other: intake creates legs, logistics moves the order, billing reads fees, the fee lock reads invoices. M4 MUST pick a wiring that keeps the module graph acyclic. Options include a laundry-owned port that logistics registers an implementation for, or a small logistics read module that billing imports separately from the logistics write module. Intake is one of these cases: the laundry `receiveLaundryOrder` operation must create legs while logistics depends on laundry (workable options: a logistics core with no laundry dependency, or a logistics-owned intake orchestrator behind the same GraphQL operation). This specification fixes the behavior and the "one transaction" requirement, not the wiring.

### 4.2 `LaundryLogistics` (the leg)

| Field | Type | Rules |
| --- | --- | --- |
| `id` | uuid | |
| `tenantId` | uuid | Always equals the order's tenant (composite FK, §4.11). |
| `laundryOrderId` | uuid | Required, immutable. |
| `direction` | `COLLECTION \| RETURN_DELIVERY` | Required, immutable. Unique per `(tenantId, laundryOrderId, direction)`. |
| address snapshot | embedded, flat columns (§4.3) | Set at creation, immutable. |
| `sourcePropertyId` | uuid, nullable | Soft pointer to the `Property` the address was copied from, for traceability only. **No foreign key**; the property may later change or be deleted. `null` when the address was typed in. |
| `feeMinorUnits` | integer | Required, `0 ≤ fee ≤ MAX_MINOR_UNITS`. Changes only through the fee command, under the fee lock (§4.6). |
| `scheduledAt` | timestamptz, nullable | `null` only while `UNSCHEDULED`, or when a leg was cancelled before it was ever scheduled (`CANCELLED`). |
| `assignedStaffId` | uuid, nullable | A staff account of the same tenant (composite FK). Optional in every status. |
| `status` | `LaundryLogisticsStatus` | §4.4. |
| `completedAt` | timestamptz, nullable | Set once, by completion; never cleared. Non-null exactly when `status = COMPLETED`. |
| `lastFailureReason` | varchar, nullable | The reason of the latest failure. Set by fail; kept after a reschedule so the leg card can show it. The history has every reason. |
| `createdAt`, `updatedAt` | timestamptz | |

`assignedStaffId` follows the `Payment.recordedByStaffId` / `Invoice.voidedByStaffId` precedent: a plain column with a composite tenant FK `("assignedStaffId", "tenantId") → admin_user_entity (id, "tenantId")`, and no TypeORM relation that would create an id-only FK.

### 4.3 Address snapshot

The same fields as `Property`'s address, copied, never referenced:

| Field | Rules |
| --- | --- |
| `addressLabel` | Required, trimmed, 1–100 characters. A short name such as "Home". Copied from `Property.label` when copied from a property. |
| `addressLine1` | Required, trimmed, 1–200. |
| `addressLine2` | Optional; empty after trimming becomes `null`. Max 200. |
| `city` | Required, trimmed, 1–100. |
| `region` | Required, trimmed, 1–100. |
| `postalCode` | Required, trimmed, 1–20. |
| `accessNotes` | Optional; empty becomes `null`. Max 1000. |

The limits are this specification's. `Property` has none (its inputs are `@IsString()` only and its columns are unbounded), so they apply to the snapshot only. The database columns, the GraphQL input validation and the web form enforce the same limits, and no layer truncates (owner note to call 10). **Every snapshot value is trimmed and validated by these rules, whether typed in or copied from a property.**

**Validation responsibilities** (M9 clarification, owner-authorized 2026-12-11; resolves M7 finding M2). The owner note to call 10 means that no layer uses different numbers and no layer truncates. It does not mean every layer checks every rule. The layers divide the work as follows:

- **GraphQL input validation** trims each address string, then enforces the maximum length from the table above (`@MaxLength`, which counts code points). It does not check the minimums. For `failLaundryLogisticsLeg` and `cancelLaundryLogisticsLeg` it requires only that `reason` is a string. The reason's length is not checked at this layer.
- **The service** is authoritative for every rule. It trims every address value, typed or copied from a property, and checks it against the table: a required field empty after trimming is refused, as is any value over its maximum. It also trims the fail or cancel reason and requires 1–500 characters (§4.5).
- **The database columns** back the maxima: the address columns are `varchar` sized to the table, and the reason columns are `varchar(500)`. A column cannot enforce a minimum.
- **The web form** applies the same rules before submitting, counting code points after trimming: required address fields, the address maxima, and a reason of 1–500 characters. It shows the matching field messages.

Invalid input is refused with `BadRequestException` (400) before anything is persisted:
- A GraphQL refusal happens before the resolver runs.
- The reason check runs before the command's transaction opens.
- The address check runs inside the write transaction, before the leg is saved. The transaction then rolls back, so no order, leg, history row or audit row is written.

The API's error responses are unchanged by this clarification. The service's messages stand, for example item 1 below for a copied property, and "A reason is required" or "The reason must be at most 500 characters" for a reason. No further layer repeats these checks.

**Two ways to supply an address** (exactly one per leg input; both or neither is a `BadRequestException`):

1. **`propertyId`.** The server reads the property inside the write transaction, scoped by tenant, and requires `property.customerId = order.customerId`. A property that is missing, in another tenant, or for another customer fails the same way as a missing one (`NotFoundException`, fail closed). The server copies its current address fields, trims them and validates them by the rules above. A property whose value breaks a rule (for example an empty city or an over-long line) is refused with `BadRequestException("Saved address field <field> is not valid for delivery: <rule>")`, and nothing is written; staff fix the property or type the address in. Values are never truncated. The server sets `sourcePropertyId`. The client never sends the copied fields in this mode.
2. **`address`.** The client sends the fields directly. `sourcePropertyId` is `null`.

**Independence (acceptance criterion of #42).** After creation, no operation on `Property` or on `Customer` reads or writes any leg. No leg operation re-reads a property. Today a property can only be created and updated (`createProperty`, `updateProperty`); there is no property delete, and this slice does not add one. The ticket's "editing or deleting" is met for editing now, and for deletion by construction: the leg holds no FK to the property, so a delete added later cannot cascade to or be blocked by a leg.

### 4.4 Leg status and transitions

`LaundryLogisticsStatus`: `UNSCHEDULED`, `SCHEDULED`, `EN_ROUTE`, `COMPLETED`, `FAILED`, `CANCELLED`.

`UNSCHEDULED` is not in the ticket's list. It covers a leg that exists, with an address and fee, before anyone has picked a time. A return-delivery leg is created at intake, days before the laundry is ready (D8). The ticket's `scheduledAt` cannot be required at that point.

| From | Command | To | Leg preconditions | Order preconditions |
| --- | --- | --- | --- | --- |
| `UNSCHEDULED` | schedule | `SCHEDULED` | — | order status is not final (§4.7) |
| `SCHEDULED` | reschedule | `SCHEDULED` | new time differs from the current one | same |
| `FAILED` | reschedule | `SCHEDULED` | — | same |
| `SCHEDULED` | start | `EN_ROUTE` | — | `COLLECTION`: order is `AWAITING_COLLECTION`. `RETURN_DELIVERY`: order is `AWAITING_DELIVERY`. |
| `EN_ROUTE` | complete | `COMPLETED` | — | same as start; the order transitions in the same transaction (§4.7) |
| `SCHEDULED`, `EN_ROUTE` | fail | `FAILED` | reason required (§4.5) | order status is not final |
| `UNSCHEDULED`, `SCHEDULED`, `EN_ROUTE`, `FAILED` | cancel | `CANCELLED` | reason required (§4.5) | `COLLECTION`: order is `AWAITING_COLLECTION`, and it transitions to `RECEIVED` in the same transaction (§4.7). `RETURN_DELIVERY`: order status is not final. |
| `COMPLETED` | — | — | final | |
| `CANCELLED` | — | — | final | |

- `SCHEDULED → SCHEDULED` (a reschedule) is a state-preserving change, recorded as a `RESCHEDULED` event.
- Cancelling an `UNSCHEDULED` leg leaves `scheduledAt` null; cancelling any other leg keeps its last `scheduledAt`.
- `COMPLETED` and `CANCELLED` are final: no command changes the leg's status again, and no command creates a second leg for the same direction. A cancelled delivery that turns out to be needed after all is outside this slice (§9).
- `FAILED` is not terminal. The only way out is a reschedule, on the same row (D5).
- `EN_ROUTE → SCHEDULED` is not an edge. A trip that started and could not finish is a failure with a reason, then a reschedule.
- `start` requires a `scheduledAt` (implied by `SCHEDULED`). It does not require an assigned staff member; staff assignment is recommended, not enforced (§5.1 call 4).
- A command from a status not in its "From" column fails with `BadRequestException("Laundry logistics leg cannot <verb> from <STATUS>")`.
- Like `LaundryOrderStatusTransitionPolicy`, one domain policy object encodes this table and every status write asserts it first.

### 4.5 Commands

Every command runs in one transaction under `runAuditInTransaction`. It first resolves the leg by `{ id, tenantId }` (a leg in another tenant fails as missing, `NotFoundException`) to learn its `laundryOrderId`, which is immutable. It then locks the laundry order row, then re-reads the leg under lock (§4.10), checks preconditions on the values it read under lock, writes, appends one or more events (§4.6), and emits audit events (§4.12).

| Command | Input | Effect |
| --- | --- | --- |
| create (inside intake) | `direction`, address (§4.3), `feeMinorUnits`, optional `scheduledAt`, optional `assignedStaffId` | Inserts the leg (`SCHEDULED` if a time was given, else `UNSCHEDULED`). Events: `CREATED`, then `SCHEDULED` and `STAFF_ASSIGNED` when given. |
| `createLaundryReturnDeliveryLeg` | `laundryOrderId` + the create fields | Only for an order with `fulfillmentType = DELIVERY`, no existing return-delivery leg, and a status that is not final or `COMPLETED`. This covers `DELIVERY` orders received before this slice. It captures a fresh address snapshot (§4.3) and a required fee, like a leg created at intake. A non-zero fee is refused while the order has an active invoice (fee lock). A zero-fee leg may still be added while an active invoice exists, and the existing invoice is not changed. The one-leg-per-direction invariant holds under concurrency: the existence check runs under the order lock (§4.10), and the unique `(tenantId, laundryOrderId, direction)` index backs it, so of two concurrent requests one creates the leg and the other is refused with `ConflictException`. There is no stand-alone create for `COLLECTION`: a collection leg exists only for an order received with `intakeMethod = COLLECTION`. |
| `scheduleLaundryLogisticsLeg` | `legId`, `scheduledAt` | `UNSCHEDULED`/`SCHEDULED`/`FAILED` → `SCHEDULED`. Event `SCHEDULED` (from `UNSCHEDULED`) or `RESCHEDULED`. |
| `assignLaundryLogisticsStaff` | `legId`, `assignedStaffId` (nullable; `null` unassigns) | Allowed in `UNSCHEDULED`, `SCHEDULED`, `EN_ROUTE`, `FAILED`. The staff account MUST be active, in the caller's tenant, with a tenant scope; else `BadRequestException`. Setting the same value is refused as a no-op. Event `STAFF_ASSIGNED` or `STAFF_UNASSIGNED`. |
| `startLaundryLogisticsLeg` | `legId` | `SCHEDULED → EN_ROUTE`. Event `EN_ROUTE`. |
| `completeLaundryLogisticsLeg` | `legId` | `EN_ROUTE → COMPLETED`, sets `completedAt`, and transitions the order (§4.7). Event `COMPLETED`. |
| `failLaundryLogisticsLeg` | `legId`, `reason` | `SCHEDULED`/`EN_ROUTE` → `FAILED`, sets `lastFailureReason`. The reason is trimmed, 1–500 characters (the #222 void-reason rule). Event `FAILED`. The order's status does not change. |
| `cancelLaundryLogisticsLeg` | `legId`, `reason` | `UNSCHEDULED`/`SCHEDULED`/`EN_ROUTE`/`FAILED` → `CANCELLED`. The reason is trimmed, 1–500 characters, and stored on the event. For a `COLLECTION` leg, the order moves `AWAITING_COLLECTION → RECEIVED` in the same transaction (§4.7). For a `RETURN_DELIVERY` leg, the order does not change. The fee does not change. Event `CANCELLED`. |
| `changeLaundryLogisticsFee` | `legId`, `feeMinorUnits` | Allowed in any leg status, including `CANCELLED` (so a fee for a trip that did not happen can be waived). Refused with `ConflictException` while the order has an active invoice (D10). Setting the same value is refused as a no-op. Event `FEE_CHANGED`. |

`scheduledAt` has no past/future restriction: staff may record a collection that already happened. Times are stored as `timestamptz` and shown in Manila time, as invoice dates are.

**No implicit charges.** No command creates, removes or duplicates a fee. A failure keeps the leg's fee; a reschedule does not add a charge; nothing creates a second leg for the same direction (D5, owner note to D9).

### 4.6 History: `LaundryLogisticsEvent`

An append-only table. One row per change, written in the same transaction as the change.

| Field | Rules |
| --- | --- |
| `id`, `tenantId` | `tenantId` equals the leg's (composite FK). |
| `legId` | The leg (composite FK `("legId", "tenantId")`). |
| `sequence` | Integer, 1-based, per leg; unique `("legId", sequence)`. Assigned under the order lock (§4.10) as the leg's highest sequence plus one. The history is ordered by `sequence`, because several events of one transaction share `occurredAt`. |
| `type` | `CREATED`, `SCHEDULED`, `RESCHEDULED`, `STAFF_ASSIGNED`, `STAFF_UNASSIGNED`, `EN_ROUTE`, `COMPLETED`, `FAILED`, `CANCELLED`, `FEE_CHANGED`. |
| `status` | The leg's status after the change. |
| `scheduledAt` | The leg's `scheduledAt` after the change. |
| `assignedStaffId` | The leg's assignment after the change (plain column + composite tenant FK, like the leg's). |
| `feeMinorUnits` | The leg's fee after the change. |
| `reason` | The failure reason on `FAILED`, the cancellation reason on `CANCELLED`; `null` otherwise. |
| `actorStaffId` | The authenticated staff member who made the change: whoever scheduled, assigned, started, completed, failed, cancelled or changed the fee. It is taken from the request's authenticated user, never from the leg's assignment. It is recorded separately from `assignedStaffId`; the two often differ (for example a support agent completing a trip assigned to a driver, or a leg started with no one assigned). |
| `occurredAt` | Server time of the write transaction. |

Each row records the leg's state **after** the change. The state before a change is the previous row's, so previous times, previous staff and the attempt sequence are all reconstructable without reading the leg. A creation that also schedules and assigns writes `CREATED`, `SCHEDULED`, `STAFF_ASSIGNED` in that order, each with the state after its own step.

**Append-only means:** no application code path updates or deletes an event, and no GraphQL operation does. Events are removed only with their order's tenant data by whatever process removes tenant data today (none in the application). M4 MAY add a database trigger refusing `UPDATE`/`DELETE`; the #39 payment ledger is the precedent for what is required (no code path), and a trigger is optional.

An **attempt**, for display, is the stretch from a `SCHEDULED`/`RESCHEDULED` event to the next `COMPLETED`, `FAILED`, `CANCELLED` or `RESCHEDULED` event. It is derived; there is no attempt table or attempt number column.

### 4.7 Coupling with the laundry order

**Narrow laundry service.** Laundry exposes, for other modules, an operation that takes the caller's `EntityManager`, the order id, the tenant id, the expected current status, the target status, an audit action and the actor. It reads the order under `pessimistic_write` lock, refuses with `BadRequestException` unless the status equals the expected one, calls `LaundryOrderStatusTransitionPolicy.assertTransition` (the #37 load-bearing invariant), writes the status and emits the audit event. It also exposes a lock-and-read of the order, used by the other leg commands and by billing's generation (§4.8). Only logistics calls the transition operation. Logistics never updates `laundry_order_entity` itself.

**Atomicity.** The leg write, the event row, the order transition and every audit row commit or roll back together. If the order transition throws (wrong status, a concurrent cancel), the leg stays as it was and no event or audit row is written. Calling a laundry method is not enough: M4 MUST show that both writes run on the same `EntityManager` inside one `dataSource.transaction`, and §7 requires a rollback test.

**Leg completion transitions:**

| Leg | Order must be | Order becomes | Audit action |
| --- | --- | --- | --- |
| `COLLECTION` | `AWAITING_COLLECTION` | `RECEIVED` | `laundry_order.collected` |
| `RETURN_DELIVERY` | `AWAITING_DELIVERY` | `COMPLETED` | `laundry_order.completed` (the existing action, with metadata `{ via: "return_delivery", legId }`) |

**Leg cancellation transition:** cancelling a `COLLECTION` leg requires the order to be `AWAITING_COLLECTION` and moves it to `RECEIVED`, audit `laundry_order.received_without_collection` with metadata `{ legId, reason }`. The atomicity rule above applies: if the order transition fails, the cancellation rolls back. Cancelling a `RETURN_DELIVERY` leg does not touch the order.

**Final order statuses for leg commands.** Leg commands other than reads are refused when the order is `CANCELLED`, `REJECTED`, `REFUNDED`, `LOST`, `DAMAGED` or `COMPLETED`, with `BadRequestException("Laundry order is <STATUS>; its logistics legs can no longer change")`. Exception: `changeLaundryLogisticsFee` is still allowed for a `COMPLETED` order, under the fee lock, so a fee can be corrected after a void. **A leg of a closed order is left as it was.** Cancelling an `AWAITING_COLLECTION` order does not change its collection leg; the web shows such a leg as inactive (§4.13). No leg status is added for this.

**`completeLaundryOrder` guard.** When the order has an **open** `RETURN_DELIVERY` leg (any status except `COMPLETED` and `CANCELLED`), `completeLaundryOrder` from `AWAITING_DELIVERY` is refused with `BadRequestException("Complete or cancel the return delivery to complete this order")`. So a completed order never has an open return leg. When the return leg is `CANCELLED`, or the `DELIVERY` order has no leg (received before this slice), `completeLaundryOrder` works as today, with its existing roles. `AWAITING_PICKUP → COMPLETED` is unchanged. M4 decides how laundry learns that a leg exists without a module cycle (§4.1); the check runs inside `completeLaundryOrder`'s transaction, under its order lock.

**Lost, damaged, refunded.** `markLaundryOrderLost`, `markLaundryOrderDamaged` and `refundLaundryOrder` stay legal from `AWAITING_DELIVERY` as today and do not touch the leg.

### 4.8 Fees and invoicing

**Fees for invoicing (logistics read contract).** Given an `EntityManager`, an order id and a tenant id, logistics returns the order's legs as `{ legId, direction, feeMinorUnits }`. Billing uses only these fields.

**Generation (Amendment #42 to #38, §11).** Today `generateFromOrder` reads the order, checks eligibility, builds the lines and computes the totals *before* its transaction, without a lock, and laundry's lock helper is private. This slice restructures it: the order read (under lock), the eligibility check, the fee read, the line build and the totals all move inside the transaction. Inside its transaction, `generateInvoiceFromOrder` locks the laundry order row (through laundry's lock-and-read, §4.7), then reads the fees for invoicing. For each leg with `feeMinorUnits > 0` it adds one invoice line:

| Invoice line field | Value |
| --- | --- |
| `kind` | `COLLECTION_FEE` or `RETURN_DELIVERY_FEE` |
| `description` | `"Collection"` or `"Return delivery"` (frozen English text, as service-line names are; the web may render a localized label from `kind`) |
| `quantity` | `1` |
| `unit` | `FLAT` |
| `rateMinorUnits`, `amountMinorUnits` | the leg's fee |

**Line order.** Invoice lines are read today by `createdAt`, then `id`; lines saved in one transaction share `createdAt`, so their order is effectively random. This slice orders an invoice's lines by `kind` (`ORDER_LINE`, then `COLLECTION_FEE`, then `RETURN_DELIVERY_FEE`), then the existing `createdAt`, `id`. This is the `Invoice.lines` default sort `kind ASC, createdAt ASC, id ASC` (Postgres orders an enum by declaration); `kind` becomes a filterable, and so sortable, field (#38 §11.1 item 8). The relative order of order lines among themselves is not changed by this slice. `subtotalMinorUnits` and `totalMinorUnits` include them (`computeInvoiceTotals` is unchanged; it sums every line). The order's own `totalMinorUnits` stays the sum of its priced lines; it does not include fees (§5.1 call 6).

**At most one line per leg per invoice.** A partial unique index on `invoice_line_entity ("invoiceId", kind) WHERE kind <> 'ORDER_LINE'` enforces it. Since an order has at most one leg per direction, that is exactly one line per leg. A replacement invoice is a different `invoiceId` and copies the frozen fees again (D9).

**Fee lock (D10).** `changeLaundryLogisticsFee`, and a non-zero fee on `createLaundryReturnDeliveryLeg`, read "does this order have an active invoice?" through a narrow billing read, after taking the order row lock. Generation takes the same order lock before reading fees. So a fee change and a generation for the same order serialize: either the fee changes first and the invoice copies the new value, or the invoice exists first and the fee change is refused. The race is closed by the shared order lock, not by a pre-check.

**Correction path.** Void the invoice (#222, requires net paid zero, so refund first), change the fee, generate the replacement.

**Eligibility is unchanged.** An `AWAITING_COLLECTION` order has `totalMinorUnits = null`, so the existing "not priced" check already refuses it. M4 MUST add `AWAITING_COLLECTION` explicitly to billing's `EXCLUDED_STATUSES` too, so the refusal does not rest on the null total alone.

### 4.9 GraphQL surface

**Types.** `LaundryLogistics` (all §4.2 fields except `tenantId`, which is not exposed in GraphQL, as in the laundry and billing types; `assignedStaff` resolves to a minimal `{ id, email, isActive }`), `LaundryLogisticsAddress`, `LaundryLogisticsEvent` (with `actorStaff` and `assignedStaff` in the same minimal shape), the leg enums, `InvoiceLine.kind`, and `LaundryOrder.intakeMethod` (the web progress display needs it).

**Read.**
- `laundryLogistics(laundryOrderId: ID!): [LaundryLogistics!]!` returns the order's legs (0–2, `COLLECTION` first) with `events` nested, oldest first. An order outside the caller's tenant returns an empty list, not an error, as other tenant-scoped reads fail closed. Relation fields are authorized by the root operation (#106).
- `assignableLaundryLogisticsStaff: [StaffOption!]!` returns the active tenant-scoped staff of the caller's tenant as `{ id, email }`. The existing `admins` query is `TENANT_OWNER` only, and schedulers must be able to pick staff.

**Roles** (this specification's calls; pinned in `role-matrix.ts`):

| Operation | Roles |
| --- | --- |
| `laundryLogistics` | all six tenant roles |
| `assignableLaundryLogisticsStaff` | `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER` |
| `receiveLaundryOrder` (now with logistics input) | unchanged: `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT` |
| `createLaundryReturnDeliveryLeg`, `scheduleLaundryLogisticsLeg`, `assignLaundryLogisticsStaff`, `startLaundryLogisticsLeg`, `failLaundryLogisticsLeg`, `cancelLaundryLogisticsLeg` | `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER` |
| `completeLaundryLogisticsLeg` | `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT` (the `completeLaundryOrder` set, since it completes the order) |
| `changeLaundryLogisticsFee` | `TENANT_OWNER`, `OPS_MANAGER`, `FINANCE` |

`receiveLaundryOrder` accepts the fee at intake for its four roles, because the fee is part of the intake.

**Intake input (Amendment #42 §10).** `ReceiveLaundryOrderInput` gains `intakeMethod` (default `DROP_OFF`, so existing clients keep working), `collection` (required when `intakeMethod = COLLECTION`, forbidden otherwise) and `returnDelivery` (required when `fulfillmentType = DELIVERY`, forbidden otherwise). Each is a leg-create input: `propertyId` or `address`, `feeMinorUnits`, optional `scheduledAt`, optional `assignedStaffId`. Assigning staff at intake requires a role that may assign. A `CUSTOMER_SUPPORT` intake with `assignedStaffId` is refused with `ForbiddenException`. A `CUSTOMER_SUPPORT` intake **may** set `scheduledAt`: booking the first collection or delivery time with the customer is part of taking the order, even though that role cannot reschedule later.

**Default intake for `DELIVERY`.** `returnDelivery` becomes required for new `DELIVERY` orders. This is a breaking input change for a client that sends `DELIVERY` without it. The only application client is `apps/web`, which this slice updates in the same PR. Test clients also send `DELIVERY` without it, or complete `DELIVERY` orders through `completeLaundryOrder`. M4's inventory MUST include at least: the transition-policy spec (its 15×15 sweep and length 15); the e2e suites `laundry.e2e`, `laundry.service.e2e`, `laundry-order-list-filters`, `laundry-intake-customer-search`, `customers-properties.tenant-isolation`, `billing.e2e` and `laundry-billing.tenant-isolation`; the release-gate laundry probes; the paginated-collections allowlist test; and in the web, the `LEGAL_VERBS` and `PROGRESS_SLOT` records, `laundry-order-actions.test`, `laundry-order-progress.test` and `laundry-presentation-contract.test`.

### 4.10 Transactions and concurrency

- **Lock order.** Every logistics write locks the laundry order row first (`pessimistic_write`), then the leg row. Laundry's own verbs lock only the order row. Billing generation locks the order row, then reads legs without locking them, since every fee writer holds the order lock. One order means one lock order, so no deadlock.
- **Intake** creates the order and its legs in one transaction; a leg validation failure creates nothing.
- **Concurrent completion and cancel** of an `AWAITING_COLLECTION` order serialize on the order lock. Whichever commits second sees the other's status. If the order is cancelled first, the collection completion is refused. If the collection completes first, the order is `RECEIVED` and the later cancel succeeds, because `RECEIVED → CANCELLED` is legal; the leg stays `COMPLETED`.
- **Two concurrent leg commands** on the same leg serialize on the order lock. The second re-reads the leg's status and is checked against §4.4.

### 4.11 Database

- New enums: `laundry_logistics_direction_enum`, `laundry_logistics_status_enum`, `laundry_logistics_event_type_enum`, `laundry_intake_method_enum` (`DROP_OFF`, `COLLECTION`), `invoice_line_kind_enum` (`ORDER_LINE`, `COLLECTION_FEE`, `RETURN_DELIVERY_FEE`).
- `laundry_order_status_enum` gains `AWAITING_COLLECTION` with `ALTER TYPE … ADD VALUE IF NOT EXISTS`. Migrations run in one transaction for the whole run (TypeORM `migrationsTransactionMode: 'all'`, see `1790784000000-AddLaundryBillingTenant`), so a new value cannot be *used* anywhere in that run. The precedent is `1791043200000-CreatePayments`: add the value, and make sure no `CHECK`, index, default or backfill in the same run names it.
- `laundry_order_entity.intakeMethod`: `NOT NULL DEFAULT 'DROP_OFF'`. Existing rows become `DROP_OFF`, which is true: every order so far was a drop-off.
- `invoice_line_entity.kind`: `NOT NULL DEFAULT 'ORDER_LINE'`. Existing rows become `ORDER_LINE`. Plus the partial unique index in §4.8.
- `laundry_logistics_entity`: composite FKs `("laundryOrderId", "tenantId") → laundry_order_entity (id, "tenantId")` (via `uq_laundry_order_id_tenant`) and `("assignedStaffId", "tenantId") → admin_user_entity (id, "tenantId")`. FK to `tenant_entity`. Unique `("tenantId", "laundryOrderId", direction)`. A unique `(id, "tenantId")` for the event FK. `CHECK ("feeMinorUnits" >= 0)`. `CHECK` that `scheduledAt` is not null unless `status` is `'UNSCHEDULED'` or `'CANCELLED'`. `CHECK` that `completedAt` is not null exactly when `status = 'COMPLETED'`. (`CHECK`s here name only the new logistics enums, never the new order status, per the migration rule above.) All FKs `ON DELETE RESTRICT`.
- `laundry_logistics_event_entity`: composite FKs to the leg and (for `assignedStaffId` and `actorStaffId`) to `admin_user_entity`, FK to the tenant, unique `("legId", sequence)`.
- `docs/development/database-migrations.md` records the hand-written objects, as earlier slices did.

### 4.12 Audit

Every leg command emits one `laundry_logistics.<verb>` audit event (`created`, `scheduled`, `rescheduled`, `staff_assigned`, `staff_unassigned`, `en_route`, `completed`, `failed`, `cancelled`, `fee_changed`) with tenant tags, `entityType` `laundry_logistics` (the snake_case convention of `laundry_order` and `invoice`), and metadata carrying the changed values (and the previous values for reschedule, reassign and fee change). Order transitions emit their own `laundry_order.*` event (§4.7). Intake emits the existing `laundry_order.received`, with `intakeMethod` in its metadata, plus `laundry_logistics.created` per leg. Laundry's private audit helper takes no metadata today; it gains an optional metadata parameter. The audit log is a security record; the event table (§4.6) is the operational history the web reads. Both are written, and neither replaces the other.

### 4.13 Web

**Intake dialog** (`apps/web/components/laundry/create-laundry-order-dialog.tsx`, with the fulfillment fieldset in `packages/web/src/laundry/laundry-fulfillment-fieldset.tsx` and its copy in `packages/web/src/i18n/messages/<locale>/laundry.ts`).
- A new choice, "How does the laundry reach us?": drop-off (default) or staff collection. Like fulfillment, the form says it is fixed after creation.
- For collection: an address block (pick one of the customer's saved addresses, or enter one), a fee (required, ₱, 0 allowed), an optional time and, for roles that may assign, optional staff.
- For `DELIVERY` fulfillment: the same block for the return delivery, with a "Same address as collection" option when both apply. The form's existing note that delivery does not schedule a route is replaced by the return-delivery block.
- A saved address is sent as `propertyId`, so the server copies it.

**Logistics section** on `/app/laundry/[id]`, shown when the order has at least one leg, or is a `DELIVERY` order with no return leg (it then offers "Add return delivery", §4.5). For each leg:
- direction, status badge, address, fee, scheduled time, assigned staff (marked when the account is disabled), completed time, latest failure reason;
- actions offered from the leg status, the order status (§4.7) and the caller's role: Schedule / Reschedule, Assign staff, Start, Complete, Mark failed (with a reason field), Cancel leg (with a reason field), Change fee. The client mirrors these rules for presentation only; the server decides. Mark failed, Cancel leg and Complete are confirmed first. Cancelling a collection leg says that the order will be marked received. Every Cancel leg confirmation says that the leg's fee is kept and still invoiced unless it is changed to zero. Change fee is disabled with an explanation while an active invoice exists;
- a history list from `events`, oldest first, each entry with what changed, by whom and when, including failure reasons;
- a leg of a closed order is shown as inactive, with no actions.

**Order status.** `AWAITING_COLLECTION` gets a neutral `StatusBadge` tone and a label in every locale file. The progress display shows "Awaiting collection" as the first step only for `intakeMethod = COLLECTION` orders. Once such an order is `RECEIVED` or later, that step shows as done, whether the collection leg was completed or cancelled; the Logistics section shows which, with the reason. The order Actions section offers Cancel from `AWAITING_COLLECTION` (the client copy of the matrix is updated). For an order in `AWAITING_DELIVERY` with an open return leg, the Actions section does not offer Complete; it offers it again once the leg is cancelled.

**Invoice view.** Logistics lines appear with the other lines, labelled from `kind`.

**Pay-on-delivery prompt.** The page shows a persistent notice that money is due on delivery whenever the order's return-delivery leg is `COMPLETED`, its active invoice has `paymentTerms = PAY_ON_DELIVERY`, and the amount due is above zero. For a role that may record payments (`TENANT_OWNER`, `OPS_MANAGER`, `FINANCE`, `CUSTOMER_SUPPORT`), the notice has a button that opens the existing Record payment dialog. A `SCHEDULER`, who can complete a delivery but cannot record payments, sees the notice without the button. Nothing is recorded unless staff submit that dialog, which runs its normal validation (D11).

**i18n and UI boundary.** All new text is in the locale files. Components come from `@clensy/ui`; app code does not import shadcn/ui directly.

## 5. Rationale

- **A new status instead of overloading `RECEIVED` (D1).** `RECEIVED` means the shop holds the laundry, and weighing, rejection and every later step assume it. A guard such as "no weighing until collected" would protect one command and leave the meaning broken for the list, the progress display, rejection and reports. A distinct status keeps the meaning, and the matrix stays the single place that says what may happen next.
- **Leg names (D2).** `PICKUP` already means customer pickup at the shop in the schema, the API and the UI. Reusing it for staff collection would make `fulfillmentType = PICKUP` and `direction = PICKUP` mean opposite things.
- **Separate module with its own history (D12, D13).** Staff need to see why the last delivery failed and who was assigned before. The audit log has no read API (#165) and is a security record. An append-only event table answers the operational question directly, and keeping it in `modules/logistics` keeps laundry's order aggregate free of trip details, as the #37 spec intended ("no structural reference to … Delivery").
- **Event rows hold the state after the change.** That is enough to rebuild every previous value, and each row is self-contained for display. A separate "attempt" table would need updates when an attempt ends, which would break append-only.
- **`UNSCHEDULED`.** A return leg must exist at intake so its fee can be invoiced (D8), but its time is unknown until the laundry is ready.
- **Fees set at creation and copied at generation (D7–D9).** Invoices are one-time copies and payment precedes processing, so a fee must be known before invoicing. Copying keeps invoices self-contained. One line per leg, enforced by a partial unique index, keeps a charge from being duplicated.
- **Fee lock through the order row (D10).** Billing and logistics already need the order row; locking it in both closes the race without a new lock.
- **Completion moves the order (D4), and `completeLaundryOrder` is guarded.** Without the guard, staff could complete the order while its delivery is still open, leaving a completed order with a scheduled delivery.
- **Payment stays informational (D11).** The #39 spec made terms informational and kept the prepaid gate; changing either is a policy decision outside this ticket.

### 5.1 Author calls for M3 to confirm

1. `UNSCHEDULED` as an extra leg status (§4.4).
2. `EN_ROUTE → SCHEDULED` is not an edge; a started trip that cannot finish is failed, then rescheduled.
3. A leg of a closed order is left unchanged and shown as inactive, with no new leg status (§4.7).
4. Staff assignment is not required to start a leg.
4a. `EN_ROUTE` legs can be cancelled (a trip abandoned on the way because the customer came in), and cancellation is for `TENANT_OWNER`, `OPS_MANAGER` and `SCHEDULER`.
5. `sourcePropertyId` as a soft pointer with no FK.
6. The order's `totalMinorUnits` excludes fees; the invoice total includes them.
7. The roles table in §4.9, including `FINANCE` (not `SCHEDULER`) for fee changes after intake.
8. `assignableLaundryLogisticsStaff` as a new narrow read rather than widening `admins`.
9. `createLaundryReturnDeliveryLeg` for `DELIVERY` orders that have no leg, with a non-zero fee refused while an active invoice exists.
10. Address field length limits (§4.3), subject to alignment with `Property`.
11. `assignableLaundryLogisticsStaff` and assignment accept any active staff member of the tenant, whatever their role. There is no driver role, and whoever drives may hold any role.
12. `CUSTOMER_SUPPORT` may complete a leg but not start it, matching `completeLaundryOrder`: a driver can phone in a completion for a trip someone else started.
13. `intakeMethod` stored on the order rather than derived from the existence of a collection leg, so the progress display and reports do not depend on logistics.

## 6. Acceptance criteria (for this specification)

This specification may move from Draft to Accepted when M3 finds that:

- D1–D15 are applied as decided, and every author call in §5.1 is confirmed or changed by the owner.
- The lifecycle amendment (§10 of the #37 spec) is consistent with the whole transition matrix, its notes and invariants, the roles, the progress display, invoice eligibility and the existing lifecycle tests, not only the new enum value.
- The invoices amendment (§11 of the #38 spec) is consistent with #38, Amendments #39 and #222, and #39.
- §4.1's no-cycle requirement and §4.7's atomicity requirement are achievable with the repository's Nest and TypeORM patterns.
- Tenant isolation holds for every new table, FK, read and write.
- The three documents are accepted together.

## 7. Tests expected (informative — M4 owns the plan)

The ticket's tests plus those this design needs:

- **Unit:** the leg transition policy (every edge and every refused edge); address independence (create a leg from a property, update the property, the leg's address is unchanged); fee validation; failure-reason trimming and limits; event "state after" content and `sequence` for each command.
- **e2e, lifecycle:**
  - a collection order goes `AWAITING_COLLECTION` → `RECEIVED` only through leg completion, and weighing is refused before that;
  - collection and return legs on one order progress independently (schedule, assign and fail one; the other is unchanged);
  - fail → reschedule → complete on the same row, with the full event sequence and the fee unchanged;
  - return-leg completion moves the order to `COMPLETED`; `completeLaundryOrder` is refused while the leg exists;
  - a legacy `DELIVERY` order with no leg still completes through `completeLaundryOrder`;
  - cancelling an `AWAITING_COLLECTION` order leaves the leg unchanged and refuses further leg commands;
  - cancelling a collection leg moves the order to `RECEIVED` with the reason in the history, and a forced failure of that order transition rolls the cancellation back;
  - cancelling a return leg leaves the order in `AWAITING_DELIVERY`, after which `completeLaundryOrder` succeeds; a cancelled leg refuses complete, reschedule and cancel; the fee is unchanged by the cancel;
  - concurrent commands on one leg get distinct, gap-free `sequence` values.
- **e2e, atomicity:** an order transition that fails (for example, the order was cancelled concurrently, or a forced failure) leaves the leg, events and audit unchanged.
- **e2e, billing:** generation adds one line per non-zero fee, none for zero fees, and the totals include them; lines are returned in `kind` order; a fee change is refused while an active invoice exists and allowed after a void; the replacement carries the new fee; the partial unique index refuses a second line of the same kind on one invoice; concurrent fee change and generation serialize (one of the two outcomes in §4.8); concurrent generations for one order produce one active invoice with one line per fee.
- **e2e, history actor:** a leg assigned to staff member A and started and completed by staff member B records B as `actorStaffId` and A as `assignedStaffId` on those events; a leg started with no assignment records the actor and a null `assignedStaffId`.
- **e2e, adding a return leg:** a zero-fee leg added while an active invoice exists leaves the invoice's lines and totals unchanged; a non-zero fee is refused; two concurrent `createLaundryReturnDeliveryLeg` calls for one order create exactly one leg, and the other call is refused.
- **e2e, authorization:** every new mutation and query in the role matrix and the two-tenant release gate, called directly through GraphQL (for example, `CUSTOMER_SUPPORT` is refused `startLaundryLogisticsLeg`); cross-tenant leg ids, property ids and staff ids fail closed; `CUSTOMER_SUPPORT` cannot assign at intake.
- **Migration:** existing orders become `DROP_OFF`, existing invoice lines `ORDER_LINE`; the enum value is usable after migration.
- **Web:** a `COLLECTION` order cancelled while `AWAITING_COLLECTION` shows the terminal progress state; intake with each combination of intake method and fulfillment; the Logistics section's actions per role and status; history rendering; the pay-on-delivery prompt shows only when the terms and amount due call for it and records nothing by itself; `AWAITING_COLLECTION` badge and progress.

## 8. Relationships

| Document | Relationship |
| --- | --- |
| #37 laundry orders lifecycle | **Amended** (its §10). |
| #38 laundry invoices | **Amended** (its §11). |
| #39 payments | **Relied upon**, unchanged. |
| #222 invoice voiding | **Relied upon**, unchanged: the correction path for an invoiced fee. |
| Customers & properties | **Relied upon**: a property is a copy source, never referenced. |
| Multi-tenant architecture | **Relied upon**: tenant predicate, composite FKs, release gate, #106 relation-field rule. |
| Admin foundation | **Relied upon**: staff accounts and audit. |

## 9. Explicit deferrals / follow-ons

- **Re-opening delivery after a cancel.** A cancelled leg is final and the direction allows one leg, so a delivery cancelled in error cannot be restored in this slice. A later slice can add a separately authorized way to do it.
- **Address correction after creation.** D6 makes the snapshot immutable. A typo in a scheduled leg's address cannot be fixed in this slice; staff record the right details in the failure reason or by phone. If this proves painful, a later slice can add a correction that writes a new event with the old and new address, before the first trip starts.
- Proof of delivery (photo, signature) attached to a `COMPLETED` event.
- Zone-based or calculated fees.
- A cross-order dispatch view (all legs for a day, per driver).
- A supplementary invoice for a fee added after invoicing.
- Relaxing the prepaid gate for pay-on-delivery orders (a #37/#39 policy change).
- Customer-facing tracking or notifications.
