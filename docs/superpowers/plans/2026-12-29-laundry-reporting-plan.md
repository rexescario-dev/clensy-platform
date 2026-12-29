# Laundry Reporting & Operational Insights — Implementation Plan (M4, #43)

- **Status:** **Accepted**, revision 5, 2026-12-29 (M5 round 4, scoped to two wording corrections directed by the owner); see "M5 record". M6 is not authorized yet.
- **Tracking:** #43. **Branch and worktree:** `feat/43-laundry-reporting`, from `main` at `a6c2263`, in `.worktrees/feat-43-laundry-reporting`.
- **Implements:** [Laundry reporting](../specs/2026-12-29-laundry-reporting-design.md), Accepted, revision 4, committed in `ebdc3d2`, SHA-256 `34496aa140f5429604c9dab1640dd28bebc94be9d73ca312e7955385683078d8`. "§" means this spec. **If this plan and the spec disagree, the spec wins** and the plan is revised.
- **Also implements:** [Paginated collections RFC](../specs/2026-08-28-paginated-graphql-collections-design.md) §12, Amendment #43, Accepted, in the same commit. Cited as "RFC §12".
- **Owner decisions:** the owner confirmed all 17 §5.1 calls on 2026-12-29, unchanged, with route B (the RFC amendment) for call 11. That meets §9's condition for M4. The spec file predates the answer and still reads "Pending".
- **Relies on, unchanged:** the Accepted specifications in that spec's "Depends on" row.
- **Authorization boundary:** the owner asked for M4 and M5 only. M6, commits, push, PR, merge and closeout each need their own go-ahead.
- **Pre-validation:** none claimed. The code was read at `a6c2263`; no command in this plan was run.

## Goal

Build `modules/reporting` and the read contracts it needs, so that four roles can read eight laundry reports over GraphQL and on a Reports page at `/app/reports`. Every figure is calculated on read, for one tenant and one range of Manila dates, and the reports reconcile exactly.

## Constraints

**SHALL**
- Refuse a bad range with 400 `BAD_REQUEST` before any data is read (§4.1).
- Take every figure in one response from one consistent snapshot, including when one GraphQL document asks for several reports (§4.2 rule 3).
- Sum exactly, and fail beyond `Number.MAX_SAFE_INTEGER`. Money and weight fields use `Float`, never `Int` (§4.2 rule 4).
- Name invoice money gross, fees, subtotal, discount or net; never "total" or "revenue" alone (§4.2 rule 5).
- Use billing's existing amount-due and receivable rules (§4.5 rule 1).
- Calculate each quantity in the module that owns its rows, behind a contract that names no reporting concept (§4.10).
- Filter by tenant and range in the database, with an index for each filter (§4.10).
- Allow exactly `TENANT_OWNER`, `OPS_MANAGER`, `FINANCE` and `ANALYST` on all eight queries (D4).
- Fail the promotion report when a discounted invoice has no traceable promotion (§4.7).

**SHALL NOT**
- Write anything, take a lock that blocks a write, or add a table, a mutation, or a relation field on an existing type (§2, §4.2 rule 2, §4.9).
- Read `Service`, `AddOn`, `PricingRule` or `Promotion` data (§4.2 rule 6).
- Read another module's tables, entities or repositories from `modules/reporting`, or import `modules/reporting` from any other module (§4.10).
- Add exports, charts, caches, stored aggregates or `filter`/`sorting` arguments (§2, §4.9).
- Change orders, invoices, payments, promotions, logistics or loyalty behavior.
- Add a stored aggregate if a performance condition is missed. The result is documented and the spec returns to M2/M3 (§4.10).

## Verified while planning

- **Ranges and indexes.** `idx_laundry_order_tenant_created` and `idx_invoice_tenant_issue` already support created orders and invoices by issue date. Nothing supports lines by (`tenantId`, `createdAt`), payments by (`tenantId`, `paidAt`) or logistics events by (`tenantId`, `occurredAt`).
- `laundry_logistics_event_entity` has no direction. It comes from the leg, through `legId`.
- `invoice_line_entity` has no `tenantId`. It is reached through `invoiceId` (`IDX_invoice_line_invoice_id`).
- `computeCustomerBalance`, `amountDueMinorUnits` and `NON_RECEIVABLE_PAYMENT_STATUSES` (`billing/domain/`) are pure functions and constants that work on rows, not SQL.
- `PaymentsModule` exports nothing today. `BillingModule`, `LaundryModule`, `CustomersModule`, `PromotionsCoreModule` and `LogisticsCoreModule` export application services. None of them imports a reporting module, so the new edges are acyclic.
- `promotions.module-graph.spec.ts` limits what billing may import from promotions, and forbids the promotions core from reaching laundry, billing or catalog. A new reader in the core breaks neither rule.
- `SUM(integer)` is `bigint`, read as text. `RetainedAmountReader` shows the safe-integer check.
- **Paging in nestjs-query 9.5.0.**
  - `ConnectionType.createFromPromise(queryMany, query, count)` accepts any functions. It asks for `limit + 1` rows, and calls `count` only when `totalCount` is read.
  - A missing or zero `limit` gives an empty page with `totalCount` 0, so a client that sends only `offset` would see nothing unless the resolver fills in the default.
  - `OffsetPaging` checks only that both values are integers. A negative offset reaches the query function.
- `ClampPagingLimitPipe` clamps `value.paging`. It works on a whole `@Args()` object and does nothing for a separate `@Args('paging')` parameter. `customerProperties` uses the separate form; that is outside this slice.
- **Pinned counts that change:** the root-operation count of 88 becomes 96; the inventory comment's 30 queries become 38; the release gate's `matrixKeys` count of 90 becomes 98.
- **Guards that react to the new surface:** `root-operation-authorization`, `tenant-read-authorizers` ("accounts for every object-typed field"), `paginated-collections-allowlist`, `two-tenant-release-gate`, and the release gate's outcome classifier, which rejects any result without an `id`.
- The six plain object lists on today's schema are those in RFC §12.3. No test compares them with the schema today.
- The latest migration is `1791302400000-CreatePromotions`. #292, in progress on its own branch, changes only `apps/web/lib/laundry-promotion*` and its documents.
- **Web:** `useLaundryOrderListUrlState` is the URL-state precedent (pure parse and serialize, native `replaceState`). `formatMinorUnits` already shows a minus sign, and `formatWeightGrams` shows kilograms. A customer opens at `/app/customers?detail=<id>`. `canViewPath(principal, '/app/customers')` is already false for `FINANCE`.
- `test/customer-search.performance.e2e-spec.ts` is the precedent for opt-in performance evidence.

## Planning decisions for M5 to confirm

File names, type names and structure here are planning choices, not product contracts.

- **P1. Module wiring.** `ReportingModule` imports `BillingModule`, `PaymentsModule`, `LaundryModule`, `CustomersModule`, `PromotionsCoreModule` and `LogisticsCoreModule`, and exports nothing. Only `AppModule` imports it. Each owning module gains one exported reader.
- **P2. Snapshot.** All reports selected in one GraphQL request run as one batch, in one transaction that lasts only as long as the batch (§4.2 rule 3).
  - **`ReportSnapshot.runAll(works)`** does the database part. Each work is `(manager: EntityManager) => Promise<T>`. It takes one connection, opens a `REPEATABLE READ`, `READ ONLY` transaction, and runs the works one after another, each in its own savepoint. A failed work rolls back to its savepoint and the next one still runs (§4.9). It returns one settled result per work. The connection goes back to the pool in a `finally`, and is discarded if ending the transaction fails. TypeORM 1.1.0 swallows rollback errors and has no public way to discard a connection, so M6 must detect the failure itself; ending the raw client from `queryRunner.connect()` before `release()` is one route. If the transaction cannot be opened, every work fails.
  - **`ReportRequestBatch`** collects the works of one request, keyed by the HTTP request object. It has `begin(request)`, `end(request)` and `run<T>(request, work): Promise<T>`.
    - An Apollo plugin in `modules/reporting` calls `begin` when one of the eight report fields starts on `Query`, and `end` when that field settles, through `willResolveField` and the callback it returns. `graphql` starts every root field in one synchronous pass, so all reports have begun before any of them can call `run`. Aliases, fragments and `@skip` need no handling. The callback runs for each field even when another field has already failed the response.
    - The batch starts only when every begun report has either called `run` or settled, for example because its guard or its range refused it. By then no report still needs a connection of its own, and fields that are not reports are never waited for. So the batch never holds a connection while waiting for another.
    - Nothing can arrive late, because a report calls `run` only between its own `begin` and `end`. A `run` without a `begin` throws and opens nothing. The entry is removed once every report has ended.
  - The resolver parses the range first, then calls `run`. A request whose reports are all refused opens no transaction.
  - Every reader takes the manager as its first argument.
- **P3. Shared helpers in `platform/`.**
  - `platform/time/instant-range.ts`: `interface InstantRange { from: Date; before: Date }`, inclusive start and exclusive end.
  - `platform/database/exact-number.ts`: `toExactNumber(value: string, label: string): number` and `addExact(a: number, b: number, label: string): number`. Both throw `RangeError` when the result is not a safe integer. Existing private copies elsewhere are left alone.
- **P4. Range and buckets**, pure, in `reporting/domain/`.
  - `parseReportRange(startDate: string, endDate: string): ReportRange` throws `BadRequestException`. `ReportRange` is `{ startDate, endDate, instants: InstantRange }`.
  - `reportBuckets(range, granularity): { startDate, endDate }[]`. Calendar arithmetic uses UTC dates only, and Manila is the fixed +08:00 offset, as in `apps/web/lib/manila-time.ts`.
- **P5. Readers.** Each takes `(manager: EntityManager, range: InstantRange, tenantId: string)` unless shown otherwise. A date key is the Manila date `YYYY-MM-DD`, computed in SQL with `AT TIME ZONE 'Asia/Manila'`.

  | Reader (owning module) | Method | Returns |
  | --- | --- | --- |
  | `BilledAmountsReader` (billing) | `listByDate` | `{ date, invoiceCount, grossMinorUnits, feesMinorUnits, subtotalMinorUnits, discountMinorUnits, netMinorUnits }[]` |
  | | `sumFeesByKind` | `{ collectionFeeMinorUnits, returnDeliveryFeeMinorUnits }` |
  | | `readStanding` | `{ statuses: { paymentStatus, invoiceCount, netMinorUnits, amountPaidMinorUnits }[], outstandingMinorUnits, creditMinorUnits }` |
  | | `listDiscounted` | `{ invoiceId, customerId, appliedPromotionId: string \| null, discountMinorUnits }[]` |
  | | `customerIdsByInvoice(manager, invoiceIds, tenantId)` | `Map<string, string>` |
  | `PaymentSumsReader` (payments) | `sumByDate`, `sumByMethod`, `sumByInvoice` | the key plus `{ receivedMinorUnits, refundedMinorUnits }[]` |
  | `LaundryActivityReader` (laundry) | `listPricedByDate` | `{ date, orderCount, weightGrams }[]` |
  | | `listLineUsage` | `{ kind: 'SERVICE' \| 'ADD_ON', itemId, name, orderCount, weightGrams, itemCount, lineAmountMinorUnits }[]` |
  | | `countCreatedByCustomer` | `{ customerId, orderCount }[]` |
  | `AppliedPromotionReader` (promotions core) | `findSnapshots(manager, ids, tenantId)` | `{ id, promotionId: string \| null, name, code, appliedAt }[]` |
  | `LogisticsEventCountsReader` (logistics core) | `countByDirection` | `{ direction, type, count }[]` |
  | `CustomerNamesReader` (customers) | `findNames(manager, ids, tenantId)` | `Map<string, string>` |

  - `readStanding` reads the range's counted invoices as rows (at most one per invoice) and passes the receivable ones to `computeCustomerBalance`. The formula therefore exists once.
  - Which statuses each laundry method leaves out follows §3. `listPricedByDate` and `listLineUsage` leave out `CANCELLED`. `countCreatedByCustomer` leaves out `CANCELLED` and `REJECTED`.
- **P6. Query shape.** Each range query starts from the table that holds the date, using its (`tenantId`, date) index. It reaches related rows (invoice lines, an order's status and weight, a leg's direction, rows by id) by a `LATERAL` lookup per row.
  - PostgreSQL turns a simple `LATERAL` subquery into an ordinary join, and may then hash-join over a sequential scan. So every such lookup MUST carry a construct that prevents this: an aggregate, `LIMIT 1` or `OFFSET 0`. A comment in the query says why.
  - Task 6 tests the plans. If one still scans sequentially, first correct the query shape with the same results, re-running the reader and service suites. Only then add an index (§4.10). Nothing else may be relaxed.
- **P7. Migration `1791388800000-AddLaundryReportingIndexes`.** It adds three plain indexes, also declared with `@Index` on their entities, and `down()` drops them. No other schema change.
  - `idx_laundry_order_line_tenant_created` on `laundry_order_line_entity` (`tenantId`, `createdAt`)
  - `idx_payment_tenant_paid` on `payment_entity` (`tenantId`, `paidAt`)
  - `idx_laundry_logistics_event_tenant_occurred` on `laundry_logistics_event_entity` (`tenantId`, `occurredAt`)
- **P8. Ordering and paging in reporting.** The three lists are ordered in memory by pure comparators in `reporting/domain/`, then cut to the page. §4.10 gives reporting the ordering and paging. The sets are bounded: usage by the catalog items used in the range, the other two as §4.10 says. Ids compare as plain strings (`<`), which matches PostgreSQL's `uuid` order.
- **P9. Connection.** Each list's `ConnectionType` and `PageType` come from `QueryArgsType(RowType, { disableFilter: true, disableSort: true, enableTotalCount: true, pagingStrategy: OFFSET, defaultResultSize: PLATFORM_PAGE_DEFAULT, maxResultsSize: PLATFORM_PAGE_MAX, connectionName })`. Each query has its own `@ArgsType()` class holding `startDate`, `endDate` and `paging`, received through one `@Args()`, so the platform clamp applies.
  - `createFromPromise` gets a slice of the ordered rows, and `count` returns their number. No count query is ever issued.
  - A missing `limit` becomes 20 and a missing offset 0. A negative offset is refused with 400. `limit` below 1 keeps the platform's existing behavior: an empty page.
  - The library needs one `@FilterableField` on each row type. It exposes no filter, and a test proves that.
- **P10. GraphQL shapes.** The eight root fields are nullable, so one failed report does not blank the others in the same document (§4.9). Object types: `LaundryPeriodSummary { totals, buckets }`, `LaundryPaymentReport { receivedMinorUnits, refundedMinorUnits, keptMinorUnits, methods }`, `LaundryReceivablesReport { outstandingMinorUnits, creditMinorUnits, statuses }`, `LaundryDeliveryReport { directions }`, `LaundryCustomerActivity`, and the row types `LaundryServiceUsageRow`, `LaundryPromotionUsageRow` and `LaundryCustomerRankingRow`. Dates are `String` arguments and fields in `YYYY-MM-DD`.
  - Enums: `LaundryReportGranularity` (`DAY`, `WEEK`, `MONTH`) and `LaundryCustomerRankingOrder` (`MONEY_KEPT`, the default, and `ORDERS`).
  - The four plain lists are `LaundryPeriodSummary.buckets`, `LaundryPaymentReport.methods`, `LaundryReceivablesReport.statuses` and `LaundryDeliveryReport.directions`.
- **P11. Release gate.** Report results have no `id`. The world gains one fixture day, `2001-03-05`, on which each tenant has an order with a line, an invoice with a fee and a traceable discount, a payment, and a logistics event, with different amounts in A and B. Nothing else in the suite writes in 2001. The discount uses a promotion of its own, because `two-tenant-world.e2e-spec.ts` pins the world promotion at one use.
  - Every report probe reads that day and expects its tenant's exact figures, so one row leaking from the other tenant changes a number.
  - `outcome.ts` gains a rule limited to the eight field names. It flattens the numeric leaves into `figures` (for example `nodes.0.discountMinorUnits`), and treats any other kind of leaf as `UNEXPECTED`. The probes have no cross-tenant input and say so.
- **P12. Web structure.**
  - Pure rules in `packages/web/src/reports/`: Manila presets, client range checks (the same limits as §4.1), and the label keys.
  - URL state in `apps/web/lib/use-reports-url-state.ts`, with the keys `from`, `to`, `by`, `rank`, `usagePage`, `promotionPage` and `customerPage`. Pages are 1-based, and defaults are omitted from the URL.
  - One component per section in `apps/web/components/reports/`, each with its own Apollo query, so each report is a separate request.
  - Copy in a new `reports` message namespace.
  - The default granularity is `WEEK`, the value in §4.11's sketch; the spec names no other.

## Review Focus

Inputs the spec implies that are most likely to go wrong. Each has a test in the task named.

1. **A client sends only an offset** (`paging: { offset: 20 }`). It gets the second page of 20, not an empty list. Task 7, A5.
2. **A negative offset.** It is refused with 400, never read from the end of the list. Task 7, A5.
3. **29 February.** 2024-02-29 is accepted and 2023-02-29 refused; a full leap year is 366 days and accepted. Task 1, R2.
4. **A URL page past the end**, after data shrinks. The section shows its empty state and keeps the pager, so the user can go back. Task 9, W5.
5. **Around midnight in Manila**, from a browser in another time zone. "Today" and "This month" use the Manila date. Task 8, W1.

## Files

**API, new**
- `apps/api/src/platform/time/instant-range.ts`, `apps/api/src/platform/database/exact-number.ts`
- `apps/api/src/platform/database/migrations/1791388800000-AddLaundryReportingIndexes.ts`
- In each owning module's `application/services/`: `billed-amounts-reader.ts`, `payment-sums-reader.ts`, `laundry-activity-reader.ts`, `applied-promotion-reader.ts`, `logistics-event-counts-reader.ts`, `customer-names-reader.ts`
- `apps/api/src/modules/reporting/`:
  - `domain/{report-range,report-buckets,period-summary,service-usage,promotion-usage,customer-ranking,report-roles}.ts`
  - `application/services/{report-snapshot,report-request-batch,laundry-summary-reports.service,laundry-list-reports.service}.ts`
  - `presentation/graphql/report-batch.plugin.ts`
  - `presentation/graphql/{laundry-reports.resolver,laundry-reports.args,laundry-reports.types}.ts`
  - `reporting.module.ts`, and `tests/`, including `reporting.import-boundary.spec.ts` and `reporting.module.di.spec.ts`
- `apps/api/test/helpers/laundry-reporting-fixture.ts`
- `apps/api/test/{add-laundry-reporting-indexes.migration,laundry-reporting.readers,laundry-reporting,laundry-reporting.graphql,laundry-reporting.performance}.e2e-spec.ts`
- `apps/api/test/release-gate/probes/reports.ts`

**API, changed**
- `billing`, `payments`, `laundry`, `customers`, `promotions-core` and `logistics-core` module files: provide and export one reader each
- The three entities of P7 (`@Index` only), and `app/app.module.ts`
- `test/helpers/root-operation-inventory.ts`, `test/root-operation-authorization.e2e-spec.ts`, `test/tenant-read-authorizers.e2e-spec.ts`, `test/paginated-collections-allowlist.e2e-spec.ts`, `test/laundry-billing.tenant-isolation.e2e-spec.ts` (the no-`tenantId` schema guard)
- `test/release-gate/{outcome,outcome.e2e-spec,role-matrix,two-tenant-world,probes/index}.ts`, and `test/two-tenant-release-gate.e2e-spec.ts` (the count)

**Client and web**
- `packages/client/src/operations/reports.graphql` (new), and the regenerated `src/generated/graphql.ts`
- `packages/web/src/reports/*` (new) with tests, `packages/web/src/i18n/messages/en/reports.ts` (new), `messages.ts`, `index.ts`, and the nav message key
- `apps/web/app/app/reports/page.tsx`, `apps/web/components/reports/*`, `apps/web/lib/use-reports-url-state.ts`, `apps/web/lib/nav-groups.ts`, and their tests

**Docs (Task 10):** `docs/features/laundry.md`, `docs/superpowers/README.md`, `docs/development/database-migrations.md`, `docs/architecture/overview.md`, `docs/history/shipped-slices.md`, `apps/web/README.md`, `packages/web/README.md`, and this plan.

**Must stay untouched:** every existing service, writer, policy and domain rule in the six owning modules; `modules/loyalty`; `modules/catalog`; `customerProperties`; `packages/ui`; both Accepted specs; `docs/workflows/**`; dependencies; CI configuration.

## Tasks, in order

Each code task writes its tests first, sees them fail for the stated reason, then implements. Every task is type `code` unless marked. No task is `configuration`. Each task leaves `AppModule` booting and the suites it touches passing, and ends in one local commit once commits are authorized. E2e runs use `DB_NAME=slice43_test` only, never `clensy` or `clensy_test`.

**Task 0 — Baseline** (docs/process)
- Confirm the branch, a clean tree and both spec hashes. Run `pnpm install --frozen-lockfile`.
- Run the "Full checks" on unchanged code and save the results in the evidence folder. Stop and report any failure.

**Task 1 — Range, buckets and exact numbers** (§4.1, §4.3; P3, P4)
- Fails first: R1–R4 (modules not found). Then the pure files.

**Task 2 — Indexes** (§4.10; P7)
- Fails first: M1 (no such index). Then the migration and the entity decorators.
- Also run `migration-files`, and the migration suites of the three tables: `create-payments`, `create-laundry-logistics`, `add-laundry-billing-tenant`.

**Task 3 — Owning-module readers** (§3, §4.10; P5, P6)
- Create the fixture helper first. It inserts initial rows with explicit dates by SQL. Later events in X4 go through the real application services. X1 seeds both of its states by SQL, because invoice generation always dates an invoice now.
- Fails first: E1–E6. Then the six readers and their module exports. Existing module DI and module-graph specs still pass.

**Task 4 — Reporting module and the five summary reports** (§4.2–§4.5, §4.8 activity, §4.9 delivery; P1, P2)
- Produces `LaundrySummaryReportsService` with `periodSummary(manager, range, granularity, tenantId)`, `paymentReport(manager, range, tenantId)`, `receivablesReport(manager, range, tenantId)`, `customerActivity(manager, range, tenantId)` and `deliveryReport(manager, range, tenantId)`. `manager` comes from `ReportSnapshot.runAll`, and `range` is a `ReportRange`.
- Fails first: B1–B3, S1–S6, and the summary parts of X1–X4.
- Then `ReportSnapshot`, `ReportRequestBatch`, the service, `ReportingModule` and the `AppModule` import.

**Task 5 — The three list reports** (§4.6–§4.8; P8)
- Produces `LaundryListReportsService` with `serviceUsage(manager, range, page, tenantId)`, `promotionUsage(manager, range, page, tenantId)` and `customerRanking(manager, range, order, page, tenantId)`. `page` is `{ limit, offset }`, and each returns `{ rows, totalCount }`. `rows` holds up to `limit` rows, and names are read only for the ranking rows returned.
- Fails first: L1–L5, and the list parts of X1–X4.

**Task 6 — Performance evidence** (§4.10, calls 10 and 17)
- `laundry-reporting.performance.e2e-spec.ts` runs only with `LAUNDRY_REPORTING_PERF=1`, and writes to `LAUNDRY_REPORTING_PERF_OUT`.
- It seeds one tenant with 50,000 orders spread evenly over three years, with their lines, invoices, payments and events, and runs `ANALYZE`. For each report and for a 31-day and a 366-day range, it captures every statement, records `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)`, and times the service call.
- It asserts Q1 and Q2 below, and records the machine and PostgreSQL version. It removes its tenant afterwards.
- The timed service call runs through `ReportSnapshot.runAll`, including opening and ending the transaction.
- If Q1 or Q2 fails, correct the query shape, then try an index, as P6 says, in this task's commit. If either still fails, **stop**: record the result and return the spec to M2/M3.
- It comes before the GraphQL and web work so that a miss is found early.

**Task 7 — GraphQL surface and guards** (§4.9; RFC §12; P9–P11)
- Fails first: A1–A9, and the guard suites, which see eight unclassified operations.
- Then the types, args, resolver, batch plugin, inventory, matrix, probes, fixture day, outcome rule and counts (96, 38, 98). The comment in `role-matrix.ts` that reads "85 GraphQL + 5 REST = 90" becomes 93, 5 and 98.
- `tenant-read-authorizers`: `CUSTOM_OBJECT_FIELDS` gains `LaundryPeriodSummary.totals` and the four plain lists, each with a reason. `CUSTOM_SURFACE_ENTITIES` is unchanged.
- `paginated-collections-allowlist`: the RFC §12.3 test (C1), and a `REPORT_CONNECTIONS` group checked like the root connections, with three differences: `filter` and `sorting` must be absent, there is no sort enum to check, and the field is nullable (P10).

**Task 8 — Client operations, web rules and URL state** (§4.11; P12)
- Fails first: W1–W4.
- Boot the API through the Task 7 suites to write `schema.gql`, then run `pnpm --filter @clensy/client codegen`. Expected: the generated diff holds only the new operations and types.

**Task 9 — Reports page and navigation** (§4.11)
- Fails first: W5–W8. Then the sections, the page, the nav entry and the messages.
- Check the page in a real browser at desktop and phone widths, against `slice43_test` data only, with the browser in a time zone other than Manila.

**Task 10 — Full verification and docs** (docs/process)
- Run the full checks, update the docs listed above, and record the results in this plan.
- M6 ends here, with status Ready for M7: the implementation is committed locally, and the verification evidence is recorded for independent review.

After M6 — Code Review (M7). This is a separate stage, not part of Task 10. A fresh independent reviewer on the most capable model, who implemented none of the change, reviews the local branch, as CLAUDE.md requires. The record gives one of the M7 prompt's two decisions. On 'Approved for merge', M7 ends as Reviewed — awaiting owner approval. On 'Returned for Revision', work goes back to M6. Neither decision authorizes a push, PR, merge or closeout.

M8 and M9 outcomes must still be recorded before any merge.

## Required tests

**Unit, API**
- **R1. Range edges:** 2026-12-01 to 2026-12-01 gives `from` 2026-11-30T16:00:00.000Z and `before` 2026-12-01T16:00:00.000Z.
- **R2. Refusals:** each is `BadRequestException`: `2026-1-01`, `2026-13-01`, 2026-02-30, 2023-02-29, an empty string, start after end, 367 days, 1999-12-31 and 2100-01-01. Accepted: one day, 366 days, all of 2024, 2000-01-01, 2099-12-31 and future dates.
- **R3. Buckets:** weeks start on Monday; first and last buckets are cut at the range's edges; a week and a month crossing 2026/2027; 366 daily buckets, oldest first; no gap or overlap.
- **R4. Exact numbers:** `9007199254740991` passes; `9007199254740992` and a sum passing it throw `RangeError`.
- **B1. Import boundary:** no other module imports `modules/reporting` except `AppModule`. No reporting file imports a path under another module's `infrastructure/`, an `*.entity` file, `Repository`, `InjectRepository` or `getRepository`, or contains a table name (`_entity`). Reporting imports nothing from `catalog`. A planted import of each kind is caught (self-check).
- **B2. DI:** `ReportingModule` resolves with its six imports, and exports nothing.
- **B3. Batch:** with `runAll` replaced by a fake: three reports begun, two `run` and one ended without `run` start one batch of two; no batch starts while a begun report has neither run nor ended; one failed work rejects only its own caller; if `runAll` itself fails, every caller is rejected; `run` without `begin` throws and starts nothing; the entry is gone after the last `end`; two requests never share a batch.
- **L1. Ordering:** each comparator's full tie-break chain, in both ranking orders: §4.6 (orders, line amount, service before add-on, id), §4.7 (discount, invoices, id), §4.8 (chosen value, other value, id).

**E2e, services on real Postgres**
- **M1. Migration:** `up` creates the three named indexes on the P7 columns and nothing else; `down` removes them; it round-trips with data present.
- **E1. Billing reader:** gross, fees, subtotal, discount and net per Manila date; `VOID` left out; zero-discount, fee-only and zero-total invoices; standing for every non-`VOID` status, with an overpaid invoice (credit) and a fully refunded one (neither figure).
- **E2. Payments reader:** `COMPLETED` rows only (a `PENDING` and a `FAILED` row are ignored); by date, method and invoice; a refund under its own method; a payment on a voided invoice counted.
- **E3. Laundry reader:** each pricing unit fills only its own column (§4.6); an order with several lines counts once; `CANCELLED` left out of priced orders and usage; `CANCELLED` and `REJECTED` left out of created orders; `LOST`, `DAMAGED`, `REFUNDED` and `AWAITING_COLLECTION` kept; the newest frozen name wins, and on an equal time the highest line id.
- **E4. Snapshots, events and names readers:** direction taken from the leg; two failures and a completion counted as such; ids of another tenant are absent from every result.
- **E5. Edges:** for every range method, rows 1 ms before `from` and at `before` are left out; rows at `from` and 1 ms before `before` are counted.
- **E6. Exactness:** money and weight sums above 2,147,483,647 are exact.
- **S1. Snapshot:** a row committed by another connection between two works of one `runAll` is not seen by the second; the next `runAll` sees it. A write fails with PostgreSQL error 25006. After a work fails with an SQL error, the next work succeeds in the same snapshot. After success, a failed work and a failed end of the transaction, the pool has no checked-out connection, and `pg_stat_activity` shows no open transaction from it.
- **S2. Period summary:** each total equals the sum of its buckets for `DAY`, `WEEK` and `MONTH`; every bucket is returned.
- **S3. Payments:** all six methods are returned, including unused ones; kept is received minus refunded.
- **S4. Receivables:** all five non-`VOID` statuses are returned, including unused ones; outstanding and credit are not netted.
- **S5. Activity:** a refund alone does not count as a customer who paid.
- **S6. Empty range:** every report gives zeros, or an empty list with `totalCount` 0.
- **L2. Usage:** one row per item; an item renamed in the range is one row with the newer name.
- **L3. Promotions:** one row per promotion; a customer with two invoices counts once; the name and code come from the latest `appliedAt`, then the highest id. A discounted invoice with a null pointer, a missing snapshot, or a snapshot with a null `promotionId` makes the report fail.
- **L4. Ranking:** partial and full refund; a refund of an earlier period's payment (negative, below zero); both orders; payments with no orders and the reverse; equal values across a page boundary, with no row repeated or lost over all pages.
- **L5. Names:** the ranking shows the customer's current name after a rename.
- **X1. Worked example:** every row of §4.12 for November and December, read as on 6 December, and the 4 December reading (2 invoices, gross and net ₱2,000).
- **X2. Reconciliation:** every equality stated in §4.3, §4.4, §4.5, §4.7, §4.8 and §4.9, on one mixed fixture; payment totals equal a raw `SUM` over payment rows.
- **X3. History does not change:** rename and reprice services and add-ons, replace pricing rules, edit and deactivate promotions. All eight results are deeply equal before and after.
- **X4. Later facts:** for each row of the §4.2 rule 8 table, the event is recorded through its real service, the named figures move and every other figure is equal. A back-dated payment on an invoice billed in the same period moves both sets. A back-dated payment leaves logistics counts unchanged.

**Performance (Task 6, opt-in)**
- **Q1.** For the 31-day range, no plan has a `Seq Scan` on the orders, order lines, invoices, invoice lines, payments or logistics events tables.
- **Q2.** For the 366-day range, each report's service call finishes within one second.

**E2e, HTTP and guards**
- **A1. Roles:** all seven roles on all eight queries; the four of D4 succeed, and every other role gets `FORBIDDEN`.
- **A2. Tenancy:** another tenant's rows never change a figure; proven by the release gate's fixture day, and by an e2e case that adds foreign rows and compares.
- **A3. Refusals:** each §4.1 refusal returns `BAD_REQUEST`, and `withCapturedSql` shows no statement on any report table.
- **A4. Money types:** a sum above 32 bits is returned exactly over HTTP; no money or weight field in the schema is `Int`.
- **A5. Paging:** default 20; `limit` 1,000 returns 100; `offset` alone uses 20; a negative offset is 400; `totalCount` and `pageInfo` are right on the first, middle and last pages, on a page past the end, and on an empty list.
- **A6. Writes nothing:** a snapshot of every table of the tenant, and the audit count, are the same before and after all eight reports.
- **A7. Ranking exposure:** the ranking row type has exactly `customerId`, `customerName`, the three money fields and `orderCount`, and no object field. No report type exposes `tenantId`.
- **A8. Several reports in one document**, over HTTP:
  - All eight in one document, one of them aliased twice, run in one transaction and reconcile.
  - With an untraceable discounted invoice, `laundryPromotionUsageReport` returns an error and the other seven return data.
  - One report with a refused range returns `BAD_REQUEST`, and the others return data.
  - **A failing non-null sibling.** As `ANALYST`, `admins` (forbidden) with two reports, sent 30 times: each answers with its error, the API then still answers, and no transaction is left open.
  - **Mixed documents.** 30 concurrent requests, more than the pool holds, each with two reports and `customers { nodes { … } }`: all complete.
- **A9. Outcome rule:** the release gate's rule flattens the numeric leaves of a report, including rows and `totalCount`, and refuses a text, boolean or null leaf as `UNEXPECTED`. Both are asserted in one test case, because the refusal alone would pass today.
- **C2. Outcome scope:** a result with the shape of a report under any other field name is still `UNEXPECTED`.
- **C1. Plain lists** (RFC §12.3): every output field returning a plain list of objects, other than a connection's `nodes`, equals an explicit `Type.field` list: the four of P10; `Query.admins`; and, in a group marked as not covered by any exception, `Query.assignableLaundryLogisticsStaff`, `Query.laundryLogistics`, `LaundryLogistics.events`, `Query.selectablePromotionsForLaundryOrder` and `LaundryPricePreview.lines`.

**Web**
- **W1. Presets:** with the clock at 2026-12-31T16:30:00Z (1 January in Manila) and the browser in another time zone, "Today" is 2027-01-01, "This month" is 2027-01-01 to 2027-01-01, "Last month" is December 2026, and "This week" runs from Monday 2026-12-28 to 2027-01-01.
- **W2. Range check:** the refusals of R2, each with its message key.
- **W3. URL state:** round-trip of every key; each invalid value falls back to its default, and an invalid range falls back as a pair; parameters the page does not own survive.
- **W4. Resets:** a range change returns all three lists to page 1; a ranking-order change returns only the ranking.
- **W5. Sections:** loading, empty and error for each; one section failing leaves the others shown; a page past the end keeps the pager.
- **W6. Page:** an invalid range shows a message by the fields and sends no request; a refresh restores the state; negative money shows a minus sign; weight is in kilograms; the "as recorded now" and "how these invoices stand now" notes are present; no label says "revenue".
- **W7. Customer link:** present for `TENANT_OWNER`, `OPS_MANAGER` and `ANALYST`; plain text for `FINANCE`.
- **W8. Navigation:** `/app/reports` is the last Operations item for the four roles, and absent for `SCHEDULER` and `CUSTOMER_SUPPORT`; the `nav-groups.test.ts` matrix and the page title are updated.

## Characterization tests

- **C1, its six existing entries.** They pin today's schema, which is already correct. Break: an existing object type gains one plain list of objects that is not named. Expected failure: C1, naming the added field. The four new entries fail first in the normal way.
- **C2.** The classifier already refuses such results, so it passes before Task 7. Break: the figures rule applies to every field name. Expected failure: C2.
- No other test pins existing behavior. Existing assertions for laundry, billing, payments, promotions, logistics, customers and loyalty stay unchanged and pass.

M6 makes each break outside the committed change, sees the named test fail, and does not commit it.

## Full checks

- `pnpm lint`. API lint runs with `--fix`, so check `git status` afterwards.
- `pnpm test`
- `pnpm --filter api exec tsc --noEmit` and `pnpm --filter web exec tsc --noEmit`
- `pnpm --filter "./packages/**" run --if-present build`
- `pnpm --filter api build:graphiql`, then `DB_NAME=slice43_test pnpm --filter api test:e2e --testPathIgnorePatterns two-tenant-release-gate`
- `DB_NAME=slice43_test pnpm --filter api test:e2e:release-gate`
- `pnpm --filter web build`
- Expected: all exit 0. Under `migrations/`, only the new file is added. Nothing under "Must stay untouched" changes.
- Task 6 also runs `LAUNDRY_REPORTING_PERF=1 DB_NAME=slice43_test pnpm --filter api test:e2e laundry-reporting.performance`. Expected: exit 0, with Q1 and Q2 met.

## Traceability

- **Owner decision D1:** Tasks 3, 4; E1, X1, X4. **D2:** Task 5; L4, X1. **D3:** Tasks 8, 9. **D4:** Tasks 7, 9; A1, W8.
- **§4.1:** Tasks 1, 7; R1, R2, A3.
- **§4.2:** rule 1 A2; rule 2 S1, A6; rule 3 S1, B3, A8; rule 4 R4, E6, A4; rule 5 A7, W6; rule 6 B1, X3; rule 7 S6; rule 8 X4.
- **§4.3:** Tasks 1, 4; R3, S2, X2. **§4.4:** Task 4; S3, X2. **§4.5:** Tasks 3, 4; E1, S4, X2.
- **§4.6:** Tasks 3, 5; E3, L1, L2. **§4.7:** Task 5; L1, L3, X2. **§4.8:** Tasks 4, 5; S5, L1, L4, L5, X2.
- **§4.9:** delivery E4, X2 (Task 4); surface A1–A9, C1 and C2 (Task 7). **RFC §12:** Task 7; A5, C1.
- **§4.10:** ownership B1, B2 (Task 4); indexes M1 (Task 2); evidence Q1, Q2 (Task 6).
- **§4.11:** Tasks 8, 9; W1–W8. **§4.12:** X1.
- **§8 deferrals** and the §2 out-of-scope list: no task.

## Risks

- **A sequential scan on the short range.** P6 is designed to prevent it, and Task 6 checks it before the surface is built.
- **Index creation on populated tables** blocks writes to three tables while each index builds. The migration notes in the docs say so.
- **The release gate weakened by accident.** The new outcome rule is limited to eight names, and C2 proves that other fields still need an `id`.
- **A report transaction left open, or the pool exhausted.** The transaction lives inside one function with a `finally`, and starts only when nothing in the batch still needs a connection. B3, S1 and A8 test both.
- **Apollo's field hook.** Using `willResolveField` makes Apollo wrap every field resolver in the schema. The wrapper only calls the hook. The full e2e suite covers the rest of the schema.
- **#292 merges first.** It shares no file with this plan. `main` moving is handled by `CLAUDE.md` "Merge preflight".

## Authorization gates

Each needs the owner's own go-ahead:
1. Committing this plan.
2. M6, including local commits and creating the `slice43_test` database.
3. Push and opening the PR.
4. Any update push, the merge, and each removal at closeout, including the worktree and the local branch.

## Closeout inventory

Evidence archive: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/43/`.

Nothing is removed automatically at closeout. Each removal needs the owner's explicit approval naming the resource, whether or not it is listed here. This is stricter than CLAUDE.md where that says 'Automatic'; all its conditions and safeguards still apply. Test suites cleaning up their own test data and scratch databases is not closeout.

- **Worktree** `.worktrees/feat-43-laundry-reporting`. Created by this slice: yes. Fate: remove after the archive is verified. Authorization: explicit owner approval at closeout naming this worktree, once every CLAUDE.md condition holds.
- **Local branch** `feat/43-laundry-reporting`. Created: yes. Fate: remove with `git branch -d` after the worktree is gone. Authorization: explicit owner approval at closeout naming the branch and its tip.
- **Remote branch** `feat/43-laundry-reporting`. Created: not yet. Fate: remove. Authorization: explicit approval naming the branch and its tip.
- **Database** `slice43_test`. Created: not yet (Task 0). Fate: remove. Authorization: explicit approval at closeout naming it, with no active connections.
- **Evidence** `.superpowers/sdd/2026-12-29-laundry-reporting-plan/`. Created: not yet. Fate: archive with a `sha256sum` manifest. Authorization: automatic (local copy).
- **Owner decision record** `/home/rex/Project/ContextForge/repositories/clensy-platform/planning/2026-12-29-43-owner-decision-record.md`. Created: yes. Fate: keep. Authorization: none needed.
- **Scratch migration databases** `clensy_migration_<32 hex>_test`. Created and dropped by the existing e2e suites. Any leftover is reported, not dropped.
- **Containers, images, volumes:** none created. The running Postgres container is used as found.

## M5 record

- **Round 1**, 2026-12-29, fresh independent reviewer, read-only, on revision 1 (SHA-256 `c5bb63534d8a45fead113ff67ede71896c7330a96871e651c724895ce6f6132c`): **Returned for Revision**. Three blockers. Coverage, reader contracts, module edges, task order, release-gate design and the closeout inventory were found sound. It ran no tests.
  1. **P2 narrowed §4.2 rule 3** to one report's result. Fixed: P2 follows the rule as written, with one snapshot per request, savepoints and A8. No spec change is needed.
  2. **P6 claimed a planner guarantee that PostgreSQL does not give**, and Task 6 allowed only an index as the remedy. Fixed: every lookup carries a construct that prevents pull-up, and Task 6 corrects the query shape first.
  3. **An unlabelled characterization test** for the outcome rule's scope. Fixed: C2 with its break, and A9 for the rule itself.
- The three round 1 notes are applied: X1 is seeded by SQL, the release-gate day has its own promotion, and the `role-matrix.ts` comment is updated.
- **Round 2**, 2026-12-29, same reviewer, read-only, on revision 2 (SHA-256 `8a91c3ad014d98ac60574c15ca55423297f820db530ccfcaaa0ec297c9a02e08`): **Returned for Revision**. The three round 1 blockers are resolved. Two new blockers, both in revision 2's transaction, which stayed open until the response was sent. It ran no tests.
  1. **A report could run after release** and leak its connection, when a non-null sibling field failed the response early.
  2. **Mixed documents could deadlock the pool**, because a request held its connection while other fields waited for one.
  - Fixed together: the reports of a request now run as one batch, in a transaction that opens and closes inside one function. B3 and the A8 cases test it.
- Both round 2 notes are applied: nullability in `REPORT_CONNECTIONS`, and A9 as one case.
- **Round 3**, 2026-12-29, same reviewer, read-only, on revision 3 (SHA-256 `fa2a2b8381979606d94bfa5a65a155ace6f346cd3dd565a6a69d44498b16e424`): **Accepted**, no plan blockers. Both round 2 blockers are resolved. The reviewer checked the batch design against the installed Apollo, graphql, Nest, TypeORM and pg-pool source. It ran no tests; the query plans and the one-second limit stay unproven until Task 6.
- **Revision 4** changes only the Status row, this record, and the two round 3 notes: how a broken connection is discarded (P2), and B3 in the §4.2 traceability line. It changes no task, scope or product behavior, and has not itself been re-reviewed.
- This acceptance authorizes no implementation, commit, push or cleanup.
- **Revision 5**, 2026-12-29, Draft. The owner directed two wording corrections to revision 4 (SHA-256 `b50731460b7c534509c43b2ae8da6fa5a9a7a2c5236ce43eb8a14563bd44a536`), and one M5 review of only those changes:
  1. **Closeout:** every removal, including the worktree and the local branch, needs explicit owner approval (authorization gate 4 and "Closeout inventory").
  2. **M6/M7 boundary:** M6 ends at Ready for M7, and M7 is a separate stage (Task 10 and the text after it).

  The Status row and this entry also change. No technical decision, task order, test ID, scope, specification reference or earlier recorded hash changes. The hash of the reviewed draft is recorded with the round 4 decision, because a file cannot contain its own hash.
- **Round 4**, 2026-12-29, fresh independent reviewer (reported model `claude-opus-5-6`; no part in the plan or the earlier rounds), read-only, scoped to the revision 5 changes only (SHA-256 `6757c9878fdd4c74d6a56cea8813feeb8abf5568c70452f3dcbd3ba7ab638c86`): **Accepted**, no plan blockers and no blocking conflict with a governing rule. It ran no tests. Notes for later stages, which change no plan text:
  - "Reviewed — awaiting owner approval" is not a Slice Completion Report status. At M7, that report uses **Ready for merge** or **Ready for M8**, with the owner-approval wording beside it.
  - Commits made after M7 move the head past the one M7 approved. Settle that before the merge.
  - The task contract's archive conditions also apply at closeout: the archive is committed to ContextForge master and reachable from `origin/master` before a source holding evidence is removed.
- Recording this decision changed only the Status row and this record. It authorizes no implementation, commit, push or cleanup.
