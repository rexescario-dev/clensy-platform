# Laundry Promotions & Discounts — Implementation Plan (M4, #40)

- **Status:** **Accepted**, 2026-12-26 (M5 round 2, on revision 2). Revision 3 records the acceptance and applies the round 2 notes; see "M5 record". M6 was authorized by the owner on 2026-12-26 (local commits included; no push, PR, merge or destructive closeout); see "M6 record".
- **Tracking:** #40. **Branch and worktree:** `feat/40-promotions`, from `main` at `d808d95`, in `.worktrees/40`.
- **Implements:** `docs/superpowers/specs/2026-12-26-laundry-promotions-design.md`, Accepted, revision 3, committed locally in `df20287`, SHA-256 `e13f67a4cb4cdaec656194670eee720e424696deb266469303bbd8a28f5ef58c`. The owner confirmed all ten §5.1 calls on 2026-12-26, unchanged. "§" means this spec. **If this plan and the spec disagree, the spec wins** and the plan is revised.
- **Relies on, unchanged:** the Accepted specifications in that spec's "Depends on" row.
- **Authorization boundary:** the owner accepted this plan and authorized M6 on 2026-12-26: Tasks 0–12, with local commits. Not authorized: push, PR, merge, deployment, external writes, database deletion or other destructive closeout.
- **Repository home:** this file. It is a copy of revision 3 of the M5-accepted draft (SHA-256 `993cebc1d1d8522ee219ccbe6e304069355fdca171068a4610d10d79102989dd`). Only this header and the records appended below differ from that draft.
- **Pre-validation:** none claimed. The code was read at `d808d95`; no command in this plan was run.

## Goal

Build `modules/promotions` as the spec defines it. That covers promotion management, applying and removing a promotion on a laundry order with concurrency-safe limits, and invoice generation copying the applied discount. It also covers the GraphQL surface with its guards, the `/app/promotions` page, and the Promotion section of the order page.

## Constraints

**SHALL**
- Use the order's `totalMinorUnits` as the discount base and the minimum-amount figure; never a fee (D1, §4.4, §4.6).
- Apply and remove only on a changeable order: billable, with no active invoice (D2, §3, §4.6 rules 4–5, §4.7).
- Lower `redemptionCount` only on removal (D3, §4.7). Cancellation, rejection, loss, damage, refund and voiding touch no promotion row.
- Round percentages half up with `floor((B × P + 5000) / 10000)`, and cap fixed amounts with `min(V, B)` (D4, §4.4).
- Run the 15 rules in §4.6 order and the four remove checks in §4.7 order, with one outcome per refusal.
- Take the order row lock, then the promotion row lock, on every path. Read apply time after both locks (§4.5, §4.7).
- Change `redemptionCount` only in the transaction that inserts or removes an applied promotion. Never compute it on read, and never save it from a management write (P1, §4.3, §4.7).
- Never change an applied promotion's snapshot fields after insertion (A1).
- Carry every refusal reason as #272 §5.2 requires (`badRequestWithReason`), plus `PROMOTION_CODE_TAKEN` on a 409 (§4.10).
- Write one audit event per successful write, with the §4.11 entity and metadata.
- Scope every read and write by the caller's tenant. Never expose `tenantId` in GraphQL.
- Enter and show dates in Asia/Manila (§4.12).

**SHALL NOT**
- Add a unique constraint or index that allows one in-effect applied promotion per order (A2).
- Add a foreign key from `AppliedPromotion.promotionId` or `Invoice.appliedPromotionId` (§4.2, §4.8).
- Re-check eligibility at invoice generation (call 9). Add a discount invoice line. Change `LaundryOrder` or its lines.
- Import `modules/loyalty` from promotions (#41 §4.5). Import promotions from laundry, logistics, payments, customers or catalog.
- Add deletion, stacking, automatic promotions, percentage caps, segment rules or a cron job (§2, §8).
- Change payment, refund, void, logistics or loyalty behavior.

## Verified while planning

- `Invoice.discountMinorUnits` exists and is always 0. `computeInvoiceTotals` already guards `0 ≤ discount ≤ subtotal` (`billing/domain/invoice-totals.ts`).
- Generation runs entirely inside its transaction. It takes `LaundryOrdersService.lockOrderForInvoicing` (`pessimistic_write`, `laundry-orders.service.ts:132`). `InvoicesService.hasActiveInvoice(manager, orderId, tenantId)` already exists for logistics.
- Billable means `EXCLUDED_STATUSES` in `invoices.service.ts:63–70` plus `totalMinorUnits !== null` (`:386–399`). It is private to the service today.
- `lockOrderForInvoicing` returns no `weightGrams`. Rule 11 needs it, so laundry needs a new narrow projection.
- One base-service line per order: `quote` writes the base line first, and a CHECK keeps `serviceId` XOR `addOnId`.
- The logistics precedent breaks the billing↔feature cycle with a core module. `BillingModule` imports `LogisticsCoreModule`, and `LogisticsModule` imports billing (`billing.module.ts:30–44`, `logistics.module.ts`).
- Composite tenant targets exist for the new FKs: `uq_service_id_tenant`, `uq_laundry_order_id_tenant`, `uq_customer_id_tenant`, `uq_admin_user_id_tenant`.
- The latest migration is `1791216000000-CreateLaundryLogistics`. #41 added none.
- `badRequestWithReason` (`platform/errors/bad-request-with-reason.ts`) and `isPostgresUniqueViolation` (`platform/database`) exist.
- Ordered lock helpers exist in `test/helpers/row-lock-holder.ts`: `holdLaundryOrderRowLock`, `holdInvoiceRowLock` and `waitForLockWaiters`.
- Catalog reads use a nestjs-query `ReadResolver` for the list with `tenantReadAuthorizer`, and a custom single read (`service-read.resolver.ts`, `service.type.ts`).
- There is no clock abstraction in the API. Each service reads `new Date()`.
- Web: the nav is `apps/web/lib/nav-groups.ts` with a matrix in `nav-groups.test.ts`. The order page sections are `LAUNDRY_ORDER_SECTIONS` in `apps/web/lib/laundry-order-page.ts`. `apps/web/lib/manila-time.ts` has the Manila helpers. The billing drawer shows "Discount" as a hard-coded English label (`apps/web/app/app/billing/page.tsx:259`).
- Pinned counts that change:
  - the root-operation schema count of 78 (`root-operation-authorization.e2e-spec.ts:55`) rises by 10, to 88;
  - the inventory comment's 26 queries and 49 mutations become 30 and 55;
  - the release gate's `matrixKeys` count of 80 (`two-tenant-release-gate.e2e-spec.ts:147`) becomes 90.
- Guard suites that react to new tables and entities, and when:
  - e2e global setup runs every migration, and `tenant-snapshot.ts:51` counts every table with a `tenantId` column. So the release gate's Fixture test (`two-tenant-release-gate.e2e-spec.ts:201`) fails as soon as the migration exists, unless the world has rows in both new tables.
  - `tenant-read-authorizers.e2e-spec.ts` "accounts for every tenant-owned entity" fails as soon as a registered entity is neither read through a resolver nor listed in `CUSTOM_SURFACE_ENTITIES`.
- `paginated-collections-allowlist.e2e-spec.ts:134` (`GENERATED_RELATION = /^(add|set|remove)[A-Z].+(To|On|From)[A-Z]/`) asserts that no mutation name matches it. `removePromotionFromLaundryOrder`, a name the spec fixes (§4.9), matches. `ROOT_CONNECTIONS` in the same file lists each root connection.
- Only `admins.service.e2e-spec.ts:91` and `admins.service.disable-concurrency.e2e-spec.ts:83` truncate `admin_user_entity` without CASCADE. The other TRUNCATE lists use CASCADE.
- `invoices.service.spec.ts:580` and `:600` pin generation's two eligibility messages, "not priced" and "in status X".
- `laundry-invoice-payment.tsx` shows no subtotal or discount today.

## Planning decisions for M5 to confirm

- **P1. Module wiring.**
  - `PromotionsCoreModule` registers both entities and exports `AppliedDiscountReader`. It imports nothing from billing or laundry.
  - `BillingModule` imports `PromotionsCoreModule`.
  - `PromotionsModule` imports `PromotionsCoreModule`, `LaundryModule`, `BillingModule`, `CatalogModule` and `AuditModule`. It provides the services and resolvers, and `AppModule` imports it.
  - Edges: Billing→Core, Promotions→{Core, Laundry, Billing, Catalog}. The graph is acyclic, with no `forwardRef`. A module-graph unit spec pins this, as logistics does.
- **P2. Billable rule shared.** `EXCLUDED_STATUSES` and the null-total check move into a pure billing domain function, `orderBillability(status, totalMinorUnits)`. It returns `BILLABLE`, `NOT_PRICED` or `EXCLUDED_STATUS`, checking the null total first. Generation maps the two refusals to its existing two messages, unchanged. Promotions treats either refusal as not billable. So "billable" is defined once (§3), and generation's behavior and messages are unchanged (C1).
- **P3. Laundry narrow reads.**
  - `lockOrderForPromotion(manager, orderId, tenantId)` locks by `{ id, tenantId }`. A missing order is `NotFoundException`.
  - `getOrderForPromotion(orderId, tenantId)` is the same read without a lock, for the selection list.
  - Both return `{ id, tenantId, customerId, status, totalMinorUnits, weightGrams, baseServiceId }`. The type is defined in laundry and names no promotion concept.
- **P4. Applied discount read for billing.** `AppliedDiscountReader.findForInvoicing(manager, laundryOrderId, tenantId)` returns `{ appliedPromotionId, discountMinorUnits, description } | null`. `description` is `name` or `name (CODE)`. Generation calls it after `lockOrderForInvoicing` and the active-invoice check, then passes the discount to `computeInvoiceTotals`. The invoice ceiling checks are unchanged (§4.8).
- **P5. Eligibility as data.**
  - `domain/promotion-eligibility.ts` holds an ordered array of 15 rule functions over a read-only context. It returns `{ ok: true, discountMinorUnits } | { ok: false, outcome }`, where `outcome` is a reason or `NOT_FOUND`.
  - The service builds the context under the locks; the rules do no I/O.
  - The selection query runs the same array over an unlocked context, with a code-less, by-selection request.
- **P6. Apply transaction.** Inside `dataSource.transaction` and `runAuditInTransaction`, in this order:
  - lock the order (rule 1);
  - find and lock the promotion in one statement, by id or by `… WHERE "tenantId" = $1 AND "code" = $2 FOR UPDATE`. `$2` is the input normalized in the application by the same function that normalizes stored codes (trim, upper-case). The apply input's code is not checked against the §4.1 code format, so an unknown code of any shape within the P10 length limit is `PROMOTION_CODE_UNKNOWN` (rule 2), not a validation error;
  - read apply time;
  - read `hasActiveInvoice`, the in-effect applied row for the order, and the customer's use count;
  - evaluate the rules;
  - insert the applied promotion;
  - `UPDATE … SET "redemptionCount" = "redemptionCount" + 1`;
  - write the audit event.

  A promotion that is not found makes the evaluation return rule 2's outcome. Rule 1 has already passed by then.
- **P7. Remove transaction.** Lock the order, check billable, check for an active invoice, then find the in-effect row and lock it. Lock the promotion by the row's `promotionId`, set `removedAt` and `removedBy`, decrement the count, and audit. The applied-row lock sits between the order and promotion locks. This is not a lock-order change: every access to an order's applied rows happens under that order's lock.
- **P8. Management writes.** Each runs in a transaction that reads the promotion `FOR UPDATE` by `{ id, tenantId }`. It merges the input, validates the combined result, and updates only the changed columns, never `redemptionCount`.
  - A code conflict is caught by constraint name and becomes a 409 with `PROMOTION_CODE_TAKEN`.
  - `serviceId` is checked through catalog's existing tenant-scoped service read; a missing service is a 400 with `PROMOTION_SERVICE_UNKNOWN`.
  - A no-op deactivate, reactivate or update returns the row and writes no audit event.
- **P9. Migration `1791302400000-CreatePromotions`.**
  - Enums `promotion_discount_type_enum` and `promotion_status_enum`.
  - `promotion_entity`, with `uq_promotion_id_tenant`. Code uniqueness is a partial unique index, `uq_promotion_tenant_code` on (`tenantId`, `code`) where `code` is not null. `ck_promotion_code_upper` checks `code = upper(code)` and the allowed characters. There are CHECKs on the value per type, the counts (≥ 0, limits ≥ 1) and `endsAt > startsAt`. `fk_promotion_tenant`, and `fk_promotion_service_tenant` on (`serviceId`, `tenantId`) to service.
  - `applied_promotion_entity`, with `fk_applied_promotion_tenant` and `fk_applied_promotion_order_tenant`. `fk_applied_promotion_customer_tenant` targets `customer_entity` (`uq_customer_id_tenant`). `fk_applied_promotion_applied_by_tenant` and `fk_applied_promotion_removed_by_tenant` target `admin_user_entity` (`uq_admin_user_id_tenant`). `ck_applied_promotion_discount` checks `0 ≤ discount ≤ base`, and `ck_applied_promotion_removed` checks that `removedAt` and `removedBy` are both null or both set.
  - Plain indexes: (`tenantId`, `laundryOrderId`), and (`tenantId`, `promotionId`, `customerId`) where `removedAt` is null. No unique index per order (A2), and no FK on `promotionId`.
  - `invoice_entity` gains `discountDescription varchar(140) NULL` and `appliedPromotionId uuid NULL`, with no FK. 140 fits a name of 100, a code of 32 and " ()".
  - All FKs are `ON DELETE RESTRICT`. `down()` refuses while any promotion, any applied promotion, or any invoice with a non-zero discount exists. Otherwise it drops everything it created.
- **P10. GraphQL.**
  - `PromotionType` uses a nestjs-query `ReadResolver` for `promotions`, with `tenantReadAuthorizer`. Name, code and `status` are filterable. Sorts are name, `startsAt` and `createdAt`; the default is `createdAt DESC, id ASC`.
  - `promotion(id)` is a custom read. `derivedState` is a field resolver on the server clock.
  - `AppliedPromotionType` carries the snapshot fields, `laundryOrderId`, `promotionId`, `appliedAt` and `removedAt`.
  - `InvoiceType` gains `discountDescription` and `appliedPromotionId`.
  - Inputs use class-validator for the §4.1 field limits. `ApplyPromotionToLaundryOrderInput` takes exactly one of `code` or `promotionId`; both or neither is a 400 validation error. `code`, when given, is 1–64 characters after trimming, with no format check (P6). An empty, whitespace-only or longer code is the existing validation 400, and does not count as provided.
  - Mutations return the written `Promotion` or `AppliedPromotion`. Remove returns the removed `AppliedPromotion`.
- **P11. Refusal messages.**
  - Reasons are constants in `promotions/domain/promotion-refusal-reasons.ts`, each with one fixed English message, for example `PROMOTION_ENDED` with "This promotion has ended".
  - The web keeps a commented copy of the reason strings, the #272 R4 precedent, in `packages/web/src/promotions/promotion-refusal-reasons.ts`, and maps each reason to a message key.
- **P12. Audit.** `entityType` is `promotion` or `applied_promotion`, following the existing `laundry_logistics` convention. Dates are ISO strings in the metadata.
- **P13. Web structure.**
  - Pure rules go in `packages/web/src/promotions/`:
    - derived-state labels and tones;
    - the discount label ("10%", "₱100.00 off");
    - percent text to basis points and back, by string arithmetic with no floats, up to two decimals and 0.01–100;
    - `canManagePromotions(role)` and `canApplyPromotions(role)`;
    - order total after discount;
    - the reason-to-message map.
  - Copy goes in a new `promotions` message namespace.
  - The page is `apps/web/app/app/promotions/page.tsx`, with components in `apps/web/components/promotions/`.
  - A new nav item `/app/promotions` goes in the Catalog group, with all six view roles, and the `nav-groups.test.ts` matrix is updated.
  - The order page gets a `promotion` section after `price` in `LAUNDRY_ORDER_SECTIONS`, shown once the order is priced. The mutation-lock owner gains `'promotion'`.
  - The invoice views (the billing drawer and the order page's invoice panel) show the discount through messages, with `discountDescription`. The hard-coded "Discount" label is replaced by a message key, since that line is touched anyway.
- **P14. Clock.** No new abstraction. Boundary behavior is unit-tested on the pure rules with explicit instants (§7). E2e tests use promotions dated clearly in the past or future.

## Open uncertainties

- Revision 1's U1 and U2 are resolved. U1: both new tables count in the snapshot, so the world fixtures come with the migration (Task 4). U2: the order page's invoice panel shows no discount today, and gains the discount row only above 0 (W7).
- No missing product rule was found. If M6 finds one, it stops and the spec returns to M2/M3.

## Files

**API, new**
- `apps/api/src/modules/promotions/domain/`: `promotion.ts`, `applied-promotion.ts`, `promotion-discount-type.ts`, `promotion-status.ts`, `promotion-derived-state.ts`, `promotion-discount.ts`, `promotion-eligibility.ts`, `promotion-refusal-reasons.ts`, `promotion-fields.ts` (normalize and validate per §4.1)
- `.../infrastructure/persistence/{promotion.entity,applied-promotion.entity}.ts`
- `.../application/services/{applied-discount-reader,promotions.service,promotion-application.service}.ts`, plus `commands/*.command.ts`
- `.../presentation/graphql/{promotion.type,applied-promotion.type,promotion.inputs,promotion-read.resolver,promotion.resolver,promotion-application.resolver,mappers}.ts`
- `.../{promotions-core.module,promotions.module}.ts`
- Unit specs in `.../tests/`: domain, services, resolvers, module DI and module graph
- `apps/api/src/platform/database/migrations/1791302400000-CreatePromotions.ts`
- `apps/api/test/{create-promotions.migration,promotions,promotions.concurrency,promotions-billing,promotions.tenant-isolation}.e2e-spec.ts`

**API, changed**
- `billing/domain/invoice-billability.ts` (new, P2), `billing/application/services/invoices.service.ts`, `billing/domain/invoice.ts`, `billing/infrastructure/persistence/invoice.entity.ts`, `billing/presentation/graphql/{invoice.type,mappers}.ts`, `billing/billing.module.ts`, `billing/tests/billing.module.di.spec.ts`
- `laundry/application/services/laundry-orders.service.ts`, plus a new `laundry-order-for-promotion.ts`
- `app/app.module.ts`, `platform/database/data-source.ts`
- `loyalty/tests/loyalty.import-boundary.spec.ts`: asserts that `modules/promotions` is scanned
- `test/helpers/{root-operation-inventory,seed-tenant-admin,row-lock-holder}.ts`: `holdPromotionRowLock` is new
- `test/root-operation-authorization.e2e-spec.ts`, `test/malformed-ids.e2e-spec.ts`, `test/remove-test-tenants.e2e-spec.ts`
- `test/release-gate/{role-matrix,two-tenant-world,probes/index}.ts`, a new `probes/promotions.ts`, `outcome.ts` if a new result shape needs a rule, and `two-tenant-release-gate.e2e-spec.ts` (the `matrixKeys` count)
- `test/paginated-collections-allowlist.e2e-spec.ts`: one exact-name exemption and the `promotions` root connection (Task 9)
- `test/tenant-read-authorizers.e2e-spec.ts` and `test/laundry-billing.tenant-isolation.e2e-spec.ts`, so the no-`tenantId` rule covers the new types
- The two TRUNCATE lists naming `admin_user_entity` without CASCADE (`admins.service.e2e-spec.ts:91`, `admins.service.disable-concurrency.e2e-spec.ts:83`) gain both new tables. The CASCADE lists are left as they are.

**Client and web**
- `packages/client/src/operations/promotions.graphql` (new), `billing.graphql`, and the regenerated `src/generated/graphql.ts`
- `packages/web/src/promotions/*` (new) with tests, `packages/web/src/i18n/messages/en/promotions.ts` (new), `messages.ts`, and the nav and billing message keys
- `apps/web/app/app/promotions/page.tsx`, and `apps/web/components/promotions/{promotion-form-dialog,promotion-status-dialog}.tsx`
- `apps/web/components/laundry/laundry-promotion-section.tsx`, `apps/web/lib/{laundry-order-page,nav-groups}.ts` with their tests, `apps/web/app/app/laundry/[id]/page.tsx`, `apps/web/components/laundry/laundry-invoice-payment.tsx`, `apps/web/app/app/billing/page.tsx`

**Docs (Task 12):** `docs/features/laundry.md`, `docs/superpowers/README.md`, `docs/development/database-migrations.md`, `docs/architecture/overview.md`, `docs/history/shipped-slices.md`, `apps/web/README.md`, `packages/web/README.md`, and this plan.

**Must stay untouched:** production code in `payments`, `logistics`, `loyalty`, `customers` and `catalog`; laundry's status policy, lines and pricing; `packages/ui`; `docs/workflows/**`; dependencies and CI configuration.

## Tasks, in order

Every code task writes its tests first, sees them fail for the stated reason, then implements. Every task is type `code` unless marked. No task is `configuration`. Each task leaves `AppModule` booting and every suite it touches passing. From Task 4 on, each API task also runs the **guard set**: `two-tenant-release-gate`, `tenant-snapshot`, `tenant-read-authorizers`, `migration-files` and `remove-test-tenants`. Each guard is updated in the task that would first turn it red; there is no expected-red window.

**Task 0 — Baseline** (docs/process)
- Confirm the branch, a clean tree, and the spec hash above. Run `pnpm install --frozen-lockfile`.
- Run the "Full checks" on unchanged code and save the results to the evidence folder. Stop and report any failure.
- E2e runs use `DB_NAME=slice40_test` only, never `clensy` or `clensy_test`.

**Task 1 — Discount, derived state and field rules** (§4.1, §4.4)
- Fails first: D1–D3.
- Then the pure domain files.

**Task 2 — Eligibility rules** (§4.6)
- Fails first: R1–R4.
- Then `promotion-eligibility.ts` and the reason constants.

**Task 3 — Shared billable rule** (§3; P2)
- C1 passes already, so it is a characterization test.
- Move the rule into `orderBillability` and call it from generation; its two existing messages stay. A unit test of the function's table (R5) fails first.

**Task 4 — Persistence and migration** (§4.1, §4.2, §4.8; P9)
- Fails first: M1–M3.
- Then the entities, the migration, the `data-source.ts` entity list, the invoice entity columns and the test cleanup lists.
- **Cleanup order.** `removeTestTenants` (`seed-tenant-admin.ts`) deletes `applied_promotion_entity` before laundry orders, customers and admin users, and `promotion_entity` before services. `remove-test-tenants.e2e-spec.ts` gains rows in both tables.
- **World fixtures.** `Fixtures.promotion` and `Fixtures.appliedPromotion` insert one promotion, and one applied promotion on the world's order, in each tenant, so the Fixture test stays green.
  - They insert with `dataSource.query`, as the new `remove-test-tenants` rows do: the entities have no metadata yet in Task 4.
  - The world promotion has `redemptionCount` 1 (P1).
  - The applied row's base is the world order's `totalMinorUnits` (A3).
- The entities are not yet registered in a Nest module. Only `data-source.ts`, for the CLI, lists them, so `tenant-read-authorizers` is unaffected until Task 6.

**Task 5 — Laundry narrow reads** (P3)
- Fails first: unit tests for both reads: the projection, `NotFoundException` for a missing or foreign order, and a base service read from the base line.

**Task 6 — Promotion management** (§4.3, §4.11; P8)
- Fails first: S1–S4.
- Then `PromotionsService`, the core and feature modules, and the module-graph spec (G1).
- Registering the entities turns `tenant-read-authorizers` red, so this task lists `PromotionEntity` and `AppliedPromotionEntity` in `CUSTOM_SURFACE_ENTITIES` (keyed by class name), each with a comment. `PromotionEntity` leaves that list in Task 9, when its read resolver exists. `AppliedPromotionEntity` stays, because its reads are custom.
- G1 asserts only the edges that exist in this task: Promotions→{Core, Laundry, Billing, Catalog}, with no Billing→Core edge yet.

**Task 7 — Apply, remove and selection** (§4.5–§4.7, §4.11; P5–P7)
- Fails first: S5–S8.
- Then `PromotionApplicationService`.

**Task 8 — Invoice generation** (§4.8; P4)
- Fails first: B1–B3.
- Then the reader, the call in generation, and the invoice fields. B1–B3 call the services directly, because the GraphQL surface arrives in Task 9. Their HTTP forms are E7 and E4.
- G1 gains the Billing→Core edge here.
- C2 covers generation with no promotion.

**Task 9 — GraphQL surface and guards** (§4.9, §4.10)
- Fails first: the root-operation inventory and role-matrix suites, A1–A4, and the new e2e files' HTTP cases (E1–E7).
- Then the types, inputs and resolvers, the inventory, matrix and probe entries, the malformed-id cases, and the count comments (88, 30 and 55, and 90 `matrixKeys`).
- `PromotionEntity` leaves `CUSTOM_SURFACE_ENTITIES`.
- The probes for `applyPromotionToLaundryOrder` and `selectablePromotionsForLaundryOrder` prepare their own priced order, because the world order already has a promotion.
- `paginated-collections-allowlist.e2e-spec.ts`:
  - **Exemption.** One exact-name exemption for `removePromotionFromLaundryOrder`, commented with spec §4.9 as the reason. The regex stays in force for every other name.
  - **Proof case.** A case proves the exemption is exact: `removeTagFromLaundryOrder` and `addPromotionToLaundryOrder` still match.
  - **Root connection.** `promotions` joins `ROOT_CONNECTIONS` with `PromotionConnection`, sorted by `createdAt` and `id`.

**Task 10 — Concurrency** (§4.3 "Concurrency", §4.7 consequences 1–8)
- Fails first, against a deliberately weakened build outside the commit: K1–K10. See "Characterization tests".
- On the real code they pass, so they are characterization tests with recorded break runs.

**Task 11 — Client and web** (§4.12)
- Fails first: W1–W8.
- Then the operations and codegen, the pure rules, the messages, the page, the order section and the invoice discount rows.
- Boot the API through the Task 9 suites to write `schema.gql`, then run `pnpm --filter @clensy/client codegen`. Expected: the generated diff holds only the new operations and fields.
- Check both pages in a real browser at desktop and phone widths, against `slice40_test` data only. Set the browser to a time zone other than Manila for the date check.

**Task 12 — Full verification and docs** (docs/process)
- Run the full checks, update the docs listed above, and record the results in this plan.
- Then M7, by a fresh independent reviewer on the most capable model, as `CLAUDE.md` requires.

## Required tests

**Unit, API**
- **D1. Calculation:** every §4.4 row; fixed above, equal to and below the base; 100%; a base of 0; the half-up boundary both ways; the largest base with 10,000 bp is exact.
- **D2. Derived state:** each of the five states, and the precedence between them (inactive and ended; ended and used up).
- **D3. Fields:** the §4.1 limits at each edge. The code is trimmed, upper-cased and limited to its allowed characters. `endsAt` is after `startsAt`. Values are valid per type.
- **R1. Each rule:** pass and refusal for all 15, including a zero computed discount (rule 13) and an unknown code (rule 2).
- **R2. Time boundaries:** exactly at `startsAt` passes; 1 ms before is refused; exactly at `endsAt` is refused; 1 ms before passes.
- **R3. Thresholds:** minimum amount and weight exactly at the minimum pass, one below is refused; service match, mismatch, and add-ons ignored; each limit one below and at the limit.
- **R4. Order:** a context failing several rules gets the first. An unknown order is not found. An unknown selected id on a cancelled order is not found. A code-gated promotion by selection is `PROMOTION_CODE_REQUIRED`.
- **R5. Billable:** each status, with and without a total.
- **S1. Create and update:** a conflicting code within a tenant (409 `PROMOTION_CODE_TAKEN`; the same code in another tenant is E5, on real Postgres); a foreign or missing `serviceId` (`PROMOTION_SERVICE_UNKNOWN`); an inactive service accepted; a limit below current use allowed.
- **S2. Management never writes `redemptionCount`.** The update statement is asserted to omit it.
- **S3. Audit:** created, updated with before and after values per changed field, deactivated and reactivated; no event for a no-op.
- **S4. Deactivate and reactivate** are idempotent.
- **S5. Apply:** writes one row and the snapshot, increments the count and audits once, with `entityType` `applied_promotion` and metadata { laundry order id, promotion id, `discountMinorUnits` }; a refusal writes nothing. An unknown code of any shape (for example "AB") is `PROMOTION_CODE_UNKNOWN`, not a validation error.
- **S6. Remove:** the four checks in order, including a cancelled order with no promotion (`ORDER_NOT_BILLABLE`) and an invoiced order with no promotion (`ORDER_HAS_ACTIVE_INVOICE`); removal of an inactive or ended promotion's use; the count decremented; one `promotion.removed` audit event with the S5 metadata.
- **S7. Selection:** code-less promotions passing every rule, sorted by name; empty for an unchangeable order or one that already has a promotion; `null` for a missing or foreign order.
- **S8. A1:** after apply, every promotion field is edited and the applied row is re-read unchanged.
- **G1. Module graph:** no cycle, and the edges of P1. The #41 import-boundary test sees `modules/promotions` and reports no loyalty import.

**E2e, real Postgres** (`DB_NAME=slice40_test`)
- **M1.** The migration creates every named constraint and index, enforces each CHECK, and has no unique constraint per order and no FK on `promotionId`.
- **M2.** `down()` refuses with data present, and round-trips when empty.
- **M3.** Pre-existing invoices keep discount 0 and both new columns null.
- **B1. Lifecycle:** apply, then generate; the invoice carries the discount, the total, `discountDescription` and `appliedPromotionId`. Then void and remove; the replacement has no discount. Then void, apply another promotion and generate; the replacement carries the new discount.
- **B2. Immutability:** after apply, edit every field, deactivate, and pass the end date. The applied row and the invoice generated afterwards are unchanged. After generation, edit and deactivate; the invoice is unchanged.
- **B3. Zero total, and fees:** a 100% promotion with no fees gives a total of 0, `UNPAID` with amount due 0. With a return-delivery fee, the discount ignores the fee and the total equals subtotal minus discount.
- **E1.** An unknown code, another tenant's code and a case-insensitive match, over HTTP, each with its reason at `extensions.originalError.reason`.
- **E2.** Each §4.6 and §4.7 refusal over HTTP returns its reason.
- **E3. Removal releases a use:** both counts fall. Cancelling an order keeps the use.
- **E4. Figures:** after a discounted invoice is paid in full, amount due is 0, and `customerBalance` and `customerLoyalty` use the discounted total.
- **E5.** The duplicate-code 409 carries `PROMOTION_CODE_TAKEN`, on create and on update. The same code in two tenants is allowed by the partial unique index.
- **E6. No-op writes** create no audit rows.
- **E7. Regression:** generation for an order with no promotion is unchanged: discount 0, and `discountDescription` and `appliedPromotionId` null.
- **A1. Roles:** all seven roles on all ten operations, as in §4.9. `SUPER_ADMIN` is refused.
- **A2. Tenancy:** another tenant's promotion or order behaves as missing; another tenant's applications never change a count.
- **A3. Malformed ids:** the fixed #272 error on every id argument.
- **A4. Guards:** the inventory, matrix, probes, tenant-read sweep and no-`tenantId` schema guard include the new types and operations.

**Concurrency e2e**, using ordered lock holders (`holdLaundryOrderRowLock`, the new `holdPromotionRowLock`, `waitForLockWaiters`), not timing:
- **K1.** Two applies on two orders with one use left: one succeeds, one gets `PROMOTION_USAGE_LIMIT_REACHED`.
- **K2.** The same with one customer use left: `PROMOTION_CUSTOMER_LIMIT_REACHED`.
- **K3.** Two applies of **two different promotions** to one order: one succeeds, the other gets `ORDER_HAS_PROMOTION`. Different promotions are needed, so the promotion lock cannot serialize them.
- **K4.** Apply against generation, in both orders: `ORDER_HAS_ACTIVE_INVOICE`, or the invoice carries the discount.
- **K5.** Remove against an apply elsewhere at the limit: the apply succeeds only if the removal commits first.
- **K6.** P1 holds after every race, and after a refused apply: the count equals the number of in-effect rows.
- **K7.** Remove against generation, in both orders.
- **K8.** An update lowering the limit against an apply. The test holds the promotion lock and queues the update first (`waitForLockWaiters(1)`), then the apply (`waitForLockWaiters(2)`), then releases. The apply is judged by the new terms: it is refused with `PROMOTION_USAGE_LIMIT_REACHED`, and the count is unchanged.
- **K9.** A code edit against an apply by that code: the old code after the edit is `PROMOTION_CODE_UNKNOWN`.
- **K10.** Concurrent partial updates (§4.3). The test holds the promotion lock and queues two updates: one moves `startsAt` later, the other moves `endsAt` earlier. Each is valid alone, and together they would cross. The first commits. The second is refused by the combined validation with a 400, and the row still has `endsAt > startsAt`.

**Web**
- **W1.** Percent text to basis points and back: "12.5" → 1,250, "0.01" → 1, "100" → 10,000. "100.01", "0", "1.234" and non-numbers are refused.
- **W2.** The discount label, derived-state labels and the role predicates.
- **W3.** Manila dates: a value entered as 23:30 Manila sends `…T23:30:00+08:00`, and is shown back as 23:30 from a browser in another time zone.
- **W4.** Promotions page: list, empty, loading and error states; the filters send name, code and the stored `status`, never derived state; uses shown as "3 / 50", or "3" when unlimited; Create and Edit only for `TENANT_OWNER` and `OPS_MANAGER`; the form's validation; deactivate and reactivate confirmed.
- **W5.** Order section: the in-effect, none-and-changeable, and not-changeable (active-invoice hint) states; apply by code and by selection; a message per refusal reason, and a generic message for an unknown one; Remove confirmed.
- **W6.** Order total after discount, before fees.
- **W7.** Invoice views show the discount row with its description only above 0.
- **W8.** The nav matrix includes `/app/promotions` for all six roles.

## Characterization tests

For each, M6 makes the named break outside the committed change, sees the named tests fail, and does not commit the break.
- **C1. Billable is unchanged.** Covered by the existing `billing.e2e-spec.ts` "rejects generation for a cancelled order and creates no invoice", and by R5. Break: `orderBillability` treats `CANCELLED` as billable.
- **C2. Generation with no promotion is unchanged.** Covered by `billing.e2e-spec.ts` "generates an invoice from a priced order and resolves the full surface" (`discountMinorUnits` 0, line 224) and by E7. Break: generation writes a discount of 1 when no promotion is applied.
- **K1–K10.** Each break below runs against the stated setup, and names the assertion that fails.
  - **Apply skips the promotion row lock.**
    - K1: two applies on two orders with one use left. The assertion "exactly one succeeds" fails, because both succeed.
    - K2: the same with one customer use left; the same assertion fails.
    - K5: remove against an apply at the limit. The assertion "the apply succeeds only if the removal committed first" fails.
    - K8: the update is queued first. The assertion "refused, count unchanged" fails, because the apply reads the old limit without waiting.
  - **Apply skips the order lock.**
    - K3: two different promotions on one order. The assertion "exactly one succeeds" fails.
    - K4: apply against generation. The assertion "refused with `ORDER_HAS_ACTIVE_INVOICE`, or the invoice carries the discount" fails, because the invoice has no discount while an applied promotion exists.
  - **Remove skips the order lock.** K7: remove against generation. The assertion "refused, or the invoice has no discount" fails, because the invoice carries a discount whose promotion was removed.
  - **The code lookup does not lock.** K9: the assertion "the old code is `PROMOTION_CODE_UNKNOWN`" fails, because the apply succeeds under the old code.
  - **A refused apply still increments the counter**, written in its own transaction outside the apply transaction. K6: the assertion "count equals in-effect rows after a refused apply" fails.
  - **Management validates the input alone**, not the merged row. K10: the assertion "the second update is refused, and `endsAt > startsAt`" fails.
  - **Expected failure routes,** for the M6 break-run evidence. The test still fails in each case, but the assertion that fails can differ from the one named above:
    - **K5:** the apply is refused without queuing, so the test fails at `waitForLockWaiters(2)` or on the apply outcome.
    - **K7:** the remove commits without queuing, so the test fails at the waiter count or on "remove refused with `ORDER_HAS_ACTIVE_INVOICE`".
    - **K10:** the database CHECK `endsAt > startsAt` still refuses the write, so what fails is "400 with the validation shape", not the row state.

    M6 records what actually failed.
- **Existing assertions** for laundry, billing, payments, voiding, logistics and loyalty stay unchanged and pass.

## Full checks

- `pnpm lint`. API lint runs with `--fix`, so check `git status` afterwards for unintended edits.
- `pnpm test`
- `pnpm --filter api exec tsc --noEmit` and `pnpm --filter web exec tsc --noEmit`
- `pnpm --filter "./packages/**" run --if-present build`
- `pnpm --filter api build:graphiql`, then `DB_NAME=slice40_test pnpm --filter api test:e2e --testPathIgnorePatterns two-tenant-release-gate`
- `DB_NAME=slice40_test pnpm --filter api test:e2e:release-gate`
- `pnpm --filter web build`
- Expected: all exit 0. Under `migrations/`, only the new migration is added. Nothing under "Must stay untouched" changes.

## Traceability

- **D1, §4.4:** Tasks 1, 7; D1, B3.
- **D2, §4.6 rules 4–5:** Tasks 2, 3, 7; R4, R5, S6, K4, K7.
- **D3, §4.7:** Task 7; S6, E3.
- **D4:** Task 1; D1.
- **§4.1 and §4.3, calls 1, 5 and 6:** Tasks 1, 6, 10; D3, S1–S4, K10.
- **§4.2, A1–A3:** Tasks 4, 7; M1, S8, B2.
- **§4.5, call 2:** Tasks 2, 7; R4, S7.
- **§4.6, calls 3 and 4:** Task 2; R1–R4.
- **§4.7:** Tasks 7, 10; K1–K9.
- **§4.9 list filter, §4.12 uses column:** Task 11; W4.
- **§4.8, calls 8 and 9:** Task 8; B1–B3, M3, C2.
- **§4.9, call 7:** Task 9; A1–A4.
- **§4.10:** Tasks 2, 9; E1, E2, E5.
- **§4.11:** Tasks 6, 7; S3, E6.
- **§4.12:** Task 11; W1–W8.
- **Call 10:** Task 7; S6.
- **#41 §4.5:** Task 6; G1.

## Risks

- **Lock order drifting.** Every path takes order then promotion. K1–K10, and their break runs, catch a skipped lock. M7 reviews every `FOR UPDATE`.
- **Release gate weakened by accident.** A new outcome rule, if needed, is limited to the named fields, and a case proves that other fields still need an `id`.
- **Migration on populated databases.** It only adds tables and nullable columns. `down()` refuses with data present.
- **`main` moves.** Follow `CLAUDE.md` "Merge preflight": no rebase, no force-push, and approval before an update push.

## Authorization gates

Each needs the owner's own go-ahead:
1. M5 plan review (requested 2026-12-26).
2. Copying this plan into the repository and committing it.
3. M6 implementation, including local commits.
4. Push and opening the PR.
5. Any update push, the merge, and each destructive closeout item.

## Closeout inventory

Evidence archive: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/40/`.
- **Worktree** `.worktrees/40`. Created by this slice: yes. Fate: remove after the archive is verified. Authorization: automatic when every `CLAUDE.md` condition holds, otherwise ask. Asking is likely, because the web and GraphiQL builds leave paths that are not on the regenerable list.
- **Local branch** `feat/40-promotions`. Created: yes. Fate: remove with `git branch -d` after the worktree is gone. Authorization: automatic.
- **Remote branch** `feat/40-promotions`. Created: not yet. Fate: remove. Authorization: explicit approval naming the branch and its tip.
- **Database** `slice40_test`. Created: not yet (Task 0). Fate: remove. Authorization: explicit approval at closeout naming it, with no active connections.
- **Evidence** `.superpowers/sdd/2026-12-26-laundry-promotions-plan/`. Created: not yet. Fate: archive with a `sha256sum` manifest. Authorization: automatic (local copy).
- **This draft** `/home/rex/.claude/plans/6a1eaef5-76a4-44b4-8e90-f511c35ff5d0-drafts/plan-for-review.md`. Created: yes. Fate: keep. Authorization: none needed.
- **Scratch migration databases** `clensy_migration_<32 hex>_test`. Created and dropped by the existing e2e suites. Any leftover is reported, not dropped.
- **Containers, images, volumes:** none created. The running Postgres container is used as found.

## M5 record

- **Round 1**, 2026-12-26, fresh independent reviewer, read-only, on revision 1 (SHA-256 `70abdbca3f2713555980a5f8f8066af5954d529ecd28ff93fe83282981e6b4e0`): **Returned for Revision**. Four blockers; no hidden redesign and no spec gap. The reviewer verified the code claims, the P1 wiring and the lock order.
  1. **Guard suites went red mid-plan:** the release-gate Fixture test from Task 4, `tenant-read-authorizers` from Task 6, and G1 before Task 8. Fixed: the world fixtures and cleanup move to Task 4; the interim `CUSTOM_SURFACE_ENTITIES` entries go in Task 6; G1 asserts only the edges present in each task; and every API task from Task 4 runs the guard set.
  2. **`paginated-collections-allowlist` rejects `removePromotionFromLaundryOrder`.** Fixed in Task 9: an exact-name exemption, a proof case, and the root connection.
  3. **The §4.3 concurrent partial updates test was missing.** Added as K10, with its break and traceability.
  4. **Three breaks would not fail their tests.** Fixed: K3 uses two promotions; K8 asserts the queue-ordered outcome; K6 has its own break. Each break now names its setup and the failing assertion.
- The non-blocking notes are applied too:
  - the `matrixKeys` count;
  - generation's two messages kept (P2);
  - the E7 null fields;
  - the cleanup order;
  - the FK wording (P9);
  - no code-format check and application-side normalization on apply (P6, S5);
  - service-level B1–B3;
  - U1 and U2 resolved;
  - the remove lock note (P7);
  - the list filter, uses column and audit metadata tests;
  - cross-tenant codes on real Postgres (E5);
  - optional CASCADE edits dropped.
- **Round 2**, 2026-12-26, same reviewer, read-only, re-read all of revision 2 (SHA-256 `d8d2cc72180c1641465d70ac2b84f5c3124ffb3abfa94fdab2b30447d8ecd3de`): **Accepted**, no plan blockers. All four round 1 blockers are resolved. P2 and P6 add no semantics. The module boundaries hold. It ran no tests.
- **Revision 3** applies the six round 2 notes:
  - raw-SQL fixtures in Task 4;
  - consistent fixture rows and probes with their own orders;
  - the apply-code length and empty-code rule;
  - the expected failure routes for K5, K7 and K10;
  - class names in `CUSTOM_SURFACE_ENTITIES`;
  - K1–K10 in Risks.

  It changes no task order, scope or product behavior, and has not itself been re-reviewed.
- This acceptance authorizes no implementation, commit, push or cleanup.

## M6 record

Authorized by the owner on 2026-12-26.

Pre-start checks, 2026-12-26:
1. **Revision 3 against revision 2.** Revision 2 was rebuilt by reversing revision 3's edits, and hashes to the M5-accepted `d8d2cc72…`. So the 33 differing lines are exactly the six round 2 notes. They change no task, scope or product behavior, and weaken no safeguard. One note adds input detail: an empty or whitespace-only apply `code` is the existing validation 400.
2. **Spec.** Revision 3, SHA-256 `e13f67a4cb4cdaec656194670eee720e424696deb266469303bbd8a28f5ef58c`, unchanged.
3. **Branch and worktree.** `feat/40-promotions` in `.worktrees/40`. Its merge base is `d808d95`, which is still `origin/main`. The tree was clean, and the only commits were the four spec commits ending at `df20287`.
4. **Authority.** This plan governs execution; the spec governs product semantics.

Execution, 2026-12-26: subagent-driven. Each task had a fresh implementer, then a separate task reviewer that read the brief, the report and the diff; a fix round followed where a review found something worth fixing. Every task review approved; none found a Critical or Important issue. Rulings and parked Minor findings are in the ledger, archived with the evidence.

| Task | Commits | Task review | Notes |
| --- | --- | --- | --- |
| 0 Baseline | none | n/a | All nine full checks exit 0 on `c9ad429`: e2e 905 passed, 1 skipped; release gate 12/12. |
| 1 Domain | `e722d86`, `81fce8c` | Approved; fix round for 2 Minor | Snapshot fields use the spec's names; the optional integers are capped at int4. |
| 2 Eligibility | `5fa8c79`, `0936d4d` | Approved; fix round for 3 Minor | Every adjacent rule pair is pinned. A swap of rules 13 and 14 fails 1 test, and the swap is not committed. |
| 3 Billable rule | `cba1a7f` | Approved | Break run C1 below. |
| 4 Persistence | `0ea213c` | Approved | Ruling: the world's applied promotion is on a new priced order, `world.promotionOrderId`. `world.laundryOrderId` is unpriced and cannot satisfy A3. |
| 5 Laundry reads | `afb2b86` | Approved | An order has one base-service line, by construction. |
| 6 Management | `24b8dee` | Approved | The 409 with a reason uses a private `conflictWithReason`; the repository had no existing helper. |
| 7 Apply and remove | `d99a85d`, `890874b` | Approved; fix round for 3 Minor | Every path locks the order, then the promotion, so none can deadlock. The count changes only by SQL ±1. |
| 8 Invoicing | `3eae79d` | Approved | Break run C2 below. Repricing after apply cannot happen, because `price()` runs once per order. |
| 9 GraphQL and guards | `e92354c`, `6fae5d9` | Approved; fix round for 2 Minor | Counts are 88, 30/55 and 90. A role break that adds `CUSTOMER_SUPPORT` to the apply roles fails the gate, A1 and the unit role spec. |
| 10 Concurrency | `ed96863` | Approved | Break runs K1–K10 below. |
| 11 Client and web | `e3897c0`, `43f3b12`, `4ffbd21`, `56f6af3`, `dd2c155` | Approved; fix round for 6 Minor | Checked in a real browser: Playwright, America/New_York, `slice40_test` only, desktop 1280 and phone 390. 23:30 Manila shows back as 23:30. |
| 12 Docs | `959cb50` | Part of M7 | Seven docs updated, as listed in "Files". |

**Full checks on `959cb50`**, all exit 0, with evidence in `evidence/task12/`:
- `pnpm lint`, which left the tree clean;
- `pnpm test`: 10 of 10 tasks, including 2,027 API unit tests and 87 web files;
- `tsc --noEmit` for the API and for the web;
- the packages build;
- `build:graphiql`;
- API e2e without the release gate: 997 passed and 1 skipped, of 83 suites;
- the release gate: 12/12;
- `pnpm --filter web build`.

Under `migrations/`, only `1791302400000-CreatePromotions.ts` is added. Of "Must stay untouched", only `loyalty/tests/loyalty.import-boundary.spec.ts` changed. It is test code that G1 requires, and the Task 6 review accepted it. No production code in those areas changed.

**Characterization break runs.** None of the breaks is committed. Each was reverted, and the revert was checked with `git diff`.
- **C1:** `orderBillability` treats CANCELLED as billable. Both assigned tests failed: R5's CANCELLED case (expected `EXCLUDED_STATUS`, received `BILLABLE`), and the e2e "rejects generation for a cancelled order and creates no invoice" (`billing.e2e-spec.ts:381`).
- **C2:** generation writes a discount of 1 when no promotion is applied. `billing.e2e-spec.ts:224` failed (expected 0, received 1). E7 did not exist yet when this ran; it was added in Task 9.
- **K1–K10:** all six breaks in the table were run against their assigned tests, and each made its test fail. Three failed by the expected failure route this plan lists, rather than at the named assertion:
  - K5a and K7 failed at the waiter count.
  - K10 failed on the database CHECK with a `QueryFailedError`.
  - K5b failed at `waitForLockWaiters(1)`, where it saw 0, not at `(2)`. The cause is the one the table names: the apply is refused without queuing. Only the point of failure differs.
- **K4b** still passes under "apply skips the order lock". The composite FK takes `FOR KEY SHARE` on the order, so the apply still runs before generation. K4a fails as the table names.
- **The K6 and K10 breaks were adapted, and each removes the same protection:**
  - K6 increments in a separate transaction after the rollback; inside the transaction it would deadlock on its own lock.
  - K10 merges the input onto a row read before the lock.

**Test-first exceptions:**
- `promotion.resolvers.spec.ts` (Task 9) was written after the implementation. Its role cases are proved by the role break run.
- Three tests pin behavior that was already correct, so they passed on their first run:
  - the `startsAt` sort test (Task 9);
  - the null-`promotionId` test (Task 7);
  - the capped-fixed-amount test (Task 11).

**Remaining risks and parked findings:**
- The database has no CHECK for the code's 3-character minimum or a non-empty name; the application enforces both.
- The pg `DeprecationWarning` and the `42883` noise in the e2e output are in the baseline too, so they are not from this slice.
- If an invoice is generated in another tab, the order page keeps showing the apply form until it refetches. The refusal message is still correct.
- Candidates for M8: the fourth copy of the lock-holder body in `row-lock-holder.ts`, the module-private `conflictWithReason`, and the placement of laundry's promotion reads in the service.
- `docs/superpowers/README.md` already miscounted plans before this slice.

**Closeout inventory update:**
- `slice40_test` was created in Task 0. It also holds the browser-check data from Task 11: two admins and their fixtures.
- The remote branch has not been created.

**M7 round 1: returned for evidence, 2026-12-26.** A fresh independent reviewer on the most capable model found no code defect. It returned the slice for two characterization tests that had no valid break run. M6 added the evidence below and changed no code: `apps/api/src` at `a3f0f05` equals `959cb50`.

1. **K4b.** The break this plan assigns to K4, "apply skips the order lock", cannot make K4b fail. The composite FK's `FOR KEY SHARE` still runs the apply before generation, and K4a is the test that break catches. So K4b got its own break: generation reads the applied discount before `lockOrderForInvoicing`. That removes the protection K4b exists for.
   - K4b failed: the invoice had `appliedPromotionId` null and discount 0, where the expected discount was 170 (`promotions.concurrency.e2e-spec.ts:514`).
   - K7b also failed under the same break, with the removed promotion's discount still on the invoice.
   - The break was reverted, and `git diff -- apps/api/src` is empty. Evidence: `evidence/task10/k4b-break.txt`.
   - The plan's characterization table is unchanged. This adds a second break, assigned to K4b only. K4 has two breaks, and each one fails its test.
2. **C2 against E7.** The C2 break (`?? 1`) was re-run once E7 existed. Both assigned tests failed because of it: `billing.e2e-spec.ts:224` (expected 0, received 1) and E7 (`promotions-billing.e2e-spec.ts:630`). B1 failed as well.
   - The break was reverted, and `git diff -- apps/api/src` is empty. Evidence: `evidence/task8/c2-break-rerun.txt`.
3. **Declared extra.** Commit `4ffbd21` refactors `apps/web/lib/graphql-error-message.ts` and `use-generate-laundry-invoice.ts`, which are not in "Files". It moves the #272 reason reader into one shared helper, so the promotion section reads refusal reasons the same way invoice generation does (§4.10). Behavior is unchanged; the Task 11 review confirmed this.

## M7 record

Independent review, as `CLAUDE.md` requires for application code, authorization, tenant isolation and schema. A fresh agent on the most capable model that implemented none of this change reviewed it read-only against the Accepted spec (revision 3, SHA-256 verified), this Accepted plan and the branch diff `d808d95..`. Its full record, with the outcome templates and Slice Completion Reports, is `m7-review.md` in the evidence archive.

- **Round 1**, on `a3f0f05`: **Returned for Revision**. Its only blocking finding was verification: K4b had no valid break run, and the C2 break had never run against E7. It found no code defect. It verified:
  - the financial invariants (P1, A1–A3, D1–D4);
  - the lock order, with no deadlock cycle;
  - roles that match §4.9 exactly;
  - tenant isolation and the guard counts;
  - the migration;
  - the module edges;
  - Tasks 0–12, all covered.
- **M6 fix**, evidence only: see "M7 round 1" in the M6 record. The code is unchanged.
- **Round 2**, on `d426390`: **Approved for merge**, with no merge blockers. `959cb50..d426390` touches only this plan. The K4b and C2 break runs are valid, and the declared extra `4ffbd21` closes that round 1 observation. The reviewer recommends that the M6 record suffices for the added K4b break, with no M4/M5 amendment. That is for the owner to confirm.
- **Non-blocking observations:**
  - `PromotionType` also makes `id`, `startsAt` and `createdAt` filterable, a side effect of nestjs-query sorting.
  - `promotion.resolvers.spec.ts` was written after the implementation.
  - Remove and `AppliedDiscountReader` read the single in-effect row with `findOne`, which a future stacking slice must revisit.
  - The parked items and M8 candidates in the M6 record remain open.
- **Gate:** approval authorizes no push, PR or merge. Those wait for the owner, and then the merge preflight.

## M8 record (2026-12-26)

- **Decision: Complete.** Authorized by M7 round 2, Approved for merge, and the owner's "run m8-m10".
- **Scope:** the three candidates recorded at M6 and M7, and nothing else.
  1. **The 409-with-reason helper** moved from `promotions.service.ts` to `apps/api/src/platform/errors/conflict-with-reason.ts`, next to `bad-request-with-reason.ts`, with a matching spec. Commit `1bea7c6`.
  2. **The four row-lock holders** in `apps/api/test/helpers/row-lock-holder.ts` now share one private `holdRowLock`. Their exported names, SQL, parameters and messages are unchanged. Commit `3bfb8e1`.
  3. **Laundry's narrow reads for other modules:** only the stale section header was replaced, in commit `9297ccc`. The repository's `contextforge/function-order` lint rule sorts public methods by name, so the methods themselves cannot be moved next to each other.
- **Behavior locked first.** Each goal's tests ran green before the change. Each then ran against a deliberate break that is not committed, then green after the change. Every revert check is clean. Evidence is in `evidence/m8/`.
  1. **Helper break:** a different reason fails E5 and the new spec.
  2. **Lock-holder break:** without `FOR UPDATE`, `promotions.concurrency` fails 13/13, `logistics.concurrency` 7/9 and `billing-voiding.concurrency` 5/6.
  3. **Read break:** a wrong `baseServiceId` fails 3 `lockOrderForPromotion` tests and the `getOrderForPromotion` projection test.
- **Externally observable behavior changes:** none. The 409 body for `PROMOTION_CODE_TAKEN` is byte-identical.
- **Independent review**, as `CLAUDE.md` requires for application code: a fresh agent on the most capable model reviewed `7b15386..9297ccc` read-only. It found no blockers, and the M7 approval now covers head `9297ccc`. Its record is `m8-independent-review.md` in the evidence archive.
  - Non-blocking: the holders' not-found branch has no test; its messages were compared word for word in the diff.
  - Non-blocking: other stale section headers in `laundry-orders.service.ts` are outside this slice.
- **Full checks on `9297ccc`**, all exit 0, evidence in `evidence/m8-final/`:
  - lint, leaving the tree clean;
  - `pnpm test`, including 2,029 API unit tests;
  - `tsc` for the API and the web;
  - the packages build and `build:graphiql`;
  - API e2e: 997 passed, 1 skipped;
  - release gate: 12/12;
  - the web build.

## M9 record (2026-12-26)

- **Decision: Complete.** Based on M7, Approved for merge (head `9297ccc`), and M8 Complete.
- **Scope:** the Markdown files this branch changes.
- **Already updated in Task 12** (`959cb50`): `docs/features/laundry.md`, `docs/superpowers/README.md`, `docs/development/database-migrations.md`, `docs/architecture/overview.md`, `docs/history/shipped-slices.md`, `apps/web/README.md` and `packages/web/README.md`.
- **Content updated now:** `docs/history/shipped-slices.md` said the #40 entry was "pending review". It now says the slice is approved in code review (M7) and not yet merged. Caused by the M7 approval.
- **M8 needs no doc change.** The docs do not describe the `platform/errors` helpers or the test lock holders individually.
- **Editorial changes:** none.
- **Verification:**
  - All 267 relative links and heading anchors in the nine changed Markdown files resolve.
  - Headings, terms and status fields were checked against the Accepted spec.
- **Left as is:**
  - The spec's Status line still says the owner's §5.1 confirmation is required, and the plan header describes M6 as authorized. Both accepted texts are kept byte for byte, as in #41. The owner confirmed the §5.1 calls on 2026-12-26, and the records from "M6 record" on give the current state.
  - The plan count in `docs/superpowers/README.md` was already wrong before this slice, so it is left alone.
- No code, contract or behavior changed.

## M10 record (2026-12-26)

- **Decision: N/A.** M10 applies only when a slice changes workflow assets (process specification §2.12). `git diff --name-only d808d95 -- docs/workflows workflow.yaml .claude CLAUDE.md` is empty.

## Slice Completion Report

| Field | Result |
| --- | --- |
| Slice | #40 Laundry Promotions & Discounts |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/40 |
| M2/M3 | Spec **Accepted** (revision 3) |
| M4/M5 | Plan **Accepted** |
| M6 | **Complete** |
| M7 | **Approved for merge**. Round 2 approved head `d426390`; the M8 independent review extends the approval to head `9297ccc`. |
| M8 | **Complete** |
| M9 | **Complete** |
| M10 | **N/A** |
| Branch | `feat/40-promotions` (local only) |
| PR | None (not yet authorized) |
| Status | **Ready for push and PR**, pending the owner's approval |

## Post-closeout follow-ups

### Test-only follow-up F11–F15 (2026-12-26)

The owner asked for the parked test findings from the M6–M8 records to be fixed. This takes the **test-only path** in `CLAUDE.md`, "Follow-up work on a shipped slice". Every changed file is a test, a test helper or fixture, or this plan record. No production code, configuration, migration or dependency changed, and no spec requirement or plan task was added, removed or changed. So M2–M5 were not re-run. Evidence is in `evidence/followup/` in the archive.

| Finding | Resolution | Commit | Failing-first evidence |
| --- | --- | --- | --- |
| F11. The row-lock holders' not-found path had no test. | New `apps/api/test/row-lock-holder.e2e-spec.ts`. For all four holders it checks the exact not-found message, an unchanged count of checked-out connections, no pooled connection left in a transaction, and no lock waiters. | `dba427f` | Three breaks in `holdRowLock`: skip the throw, skip the release, skip the rollback. Each failed 4/4. |
| F12. `promotion.resolvers.spec.ts` was written after the code, and three mapper fields could be swapped without failing a test. | Twenty breaks of the input validators, the mappers and `derivedState` each failed their cases. Two new cases assert the full output of each mapper, with a distinct value per field. | `fa0d4fc` | Five field-swap breaks (including `name`↔`code` in both mappers, and `discountMinorUnits`↔`discountBaseMinorUnits`) each fail the new cases. |
| F13. B3b checked the discount description loosely. | It now asserts the exact `name (CODE)` text. | `56c69f6` | Changing the reader's format to `[code]` fails it. |
| F14. K4b needed an explanation, and K3's two promotions shared a name. | A comment on K4b explains why the foreign key's `FOR KEY SHARE` lock keeps the apply first; the K3 promotions now have distinct names. | `c66ad3a` | Comment and naming only, so no break run. K3 passes. |
| F15. The release-gate fixture `appliedPromotion` did not check its promotion, and P1 depended on the caller. | It now throws for an unknown promotion and increments `redemptionCount` itself. The callers no longer pre-set the count, and a new `two-tenant-world` test asserts P1 and the error. | `069e4f0` | Disabling the guard fails the new test, and so does turning the increment into `+ 0`. |

Every break was made outside the commits and reverted.

**Checks on `fa0d4fc`**, all with `slice40_test`:
- `pnpm --filter api lint` and `tsc --noEmit`, both clean;
- 2,031 API unit tests;
- the guard set, 25/25;
- `promotions.concurrency` three times, 13/13 each;
- `promotions-billing`, `logistics.concurrency`, `billing-voiding.concurrency` and `row-lock-holder`;
- the release gate, 12/12.

**M7:** a fresh independent reviewer on the most capable model gave **Approved for merge**, with no blockers. It confirmed that the test-only path applies, read every break run, and re-ran the touched suites on `fa0d4fc`. Its record is `followup-m7-review.md` in the evidence archive.

Non-blocking observations:
- F11's lock-waiter assertion adds little, because a missing row never takes a lock.
- `holdRowLock` would leak its connection if the query itself threw. That was true before this follow-up, and it is left open.
- `f15-revert-check.txt` records the intended diff stat rather than an empty diff. The worktree was clean.

| Gate | Result |
| --- | --- |
| M2–M5 | Not re-run (test-only path) |
| M6 | **Complete** (`069e4f0`..`fa0d4fc`) |
| M7 | **Approved for merge** (fresh independent reviewer) |
| M8 | **N/A** |
| M9 | **Complete** (this record) |
| M10 | **N/A** (no workflow asset changed) |

These commits are local. PR #291's remote head is still `d5d1df6`. Pushing them needs the owner's approval, re-runs the four required checks, and needs a new readiness preflight.
