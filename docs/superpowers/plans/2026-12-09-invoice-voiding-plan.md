# Invoice Voiding and Replacement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. **Do not start any task until M5 has Accepted this plan and the owner has separately authorized M6.**

| Field | Value |
| --- | --- |
| Status | **Accepted** (M5 round 3), 2026-12-10 — M4 revision 3. Committed as `5a87f80` on the owner's authorization (2026-12-10), which also authorized M6. **M6 Complete** (2026-12-10): see "M6 execution record". **M7 Approved for merge** (2026-12-10, fresh independent reviewer): see "M7 review record". **M6 revision** (2026-12-10, owner request: resolve the M7 observations): see "M6 revision: M7 observations". **M7 round 2 Approved for merge** (2026-12-10, a fresh independent reviewer on `c62fdaa`; approved head **A = `c62fdaa`**): see "M7 review record, round 2". M8 and M9 are re-recorded against the revised head. Push, PR, deployment and merge remain separately gated. |
| M5 history | **Round 1** (2026-12-10, fresh independent reviewer, most capable model, read-only, nothing executed; reviewed revision 1 uncommitted): **Returned for Revision**. Five blockers: (1) `fk_invoice_voided_by_staff_tenant` breaks the bare `TRUNCATE "payment_entity", "admin_user_entity"` in `admins.service.e2e-spec.ts` and `admins.service.disable-concurrency.e2e-spec.ts`; (2) `billing.service.e2e-spec.ts` constructs `InvoicesService` directly, so Task 3's new constructor parameters break `tsc` and that suite; (3) two hard-coded counts are not updated (`root-operation-authorization` 65, release-gate `matrixKeys` 67); (4) decision g dropped spec §4.10's destructive confirm button on a false claim (`Button` has a `destructive` variant, and `Modal` and `Button` are exported from `@clensy/ui`); (5) the laundry page's "Replaces INV-…" had no link target. Decisions a–e and h–n confirmed; f confirmed with an amendment (count only row-lock waits); g challenged. Revision 2 resolves all five and applies the amendment and the non-blocking notes: see "M5 round 1 resolution". **Round 2** (same reviewer, 2026-12-10, revision 2): **Returned for Revision**. B1–B5, the decision f amendment and notes 1–8 are verified resolved. One new blocker: the Task 6 break run "remove the audit transaction wrapper" cannot fail case 9. Revision 3 replaces it with a break that swallows the audit error, and folds in round 2's notes 1–2 (assert `data-variant`; route Escape through the guard). **Round 3** (same reviewer, 2026-12-10, revision 3): **Accepted**, with no plan blockers. The new break makes case 9 fail as stated (the invoice ends `VOID`, and the request returns success instead of 500). Every round 1 and round 2 verification still holds. Two items remain predictions until M6 runs them: the billing-lock suites pass only because the e2e run is serial, and Task 6 concurrency case 4 may be decided at the pre-check rather than the index (case 10 covers the index path). |
| Date | 2026-12-09 |
| Tracking issue | [#222](https://github.com/rexescario-dev/clensy-platform/issues/222) "Invoice voiding: define and implement the transition to VOID" |
| Branch | `feat/222-invoice-voiding`. It carries the Accepted spec, Amendment #222 and this plan; M6 continues on it. One PR for spec, plan and implementation (process spec §2.8). |
| Implements (Accepted) | [Invoice Voiding and Replacement](../specs/2026-12-09-invoice-voiding-design.md), **Accepted** 2026-12-09 (M3 round 2, fresh independent reviewer), and [Amendment #222](../specs/2026-09-06-laundry-invoices-design.md#10-amendment-222--invoice-voiding-and-replacement) to the Laundry Invoices spec, Accepted with it. |
| Relies on (Accepted) | [Laundry Invoice Payments & Refunds](../specs/2026-11-02-laundry-payments-design.md) (#39, unchanged: the lock, B3, net paid). [Multi-tenant architecture](../specs/2026-09-23-multi-tenant-architecture-design.md) §4.4 (composite FKs; the constraint substitution recorded in spec §8). [Laundry orders lifecycle](../specs/2026-09-06-laundry-orders-lifecycle-design.md) (unchanged). The [#39 plan](2026-11-02-laundry-payments-plan.md) for precedents cited below as "#39 decision x". |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. File names, helper names, copy keys, task order and test layout are planning decisions, not product semantics. |
| Scope | `apps/api` (billing domain, application, persistence, GraphQL; one migration; tests, release-gate fixtures and guard suites), `packages/client` (operations, regenerated client), `packages/web` (laundry copy), `apps/web` (pure rules, void hook, void components, laundry page and billing page wiring, README), `docs/development/database-migrations.md`. No change to `modules/payments`, `modules/laundry` source or `@clensy/ui`. No new dependency. |
| Package names | `pnpm --filter api` is `apps/api`; `pnpm --filter web` is `apps/web`; `pnpm --filter @clensy/web` is `packages/web`; `pnpm --filter @clensy/client` is `packages/client`. |
| Pre-validation | **None.** No code in this plan ran before M5. Every `Expected:` line is a prediction until M6 records the result. |
| M7 | Application code, authorization, tenant isolation and schema change: `CLAUDE.md` requires a **fresh independent reviewer** on the most capable model, given the Accepted spec, this plan and the branch diff. |

**Goal:** Staff with `TENANT_OWNER` or `FINANCE` can void an invoice that holds no money, with a reason. The order can then be invoiced again, and the replacement is linked to its predecessor. Void invoices stay visible with their history.

**Architecture:** Billing stays the only writer of `invoice_entity`. `InvoicesService.voidInvoice` takes the #39 invoice lock (`InvoicePaymentWriter.lockForPayment`), checks the pure domain rule, and writes through a new `InvoiceVoidWriter` port inside one audited transaction. Generation's "already invoiced" check ignores `VOID` invoices, and after that check the server computes `replacesInvoiceId`. A partial unique index enforces one active invoice per order, and a composite self-FK keeps each link within one order and tenant. The web selects the active invoice by status and adds a void action, void details and replacement links on the laundry order page and the billing drawer.

**Tech Stack:** NestJS 11, TypeORM (PostgreSQL), `@nestjs/graphql` + `@ptc-org/nestjs-query` 9.5, Jest (unit + e2e); Next.js / React, Apollo client codegen, Vitest (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-09-invoice-voiding-design.md` and Amendment #222 in `docs/superpowers/specs/2026-09-06-laundry-invoices-design.md` §10. Executors read both.

---

## Global Constraints

Copied from the Accepted spec. Every task includes them implicitly.

- Void eligibility (spec §4.3): `paymentStatus !== VOID` **and** `amountPaidMinorUnits === 0`, both read under the invoice lock. Never decided by status name alone.
- Check order (spec §4.4): A1 trimmed reason empty → `BadRequestException`; A2 trimmed reason longer than 500 → `BadRequestException`; then, under the lock, B1 not found in tenant → `NotFoundException`; B2 already `VOID` → `BadRequestException`; B3 net paid ≠ 0 → `BadRequestException` naming the amount held. First failure wins. No idempotency key.
- Roles (spec §4.7): `voidInvoice` = `TENANT_OWNER`, `FINANCE`. Reads of the four new fields = the six `VIEW_ROLES`. `SUPER_ADMIN` is in no list.
- The three void fields are written once, together with `paymentStatus = VOID`, in one `UPDATE … AND "paymentStatus" <> 'VOID'` that must affect exactly one row (spec §4.6 step 3). `replacesInvoiceId` is written once, at generation, by the server (spec §4.5). No GraphQL input carries `paymentStatus` or any of the four fields.
- Audit (spec §4.6 step 4, §4.5): `invoice.voided`, `entityType: 'invoice'`, `entityId: invoice.id`, `tenantAuditTags`, metadata `{ invoiceNumber, reason, previousPaymentStatus }`. A replacement's `invoice.generated` gains metadata `{ replacesInvoiceId }`; first-time generation keeps no metadata.
- Generation (spec §4.5, §4.6 guarantee 6): "already invoiced" means a **non-`VOID`** invoice exists. The predecessor read runs **after** the in-transaction active check, never before it.
- Conflict mapping (spec §4.6 guarantee 4, §4.8): a unique violation of `uq_invoice_active_laundry_order` **or** `uq_invoice_replaces_invoice` during generation → `ConflictException`. Every other violation, including `uq_invoice_tenant_number`, is rethrown unchanged.
- Database names (spec §4.8): columns `voidedAt timestamptz`, `voidedByStaffId uuid`, `voidReason varchar(500)`, `replacesInvoiceId uuid`, all nullable; `uq_invoice_active_laundry_order`, `ck_invoice_void_fields`, `fk_invoice_voided_by_staff_tenant`, `uq_invoice_id_order_tenant`, `fk_invoice_replaces_invoice`, `uq_invoice_replaces_invoice`, a self-reference `CHECK`; `uq_invoice_laundry_order` dropped. No TypeORM relation decorator on `voidedByStaffId` or `replacesInvoiceId`, because it would create an id-only FK (`docs/development/database-migrations.md`; M3 round 1 note).
- `#39` is untouched: no file under `apps/api/src/modules/payments` changes.
- `modules/laundry` and `LaundryOrder.status` are never read or written by the void.
- Web (spec §4.10): select the active invoice **by status, never by position**. Both "invoice exists" decisions mean "an active invoice exists". The void action is hidden for other roles and for `VOID`, and is **disabled with "Refund all payments before voiding this invoice."** when `amountPaidMinorUnits !== 0`. A void invoice shows no amount due.
- Every task's commit boots `AppModule` and leaves every pre-existing suite it touches passing.
- App code goes through `@clensy/ui`; never import shadcn/ui directly (project memory). Use the `ui-ux` and `javascript-conventions` skills in M6.

## Review Focus

Failure modes the spec implies that are most likely to bite a real user. Each has a pinned test in the named task.

1. **A double click on "Void invoice", or a retry after a lost response.** It must never void twice or log two audit events. The second request fails "already void", and the screen refetches to show the void state. Pinned: Task 3 Step 1 (B2 unit), Task 6 Step 1 (e2e repeat, one audit row), Task 8 Step 1 (hook drops a second submit while in flight, and refetches after a failure).
2. **A payment recorded in another tab moments before the void.** The void must fail without changing anything, and the server message must be shown. Pinned: Task 6 Step 2 (payment-then-void race), Task 8 Step 1 (error message shown, refetch).
3. **A reason of only spaces, or of 500 emoji.** Spaces are rejected. 500 emoji (500 code points, more UTF-16 units) is accepted on both server and web. Pinned: Task 1 Step 1, Task 8 Step 1.
4. **The laundry page after a void and a replacement, with rows in any order.** The active invoice is shown as active, never the void one. Pinned: Task 8 Step 1 (`selectOrderInvoices` with void-first and active-first input), Task 9 Step 1.
5. **A cancelled order whose invoice was voided.** No "Generate invoice" control, while the void invoice and its history stay visible. Pinned: Task 9 Step 1.

---

## Planning decisions for M5 to confirm

| # | Decision | Why |
| --- | --- | --- |
| a | The void port is a new injectable `InvoiceVoidWriter` (`apps/api/src/modules/billing/application/services/invoice-void-writer.ts`) with one method, `applyVoid(manager, invoice: Pick<Invoice, 'id' \| 'tenantId'>, input: { voidedByStaffId: string; voidReason: string }): Promise<void>`. It runs raw SQL: `UPDATE "invoice_entity" SET "paymentStatus" = 'VOID', "voidedAt" = now(), "voidedByStaffId" = $1, "voidReason" = $2 WHERE "id" = $3 AND "tenantId" = $4 AND "paymentStatus" <> 'VOID'`, and throws unless exactly one row is affected. `updatedAt` therefore does not change. `InvoicesService` takes the lock through the existing `InvoicePaymentWriter.lockForPayment`. | Spec §4.1 asks for a port separate from `applyDerivedPayment`. Raw SQL and leaving `updatedAt` alone mirror #39 decision n, which spec §4.2 refers M4 to. `now()` is the transaction's time, which matches spec §4.2's "server time of the void transaction". |
| b | The reason's length is counted in Unicode code points (`[...trimmed].length`) on server and web, after `trim()`. | Same rule as #39's A3 (#39 global constraint). It matches PostgreSQL `varchar(500)` character semantics. |
| c | Exact server messages: A1 `"A void reason is required"`. A2 `"The void reason must be at most 500 characters"`. B1 `"Invoice <id> not found"`. B2 `"Invoice is already void"`. B3 `"Invoice still holds <₱ amount> in payments. Refund every payment before voiding it"`, with the amount formatted with integer arithmetic only, `₱${Math.trunc(minor / 100)}.${String(minor % 100).padStart(2, '0')}` (payments' `formatPesos` shape, no float formatting). The `formatMinorUnits` sign rule is not needed, because B3 only fires when net paid > 0. | Spec §4.4 requires B3 to name the amount and say refund first. Fixed strings let the e2e and web tests assert them. |
| d | Generation's pre-transaction check (`invoiceRepository.findOneBy`) and in-transaction check (`manager.findOneBy`) both become `{ laundryOrderId, tenantId, paymentStatus: Not(InvoicePaymentStatus.VOID) }`. The predecessor read (`findReplaceablePredecessor`) runs immediately after the in-transaction check, as raw SQL: void invoices of `(tenantId, laundryOrderId)` that no invoice names in `replacesInvoiceId`. Zero rows → `null`. One row → its id. More than one → `throw new Error(...)`, an integrity failure that the chain rule makes impossible. | Spec §4.5 item 2, §4.6 guarantee 6. |
| e | The conflict mapping moves into an exported pure function, `isInvoiceGenerationConflict(error: unknown): boolean`, in `apps/api/src/modules/billing/application/services/invoice-generation-conflict.ts`. It returns `isPostgresUniqueViolation(error, 'uq_invoice_active_laundry_order') \|\| isPostgresUniqueViolation(error, 'uq_invoice_replaces_invoice')`. `saveInvoice` uses it. | One mapping, testable against a **real** PostgreSQL error that violates `uq_invoice_replaces_invoice` alone (M3 round 2 hint a, owner item 10). |
| f | The concurrency e2e uses a **test-held row lock**, not #39's save barrier. The test opens its own transaction, runs `SELECT 1 FROM "invoice_entity" WHERE "id" = $1 FOR UPDATE`, and starts call X. It polls `pg_stat_activity` until one backend waits on a row lock: `datname = current_database() AND pid <> pg_backend_pid() AND wait_event_type = 'Lock' AND wait_event IN ('transactionid', 'tuple')`. Advisory-lock waits (the suites' test locks) are never counted, which matches the #39 barrier contract. Then it starts call Y, waits for two waiters, and commits the holder. PostgreSQL queues waiters on one tuple lock first come, first served, so X runs before Y. The helper is `apps/api/test/helpers/row-lock-holder.ts`: `holdInvoiceRowLock(dataSource, invoiceId): Promise<{ release(): Promise<void> }>` and `waitForLockWaiters(dataSource, count: number, timeoutMs = 10_000): Promise<void>`, polling every 20 ms. On timeout it throws with the `pg_stat_activity` rows. | A void inserts no row, so there is nothing to intercept. Holding the shared lock yourself gives a deterministic order for "payment then void" and "void then payment". |
| g | The void dialog is a new app component, `InvoiceVoidDialog` (`apps/web/components/billing/invoice-void-dialog.tsx`), composed from `@clensy/ui`'s exported `Modal` and `Button` (`packages/ui/src/index.ts`). It contains a `<form>`, a required reason textarea (no `maxLength` attribute, because that counts UTF-16 units; decision b), a live "{count}/500" counter, the permanent-action warning "Voiding is permanent. The invoice keeps its number and history, and cannot be used again.", a secondary "Cancel", and a **`<Button type="submit" variant="destructive">`** labelled "Void invoice" ("Voiding…" while submitting). It copies `FormDialog`'s dismissal guard: Escape, backdrop and Cancel do nothing while submitting (`form-dialog.tsx` `requestClose`). | Spec §4.10 requires "a destructive confirm button" following the destructive-verb convention. That convention is `ConfirmDialog`'s `variant="destructive"` confirm button (`confirm-dialog.tsx:62`). `ConfirmDialog` takes no input, and `FormDialog`'s submit button is fixed to the default variant. Composing the exported primitives in `apps/web` gives a destructive submit with a reason field and no `@clensy/ui` change. (Revision 1 wrongly said no destructive variant exists; M5 round 1 blocker 4.) |
| h | `useVoidInvoice` refetches after **every** outcome, success or failure. On failure it shows the server message inline. | Spec §4.10: "already void" → refetch. A payment that landed elsewhere (Review Focus 2) also needs the refetch, so the disabled state appears. This is the same shape as `useGenerateLaundryInvoice`. |
| i | `InvoiceForOrder` requests `paging: { limit: 100 }` (`PLATFORM_PAGE_MAX`), sorted `issueDate DESC` then `createdAt DESC`, plus `pageInfo { hasNextPage }` and the fields in Task 7. When `hasNextPage` is true, the laundry page shows "Older void invoices are not shown." The active invoice is always the newest, because a replacement is generated only after its predecessor is void, so only old void invoices can fall past the page. `issueDate` and `createdAt` are already `@FilterableField`s on `InvoiceType`, so they can be sorted with no API change (spec §4.7's "M4 checks"). | Spec §4.10: "M4 states the behavior beyond it". |
| j | `LaundryMutationOwner` gains `'voidInvoice'`. On the laundry page the void hook takes the page lock; in the billing drawer it has no lock and relies on its own in-flight guard. | #39 decision i. |
| k | Test cleanup and the self-referencing FK: in `apps/api/test/helpers/seed-tenant-admin.ts`, before `DELETE FROM "invoice_entity" WHERE "tenantId" = ANY($1)`, run `UPDATE "invoice_entity" SET "replacesInvoiceId" = NULL WHERE "tenantId" = ANY($1) AND "replacesInvoiceId" IS NOT NULL`. `billing.service.e2e-spec.ts` uses `TRUNCATE … CASCADE` and is unaffected. The old `add-laundry-billing-tenant.migration.e2e-spec.ts` runs against a schema before this migration and is unaffected. Both are confirmed by running them in Task 2. **Admins suites (M5 round 1 blocker 1):** `admins.service.e2e-spec.ts:84` and `admins.service.disable-concurrency.e2e-spec.ts:76` change their explicit, no-`CASCADE` list to `'TRUNCATE TABLE "payment_entity", "invoice_line_entity", "invoice_entity", "admin_user_entity"'`. `invoice_entity` must be listed because it now references `admin_user_entity`. `invoice_line_entity` must be listed because it references `invoice_entity`. Nothing else references either table. Their comment gains "every invoice would have a dangling voider". This is the #39 decision m pattern: an explicit list that fails loudly on any new referencing table. It is safe across suites because the e2e run is serial (`apps/api/test/jest-e2e.json` `maxWorkers: 1`), and those suites already delete every admin. | M3 round 1 note: `ON DELETE RESTRICT` is checked per row, so a single-statement delete of a chain can fail. Clearing the link first works for chains of any length, with no loop. |
| l | The billing drawer finds the successor with `InvoiceForOrder(laundryOrderId: invoice.laundryOrderId)`, which is skipped until the invoice loads. The successor is the node whose `replacesInvoiceId === invoice.id`. The predecessor's number comes from the same list. The drawer's query uses `fetchPolicy: 'network-only'`, as the drawer's `useInvoiceQuery` does, so a replacement generated elsewhere is never stale. | Spec §4.10 leaves the lookup to M4. No new API field. |
| m | `amountDueView(amountDueMinorUnits, paymentStatus)` gains a `paymentStatus` argument and returns `{ kind: 'none' }` for `VOID`, rendered as `—` in the billing list, the billing drawer and the payments panel. | Spec §4.9–§4.10: a void invoice shows no amount due. Changing the one helper keeps every surface consistent. |
| n | Copy lives in `packages/web/src/i18n/messages/en/laundry.ts` under a new `voiding` key. The billing page reads it through the `useClensyTranslations('laundry')` it already has. | #39 decision k. |

## File map

| File | Responsibility |
| --- | --- |
| `apps/api/src/modules/billing/domain/invoice.ts` | + four fields |
| `apps/api/src/modules/billing/domain/invoice-void.ts` | `VOID_REASON_MAX_LENGTH`, `normalizeVoidReason`, `voidRejection` |
| `apps/api/src/modules/billing/infrastructure/persistence/invoice.entity.ts` | + four columns, − `@Unique('uq_invoice_laundry_order')`, header comment for hand-written objects |
| `apps/api/src/platform/database/migrations/1791129600000-AddInvoiceVoiding.ts` | The migration (spec §4.8) |
| `apps/api/src/modules/billing/application/services/invoice-generation-conflict.ts` | `isInvoiceGenerationConflict` (decision e) |
| `apps/api/src/modules/billing/application/services/invoice-void-writer.ts` | `InvoiceVoidWriter` (decision a) |
| `apps/api/src/modules/billing/application/commands/void-invoice.command.ts` | `VoidInvoiceCommand` |
| `apps/api/src/modules/billing/application/services/invoices.service.ts` | `voidInvoice`; generation changes |
| `apps/api/src/modules/billing/billing.module.ts` | Provide `InvoiceVoidWriter` |
| `apps/api/src/modules/billing/presentation/graphql/{invoice.type,mappers,invoice.resolver,void-invoice.input}.ts` | GraphQL surface |
| `apps/api/src/platform/database/unique-violation.ts` | Comment naming the new constraint |
| `apps/api/test/add-invoice-voiding.migration.e2e-spec.ts` | Migration suite |
| `apps/api/test/billing-voiding.e2e-spec.ts`, `apps/api/test/billing-voiding.concurrency.e2e-spec.ts`, `apps/api/test/helpers/row-lock-holder.ts` | API e2e |
| `apps/api/test/helpers/seed-tenant-admin.ts`, `apps/api/test/helpers/billing-db-test-lock.ts` (comment), `apps/api/test/admins.service.e2e-spec.ts`, `apps/api/test/admins.service.disable-concurrency.e2e-spec.ts`, `apps/api/test/billing.service.e2e-spec.ts` | Fixtures and existing-suite compatibility (decision k; Task 3) |
| `apps/api/test/helpers/root-operation-inventory.ts`, `apps/api/test/release-gate/{role-matrix,probes/billing}.ts`, `apps/api/test/laundry-billing.tenant-isolation.e2e-spec.ts`, `apps/api/test/root-operation-authorization.e2e-spec.ts`, `apps/api/test/two-tenant-release-gate.e2e-spec.ts` | Live-surface guard suites and their counts |
| `docs/development/database-migrations.md` | Hand-written objects table |
| `packages/client/src/operations/billing.graphql`, `packages/client/src/generated/graphql.ts`, `packages/client/src/laundry-operations.test.ts` | Operations, generated client, selection test |
| `packages/web/src/i18n/messages/en/laundry.ts`, `apps/web/lib/laundry-presentation-contract.test.ts` | Copy and its contract test |
| `apps/web/lib/invoice-voiding.ts`, `apps/web/lib/use-void-invoice.ts`, `apps/web/lib/invoice-payments.ts`, `apps/web/lib/use-laundry-mutation-lock.ts` | Pure rules, hook, `amountDueView`, lock owner |
| `apps/web/components/billing/invoice-void-action.tsx`, `apps/web/components/billing/invoice-void-dialog.tsx`, `apps/web/components/billing/invoice-void-details.tsx`, `apps/web/components/billing/invoice-payments-panel.tsx` | Void UI; panel amount due |
| `apps/web/lib/laundry-invoice-payment.ts`, `apps/web/components/laundry/laundry-invoice-payment.tsx`, `apps/web/app/app/laundry/[id]/page.tsx` | Laundry page |
| `apps/web/app/app/billing/page.tsx` | Billing list and drawer |
| `apps/web/README.md` | Laundry and billing data notes |

---

## Task 1: Domain — void fields, reason rule, eligibility rule

**Type:** `code` · **Spec:** §3, §4.2, §4.3, §4.4 (A1, A2)

**Files:**
- Create: `apps/api/src/modules/billing/domain/invoice-void.ts`
- Test: `apps/api/src/modules/billing/tests/domain/invoice-void.spec.ts`

**Interfaces:**
- Produces: `VOID_REASON_MAX_LENGTH = 500`. `normalizeVoidReason(raw: string): { ok: true; reason: string } | { ok: false; error: 'empty' | 'tooLong' }`. `voidRejection(invoice: Pick<Invoice, 'paymentStatus' | 'amountPaidMinorUnits'>): 'alreadyVoid' | 'moneyHeld' | null`, which checks `alreadyVoid` first.

- [ ] **Step 1: Write the failing tests.**
  - `normalizeVoidReason('  Wrong terms  ')` → `{ ok: true, reason: 'Wrong terms' }`.
  - `normalizeVoidReason('   ')` → `{ ok: false, error: 'empty' }`.
  - `'a'.repeat(500)` → ok. `'a'.repeat(501)` → `tooLong`.
  - `'😀'.repeat(500)` → ok, and `'😀'.repeat(501)` → `tooLong` (code points; Review Focus 3).
  - `voidRejection` per spec §4.3: `UNPAID`/0 → `null`; `REFUNDED`/0 → `null`; `PARTIALLY_PAID`/400, `PAID`/1000, `OVERPAID`/1200 → `'moneyHeld'`; `VOID`/0 → `'alreadyVoid'`.
  - The rule is decided on the amount, not the status: a hypothetical `UNPAID`/1 → `'moneyHeld'`.
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/billing/tests/domain/invoice-void.spec.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `invoice-void.ts` (plain TS, no framework imports).
- [ ] **Step 4: Run** the same command, then `pnpm --filter api exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(222): invoice void domain rules`.

## Task 2: Persistence — columns, migration, conflict mapping, coupled suites and docs

**Type:** `code` · **Spec:** §4.2, §4.6 guarantee 4, §4.8; Amendment #222 §10.1 items 1, 4

**Files:**
- Modify: `apps/api/src/modules/billing/domain/invoice.ts`, `invoice.entity.ts`, `invoices.service.ts` (`saveInvoice` only), `apps/api/src/platform/database/unique-violation.ts` (comment), `apps/api/src/modules/billing/tests/application/invoices.service.spec.ts` (the `uq_invoice_laundry_order` case near line 398), `apps/api/test/helpers/seed-tenant-admin.ts`, `apps/api/test/admins.service.e2e-spec.ts`, `apps/api/test/admins.service.disable-concurrency.e2e-spec.ts` (decision k), `docs/development/database-migrations.md`
- Create: `apps/api/src/platform/database/migrations/1791129600000-AddInvoiceVoiding.ts`, `invoice-generation-conflict.ts`, `apps/api/test/add-invoice-voiding.migration.e2e-spec.ts`

**Interfaces:**
- Produces: `Invoice` gains `voidedAt: Date | null; voidedByStaffId: string | null; voidReason: string | null; replacesInvoiceId: string | null`, added in the same commit as the entity columns so `InvoiceEntity implements Invoice` keeps compiling. Extend the interface's header comment: the void fields are written once by the void, and `replacesInvoiceId` joins the immutable snapshot. `InvoiceEntity` columns `voidedAt` (`timestamptz`, nullable), `voidedByStaffId` (`uuid`, nullable), `voidReason` (`varchar`, `length: 500`, nullable) and `replacesInvoiceId` (`uuid`, nullable), all plain `@Column`s with no relation decorator. `isInvoiceGenerationConflict(error: unknown): boolean` (decision e). Migration class `AddInvoiceVoiding1791129600000`, the module's **first** export (`test/helpers/migration-db.ts` loads `Object.values(require(file))[0]`).

- [ ] **Step 1: Write the failing migration suite** `add-invoice-voiding.migration.e2e-spec.ts`. Copy the scratch-database pattern of `create-payments.migration.e2e-spec.ts` (`ScratchDatabases`, `migrationsBefore('1791129600000')`, sequential cases). Seed two tenants, each with a staff admin, a laundry order, an invoice and one payment, then run `up`. Cases:
  1. `up` on the populated database succeeds. Every existing row has four null columns.
  2. `invoice_entity` has `uq_invoice_id_order_tenant`, `ck_invoice_void_fields`, `fk_invoice_voided_by_staff_tenant`, `fk_invoice_replaces_invoice`, and the indexes `uq_invoice_active_laundry_order` (its definition contains `WHERE ("paymentStatus" <> 'VOID'`) and `uq_invoice_replaces_invoice`. It no longer has `uq_invoice_laundry_order`.
  3. A second active invoice for the same order is rejected with `constraint = 'uq_invoice_active_laundry_order'`. After the first is set `VOID` (with all three void fields), the second insert succeeds.
  4. `ck_invoice_void_fields` rejects `VOID` with null fields, fields on a non-`VOID` row, and two of three fields set.
  5. `fk_invoice_voided_by_staff_tenant` rejects a staff id from the other tenant.
  6. `fk_invoice_replaces_invoice` rejects a `replacesInvoiceId` of another order in the same tenant, and one of another tenant.
  7. The self-reference `CHECK` rejects `replacesInvoiceId = id`.
  8. **One replacement per void invoice:** with P void and R1 naming P, a third row naming P is rejected with `constraint = 'uq_invoice_replaces_invoice'`, whether R1 is active or void.
  9. `down` refuses, with no change, when any invoice is `VOID`, when any of the four columns is non-null, or when an order has two invoices. Each refusal message names its condition.
  10. On a clean database, `down` succeeds: `uq_invoice_laundry_order` is back as a **constraint** (`pg_constraint`, `contype = 'u'`) on `("laundryOrderId")` alone, and the four columns are gone.
- [ ] **Step 2: Write the failing mapping test.** In `invoices.service.spec.ts`, replace the `uq_invoice_laundry_order` → `ConflictException` case with two cases, one per new index name, plus a check that `uq_invoice_tenant_number` is still rethrown.
- [ ] **Step 3: Run** `pnpm --filter api test -- src/modules/billing/tests/application/invoices.service.spec.ts`, and the migration suite with `DB_NAME=clensy_e2e pnpm --filter api test:e2e -- add-invoice-voiding`. Every e2e command in Tasks 2–6 runs with `DB_NAME=clensy_e2e`, never the dev database (Task 10 Step 2). Expected: both FAIL.
- [ ] **Step 4: Implement the migration**, in the `CreatePayments` style: raw SQL, and a header comment listing what is entity metadata (the four columns) and what is hand-written (everything else).
  - `up`: add the four columns; `DROP CONSTRAINT "uq_invoice_laundry_order"`; `CREATE UNIQUE INDEX "uq_invoice_active_laundry_order" ON "invoice_entity" ("tenantId", "laundryOrderId") WHERE "paymentStatus" <> 'VOID'`; the CHECK; `uq_invoice_id_order_tenant UNIQUE (id, "laundryOrderId", "tenantId")`; both composite FKs `ON DELETE RESTRICT`; `CREATE UNIQUE INDEX "uq_invoice_replaces_invoice" ON "invoice_entity" ("replacesInvoiceId") WHERE "replacesInvoiceId" IS NOT NULL`; `ck_invoice_replaces_not_self`.
  - `down`: three `SELECT count(*)` refusals, made before any DDL, then the reverse DDL. `ADD CONSTRAINT "uq_invoice_laundry_order" UNIQUE ("laundryOrderId")`.
  - `ck_invoice_void_fields` is `("paymentStatus" = 'VOID') = ("voidedAt" IS NOT NULL) AND num_nonnulls("voidedAt", "voidedByStaffId", "voidReason") IN (0, 3)`.
- [ ] **Step 5: Implement the entity changes** (decision e and file map). Remove `@Unique('uq_invoice_laundry_order', …)`. Document every hand-written object in the header comment, as the composite FKs already are. Implement `isInvoiceGenerationConflict` and use it in `saveInvoice`, keeping its comment that everything else is rethrown. Update the `unique-violation.ts` comment.
- [ ] **Step 6: Fixtures and docs.** Apply decision k in `seed-tenant-admin.ts` and both admins suites. In `docs/development/database-migrations.md`:
  - add a `1791129600000-AddInvoiceVoiding` row to the hand-written objects table;
  - mark `uq_invoice_laundry_order` "Replaced by `uq_invoice_active_laundry_order`" in the `CreateBillingInvoices` paragraph (line 85).
- [ ] **Step 7: Run**:
  - `pnpm --filter api test`;
  - `pnpm --filter api exec tsc --noEmit`;
  - `DB_NAME=clensy_e2e pnpm --filter api test:e2e -- add-invoice-voiding add-laundry-billing-tenant billing remove-test-tenants payments admins.service two-tenant-release-gate`. The e2e `globalSetup` migrates the test database, so no separate `migration:run` is needed here.

  Expected: PASS. The app boots in the e2e suites.
- [ ] **Step 8: Commit** `feat(222): invoice void columns and one-active-invoice migration`.

## Task 3: Application — `voidInvoice`

**Type:** `code` · **Spec:** §4.1, §4.4, §4.6

**Files:**
- Create: `invoice-void-writer.ts`, `apps/api/src/modules/billing/application/commands/void-invoice.command.ts`, `apps/api/src/modules/billing/tests/application/invoice-void-writer.spec.ts`
- Modify: `invoices.service.ts`, `billing.module.ts`, `invoices.service.spec.ts`, `apps/api/test/billing.service.e2e-spec.ts` (`buildInvoicesService`, near line 110, passes `new InvoicePaymentWriter()` and `new InvoiceVoidWriter()`; M5 round 1 blocker 2)

**Interfaces:**
- Consumes: Task 1 `normalizeVoidReason`, `voidRejection`. `InvoicePaymentWriter.lockForPayment(manager, invoiceId, tenantId): Promise<Invoice | null>`.
- Produces: `VoidInvoiceCommand = { actorId: string; tenantId: string; invoiceId: string; reason: string }`. `InvoicesService.voidInvoice(command: VoidInvoiceCommand): Promise<Invoice>`. `InvoiceVoidWriter.applyVoid` (decision a). `InvoicesService` gains constructor parameters `InvoicePaymentWriter` and `InvoiceVoidWriter`.

- [ ] **Step 1: Write the failing unit tests**, with the mock-manager style of `invoices.service.spec.ts`:
  - A1 and A2 throw `BadRequestException` with decision c's messages, and `dataSource.transaction` is never called.
  - A missing locked row → `NotFoundException`.
  - A locked `VOID` row → `BadRequestException('Invoice is already void')`, with no write and no audit (Review Focus 1).
  - A locked `PARTIALLY_PAID`/400 row → `BadRequestException` whose message contains `₱4.00` and `Refund`, with no write and no audit.
  - An `UNPAID`/0 row: `applyVoid` is called with `{ voidedByStaffId: actorId, voidReason: <trimmed> }`, then exactly one audit call `{ action: 'invoice.voided', entityType: 'invoice', entityId, metadata: { invoiceNumber, reason, previousPaymentStatus: 'UNPAID' }, ...tenantAuditTags }`, then the re-read row is returned. `REFUNDED`/0 is the same, with `previousPaymentStatus: 'REFUNDED'`.
  - The lock is called with `(manager, invoiceId, tenantId)`.
  - **Order:** the lock precedes every check, and the write precedes the audit.

  In `invoice-void-writer.spec.ts`: the exact SQL and parameter order of decision a, and a throw when the affected count is 0 or 2.
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/billing/tests/application`. Expected: FAIL.
- [ ] **Step 3: Implement.** `voidInvoice` runs the A-checks, then `dataSource.transaction(manager => runAuditInTransaction(manager, async () => { lock → B1 → voidRejection (B2, B3) → applyVoid → audit → findOneByOrFail }))`. Register `InvoiceVoidWriter` in `BillingModule` providers. `InvoicePaymentWriter` is already a billing provider.
- [ ] **Step 4: Run** the Step 2 command, `pnpm --filter api exec tsc --noEmit` (it compiles `test/` too) and, as the boot check, `DB_NAME=clensy_e2e pnpm --filter api test:e2e -- billing.service billing.e2e`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(222): voidInvoice command under the invoice lock`.

## Task 4: Application — replacement generation

**Type:** `code` · **Spec:** §4.5, §4.6 guarantees 4–6

**Files:**
- Modify: `invoices.service.ts` (`generateFromOrder`), `invoices.service.spec.ts`

**Interfaces:**
- Produces: the private `findReplaceablePredecessor(manager: EntityManager, tenantId: string, laundryOrderId: string): Promise<string | null>` (decision d). `generateFromOrder` sets `replacesInvoiceId` on the created entity.

- [ ] **Step 1: Write the failing unit tests:**
  - Both "already invoiced" checks query `{ laundryOrderId, tenantId, paymentStatus: Not(InvoicePaymentStatus.VOID) }`. Assert the `FindOperator` with `expect.objectContaining({ _type: 'not', _value: 'VOID' })`.
  - With no active invoice and predecessor query rows `[{ id: P }]`, the created invoice has `replacesInvoiceId: P`. The audit is `{ action: 'invoice.generated', …, metadata: { replacesInvoiceId: P } }`.
  - With predecessor rows `[]`, the invoice has `replacesInvoiceId: null`, and the audit call has **no** `metadata` key (first-time generation unchanged).
  - Two predecessor rows → the call rejects with an `Error` whose message contains `predecessor`, and nothing is saved.
  - **Ordering (guarantee 6):** the recorded call order on the mock manager is: in-transaction `findOneBy` (active check), then the predecessor `query`, then `allocateInvoiceNumber`'s `query`, then `save`.
- [ ] **Step 2: Run** `pnpm --filter api test -- src/modules/billing/tests/application/invoices.service.spec.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** decision d. The predecessor SQL:

  ```sql
  SELECT i."id" FROM "invoice_entity" i
   WHERE i."tenantId" = $1 AND i."laundryOrderId" = $2 AND i."paymentStatus" = 'VOID'
     AND NOT EXISTS (SELECT 1 FROM "invoice_entity" r WHERE r."replacesInvoiceId" = i."id")
  ```

  Pass `metadata` to the audit logger only when the link is non-null. Update the service's header comment for the new correctness mechanism (both index names).
- [ ] **Step 4: Run** the Step 2 command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(222): generate a linked replacement after a void`.

## Task 5: GraphQL surface and live-surface guard suites

**Type:** `code` · **Spec:** §4.7; Amendment #222 §10.1 item 4

**Files:**
- Create: `apps/api/src/modules/billing/presentation/graphql/void-invoice.input.ts`
- Modify: `invoice.type.ts`, `mappers.ts`, `invoice.resolver.ts`, `apps/api/test/helpers/root-operation-inventory.ts`, `apps/api/test/release-gate/role-matrix.ts`, `apps/api/test/release-gate/probes/billing.ts`, `apps/api/test/laundry-billing.tenant-isolation.e2e-spec.ts`, `apps/api/test/root-operation-authorization.e2e-spec.ts`, `apps/api/test/two-tenant-release-gate.e2e-spec.ts`

**Interfaces:**
- Consumes: Task 3 `InvoicesService.voidInvoice`.
- Produces:
  - GraphQL `voidInvoice(input: VoidInvoiceInput!): Invoice!`, where `VoidInvoiceInput { invoiceId: ID!, reason: String! }`. Decorators: `@IsString()` on both fields; no length decorator, because A1 and A2 run in the service (#39 decision c).
  - `Invoice` gains `voidedAt: DateTime`, `voidedByStaffId: ID`, `voidReason: String` and `replacesInvoiceId: ID`, all nullable, as plain `@Field`s.

- [ ] **Step 1: Update the guard suites first**, so they fail against the current schema:
  - `root-operation-inventory.ts`: `'Mutation.voidInvoice': 'TENANT'`.
  - `role-matrix.ts`: a new `INVOICE_VOID` entry, `{ allowed: [TENANT_OWNER, FINANCE], source: 'Invoice Voiding §4.7 "voidInvoice" (#222); ${RFC}' }`, and `'Mutation.voidInvoice': INVOICE_VOID`.
  - `probes/billing.ts`: a `Mutation.voidInvoice` probe.
    - `prepare`: `{ invoiceId: await fixtures.invoice(tenant) }`.
    - `sameTenant`: void it with reason `'Gate void'`.
    - `ok`: `{ id: ({ prepared }) => prepared.invoiceId, kind: 'returnsId' }`.
    - `crossTenant`: a foreign `invoiceId`, `foreignIds: (_victim, preparedVictim) => [preparedVictim.invoiceId]` → `{ kind: 'error', status: 404 }`. The engine prepares a fresh invoice per role, so the two allowed roles never void the same invoice.
  - `root-operation-authorization.e2e-spec.ts:55`: `toHaveLength(65)` → `toHaveLength(66)`.
  - `two-tenant-release-gate.e2e-spec.ts:147`: `matrixKeys` `toHaveLength(67)` → `toHaveLength(68)`.
  - `laundry-billing.tenant-isolation.e2e-spec.ts`: add `'Mutation.voidInvoice'` to the expected invoice-returning roots near line 456.
- [ ] **Step 2: Run** `DB_NAME=clensy_e2e pnpm --filter api test:e2e -- root-operation-authorization laundry-billing.tenant-isolation two-tenant-release-gate`. Expected: FAIL (no `voidInvoice`).
- [ ] **Step 3: Implement** the input and the four `InvoiceType` fields. Map them in `toInvoiceType`. Add the mutation to `InvoiceResolver`, with `@UseGuards(AuthGuard)` and `@Roles(Role.FINANCE, Role.TENANT_OWNER)` on the method, never on the class (#39 decision r), passing `{ ...input, actorId: user.id, tenantId: requireTenantId(user) }`.
- [ ] **Step 4: Run** the Step 2 command, `DB_NAME=clensy_e2e pnpm --filter api test:e2e:release-gate`, then `pnpm --filter api test`. Expected: PASS. `src/schema.gql` regenerates on boot and is git-ignored (`.gitignore` line 21), so it is never committed.
- [ ] **Step 5: Commit** `feat(222): voidInvoice mutation and invoice void fields`.

## Task 6: API e2e — flows, roles, audit atomicity, concurrency, the replaces-index conflict

**Type:** `code` · **Spec:** §4.3–§4.9, §7

**Files:**
- Create: `apps/api/test/billing-voiding.e2e-spec.ts`, `apps/api/test/billing-voiding.concurrency.e2e-spec.ts`, `apps/api/test/helpers/row-lock-holder.ts`
- Modify: `apps/api/test/helpers/billing-db-test-lock.ts` (comment: it also scopes the two new suites, and both acquire it)

**Interfaces:**
- Consumes: decision f helpers. The `payments.e2e-spec.ts` app bootstrap and fixture helpers (copy the setup; do not import from another spec).

- [ ] **Step 1: Write `billing-voiding.e2e-spec.ts`** (GraphQL through the HTTP app; two tenants):
  1. **Scenario A:** price an order, generate an invoice, cancel the order (`cancelLaundryOrder`), void the invoice. Expect:
     - the order is still `CANCELLED`;
     - `generateInvoiceFromOrder` gives 400 (excluded status);
     - `invoice(id)` shows `VOID` with `voidedAt`, `voidedByStaffId` = the actor and the trimmed `voidReason`.
  2. **Scenario B:** void an `UNPAID` invoice, then generate with different terms. Expect a new number, the new terms, `replacesInvoiceId` = the void id, `UNPAID`, and an empty payment history. The void invoice's fields and lines are unchanged. Void the replacement and generate again: the third names the second.
  3. **Ledger-produced states:**
     - Record 1000, then refund 1000 (`REFUNDED`): void succeeds, and `Invoice.payments` still lists both rows.
     - Record 400 (`PARTIALLY_PAID`): void gives 400 with `₱4.00`, and the invoice row and the audit count are unchanged.
  4. **After a void,** `recordInvoicePayment` and `refundInvoicePayment` both fail with #39's B3 message. Use fresh idempotency keys (spec §7).
  5. **Repeat:** a second void gives 400 "Invoice is already void". There is exactly one `invoice.voided` audit row for the invoice, with metadata `{ invoiceNumber, reason, previousPaymentStatus }` (Review Focus 1).
  6. **Reasons:** `"   "` → 400. 501 characters → 400. Then a valid void stores the trimmed reason.
  7. **Roles:** `TENANT_OWNER` and `FINANCE` succeed on fresh invoices. `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT` and `ANALYST` → `FORBIDDEN`. Unauthenticated → `UNAUTHENTICATED`. Every refusal leaves the invoice active.
  8. **Tenant isolation:**
     - Tenant B voiding tenant A's invoice → not found, and A's row is unchanged.
     - Tenant B cannot read A's void fields through `invoice(id)` (null) or `invoices` (absent).
     - Generating in B never links to A's void invoice.
  9. **Audit atomicity:** override the `AUDIT_LOGGER` provider with a delegate that throws on `invoice.voided` only. Void → 500. The invoice is still `UNPAID`, with four null fields and no audit row.
  10. **The replaces-index mapping on a real error** (M3 round 2 hint a, owner item 10):
      - set up P void, R1 replacing P, then R1 void;
      - inside a transaction, insert through `manager.save` an `InvoiceEntity` for the same order naming P, and catch the error;
      - expect `error.driverError.constraint === 'uq_invoice_replaces_invoice'` and `isInvoiceGenerationConflict(error) === true`;
      - with the same setup, a second active invoice catches `uq_invoice_active_laundry_order`, and `isInvoiceGenerationConflict` is true for it too;
      - a duplicate `invoiceNumber` in one tenant catches `uq_invoice_tenant_number`, and `isInvoiceGenerationConflict` is false.
- [ ] **Step 2: Write `billing-voiding.concurrency.e2e-spec.ts`** (`InvoicesService` and `PaymentsService` from the app module; decision f):
  1. **Payment then void:**
     - hold the invoice lock;
     - start `recordPayment(100)`, then wait for 1 waiter;
     - start `voidInvoice`, then wait for 2 waiters;
     - release the lock.
     - Expect: the payment fulfils, the void rejects with B3 (`₱1.00`), the invoice is `PARTIALLY_PAID`, and there is no `invoice.voided` row (Review Focus 2).
  2. **Void then payment:** the same, in the opposite order. Expect: the void fulfils; the payment rejects with #39 B3; there is no payment row; the invoice is `VOID`.
  3. **Two voids:** hold, start both, release. Expect exactly one fulfilment, the other "already void", and one audit row.
  4. **Two replacement generations** for an order whose only invoice is void, run with `Promise.allSettled`. Expect:
     - exactly one fulfilment;
     - the other is a `ConflictException`;
     - one active invoice, whose `replacesInvoiceId` is the void id;
     - no orphan lines and one `invoice.generated` row for the winner;
     - the tenant's counter advanced by one (no number consumed by the loser).
  5. **Void during generation:**
     - hold P's lock and start `voidInvoice(P)` (it waits);
     - call `generateFromOrder`, which rejects with `ConflictException` because P is still active;
     - release; the void commits;
     - `generateFromOrder` again: fulfils, with `replacesInvoiceId = P`.

     No invoice of the order ever has a null link while an unlinked void predecessor exists.
- [ ] **Step 3: Run** `DB_NAME=clensy_e2e pnpm --filter api test:e2e -- billing-voiding`. Expected: PASS. These suites pin Tasks 2–5. Because these suites are written after Tasks 2–5, M6 also records **failing-first break runs**, made outside the committed change and not committed:
  - with `voidInvoice`'s lock call removed, concurrency case 1 fails or times out;
  - with `voidInvoice` catching and swallowing the audit logger's error (so the transaction commits without the audit row), case 9 fails: its assertion that the invoice is still `UNPAID` with four null fields gets `VOID`. Removing only the `runAuditInTransaction` wrapper would **not** fail case 9, because the throwing logger still aborts the `dataSource.transaction` callback (M5 round 2 blocker 1);
  - with `isInvoiceGenerationConflict` reduced to the active index only, case 10's `uq_invoice_replaces_invoice` assertion fails.

  Case 4 of Step 2 may be decided at the pre-check rather than at the index. Its outcome assertions hold either way, and case 10 covers the index path.
- [ ] **Step 4: Commit** `test(222): voiding e2e flows, roles, isolation and concurrency`.

## Task 7: Client operations and generated client

**Type:** `code` · **Spec:** §4.7, §4.10

**Files:**
- Modify: `packages/client/src/operations/billing.graphql`, `packages/client/src/generated/graphql.ts` (codegen), `packages/client/src/laundry-operations.test.ts`

**Interfaces:**
- Produces:
  - `InvoiceForOrder($laundryOrderId: ID!)`: `paging: { limit: 100 }`, `sorting: [{ field: issueDate, direction: DESC }, { field: createdAt, direction: DESC }]`, `pageInfo { hasNextPage }`. Node fields: `id invoiceNumber totalMinorUnits amountPaidMinorUnits amountDueMinorUnits paymentStatus paymentTerms issueDate voidedAt voidedByStaffId voidReason replacesInvoiceId`.
  - `InvoiceDetail` gains `voidedAt voidedByStaffId voidReason replacesInvoiceId`.
  - New `mutation VoidInvoice($input: VoidInvoiceInput!) { voidInvoice(input: $input) { ...InvoiceDetail } }` → `useVoidInvoiceMutation`.

- [ ] **Step 1: Update the selection test** ("requests the invoice card fields for the order invoice"). It expects the new node list and asserts `pageInfo.hasNextPage` is selected. Replace the stale comment ("one invoice per order (uq_invoice_laundry_order), so the query needs no sort") with the new rule.
- [ ] **Step 2: Run** `pnpm --filter @clensy/client test`. Expected: FAIL.
- [ ] **Step 3: Edit the operations** (replace the "At most one invoice per laundry order" comment). Run codegen against the Task 5 schema: `pnpm --filter @clensy/client codegen`.
- [ ] **Step 4: Run** `pnpm --filter @clensy/client test && pnpm --filter @clensy/client build`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(222): client operations for voiding`.

## Task 8: Web pure rules, void hook, copy, amount due

**Type:** `code` · **Spec:** §4.9, §4.10

**Files:**
- Create: `apps/web/lib/invoice-voiding.ts`, `apps/web/lib/invoice-voiding.test.ts`, `apps/web/lib/use-void-invoice.ts`, `apps/web/lib/use-void-invoice.hook.test.tsx` (the repository's `use-*.hook.test.tsx` convention)
- Modify:
  - `apps/web/lib/invoice-payments.ts` (+ test) and `apps/web/lib/use-laundry-mutation-lock.ts`;
  - `packages/web/src/i18n/messages/en/laundry.ts` and `apps/web/lib/laundry-presentation-contract.test.ts`;
  - no change to `apps/web/lib/laundry-invoice-payment.ts` or `apps/web/lib/laundry-order-page.ts` here. Their signatures stay as they are; Task 9 changes only what the page passes them.

**Interfaces:**
- Produces:
  - `VOID_INVOICE_ROLES: readonly Role[] = ['TENANT_OWNER', 'FINANCE']`.
  - `selectOrderInvoices<T extends { id: string; paymentStatus: InvoicePaymentStatus; issueDate: unknown }>(nodes: readonly T[]): { active: T | undefined; voided: T[] }`. `voided` is sorted newest `issueDate` first, whatever the input order.
  - `voidActionState(role: Role | undefined, invoice: { paymentStatus: InvoicePaymentStatus; amountPaidMinorUnits: number }): 'hidden' | 'disabled' | 'enabled'`.
  - `validateVoidReason(text: string): 'empty' | 'tooLong' | null`, using the server rule (decision b).
  - `amountDueView(amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus): AmountDueView`, with `AmountDueView` gaining `{ kind: 'none' }`.
  - `useVoidInvoice({ invoiceId, lock?, refetch }): { voidInvoice(reason: string): Promise<boolean>; pending: boolean; error: string | null; reset(): void }`.
  - `LaundryMutationOwner` gains `'voidInvoice'`.
  - Copy under `laundry.voiding` (keys below).

- [ ] **Step 1: Write the failing tests:**
  - `selectOrderInvoices`: `[voidOld, active, voidNew]` and `[active, voidOld]` both give `active`, and `voided` = `[voidNew, voidOld]`. All-void input gives `active: undefined` (Review Focus 4).
  - `voidActionState`:
    - `ANALYST`, `OPS_MANAGER` and `CUSTOMER_SUPPORT` → `hidden`;
    - `FINANCE` with `VOID` → `hidden`;
    - `FINANCE` with `UNPAID`/0 and `REFUNDED`/0 → `enabled`;
    - `TENANT_OWNER` with `PAID`/1000 → `disabled`.
  - `validateVoidReason`: the same cases as Task 1 Step 1, including emoji.
  - `amountDueView(1000, 'VOID')` → `{ kind: 'none' }`. The existing cases pass a non-void status and keep their expectations; they are characterization tests (see below).
  - `useVoidInvoice` with a mocked `useVoidInvoiceMutation`:
    - success → toast `voiding.success` and `refetch` called;
    - a GraphQL error "Invoice is already void" → `error` set to that message **and** `refetch` called (decision h);
    - a second `voidInvoice` while the first is pending is dropped: the mutation is called once (Review Focus 1);
    - with a lock already held → `error` = `voiding.error.locked`, and no mutation call.
  - The presentation contract test lists the new `voiding` keys.
- [ ] **Step 2: Run** `pnpm --filter web test -- lib/invoice-voiding lib/use-void-invoice lib/invoice-payments lib/laundry-presentation-contract`. Expected: FAIL.
- [ ] **Step 3: Implement.** The copy under `laundry.voiding`:
  - `action: 'Void invoice'`, `title: 'Void invoice'`, `reason: 'Reason'`, `reasonCount: '{count}/500'`;
  - `permanent: 'Voiding is permanent. The invoice keeps its number and history, and cannot be used again.'`;
  - `submit: 'Void invoice'`, `submitting: 'Voiding…'`, `disabledHint: 'Refund all payments before voiding this invoice.'`;
  - `success: 'Invoice voided.'`, `error: { voidInvoice: 'Unable to void invoice.', locked: 'Another action is in progress. Try again when it finishes.' }`;
  - `voidedAt: 'Voided'`, `voidedBy: 'Voided by'`, `voidReason: 'Reason'`, `replaces: 'Replaces {number}'`, `replacedBy: 'Replaced by {number}'`;
  - `history: 'Void invoices'`, `moreHistory: 'Older void invoices are not shown.'`, `replacesUnknown: 'Replaces an earlier invoice'`, `cancel: 'Cancel'`, `reasonRequired: 'Enter a reason.'`, `reasonTooLong: 'Use 500 characters or fewer.'`.

  Update every `amountDueView` caller in this task: `invoice-payments-panel.tsx` and `billing/page.tsx`'s `formatAmountDue`. Render `kind: 'none'` as `—`.
- [ ] **Step 4: Run** the full `pnpm --filter web test` (the `amountDueView` callers change) and `pnpm --filter web exec tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(222): web voiding rules, hook and copy`.

## Task 9: Web components and page wiring

**Type:** `code` · **Spec:** §4.10

**Files:**
- Create: `apps/web/components/billing/invoice-void-action.tsx`, `apps/web/components/billing/invoice-void-dialog.tsx` (decision g), `apps/web/components/billing/invoice-void-details.tsx`, and their render tests under `apps/web/lib/` (`invoice-void-action.render.test.tsx`, `invoice-void-details.render.test.tsx`), following the existing `*.render.test.tsx` placement.
- Modify:
  - `apps/web/components/laundry/laundry-invoice-payment.tsx`;
  - `apps/web/app/app/laundry/[id]/page.tsx`;
  - `apps/web/app/app/billing/page.tsx`;
  - `apps/web/lib/laundry-invoice-payment.render.test.tsx`, `apps/web/lib/laundry-order-page.render.test.tsx`, `apps/web/lib/laundry-order-page.interaction.test.tsx`, `apps/web/lib/laundry-invoice-payment.test.ts`, `apps/web/lib/laundry-order-page.test.ts`, `apps/web/lib/billing-page.render.test.tsx` and `apps/web/lib/invoice-payments-panel.render.test.tsx`;
  - `apps/web/README.md`.

**Interfaces:**
- Consumes: Task 7 `useVoidInvoiceMutation`, `useInvoiceForOrderQuery`, `useAdminsQuery`. Task 8 rules, hook and copy. `recordedByLabel` (`apps/web/lib/invoice-payments.ts`) for "voided by".
- Produces:
  - `<InvoiceVoidAction invoice={{ id, paymentStatus, amountPaidMinorUnits }} role lock? onSettled />`: the button, the disabled hint and `InvoiceVoidDialog`. `onSettled` is passed as the hook's `refetch`, which runs after success **and** failure (decision h), hence the name.
  - `<InvoiceVoidDialog open onClose onSubmit(reason) submitting error />` (decision g).
  - `<InvoiceVoidDetails invoice={{ voidedAt, voidedByStaffId, voidReason }} role viewerId />`: "Voided" (`formatManilaDateTime`), "Voided by" ("You" / owner-only email / "Staff member", via `useAdminsQuery({ skip: role !== 'TENANT_OWNER' })`), and "Reason".

- [ ] **Step 1: Write the failing render and interaction tests:**
  - **Void action:**
    - `FINANCE` on `UNPAID`/0: the button is enabled. Opening the dialog shows the warning and the counter, and the submit button has the destructive variant (assert `data-variant="destructive"`, which `Button` renders). While submitting, Escape and Cancel do not close it. The dialog passes its own guarded `requestClose` as `Modal`'s `onClose`, so Escape and backdrop clicks go through the guard, as in `FormDialog`. Submitting `"   "` shows `reasonRequired` and makes no mutation call. Submitting "Wrong terms" calls the mutation with `{ invoiceId, reason: 'Wrong terms' }`.
    - `FINANCE` on `PAID`: the button is disabled, with the hint text.
    - `ANALYST`: no button.
  - **Void details:** "You" for the viewer, the email for `TENANT_OWNER`, "Staff member" otherwise.
  - **Laundry page** (mocked `InvoiceForOrder` nodes):
    1. active + one void (void first in the array): the invoice card shows the active number and a "Replaces INV-…" **link** whose `href` is `/app/billing?detail=<predecessor id>` (spec §4.10 "linking to its predecessor"; M5 round 1 blocker 5). The void list shows the void number with its details and payment history. The current section is not Generate.
    2. only void invoices, on a `PRICED` order with `FINANCE`: "Generate invoice" is shown. `currentLaundryOrderSection` returns `'invoice'` and the card view is `'generate'`.
    3. only void invoices, on a `CANCELLED` order: no "Generate invoice", and the void list is visible (Review Focus 5).
    4. `hasNextPage: true` shows `moreHistory`.
  - **Billing:**
    - the list renders `—` in the amount-due cell for a `VOID` row;
    - the drawer for a void invoice shows the void details and "Replaced by INV-…" (from `InvoiceForOrder`), and no void action;
    - the drawer for a replacement shows "Replaces INV-…";
    - the drawer for an active invoice as `FINANCE` shows the void action, and after a successful void calls the drawer refetch and the list refetch.
- [ ] **Step 2: Run** `pnpm --filter web test -- lib/invoice-void lib/laundry-invoice-payment lib/laundry-order-page lib/billing-page lib/invoice-payments-panel`. Expected: FAIL.
- [ ] **Step 3: Implement.**
  - **Laundry page:** compute `const { active, voided } = selectOrderInvoices(invoices ?? [])` only when `invoices` is resolved. Pass `invoices === undefined ? undefined : (active ? [active] : [])` to both `laundryInvoiceView` and `invoiceExists`, so their signatures and the unresolved states are unchanged.
  - **Invoice card:** `LaundryInvoiceCard` receives `invoice={active}` plus `voidedInvoices={voided}`, `invoiceNumbersById` (for the "Replaces" link text) and `hasMoreInvoices`. "Replaces INV-…" is a `Link` to `/app/billing?detail=<replacesInvoiceId>`, the same pattern as the existing "Open invoice" link. If the predecessor is not in the loaded page, the link text falls back to "Replaces an earlier invoice" (`voiding.replacesUnknown`).
  - **Void list:** rendered inside the Invoice card below the active invoice or the generate form, under `voiding.history`. Each item shows the number, a `VOID` `StatusBadge`, `InvoiceVoidDetails` and `InvoicePaymentsPanel` (whose actions the existing gating already hides for `VOID`).
  - **Void action on the laundry page:** `InvoiceVoidAction` sits on the active invoice and takes the page lock. Its `onSettled` refetches `InvoiceForOrder`.
  - **Billing drawer:** add `InvoiceVoidAction` without a lock (decision j), `InvoiceVoidDetails` when `VOID`, and the replaces / replaced-by links to `/app/billing?detail=<id>` (decision l).
  - **README:** update the laundry "Data" bullet ("at most one invoice per order") and the billing notes for the new behavior.
- [ ] **Step 4: Run** `pnpm --filter web test`, `pnpm --filter web exec tsc --noEmit` and `pnpm --filter web lint`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(222): void action, void history and replacement links on laundry and billing`.

## Task 10: Full verification, browser check and M6 record

**Type:** `docs/process` (verification replaces TDD)

- [ ] **Step 1: Run the CI set** from the repository root: `pnpm lint`, `pnpm --filter api exec tsc --noEmit`, `pnpm --filter web exec tsc --noEmit`, `pnpm test`, `pnpm build`. Expected: all pass.
- [ ] **Step 2: Run the database suites** against the e2e database, never the dev database `clensy` (the #39 Task 10 deviation 8): `DB_NAME=clensy_e2e pnpm --filter api migration:run`, then `DB_NAME=clensy_e2e pnpm --filter api test:e2e`. Expected: all pass, including the release gate.
- [ ] **Step 3: Browser check** (the `run` skill; Docker stack). As `FINANCE`, on a priced laundry order with an invoice:
  1. Record ₱10.00: Void is disabled, with the hint.
  2. Refund it, then void with a reason: the void list shows the reason and "Voided by You", and "Generate invoice" reappears.
  3. Generate a replacement with other terms: "Replaces INV-…" is shown.
  4. In billing: the void invoice shows `—` due, the void details and "Replaced by". The replacement shows "Replaces".
  5. Cancel a second invoiced order and void its invoice: there is no "Generate invoice".
  6. As `ANALYST`: no void action.

  Record what was checked.
- [ ] **Step 4: Append the M6 execution record and Slice Completion Report** to this plan (deviations, actual command results), per `docs/workflows/conventions/reporting-conventions.md`.
- [ ] **Step 5: Commit** `docs(222): record M6 implementation`.

---

## M5 round 1 resolution

| Finding | Resolution in revision 2 |
| --- | --- |
| B1 admins suites `TRUNCATE` | Decision k extended; Task 2 Files, Step 6 and Step 7 (`admins.service` added to the run). |
| B2 `billing.service.e2e-spec.ts` constructor | Task 3 Files and Step 4 (`tsc` + `billing.service billing.e2e` boot check). |
| B3 hard-coded counts | Task 5 Files and Step 1 (65 → 66, 67 → 68); Step 4 runs `test:e2e:release-gate`. |
| B4 destructive confirm button | Decision g rewritten: `InvoiceVoidDialog` composes `Modal` + `Button variant="destructive"`, with `FormDialog`'s dismissal guard; Task 9 Files, Interfaces and a render assertion. |
| B5 "Replaces" link | Task 9: a `Link` to `/app/billing?detail=<id>`, asserted by `href`. |
| Decision f amendment | Only `transactionid` / `tuple` lock waits are counted. |
| Notes 1–8 | 1: the bare `migration:run` is dropped, and every e2e command carries `DB_NAME=clensy_e2e`. 2: Task 6 break runs. 3: Task 6 case 4 note. 4: Task 8 runs the full web suite. 5: `.hook.test.tsx`. 6: `onVoided` → `onSettled`. 7: probe `foreignIds`. 8: Task 8 wording. Also: decision i records that both sort fields are already sortable; decision l uses `network-only`; decision c uses integer formatting. |

## Characterization tests

| Test | Behavior deliberately broken (outside the commit, not committed) | Tests expected to fail |
| --- | --- | --- |
| The existing `amountDueView` cases in `apps/web/lib/invoice-payments.test.ts`, called with a non-void status (Task 8) | `amountDueView` treats every status as `VOID` (returns `{ kind: 'none' }`) | Every existing positive-due, zero-due and overpaid case |
| Task 6 Step 1 case 4 (record and refund rejected after a void) | #39's B3 check accepts a `VOID` invoice | Case 4's two assertions |
| Task 2 Step 1 case 10 (`down` restores the old constraint) | `down` restores `uq_invoice_laundry_order` as a unique **index** instead of a constraint | Case 10's `contype = 'u'` assertion |

Task 6 case 4 pins #39 behavior that this slice relies on but does not change; the break shows the test can fail. Each run is made in M6 outside the committed change and recorded in the M6 record.

## Traceability

| Spec section | Tasks |
| --- | --- |
| §3 terminology, §4.2 fields | 2, 5, 7 |
| §4.3 eligibility | 1, 3, 6, 8 |
| §4.4 command and checks | 1, 3, 5, 6 |
| §4.5 replacement | 4, 6 |
| §4.6 transaction, guarantees 1–6 | 3, 4, 6 |
| §4.7 GraphQL, roles | 5, 6 |
| §4.8 migration, integrity, coupled code | 2, 6 |
| §4.9 read behavior | 5, 6, 8, 9 |
| §4.10 web | 7, 8, 9 |
| §7 tests | 1–9 |
| Amendment #222 §10.1 items 1–6 | 2, 4, 3, 2, 5, 9 |
| M3 hints a–c and round 1 notes | 6 (a), 2 (decision k, coupled inventory), 5 (no id-only FK), 9 (decision l) |

## Deferred / out of scope

Per spec §2 and §9: automatic voiding on order cancel; payment transfer to a replacement; credit notes; any #39 change; excluding `VOID` from #41/#43 receivables (those tickets MUST honor spec §4.9); a staff display name.

## Execution / scheduling risks

- The e2e suites truncate and seed tables. Run them only against `clensy_e2e` (Task 10 Step 2).
- `ALTER TABLE … DROP CONSTRAINT` and `CREATE UNIQUE INDEX` take an `ACCESS EXCLUSIVE` / `SHARE` lock on `invoice_entity` for the migration's duration. The table is small, and no deployed environment is configured, so this is noted, not mitigated.
- PostgreSQL's first-come, first-served tuple-lock queue is relied on for the ordered concurrency cases (decision f). If a run shows otherwise, M6 stops and reports; it does not loosen the assertion.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `feat/222-invoice-voiding` (local) | Yes | Remove | Automatic once its worktree is removed (`git branch -d`) | — |
| Branch `feat/222-invoice-voiding` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/222-invoice-voiding` | Yes | Remove | Automatic after the evidence archive is verified | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/` |
| `.superpowers/sdd/2026-12-09-invoice-voiding-plan/` (if M6 creates it) | Yes | Archive, then remove with the worktree | Automatic (local copy + `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/` |
| Scratch databases from the migration suite (`ScratchDatabases`) | Yes, per run | Dropped by the suite itself | None needed (suite-owned) | — |
| Databases `clensy_e2e`, `clensy`, `clensy_test` | No | Keep | Never as part of this closeout | — |
| Docker images, containers, volumes | No | Keep | Never as part of this closeout | — |

## M6 execution record

Executed 2026-12-10 on `feat/222-invoice-voiding`, natively (one implementer, the plan's task order), on the owner's authorization. Per-task evidence, break runs and logs: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/m6/` (`m6-log.md`, `t10-*.log`).

### Commits

| Task | Commit |
| --- | --- |
| Plan | `5a87f80` |
| 1 Domain | `4d634d9` |
| 2 Persistence, migration, coupled suites | `325c4e9` |
| 3 `voidInvoice` | `3de09ca` |
| 4 Replacement generation | `3a94632` |
| 5 GraphQL and guard suites | `94bb9e0` |
| 6 API e2e and concurrency | `b59e2cb` |
| 7 Client operations | `6185f2a` |
| 8 Web rules, hook, copy, amount due | `9f0da9b` |
| 9 Web components and wiring | `12bdd3c` |

### Deviations

- **D1 — e2e database.** `DB_NAME=clensy_e2e` is refused by the e2e target guard (`^(?=.{6,63}$)[a-z][a-z0-9_]*_test$`). Every e2e run used the default target `clensy_test@localhost:5432`. The plan's intent (never the dev database `clensy`) holds.
- **D2 — `payments.e2e-spec.ts` VOID fixture** (Task 2). It set `paymentStatus = 'VOID'` alone, which `ck_invoice_void_fields` now rejects. It sets the three void fields too, the state `voidInvoice` produces. Test-only.
- **D3 — `payments.concurrency.e2e-spec.ts` barrier** (Task 2). The four new columns pushed `FROM "invoice_entity"` past `pg_stat_activity.query`'s 1024-byte truncation, so the barrier never matched (timeouts 2/2). `INVOICE_LOCK_QUERY` now matches `/^SELECT "InvoiceEntity"\."id"/`; the granted-lock check is unchanged. Test-only; no `modules/payments` source change.
- **D4 — two listed test files unchanged** (Task 9). `lib/laundry-invoice-payment.test.ts` and `lib/laundry-order-page.test.ts`: Step 3 keeps `laundryInvoiceView` and `currentLaundryOrderSection` unchanged and narrows their input in the page, so the "active invoice exists" rule is pinned at page level (render cases 2, 3, 7; break B3).
- **D5 — no separate `migration:run`** (Task 10 Step 2). The e2e `globalSetup` creates and migrates its guarded `*_test` target (`applied=1` on the first Task 2 run, `applied=0` since). A bare `migration:run` reads `apps/api/.env` and could reach `clensy`.
- **Not observed failing first:** the Task 8 copy contract (type-level; `tsc` not run before the copy existed) and the Task 9 `invoice-void-action` / `invoice-void-details` render tests (written after the components). The latter are pinned by breaks B1 and B2.

### Break and characterization runs (each outside the commit, restored, never committed)

| Task | Break | Result |
| --- | --- | --- |
| 2 | `down` restores `uq_invoice_laundry_order` as an index, not a constraint | Migration case 10 failed, alone |
| 6 | Void reads without `lockForPayment` | Concurrency case 1 failed (the void succeeded on an invoice holding money); case 3 also failed |
| 6 | Audit error swallowed | Case 9 failed (`INTERNAL_SERVER_ERROR` expected, request succeeded) |
| 6 | Conflict mapping = active index only | Case 10 failed (`isInvoiceGenerationConflict(replaces)` false) |
| 6 | #39 `assertNotVoid` no-op (characterization) | Case 4 failed at the record assertion; with that removed in a scratch copy, at the refund assertion |
| 8 | `amountDueView` treats every status as VOID (characterization) | The three existing cases failed |
| 9 | B1: dialog submit not destructive | The destructive-submit case failed |
| 9 | B2: dialog dismissal guard removed | The Escape/Cancel-while-submitting case failed |
| 9 | B3: page uses every invoice by position | 5 failed (render 1, 2, 3, 7; interaction void case) |

### Predictions vs. results

- **Billing test-lock serialization (M5 round 3 prediction):** held. The admins suites' explicit `TRUNCATE` list and the billing suites passed in the full serial run (`maxWorkers: 1`).
- **Concurrency ordering (decision f):** `billing-voiding` 15/15 on three consecutive runs, then again in the full run. PostgreSQL's first-come, first-served tuple-lock queue held; no assertion was loosened.
- **Concurrency case 4 (two replacement generations):** outcomes pass. Which check decided the loser is not observed: the loser's message is the same at every point. Case 10 pins the replaces-index path on a real PostgreSQL error, as the plan foresaw.

### Task 10 verification (actual)

| Command | Result |
| --- | --- |
| `pnpm lint` | exit 0 (6/6 tasks) |
| `pnpm --filter api exec tsc --noEmit` | exit 0 |
| `pnpm --filter web exec tsc --noEmit` | exit 0 |
| `pnpm test` | exit 0: api 94 suites / 1481 tests; web 72 files / 2793; `@clensy/web` 18 / 436; `@clensy/ui` 11 / 124; `@clensy/validation` 6 / 79; `@clensy/client` 2 / 15 |
| `pnpm build` | exit 0 (7/7 tasks) |
| `pnpm --filter api test:e2e` (target `clensy_test`) | exit 0: 70 suites / 771 tests, 148.9 s; includes the release gate, `billing-voiding`, `billing-voiding.concurrency`, `add-invoice-voiding.migration`, `payments*`, `admins.service*` |

### Browser check

**Not performed** (the #39 precedent). The running `clensy-platform-api-1` was built from `main` (image created 2026-12-09) and rejects `voidInvoice` ("Cannot query field \"voidInvoice\" on type \"Mutation\""). Checking this branch would mean rebuilding and recreating the owner's running API and web containers and migrating the dev database `clensy`. The check would also create `VOID` rows, after which this migration's `down` refuses, so `clensy` would stay on the new schema. That needs the owner's decision, and the plan marks `clensy` "Keep". The six planned scenarios remain unchecked in a real browser; the same behaviours are covered by the jsdom, render and e2e tests above.

### Slice Completion Report

| Field | Result |
| --- | --- |
| Slice | #222 Invoice voiding and replacement |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/222 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** (round 3) |
| M6 | **Complete** |
| M7 | Pending |
| M8 | Pending |
| M9 | Pending |
| Branch | `feat/222-invoice-voiding` |
| PR | none (not authorized) |
| Status | **Ready for M7** |

#### Shipped

- `voidInvoice` for `TENANT_OWNER` and `FINANCE`: a reason of 1–500 code points, refused while the invoice holds money or is already void, decided under the #39 invoice lock, with an atomic `invoice.voided` audit event.
- Void invoices keep their number, lines and payment history. Payments and refunds stay refused on them (#39 unchanged).
- A replacement invoice can be generated once every invoice of the order is void. It links its predecessor through `replacesInvoiceId`, one replacement per void invoice, enforced by partial unique indexes.
- Web: the void action and dialog, the void list and "Replaces" link on the laundry order page, and the void details plus "Replaces" / "Replaced by" in the billing drawer. A void invoice shows no amount due.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** (unit and e2e, above) |
| Typecheck | **Passed** |
| Lint | **Passed** |
| Build | **Passed** |
| Package validation | N/A |

#### Next Gate

**M7 — Code Review** (fresh independent reviewer, most capable model)

## M7 review record

| Field | Value |
| --- | --- |
| Decision | **Approved for merge** |
| Date | 2026-12-10 |
| Reviewer | A fresh, independent agent context on the most capable model (`opus`, as at M3 and M5), dispatched with the Accepted spec, the Accepted plan and the branch diff. It did not implement the change. **Not a self-review** (CLAUDE.md "M7 code review: who reviews"). |
| Subject | `feat/222-invoice-voiding` @ `74327c7` (approved head **A**), merge base `470380ac`. Not pushed; no PR. |
| Accepted specification | `docs/superpowers/specs/2026-12-09-invoice-voiding-design.md` and Amendment #222 (`docs/superpowers/specs/2026-09-06-laundry-invoices-design.md` §10) |
| Accepted plan | this document |
| Blocking findings | None |
| Evidence | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/m7/m7-review-summary.md` |

**Plan tasks:** Tasks 1–10 ✓. Task 10 Step 3 (browser check) was not performed. The reviewer accepted it as a disclosed deviation and not a merge blocker: the plan keeps `clensy` and forbids e2e there, and a real void would make `down` refuse. The owner may still require it. Deviations D1–D5 are accepted.

**Verification the reviewer ran:**
- api unit: 94 suites / 1481 tests.
- web: 72 files / 2793 tests.
- client: 15/15.
- api and web: `tsc` and lint clean.
- Targeted e2e on `clensy_test`: 12 suites / 145 tests, covering the voiding, migration, payments, admins, billing service and guard suites.
- Release gate: 12/12.
- Codegen: byte-identical.

**The reviewer's own break runs** were made on scratch copies:
- Lock removed: concurrency case 1 fails.
- Predecessor read before the active check: only the unit ordering test fails.
- `down` refusals disabled: the three refusal tests fail.
- Web: dialog validation, "voided by", refetch after failure and the disabled state each make their matching cases fail. This closes the implementer's "not observed failing first" gap.

**Non-blocking observations** (they do not affect the decision):
1. After a failure caused by a payment landing elsewhere, the open dialog stays submittable, and the server refuses again. After "already void", the action unmounts, so its server message is not seen; the void state is shown.
2. Guarantee 6 (spec §4.6) is pinned by the unit ordering test only. The e2e suites cannot reach the window (spec §5.1 item 7).
3. The billing drawer's `InvoiceForOrder` failure degrades silently: no "Replaced by", and "Replaces an earlier invoice".
4. D3's barrier matcher depends on TypeORM's alias and column order. A query tag would be sturdier, as later work.
5. `formatPesos` duplicates the payments helper by design, to respect the module boundary.
6. Concurrency case 4 does not show which check decided the loser; case 10 covers the index path.

| Field | Result |
| --- | --- |
| Slice | #222 Invoice voiding and replacement |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/222 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** (round 3) |
| M6 | **Complete** |
| M7 | **Approved** (independent review) |
| M8 | Pending (optional) |
| M9 | Pending |
| Branch | `feat/222-invoice-voiding` |
| PR | none (push and PR not authorized) |
| Status | **Ready for merge**, subject to owner authorization of push and PR, and the CLAUDE.md merge preflight |

**Next Gate:** the owner authorizes push and PR; then the merge preflight readiness run. M8 and M9 follow as appropriate.

## M8 refactoring record

```text
Decision: N/A
Subject: feat/222-invoice-voiding @ 8bb9f39 (code head 74327c7, approved at M7)
Scope:
- The #222 change set: apps/api/src/modules/billing/** (domain, application, presentation, migration 1791129600000-AddInvoiceVoiding), apps/api/test/** (voiding suites and helpers), packages/client/src/operations/billing.graphql, apps/web/lib/{invoice-voiding,use-void-invoice,invoice-payments}.ts, apps/web/components/billing/invoice-void-*.tsx, apps/web/components/laundry/laundry-invoice-payment.tsx, apps/web/app/app/{laundry/[id],billing}/page.tsx
Accepted specification: docs/superpowers/specs/2026-12-09-invoice-voiding-design.md
Accepted implementation plan: docs/superpowers/plans/2026-12-09-invoice-voiding-plan.md
M7 / authorization: Approved for merge (M7 review record, 2026-12-10)

Maintainability goals considered:
- formatPesos duplicated in invoices.service.ts and modules/payments/domain/format-pesos.ts.
- The staff-label-to-text mapping (You / email / Staff member) repeated in invoice-void-details.tsx:20-22 and invoice-payments-panel.tsx:113-115.
- The "Replaces {number}" / "Replaces an earlier invoice" text repeated in laundry-invoice-payment.tsx:262-264 and billing/page.tsx:196-198.

Why N/A:
- formatPesos: billing must not import payments (plan decision c). Sharing it needs a new cross-module location, which is a module-boundary change, not a behavior-preserving M8 step.
- The two web repetitions are each two or three lines in two places. A helper would save a few lines.
- Every candidate changes application code after M7 approved 74327c7. CLAUDE.md requires a fresh independent review for any application-code change, so the benefit does not justify re-opening M7.

Changes: none
Verification:
Before: the M6 Task 10 and M7 results for 74327c7 (recorded above).
After: N/A (no code changed).

Externally observable behavior changes: None

Gate: N/A. Proceed to M9.
```

| Field | Result |
| --- | --- |
| Slice | #222 Invoice voiding and replacement |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/222 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** (round 3) |
| M6 | **Complete** |
| M7 | **Approved** (independent review) |
| M8 | **N/A** |
| M9 | Pending |
| Branch | `feat/222-invoice-voiding` |
| PR | none (not yet opened) |
| Status | **Ready for M9** |

**Next Gate:** M9 — Documentation

## M6 revision: M7 observations

On 2026-12-10 the owner asked for the six non-blocking M7 observations to be resolved before the browser check, push and PR. These were non-blocking observations, not blockers. Resolving them changes application code after M7 approved `74327c7`, so this is an M6 revision, and M7 is repeated as a fresh independent review on the revised head (CLAUDE.md "M7 code review: who reviews"). No spec requirement or plan task changes. The web changes stay within spec §4.10: the disabled state while money is held, the server message on failure, and the drawer's lookup.

| # | Observation | Resolution | Commit | Failing-first / break evidence |
| --- | --- | --- | --- | --- |
| 1a | After a failure caused by a payment landing elsewhere, the open dialog stays submittable | `InvoiceVoidDialog` gains `blockedReason`. While the refetched invoice holds money, submit is disabled and the refund-first hint is shown. Cancel and Escape still work. | `fe3f959` | New case failed first (RED). Break W1 (blocked dialog still submits): that case failed alone. |
| 1b | After "already void" the host drops the action, so the server message is never seen | `useVoidInvoice` shows the failure message as an error toast only if its component has unmounted by the time the refetch settles. Mounted failures stay inline only. | `fe3f959` | New case failed first. Break W2 (no toast after unmount): that case failed alone. Break W2b (toast while mounted too): the "message shown once" case failed alone. A success that unmounts shows only the success toast (new case). |
| 2 | Guarantee 6 is pinned only by the unit ordering test | No change. Its window lies between two plain reads in one transaction, with no lock an e2e test could hold. Spec §5.1 item 7 and plan Task 4 pin it with the ordering test, and the M7 reviewer's reorder break confirmed that test fails. | — | — |
| 3 | The drawer's `InvoiceForOrder` failure degrades silently | The drawer shows "Unable to load related invoices." (`voiding.relatedError`) and keeps the "Replaces an earlier invoice" link. | `fe3f959` | New case failed first. The copy contract failed `tsc` first. Break W3 (alert removed): that case failed alone. |
| 4 | D3's barrier matcher depends on TypeORM's alias and column order | The #39 barrier identifies a waiter by `pg_locks`: the granted `RowShareLock` on `invoice_entity` plus a `tuple` lock on `invoice_entity`. It no longer reads query text. Test-only; no payments source change. | `3bb1309` | `payments.concurrency` 7/7 on three runs. Break (tuple check on `payment_entity`): both barrier cases timed out with `waits_on_invoice_row: false` for the real waiters, 2 failed / 5 passed. |
| 5 | `formatPesos` duplicates the payments helper | The comment states the duplication is deliberate: billing imports nothing from `modules/payments` (spec §4.1). Comment only. | `3bb1309` | — |
| 6 | Concurrency case 4 does not show which check decided the loser | New concurrency case 6 holds the tenant's `invoice_number_counter` row and waits for both generations to queue on it. Generation reaches the counter only after both active checks and the predecessor read, so the loser can only be refused by a unique index. New helper: `holdInvoiceNumberCounterLock`. | `3bb1309` | Break (`isInvoiceGenerationConflict` returns false): cases 4 and 6 failed with `QueryFailedError` on three of three runs. Case 6 makes the index path deterministic; case 4's free race also reached the index in every run. |

**Verification on `fe3f959` (actual):**
- `pnpm lint`, the api and web `tsc`, and `pnpm build`: all exit 0.
- `pnpm test`: api 1481, web 2798, `@clensy/web` 436, ui 124, validation 79, client 15.
- `pnpm --filter api test:e2e` (`clensy_test`): 70 suites / 772 tests.
- `billing-voiding*` plus `payments.concurrency`: 23/23 on three consecutive runs.

Logs: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/m6r/`.

## M7 review record, round 2

| Field | Value |
| --- | --- |
| Decision | **Approved for merge** |
| Date | 2026-12-10 |
| Reviewer | A new, fresh, independent agent context on the most capable model (`opus`). It is not the round 1 reviewer and did not implement the change. **Not a self-review.** |
| Subject | `feat/222-invoice-voiding` @ `c62fdaa` (code head `fe3f959`). Full change set `470380ac..c62fdaa`; revision `74327c7..fe3f959`. **Approved head A = `c62fdaa`.** |
| Accepted specification / plan | as in round 1 |
| Blocking findings | None |

**Plan tasks:** Tasks 1–9 ✓, and the M6 revision ✓ (observations 1a, 1b, 3, 4, 5 and 6; observation 2 has no change). Task 10 ✓, except Step 3 (browser check), which is disclosed and not a blocker.

**The reviewer ran, on `c62fdaa`:**
- web: 72 files / 2798 tests;
- api: 94 suites / 1481 tests;
- api, web and `@clensy/web` `tsc`: clean;
- api and web lint: clean;
- client: 15/15;
- targeted e2e (`billing-voiding` + `payments.concurrency`): 23/23 on three runs;
- full e2e on `clensy_test`: 70 suites / 772 tests, 168.6 s.

**Its break runs:**
- **Barrier:** restricted to ungranted tuple locks, it times out. This shows that on PostgreSQL 16 the head waiter holds a *granted* tuple lock, which the committed matcher relies on.
- **Conflict mapping off, or active-index mapping off:** cases 4 and 6 fail.
- **Replaces-index mapping off:** all pass. Both races are refused by the active index; case 10 covers the replaces index.
- **W1, W2, W2b, W3:** each fails only its assigned case.
- **W2c** (StrictMode-unsafe ref): the committed suite still passes; only a scratch StrictMode test caught it.
- **Scratch StrictMode tests on the committed code:** 4/4 pass.

**Its non-blocking observations** (recorded, not acted on; none is a correctness or data-integrity problem):
1. The hook's `mounted` ref is StrictMode-correct (verified), but no committed test pins that.
2. The toast after an unmount relies on Apollo applying the refetched data before `await refetch()` resumes. If it does not, the message is not shown, which is the same as before the revision.
3. The barrier comment "never for a plain read or an insert" overstates. An insert whose foreign-key check waits on a `FOR UPDATE`-locked invoice also takes these locks. That case cannot happen in these tests.
4. The observation 2 rationale ("no lock an e2e test could hold") is slightly overstated. A spy barrier could reach the window, but the resolution still conforms to the spec and plan.
5. The revision's break runs were recorded only in the plan. **Done:** archived to `evidence/222/m6r/break-runs.md`.
6. The dialog's `blockedReason` text has no `aria-describedby` link and is not a live region (minor accessibility).
7. Process: the revision was treated as ordinary M6 rework on an unshipped slice, at the owner's request, followed by a fresh M7. M8 and M9 must be re-recorded against the revised head.
8. The browser check is still outstanding, including the revision's new UI states.


## M8, M9 and M10 on the revised head

Recorded 2026-12-10 against the M7 round 2 approved head `c62fdaa` (code head `fe3f959`). These supersede the earlier M8 record, which named `74327c7`.

### M8 refactoring: N/A

The revision added one dialog prop, one hook ref, one copy key, one test helper, one e2e case and comments. None of them duplicates existing code or leaves a structure worth reshaping. The one known duplication, `formatPesos` in billing, is deliberate (spec §4.1: billing imports nothing from `modules/payments`), and its comment now says so. Nothing in the M7 round 2 observations calls for a refactor. No code changed at M8.

### M9 documentation: Complete

Scope: `docs/superpowers/README.md`, `docs/features/laundry.md` and this plan. `apps/web/README.md` and `docs/development/database-migrations.md` were already updated during M6 (Tasks 2 and 9) and were rechecked unchanged.

| Change | Kind | Cause |
| --- | --- | --- |
| `docs/superpowers/README.md`: index the [invoice voiding spec](../specs/2026-12-09-invoice-voiding-design.md) under Business modules, and add Amendment #222 to the laundry invoices row | Content | Spec Accepted (M3 round 2), M7 Approved |
| `docs/features/laundry.md`: new "Voiding and replacement (#222)" section covering roles, the no-money-held rule, what a void writes, one active invoice per order, replacement linkage and the web surfaces, with links to the spec, amendment, role matrix, web README and migrations | Content | Spec §§4.3–4.10, Amendment #222 |
| This section | Content | M8–M10 records |

`docs/history/shipped-slices.md` is not updated, because the slice has not merged. It is added at closeout.

Editorial verification:
- every relative link in the two edited files resolves;
- the amendment anchor follows the file's existing `#9-amendment-39--…` form;
- the heading hierarchy is unchanged (`##` sections in the feature guide);
- the statuses (Accepted spec and amendment) match the specs' Status rows;
- terms follow the spec (`VOID`, net paid, `replacesInvoiceId`, active invoice).

No product semantics were added.

### M10 workflow validation: N/A

`git diff --name-only 470380ac..HEAD` lists no file under `docs/workflows/`, `.claude/` or `workflow.yaml`.

### Browser check (Task 10 Step 3): all six PASS

Run on 2026-12-10, under the owner's authorization, against the dev Docker stack rebuilt from this branch:
- the api, web and migrate images were built from the worktree;
- `AddInvoiceVoiding` was applied to `clensy`;
- postgres and its volume were untouched, and the data was preserved.

Two staff accounts were created through `createAdmin` as the dev owner: `check222-finance@clensy.local` (FINANCE) and `check222-analyst@clensy.local` (ANALYST). Two new orders served as fixtures. The results:
1. FINANCE: Void is disabled with the hint once ₱10.00 is held.
2. Refund, then void with a reason: the void list shows the reason and "Voided by You", and Generate returns.
3. The replacement shows "Replaces INV-…".
4. Billing: the void invoice shows "—" due, the void details and "Replaced by"; the replacement shows "Replaces".
5. A cancelled order's invoice is voided, and no Generate is offered.
6. ANALYST: no void action, and a direct `voidInvoice` call is `FORBIDDEN`.

The database and the `invoice.voided` audit events match. The results, account ids, screenshots and checksums are in `evidence/222/browser/`. No correctness, authorization or data-integrity issue was found.

### Remaining before merge

The push, the PR and the merge-preflight readiness run.

## Plan amendment 1 (M4 revision 4): spec revision 3

| Field | Value |
| --- | --- |
| Status | **Accepted** (M5 round 2), 2026-12-10. The same fresh independent reviewer re-checked M4 revision 4b and found no blockers. It carried two notes into M6: break (g) uses the explicit break, Tab handler moving focus out of the dialog, because no existing `@clensy/ui` test pins Tab containment; and the M7 record goes in a separate docs-only commit on top of the commit whose tree is `T`, which is approved head A. **M5 round 1 Returned for Revision.** Blocking: (1) Task 11's failing-first list was wrong, and characterization cases 5, 6 and 6a had no break runs; (2) no case covered the spec point 4 in-flight ordering. Both are fixed: the corrected Step 2, cases 6c and 6a, and breaks (e)–(g). Non-blocking findings 3–10 are applied: jsdom focus notes, the region identity check by `toBe`, the redundant line dropped, the browser layout and Tab checks, the matcher's `Lock` filter named, a fixed tree `T` for M7, and the Task 14 record steps. Tasks 1–10 and their records above are unchanged and remain Accepted and executed. |
| Implements | [Spec revision 3](../specs/2026-12-09-invoice-voiding-design.md), **Accepted** 2026-12-10 (M3 round 3, fresh independent reviewer): §4.10 "Blocked void dialog" and the §7 "Revision 3" tests. |
| Cause | The owner asked (2026-12-10) that the M7 round 2 observations 1, 3 and 6 (see "M7 review record, round 2") be incorporated into #222 and PR #267, with no new issue or PR, no merge, and no commit or push without separate authorization. |
| Scope guard | This amendment touches the dialog component, two web test files, one comment in one API test file, and this plan. It changes no API, schema, migration, client operation, copy key, business rule or financial rule, and no other component. |

### Task 11: Blocked void dialog accessibility (observation 6)

**Type:** `code` · **Spec:** §4.10 "Blocked void dialog"

**Files:**
- Modify: `apps/web/components/billing/invoice-void-dialog.tsx`
- Test: `apps/web/lib/invoice-void-action.render.test.tsx` (the existing dialog suite, which drives the real action, hook and dialog)

**Interfaces:**
- No prop or export changes. `InvoiceVoidDialogProps` stays as it is.
- Internal changes:
  - `blockedId = \`${prefix}-blocked\`` (from the existing `useId` prefix);
  - refs on the submit and Cancel buttons (React 19 passes `ref` through `Button`'s props).

- [ ] **Step 1: Write the failing tests.**
  1. `opening the dialog renders an empty status region, and the submit has no description from it`: there is one `[role="status"]` inside the dialog, its `textContent` is `''` and it has an `id`. The submit's `aria-describedby` is null.
  2. `after a failure whose refetch shows money held, the status region announces the hint and describes the disabled submit and Cancel`:
     - this uses the existing "money held" flow;
     - the region's text is "Refund all payments before voiding this invoice.";
     - the submit's `disabled` is true, and its `aria-describedby` equals the region's `id`;
     - Cancel is enabled, and its `aria-describedby` equals the region's `id`;
     - the region is the **same element** as on opening (capture it when the dialog opens and assert with `toBe`; comparing ids would not catch a conditional render, because `useId` is stable);
     - there is no second `role="alert"`.
  3. `when the dialog becomes blocked with focus on the submit, focus moves to Cancel`: focus the submit and submit. Resolve the failure, then render money held. `document.activeElement` is Cancel.
  4. `when the dialog becomes blocked with focus on the page body, focus moves to Cancel`: blur to `document.body` before the refetch lands. Cancel ends up focused.
  5. `when the dialog becomes blocked with focus in the reason field, focus stays there` (characterization). Focus the textarea explicitly: in jsdom `offsetParent` is null, so the Modal focuses its container on open, not the textarea.
  6. `a blocked dialog: Tab from Cancel keeps focus inside the dialog, Escape closes it, and Cancel closes it` (characterization). In jsdom, `getFocusableElements` is empty, so this asserts containment only. The real Tab order is checked in the browser (Task 14).
  6a. `the focus move happens once` (characterization of the correct implementation): after case 3, move focus to `document.body` and re-render while still blocked, with a new reason typed. Focus is not moved back to Cancel.
  6b. `the empty status region is not inside the gap container and is not hidden`: the region is not a descendant of the `gap-4` block, it has no `hidden` attribute and no `hidden` class, and it is `empty:mt-0`. jsdom computes no layout, so the browser re-check confirms the visual result.
  6c. `when the refetch shows money held while the void is still in flight, focus moves to Cancel only after it settles`. This is the spec point 4 ordering, using the existing deferred `api.settled` harness, where Apollo applies the refetched data before its promise settles:
     1. Focus the submit, submit, and resolve the void failure.
     2. Render money held while the refetch promise is pending, so `submitting` is still true and Cancel is disabled. Focus is still on the submit; it has not moved.
     3. Settle the refetch. Focus is on Cancel.
  7. `a blocked dialog unblocks when a refetch shows nothing paid`:
     - the region becomes empty;
     - the submit and Cancel lose `aria-describedby`, and the submit is enabled;
     - submitting sends the second void with the same reason.
  8. Existing cases keep passing unchanged: validation (blank, 501 and 500 code points), the dismissal guard, the server error alert, and the toasts.
- [ ] **Step 2: Run** `pnpm --filter web exec vitest run lib/invoice-void-action.render.test.tsx`. Expected: cases 1, 2, 3, 4, 6b, 6c and 7 fail; they need the region, the links or the focus move. Cases 5, 6 and 6a pass already; they are characterization tests, each pinned by a break run in Step 5.
- [ ] **Step 3: Implement.**
  - Remove the conditional `<p>`, and render the region always, as described below: `<p id={blockedId} role="status" …>{blockedReason ?? ''}</p>`.
  - The submit and Cancel both get `aria-describedby={blockedReason ? blockedId : undefined}`.
  - **Keep the empty region out of the layout without hiding it.** `display: none`, `hidden` and `empty:hidden` would take the region out of the accessibility tree, and a region that reappears is announced no more reliably than one inserted fresh. So place the region after the `flex-col gap-4` block, as a sibling of the button row, with `className="text-sm text-slate-700 mt-4 empty:mt-0"`. An empty `<p>` with no margin has zero height, and it stays in the tree.
  - **Add one effect keyed on `[blockedAndIdle]`, where `blockedAndIdle = Boolean(blockedReason) && !submitting`.** On its transition to true, it reads `document.activeElement`. If that is the submit button, `document.body` or `null`, it focuses Cancel. It runs only on that transition (spec: once), and nothing else moves focus.
- [ ] **Step 4: Run** the same file, then `pnpm --filter web test`. Expected: all pass.
- [ ] **Step 5: Break runs** (outside any commit, restored):
  - (a) make the region conditional again: cases 1 and 2 fail;
  - (b) drop the `aria-describedby` from the submit or from Cancel: case 2 fails;
  - (c) remove the focus effect: cases 3 and 4 fail;
  - (d) make the effect focus Cancel unconditionally: case 5 fails;
  - (e) re-run the focus rule on every render (an effect with no dependency list): case 6a fails;
  - (f) key the effect on `blockedReason` alone, ignoring `submitting`: case 6c fails;
  - (g) case 6: make `requestClose` return early while blocked: the Escape and Cancel assertions fail. Separately, make the Tab handler move focus out of the dialog: case 6's containment assertion fails (M5 round 2 note 1).

### Task 12: StrictMode coverage for `useVoidInvoice` (observation 1)

**Type:** `test` · **Spec:** §7 "Revision 3", StrictMode

**Files:**
- Test: `apps/web/lib/use-void-invoice.hook.test.tsx` (the real hook; only `useVoidInvoiceMutation` from `@clensy/client` is stubbed at the network boundary, as the existing cases do)

- [ ] **Step 1: Add a `render` variant that wraps the probe in `<StrictMode>`**, plus three cases:
  1. `under StrictMode, a failed void while mounted sends one request, refetches once, and shows its message inline only` (the case the break run must catch):
     - `api.voidInvoice` is called once and `api.refetch` once;
     - `latest.error` is the server message;
     - no toast is rendered (`[role="status"]` toasts have no error text).
  2. `under StrictMode, a successful void sends one request, refetches once, and shows one success toast`: the "Invoice voided." toast appears exactly once.
  3. `under StrictMode, a failure whose refetch unmounts the hook shows exactly one error toast`:
     - unmount the probe, but not the `ToastProvider`, before the refetch resolves;
     - exactly one error toast carries the server message.
- [ ] **Step 2: Run** `pnpm --filter web exec vitest run lib/use-void-invoice.hook.test.tsx`. Expected: pass. This characterizes code that is already correct, as the M7 round 2 reviewer verified.
- [ ] **Step 3: Break run W2c** (outside any commit, restored): delete `mounted.current = true;` from the hook's effect. Expected: case 1 fails, because StrictMode's simulated unmount leaves `mounted` false and the message is toasted as well. Restore, and the cases pass.

### Task 13: Lock-wait matcher comment (observation 3)

**Type:** `test` (comment only) · **Spec:** §7 "Revision 3", lock-wait matcher

**Files:**
- Modify: `apps/api/test/payments.concurrency.e2e-spec.ts`, the barrier comment that ends "never for a plain read or an insert". No code change.

- [ ] **Step 1: Rewrite the comment** so it says all of the following:
  - The matcher selects backends whose `wait_event_type` is `Lock` (the `WAIT_STATE_SQL` filter) and that hold a granted `RowShareLock` on `invoice_entity` and a `tuple` lock on an `invoice_entity` row.
  - Any backend waiting to lock an invoice row has that pair. That covers `FOR UPDATE` from `lockForPayment`, but also a foreign-key check (`FOR KEY SHARE`) from an insert into a referencing table blocked by a `FOR UPDATE` holder.
  - A plain read takes neither lock.
  - The FK-check case cannot occur in this suite. Every payment and refund writer takes the invoice's `FOR UPDATE` lock before it inserts into `payment_entity`, so its own FK check never waits.
- [ ] **Step 2: Run** `pnpm --filter api lint` and the suite (`cd apps/api && pnpm test:e2e -- payments.concurrency`). Expected: 7/7, unchanged.

### Task 14: Verification, browser re-check, records

**Type:** `docs/process`

- [ ] **Step 1: Run the CI set:**
  - `pnpm lint`;
  - api and web `tsc --noEmit`;
  - `pnpm test`;
  - `pnpm build`;
  - the full API e2e on `clensy_test` (`cd apps/api && pnpm test:e2e`, which includes the release gate).
- [ ] **Step 2: Browser re-check** (the dev stack, with the web image rebuilt from the worktree):
  - repeat scenario 2's dialog, and compare the dialog's layout on open with the screenshot `222-s2-void-dialog.png` from the previous build;
  - add scenario 7, the blocked dialog: open Void on an unpaid invoice, record a payment through the API, then submit. Check that:
    - the dialog stays open and shows the inline server error;
    - the status region has the hint, and the disabled submit and Cancel are described by it;
    - focus reaches Cancel after the in-flight state clears; record where focus went;
    - the real Tab order stays within the dialog;
    - Escape closes the dialog.
  - Record the results in `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/browser/`.
- [ ] **Step 3: Records.**
  - Set this amendment's Status to Accepted with its M5 round.
  - Append the "M6 amendment 1 execution record": break runs and actual results.
  - Re-record M8, M9 and M10 for the new head, as `657bea1` did.
- [ ] **Step 4: M7 against a fixed tree.** Commits need the owner's separate authorization, and merge preflight needs a named approved state. So stage the complete change and record `T = git write-tree` (this stages but commits nothing). Dispatch a fresh independent M7 on the complete PR (`470380ac..e8dc022`) plus the staged diff, approving tree `T`.
- [ ] **Step 5: Commit and push only on the owner's separate authorization.** Commit exactly `T` first, and verify that the commit's tree equals `T`; that commit is approved head A. The M7 record and later records go in a separate docs-only commit on top. If the tree differs, M7 is repeated (M5 round 2 note 2).

## M6 amendment 1 execution record (Tasks 11–14)

Executed 2026-12-10 on the owner's instruction to implement spec revision 3 on this branch. Nothing is committed or pushed: the owner's separate authorization is pending. The evidence is in `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/m6a1/`.

**Changed files:**
- `apps/web/components/billing/invoice-void-dialog.tsx` (Task 11);
- `apps/web/lib/invoice-void-action.render.test.tsx` (Task 11, 10 cases);
- `apps/web/lib/use-void-invoice.hook.test.tsx` (Task 12, 3 cases);
- `apps/api/test/payments.concurrency.e2e-spec.ts` (Task 13, comment only);
- `apps/web/README.md` (M9);
- this plan and the spec (revision 3).

**Deviation D6.** Task 11 Step 2 expected case 6a ("the focus move happens once") to pass before implementation. It failed, because its first assertion is case 3's focus move, which did not exist yet. Its "once" rule is still pinned by break (e). The other failing-first results matched: 1, 2, 3, 4, 6b, 6c and 7 failed, and 5 and 6 passed.

**Break runs** (each applied outside any commit and restored by file copy; `git diff` was clean on the touched non-target files; logs in `t11-breaks.log` and `t12-break.log`):

| Break | Cases that failed |
| --- | --- |
| (a) region rendered conditionally | 1, 2, 6b, 7 |
| (b1) submit `aria-describedby` dropped | 2 |
| (b2) Cancel `aria-describedby` dropped | 2 |
| (c) focus move removed | 3, 4, 6a, 6c |
| (d) Cancel focused unconditionally | 5 |
| (e) effect with no dependency list | 6a |
| (f) effect keyed on `blockedReason` only | 6c |
| (g1) `requestClose` returns early while blocked | 6 |
| (g2) `@clensy/ui` Tab handler moves focus out of the dialog | 6 |
| W2c: `mounted.current = true` removed from `useVoidInvoice` | StrictMode case 1 only ("expected 1 to be +0": the message was toasted as well) |

**Results:**
- `pnpm lint`, the api and web `tsc --noEmit`, and `pnpm build` all exit 0.
- `pnpm test`: web 2811 (2798 + 13), api 1481, `@clensy/web` 436, ui 124, validation 79, client 15.
- Full API e2e on `clensy_test` (`created=false, applied=0`): 70 suites / 772 tests, including `payments.concurrency` and the release gate.

**Browser re-check** (`browser-recheck.md`):
- **Scenario 7, the blocked dialog: PASS.**
  - On open, the region is empty at 0 px, and the dialog is 326 px high, the same as the previous build.
  - After the money lands, the hint is in the region, and the submit (disabled) and Cancel are both described by it.
  - Chromium moved focus submit → body, and then to Cancel once the void was no longer in flight.
  - Tab cycles Cancel and the reason field. Escape closes the dialog.
- **Scenario 2 on the new build: PASS.**

**Observations reported to the owner (existing behavior, not changed):**
1. Closing a blocked dialog returns focus to the disabled trigger, so focus falls to the body (`@clensy/ui` Modal).
2. After an out-of-band payment, the payments history list stays stale until reload, while the totals update. The cause is the original Task 9 refetch scope.

### M8, M9 and M10 for amendment 1

- **M8: N/A.** The dialog gained one effect, two refs and an always-rendered region; the tests follow the existing harnesses. Nothing is worth reshaping.
- **M9: Complete.** `apps/web/README.md` "Void invoices" describes the blocked dialog. This change was caused by spec revision 3 §4.10. The spec's Status and M3 rows and this plan's amendment Status are current. The links are unchanged.
- **M10: N/A.** No workflow asset changed.

## M7 review record, round 3 (complete revised PR)

| Field | Value |
| --- | --- |
| Decision | **Approved for merge** |
| Date | 2026-12-10 |
| Reviewer | A fresh independent agent on the most capable model (`opus`). It is not the round 1 or round 2 reviewer and implemented nothing. **Not a self-review.** |
| Subject | The complete PR #267: `470380ac..e8dc022` plus the staged amendment, **tree `T = 427d7dbaa1ea005f89c437c8c004952c1720e97b`**. The reviewer checked `git write-tree` = `T` before and after its review. |
| Blocking findings | None |

**Plan tasks:** Tasks 1–14 ✓.

**The reviewer ran:**
- web: 72 files / 2811 tests;
- api unit: 94 suites / 1481 tests;
- web and api `tsc`: clean;
- web and api lint: clean, with api checked in a scratch copy;
- targeted e2e (`billing-voiding` + `payments.concurrency`, `clensy_test`): 3 suites / 23 tests.

**Break runs:** it reproduced (a), (c), (d), (e), (f) and W2c, each failing its named cases, and added six breaks of its own. Only one survived: `empty:hidden` on the region (observation 1).

**Non-blocking observations:**
1. **Case 6b would pass `empty:hidden`.** The spec forbids hiding the region; only the browser check covers it. *Open.* This is a test change, so it changes the tree and needs a fresh M7.
2. **The matcher comment** says "any backend waiting to lock an invoice row". "Row-locking clause" is more precise, because a plain `UPDATE`/`DELETE` wait holds `RowExclusiveLock`. It is not wrong for this suite. *Open.* This is a test-file comment, so it needs a fresh M7.
3. **The spec's "Depends on" row called Amendment #222 "Draft".** *Fixed at M9.*
4. **The plan's amendment Status still said "Round 2 pending."** *Fixed at M9.* The task checkboxes stay unticked; that is historical, as for Tasks 1–10.
5. **After a blocked dialog closes, focus falls to the page body,** because the Modal returns focus to the now-disabled trigger. This is existing `@clensy/ui` behaviour, and spec point 4 forbids other focus moves. *Not a blocker;* proposed as a follow-up issue.
6. **After an out-of-band payment, the payments history stays stale until reload,** while the totals update. The data is correct, and the refetch scope matches spec §4.10. *Not a blocker;* proposed as a follow-up issue.
7. **The feature guide framed voiding only as "wrong terms".** *Fixed at M9* to also cover a cancelled order (D1).

**Approved head A:** the commit whose tree is `T`, once the owner authorizes committing it. This record and the M8–M10 records below form a separate docs-only commit on top of it.

### M8, M9 and M10 after M7 round 3

- **M8: N/A.** None of the round 3 observations calls for a refactor. Nothing in the approved tree is worth reshaping, and doing so would reopen M7.
- **M9: Complete.** Docs-only, outside tree `T`. Each change traces to a round 3 observation:

  | Change | Kind | Cause |
  | --- | --- | --- |
  | The spec's "Depends on" row: Amendment #222 is Accepted 2026-12-09, no longer "Draft" | Content (status) | Observation 3 |
  | Plan amendment 1 Status: "Round 2 pending." removed | Content (status) | Observation 4 |
  | `docs/features/laundry.md`: the voiding intro covers both D1 scenarios | Content (terminology) | Observation 7 |
  | This record | Content | M7 round 3 |

  Editorial check: no links changed, the heading levels are unchanged, and the statuses agree with the Status rows.
- **M10: N/A.** No workflow asset changed.


## Plan amendment 2 (M4 revision 5b): spec revision 4

| Field | Value |
| --- | --- |
| Status | **Executed** (M6), 2026-12-10; see "M6 amendment 2 execution record" below. M7 round 4 pending. **Accepted** (M5 round 2), 2026-12-10. The same fresh independent reviewer re-checked M4 revision 5b and found no blockers. Two notes for M6: the card's `onVoidSettled` wrapper stays `undefined` when the prop is `undefined`; and 16.2's refetch spy updates the rows synchronously, inside `act`. **M5 round 1 Returned for Revision.** Blocking: (1) the laundry card harness is static, so 16.2 and 16.3 need a new jsdom file and mocks; (2) 15.5 is characterization and had no break; (3) the drawer refusal case must show the payment row and Refund. All three are fixed below. Non-blocking findings 4–11 are applied: the per-invoice map, 16.3 asserting a positive, hooks before the panel's early returns, focusing the trigger in jsdom, break precision, the README step, the supersession sentence, and the keyboard close in scenario 8. |
| Implements | [Spec revision 4](../specs/2026-12-09-invoice-voiding-design.md), **Accepted** 2026-12-10 (M3 round 4): §4.10 points 6–7 ("After a void attempt") and the §7 "Revision 4" tests. |
| Cause | The owner asked (2026-12-10) that M7 round 3 observations 1, 2, 5 and 6 be resolved on #222 and PR #267 before merge. The constraints: no new issue or PR, no merge, no commit or push yet, the approved tree preserved, and the new review recorded separately. |
| Approved tree and supersession | The M7 round 3 approval was of tree `T = 427d7db`. That tree is preserved as `evidence/222/m7r3/approved-tree-T-427d7db.patch`, verified to replay to `427d7db`, and the round 3 record stays as written. M7 round 4, on the final tree `T2`, **supersedes** round 3's approval. No commit with tree `T` will exist; approved head A becomes the commit whose tree is `T2`. The index (currently `T`) is not touched until Task 18 Step 4. Break runs are applied and reverted in the working tree only, by file copy. |
| Scope guard | Production: `invoice-void-action.tsx`, `invoice-payments-panel.tsx`, `laundry-invoice-payment.tsx`, `app/app/billing/page.tsx`. Tests: `invoice-void-action.render.test.tsx`, `invoice-payments-panel.render.test.tsx`, `billing-page.render.test.tsx`, and the **new** `laundry-invoice-payment.interaction.test.tsx` (jsdom). Docs: one comment in `payments.concurrency.e2e-spec.ts`, `apps/web/README.md` and this plan. Not changed: `@clensy/ui`, hook contracts, the API, schema, client operations, copy, and business rules. |

### Task 15: Focus when the dialog closes onto a disabled trigger (observation 5, spec point 7)

**Files:**
- Modify: `apps/web/components/billing/invoice-void-action.tsx`
- Test: `apps/web/lib/invoice-void-action.render.test.tsx` (jsdom, which mounts the real action, hook, dialog and Modal)

**Interfaces:**
- No prop changes.
- Internal changes:
  - a `hintRef` on the hint `<p>`, which gets `tabIndex={-1}` and `rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400`;
  - a `wasOpen` ref;
  - one effect keyed on `[session, state]`, placed **before** the `hidden` early return. On the transition from open to closed, it focuses the hint when `state === 'disabled'`, the hint exists, and `document.activeElement` is `null` or `document.body`. React runs the Modal's unmount cleanup (its restore attempt) before this mount-phase effect.

**Test set-up note:** in jsdom, `click()` does not move focus, and the Modal records `document.activeElement` as its trigger. So each case calls `trigger.focus()` before clicking it. The backdrop is the `[role=dialog]` element's parent, as in `confirm-dialog.test.tsx`'s `clickBackdrop`.

- [ ] **Step 1: Tests.**
  - **15.1** `closing a blocked dialog with Cancel moves focus to the refund-first hint, which is not in the tab order`: `activeElement` is the hint, and its `tabindex` is `-1`.
  - **15.2** `closing a blocked dialog with Escape, or by the backdrop, moves focus to the hint`.
  - **15.2a** `the hint has a keyboard focus indicator`: its class list has a `focus-visible:ring` token.
  - **15.3** (characterization) `closing an unblocked dialog with Cancel returns focus to the enabled trigger`. This is ordinary Modal behavior.
  - **15.4** (characterization) `with the trigger disabled only by the page lock, closing moves focus to no hint`: a fake lock whose `held` flips to true while the dialog is open. There is no hint element, and `activeElement` is not a `p`.
  - **15.5** (characterization) `while the trigger is enabled, no hint is rendered and nothing outside the dialog has tabindex -1`.
- [ ] **Step 2: Run.** 15.1, 15.2 and 15.2a fail; 15.3, 15.4 and 15.5 pass.
- [ ] **Step 3: Implement** as above.
- [ ] **Step 4: Run** the file. Everything passes.
- [ ] **Step 5: Break runs:**
  - (h) the effect removed: 15.1 and 15.2 fail;
  - (i) `tabIndex={-1}` dropped: 15.1 and 15.2 fail;
  - (j) `tabIndex={0}`: 15.1 fails;
  - (j2) the `focus-visible:` ring classes dropped: 15.2a fails;
  - (k) the hint rendered whenever the trigger is disabled (lock included): 15.4 fails;
  - (k2) the hint rendered with `tabIndex={-1}` while the action is enabled: 15.5 fails;
  - (l) the `@clensy/ui` restore-to-trigger cleanup removed (consumed from source): 15.3 fails.

### Task 16: Reload the payment history after every void outcome (observation 6, spec point 6)

**Files:**
- Modify:
  - `apps/web/components/billing/invoice-payments-panel.tsx`
  - `apps/web/components/laundry/laundry-invoice-payment.tsx`
  - `apps/web/app/app/billing/page.tsx`
- Test:
  - `apps/web/lib/invoice-payments-panel.render.test.tsx`
  - **new** `apps/web/lib/laundry-invoice-payment.interaction.test.tsx` (`@vitest-environment jsdom`, `createRoot` + `act`). The existing `laundry-invoice-payment.render.test.tsx` uses `renderToStaticMarkup` in node and stays as it is.
  - `apps/web/lib/billing-page.render.test.tsx`

**Mock changes, named:**
- **New laundry file.** It mocks `@clensy/client` with:
  - `useVoidInvoiceMutation`: a deferred, as in `invoice-void-action.render.test.tsx`;
  - `useInvoicePaymentsQuery({ variables })`: returns rows from a mutable `rowsById[variables.id]`, and a `refetch` spy **kept per invoice id** (`refetchById[id]`);
  - `useAdminsQuery` and `useRecordInvoicePaymentMutation` / `useRefundInvoicePaymentMutation`, stubbed as the static file does.

  It mocks `@apollo/client`'s `useApolloClient` with a `query` stub. It renders `LaundryInvoiceCard` with an active invoice, one void invoice and `onVoidSettled`.
- **Billing harness.** `useInvoicePaymentsQuery`'s `refetch` becomes a spy, and `nodes` come from a mutable list. Both are reset in `beforeEach`. `useVoidInvoiceMutation` is already mocked; it becomes drivable if it isn't already.

**Interfaces:**
- **Panel.** `InvoicePaymentsPanelProps` gains `historyVersion?: number`.
  - A `useRef` keeps the last seen version, starting from the mount value.
  - A `useEffectEvent` wraps `history.reload`.
  - An effect on `[historyVersion]` calls it only when the version **increases** past the last seen value, then records it. *As executed (deviation D7; M7 round 4 finding 3):* the effect depends on `[historyVersion, invoiceId]`. The last seen value is kept per `invoiceId`, and a new invoice id resets it to its current version without a reload.
  - All of these sit **before** the `history.loading` and `!invoice` early returns.
- **Laundry card.**
  - `LaundryInvoiceCard` holds `versions: Record<string, number>`.
  - Its `onVoidSettled` wrapper is `() => { setVersions((v) => ({ ...v, [invoice.id]: (v[invoice.id] ?? 0) + 1 })); return onVoidSettled(); }`.
  - Every panel (in `InvoiceBody` and `VoidHistory`) gets `historyVersion={versions[id] ?? 0}`, so a void of B never changes A's value.
- **Billing drawer.** It holds a counter. The void action's `onSettled` is `() => { bump(); return refetchInvoices(); }`. The panel gets `historyVersion`, and its own `onChanged` is unchanged.

- [ ] **Step 1: Failing tests.**
  - **16.1** (panel) `a new, higher historyVersion reloads the history from the first page and drops "Load more" pages; mounting, or an unchanged or lower value, does not`.
    1. Mount with version 1 and load more (the mocked `clientQuery`).
    2. Bump to 2: `refetch` is called once with `{ id, offset: 0 }`, and the extra page's row is gone.
    3. Re-render with 2, then with 1: no further `refetch`.
  - **16.2** (laundry, new file) `after a refused void whose refetch shows a payment recorded elsewhere, the active invoice's history shows that payment and its Refund action`.
    1. Drive the void to a refusal.
    2. Before `onVoidSettled` resolves, set `rowsById[active]` to the new payment, and have its refetch apply it.
    3. The row and a Refund button render, and `refetchById[active]` was called once.
  - **16.3** (laundry, new file) `a void attempt reloads only the targeted invoice's history`: `refetchById[active]` was called once, and `refetchById[voided]` was not.
  - **16.3a** (laundry, new file) `a later void of another invoice does not reload an earlier one`.
    1. Re-render so the first invoice's panel sits in the void history.
    2. Void the new active invoice (refused).
    3. Only the new invoice's refetch is called. This pins finding 4.
  - **16.4** (billing drawer) `after a refused void whose refetch shows a payment recorded elsewhere, the drawer's history shows that payment and its Refund action`: the panel's `refetch` spy was called with `{ id, offset: 0 }`, and the payment row and Refund button render.
  - **16.5** (billing drawer) `after a successful void, the drawer's history reflects a refund recorded elsewhere`: the drawer re-renders the same invoice as `VOID`, and the refund row renders. This is the spec's success-path case with a break run. On the laundry page the success case is met by the remount, so it is not tested there for point 6.
- [ ] **Step 2: Run.** 16.1, 16.2, 16.3 (its positive assertion), 16.4 and 16.5 fail. 16.3a fails at its first void's positive assertion.
- [ ] **Step 3: Implement** as above.
- [ ] **Step 4: Run** the three files plus the static laundry file.
- [ ] **Step 5: Break runs** (working tree only, reverted by copy):
  - (m) the panel ignores `historyVersion`: 16.1, 16.2, 16.4 and 16.5 fail;
  - (n) the panel reloads on mount: 16.1 fails;
  - (n2) the panel reloads on any change, decreases included: 16.1 fails;
  - (o) the card bumps one shared counter for every panel: 16.3 and 16.3a fail;
  - (p) the drawer does not bump: 16.4 and 16.5 fail;
  - (q) `reload` in `use-invoice-payment-history.ts` keeps the extra pages: 16.1 fails, and the existing reload tests in `use-invoice-payment-history.apollo.test.tsx` are expected to fail too.

### Task 17: Layout assertion and matcher comment (observations 1 and 2)

**Files:**
- `apps/web/lib/invoice-void-action.render.test.tsx` (case 6b)
- `apps/api/test/payments.concurrency.e2e-spec.ts` (comment only)

- [ ] **Step 1: Strengthen case 6b.** No class token may match `/(^|:)(hidden|invisible)$/`, and the region has no `aria-hidden`. The existing checks stay (no `hidden` attribute, and `empty:mt-0` present).
- [ ] **Step 2: Break runs** on the dialog:
  - (r) `empty:hidden`: 6b fails;
  - (s) `sm:hidden`: 6b fails;
  - (t) `aria-hidden="true"`: 6b fails;
  - (t2) `invisible`: 6b fails.
- [ ] **Step 3: Rewrite the matcher sentence**, following spec §7 revision 4:
  - It selects lock-waiting backends that hold a granted `RowShareLock` (taken only by a row-locking clause, a foreign-key check's `FOR KEY SHARE` included) and an invoice tuple lock.
  - A plain `UPDATE` or `DELETE` takes `RowExclusiveLock`, so it is not selected unless its transaction already took a row-locking clause.

  No code change.
- [ ] **Step 4: Run** `pnpm --filter api lint` and `payments.concurrency`: 7/7.

### Task 18: README, verification, browser scenarios, records, M7

- [ ] **Step 1: M9 text in the same tree.** Update `apps/web/README.md` "Void invoices" for spec points 6 and 7: the history reload after every outcome, and focus moving to the hint when a blocked dialog closes.
- [ ] **Step 2: The CI set.**
  - `pnpm lint`;
  - api and web `tsc`;
  - `pnpm test`;
  - `pnpm build`;
  - the full API e2e on `clensy_test`.
- [ ] **Step 3: Browser.** The web image is rebuilt from the worktree. Results go to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/m6a2/`.
  - All six original scenarios, on new fixture orders;
  - scenario 7 (blocked dialog);
  - **scenario 8:** close a blocked dialog with Escape, and with Cancel activated by the **keyboard** (Enter), so that `:focus-visible` applies. Focus lands on the hint with a visible ring, and Tab moves on from it in page order.
  - **scenario 9:** a payment recorded out of band, then a refused void. The history shows the payment and its Refund action without a reload. Refund it in the UI and void: the void history shows both rows. In the billing drawer: a refund recorded out of band, then a successful void, and the drawer's history shows the refund.
- [ ] **Step 4: Stage and record `T2`.**
  - Append the "M6 amendment 2 execution record" (deviations, breaks, results) and set this amendment's Status.
  - Then stage everything: the code, tests, spec revisions 3 and 4, the plan, the M7 round 3 record, and the M9 fixes from round 3.
  - Record `T2 = git write-tree`.
  - Dispatch a fresh independent M7 (round 4) on `470380ac..e8dc022` plus the staged diff, approving `T2`.
  - Its record and the re-recorded M8–M10 stay **unstaged**, for the docs-only commit.
- [ ] **Step 5: Commit and push only on separate owner authorization.**
  - Commit exactly `T2`, and verify that `HEAD^{tree}` = `T2`. This is approved head A.
  - Then commit the M7 round 4 record and M8–M10 as a docs-only commit.

### M6 amendment 2 execution record

Executed 2026-12-10 in the slice worktree, on top of the index holding the approved tree `T = 427d7db` (not touched until Task 18 Step 4). Evidence: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/222/m6a2/`.

**Changes**
- `invoice-void-action.tsx`: the hint gets `ref`, `tabIndex={-1}` and `rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400`. One effect on `[session, state]` runs before the `hidden` return and focuses the hint on the open → closed transition when `state === 'disabled'` and focus is on the body or null.
- `invoice-payments-panel.tsx`: `historyVersion?: number`. A `seen` ref holds `{ invoiceId, version }`. An effect on `[historyVersion, invoiceId]` resets the baseline when the invoice changes, and otherwise reloads once per increase through a `useEffectEvent`. It sits before the early returns.
- `laundry-invoice-payment.tsx`: `LaundryInvoiceCard` keeps `historyVersions: Record<string, number>` and wraps `onVoidSettled`. The wrapper stays `undefined` when the prop is `undefined`, as M5's note asked. Each panel in `InvoiceBody` and `VoidHistory` gets `historyVersions[id] ?? 0`.
- `app/app/billing/page.tsx`: the drawer keeps a counter; the void action's `onSettled` is `settleVoid` (bump, then `refetchInvoices`), and the panel gets `historyVersion`.
- Case 6b strengthened. The matcher comment rewritten (spec §7 revision 4). README "Void invoices" updated (Task 18 Step 1).

**Tests added (13):**
- Task 15: 6 cases in `invoice-void-action.render.test.tsx`.
- Task 16, 7 cases:
  - panel: 16.1, plus 16.1b from deviation D7;
  - laundry: 16.2, 16.3, 16.3a in the new `laundry-invoice-payment.interaction.test.tsx`;
  - drawer: 16.4, 16.5.
- Web: 2811 → 2824.

**Failing-first**
- Task 15: 15.1, 15.2 and 15.2a failed (focus on `<body>`; no ring class); 15.3, 15.4 and 15.5 passed.
- 16.1 failed (`refetch` called 0 times).
- 16.2, 16.3 and 16.3a all failed against the T card (`t16-card-failing-first.log`).
- 16.4 and 16.5 failed against the T drawer (`t16-drawer-failing-first.log`).
- Task 17: 6b's strengthened assertions pass on the current dialog, and fail under breaks (r)–(t2).

**Break runs** (working tree only, each restored by file copy and verified with `cmp`):
- `t15-breaks.log`:
  - (h) fails 15.1 and 15.2; (i) fails 15.1 and 15.2; (j) fails 15.1; (j2) fails 15.2a;
  - (k) fails 15.4, after deviation D10; (k3), added, fails 15.4;
  - (k2) fails 15.5;
  - (l), the `@clensy/ui` restore removed, fails 15.3.
- `t17-breaks.log`: (r) `empty:hidden`, (s) `sm:hidden`, (t2) `invisible` and (t) `aria-hidden` each fail 6b only.
- `t16-breaks.log`:
  - (m) fails 16.1, 16.1b, 16.2, 16.3, 16.3a, 16.4 and 16.5;
  - (n) fails the same seven. A reload on mount adds a `refetch` call, so every count-based case fails, not only 16.1;
  - (n2) fails 16.1;
  - (n3), the baseline not reset on an invoice change, fails 16.1b and 16.3a;
  - (o) fails 16.3 and 16.3a;
  - (p) fails 16.4 and 16.5;
  - (q) fails 16.1, 16.2, 16.4, 16.5 and the existing `use-invoice-payment-history.apollo` reload case (expected). 16.2, 16.4 and 16.5 also fail because their mocked `refetch` changes rows without a render of its own, so the reload's own state update is what renders them.

**Deviations**
- **D7, a defect found by 16.3a.** The laundry card keeps its active panel mounted when a replacement becomes active. So a single "last seen version" carried the voided invoice's count over to the replacement, and the replacement's first void did not reload. Fix: the baseline is keyed by `invoiceId` and resets, without a reload, when the invoice changes. Added test 16.1b ("when the invoice changes, the new invoice starts from its current version") and break (n3). Spec point 6 is unchanged; this is how it is met.
- **D8, order of work.** The card wiring (Task 16) was written before its tests. Failing-first was shown by reverse-applying that diff to the T version and running the new tests (all three failed), then re-applying it.
- **D9, 16.5's fixture.** A paid invoice cannot be voided (refund-first), so the plan's "refund recorded elsewhere" success case uses a stale unpaid view: a payment and its refund both recorded elsewhere. The drawer's `useInvoiceQuery` mock does not re-render on `refetch`. So instead of "Voided by", 16.5 asserts the history rows, "Refund of", and the drawer and list refetches. The drawer showing the void details is already pinned by the existing drawer tests.
- **D10, 15.4 strengthened.** Break (k) first passed 15.4, because the lock-only case left focus on the body. 15.4 now also asserts that the refund-first text is absent and that nothing has `tabindex="-1"`. (k), and the added (k3), fail it.

**Verification** (`summary.txt`):
- `pnpm lint` 0; api and web `tsc` 0; `pnpm build` 0.
- `pnpm test` 0: web 2824, api 1481, @clensy/web 436, ui 124, validation 79, client 15.
- Full API e2e on `clensy_test` 0: 70 suites / 772 tests, 156.5 s.

**Browser** (`browser.md`): scenarios 1–6 and 7–9 PASS on new fixture orders (`INV-2026-000490`–`000493`).
- Escape and keyboard Cancel both put focus on the hint with a visible `focus-visible` ring.
- Out-of-band rows appear without a reload on the laundry page (refusal) and in the drawer (success).
- No correctness, authorization or data-integrity issue was found.

## M7 review record, round 4 (complete PR, plan amendment 2)

| Field | Value |
| --- | --- |
| Decision | **Approved**, 2026-12-10. |
| Approved tree | **`T2 = 4f9787684cf91a86ee02d1b809e645838f1e16d6`**. The reviewer confirmed it with `git write-tree` before and after its break runs; the working tree equalled the index. It **supersedes** round 3's approval of `T = 427d7db`, which is preserved only as `evidence/222/m7r3/approved-tree-T-427d7db.patch`. Approved head A is the commit whose tree is `T2`. |
| Reviewer | A fresh, independent agent on the most capable model. It implemented none of this slice and had not reviewed it before. Not a self-review. |
| Subject | The merge base `470380ac`, the PR head `e8dc022`, and the staged delta: spec revisions 3 and 4, plan amendments 1 and 2, and their code, tests and docs. |
| Owner constraints | `@clensy/ui` unchanged (`git diff 470380ac -- packages/ui` empty). No unrelated refactoring. No assertion weakened: 6b's class check rejects strictly more. No conflict with D1–D10, §5.1 or Amendment #222. |
| Commands | `apps/web`: vitest 73 files / 2824 tests passed; `eslint .` 0; `tsc --noEmit` 0. Break runs (h), (n3) and (p) reproduced together: exactly 15.1, 15.2, 16.1b, 16.3a, 16.4 and 16.5 failed; files restored and T2 re-verified. Evidence manifests `m6a2` and `m7r3` verified. API e2e and build taken from `m6a2/summary.txt`, not re-run. |

**Findings (all non-blocking; none requires a change):**
1. On a successful void on the laundry page, the active panel reloads once before it remounts into the void history, which fetches again. That is one redundant read-only request. It matches point 6 ("every outcome").
2. 16.2's `₱100.00` text check alone would not prove the row, because the figures show ₱100.00 too. Its `refundButtons()` length of 1 does prove it.
3. The panel effect depends on `[historyVersion, invoiceId]`, not on `[historyVersion]` as Task 16 "Interfaces" said. Deviation D7 records this, and break (n3) pins it.

### M8, M9 and M10 after M7 round 4

- **M8 Refactor: N/A.** The approved delta is small, and the review found no duplication or structural problem. A refactor now would change the approved tree for no behavioral gain.
- **M9 Documentation: Complete.** The README "Void invoices" text, spec revisions 3 and 4, plan amendment 2 with its M6 record, and `docs/features/laundry.md` are inside `T2`, and the reviewer checked them for accuracy. This record and the M7 round 4 record go in the docs-only commit on top of A.
- **M10 Workflow validation: N/A.** No workflow asset (`docs/workflows/**`, `.claude/**`, `workflow.yaml`) changed. One note for the retrospective: a test written after its implementation (D8) was caught and evidenced by reverting the change.

**Gates for plan amendment 2:**

| Gate | Outcome |
| --- | --- |
| M3 round 4 | Accepted |
| M5 rounds 1 and 2 | Returned for Revision, then Accepted |
| M6 | Executed |
| M7 round 4 | Approved, `T2` |
| M8 | N/A |
| M9 | Complete |
| M10 | N/A |

**Next:** the commit and push wait for separate owner authorization (Task 18 Step 5).

### Resolution of the M7 round 4 findings

The owner asked on 2026-12-10 that these be resolved before the commit. All three are within plan amendment 2. No production code changed, and no spec requirement or plan task was added or removed.

| # | Finding | Resolution |
| --- | --- | --- |
| 1 | On a successful void on the laundry page, the active panel reloads once before it remounts into the void history. | **No code change, by decision.** Removing the request needs the void's outcome at the host. `onSettled` carries none (decision h), so the `useVoidInvoice` contract would change, and success would be treated differently from refusal. Spec revision 4 point 6 requires a reload after every outcome, and M3 round 4 (finding 2) accepted that the laundry success case is met by the remount. The cost is one read-only, `network-only` query per successful void. |
| 2 | 16.2's `₱100.00` text check would also pass on the figures alone. | **Strengthened** (`laundry-invoice-payment.interaction.test.tsx`). Exactly one history row exists, it contains `₱100.00` and "Staff member", and it holds the only Refund button. Break (u), where the refetch updates the figures but returns no row, fails the new assertions at "rows length 1". A control run shows the old text check alone passes under (u). Evidence: `evidence/222/m6a3/f2-breaks.log`. |
| 3 | Task 16 "Interfaces" said the effect depends on `[historyVersion]`. | **Plan text corrected** in Task 16 "Interfaces" with an "As executed" note pointing to deviation D7. |

**Checks after the change:**
- the file passes (3/3);
- the full web suite, lint and tsc are recorded below.

The M7 round 4 record and its M8–M10 above go into the new staged tree, which a fresh M7 round 5 reviews.

## M7 review record, round 5 (resolution of the round 4 findings)

| Field | Value |
| --- | --- |
| Decision | **Approved**, 2026-12-10. |
| Approved tree | **`T3 = 2117ac56ea496a72809353cd85f1cb95a381feec`**. The reviewer confirmed it with `git write-tree` before and after its break runs; the working tree equalled the index. |
| Supersession | `T = 427d7db` (round 3) → `T2 = 4f97876` (round 4) → **`T3 = 2117ac5` (round 5)**. Each tree supersedes the one before. T and T2 are preserved only as evidence patches (`m7r3/`, `m7r4/`); `m6a3/T2-to-T3.patch` holds the round 5 delta. **Approved head A is the commit whose tree is `T3`.** This record and the M8–M10 below are not in T3. They go in a docs-only commit on top of A, so T3 is not superseded again. |
| Reviewer | A fresh, independent agent on the most capable model. It implemented none of this slice and had not reviewed it before. Not a self-review. |
| Scope | `git diff --name-only 4f97876 2117ac5` lists only `apps/web/lib/laundry-invoice-payment.interaction.test.tsx` and this plan. The rest of `470380ac..T3` is identical to T2. No production code changed. No assertion was weakened. No new behavior. |
| Checks | Finding 2's strengthened 16.2 pins the history row. Break (u) was reproduced: it fails at "rows length 1". The control run was reproduced: the old text-only check passes under (u). Finding 1's "no code change, by decision" is sound: spec §4.10 point 6, §7, M3 round 4 finding 2 and decision h all apply. Finding 3's correction matches `invoice-payments-panel.tsx`. |
| Commands | `apps/web`: vitest 73 files / 2824 tests passed; `eslint .` 0; `tsc --noEmit` 0. `m6a3/SHA256SUMS` verified. API e2e and build not re-run: the delta changes no API or production code. Their last results are in `m6a2/summary.txt` (70 suites / 772 tests; build 0). |

**Findings (all non-blocking, all in the plan's records; corrected here because T3 is immutable):**
1. The round 4 M9 bullet says the round 4 record goes "in the docs-only commit on top of A". It was in fact staged into T3, as "Resolution of the M7 round 4 findings" says. **Correction:** the round 4 record and its M8–M10 are part of T3. Only this round 5 record and the M8–M10 below are in the docs-only commit.
2. The round 4 record says "Approved head A is the commit whose tree is `T2`", and its gates table shows "M7 round 4 Approved, `T2`". **Correction:** both are superseded by the chain above. A is the commit whose tree is T3.
3. "Resolution of the M7 round 4 findings" says the web suite, lint and tsc results are "recorded below", but none follow. **Correction:** before staging T3, `evidence/222/m6a3/summary.txt` recorded exit 0 for web vitest, eslint, tsc and the repository-wide `pnpm lint` (2824 tests, in `web-test.log`). Round 5 reproduced vitest, eslint and tsc as listed above.

### M8, M9 and M10 after M7 round 5

- **M8 Refactor: N/A.** The round 5 delta is one test assertion and plan text. There is nothing to refactor.
- **M9 Documentation: Complete.** This record corrects the three record inconsistencies. No user-facing or README text changed in round 5.
- **M10 Workflow validation: N/A.** No workflow asset changed.

**Gates for plan amendment 2 (final):**

| Gate | Outcome |
| --- | --- |
| M3 round 4 | Accepted |
| M5 rounds 1 and 2 | Returned, then Accepted |
| M6 | Executed (plus the round 4 findings resolution) |
| M7 round 4 | Approved `T2`, superseded |
| **M7 round 5** | **Approved `T3`** |
| M8 | N/A |
| M9 | Complete |
| M10 | N/A |

**Next:** commit exactly T3 as approved head A and verify `HEAD^{tree}`. Then commit this record as the docs-only commit and push to PR #267. Both wait for separate owner authorization. After that come CI and the merge-preflight readiness run. Merge only on an explicit owner request.

## Slice retrospective (resolution of the retrospective notes)

Recorded 2026-12-10 at the owner's request, after M7 round 5 approved `T3` (head A `db15f27`). This section is docs-only. No code, test, spec requirement or plan task changes, and the approved tree is untouched.

**Review: self-review** (CLAUDE.md "M7 code review: who reviews": a docs-only change may be self-reviewed, labelled as such). The reviewer is the M6 implementer. The check: every statement below matches the M6 amendment 2 execution record, the M7 round 4 and round 5 records, and the evidence in `evidence/222/m6a2/`, `m6a3/` and `m7r5/`.

### R1. A test written after its implementation (deviation D8)

- **What happened.** In Task 16 the laundry card's per-invoice version wiring was written before tests 16.2, 16.3 and 16.3a. The plan's Step 1 ("Failing tests") and Step 2 ("Run: … fail") came after Step 3 in practice.
- **Detection.** The implementer saw it while writing the tests. Failing-first was then shown by reverse-applying the card diff to its `T` version: all three new tests failed (`m6a2/t16-card-failing-first.log`). The diff was re-applied, and D8 was recorded in the M6 record. M7 round 4 reviewed D8 and accepted it.
- **Impact.** None on the shipped behavior: the tests failed against the old code and pass against the new, and break runs (m), (n), (n3) and (o) pin them. The cost is process: the tests were not allowed to shape the design. One defect was still caught by a test (D7: the panel baseline was not keyed by invoice). The tests did their job even though they came second.
- **Cause.** The task touched three production files and three test files. The card wiring looked mechanical next to the panel change, so the implementer worked in file order rather than step order.
- **Resolution, applied from now on in this project's M6 work:**
  1. For each plan task, run and save the failing-first output, to the evidence directory, before the first production edit of that task.
  2. When a task spans several production files, take the test-first cycle one file at a time.
  3. If an implementation is found to have come first, revert it to show failing-first, as was done here, and record a deviation. Never skip the evidence.

  The workflow already requires all three (`docs/workflows/`, M6). They are restated as practice, not as new policy, and no workflow asset changes.

### R2. Inconsistent record placement across review rounds (M7 round 5 findings 1–3)

- **What happened.** The M7 round 4 record said it would go "in the docs-only commit on top of A". Its findings were then resolved, so it went into the next staged tree `T3`. The supersession chain and one "recorded below" pointer were not written down. M7 round 5 found all three, and its record corrects them.
- **Cause.** Each record stated its own placement when it was written, before the next round's outcome was known.
- **Resolution, applied from now on:**
  - A review record states its placement only once its round is final, that is, when no further code change follows.
  - Every tree supersession is written as an explicit chain (`T → T2 → T3`) at the time it happens.
  - The final placement is: the approved tree is committed exactly, and the last review record and M8–M10 go in one docs-only commit on top of it. That is the placement used for `db15f27` and `d850b10`.

### R3. Fixture and harness lessons (D9, D10)

- **16.5 (D9).** The first fixture tried to void a paid invoice, which the refund-first rule forbids. **Practice:** when a test drives a guarded action, check the guard's preconditions against the fixture before writing the assertions.
- **15.4 (D10).** The test passed under break (k), because jsdom left focus on the body either way. **Practice:** a characterization test of a "no focus move" case must also assert the absent element and the absent attribute, not only where focus is. Break-run every characterization test.

No open retrospective items remain for #222.
