# Shipped slices

**Historical record.** One note per delivery slice, written when it shipped, kept in delivery order. Notes describe the system *at that time*: an "interim gap" in one note is often closed by a later one. For current behavior read the current pages instead:

- Tenancy, roles and isolation: [authentication and tenancy](../architecture/auth-and-tenancy.md)
- Schema changes and migration pre-checks: [database migrations](../development/database-migrations.md)
- CI and the release gate: [testing and CI](../development/testing-and-ci.md)
- Laundry: [laundry orders](../features/laundry.md)

Web-console slices are recorded in [`apps/web/README.md`](../../apps/web/README.md) and in their [plans](../superpowers/README.md).

## Paginated GraphQL collections (#33)

Shipped in this slice. Offset connections (default 20 / max 100, clamp), `totalCount` on root Query collections only, nested connections without `totalCount`.

- Spec (Accepted): [2026-08-28-paginated-graphql-collections-design.md](../superpowers/specs/2026-08-28-paginated-graphql-collections-design.md)
- Plan (Accepted): [2026-08-28-paginated-graphql-collections-plan.md](../superpowers/plans/2026-08-28-paginated-graphql-collections-plan.md)

## Tenant identity foundation (#68)

Shipped in this slice (PR [#93](https://github.com/rexescario-dev/clensy-platform/pull/93)). This is the first delivery slice of the multi-tenant architecture. It adds a `Tenant` entity with one migration-created bootstrap tenant, an explicit `AdminScope` (`PLATFORM` | `TENANT`), and the roles `SUPER_ADMIN` and `TENANT_OWNER` (`OWNER` is retired by explicit per-account designation). The DB-authoritative principal is `{ id, role, scope, tenantId }`. Staff create/list/disable are limited to the Tenant Owner's own tenant, and `currentAdmin`/`admins`/`login` expose `scope` and `tenantId`. Business data (customers, bookings, catalog, …) is **not** tenant-scoped yet; that comes in later slices.

- Spec (Accepted): [2026-09-23-multi-tenant-architecture-design.md](../superpowers/specs/2026-09-23-multi-tenant-architecture-design.md)
- Plan (Accepted): [2026-09-23-tenant-identity-foundation-plan.md](../superpowers/plans/2026-09-23-tenant-identity-foundation-plan.md)
- Migrating an existing database: see [database migrations](../development/database-migrations.md#migrating-an-existing-database) (OWNER designation, irreversible)

## Customer & Property tenant isolation (#82)

Shipped in this slice (PR [#95](https://github.com/rexescario-dev/clensy-platform/pull/95)). Customer and Property are now tenant-owned:
- Both tables have a required `tenantId`.
- Customer emails are unique per tenant, ignoring case. A duplicate returns `Conflict`.
- A composite FK makes every property belong to a customer of the same tenant.

Every Customer/Property read and write uses the tenant of the logged-in user. That covers the services, the `customers`, `customerProperties`, `customer` and `property` queries, the create and update mutations, and the `customer`/`property` relations on Booking, Invoice and LaundryOrder. Another tenant's row behaves exactly like a missing one: null, NotFound, or an empty connection, never 403. Bookings and Laundry look customers up within the caller's tenant. The unauthenticated REST `POST /bookings` now fails with 404; its GET, PATCH and DELETE are unchanged. Booking, Invoice, LaundryOrder and the catalog are **not** tenant-scoped yet; that comes in later slices (#83–#87).

**Interim gap resolved:** relation filters on Booking, Invoice and LaundryOrder are tenant-scoped since #85 and #87 (their types carry the tenant read authorizer). See "Tenant-aware audit & security sweep (#90)" below for the current state.

- Spec (Accepted): [2026-09-23-multi-tenant-architecture-design.md](../superpowers/specs/2026-09-23-multi-tenant-architecture-design.md)
- Plan (Accepted): [2026-09-24-customer-property-tenant-isolation-plan.md](../superpowers/plans/2026-09-24-customer-property-tenant-isolation-plan.md)
- Migrating an existing database: see [database migrations](../development/database-migrations.md#migrating-an-existing-database). The migration refuses to run if customers share an email.

## Teams & Cleaners tenant isolation (#83)

Shipped in this slice (PR [#96](https://github.com/rexescario-dev/clensy-platform/pull/96)). Team and Cleaner are now tenant-owned:
- Both tables have a required `tenantId`.
- Team names and cleaner emails are unique per tenant, case-sensitive. A duplicate returns `Conflict` (409) with the same messages as before.
- A composite FK keeps a cleaner's team in the same tenant.

Every Team/Cleaner read and write uses the tenant of the logged-in user. That covers the services, the `teams`/`cleaners` lists and counts, the `team`/`cleaner` queries, the four mutations (`createTeam`, `createCleaner`, `updateCleaner`, `assignCleanerToTeam`), and the `Team.cleaners`, `Cleaner.team`, `CleaningJob.team` and `Booking.team` relations. Another tenant's row behaves exactly like a missing one: null, NotFound, or empty, never 403. Bookings and Jobs look teams up within the caller's tenant. The unauthenticated REST `PATCH /bookings/:id` with a `teamId` now fails with 404 (`POST` was already 404 since #82); `GET`/`DELETE` and `PATCH` without a `teamId` are unchanged.

**Interim gap resolved:** `Booking.team` filters are tenant-scoped (#85), and the booking and job team foreign keys are tenant-aware composites (`fk_booking_team_tenant`, `fk_cleaning_job_team_tenant`; #85, #86).

- Spec (Accepted): [2026-09-23-multi-tenant-architecture-design.md](../superpowers/specs/2026-09-23-multi-tenant-architecture-design.md)
- Plan (Accepted): [2026-09-27-teams-cleaners-tenant-isolation-plan.md](../superpowers/plans/2026-09-27-teams-cleaners-tenant-isolation-plan.md)
- Migrating an existing database: see [database migrations](../development/database-migrations.md#migrating-an-existing-database). The migration needs no duplicate pre-check: the global uniques it replaces already rule out duplicates within one tenant.

## Catalog tenant isolation (#84)

Shipped in this slice (PR [#97](https://github.com/rexescario-dev/clensy-platform/pull/97)). Service, AddOn and PricingRule are now tenant-owned:
- All three tables have a required `tenantId`.
- Service and add-on names are unique per tenant, ignoring case. A duplicate returns `Conflict` (409) with the same messages as before (`Service name is already in use`, `Add-on name is already in use`).
- Composite FKs keep a pricing rule's service/add-on target in the same tenant as the rule.

Every Catalog read and write uses the tenant of the logged-in user. That covers the services, the `services`/`addOns` lists and counts, the `service` and `activePricing(serviceId)` queries, `Service.activePricing`, the five mutations (`createService`, `updateService`, `createAddOn`, `updateAddOn`, `createPricingRule`), and the `Booking.service` relation. Another tenant's row behaves exactly like a missing one: null, NotFound, or empty, never 403 — laundry pricing and invoice generation keep their existing 400s for a catalog row that can't be resolved in the caller's tenant. Bookings, laundry pricing and invoice generation now look catalog rows up within the caller's tenant.

**Interim gap resolved:** laundry order lines reference services and add-ons through tenant-aware composite foreign keys (`fk_laundry_order_line_service_tenant`, `fk_laundry_order_line_add_on_tenant`), and laundry orders are tenant-scoped (#87), so a tenant can no longer price another tenant's order.

- Spec (Accepted): [2026-09-23-multi-tenant-architecture-design.md](../superpowers/specs/2026-09-23-multi-tenant-architecture-design.md)
- Plan (Accepted): [2026-09-28-catalog-tenant-isolation-plan.md](../superpowers/plans/2026-09-28-catalog-tenant-isolation-plan.md)
- Migrating an existing database: see [database migrations](../development/database-migrations.md#migrating-an-existing-database). The migration needs no duplicate pre-check: the global uniques it replaces already rule out duplicates within one tenant.

**Concurrent pricing-rule races ([#138](https://github.com/rexescario-dev/clensy-platform/issues/138)).** `apps/api/test/catalog.service.e2e-spec.ts` proves that two concurrent `createPricingRule` calls for the same target end with one success and one `ConflictException`, and that only one rule remains open ([Laundry catalog foundation spec](../superpowers/specs/2026-09-06-laundry-catalog-foundation-design.md) §4.4, §4.7). Since #138 these races are synchronized rather than timed. A test-only save barrier releases the inserts only after it has observed one of two states: both calls at the save, or one call blocked on the predecessor row lock the other holds. If `createPricingRule` changes how it saves a rule, the tests fail with a barrier error until the barrier is updated to match.

- Plan (Accepted, #138): [2026-10-06-deterministic-pricing-rule-race-tests-plan.md](../superpowers/plans/2026-10-06-deterministic-pricing-rule-race-tests-plan.md)

## Booking tenant isolation (#85)

Shipped in this slice (PR [#98](https://github.com/rexescario-dev/clensy-platform/pull/98)). Booking is tenant-owned: a required `tenantId`, composite FKs keep a booking's customer, property, service and team (when set) in the booking's tenant, and `uq_booking_id_tenant` is the FK target #86 will use.

Every Booking read and write uses the tenant of the logged-in user. That covers the `bookings` list/count (including relation filters on customer/property/service/team), the `booking(id)` query, the `createBooking`/`updateBooking`/`removeBooking` mutations, `Property.bookings`, `CleaningJob.booking`, and `createJobFromBooking`'s booking lookup. Another tenant's booking behaves exactly like a missing one — the existing not-found error or an empty list — never 403.

REST `/bookings` (kept for the REST/GraphQL comparison) now requires the session cookie and uses the same roles as GraphQL (reads: all tenant roles; writes: Tenant Owner, Ops Manager, Scheduler, Customer Support), takes the tenant from the logged-in user, writes the same audit events as GraphQL, and returns the same response shape as before. Unauthenticated requests get 401; a wrong role, or Super Admin, gets 403; a `tenantId` in the body gets 400. `AuthGuard` and `@CurrentUser()` now support HTTP routes as well as GraphQL.

GraphQL now runs interceptors on field resolvers (`fieldResolverEnhancers: ['interceptors']`) so nestjs-query relation tenant filters always apply — this fixed a cross-tenant read through `job(id) { booking }` and also tightens `Invoice.customer`, `LaundryOrder.customer` and `Property.bookings` when reached from custom queries.

**Interim gap resolved:** cleaning jobs are tenant-scoped (#86), which closes the cross-tenant job listing, the `jobs(filter: { booking: … })` oracle and the shared-authorizer fail-open path. Booking audit events are tenant-tagged since #90.

- Spec (Accepted): [2026-09-23-multi-tenant-architecture-design.md](../superpowers/specs/2026-09-23-multi-tenant-architecture-design.md)
- Plan (Accepted): [2026-09-28-booking-tenant-isolation-plan.md](../superpowers/plans/2026-09-28-booking-tenant-isolation-plan.md)
- Migrating an existing database: see [database migrations](../development/database-migrations.md#migrating-an-existing-database).

## Tenant-aware audit & security sweep (#90)

Shipped in this slice (PR [#107](https://github.com/rexescario-dev/clensy-platform/pull/107)). Every audit event now records a scope that matches its principal. `AuditLogEvent` is a union of tenant (`TENANT` + tenant id), platform (`PLATFORM` + no tenant) and anonymous (no actor, scope or tenant; failed login only) events. The TypeScript compiler checks that shape when `tsc --noEmit` runs (CI does not run it yet). The `tenantAuditTags` / `principalAuditTags` helpers validate the values at runtime, and the `ck_audit_event_scope_tenant` CHECK stays as the last safeguard. Booking create/update/remove events, through GraphQL and REST, are now tagged with the caller's tenant like every other module. A login whose stored scope and tenant disagree is refused instead of producing a session.

**No audit backfill.** The feature has not been published and there is no real production data (the repository has no releases or deployments), so events recorded before #90 are left as they are (no scope or tenant) and no migration rewrites audit history.

**Sweep result.** The planning-time sweep identified no additional tenant-filtering gap within the reviewed surfaces: services and query builders, loaders, REST `/bookings`, and every nestjs-query read resolver, relation and custom object field. Two guard suites now check that metadata on every e2e run:
- `root-operation-authorization` classifies every root query and mutation as public, authenticated-only, or tenant with roles that exclude Super Admin.
- `tenant-read-authorizers` requires every nestjs-query read resolver, read surface, object field and tenant-owned entity to be tenant-scoped or explicitly allowlisted with a reason.

These suites are metadata checks that complement, not replace, the per-module two-tenant isolation tests. Since [#135](https://github.com/rexescario-dev/clensy-platform/issues/135), CI's **API e2e** job runs them, along with every other API e2e suite except the release gate, on every pull request and push to `main`. Since [#140](https://github.com/rexescario-dev/clensy-platform/issues/140), it is a required check on `main`, as described in [testing and CI](../development/testing-and-ci.md#required-checks-on-main). #135 also classified the two object fields #118 added (`CurrentAdmin.tenantLabelOverrides`, `TenantLabelOverrides.roles`) in the `tenant-read-authorizers` allowlist.

**Relation-field authorization ([#106](https://github.com/rexescario-dev/clensy-platform/issues/106)).** The root operation is the unit of role authorization (RFC §4.2, relation-field rules). A relation field is authorized by the root query or mutation that reaches it, not by the target type's root roles. For example, Finance can read `invoice { customer }` because `invoice` admits Finance, while `customers` stays `Forbidden` to Finance. Every relation still applies the principal's tenant predicate. Relation fields declare no relation-level guards or `@Roles()`. Adding a relation is an authorization-policy review, because it changes what the reaching root operations return. `apps/api/test/relation-field-authorization.e2e-spec.ts` pins this, including a metadata guard against relation-level guards and `@Roles()`. Since #135 the guard reads metadata the way the runtime applies it: on the method, or on the resolver class, including metadata inherited from a base class. It also fails on a typed resolver whose type is not a schema object type, and it never invokes a getter.

- Spec (Accepted): [2026-09-23-multi-tenant-architecture-design.md](../superpowers/specs/2026-09-23-multi-tenant-architecture-design.md)
- Plan (Accepted): [2026-10-01-tenant-aware-audit-security-sweep-plan.md](../superpowers/plans/2026-10-01-tenant-aware-audit-security-sweep-plan.md)
- Plan (Accepted, #135): [2026-10-06-tenant-read-sweep-and-guard-hardening-plan.md](../superpowers/plans/2026-10-06-tenant-read-sweep-and-guard-hardening-plan.md)
- Spec (Accepted, #140): [2026-10-06-required-ci-checks-design.md](../superpowers/specs/2026-10-06-required-ci-checks-design.md)
- Plan (Accepted, #140): [2026-10-06-required-ci-checks-plan.md](../superpowers/plans/2026-10-06-required-ci-checks-plan.md)

## Legacy REST & surface cleanup (#91)

REST `/bookings` stays as the REST/GraphQL comparison surface. It is authenticated with the same session cookie, roles and tenant scope as GraphQL (#85), which resolves the RFC §10 "delete or rebuild" question: kept, authenticated, tenant-scoped. A new e2e guard (`apps/api/test/http-route-authorization.e2e-spec.ts`) checks every controller route on each run. The routes Nest declares must match the routes Express serves exactly. Each route must be listed in an exact classification table. Tenant routes must use `AuthGuard` with GraphQL's own view or write role set, which never includes Super Admin. Every tenant route must return 401 without a session. The only public route is GraphiQL, which is dev-only. The guard covers the controller routes `AppModule` registers. The Swagger routes are covered by their own suite. These are metadata and route-table checks; the two-tenant suites remain the runtime proof of isolation. REST cross-tenant references (another tenant's customer, property, service or team) are now pinned as 404 alongside the GraphQL cases.

Swagger (`/docs`, `/docs-json`, `/docs-yaml`) is now mounted only outside production, the same rule as GraphiQL. In production none of the three is served. Elsewhere they are unchanged and document the same REST paths and operations.

Removed: the unimplemented `apps/worker` placeholder and the empty legacy `packages/ui/src/domain/` directory. Domain composition lives in `@clensy/web`.

## Laundry price preview & frozen line description (#159)

Amendment #164 to the [laundry lifecycle spec](../superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md) (§8.4.2, §8.4.3, §8.4.5).

**Saved line name.** `priceLaundryOrder` copies the catalog name onto each line as `pricingSnapshot.description`, inside its transaction:
- a base-service line gets `Service.name`;
- an add-on line gets `AddOn.name + " (add-on)"`, the same string invoice lines use.

Renaming the service or add-on later does not change it. If a name can't be read in the caller's tenant, pricing fails with a 400 and nothing is written. Lines priced before the migration were filled with the name as it was **when the migration ran**, not when they were priced.

**Price preview.** `previewLaundryOrderPrice(input: PriceLaundryOrderInput!)` is a read-only estimate for TENANT_OWNER, OPS_MANAGER and SCHEDULER, the same roles as pricing.
- It runs the same checks, quantity rules, amount function and error order as `priceLaundryOrder`. Both go through one private `quote` helper.
- It works only on a `WEIGHED` order with a recorded weight.
- It writes nothing: no transaction, lock, line, status, total or audit event.
- Each line shows the **current** catalog name. After pricing, the saved `description` is what counts.
- A repeated add-on is quoted as its own line, exactly as pricing treats it.

**Guards.** The query is classified in the root-operation inventory, the release-gate role matrix and probes, the tenant-read authorizer sweep, and the laundry/billing schema guard. The release-gate outcome classifier has one rule limited to `previewLaundryOrderPrice`. That rule reads each line's single `serviceId`/`addOnId` target and never treats the money total as a count.

## Positive laundry weight (#155)

Amendment #164 to the [laundry lifecycle spec](../superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md) (§8.4.1).

`weighLaundryOrder` now rejects a zero weight. `WeighLaundryOrderInput.weightGrams` is `@IsInt() @Min(1)`, and `LaundryOrdersService.weigh` throws `BadRequestException('weightGrams must be a positive integer')` for a non-integer or a value below 1, before it opens a transaction. Roles, the `RECEIVED`/`WEIGHED` status rule and the mutation input are unchanged. There is no migration: `ck_laundry_order_weight_non_negative` stays `>= 0`, and orders already stored with `0` grams are not rewritten. The release-gate and tenant-isolation suites were not changed; no probe weighs `0`.

## Laundry invoice payments & refunds (#39)

Shipped in this slice (PR [#220](https://github.com/rexescario-dev/clensy-platform/pull/220)). It adds an append-only `Payment` ledger per invoice (`PAYMENT` and `REFUND` entries) in a new `payments` module, and the staff mutations `recordInvoicePayment` (`TENANT_OWNER`, `OPS_MANAGER`, `FINANCE`, `CUSTOMER_SUPPORT`) and `refundInvoicePayment` (`TENANT_OWNER`, `FINANCE`). `Invoice.amountPaidMinorUnits` and `paymentStatus` are now derived server-side from the ledger in the write transaction; the status gains `OVERPAID` and `REFUNDED`. Payments are read through the nested `Invoice.payments` connection. Writes carry a per-tenant idempotency key. Recording a payment does not change the laundry order's status. The migration `CreatePayments` adds `payment_entity`, its three enums and the two `invoice_payment_status_enum` values; see [database migrations](../development/database-migrations.md#1791043200000-createpayments).

- Spec (Accepted): [2026-11-02-laundry-payments-design.md](../superpowers/specs/2026-11-02-laundry-payments-design.md), with Amendment #39 in [2026-09-06-laundry-invoices-design.md](../superpowers/specs/2026-09-06-laundry-invoices-design.md#9-amendment-39--payment-recording)
- Plan (Accepted): [2026-11-02-laundry-payments-plan.md](../superpowers/plans/2026-11-02-laundry-payments-plan.md)
- Current behavior: [laundry orders](../features/laundry.md#payments-and-refunds-39)

## E2E database isolation & development owner seeder (#227)

Shipped in this slice (PR [#228](https://github.com/rexescario-dev/clensy-platform/pull/228)).

- **The e2e suites stop sharing `clensy`.** They run only against a Test database: `clensy_test` by default, or another name matching the Test-database rule, taken from the launch environment and never from a file.
- **Setup is automatic.** Jest's `globalSetup` creates `clensy_test` if it is missing, migrates it and confirms nothing is pending.
- **Every e2e connection is checked.** A two-stage `DataSource` guard, installed for every e2e test, refuses any connection outside a Test database. It checks before connecting and confirms `current_database()` after.
- **CI:** the **Release gate** and **API e2e** jobs now use `clensy_test`; their names are unchanged.
- **New command: `pnpm db:seed:dev-owner [--reset-password]`.** It creates or verifies one development `TENANT_OWNER` of the Bootstrap tenant from `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD`. It refuses production, Test databases and non-local hosts, and nothing runs it automatically.
- **Unchanged:** the API's runtime behavior, its schema (no migration) and `pnpm db:seed`.

- Spec (Accepted): [2026-11-06-e2e-database-isolation-dev-owner-design.md](../superpowers/specs/2026-11-06-e2e-database-isolation-dev-owner-design.md)
- Plan (Accepted): [2026-11-06-e2e-database-isolation-dev-owner-plan.md](../superpowers/plans/2026-11-06-e2e-database-isolation-dev-owner-plan.md)
- Current behavior: [testing and CI](../development/testing-and-ci.md#api-end-to-end-suites) and [local development](../getting-started/local-development.md#development-and-e2e-databases)

## GraphQL error stack traces (#236)

Shipped in this slice (PR [#238](https://github.com/rexescario-dev/clensy-platform/pull/238)).

- **Stack traces are opt-in.** GraphQL error responses include `extensions.stacktrace` only when `APP_DEBUG` is exactly `true`. Before, Apollo added them whenever `NODE_ENV` was not `production`, so the local Compose stack (`NODE_ENV=development`) returned them by default.
- **Never in production.** `NODE_ENV=production` always suppresses them, even with `APP_DEBUG=true`. Production is matched after trimming and lowercasing, so `Production` also counts.
- **Explicit setting.** The API passes `includeStacktraceInErrorResponses` to Apollo itself, read through `ConfigService` when the GraphQL module is configured (`forRootAsync`). The process environment wins over `apps/api/.env`.
- **Unchanged:** error message, path, locations, code, `status` and `originalError`; GraphiQL, Swagger and SQL logging (`APP_DEBUG=true` still turns that on too); the schema (no migration). There is no new environment variable.

- Spec (Accepted): [2026-11-26-graphql-error-stacktrace-design.md](../superpowers/specs/2026-11-26-graphql-error-stacktrace-design.md)
- Plan (Accepted): [2026-11-26-graphql-error-stacktrace-plan.md](../superpowers/plans/2026-11-26-graphql-error-stacktrace-plan.md)
- Current behavior: [local development](../getting-started/local-development.md#debugging)

## Customer search by email and phone (#182)

Shipped in this slice. `CustomerType.email` and `CustomerType.phone` are `@FilterableField`s, so the root `customers` connection's `CustomerFilter` accepts them (and, as the library's consequence, `CustomerSortFields` and the customer relation filters on bookings, invoices and laundry orders do too). The intake customer picker uses them: an `or` of `fullName`, `phone` and `email` `iLike`, plus an exact-email read pinned first. Tenant isolation is unchanged: the client filter is AND-ed with the tenant read authorizer's filter, for the nodes and the `totalCount`. No new endpoint, migration or index; each search statement stays under 100 ms p95 at 10,000 customers per tenant.

- Spec (Accepted): [laundry orders lifecycle, Amendment #182 §9](../superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md#9-amendment-182--customer-search-by-name-phone-and-email)
- Plan (Accepted): [2026-12-10-laundry-intake-customer-search-email-phone-plan.md](../superpowers/plans/2026-12-10-laundry-intake-customer-search-email-phone-plan.md)
- Current behavior: [`apps/web/README.md`](../../apps/web/README.md) (laundry intake dialog)

## Laundry collection & return delivery logistics (#42)

Shipped in this slice. It adds collection and return-delivery legs to laundry orders, in a new `logistics` module, and changes the laundry and billing behavior around them.

- **New status and intake.** `AWAITING_COLLECTION` is a creation-only order status: the only edges out are `RECEIVED` (collection completed or cancelled) and `CANCELLED`. `receiveLaundryOrder` accepts `intakeMethod` (`DROP_OFF`, the default, or `COLLECTION`), `collection` (required exactly when `intakeMethod = COLLECTION`) and `returnDelivery` (required exactly when `fulfillmentType = DELIVERY`). This breaks a client that sends `DELIVERY` without `returnDelivery`; `apps/web` is updated in the same slice. A `CUSTOMER_SUPPORT` intake may set `scheduledAt` but not `assignedStaffId` (`ForbiddenException`).
- **GraphQL.** Queries `laundryLogistics(laundryOrderId)` (all six tenant roles) and `assignableLaundryLogisticsStaff` (`TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`). Mutations: `createLaundryReturnDeliveryLeg`, `scheduleLaundryLogisticsLeg`, `assignLaundryLogisticsStaff`, `startLaundryLogisticsLeg`, `failLaundryLogisticsLeg` and `cancelLaundryLogisticsLeg` (`TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`); `completeLaundryLogisticsLeg` (those three plus `CUSTOMER_SUPPORT`); `changeLaundryLogisticsFee` (`TENANT_OWNER`, `OPS_MANAGER`, `FINANCE`). `tenantId` is not a GraphQL field. Each leg carries an append-only history (`events`) that records the acting staff member separately from the assigned one.
- **Order coupling.** Completing a collection leg moves the order `AWAITING_COLLECTION` to `RECEIVED`; cancelling it does the same (audit `laundry_order.received_without_collection`). Completing a return-delivery leg moves `AWAITING_DELIVERY` to `COMPLETED`. Logistics writes the order only through `LaundryOrdersService`, on the caller's transaction, under the order row lock.
- **`completeLaundryOrder` guard.** From `AWAITING_DELIVERY` it is refused with "Complete or cancel the return delivery to complete this order" while the order has an open return-delivery leg (any status except `COMPLETED` and `CANCELLED`). A `DELIVERY` order with no leg, or a cancelled one, completes as before.
- **Fee lines and the fee lock.** Each leg with a fee above zero becomes one invoice line when the invoice is generated: `kind` is `COLLECTION_FEE` or `RETURN_DELIVERY_FEE`, `unit` `FLAT`, quantity 1, description "Collection" or "Return delivery". `InvoiceLine.kind` (default `ORDER_LINE`) is filterable and sortable, the lines sort `kind`, `createdAt`, `id`, and a partial unique index allows at most one fee line of each kind per invoice. `changeLaundryLogisticsFee`, and a non-zero fee on `createLaundryReturnDeliveryLeg`, are refused with `ConflictException` while the order has an active invoice. Correction path: void the invoice (#222), change the fee, generate the replacement.
- **Invoice generation inside its transaction.** `generateInvoiceFromOrder` now locks the order, checks eligibility, reads the fees, builds the lines and computes the totals inside one transaction, so a fee change and a generation for one order serialize. `AWAITING_COLLECTION` is an excluded status.
- **Invoice-total ceiling.** Generation refuses a subtotal or total above 2,147,483,647 minor units (the `integer` column bound) with "Invoice total exceeds the maximum of ₱21,474,836.47", before an invoice number is allocated.
- **Migration:** `1791216000000-CreateLaundryLogistics`: the `AWAITING_COLLECTION` enum value, the two logistics tables, `laundry_order_entity."intakeMethod"` (existing orders become `DROP_OFF`) and `invoice_line_entity.kind` (existing lines become `ORDER_LINE`). Its `down()` refuses while any leg, collection order or fee line exists. See [database migrations](../development/database-migrations.md#1791216000000-createlaundrylogistics).

- Spec (Accepted): [2026-12-11-laundry-logistics-design.md](../superpowers/specs/2026-12-11-laundry-logistics-design.md), with Amendment #42 in [2026-09-06-laundry-orders-lifecycle-design.md](../superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md#10-amendment-42--collection-intake-and-logistics-coupling) and [2026-09-06-laundry-invoices-design.md](../superpowers/specs/2026-09-06-laundry-invoices-design.md#11-amendment-42--logistics-fee-lines)
- Plan (Accepted): [2026-12-11-laundry-logistics-plan.md](../superpowers/plans/2026-12-11-laundry-logistics-plan.md)
- Current behavior: [laundry orders](../features/laundry.md#collection-and-return-delivery-42)

## Malformed IDs and error reasons (#272 §4–§5)

Shipped in this slice. Two changes to the API's error contract. The dialog-height part of #272 (§6) shipped earlier, in PR [#274](https://github.com/rexescario-dev/clensy-platform/pull/274).

- **Malformed IDs and values are a 400.** A value Postgres cannot convert to its column type (SQLSTATE `22P02`, in practice a non-UUID string where an ID is expected) is answered with one fixed error instead of a 500 or `INTERNAL_SERVER_ERROR`. REST returns 400 with `{ error: 'Bad Request', message: 'Invalid ID or value format.', statusCode: 400 }`. GraphQL returns `extensions.code: 'BAD_REQUEST'`, that body in `extensions.originalError`, and the same top-level message. The response never repeats the value or Postgres's text. This covers REST handlers, root queries and mutations, and relation fields, through one global interceptor (`apps/api/src/platform/errors/`). The interceptor only replaces the thrown error and never retries or continues a request. `createProperty`, `createBooking` and `POST /bookings` with a malformed customer ID are tested to write nothing.
- **Comparisons and diagnostics.** This holds for every comparison that raises `22P02`: `eq`, `neq`, `in`, `notIn`, `gt`, `gte`, `lt` and `lte`. Each mapped error writes one server-side warning per failed statement. It names the SQLSTATE, the Postgres routine, the request kind, the handler and the statement's SQL text (client values appear only as placeholders), and never the submitted value or Postgres's message.
- **Unchanged:** every other error, including the existing `23505` mappings and every `HttpException` a service throws; `like`, `notLike`, `iLike` and `notILike` on an ID field (still `INTERNAL_SERVER_ERROR`); ID fields keep `@IsString()` (no UUID validation); stack-trace behavior.
- **Error reasons.** A refusal can carry a machine-readable `reason` beside its message: the body is `{ error, message, reason, statusCode }`, read at `extensions.originalError.reason` in GraphQL. The first reason is `INVOICE_TOTAL_TOO_LARGE`, on the invoice-total ceiling refusal; its message, status and code are unchanged. Reasons are append-only: never renamed and never reused for another meaning.
- **Web.** The Generate invoice action recognises the ceiling refusal by its reason, no longer by matching the message text. What the user sees is unchanged.

- Spec (Accepted): [2026-12-11-error-contracts-dialog-height-design.md](../superpowers/specs/2026-12-11-error-contracts-dialog-height-design.md), §4 and §5
- Plan (Accepted): [2026-12-12-error-contracts-api-plan.md](../superpowers/plans/2026-12-12-error-contracts-api-plan.md)
- Current behavior: [laundry orders](../features/laundry.md#invoices-and-fee-lines) (invoice-total ceiling)

## Customer laundry history, balance & loyalty figures (#41)

Shipped in this slice. The customer drawer shows what a customer owes, informational loyalty figures and their laundry orders. Everything is calculated on read; there is no migration, stored counter or backfill.

- **GraphQL.** Two root queries, `customerBalance(customerId)` (`outstandingMinorUnits`, `creditMinorUnits`) and `customerLoyalty(customerId)` (`paidTransactionCount`, `lifetimeSpendMinorUnits`). Roles: `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `CUSTOMER_SUPPORT` and `ANALYST`, the five that can open a customer. A missing customer and another tenant's customer are both `null`. Amounts are `Float`, always whole minor units, because a sum can pass the 32-bit `Int`.
- **Balance.** Outstanding and credit are summed separately over the customer's invoices, except `VOID` and `REFUNDED`, and never netted. `Invoice.amountDueMinorUnits` and the balance now share one amount-due function; the field's value is unchanged.
- **Loyalty.** A new `loyalty` module counts the orders that still hold money after refunds and sums that money. It reads billing's `RetainedAmountReader`, and a guard test stops any other module importing it. There are no points, tiers or rewards.
- **Web.** The `/app/customers` drawer gains Balance, Loyalty and Laundry history sections. Each loads and fails on its own, and a history row opens the order. The drawer is wider, 760 px.
- **Release gate.** Both queries are in the role and cross-tenant matrices. The gate compares their figures exactly, because they carry no ID.

- Spec (Accepted): [2026-12-24-customer-laundry-history-loyalty-design.md](../superpowers/specs/2026-12-24-customer-laundry-history-loyalty-design.md)
- Plan (Accepted): [2026-12-24-customer-laundry-history-loyalty-plan.md](../superpowers/plans/2026-12-24-customer-laundry-history-loyalty-plan.md)
- Current behavior: [laundry orders](../features/laundry.md#customer-balance-and-loyalty-figures-41)

## Laundry promotions & discounts (#40)

On branch `feat/40-promotions`: approved in code review (M7), not yet merged. Staff can take money off a priced laundry order through a promotion, and the invoice carries the discount.

- **Promotions.** A new `promotions` module owns `Promotion` (tenant master data: percentage or fixed amount, start and optional end, minimum amount and weight, optional service, total and per-customer limits, a stored `ACTIVE` or `INACTIVE` status) and `AppliedPromotion` (the immutable snapshot of what was applied). A promotion is deactivated, never deleted. Its state (Running, Scheduled, Ended, Used up, Inactive) is derived on read; there is no job.
- **Discount.** The base is the order lines total (`LaundryOrder.totalMinorUnits`); collection and return-delivery fees are never discounted. A percentage rounds half up; a fixed amount is capped at the base; a discount of 0 is refused. One promotion per order.
- **Applying and removing.** Staff apply by code or, for a promotion without a code, by selection, and remove it again. Both are allowed only on a changeable order: billable, with no active invoice. A fixed, ordered list of eligibility rules gives one machine-readable refusal reason per refusal. Apply and remove lock the order, then the promotion, so the limits hold under concurrency. A use is released only by staff removal.
- **Invoice.** Generation copies the applied discount, with the new `discountDescription` and `appliedPromotionId`, onto the invoice. The invoice total is the subtotal minus the discount.
- **GraphQL.** `promotions`, `promotion`, `laundryOrderAppliedPromotion` (all six tenant roles); `createPromotion`, `updatePromotion`, `deactivatePromotion`, `reactivatePromotion` (`TENANT_OWNER`, `OPS_MANAGER`); `applyPromotionToLaundryOrder`, `removePromotionFromLaundryOrder`, `selectablePromotionsForLaundryOrder` (those two and `SCHEDULER`, `FINANCE`). The new operations are classified in the authorization and tenant-isolation guards and the release gate.
- **Web.** A `/app/promotions` page for the six tenant roles, a Promotion section on `/app/laundry/[id]`, and a Discount row on the invoice card and the `/app/billing` drawer. Dates are entered and shown in Asia/Manila.
- **Migration:** `1791302400000-CreatePromotions`: the two promotion tables, and `invoice_entity."discountDescription"` and `"appliedPromotionId"` (existing invoices keep discount 0 and both null). Its `down()` refuses while any promotion, any applied promotion or any invoice with a non-zero discount exists. See [database migrations](../development/database-migrations.md#1791302400000-createpromotions).

- Spec (Accepted): [2026-12-26-laundry-promotions-design.md](../superpowers/specs/2026-12-26-laundry-promotions-design.md)
- Plan (Accepted): [2026-12-26-laundry-promotions-plan.md](../superpowers/plans/2026-12-26-laundry-promotions-plan.md)
- Current behavior: [laundry orders](../features/laundry.md#promotions-and-discounts-40)

## Laundry reporting & operational insights (#43)

On branch `feat/43-laundry-reporting`: approved in code review (M7), not yet merged. Four roles can read eight laundry reports for a range of Manila dates, over GraphQL and on a Reports page.

- **Reports.** Period summary, payments, paid and unpaid, service and add-on usage, promotion usage, customer activity, customer ranking and deliveries. Each is calculated when it is read; there is no stored aggregate. Billed amounts are dated by invoice issue date and leave out `VOID` invoices, money by payment date, and volume and usage by pricing time.
- **As recorded now.** Catalog, price and promotion edits never change a figure. Later voids, cancellations, rejections, payments and refunds can change a past period.
- **GraphQL.** `laundryPeriodSummary`, `laundryPaymentReport`, `laundryReceivablesReport`, `laundryServiceUsageReport`, `laundryPromotionUsageReport`, `laundryCustomerActivity`, `laundryCustomerRanking` and `laundryDeliveryReport`, for `TENANT_OWNER`, `OPS_MANAGER`, `FINANCE` and `ANALYST`. All are nullable, and there is no mutation. The three lists are paged connections without `filter` or `sorting`, and the breakdowns inside a report are plain lists: two exceptions recorded as Amendment #43 of the paginated collections spec.
- **Structure.** A new `reporting` module with no table combines read-only readers exported by `billing`, `payments`, `laundry`, `promotions`, `logistics` and `customers`. All reports in one request share one read-only snapshot.
- **Web.** `/app/reports`, last in the Operations group: four presets and two date fields, with the dates, grouping, ranking order and pages kept in the URL. Each section loads and fails on its own.
- **Release gate.** The eight queries are in the role and cross-tenant matrices. The gate compares exact figures, different for each tenant, on a fixture day of their own.
- **Migration:** `1791388800000-AddLaundryReportingIndexes`: three indexes and no other schema change. Building them blocks writes to the three tables. See [database migrations](../development/database-migrations.md#1791388800000-addlaundryreportingindexes).

- Spec (Accepted): [2026-12-29-laundry-reporting-design.md](../superpowers/specs/2026-12-29-laundry-reporting-design.md)
- Plan (Accepted): [2026-12-29-laundry-reporting-plan.md](../superpowers/plans/2026-12-29-laundry-reporting-plan.md)
- Current behavior: [laundry orders](../features/laundry.md#reports-43)
