# Invoice Voiding and Replacement — Specification

| Field | Value |
| --- | --- |
| **Status** | **Accepted** (revision 2) — 2026-12-09 (M3 round 2), together with Amendment #222 to the #38 specification. **Revision 3: Accepted** — 2026-12-10 (M3 round 3, fresh independent reviewer). It adds §4.10 "Blocked void dialog" and three binding §7 test requirements; no other section changes. **Revision 4: Accepted** — 2026-12-10 (M3 round 4, fresh independent reviewer). It adds §4.10 "After a void attempt" (payment history reload, and focus when the dialog closes onto a disabled trigger) and binding §7 "Revision 4" tests. |
| **M3 decision** | **Accepted** — 2026-12-09, by the fresh independent reviewer's round 2 decision on revision 2 (`5fcd0d6`): F1–F5 resolved as required, no new contradiction with this spec, the #38 remainder (including §9), #39, the multi-tenant RFC or the code; no design blockers. Run by the owner's instruction to run M3. Carried into M4 as hints (non-blocking): (a) §7 MUST also prove the `uq_invoice_replaces_invoice` → `ConflictException` mapping with a real-database case that violates that index alone (P void, R1 replaces P, R1 void, then insert a row naming P); (b) the header's "§8 records the substitution" means this spec's §8; (c) #38 §10.1 item 7 cites §4.6 for the "burned" wording, which also appears in #38 §5; the precedence clause covers it. The round 1 non-blocking notes also carry into M4: leaf-first test cleanup for the self-referencing RESTRICT FK; the coupled code and tests inventory (`invoices.service.ts`, its spec, `unique-violation.ts`, `add-laundry-billing-tenant.migration.e2e-spec.ts`, release-gate `role-matrix.ts` / `tenant-snapshot.ts` / `root-operation-inventory.ts`, `docs/development/database-migrations.md`); no TypeORM relation that creates an id-only FK for `voidedByStaffId` or `replacesInvoiceId`; the billing drawer's successor lookup and its behavior beyond the page maximum. |
| **Revision history** | Revision 1: first draft (`04c8ee2`). Revision 2 applies M3 round 1, with no change to any owner decision or author call. **F1:** a precedence clause in the #38 status row, and Amendment #222 §10.1 item 7 listing every remainder sentence it supersedes. **F2:** the multi-tenant RFC relationship is now "constrained by", naming its §4.4 sentence (header, §4.8 step 2, §8). **F3:** §4.10 states that both web "invoice exists" decisions mean "an active invoice exists". **F4:** §4.6 guarantee 4 and §4.8 map a `uq_invoice_replaces_invoice` violation during generation to `ConflictException`. **F5:** guarantee 4 now says the losing transaction's counter increment rolls back, so no number is consumed. Two non-blocking notes are also applied: `voidedAt` is the void transaction's server time, not the commit instant (§4.2), and §7 states that post-void payment tests use fresh idempotency keys. |
| **Revision 3** | Raised 2026-12-10 by the owner, who asked that the three actionable observations of the M7 round 2 independent review (plan, "M7 review record, round 2") be incorporated into this slice and PR #267, with no new issue or PR. **Observation 6** (accessibility): the dialog's refund explanation was neither linked to the submit button nor announced. This revision specifies its stable id, the `aria-describedby` link, a `role="status"` announcement and focus handling when it appears (§4.10 "Blocked void dialog"). **Observation 1** (test coverage): nothing pinned the void hook's StrictMode safety; §7 now requires a StrictMode test of the real hook. **Observation 3** (test documentation): a comment in the #39 concurrency test overstated what its lock-wait matcher excludes; §7 now requires that comment to state what the matcher selects and why. No owner decision (D1–D10), author call (§5.1), contract, error, migration or business or financial rule changes. The other round 2 observations need no spec change:
- 2 and 4 are accepted as recorded;
- 5 (archive the break runs) was done in `cc39ca9`;
- 7 (re-record M8 and M9) was done in `657bea1`;
- 8 (the browser check) was done in `e8dc022`. |
| **Revision 4** | Raised 2026-12-10 by the owner, who asked that every remaining finding of the M7 round 3 review (plan, "M7 review record, round 3") be resolved in #222 and PR #267 before merge. Observations 5 and 6 were outside revision 3's scope, so they get spec text here.

- **Observation 6** (stale payment history). After a void attempt, the invoice's figures update, because the shared cache entity is refetched. Its payment history is a separate paged query, so it stayed as first loaded. If a payment or refund had landed elsewhere, the page showed, for example, "₱5.00 paid" with "No payments yet" and no Refund action until reload. Revision 4 requires that every void outcome also reloads that invoice's payment history.
- **Observation 5** (focus after closing). When a blocked dialog closes, the shared Modal returns focus to the Void trigger. The trigger is now disabled, so focus fell to the page body. Revision 4 moves focus to the refund-first hint in that one case, and leaves the shared Modal's behavior unchanged.
- **Observations 1 and 2** are test-level, so §7 records them:
  - 1: the layout test must also reject a hidden empty region;
  - 2: the matcher comment must name row-locking clauses.

No owner decision (D1–D10), author call (§5.1), contract, error, migration, business or financial rule, or shared `@clensy/ui` behavior changes. The other round 3 observations need no spec change: 3, 4 and 7 were fixed at M9. The plan needs an M4/M5 amendment before M6. |
| **M3 round 4** | **Accepted**, 2026-12-10, by a fresh independent reviewer on the most capable model (it did not write revision 4). No blocking findings, and no conflict with D1–D10, §5.1, revision 3, #39, Amendment #222 or the `@clensy/ui` contract. Its seven non-blocking findings are applied:
1. Consistent "observation" terminology, and "the invoice the void targeted".
2. The success path is pinned on the billing drawer. On the laundry page the voided invoice's panel remounts in the void history and fetches fresh, so the success case there is met by the remount.
3. Point 7 states that focus after a successful void, when the action is removed, stays where the Modal leaves it (the page body), and is out of scope.
4. §7 pins the backdrop and the visible focus indicator.
5. The layout bullet is bounded to an enumerated set.
6. Precise matcher wording.
7. This traceability. |
| **M3 round 3** | **Accepted**, 2026-12-10, by a fresh independent reviewer on the most capable model (it did not write revision 3). No blocking findings. Its six non-blocking findings are applied here:
1. The focus rule is one-shot.
2. Cancel is also described by the hint while blocked, so moving focus does not cut the announcement off.
3. The near-duplicate wording of the B3 alert and the hint is accepted as guidance.
4. The empty region must not change the layout (point 2).
5. The revision 3 bullets in §7 are binding, and the StrictMode case includes a failure while mounted.
6. The other observations have a disposition (above).

The plan needs an M4/M5 amendment before M6. |
| **M3 history** | **Round 2** (same reviewer, 2026-12-09, revision 2 at `5fcd0d6`): **Accepted** (see M3 decision). **Round 1** (fresh independent reviewer, most capable model, 2026-12-09, reviewed revision 1 at `04c8ee2`, together with Amendment #222): **Returned for Revision**. There was no design blocker: owner decisions D1–D10 are applied correctly, and §5.1 author calls 1–7 are all confirmed. The migration shape, tenant isolation and concurrency guarantees 1–3, 5 and 6 hold against the code. Five text findings were raised. **F1** (consistency with the remainder): Amendment #222 lacks a precedence clause, and §10.1 misses remainder sentences in #38 §§1, 3, 4.6, 5, 6 and 8 that still state one invoice per order or no regeneration. **F2** (dependency honesty): multi-tenant RFC §4.4 names `uq_invoice_laundry_order` among the constraints that "remain", but this spec declared that RFC only as relied upon. **F3** (false code claim): §4.10 said eligibility already decides whether "Generate invoice" shows; in fact `laundryInvoiceView` and the page's `invoiceExists` decide from the presence of any row. **F4** (error semantics): the loser of a replacement race may violate `uq_invoice_replaces_invoice` first, and only the active index was mapped to `ConflictException`. **F5** (false claim): since #87, the per-tenant counter rolls back with the losing transaction, so no number is burned. The owner's four focus areas were covered: migration safety (sound, apart from F4), tenant isolation (sound), concurrency (sound, apart from F4 and F5) and the web's one-invoice assumption (covered, apart from F3). |
| **Kind** | Architecture RFC: product behavior and contracts for this slice. Not a process specification. |
| **Date** | 2026-12-09 |
| **Tracking** | [#222](https://github.com/rexescario-dev/clensy-platform/issues/222) "Invoice voiding: define and implement the transition to VOID". Follow-up from #39 (PR #220). |
| **Depends on** | [Laundry Invoices & Billing Document](2026-09-06-laundry-invoices-design.md) (Accepted, #38, with Amendment #39). **Extends** it: this slice adds the operation that produces `VOID`, which #38 §2 and §8 deferred. **Amends** it in place (Amendment #222, Accepted 2026-12-09 with this spec, its §10): one-invoice-per-order becomes one **active** invoice per order, and invoices gain void and replacement fields. [Laundry Invoice Payments & Refunds](2026-11-02-laundry-payments-design.md) (Accepted, #39). **Relies upon** it unchanged: the invoice row lock (§4.6), the guarantee that `amountPaidMinorUnits` equals net paid (§4.4), and check B3, which refuses every payment and refund write on a `VOID` invoice. [Multi-tenant architecture](2026-09-23-multi-tenant-architecture-design.md) (Accepted). **Relies upon** its tenant predicate, `TENANT_OWNER` role identifier, composite tenant foreign-key pattern and two-tenant release gate. **Constrained by** its §4.4 sentence that "`uq_invoice_laundry_order` remain[s], and MUST be consistent with a single tenant". This slice replaces that constraint with `uq_invoice_active_laundry_order`, which satisfies the same requirement: it is keyed on `("tenantId", "laundryOrderId")`, and an invoice cannot span tenants. It follows the same section's own "partial unique active/open rules" precedent. The RFC is not amended: its requirement is about tenant consistency, not the constraint's name, and §8 records the substitution. [Laundry orders lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) (Accepted, #37). **Relies upon** it unchanged; this slice never reads or writes `LaundryOrder.status`. |
| **Owner decisions (2026-12-09, brainstorm)** | D1: support two scenarios, a cancelled order (A) and an incorrect invoice needing replacement (B). D2: `VOID` is terminal. D3: voiding is allowed only when net paid is zero; staff refund first through the #39 refund flow. #39 is unchanged. D4: void details are four invoice fields (`voidedAt`, `voidedByStaffId`, `voidReason` on the voided invoice; `replacesInvoiceId` on the replacement). D5: one active (non-`VOID`) invoice per order, enforced in the database. D6: reuse the #39 invoice lock. D7: only `TENANT_OWNER` and `FINANCE` may void, enforced on the server. D8: the web drops its one-invoice assumption and shows active, void and replacement invoices. D9: a repeated void is rejected. D10: the void action never changes the laundry order. |
| **Governing process** | [Standardized Agent Workflows](../../workflows/specs/agent-workflow-design.md), stage M2. |
| **Review requested** | The owner asked for an independent M3 review covering migration safety, tenant isolation, concurrency and the web's one-invoice assumption. |

---

## 1. Primary question and thesis

**Question:** How does an invoice become `VOID`, under what conditions, and how does an order that had a wrong invoice get a correct one, without losing any financial record?

**Thesis:** A new staff command, `voidInvoice`, moves an invoice to the terminal `VOID` status. It takes a required reason. It runs in one transaction that takes the #39 invoice row lock, refuses the void unless the invoice's net paid (`amountPaidMinorUnits`) is zero, writes `paymentStatus = VOID` and the three void fields, and emits one `invoice.voided` audit event. The laundry order is not touched, and the payment ledger is not touched. The "one invoice per order" constraint becomes "one non-`VOID` invoice per order", enforced by a partial unique index. So once an invoice is void, the existing `generateInvoiceFromOrder` can issue a replacement for the same order, under the same eligibility rules. The replacement gets a new number, and the server sets its `replacesInvoiceId` to the void invoice it replaces. The web shows the order's active invoice, its void history and the replacement links.

## 2. Scope

### In scope (normative)

- **Domain (`modules/billing/domain`):** the void rule (a pure check: status not `VOID`, net paid zero), the void reason rules, and the four new `Invoice` fields.
- **Application:** `VoidInvoiceCommand` and its handler in `InvoicesService`. A billing-owned write port for the void, alongside `InvoicePaymentWriter`. Changes to `generateFromOrder`: its "already invoiced" check considers only non-`VOID` invoices, and it sets `replacesInvoiceId`.
- **Infrastructure:** four columns on `invoice_entity`, the replacement of `uq_invoice_laundry_order` by a partial unique index, the constraints in §4.8, and one migration.
- **Presentation (GraphQL):** the `voidInvoice` mutation and its input. The four fields on the `Invoice` type. Updates to the root-operation authorization metadata guard.
- **Web:** a "Void invoice" action in the `/app/billing` invoice drawer and on the laundry order's invoice card. Void details and replacement links on both surfaces. The laundry order page drops its one-invoice assumption (§4.10).
- **Tests:** the categories in §7.

### Out of scope (normative)

- **Voiding an invoice that holds money.** There is no automatic refund, no forced void and no transfer of payments to the replacement (owner D3). Moving payments between invoices would change the #39 ledger and needs its own ticket.
- **Any change to #39.** No payment command, check, derivation rule, enum value or GraphQL field changes. Check B3 already refuses payment and refund writes on a `VOID` invoice.
- **Any change to the laundry order.** Voiding does not cancel the order, and cancelling an order does not void its invoice. Scenario A is two staff actions: cancel the order (#37), then void the invoice (this slice). Automatic voiding when an order is cancelled is a possible later ticket (§9).
- **Un-voiding, or editing a void invoice.** `VOID` is terminal; the void fields are written once.
- **Credit notes, adjustment documents and partial voids.**
- **Editing an invoice's commercial snapshot.** Correcting an invoice means void and replace, never edit.
- **Reissuing under the same number.** Numbers are never reused (§4.5).
- **Customer-facing notifications, PDFs and reports** (#43 and later).

## 3. Terminology

- **Void (verb), voiding:** the `voidInvoice` command that moves one invoice to `VOID`.
- **`VOID`:** the existing `InvoicePaymentStatus` value. Its meaning is unchanged from #38 §3: an *invoice-lifecycle* state, not a payment outcome. A `VOID` invoice is no longer a claim on the customer. It is terminal.
- **Active invoice:** an invoice whose `paymentStatus` is not `VOID`. An order has at most one.
- **Void invoice:** an invoice whose `paymentStatus` is `VOID`. It keeps its number, commercial snapshot, lines and payment history permanently.
- **Replacement invoice:** an invoice generated for an order whose previous invoice is void. Its `replacesInvoiceId` names that void invoice.
- **Predecessor:** the void invoice a replacement names in `replacesInvoiceId`.
- **Net paid:** as in #39 §4.3: completed payments minus completed refunds. #39 §4.4 guarantees that `invoice.amountPaidMinorUnits` always equals it.
- **Void reason:** free text that staff enter when voiding. It is stored trimmed and is 1–500 characters long.

## 4. Domain and behavioral contracts

### 4.1 Module placement

Everything is in `modules/billing`. Billing remains the only writer of `invoice_entity`. The void write goes through a new billing-owned port method (M4 names it), separate from `InvoicePaymentWriter.applyDerivedPayment`, so the payment port still writes only the derived pair. `modules/payments` is not changed and not imported. `modules/laundry` is not changed; billing keeps using the existing `getOrderForInvoicing` read.

### 4.2 New invoice fields

| Field | Type | Set by | Meaning |
| --- | --- | --- | --- |
| `voidedAt` | `timestamptz`, nullable | `voidInvoice` | Server time of the void transaction. This is not the commit instant. |
| `voidedByStaffId` | `uuid`, nullable | `voidInvoice` | The acting staff member (`actorId`). |
| `voidReason` | `varchar(500)`, nullable | `voidInvoice` | The trimmed reason. |
| `replacesInvoiceId` | `uuid`, nullable | `generateFromOrder` | On a replacement invoice only: the void invoice it replaces. |

- The three void fields are null on an active invoice, and all non-null on a void one. A database `CHECK` enforces this (§4.8).
- The three void fields are written once, by `voidInvoice`, in the same `UPDATE` as `paymentStatus = VOID`, and never again.
- `replacesInvoiceId` is written once, at generation, and never again. It is part of the immutable commercial snapshot (#38 §4.4).
- No GraphQL input carries any of the four fields. The server derives each one.
- `updatedAt` follows the convention #39 set for its port (#39 planning decision n): M4 decides whether the void write touches it and records the decision. It is not part of this contract.

### 4.3 Void eligibility

An invoice may be voided only when **both** hold, read under the invoice lock (§4.6):

1. `paymentStatus !== VOID`.
2. `amountPaidMinorUnits === 0`, so no money is held.

The check uses net paid, not the displayed status (owner D3). The outcome per current status:

| Current `paymentStatus` | Net paid | Void |
| --- | --- | --- |
| `UNPAID` | 0 | Allowed |
| `REFUNDED` | 0 | Allowed |
| `PARTIALLY_PAID` | > 0 | Rejected: refund first |
| `PAID` | > 0 | Rejected: refund first |
| `OVERPAID` | > 0 | Rejected: refund first |
| `VOID` | — | Rejected: already void |

`UNPAID` and `REFUNDED` both imply net paid 0, and the others imply net paid > 0 (#39 §4.3). The rule is still stated on the amount, so a future status cannot slip through on its name.

**Why the stored `amountPaidMinorUnits` and not a ledger recount:** billing does not read the payments module (§4.1), and #39 §4.4 and §4.6 guarantee that, under the same lock, the stored value equals net paid of the committed rows. A recount would duplicate #39's derivation in a second module. §7 tests the rule against a ledger-produced `REFUNDED` invoice and a `PARTIALLY_PAID` one, not only hand-set rows.

The laundry order's status is not part of eligibility. An invoice may be voided whatever its order's status, including `COMPLETED`.

### 4.4 The `voidInvoice` command

`VoidInvoiceCommand = { actorId, tenantId, invoiceId, reason }`

The checks run in this order, and the first failure wins.

**A. Input checks, before the transaction (no database access):**

| # | Condition | Error |
| --- | --- | --- |
| A1 | `reason`, after trimming, is empty | `BadRequestException` |
| A2 | `reason`, after trimming, is longer than 500 characters | `BadRequestException` |

**B. Under the invoice lock, in this order:**

| # | Condition | Error |
| --- | --- | --- |
| B1 | Invoice not found in the caller's tenant | `NotFoundException`. A cross-tenant id is treated as missing. |
| B2 | `paymentStatus === VOID` | `BadRequestException`: "already void" (owner D9). This matches #39 B3, which also uses `BadRequestException` for `VOID`. |
| B3 | `amountPaidMinorUnits !== 0` | `BadRequestException` naming the net paid amount still held and saying that every payment must be refunded first. |

There is no idempotency key. A retried or double-clicked void fails B2 and changes nothing, so a repeat cannot void twice or emit a second audit event. The web treats an "already void" error after a lost response by refetching (§4.10).

### 4.5 Replacement through `generateFromOrder`

`generateInvoiceFromOrder` keeps its input, roles and eligibility rules (#38 §4.3), with two changes:

1. **"Already invoiced" means "has an active invoice".** Check 3 of #38 §4.3 ("No `Invoice` already references `order.id`") becomes "no **non-`VOID`** invoice references `order.id`". An order whose only invoices are void is eligible again, subject to the other three checks. A `CANCELLED`, `REJECTED`, `LOST`, `DAMAGED` or `REFUNDED` order stays ineligible, so Scenario A cannot be re-invoiced by mistake (owner decision, 2026-12-09).
2. **`replacesInvoiceId` is set by the server.** Inside the generation transaction, billing reads the order's void invoices in the caller's tenant. If any exist, `replacesInvoiceId` is the one that no other invoice already names as its predecessor. Otherwise it is null. The client cannot supply or override it.

   There is at most one such invoice. Each void invoice except the last has already been replaced, so the replacements of one order form a single chain. §4.8's unique index on `replacesInvoiceId` keeps the chain from forking.

Everything else is unchanged: a new `issueDate`, a new number from the tenant's `invoice_number_counter` (numbers are never reused, and a void invoice keeps its own), a fresh line copy from the order, `amountPaidMinorUnits = 0`, `paymentStatus = UNPAID`, and the `invoice.generated` audit event. That event carries no metadata today. For a replacement it gains the metadata object `{ replacesInvoiceId }`; first-time generation stays unchanged. The replacement starts with an empty payment history; the predecessor's payments and refunds stay on the predecessor.

The replacement's figures come from the order as it is now. Because the order's priced lines are frozen after `PRICED` (#37 §4.2), they match the predecessor's unless something outside this slice changed them. The paymentTerms come from the new request, which is how Scenario B's "wrong terms" are corrected.

### 4.6 Transaction, concurrency and audit

`voidInvoice` runs in one `dataSource.transaction` + `runAuditInTransaction`:

1. Lock the invoice with the existing #39 lock (`pessimistic_write` on `invoice_entity` by `(id, tenantId)`, held until commit; owner D6). Not found → B1.
2. Run checks B2 and B3 on the locked row.
3. Write `paymentStatus = VOID`, `voidedAt = now`, `voidedByStaffId = actorId` and `voidReason` in one `UPDATE … WHERE id = $1 AND "tenantId" = $2 AND "paymentStatus" <> 'VOID'`. Anything other than exactly one affected row throws, which rolls back.
4. Emit one audit event: `invoice.voided`, `entityType: 'invoice'`, `entityId: invoice.id`, `tenantAuditTags(tenantId)`, metadata `{ invoiceNumber, reason, previousPaymentStatus }`. The actor and timestamp are recorded by the audit event itself.
5. Return the re-read invoice.

**Guarantees** (each MUST be covered by §7 tests):

1. **Void and payment writes serialize.** A void and a #39 payment or refund on the same invoice take the same row lock, so one waits for the other. If the payment commits first, the void's B3 sees net paid > 0 and fails. If the void commits first, the payment's B3 (#39) sees `VOID` and fails. A payment can never land between the balance check and the status change (owner concern, 2026-12-09).
2. **No partial void.** Any failure (a check under the lock, the row-count assertion, an audit failure) rolls back the status, the three fields and the audit event together. There is no void without its audit record, and no audit record without the void.
3. **Concurrent voids of one invoice.** Exactly one commits. The other waits on the lock, then fails B2.
4. **One active invoice per order in the database.** The partial unique index (§4.8) is the correctness mechanism, not the application pre-check (the #38 §4.3 principle). Two replacement attempts for one order may both pass the pre-check, but only one insert commits. The loser's unique violation maps to `ConflictException`, and its whole transaction rolls back: no invoice, no lines, no audit row. Both racers name the same predecessor, so the loser may violate `uq_invoice_replaces_invoice` instead of `uq_invoice_active_laundry_order`. PostgreSQL reports whichever index it checks first, and that order is not part of this contract. A violation of **either** index during generation therefore maps to `ConflictException` (§4.8). Since #87, numbers come from the per-tenant `invoice_number_counter` increment, which runs in the same transaction. The loser's increment rolls back with it, so no number is consumed. (#38 §3's "burned" sequence value describes the superseded global sequence.)
5. **Void and replacement race.** A generation that runs before the void commits sees an active invoice and fails with `ConflictException`. One that runs after succeeds. Generation does not lock the predecessor. The partial unique index and the `replacesInvoiceId` unique index together prevent a second active invoice or a forked chain.
6. **A replacement is never left unlinked.** Inside the generation transaction, the predecessor read (§4.5 item 2) MUST run **after** the in-transaction "no active invoice" check, never before it. Under READ COMMITTED, a void committing between the two reads is then harmless. If it commits before the active check, both reads see it. If it commits after, the active check has already seen the invoice active and failed. Reading the predecessor first would let a void commit in between, leaving the replacement saved with a null `replacesInvoiceId`. A §7 test pins this order (author call, §5.1 item 7).

### 4.7 GraphQL surface

- **Mutation** (in the existing billing mutation resolver; `AuthGuard` + `@Roles`):

  | Mutation | Input | Returns | Roles | Audit |
  | --- | --- | --- | --- | --- |
  | `voidInvoice` | `VoidInvoiceInput { invoiceId: ID!, reason: String! }` | `Invoice!` | `TENANT_OWNER`, `FINANCE` | `invoice.voided` |

  These are the roles that generate invoices and issue refunds (owner D7). `SUPER_ADMIN` is in no list, as in #39. Authorization is enforced on the server; the web gating in §4.10 only mirrors it.
- **`Invoice` type** gains `voidedAt: DateTime`, `voidedByStaffId: ID`, `voidReason: String` and `replacesInvoiceId: ID`, all nullable and read-only. They are readable by the six `VIEW_ROLES` that already read invoices. Staff identity is the opaque id only, as #39 §4.7 decided for `recordedByStaffId`: no resolve-field reveals a staff email.
- **No new query.** The existing `invoices` connection already filters by `laundryOrderId`. M4 checks whether `paymentStatus` filtering and `issueDate` sorting are already allowed, and adds them only if the web needs them.
- **No client-settable status:** no input type gains `paymentStatus` or any of the four fields. `generateInvoiceFromOrder`'s input is unchanged.
- The root-operation authorization metadata guard and the two-tenant release gate probes are updated for `voidInvoice`. `@clensy/client` is regenerated.

### 4.8 Migration and database integrity

One migration (`up` + `down`), following `docs/development/database-migrations.md`:

1. Add the four nullable columns to `invoice_entity`.
2. Drop `uq_invoice_laundry_order` (`UNIQUE (laundryOrderId)`). Create the partial unique index `uq_invoice_active_laundry_order` on `("tenantId", "laundryOrderId") WHERE "paymentStatus" <> 'VOID'`. Including `tenantId` matches the tenant-composite key `fk_invoice_laundry_order_tenant` already uses. An order belongs to exactly one tenant, so this is no looser than the per-order rule. It satisfies multi-tenant RFC §4.4's requirement that this rule stay consistent with a single tenant (see the header's "Depends on"). Every existing row satisfies it, because no invoice is `VOID` today and each order has at most one invoice.
3. `CHECK` constraint `ck_invoice_void_fields`: `("paymentStatus" = 'VOID') = ("voidedAt" IS NOT NULL)`, and `voidedAt`, `voidedByStaffId` and `voidReason` are all null or all non-null. The reason's 1–500 trimmed length is checked in the application (A1, A2) and bounded by the column type.
4. Composite FK `fk_invoice_voided_by_staff_tenant`: `("voidedByStaffId", "tenantId") → admin_user_entity (id, "tenantId")` `ON DELETE RESTRICT`, using the existing `uq_admin_user_id_tenant` target. This is the precedent `fk_payment_recorded_by_staff_tenant` set in #39. A voiding staff member always belongs to the invoice's tenant.
5. Replacement link, kept within one order and one tenant by the database:
   - `UNIQUE (id, "laundryOrderId", "tenantId")` (`uq_invoice_id_order_tenant`) as the FK target.
   - Composite FK `fk_invoice_replaces_invoice`: `("replacesInvoiceId", "laundryOrderId", "tenantId") → invoice_entity (id, "laundryOrderId", "tenantId")` `ON DELETE RESTRICT`. A replacement can only name an invoice of the same order and the same tenant (owner concern: links never cross tenants).
   - Partial unique index `uq_invoice_replaces_invoice` on `("replacesInvoiceId") WHERE "replacesInvoiceId" IS NOT NULL`: a void invoice has at most one replacement.
   - `CHECK ("replacesInvoiceId" IS NULL OR "replacesInvoiceId" <> id)`.
   - Not enforced in the database, by design: that the predecessor is `VOID` at the moment of generation. A `CHECK` cannot read another row, and no trigger is introduced (the #39 §4.9 precedent). §4.5 sets the link only to a void invoice under the generation transaction, and §7 tests it.
6. No backfill: every existing invoice is active with four null fields, which satisfies every constraint above.

**`down`** MUST fail loudly, without rewriting data, if any invoice is `VOID`, if any order has more than one invoice, or if any of the four columns is non-null. Otherwise it drops the new constraints and columns and restores `uq_invoice_laundry_order` exactly as it was: a `UNIQUE` **constraint** (not an index) on `("laundryOrderId")` alone, under that name, because the entity and the earlier migrations rely on that shape.

**Code coupled to the old constraint name (M4 inventory):** the constraint-scoped unique-violation mapping in `InvoicesService` (`uq_invoice_laundry_order` → `ConflictException`) moves to `uq_invoice_active_laundry_order`, and `uq_invoice_replaces_invoice` is mapped to `ConflictException` too (§4.6 guarantee 4). Any other violation, including `uq_invoice_tenant_number`, still propagates as an integrity error. PostgreSQL reports a unique index's name in the violation's constraint field, but M4 MUST prove the mapping with a real-database test, not assume it. The entity's `@Unique('uq_invoice_laundry_order', …)` is removed, and the hand-written index and FKs are documented in the entity comment, as the existing composite FKs are, so that `migration:generate` does not propose dropping them. `uq_invoice_tenant_number` is unchanged.

The two-tenant release-gate fixtures and probes cover: a cross-tenant `voidInvoice` returns not-found and changes nothing, and the new fields of another tenant's invoice are never readable.

### 4.9 Read behavior of void invoices

- Void invoices stay readable through `invoice(id)`, the `invoices` connection and `Invoice.payments`, by the same roles as before. Their number, snapshot, lines and full payment history are unchanged (owner concern: historical visibility).
- `amountDueMinorUnits` keeps its #38 formula. On a void invoice it equals `totalMinorUnits`, because net paid is zero, but it is not money owed. The web shows no amount due for a void invoice (§4.10). Downstream readers (#41 balances, #43 reports) MUST exclude `VOID` invoices from receivables.
- #39's existing web gating already hides "Record payment" and "Refund" for `VOID` (`apps/web/lib/invoice-payments.ts`), and its server check B3 refuses both.

### 4.10 Web

Built from `@clensy/ui` primitives only, with i18n through the app's existing message catalogues.

**Laundry order page (`/app/laundry/[id]`, "Invoice and payment" section):**

- The page stops assuming one invoice. Today the `InvoiceForOrder` operation in `packages/client/src/operations/billing.graphql` requests `paging: { limit: 1 }`, with a comment saying there is at most one row, and the page shows `invoices[0]`. After a void and a replacement, that could show the void invoice. The operation instead fetches all of the order's invoices, newest `issueDate` first (up to the platform page maximum; M4 states the behavior beyond it). The page selects the active invoice by status, never by position.
- **Active invoice:** the existing invoice card and payments panel, shown first. A replacement shows "Replaces INV-…", linking to its predecessor.
- **No active invoice:** "Generate invoice" appears again when the order's status allows it. Today two helpers decide from the presence of *any* invoice row: `laundryInvoiceView` (`apps/web/lib/laundry-invoice-payment.ts`) shows the invoice card whenever a row exists, and the page's `invoiceExists` (`invoices.length > 0`), which `currentLaundryOrderSection` (`apps/web/lib/laundry-order-page.ts`) consumes. As written, "Generate invoice" would never reappear after a void. Both decisions MUST mean "an **active** invoice exists": an order whose invoices are all void is treated like an order with no invoice, except that its void invoices are still listed. The `generateInvoice` verb itself stays gated by order status (`packages/web/src/laundry/laundry-order-actions.ts`), unchanged.
- **Void invoices:** listed below the active one, newest first. Each shows its number, a "Void" badge (the existing `danger` tone), when it was voided, who voided it, the reason and its payment history. Who voided it follows #39's "recorded by" rule: "You" for the viewer, the staff email for a `TENANT_OWNER`, otherwise "Staff member".

**Billing (`/app/billing`):**

- The list keeps showing every invoice, void ones included, with their translated status. A void invoice's amount-due cell shows no amount, using the existing empty-cell convention.
- The invoice drawer for a void invoice shows the void details (as above) and "Replaced by INV-…" when a replacement exists. For a replacement, it shows "Replaces INV-…". M4 decides how to find the successor from the order's invoices. No new API field is required.

**The void action (both surfaces, owner D8):**

- Shown to `TENANT_OWNER` and `FINANCE` on an active invoice.
- When net paid is zero: a dialog with a required reason field (1–500 characters, with a live count), a short warning that voiding is permanent, and a destructive confirm button. The confirmation follows the existing destructive-verb convention, which M4 checks.
- When net paid is not zero: the action is visible but disabled, with the explanation "Refund all payments before voiding this invoice." The disabled state teaches the refund-first rule instead of hiding the action. This is the author's call (§5.1).
- After success: a toast, then a refetch of the order's invoices or the drawer's invoice. On failure: an inline alert with the server message. On "already void": refetch and show the current state.
- One in-flight write at a time, reusing the page's shared pending flag, as #39 does.

**Blocked void dialog (revision 3, M7 round 2 observation 6).** The dialog can only be opened when net paid is zero. But money can land while it is open, for example a payment recorded in another tab. The server then refuses the void, the refetch shows money held, and the dialog stays open, refusing to submit and showing "Refund all payments before voiding this invoice." That explanation MUST be perceivable without sight:

1. **Stable id.** The explanation's element has an id that is fixed for the dialog instance and unique on the page (derived from React `useId`, as the dialog's other ids are).
2. **Announcement.** The element is a `role="status"` live region (polite). It is rendered, empty, for as long as the dialog is open, and only its text changes, so that assistive technology announces the text when it appears. While empty it MUST NOT change the dialog's layout. It is not `role="alert"`: the server error above it is already the alert, and the explanation is guidance, not a second error.
3. **Association.** While the dialog is blocked, the submit button carries `aria-describedby` naming that id, together with the native `disabled` attribute. Cancel, the remaining action, also names it, so focusing Cancel reads the explanation. When the dialog is not blocked, neither button carries `aria-describedby` for it, and the region is empty.
4. **Focus.** Becoming blocked MUST NOT strand keyboard focus. The rule is applied when the dialog is blocked and no void is in flight. The refetch that reveals the money can finish before the in-flight flag clears, and while it is set, Cancel is disabled. At that point, if focus is on the submit button, or has left the dialog (on `document.body`), focus moves to Cancel. This happens once, on the transition into "blocked and not in flight". It is not repeated while the dialog stays blocked. Focus anywhere else in the dialog (the reason field, Cancel) is left where it is. Inside the open dialog, focus is not moved in any other situation. Focus after the dialog closes is governed by "After a void attempt" below (revision 4).
5. **Unchanged.** Reason validation (A1, A2), the live count, the permanent-action warning, the inline server error, the dismissal guard while submitting, Cancel and Escape behave exactly as before. A blocked dialog is still closed by Cancel or Escape, and can be submitted again once a refetch shows net paid back at zero.

**After a void attempt (revision 4, M7 round 3 observations 5 and 6).**

6. **Payment history reload.** Every void outcome (success, refusal or error) reloads the payment history of the invoice the void targeted on the surface where the void ran: the laundry order page or the billing drawer. This is in addition to the existing refetch of the order's invoices or the drawer's invoice. The reload starts again from the first page and drops any pages loaded with "Load more", as #39's reload after a payment write does. The figures, the status, the history rows and their Refund actions therefore all reflect the same server state. It reads only; it changes no data and no query or field. The void's in-flight flag still ends when the invoice refetch settles; a history reload still in flight shows the panel's existing state until it completes.
7. **Focus when the dialog closes onto a disabled trigger.** The shared Modal returns focus to the element that opened it. That stays unchanged for every dialog. Suppose the void dialog closes (Cancel, Escape or the backdrop) while the Void trigger is disabled with the refund-first hint, and focus was therefore not restored (it is on `document.body` or `null`). Then focus moves to that hint. The hint is made programmatically focusable (`tabindex="-1"`), not added to the tab order, and shows a visible focus indicator for keyboard focus. In every other case, the Modal's restoration stands:
   - the trigger is enabled and received focus;
   - the action was removed because the invoice is now `VOID`. The trigger no longer exists, so the Modal restores nothing and focus stays on the page body. This success-path case is outside observation 5 and outside this revision.
   - the trigger is disabled only by the page lock or an in-flight write, with no hint shown.

## 5. Rationale

- **Voiding needs zero net paid (owner D3).** This keeps #39 unchanged and makes `VOID` always mean "this invoice holds no money". The alternative, allowing refunds on `VOID`, would let a void invoice carry a balance indefinitely. The cost is that a paid invoice with wrong terms must be refunded, and its payment recorded again on the replacement. Once an invoice is paid, its terms are informational (#39 §4.8), so the owner judged that case rare.
- **One active invoice per order, not one invoice per order (owner D5).** Keeping void invoices, numbers and payment histories, instead of deleting or reusing them, preserves the audit trail. The database enforces the rule, so a replacement race cannot produce two active invoices.
- **Void fields on the invoice (owner D4).** A void is a permanent business event that staff need to read. The audit log alone would hide the reason from everyone who cannot read audit events. A separate void table would add a join and another tenant-isolated table for one-to-one data.
- **`replacesInvoiceId` set by the server, on the replacement.** The link points backwards, so it is written once at the replacement's creation and the void invoice is never touched again. The server computes it, so a client cannot link an invoice to the wrong predecessor, and the composite FK keeps it within one order and tenant.
- **Reusing `generateFromOrder` instead of a new "replace" command.** Replacement follows the same eligibility, numbering, line copy and audit as first-time generation. Only the "already invoiced" check and the link differ. A separate command would duplicate all of it.
- **Rejecting a repeated void, with no idempotency key.** Unlike a payment, a void is a state change on one row with a terminal target. A repeat is harmless: it fails and changes nothing. The web recovers by refetching.

### 5.1 Author calls for M3 to confirm

1. The reason is limited to 500 characters (A2). It is the only free text on the invoice, and 500 fits a sentence or two of context.
2. Rejections use `BadRequestException` (B2, B3), matching #39 B3. `ConflictException` stays reserved for the active-invoice uniqueness race.
3. The partial unique index includes `tenantId` (§4.8 step 2), matching the tenant-composite key the order FK already uses.
4. The void action is disabled with an explanation when money is held, not hidden (§4.10).
5. The `invoice.voided` audit metadata carries `invoiceNumber`, `reason` and `previousPaymentStatus` (§4.6 step 4).
6. Void invoices stay in the billing list with no amount due shown (§4.10), rather than being filtered out.
7. Ordering, not a lock, prevents an unlinked replacement (§4.6 guarantee 6). The order is pinned by a test, and generation stays lock-free on the predecessor. This was raised by the pre-M3 builder check.

## 6. Acceptance criteria (for this specification)

This specification may move from Draft to Accepted after M3 when:

- M3 confirms the eligibility rule (§4.3), the check order and errors (§4.4), the concurrency guarantees (§4.6), and the migration and its `down` (§4.8).
- The independent M3 review the owner requested covers migration safety, tenant isolation, concurrency and the web's one-invoice assumption, and reports no unresolved blocker.
- M3 confirms or overrides each author call in §5.1.
- Amendment #222 to the #38 specification (its §10) is accepted with this document. Neither moves to Accepted without the other.
- The specification states no task breakdown, sequencing or file-level plan; those belong to M4.

## 7. Tests expected (informative — M4 owns the plan)

- **Domain/unit:** the void rule for every status in §4.3; reason trimming and length (A1, A2); the check order (B1 before B2 before B3).
- **API e2e against real Postgres:**
  - Scenario A: invoice an order, cancel it, void the invoice. The order stays `CANCELLED`, generation is refused, and the void invoice and its fields are readable.
  - Scenario B: void an `UNPAID` invoice, then generate a replacement with different terms. It gets a new number and `replacesInvoiceId`; the predecessor is unchanged.
  - A ledger-produced `REFUNDED` invoice can be voided, and its payment history stays readable. A `PARTIALLY_PAID` invoice is rejected without any change.
  - Repeated void is rejected, with one audit event in total.
  - After a void, #39's record and refund are both rejected by B3. The test uses fresh idempotency keys: #39 runs its replay check (B2) before B3, so a replayed pre-void key returns the original row.
  - Both "invoice exists" decisions on the web (§4.10) treat an order with only void invoices as having no invoice.
  - Concurrency: void against a concurrent payment on the same invoice (either order, the loser fails); two concurrent voids (exactly one commits); two concurrent replacement generations (exactly one commits, the other gets `ConflictException`, and nothing is left behind); a void committing during a replacement generation never produces a replacement with a null `replacesInvoiceId` while an unlinked void predecessor exists.
  - Database integrity: the partial unique index, the void-fields `CHECK`, and the replacement FK rejecting a link to another order or tenant, each exercised directly.
  - The unique-violation mapping for `uq_invoice_active_laundry_order` produces `ConflictException`.
  - Audit atomicity: a forced audit failure leaves the invoice active and its fields null.
  - Role matrix: `TENANT_OWNER` and `FINANCE` allowed; `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT` and `ANALYST` forbidden; unauthenticated rejected.
  - Tenant isolation: a cross-tenant void returns not-found with no change, and the release-gate probes are updated.
  - Migration `up` on a populated database, and `down`'s loud refusal when void data exists.
- **Web:** active, void and replacement rendering on the laundry page and in the billing drawer; selection of the active invoice regardless of the order rows come back in; void dialog validation, the disabled state with money held, role gating, and success, failure and "already void" handling; "Generate invoice" reappears after a void on an eligible order.
- **Revision 4 (M7 round 3 observations 1, 2, 5 and 6). These bullets are binding (MUST):**
  - **Payment history (point 6).**
    - On both surfaces, after a refused void whose refetch shows a payment recorded elsewhere, the history shows that payment and its Refund action without a page reload.
    - On the billing drawer, where the panel stays mounted, the same holds after a successful void: the voided invoice's history reflects a refund recorded elsewhere. This success case MUST be pinned by a break run. On the laundry page the success case is met by the remount into the void history.
    - Extra "Load more" pages are dropped by the reload.
  - **Focus on close (point 7).** Each case is pinned:
    - closing a blocked dialog by Cancel, by Escape and by the backdrop moves focus to the hint;
    - the hint is not in the tab order, and has a keyboard focus indicator (a `focus-visible:` ring class);
    - closing an unblocked dialog leaves focus on the enabled trigger;
    - with the trigger disabled only by the page lock, focus is not moved to a hint.
  - **Layout test (observation 1).** The test that the empty status region is not hidden MUST fail for:
    - a `hidden` or `invisible` class token;
    - any `<variant>:hidden` or `<variant>:invisible` token (for example `empty:hidden`);
    - the `hidden` attribute;
    - `aria-hidden`.

    The region's current classes (`mt-4 … empty:mt-0`) pass.
  - **Matcher comment (observation 2).** It MUST say that the matcher selects lock-waiting backends that hold a granted `RowShareLock`, which only a row-locking clause takes, and an invoice tuple lock. A plain `UPDATE` or `DELETE` takes `RowExclusiveLock` instead, so it is not selected unless its transaction already took a row-locking clause. The behavior is unchanged.
- **Revision 3 (M7 round 2 observations 1, 3 and 6). These bullets are binding (MUST), unlike the rest of §7:**
  - **Blocked dialog (§4.10, observation 6).** Pin each point:
    - when the dialog opens, the status region is present and empty, and the submit button has no `aria-describedby`;
    - when the dialog becomes blocked after a failed void, the region holds the explanation and has a stable id, and the disabled submit button's `aria-describedby` resolves to it;
    - focus moves from a stranded submit button to Cancel, and focus in the reason field stays there;
    - Cancel, Escape and Tab still work;
    - validation is unchanged;
    - unblocking restores the submit button.
  - **StrictMode (observation 1).** Render the real `useVoidInvoice` hook, not a mock, inside `React.StrictMode`, which mounts, unmounts and remounts effects in development. Show that one void sends exactly one request, refetches once, and gives exactly one outcome message (inline while mounted, or one toast after a real unmount). The cases MUST include a failure while mounted: a success alone cannot detect the missing reset. Show that a break run removing the hook's "mounted again" reset fails the test.
  - **Lock-wait matcher (observation 3).** The comment on the #39 `payments.concurrency` lock-wait matcher MUST describe what the matcher actually selects and the case it cannot tell apart, and why that case cannot occur in that suite. The matcher's behavior is unchanged.

## 8. Relationships

| Specification | Relationship |
| --- | --- |
| #38 Laundry Invoices | Extended and amended (§10 Amendment #222): cardinality, eligibility check 3, the new fields, the web. |
| #39 Payments & Refunds | Relied upon unchanged: the lock, the net-paid guarantee, check B3. Its §2 deferral ("Voiding an invoice, and producing `VOID`") is fulfilled by this slice. |
| #37 Laundry orders lifecycle | Relied upon unchanged: status matrix and frozen pricing. Never read or written by the void. |
| Multi-tenant RFC | Relied upon: the tenant predicate, composite tenant FKs, roles and the release gate. Constrained by §4.4: `uq_invoice_laundry_order` is replaced by `uq_invoice_active_laundry_order`, which keeps the single-tenant requirement and follows that section's partial-unique precedent. The RFC itself is not amended. |

## 9. Explicit deferrals / follow-ons

- Automatically voiding an unpaid invoice when its order is cancelled.
- Transferring payments from a void invoice to its replacement (would amend #39).
- Credit notes and partial corrections.
- Excluding `VOID` from receivables in #41 and #43: those tickets MUST honor §4.9, and this slice adds no report.
- A staff display name (shared with #39's "recorded by" limitation).
