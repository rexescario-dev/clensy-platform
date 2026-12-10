# Laundry Intake Customer Search by Name, Phone and Email — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| **Status** | **Accepted** — 2026-12-10 (M5 round 2, independent reviewer), revision 2. See [Gate outcomes](#gate-outcomes). M6 may begin. |
| **Tracking** | [#182](https://github.com/rexescario-dev/clensy-platform/issues/182), under [#154](https://github.com/rexescario-dev/clensy-platform/issues/154) |
| **Specification** | [Laundry Orders & Operational Lifecycle](../specs/2026-09-06-laundry-orders-lifecycle-design.md), **Amendment #182 (§9), Accepted 2026-12-10**. The owner confirmed all ten §9.11 author calls. Where this plan and the Accepted specification disagree, **the specification wins** and this plan must be revised. |
| **Relies on (Accepted)** | Lifecycle §8.4.4 (Amendment #164); [Paginated GraphQL collections](../specs/2026-08-28-paginated-graphql-collections-design.md); [Multi-Tenant Architecture](../specs/2026-09-23-multi-tenant-architecture-design.md) §4.2, §4.4, §4.5; [Customers & Properties](../specs/2026-08-15-customers-properties-design.md) §4.1, §4.7. The #160 plan ([2026-10-13-laundry-intake-modal-plan.md](2026-10-13-laundry-intake-modal-plan.md)) is the shipped baseline this changes. |
| **Branch / worktree** | `spec/182-customer-search-email-phone` in `.worktrees/182-customer-search`. One PR for #182 carries the Accepted amendment, this plan and the implementation. |
| **Packages** | `apps/api`, `packages/client`, `packages/web`, `apps/web` |

**Goal:** The intake customer picker searches name, phone and email. An exact email is pinned first, every row shows the email, and the dialog shows the selected customer's email. All of this runs on the existing `customers` connection.

**Architecture:** `CustomerType` makes `email` and `phone` filterable. The web hook sends two reads of the root `customers` connection for every non-empty text: an OR contains read (20 rows plus `totalCount`) and an exact-email read (1 row, a lean operation without `totalCount`). A pure merge function pins the exact match, removes the duplicate, caps the list at 20 and computes `truncated`. The shared combobox gains an optional hint and an optional selection line, both wired into `aria-describedby`.

**Tech Stack:** NestJS + `@ptc-org/nestjs-query` 9.5.0 (TypeORM, Postgres), GraphQL codegen (`typescript-operations`, `typescript-react-apollo`), React / Next.js, Tailwind 4, Jest e2e (`apps/api`), Vitest (`packages/*`, `apps/web`).

**Spec:** `docs/superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md` §9 (read with §8.4.4).

## Global Constraints

Copied from the Accepted amendment. Every task's requirements include this section.

- Search stays on the root `customers` offset connection. No custom resolver, no new query field, no second collection type (§9.5.1, §9.6 row B).
- Only `email` and `phone` are added to `CustomerType`'s filterable fields. No other field (§9.5.1).
- No column, index or migration (§9.5.7, owner direction).
- No load-more or second page. Each search shows at most 20 options (§9.5.4).
- The contains read: `or: [fullName, phone, email]`, each `iLike '%' + escapeLikePattern(T) + '%'`, `paging.limit` 20, sort `fullName ASC, id ASC` (§9.5.2).
- The exact read runs for every non-empty T (no `@` test): `email: { iLike: escapeLikePattern(T) }` with no wildcards, `paging.limit` 1 (§9.5.3).
- T is the trimmed input. An empty T sends no read. The debounce stays 300 ms (§9.3, §9.4).
- One term only. No whitespace splitting. No digit-only phone matching (§9.5.2 rules 1 and 3; §9.10).
- Options appear only when both reads have settled for the current T. `loading` while either is in flight, `error` if either fails, never options from an older T (§9.5.3).
- `truncated = containsTotalCount > options.length` (§9.5.4).
- Row line 2: `phone · email`; `email` alone when phone is `''`; `phone` alone when email is `''`. The ` · ` separator is `aria-hidden`. Long emails wrap and never overflow or show an ellipsis (§9.5.5).
- Copy (en), exact:
  - `create.customer.more` = `More customers match. Type more of the name, phone or email to narrow the search.`
  - `create.customer.hint` = `Search by name, phone or email.`
  - `create.customer.selected` = `Selected:` (the email follows as separate text, because `t()` has no interpolation; §9.5.5)
- Selected line: shown under the input while a selection is held and the selected email is non-empty. It is cleared with the selection on any edit. Error, hint and selected line coexist in the input's `aria-describedby` (§9.5.5).
- Catalog pickers that pass no hint or selection render exactly as today (§9.5.5).
- Roles and tenant scope of `customers` are unchanged. No tenant id from the client (§9.5.6).
- The documented residual stays: an empty or whitespace-padded stored email is outside the guarantee (§9.5.3, §9.11 call 10). Nothing in this plan fixes or tests it away.
- Performance bar: each SQL statement a search sends has a database execution time under **100 ms at p95** over at least 20 runs, against one tenant with at least 10,000 customers. Each statement is measured on its own. The per-search sum is reported as diagnostic information (§9.5.7).

## Review Focus

These are input classes the spec implies but that are easy to miss. Each is pinned by a test in the task named.

1. **A text with `%`, `_` or `\`** (for example `50%`) must match literally in both reads, not as a wildcard. Pinned in Task 2 (API: `%`, `_` and `\`) and Task 4 (variables).
2. **An exact match that falls outside the 20-row contains page** must still be first, with 19 others after it and `truncated` true. Pinned in Task 4 (merge) and Task 2 (API data shape).
3. **The two reads settling in either order, or one failing.** No options may show until both settle for the same T. Pinned in Task 4 (hook).
4. **A long unbroken email** (`a-very-long-local-part-without-breaks@example-domain.example`) must wrap inside the popup. Pinned in Task 6 (class assertion) and the Task 8 browser check.
5. **Editing after a selection** must clear the selected-email line together with the selection, and a catalog picker must not gain an empty `aria-describedby`. Pinned in Tasks 5 and 7.

---

## Planning decisions for M5 to confirm

These are planning choices only. None is product semantics.

1. **The exact read uses a lean operation**, `CustomersByExactEmail`, that does not select `totalCount`. nestjs-query runs a COUNT only when `totalCount` is selected, so a search sends three SQL statements, not four. The spec leaves this to M4 (§9.5.3).
2. **Performance evidence is an opt-in e2e spec** (`CUSTOMER_SEARCH_PERF=1`), skipped otherwise, so CI is not slowed or made flaky by timing assertions. It seeds a dedicated test tenant with 10,000 customers by one SQL `INSERT … SELECT generate_series`. It captures the exact SQL the GraphQL reads send (only statements on `customer_entity`), runs `EXPLAIN (ANALYZE, FORMAT JSON)` on each statement 20 times per text, and asserts p95 `Execution Time` < 100 ms. It writes a JSON report to `$CUSTOMER_SEARCH_PERF_OUT`.
3. **The combobox gains two optional props**, `hint?: string` (rendered under the label) and `selection?: ReactNode` (rendered under the input). `aria-describedby` is the space-joined ids of whichever of hint, selection and error are present, in that order, or absent when none is.
4. **The A1 relation-read check runs first** (Task 1), before the fields are added, because the spec says a failure returns the amendment to M2 (§9.5.6).
5. **The performance task runs before any web work** (Task 3), because missing the bar also returns to M2 (§9.5.7).

## File map

| File | Change | Task |
| --- | --- | --- |
| `apps/api/test/relation-field-authorization.e2e-spec.ts` | Modify: A1 reads and relation filters by customer `email` / `phone` | 1, 2 |
| `apps/api/src/modules/customers/presentation/graphql/customer.type.ts` | Modify: `@FilterableField()` on `email`, `phone` | 2 |
| `apps/api/test/laundry-intake-customer-search.e2e-spec.ts` | Modify: matching, exact read, tenant isolation, COUNT scope, schema fields | 2 |
| `apps/api/test/customer-search.performance.e2e-spec.ts` | Create: opt-in performance evidence | 3 |
| `packages/client/src/operations/customers.graphql` | Modify: add `CustomersByExactEmail` | 4 |
| `packages/client/src/generated/graphql.ts` | Regenerate (`pnpm --filter @clensy/client codegen`) | 4 |
| `apps/web/lib/use-laundry-customer-search.ts` | Modify: two variable builders, pure merge, two reads | 4 |
| `apps/web/lib/use-laundry-customer-search.test.ts` | Modify: variables and merge | 4 |
| `apps/web/lib/use-laundry-customer-search.hook.test.tsx` | Modify: mock both hooks; settle and stale rules | 4 |
| `apps/web/lib/laundry-list-page.test.tsx` | Modify: the `@clensy/client` mock exports `useCustomersByExactEmailQuery` | 4 |
| `packages/web/src/laundry/laundry-search-combobox.tsx` (+ `.test.tsx`) | Modify: `hint`, `selection`, `aria-describedby` | 5 |
| `apps/web/lib/laundry-search-combobox.interaction.test.tsx` | Modify: described-by interaction | 5 |
| `packages/web/src/laundry/laundry-customer-picker.tsx` (+ `.test.tsx`) | Modify: row format, wrap, hint, `selectedEmail` | 6 |
| `packages/web/src/i18n/messages/en/laundry.ts` | Modify: `more`; add `hint`, `selected` | 6 |
| `apps/web/lib/laundry-customer-picker.interaction.test.tsx` | Modify: row and accessible-name assertions | 6 |
| `apps/web/components/laundry/create-laundry-order-dialog.tsx` | Modify: hold the selected option; pass `selectedEmail` | 7 |
| `apps/web/lib/laundry-list-page.interaction.test.tsx` | Modify: mock and variables (4); row text and copy (6); selected line (7) | 4, 6, 7 |
| This plan | Gate records | 8 |

**Untouched:** `apps/web/lib/laundry-order-list-query.ts` (the order list keeps a name-only search, §9.3), the catalog pickers' own files, `/app/customers`, every migration, `CustomersService`.

---

### Task 1: A1 relation-read check (characterization) — type `code`

Spec §9.5.6 and §9.7 test 4 (read half). No production change.

**Files:** Modify `apps/api/test/relation-field-authorization.e2e-spec.ts`.

**Interfaces:** Consumes `world.a.{bookingId, invoiceId, laundryOrderId, customerId}` and `world.a.cookies[Role.FINANCE]` from `buildGateWorld`. Produces nothing for later tasks.

- [ ] **Step 1: Add `it.each` over the three roots** named `FINANCE reads %s.customer email and phone through the root operation`, for `booking(id)`, `invoice(id)` and `laundryOrder(id)`. Each selects `{ id customer { id email phone } }`. Expected values are read from `customer_entity` for `world.a.customerId` through `dataSource`. Assert no `errors`, and that `customer` equals `{ id, email, phone }` of that row.
- [ ] **Step 2: Run.** `pnpm --filter api test:e2e relation-field-authorization`. Expected: PASS. A failure here means A1 is false: **stop, do not start Task 2**, and return the amendment to M2 with the output (§9.5.6).
- [ ] **Step 3: Characterization break run** (see [Characterization tests](#characterization-tests)).
- [ ] **Step 4: Commit.** `test(182): pin FINANCE reads of customer email and phone through relations`

### Task 2: Filterable `email` and `phone` on `Customer` — type `code`

Spec §9.5.1, §9.5.2, §9.5.3 (API side), §9.5.6; §9.7 tests 1–5.

**Files:** Modify `customer.type.ts`, `laundry-intake-customer-search.e2e-spec.ts`, `relation-field-authorization.e2e-spec.ts`, `apps/api/src/platform/auth/tests/tenant-read.authorizer.spec.ts`.

**Interfaces:** Produces the `CustomerFilter.email` and `CustomerFilter.phone` (`StringFieldComparison`) inputs, which Task 4 relies on. As a side effect, it adds the same fields to `BookingFilterCustomerFilter`, `InvoiceFilterCustomerFilter` and `LaundryOrderFilterCustomerFilter`, which only Step 2's tests use.

- [ ] **Step 1: Write the failing e2e tests** in `laundry-intake-customer-search.e2e-spec.ts`. The shared helper `containsVariables(text)` builds the §9.5.2 `or` filter, and `exactVariables(text)` builds `{ email: { iLike: escapeLike(text) } }` with `limit: 1`. `escapeLike` mirrors `escapeLikePattern`: replace `[\\%_]` with a backslash prefix. New tests:
  - `matches a name, a stored phone and an email fragment, ignoring case`: for each of `ANA REYES ${tag}`, a phone fragment and `ANA-FIRST-${tag}`, the ids contain the expected customer. The fixture phones are made run-unique: `customer()` takes the phone `555-${tag}-01`, and the phone fragment searched is `${tag}-01`, so rows from earlier runs in the persistent E2E database cannot push the tagged customer off the 20-row page.
  - `matches %, _ and \ literally`: customers named `50% Off ${tag}` and `A\B ${tag}`. Text `50% Off ${tag}` finds the first, `A\B ${tag}` finds the second, and `5_% Off ${tag}` and `A%B ${tag}` find nothing.
  - `exact email pins one customer past more than 20 contains matches`: insert through `dataSource.getRepository(CustomerEntity).insert` in `BOOTSTRAP_TENANT_ID` 21 namesakes `Jo Lim ${tag}` with phone `555-1`. Their emails are `a${i}jo-${tag}@example.com` (i = 1…21) plus the target `jo-${tag}@example.com`. Then:
    - the exact read for `JO-${tag}@EXAMPLE.COM` returns exactly the target;
    - the contains read for `jo-${tag}@example.com` returns 20 nodes and `totalCount` 22, so the target is counted.
  - `an or filter on email or phone never reaches another tenant`: `createTestTenant` gives T2, with one customer (unique email and phone) and a T1 `SCHEDULER`. The T1 scheduler's contains read on T2's email and on T2's phone returns `nodes: []`, `totalCount: 0`. `removeTestTenants` runs in `afterAll`.
  - `the count runs under the same tenant-scoped filter`: wrap one contains read in `withCapturedSql` and keep only statements that mention `customer_entity`. The per-request admin lookup is excluded. Assert that the `COUNT(` statement and the node `SELECT` both contain the tenant predicate (`"tenantId" =`) and all three `ILIKE` predicates.
  - **A principal without a tenant** (§9.7 test 3, last sentence) is covered by existing tests, not a new one. `apps/api/src/platform/auth/tests/tenant-read.authorizer.spec.ts` pins `tenantFilterFor(null)` → `{ id: { is: null } }`. That is the filter the merged `and` applies, so no row can match. An e2e test cannot reach it through `customers`: the only tenantless principal, `SUPER_ADMIN`, is not in the `customers` roles and gets `FORBIDDEN`. Task 2 adds the unit case `tenantFilterFor(null) combined with an or filter on email and phone still matches no id` to that spec file. It merges with `mergeFilter(clientOr, tenantFilterFor(null))` from `@ptc-org/nestjs-query-core`, the composition the resolver uses, then evaluates the result with `applyFilter` against a sample customer whose email and phone satisfy the `or` branch, and expects `false`. Comparing only the structure is not enough. It is labelled as a characterization test.
  - `CustomerFilter exposes exactly its allowlist`: introspect `__type(name: "CustomerFilter") { inputFields { name } }`. The sorted names equal `['and','createdAt','email','fullName','id','or','phone']`.
- [ ] **Step 2: Write the failing relation-filter tests** in `relation-field-authorization.e2e-spec.ts`: `relation filters by customer email and phone stay in the tenant`. At the start of that test, with a comment saying it modifies the shared fixture, set world.a's customer phone to a run-unique value (`555-${randomUUID().slice(0, 8)}`) directly through `dataSource`, because every gate-world customer shares `555-0100` (`release-gate/two-tenant-world.ts:108`). Then `world.b`'s FINANCE filters `bookings`, `invoices` and `laundryOrders` by `customer: { email: { eq: <world.a customer email> } }`, then by `phone: { eq: <that phone> }`. The returned ids contain none of world.a's `bookingId`, `invoiceId` or `laundryOrderId`. `world.a`'s FINANCE with the same filters gets ids that **include** its own `bookingId`, `invoiceId` and `laundryOrderId`; other rows for the same customer may also appear.
- [ ] **Step 3: Run and see them fail.** `pnpm --filter api test:e2e laundry-intake-customer-search relation-field-authorization`. Expected: FAIL with GraphQL validation errors (`Field "email" is not defined by type "CustomerFilter"` and the relation-filter equivalents).
- [ ] **Step 4: Implement.** In `CustomerType`, change `@Field()` to `@FilterableField()` on `email` and `phone`. Nothing else.
- [ ] **Step 5: Run.** Run the two e2e files, then `pnpm --filter api test:e2e paginated-collections-allowlist` and `pnpm --filter api test tenant-read.authorizer`. Booting `AppModule` in the e2e run regenerates `apps/api/src/schema.gql` (`autoSchemaFile`). `nest build` does not. Expected: all PASS, and `schema.gql` now lists `email` and `phone` on `CustomerFilter`. Then `pnpm --filter api lint` and `pnpm --filter api build`; expected: no errors.
- [ ] **Step 6: Characterization break run** for the isolation tests (see [Characterization tests](#characterization-tests)).
- [ ] **Step 7: Commit.** `feat(182): make customer email and phone filterable`

### Task 3: Performance evidence at 10,000 customers — type `code`

Spec §9.5.7; §9.11 call 9.

**Files:** Create `apps/api/test/customer-search.performance.e2e-spec.ts`.

**Interfaces:** Consumes the Task 2 filter shape. It sends exactly the GraphQL operations Task 4 will send: contains read `nodes { id fullName email phone } totalCount`, exact read `nodes { id fullName email phone }`.

- [ ] **Step 1: Write the spec**, wrapped in `(process.env.CUSTOMER_SEARCH_PERF === '1' ? describe : describe.skip)('customer search performance (opt-in)', …)`, with a timeout of `600_000`.
  - **Seed:** `createTestTenant`, then one SQL insert of 10,000 customers for that tenant. Row `n` is `fullName` `Perf Customer ${n}`, `email` `perf-${n}@example.com` and `phone` `555-${n}`. Rows 1–30 are instead named `Ana Reyes` with phone `555-1`. Add a `SCHEDULER` in that tenant, then `ANALYZE customer_entity`.
  - **Texts:** `ana`, `ana reyes`, `perf customer 4`, `555-1`, `@example.com`, `perf-4321@example.com`, `zz-no-match`.
  - **Capture:** for each text, send the contains read and the exact read as the scheduler inside `withCapturedSql`. Keep only statements that mention `customer_entity`; the per-request admin lookup of the JWT strategy is excluded. Split each statement from its JSON parameters at ` -- PARAMETERS: `. Expect 3 statements per text: contains nodes, contains count, exact nodes. The contains read uses the shipped `Customers` operation's selection (`totalCount`, `pageInfo { hasNextPage hasPreviousPage }`, `nodes { id fullName email phone }`). `pageInfo` adds no SQL. The exact read uses `CustomersByExactEmail`'s selection.
  - **Measure:** run `EXPLAIN (ANALYZE, FORMAT JSON) <sql>` with those parameters 20 times per statement. Record:
    - each `Execution Time`, with p50 and p95 per statement and text;
    - the per-search p95 sum, as diagnostic information;
    - the **full JSON plan** of the first run of every statement and text (§9.5.7 “record the query plan”);
    - the index the planner chose, if any;
    - the tenant’s `customer_entity` row count, and the table’s total row count.
  - **Assert:** every statement's p95 < 100.
  - **Report:** write JSON to `process.env.CUSTOMER_SEARCH_PERF_OUT` when set. Also record the GraphQL round-trip time of each read as diagnostic.
  - **Cleanup:** the tenant id is assigned before seeding, so `afterAll` always calls `removeTestTenants` on it, even after a partial seed or a failed assertion. The tenant id is written into the report.
- [ ] **Step 2: Confirm it is skipped by default.** `pnpm --filter api test:e2e customer-search.performance`. Expected: 1 skipped suite, 0 failures.
- [ ] **Step 3: Run it.** `CUSTOMER_SEARCH_PERF=1 CUSTOMER_SEARCH_PERF_OUT=$EV/perf-182.json pnpm --filter api test:e2e customer-search.performance`. Expected: PASS, and the report has 21 statement entries (7 texts × 3 statements), each with timings and a full plan. If any p95 ≥ 100 ms: **stop; return to M2 with the report** (§9.5.7). Do not add an index.
- [ ] **Step 4: Commit** the spec file only; the report goes to the evidence archive. `test(182): opt-in performance evidence for customer search`

### Task 4: Two reads, merge and pin in the web hook — type `code`

Spec §9.5.2–§9.5.4; §9.7 tests 6–7.

**Files:** Modify `packages/client/src/operations/customers.graphql`, regenerate `packages/client/src/generated/graphql.ts`, and modify `apps/web/lib/use-laundry-customer-search.ts`, both of its test files, `apps/web/lib/laundry-list-page.test.tsx` and `apps/web/lib/laundry-list-page.interaction.test.tsx`.

**Interfaces:**
- Produces `query CustomersByExactEmail($filter: CustomerFilter!, $paging: OffsetPaging) { customers(filter: $filter, paging: $paging) { nodes { id fullName email phone } } }` and the generated `useCustomersByExactEmailQuery`.
- Produces, in `use-laundry-customer-search.ts`:
  - `laundryCustomerSearchVariables(text: string): CustomersQueryVariables`: the contains read;
  - `laundryCustomerExactEmailVariables(text: string): CustomersByExactEmailQueryVariables`;
  - `mergeLaundryCustomerResults(exact: readonly LaundryCustomerOption[], contains: readonly LaundryCustomerOption[], containsTotalCount: number): { options: LaundryCustomerOption[]; truncated: boolean }`;
  - `useLaundryCustomerSearch(query: string): LaundryCustomerSearch`, with the return shape unchanged.

- [ ] **Step 1: Write the failing pure tests** in `use-laundry-customer-search.test.ts`.
  - `laundryCustomerSearchVariables('50%_\\')` produces `filter.or` of three `iLike: '%50\\%\\_\\\\%'` comparisons on `fullName`, `phone` and `email`, with limit 20 and sort `fullName ASC`, `id ASC`.
  - `laundryCustomerExactEmailVariables('Ana@X.com')` produces `{ filter: { email: { iLike: 'Ana@X.com' } }, paging: { limit: 1 } }`.
  - `laundryCustomerExactEmailVariables('a_b')` escapes to `a\\_b`.
  - `mergeLaundryCustomerResults`:
    - no exact match: contains as given, and `truncated` is `total > length`;
    - an exact match inside the page: it moves first, with no duplicate and the length unchanged;
    - an exact match outside a full 20-row page: it is first, followed by the first 19 contains rows, length 20 and `truncated` true for a total of 31;
    - an exact match with an empty contains page (both reads ran but the data changed between them): the exact match alone, `truncated` false.
- [ ] **Step 2: Write the failing hook tests** in `.hook.test.tsx`. Mock both `useCustomersQuery` and `useCustomersByExactEmailQuery`, with responses keyed by `JSON.stringify(variables.filter)`.
  - Both settled: pinned-first options and `ready`.
  - Contains settled, exact in flight: `loading` with no options. And the reverse.
  - Exact fails: `error`. Contains fails: `error`.
  - Both skipped for an empty input.
  - A T change after both settled shows `loading` until both settle for the new T.
  - A text without `@` still sends the exact read.
- [ ] **Step 2b: Update the page-level mocks**, which would otherwise fail as soon as the dialog calls the new hook:
  - In `apps/web/lib/laundry-list-page.test.tsx`, the `@clensy/client` mock also exports `useCustomersByExactEmailQuery: () => ({ data: { customers: { nodes: [] } } })`.
  - In `apps/web/lib/laundry-list-page.interaction.test.tsx`, the mock exports `useCustomersByExactEmailQuery`. It keys contains responses on the first `or` entry’s `fullName.iLike` (lines 82–105) and exact responses on `email.iLike`. An exact filter with no stored response returns a settled empty result (`loading: false`, `nodes: []`), not `loading: true`, so searches do not stay `loading`. The `CustomerQueryOptions` type (line 25), the variables assertion (line 483) and the `searched()` helper (line 541) all use the §9.5.2 `or` filter shape.
- [ ] **Step 3: Run and see them fail.** `pnpm --filter web test use-laundry-customer-search`. Expected: FAIL (missing exports and the new filter shape).
- [ ] **Step 4: Implement.**
  - Add the operation and run `pnpm --filter @clensy/client codegen` against the `schema.gql` the Task 2 e2e run regenerated.
  - Implement the variable builders and the merge.
  - In the hook, call both query hooks with `fetchPolicy: 'network-only'` and the same `skip`. The existing settle and stale guards apply to both reads: `loading` unless both are settled for `searched === text`, and `error` if either has an error.
- [ ] **Step 5: Run.** `pnpm --filter web test`, `pnpm --filter @clensy/client build` and `pnpm --filter web lint`. Expected: PASS, including both `laundry-list-page` files after Step 2b, with no type or lint errors.
- [ ] **Step 6: Commit.** `feat(182): search name, phone and email and pin an exact email`

### Task 5: Combobox hint and selection line — type `code`

Spec §9.5.5 (shared combobox bullet); §9.7 test 9 (described-by and catalog parts).

**Files:** Modify `packages/web/src/laundry/laundry-search-combobox.tsx`, its `.test.tsx`, and `apps/web/lib/laundry-search-combobox.interaction.test.tsx`.

**Interfaces:** Produces the `LaundrySearchComboboxProps` additions `hint?: string` (a `<p id={`${id}-hint`}>` under the label) and `selection?: ReactNode` (a `<p id={`${id}-selection`}>` under the input, rendered only when non-null). `aria-describedby` is the ids of the hint, the selection and the error, in that order, joined by spaces, or `undefined` when none is present.

- [ ] **Step 1: Write the failing tests.**
  - With a `hint` only, `aria-describedby` equals `x-hint` and the hint text renders after the label.
  - With hint, selection and error, it equals `x-hint x-selection x-error`.
  - **Characterization:** with none of them, there is no `aria-describedby` attribute and the markup matches today's. This passes before the change. See [Characterization tests](#characterization-tests).
  - Interaction test: the selection node changes and `aria-describedby` follows it.
- [ ] **Step 2: Run and see them fail.** `pnpm --filter @clensy/web test laundry-search-combobox` and `pnpm --filter web test laundry-search-combobox`. Expected: FAIL for every new test except the characterization test.
- [ ] **Step 3: Implement** the two props and the composed `aria-describedby`.
- [ ] **Step 4: Run.** `pnpm --filter @clensy/web test`, `pnpm --filter web test`, then the `lint` and `build` of `@clensy/web`. Expected: PASS. In particular, every catalog picker test passes unchanged.
- [ ] **Step 5: Commit.** `feat(182): optional hint and selection line on the laundry search combobox`

### Task 6: Picker rows, wrap, copy and selected email — type `code`

Spec §9.5.5; §9.7 tests 8–9.

**Files:** Modify `laundry-customer-picker.tsx` and its `.test.tsx`, `en/laundry.ts`, `apps/web/lib/laundry-customer-picker.interaction.test.tsx`, and `apps/web/lib/laundry-list-page.interaction.test.tsx` (row text and copy).

**Interfaces:**
- Consumes Task 5's `hint` and `selection`.
- Produces `LaundryCustomerPickerProps.selectedEmail?: string`. When it is non-empty, the picker passes `selection={<>{t('create.customer.selected')} {selectedEmail}</>}`.

- [ ] **Step 1: Write the failing tests.**
  - Row with phone `555-0101` and email `ana@example.com`: line 2 renders `555-0101`, a plain space, an `aria-hidden="true"` `·`, a plain space, then `ana@example.com`. Line 2’s text without the hidden node is `555-0101  ana@example.com`, so phone and email read as separate words.
  - **Characterization:** with phone `''`, line 2 is the email alone, with no separator. With email `''`, line 2 is the phone alone, with no separator. Today's `phone !== '' ? phone : email` already does both.
  - Two namesakes with the same phone render different line-2 text.
  - The email span carries `wrap-anywhere`, and no `truncate` or `text-ellipsis` class is present.
  - The hint renders `Search by name, phone or email.`.
  - With `truncated`, the more line renders `More customers match. Type more of the name, phone or email to narrow the search.`.
  - `selectedEmail="ana@example.com"` renders `Selected: ana@example.com` under the input. `selectedEmail=""` renders no selection line.
  - **Characterization:** an absent `selectedEmail` renders no selection line.
  - In `apps/web/lib/laundry-list-page.interaction.test.tsx`, update both row-text assertions (lines 497–499 and line 560) to the new line 2. `textContent` includes the `aria-hidden` `·`, so these expectations include it; only accessible-name assertions leave it out. and the “more” copy (lines 561, 563) to the new text.
- [ ] **Step 2: Run and see them fail.** `pnpm --filter @clensy/web test laundry-customer-picker`, `pnpm --filter web test laundry-customer-picker` and `pnpm --filter web test laundry-list-page`. Expected: FAIL for every new or updated test except the characterization tests.
- [ ] **Step 3: Implement** the row, the classes, the copy keys and the `hint` / `selectedEmail` wiring, using the exact copy in Global Constraints.
- [ ] **Step 4: Run** both packages' `test`, `lint` and `build`. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(182): show email on every customer row and the selected email`

### Task 7: Dialog holds the selected customer — type `code`

Spec §9.5.5 (selected line), the Accepted §8.4.4 selection-clearing rule, and §9.7 tests 9–10.

**Files:** Modify `apps/web/components/laundry/create-laundry-order-dialog.tsx` and `apps/web/lib/laundry-list-page.interaction.test.tsx`.

**Interfaces:** Consumes Task 6's `selectedEmail`, and Task 4's hook, whose return shape is unchanged.

- [ ] **Step 1: Write the failing interaction tests.**
  - Typing a name, then choosing a namesake, shows `Selected: <that namesake's email>`.
  - The next keystroke removes the line and clears the selection; the form's required error shows on submit.
  - **Characterization:** the laundry order list's search still sends a name-only filter.
  - **Characterization:** an empty input sends no customer read, on either query hook.
- [ ] **Step 2: Run and see them fail.** `pnpm --filter web test laundry-list-page`. Expected: FAIL on the selected-line tests; the characterization tests pass.
- [ ] **Step 3: Implement.** Keep the selected `LaundryCustomerOption | null` in dialog state. Set it in `onSelect`, clear it where the query edit clears `field`, and pass `selectedEmail={selected?.email}`.
- [ ] **Step 4: Run** `pnpm --filter web test`, `lint` and `build`. Expected: PASS.
- [ ] **Step 5: Commit.** `feat(182): show the selected customer's email in the intake dialog`

### Task 8: Full verification, browser check, M6 record — type `docs/process`

Verification replaces TDD here.

- [ ] **Step 1:** Repository root: `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm test`, `pnpm build`. Then `pnpm --filter api test:e2e` (the full suite; the performance spec is skipped). Expected: all PASS. Record the counts.
- [ ] **Step 2:** Re-run Task 3 with `CUSTOMER_SEARCH_PERF=1` on the final head. Archive the JSON report.
- [ ] **Step 3: Browser check** at 1280 px and 375 px, as a SCHEDULER, on the dev stack, with fixtures that include namesakes sharing a phone and one long unbroken email.
  - The rows differ by email.
  - A complete email typed in upper case pins its customer first.
  - The long email wraps inside the popup.
  - The hint shows; after a selection, the selected line shows, then clears on edit.
  - Screen-reader names via the accessibility tree: no "middle dot", and the email is present.
  - Escape and the arrow keys behave as in #160.
- [ ] **Step 4:** Append the M6 execution record and the Slice Completion Report (see `docs/workflows/conventions/reporting-conventions.md`) to this plan. Commit `docs(182): record M6`.

---

## Characterization tests

Each break is made in the working tree only, outside the committed change. It is run, its output is archived to `$EV`, then the break is reverted and the file is checked byte-identical with `git diff --exit-code`. Nothing from a break run is committed. M6 chooses the source edit that produces the named behavior.

| Group | Behavior deliberately broken | Tests expected to fail |
| --- | --- | --- |
| Task 1: A1 relation reads | The `customer` relation on bookings, invoices and laundry orders stops resolving for FINANCE (for example, it is forbidden or resolves null). | The three `FINANCE reads %s.customer email and phone through the root operation` cases. |
| Task 2: tenant isolation | The root `customers` read stops applying the tenant read authorizer. | `an or filter on email or phone never reaches another tenant` and `the count runs under the same tenant-scoped filter`. |
| Task 2: tenantless principal | `tenantFilterFor(null)` returns an empty filter instead of `{ id: { is: null } }`. | `tenantFilterFor(null) combined with an or filter on email and phone still matches no id` (and the existing `null` cases in that spec). |
| Task 5: no hint, no selection | The combobox always sets `aria-describedby`, even when there is no hint, selection or error. | `with none of them, there is no aria-describedby …` |
| Task 6: one contact field empty | Line 2 always renders both fields with the separator. | The phone-`''` and email-`''` row tests. |
| Task 6: absent `selectedEmail` | The picker renders a selection line whenever the prop is absent. | `an absent selectedEmail renders no selection line`. |
| Task 7: unchanged order-list search | The order list's search also matches customer email. | The order-list name-only assertion in `laundry-list-page.interaction.test.tsx`. |
| Task 7: empty input | An empty input sends the customer reads (it is not skipped). | `an empty input sends no customer read, on either query hook`. |

## Traceability

| Spec (§9) | Tasks |
| --- | --- |
| 9.5.1 Filter allowlist | 2 |
| 9.5.2 Matching (one term, case, phone as stored, literal) | 2, 4 |
| 9.5.3 Exact pin on every T; settle, error and stale rules; guarantee; residual | 2, 4 (residual: preserved, no task, see Deferred) |
| 9.5.4 Count, `truncated`, 20 cap, race accepted | 2, 4 |
| 9.5.5 Rows, separator, wrap, accessible name, selected line, shared combobox, copy | 5, 6, 7 |
| 9.5.6 Tenant isolation, roles, A1 | 1, 2 |
| 9.5.7 Performance evidence and bar | 3, 8 |
| 9.7 tests 1–10 | 1: T2. 2: T2. 3: T2 (tenantless principal: the existing `tenant-read.authorizer.spec.ts` cases plus T2's added unit case; see Task 2 Step 1). 4: T1, T2. 5: T2. 6: T4. 7: T4. 8: T6. 9: T5–T7. 10: T7. |

## Deferred / out of scope

From §9.10, all unchanged by this plan:
- digit-only phone matching;
- multi-term search;
- any index or trigram support;
- email or phone search outside the intake picker;
- `CHECK` constraints against empty or padded emails (the residual stays as documented);
- inline customer creation.

## Execution / scheduling risks

- The worktree has no `node_modules` or generated `apps/api/src/schema.gql`. The schema is written when `AppModule` boots (Task 2's e2e run), so that run must happen before Task 4's codegen.
- Tasks 1 and 3 can stop the slice and send it back to M2. They are placed first so that no web work is wasted.
- The e2e suite runs with `maxWorkers: 1` against the configured E2E target database. The performance seed adds 10,000 rows to a test tenant and `removeTestTenants` deletes them. `afterAll` removes the tenant even after a partial seed. If the process is killed before `afterAll`, nothing removes it automatically. The report and the console log carry the tenant id. Such a tenant is reported at closeout and removed only as a separate, owner-approved task.

## Closeout inventory

Evidence archive: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/182/` (`$EV`).

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `spec/182-customer-search-email-phone` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `spec/182-customer-search-email-phone` (remote, once pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/182-customer-search` | Yes | Remove | Automatic once clean and the evidence is archived | `$EV` |
| `node_modules`, `dist`, generated `apps/api/src/schema.gql` in the worktree | Yes | Remove with the worktree | Regenerable | — |
| `$EV` contents: performance JSON reports, characterization break outputs, browser-check notes and screenshots | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `$EV` |
| Performance test tenant and its 10,000 customers (`test-tenant-<uuid>` in the E2E target database) | Yes, by the test | Removed by the test (`removeTestTenants` in `afterAll`) | Automatic. If one is left behind by a killed run: report it at closeout by tenant id, and remove it only as a separate owner-approved task | The tenant id is in the report in `$EV` |
| `.superpowers/sdd/2026-12-10-laundry-intake-customer-search-email-phone-plan/` (subagent-driven-development ledger, if created) | Yes | Archive, then remove with the worktree | Automatic (local copy, `sha256sum` manifest) | `$EV` |
| E2E target database (`clensy_test` or the configured target) | No (shared) | Keep | Never dropped in a slice closeout | — |

The slice creates no Docker container, image, network or volume.

## M5 round 1 resolution

M5 round 1 (independent reviewer, 2026-12-10) returned revision 1 with five blocking findings. None is a specification gap.

| # | Finding | Resolution |
| --- | --- | --- |
| 1 | `laundry-list-page.test.tsx` and `laundry-list-page.interaction.test.tsx` mock `@clensy/client` without the new hook, and assert the old variables, row text and copy. Tasks 4 and 6 would not pass. | Task 4 Step 2b updates both mocks and the variables assertion. Task 6 updates the row text and copy. Both files are in the File map. |
| 2 | The phone isolation test could not pass, because every gate customer has phone `555-0100`. The same-tenant check also assumed a single row. | Task 2 Step 2 sets a run-unique phone on world.a's customer. Cross-tenant checks assert that none of world.a's ids appear. The same-tenant check asserts its ids are included. |
| 3 | §9.7 test 3’s tenantless principal had no coverage. | Mapped to the existing `tenant-read.authorizer.spec.ts`, plus one added unit case. An e2e test is impossible because `SUPER_ADMIN` is forbidden on `customers`. See Task 2 Step 1 and Traceability. |
| 4 | §9.5.7 requires the query plan to be recorded. | Task 3 records the full JSON plan of each statement and text. |
| 5 | Tests pinning already-correct behavior were not labelled. | They are labelled in Tasks 2, 5, 6 and 7, with break entries in [Characterization tests](#characterization-tests). |

Non-blocking notes folded in:
- the capture keeps only `customer_entity` statements;
- the schema is regenerated by booting `AppModule`, not by `nest build`;
- the orphaned-tenant claim is corrected, and the tenant id is recorded;
- an `.superpowers/sdd/…` inventory row is added;
- the Task 2 phone fixtures are run-unique;
- line 2 uses plain spaces around the hidden separator;
- the API test covers `\`;
- the Task 2 Interfaces wording is fixed;
- the Task 3 selection matches the shipped operation;
- the report records the row counts and the chosen index.

## Gate outcomes

### M5 Plan Review

```text
Decision: Accepted
Subject (plan): docs/superpowers/plans/2026-12-10-laundry-intake-customer-search-email-phone-plan.md (revision 2)
Accepted specification: docs/superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md §9 (Amendment #182, Accepted 2026-12-10), read with §8.4.4
Delivery goal: The intake customer picker searches name, phone and email on the existing root `customers` connection, pins an exact email first, shows the email on every row and shows the selected customer's email. No new endpoint, migration or load-more.
Review summary: Round 1 returned revision 1 with five blockers (see M5 round 1 resolution). Round 2 found all five resolved, all owner requirements kept, and no new product semantics.
Findings: None (no plan blockers)
Traceability: adequate (coverage and deferrals checked; §9.7 test 3's tenantless part is mapped to unit coverage, with the reason)
Gate: Proceed to M6. No implementation activity before this Accept.
Authority: Plan governs sequencing/execution; specification governs product semantics.
```

Reviewer: a fresh, independent agent on the most capable model. It did not write the specification or the plan. Two rounds, 2026-12-10.

Round 2 non-blocking notes, folded in as precision with no change in scope:
1. More lines of `laundry-list-page.interaction.test.tsx` to update: line 25, line 541, line 560, and the settled-empty default for the exact mock (Task 4 Step 2b, Task 6).
2. The tenantless unit case evaluates the merged filter with `applyFilter`, not only its structure (Task 2 Step 1).
3. The shared-fixture phone change is made at the start of its test and commented (Task 2 Step 2).
4. Row `textContent` expectations include the hidden `·` (Task 6).

The M6 record must state that §9.7 test 3's tenantless part is covered at unit level, and why.

### Slice Completion Report (M5)

| Field | Value |
| --- | --- |
| **Stage** | M5 Plan Review |
| **Status** | Ready for M6 |
| **Specification** | Amendment #182, Accepted 2026-12-10 (M3: two rounds, independent reviewer; owner confirmed all ten §9.11 calls) |
| **Plan** | Revision 2, Accepted 2026-12-10 (M5: two rounds, independent reviewer) |
| **Shipped** | None. Specification and plan only. No production code, test or configuration has changed. |
| **Validation** | N/A at M5. No tests run. All verification is planned in Tasks 1–8. |
| **Open risks** | Task 1 (A1) or Task 3 (performance bar) can return the amendment to M2. A tenant left behind by a killed performance run needs a separate, owner-approved removal. |
| **Next gate** | M6 Implementation, on the owner's go-ahead. |

### M6 Implementation

Executed 2026-12-10 on `spec/182-customer-search-email-phone`, after the M5 Accept (commit `ef49183` records both Accepts). Each task ran with a fresh implementer agent and a fresh task reviewer. Evidence archive: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/182/` (`$EV`).

| Task | Commits | Result |
| --- | --- | --- |
| 1 — A1 FINANCE relation reads | `f16c0b9` | PASS. A1 holds: FINANCE reads `customer.email`/`phone` through booking, invoice and laundryOrder. Not sent back to M2. Break: the customer authorizer matching no row failed exactly the 3 assigned cases. |
| 2 — Filterable email and phone | `cd3a5e1` | RED 7 failed (unknown fields), GREEN 39/39 e2e + 5/5 unit. Breaks: authorizer removed (both assigned tests failed; the COUNT lost `tenantId`); `tenantFilterFor(null)` → `{}` (assigned tests failed). |
| 3 — Performance evidence | `22ea0c5` | Bar met; not sent back to M2. No index, migration or production change. |
| 4 — Two reads, merge, exact pin | `02cbf98` | RED 19 failed, GREEN 21/21 hook tests; full web suite passing. Codegen re-run by the controller: no diff. |
| 5 — Combobox hint and selection | `21062bb` | Break (`aria-describedby` always set) failed the assigned test. |
| 6 — Rows, wrap, copy, `selectedEmail` | `a023e51`, `71a5e79` | Break (line 2 always both fields) failed both assigned tests; break (selection line when absent) failed its assigned test. |
| 7 — Dialog holds the selection | `23580fe` | Breaks: order list also matching email failed the name-only test; empty input sending the contains read, and separately the exact read, each failed the assigned test at its own assertion. |
| 8 — Verification, browser, record | this commit | See below. |

**Verification on `23580fe`** (outputs in `$EV/task8-*.txt`):

| Command | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Passed |
| `pnpm lint` | Passed (6/6 tasks) |
| `pnpm test` | Passed: api 94 suites / 1,482 tests; web 73 files / 2,839; `@clensy/web` 18 / 448; ui 11 / 124; validation 6 / 79; client 2 / 15 |
| `pnpm build` | Passed (7/7 tasks) |
| `pnpm --filter api test:e2e` | Passed: 70 suites / 782 tests; 1 suite / 1 test skipped (the opt-in performance spec) |

**Performance (§9.5.7)** — 10,000 customers in one tenant, 20 runs per statement, 7 texts × 3 statements. Every statement a sequential scan; no index used or added.

| Statement | Max p95, Task 3 (`22ea0c5`) | Max p95, final (`23580fe`) | Bar |
| --- | --- | --- | --- |
| Contains nodes | 36.71 ms | 16.10 ms (`@example.com`) | < 100 ms |
| Contains count | 36.52 ms | 16.37 ms (`perf-4321@example.com`) | < 100 ms |
| Exact nodes | 14.02 ms | 6.57 ms (`555-1`) | < 100 ms |
| Largest per-search sum (diagnostic) | 85.8 ms | 36.77 ms | — |

Reports: `$EV/perf-182-task3.json`, `$EV/perf-182-final.json`. Both test tenants (`c47b13f2-…`, `d7345738-…`) were removed by the test; a read-only check found 0 rows left.

**Browser check** (`$EV/task8-browser-check.md`, screenshots `$EV/browser-*.png`): this branch's API (:3100, `clensy_test`) and web (:3101), a SCHEDULER of a temporary tenant, at 1280 and 375 px. All Step 3 checks passed: namesakes sharing a phone differ by email; an upper-case complete email pins its customer; the long email wraps with no overflow; the hint shows; the selected line shows and clears on the next keystroke; accessible names carry no middle dot and include the email; ArrowDown/Enter/Escape behave as in #160; 22 namesakes show 20 options and the "more" copy. The temporary tenant was removed afterwards (0 rows left).

**§9.7 test 3, tenantless part:** covered at unit level only (`tenant-read.authorizer.spec.ts`, including the added `or` on email and phone case), because `SUPER_ADMIN` is forbidden on `customers`, so no e2e principal can reach the read without a tenant.

**Deviations from the plan (no scope or semantics change):**
- Tests outside the named lines changed only where the spec requires it: the hint is always passed to the customer picker, so two existing `aria-describedby` assertions now expect `…-hint …-error`, and the server-field-error test expects `…-hint …-selection …-error` (§9.5.5).
- Characterization evidence was tightened in review: the combined empty-phone/empty-email test was split (`71a5e79`) so each case fails under its break, and an extra break run proves the exact-read assertion of the empty-input test.
- The browser check ran this branch on spare ports against `clensy_test`, not on the Docker dev stack, which serves another checkout on :3000/:3001.

**Retained data:** none. No test tenant was left behind.

**Non-blocking observations parked for M7:** a local `escapeLike` copy in the performance spec; the performance report is not written if a statement fails mid-loop; `app?.close()` in its `afterAll`; exact-read escaping pinned only for `_`; no assertion on the option's accessible name (checked in the browser instead); the popup sits below the selected line if both ever show (not reachable: typing clears the selection first).

### Slice Completion Report (M6)

| Field | Result |
| --- | --- |
| Slice | #182 Customer search by name, phone and email |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/182 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | Pending |
| M8 | Pending |
| M9 | Pending |
| Branch | `spec/182-customer-search-email-phone` |
| PR | None yet (push and PR not authorized) |
| Status | **Ready for M7** |

#### Shipped

- The intake customer picker searches name, phone and email on the existing tenant-scoped `customers` connection, with one term, matched case-insensitively and literally.
- A complete email always pins its customer first, even when more than 20 customers share the name.
- Every result row shows `phone · email`; a long email wraps; the separator is hidden from screen readers.
- After a selection, the picker shows "Selected: {email}" until the next edit.
- Customer `email` and `phone` are filterable; tenant isolation and the count scope are unchanged and tested.
- Opt-in performance evidence: every statement under 100 ms p95 at 10,000 customers per tenant.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** |
| Typecheck | **Passed** (via `pnpm build`) |
| Lint | **Passed** |
| Build | **Passed** |
| Package validation | N/A |

#### Next Gate

**M7 — Code Review**

### M7 Code Review

```text
Decision: Approved for merge
Subject: branch spec/182-customer-search-email-phone, bcf92ad..bcc22c2 (approved head A = bcc22c2; no PR yet)
Accepted specification: docs/superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md §9 (Amendment #182), read with §8.4.4
Accepted implementation plan: docs/superpowers/plans/2026-12-10-laundry-intake-customer-search-email-phone-plan.md (revision 2)

Plan tasks reviewed:
- Task 1 A1 FINANCE relation reads (f16c0b9): ✓
- Task 2 filterable email/phone (cd3a5e1): ✓
- Task 3 performance evidence (22ea0c5): ✓
- Task 4 exact-email op, merge, two-read hook (02cbf98): ✓
- Task 5 combobox hint/selection (21062bb): ✓
- Task 6 rows, wrap, copy, selectedEmail (a023e51, 71a5e79): ✓
- Task 7 dialog holds the selection (23580fe): ✓
- Task 8 verification, browser check, M6 record (bcc22c2): ✓

Verification evidence:
- $EV/task8-test.txt, task8-lint.txt, task8-build.txt, task8-e2e.txt (70 suites / 782 passed, 1 skipped: the opt-in performance spec)
- $EV/task2-red.txt, task2-green.txt; every characterization break run (each assigned test failed because of its break)
- $EV/perf-182-final.json (max p95 16.37 ms vs 100 ms; tenantId predicate in all 21 statements)
- $EV/task8-browser-check.md and screenshots (1280 and 375 px)

Review summary: Tenant isolation holds for nodes, COUNT and relation filters; A1 proven for FINANCE. The hook's settle/error/stale rules, exact pin, de-duplication, 20 cap and `truncated` match §9.5.3–§9.5.4. Copy, separator, wrap and selected line match §9.5.5. No endpoint, migration, index or load-more; the order-list search stays name-only.
Blocking findings: None (no merge blockers)

Non-blocking observations:
1. Important: no automated assertion of an option's accessible name (§9.7 test 8). The plan's File map assigned it to apps/web/lib/laundry-customer-picker.interaction.test.tsx, which is untouched. Covered today by the exact line-2 markup test and the Task 8 browser a11y-tree check. Recommended: a test-only follow-up.
2. Minor: laundry-intake-customer-search.e2e-spec.ts:326, the phone branch of the isolation loop is not separately break-proven.
3. Minor: :336, the count test's text matches 0 rows (the SQL-predicate assertion still holds).
4. Minor: the exact-pin e2e inserts 22 tag-unique customers into the bootstrap tenant, following the file's existing pattern.
5. Minor: use-laundry-customer-search.ts:65, comment not reflowed.
6. Minor: customer-search.performance.e2e-spec.ts:229 `app.close()` if beforeAll failed early; report not written on a mid-loop failure (:319).
7. Minor: tenant-read.authorizer.spec.ts:76 `as never` cast.
All parked M6 minors and controller rulings were triaged; none must be fixed before merge.

Gate: Merge per human/project norms, after the CLAUDE.md merge preflight. M8/M9 may follow when appropriate.
```

Reviewer: a fresh, independent agent on the most capable model (Opus), which did not write the specification, the plan or the code; read-only. Per CLAUDE.md "M7 code review: who reviews". It also served as the subagent-driven-development final whole-branch review. This record is a docs-only commit after the approved head `bcc22c2`.

### Slice Completion Report (M7)

| Field | Result |
| --- | --- |
| Slice | #182 Customer search by name, phone and email |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/182 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** (independent reviewer, head `bcc22c2`) |
| M8 | Pending |
| M9 | Pending |
| Branch | `spec/182-customer-search-email-phone` |
| PR | None yet (push and PR not authorized) |
| Status | **Ready for M8** |

#### Shipped

- As in the M6 report; no change since.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** |
| Typecheck | **Passed** |
| Lint | **Passed** |
| Build | **Passed** |
| Package validation | N/A |

#### Next Gate

**M8 — Refactoring**

### M6 fix wave: M7 round 1 observations

On 2026-12-11 the owner asked for all seven round 1 observations to be fixed before merge. One fixer agent made the fixes against the base `ecec633`; the brief and report are in the plan's subagent workspace. The fix range is `ecec633..7b4c1ce`. Only tests changed, plus one comment, so production behavior did not change.

| # | Fix | Commit | Evidence |
| --- | --- | --- | --- |
| 1 | A test asserts each option's accessible name, for example `Ana Reyes 555-0101 ana@example.com`, with no `·` and no `aria-label`. The name is computed by a small helper that follows the accname "name from content" rule for this markup, because no accname library is installed. | `81d0e00` | `$EV/m7r1-f1-characterization.txt`. Break: the separator loses `aria-hidden`. The new test failed and 12 passed. |
| 2 | The cross-tenant isolation test is split into an email case and a phone case. | `0c5ee98` | `$EV/m7r1-f2-characterization.txt`. Break: `@Authorize` is removed from `CustomerType`. The email case and the phone case each failed, and so did the count test. |
| 3 | The count test searches for text that matches two customers in the same tenant, and asserts `totalCount` is 2. | `0c5ee98` | — |
| 4 | The exact-pin test deletes its 22 namesake rows in a `finally`. A read-only check found 0 rows left in `clensy_test`. | `0c5ee98` | — |
| 5 | The comment in the search hook is reflowed. No code changed. | `48802c2` | — |
| 6 | The performance spec uses `app?.close()`. It writes the report in a `finally` and marks it `incomplete` after a failure partway through. The p95 assertions still run only after a complete run. | `efacf0c` | `$EV/perf-182-m7r1.json`. Max p95: 15.77 ms for contains nodes, 20.07 ms for the count, 6.12 ms for the exact read. The test tenant was removed. |
| 7 | The `as never` cast becomes `as Filter<Sample>`. A `lint --fix` formatting follow-up is in `7b4c1ce`. | `2b1075b`, `7b4c1ce` | — |

Verification on `7b4c1ce`, in `$EV/m7r1-*.txt`:
- web: 73 files, 2,840 tests passed;
- api unit: 94 suites, 1,482 tests passed;
- api e2e: 70 suites and 783 tests passed; 1 suite and 1 test skipped, which is the opt-in performance spec;
- web, api and root lint passed;
- root build passed.

### M7 Code Review — round 2

```text
Decision: Approved for merge
Subject: branch spec/182-customer-search-email-phone, bcf92ad..7b4c1ce (approved head A = 7b4c1ce; no PR yet). The fix range is ecec633..7b4c1ce.
Accepted specification: docs/superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md §9 (Amendment #182), read with §8.4.4
Accepted implementation plan: docs/superpowers/plans/2026-12-10-laundry-intake-customer-search-email-phone-plan.md (revision 2)

Plan tasks reviewed:
- Tasks 1–8 (f16c0b9 … bcc22c2): ✓ (unchanged since round 1; spot-checked)
- Round 1 fix wave F1–F7 (81d0e00, 0c5ee98, 48802c2, 2b1075b, efacf0c, 7b4c1ce): ✓ (each observation resolved)

Verification evidence:
- The review diffs match git for both ranges. No production change: the only non-test file, use-laundry-customer-search.ts, changed comments only.
- The m7r1-f1 and m7r1-f2 characterization runs are valid: each assigned test failed because of its break.
- $EV/m7r1-web-test.txt, m7r1-api-test.txt, m7r1-api-e2e.txt, plus the lint and build logs.
- $EV/perf-182-m7r1.json: 21 statements, complete; max p95 is 20.07 ms against a 100 ms bar.

Review summary: The fix range changes only tests and one comment, and it weakens no assertion. The accessible-name helper is a faithful approximation of accname "name from content" for this markup. It would catch a missing `block` class, a missing `aria-hidden`, a missing email and an added `aria-label`.
Blocking findings: None (no merge blockers)

Non-blocking observations:
1. Low: laundry-customer-picker.interaction.test.tsx:104–109. The name helper does not model display:none or `hidden`. No node in the current markup is hidden that way.
2. Low: customer-search.performance.e2e-spec.ts:299–300. If the row-count query in the `finally` throws, it masks the original error. This affects diagnostics only.
3. Low: laundry-intake-customer-search.e2e-spec.ts:324. The phone case's count under a break includes the email case's row. This is cosmetic coupling between the two cases.
4. Info: the characterization logs do not record the revert check. The clean tree at 7b4c1ce stands in for it.
5. Info: the fix report said 22 earlier "Jo Lim" rows remained in clensy_test. A controller read-only check found 0 (by name and by email), so nothing is left.
6. Info: record the fix wave and this decision. That is done in this section.

Gate: Merge per human/project norms, after the CLAUDE.md merge preflight. M8/M9 may follow when appropriate.
```

Reviewer: a fresh, independent agent on Opus. It did not write the specification, the plan, the code or the fixes, and it did not do the round 1 review. The review was read-only, under CLAUDE.md "M7 code review: who reviews". This record is a docs-only commit after the approved head `7b4c1ce`, so the head M7 approved for merge (`A` in the merge preflight) is `7b4c1ce`.

### M8 Refactoring

```text
Decision: N/A
Subject: branch spec/182-customer-search-email-phone at 7b4c1ce
Scope:
- apps/web/components/laundry/create-laundry-order-dialog.tsx (customer selection state)
- apps/web/lib/use-laundry-customer-search.ts, packages/web/src/laundry/laundry-customer-picker.tsx, packages/web/src/laundry/laundry-search-combobox.tsx
- apps/api/test/customer-search.performance.e2e-spec.ts, apps/api/test/laundry-intake-customer-search.e2e-spec.ts
Accepted specification: docs/superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md §9
Accepted implementation plan: docs/superpowers/plans/2026-12-10-laundry-intake-customer-search-email-phone-plan.md
M7 / authorization: Approved for merge (round 2, head 7b4c1ce); the owner asked for M8 on 2026-12-11

Maintainability goals considered:
- Merge the dialog's three selection states (round 1 M7 note): `customerQuery` (the search text), `selectedCustomer` (the email line) and the form field (the id that validation and submit use). They do different jobs, and the same two handlers (`onQueryChange`, `onSelect`) set them together. Merging them means rewiring the react-hook-form field contract. That is riskier than the benefit: the duplication is two lines.
- Share `escapeLike` between the API tests and the web helper. The API test tree cannot import the web package's helper, and a shared module would be a new boundary that this slice does not need.
- The hook, the merge and the combobox are already small and covered by tests. No duplication or complexity was found that would justify a structural change.

Changes: None
Verification: Before — the M7 round 2 evidence on 7b4c1ce. After — N/A (no change).
Externally observable behavior changes: None

Gate: N/A — proceed to M9.
```

### Slice Completion Report (M8)

| Field | Result |
| --- | --- |
| Slice | #182 Customer search by name, phone and email |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/182 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** (including the M7 round 1 fix wave) |
| M7 | **Approved** (round 2, independent reviewer, head `7b4c1ce`) |
| M8 | **N/A** |
| M9 | Pending |
| Branch | `spec/182-customer-search-email-phone` |
| PR | None yet (push and PR not authorized) |
| Status | **Ready for M9** |

#### Shipped

- As in the M6 report. The fix wave adds the accessible-name test and makes the isolation, count, cleanup and performance-report tests stricter or more robust.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** |
| Typecheck | **Passed** |
| Lint | **Passed** |
| Build | **Passed** |
| Package validation | N/A |

#### Next Gate

**M9 — Documentation**

### M9 — Documentation: Complete (2026-12-11)

M7: Approved (round 2, `7b4c1ce`). M8: N/A.

**Scope:** `apps/web/README.md` (the intake dialog's customer search bullet), `packages/web/README.md` (the `LaundrySearchCombobox` and `LaundryCustomerPicker` bullets), `docs/superpowers/README.md` (the lifecycle spec's index row), `docs/history/shipped-slices.md` (a new #182 note), and this plan's Gate outcomes.

| Change | Kind | Caused by |
| --- | --- | --- |
| `apps/web/README.md`: the customer search bullet now describes the two reads (name, phone or email contains; exact email pinned first), the settle and error rules, and `truncated`. A new "Rows and selection" bullet covers `phone · email`, the hint and the "Selected:" line. | Content | Tasks 4, 6, 7 (`02cbf98`, `a023e51`, `23580fe`) |
| `packages/web/README.md`: the combobox gains `hint` and `selection` and a "Description" rule (the `aria-describedby` order, and the catalog pickers unchanged). The picker bullet gives the new row text, copy and `selectedEmail`. | Content | Tasks 5, 6 (`21062bb`, `a023e51`) |
| `docs/superpowers/README.md`: the lifecycle spec row names Amendment #182. | Content | Amendment #182 Accepted (`ef49183`) |
| `docs/history/shipped-slices.md`: a #182 note, because the slice changes the API (`email` and `phone` become filterable). | Content | Task 2 (`cd3a5e1`) |
| M9 and M10 records in this section | Content | M9 and M10 outcomes |

**Checked, no change needed:**
- `docs/features/laundry.md` only points to `apps/web/README.md` for the screens.
- No changelog exists.
- The index's plan count ("89 so far" on this branch's base) is left alone. `main` has since rewritten that line to "91 so far" (#231), so editing it here would conflict. After the merge the count is one short (92 files). Correct it when the branch is updated against `main`, or in the next docs slice.

**Editorial verification:**
- **Links:** a scripted check of every relative link and heading anchor in the four documents, the spec and this plan resolves all 179, with 0 broken.
- **Heading hierarchy:** `###` under `## Gate outcomes`, as in the precedents. The shipped-slices note is a `##`, like its neighbours.
- **Status consistency:** the spec and the plan are Accepted, and M7 has approved. The shipped-slices note follows that file's convention ("Shipped in this slice"); no document claims a merge.
- **Terminology:** as in spec §9: "contains read", "exact read", "selected line", and `truncated`. The copy strings are quoted verbatim.

### M10 — Workflow Validation: N/A (2026-12-11)

The slice changes no workflow asset. `git diff --name-only bcf92ad..HEAD` lists nothing under `docs/workflows/`, no `workflow.yaml` and nothing under `.claude/`. M10 applies only when a slice changes workflow assets (process spec §2.12).

### Slice Completion Report (M9)

| Field | Result |
| --- | --- |
| Slice | #182 Customer search by name, phone and email |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/182 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** (round 2, head `7b4c1ce`) |
| M8 | **N/A** |
| M9 | **Complete** |
| Branch | `spec/182-customer-search-email-phone` |
| PR | Opened after this record |
| Status | **Ready for merge** (after the merge preflight) |

#### Shipped

- As in the M6 report, plus the documentation above.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** (on `7b4c1ce`; this stage changes documentation only) |
| Typecheck | **Passed** |
| Lint | **Passed** |
| Build | **Passed** |
| Package validation | N/A |

#### Next Gate

**None — slice complete** (merge per the owner's decision, after the CLAUDE.md merge preflight)
