# Customer Laundry History, Balance & Loyalty Figures — Implementation Plan (M4, #41)

- **Status:** **Accepted**, 2026-12-24 (M5 round 2, on revision 2). Revision 3 records the acceptance and applies the reviewer's notes; see "M5 record". M6 has not started and needs the owner's authorization.
- **Tracking:** #41. **Branch and worktree:** `feat/41-customer-laundry-history-loyalty`, from `main` at `b282745`, in `.worktrees/41`.
- **Implements:** `docs/superpowers/specs/2026-12-24-customer-laundry-history-loyalty-design.md`, Accepted, revision 3, committed locally in `d0034ee`, SHA-256 `97413753ccfe51be35bba55b806b81a94b2e3d1c36965cd38e968f3bc1f37251`. "§" means this spec. **If this plan and the spec disagree, the spec wins** and the plan is revised.
- **Relies on, unchanged:** the Accepted specifications in that spec's "Depends on" row.
- **Authorization boundary:** planning only. This plan authorizes no code, push, PR, merge or deployment.
- **Repository home:** once the owner approves the draft, it is copied to `docs/superpowers/plans/2026-12-24-customer-laundry-history-loyalty-plan.md`.
- **Pre-validation:** none claimed. The code was read; no command in this plan was run.

## Goal

Add two read-only GraphQL queries, customer balance and customer loyalty, and three read-only sections in the customer drawer: balance, loyalty figures and laundry history. Everything is calculated on read from what billing already stores.

## Constraints

**SHALL**
- Count distinct orders with money retained, and sum what is retained after refunds (D1, §4.4).
- Take amount due from the one billing rule behind `Invoice.amountDueMinorUnits` (D4, §4.3).
- Report outstanding and credit separately, excluding `VOID` and `REFUNDED` (§4.3, call 1).
- Scope every read by the caller's tenant; answer `null` for a missing or foreign customer (§4.6).
- Return exact money up to `Number.MAX_SAFE_INTEGER`, and fail beyond it (§4.2 rule 4).

**SHALL NOT**
- Add a table, column, migration, backfill, counter, sync call, mutation, audit event or lock (D2, §4.2).
- Let billing, payments, customers, laundry or logistics import loyalty (D3, §4.5).
- Add points, tiers, rewards, redemption, discounts or refund classification (D3, D4, call 2).
- Consult order status (call 3), give `FINANCE` access (call 4), or add customer-list search (call 5).
- Change the billing page, any existing operation, or any field on `Customer`, `LaundryOrder` or `Invoice`.

## Verified while planning

- `amountDueMinorUnits` is computed inline in `invoice.resolver.ts` as total minus net paid. No shared function exists.
- `BillingModule` already imports `CustomersModule`, and `CustomersService.getCustomer(id, tenantId)` returns `null` for a foreign or missing customer. Neither module needs a new dependency to check existence.
- `invoices` and `laundryOrders` already filter by the ids and payment status the history needs. No API change is needed for history.
- The release gate rejects any result object without an `id` ("object without id"). The new results have none, so its classifier needs a scoped rule, as #159 did for the price preview.
- Two pinned counts will change: 76 root fields become 78, and 78 role-matrix keys become 80.
- `packages/client/src/generated/graphql.ts` is committed. `apps/api/src/schema.gql` is ignored and written when the API boots.

## Contracts

Names are planning choices; behavior is the spec's.

- **Billing domain** `invoice-amount-due.ts`: a pure function, total minus net paid. The resolver field and the balance both call it.
- **Billing domain** `customer-balance.ts`: a pure function from receivable invoices to `{ outstandingMinorUnits, creditMinorUnits }`. It throws `RangeError` if a sum is not a safe integer.
- **Billing application** `CustomerBalanceService.getBalance(customerId, tenantId)`: private to billing. It checks the customer, then reads the receivable invoices.
- **Billing application** `RetainedAmountReader.listRetainedByOrder(customerId, tenantId)`: exported from `BillingModule`. It returns `{ laundryOrderId, retainedMinorUnits }[]` over active invoices and names no loyalty concept.
- **Loyalty domain** `loyalty-figures.ts`: a pure function that groups by order again, then counts and sums. It throws `RangeError` in the same case.
- **Loyalty application** `CustomerLoyaltyService.getFigures(customerId, tenantId)`: uses only `CustomersService` and `RetainedAmountReader`.
- **GraphQL** `customerBalance(customerId: ID!): CustomerBalance`, with `outstandingMinorUnits: Float!` and `creditMinorUnits: Float!`.
- **GraphQL** `customerLoyalty(customerId: ID!): CustomerLoyalty`, with `paidTransactionCount: Int!` and `lifetimeSpendMinorUnits: Float!`.
- **Both queries:** nullable, `AuthGuard`, and the five roles of `customer(id)` (§4.6).

## Technical decisions to check at review

- **P1. Money as GraphQL `Float`.** The spec forbids `Int` but names no replacement. A JSON number is exact for integers up to `MAX_SAFE_INTEGER`, and the generated client type stays `number`. The alternative, a string or custom scalar, adds parsing for no gain within the spec's bound.
- **P2. One SQL statement for each read's figures** gives the consistent snapshot of §4.2 rule 3 without a lock or explicit transaction. The customer check is a separate earlier query and supplies no figure.
- **P3. The balance is summed in TypeScript**, not SQL, so the amount-due formula exists once. It loads two integers per receivable invoice of one customer.
- **P4. Retained amounts are summed per order in SQL** and read as text with a safe-integer check, as payments already does for refunds.
- **P5. History uses two queries.** The first reads one page of orders. The second reads the non-`VOID` invoices for those order ids. Ten orders a page keeps it well under the API's limit of 100.
- **P6. The drawer is widened** through its existing `widthClassName` prop, and rows get a compact form on small screens. Six columns do not fit in 420 px.
- **P7. The import guard scans every module except loyalty**, not only the five named. Later promotion code is then covered without editing the test.
- **P8. New text goes in a new `customers` namespace** in `packages/web`'s message catalogue. Order status, payment status and "Overpaid by" reuse the existing laundry messages.

## Open uncertainties

- **U1. Thousands separators.** The spec's sketch shows `₱14,350.00`, but the shared `formatMinorUnits` prints `₱14350.00`. The sketch is illustrative, so this plan reuses the shared function unchanged. Adding separators would change every money screen and is out of scope.
- **U2. Table fit.** The exact drawer width is settled by looking at it in a real browser in Task 7.
- **U3. Read cost.** No new index is planned: invoices are already indexed by customer. Task 4 records, as a one-off measurement and not a committed test, the query plan for one customer among many: at least 10,000 invoices spread over at least 500 customers, after `ANALYZE`. On a small table a full scan is normal and proves nothing. `customer-search.performance.e2e-spec.ts` is the precedent. The result goes in the evidence folder and the seeded rows, including one order per invoice, are removed. If the index is not used at that size, stop and report; an index would need a migration, which D2 does not authorize.
- No missing product rule was found. If M6 finds one, it stops and returns to the spec.

## Files

**API, new**
- `apps/api/src/modules/billing/domain/{invoice-amount-due,customer-balance}.ts`
- `apps/api/src/modules/billing/application/services/{customer-balance.service,retained-amount-reader}.ts`
- `apps/api/src/modules/billing/presentation/graphql/{customer-balance.type,customer-balance.resolver}.ts`
- `apps/api/src/modules/loyalty/loyalty.module.ts`, `domain/loyalty-figures.ts`, `application/services/customer-loyalty.service.ts`, `presentation/graphql/{customer-loyalty.type,customer-loyalty.resolver}.ts`
- Unit specs under each module's `tests/`, including `loyalty/tests/loyalty.import-boundary.spec.ts` and `loyalty/tests/loyalty.module.di.spec.ts`
- `apps/api/test/customer-balance-loyalty.e2e-spec.ts`

**API, changed**
- `billing/billing.module.ts`: two providers, one resolver, one export
- `billing/presentation/graphql/invoice.resolver.ts`: calls the shared rule, no behavior change
- `billing/tests/billing.module.di.spec.ts`: the new export
- `app/app.module.ts`: registers `LoyaltyModule`
- `test/helpers/root-operation-inventory.ts` and `test/root-operation-authorization.e2e-spec.ts`: two entries and the count
- `test/release-gate/{outcome,outcome.e2e-spec,probe,engine,role-matrix}.ts`, `probes/{customers,billing}.ts` and `test/two-tenant-release-gate.e2e-spec.ts`
- `test/malformed-ids.e2e-spec.ts`: both queries

**Client and web**
- `packages/client/src/operations/{billing,laundry,customers}.graphql`, and the regenerated `src/generated/graphql.ts`
- `packages/web/src/i18n/messages/en/customers.ts` (new) and `messages.ts`
- `apps/web/components/customers/{customer-balance-section,customer-loyalty-section,customer-laundry-history}.tsx` (new)
- `apps/web/lib/customer-laundry-history.ts` (new, pure row rules) and its test, plus `customer-drawer.interaction.test.tsx` (new)
- `apps/web/app/app/customers/page.tsx`: mounts the sections above Properties and sets the drawer width

**Docs:** `docs/superpowers/README.md`, `docs/features/laundry.md`, `docs/architecture/overview.md`, `apps/web/README.md`, and this plan.

**Must stay untouched:** production code in `payments`, `customers`, `laundry` and `logistics`; migrations; entities; `apps/web/app/app/billing/`; `packages/ui`; `docs/workflows/**`; dependencies and CI.

## Tasks, in order

Every code task writes its tests first, sees them fail for the stated reason, then implements. All tasks are type `code` unless marked. No task is `configuration`.

**Task 0 — Baseline** (docs/process)
- Confirm the branch, a clean tree and the spec hash. Run `pnpm install --frozen-lockfile`.
- Run the "Full checks" below on unchanged code and save the results. Stop and report any failure.
- E2e runs use `DB_NAME=slice41_test`, which Jest's setup creates. Never use `clensy` or `clensy_test`.

**Task 1 — Shared amount-due rule** (§4.3)
- Fails first: a unit test of the new function for unpaid, part-paid, paid and overpaid.
- Move the resolver's expression into it. The existing `invoice.resolver.spec.ts` stays unchanged and passes.

**Task 2 — Balance calculation and service** (§4.2, §4.3)
- Fails first: B1–B4 below.
- Then the pure function, the service and the module wiring.

**Task 3 — Retained amounts and the loyalty module** (§4.4, §4.5)
- Fails first: L1–L3 and I1 below.
- Then the billing reader and its export, the loyalty module, and its registration in `AppModule`.

**Task 4 — GraphQL surface, access and lifecycle** (§4.6, §7)
- Fails first: the inventory and role-matrix suites, the classifier accepting each new field with exactly its numeric keys, A1–A3 and E1–E6.
- The classifier's scoping cases pass already, so they are characterization test C3.
- Then both resolvers and types, with inventory, matrix and probe entries.
- The classifier rule covers exactly these two fields. It requires exactly the expected numeric keys and nothing else, so an unexpected field fails the gate. Probes request every field. The "own data" check gains a "figures" form that compares exact, non-zero values for a customer the probe prepares fresh for each call, with one part-paid and one overpaid invoice so that credit is non-zero too, because the shared world customer's figures move during the run.
- Update the "73 GraphQL + 5 REST = 78" and "24 queries" comments with the counts.
- Tasks 2 and 3 add no root field, so the gate stays green until this task.

**Task 5 — Client operations** (§4.7, §7 "End to end")
- Fails first: E7 below, because the operations it runs do not exist yet.
- Add `CustomerBalance`, `CustomerLoyalty`, `CustomerLaundryOrders` and `ActiveInvoicesForOrders`. The customer and order-id filters, the non-`VOID` filter and the newest-first sort (then by `id`, so pages stay stable) are written in the documents, so E7 tests exactly what the web app sends.
- Boot the API through the Task 4 e2e suite, confirm both queries appear in `schema.gql`, then run `pnpm --filter @clensy/client codegen`.
- Expected: the generated diff holds only the new operations and the types they use.

**Task 6 — History row rules** (§4.7)
- Fails first: H1–H2 below. Then the pure module `customer-laundry-history.ts`.

**Task 7 — Drawer sections** (§4.7)
- Fails first: W1–W6 below. Then the messages, the three components and the page change.
- Each section owns its query with `network-only`. History is keyed by customer, so its page resets when the customer changes.
- Zero figures are shown as zero, not as an empty state (§4.4 rule 6). History's empty state reads "No laundry orders."
- Check the drawer in a real browser at desktop and phone widths, against `slice41_test` data only.

**Task 8 — Full verification and docs** (docs/process)
- Run the full checks, then update the docs listed above.
- Record results here. Then M7 by a fresh independent reviewer on the most capable model, as `CLAUDE.md` requires.

## Required tests

**Unit, API**
- **B1.** Every balance row of the §4.4 table, including ₱1,000 paid with ₱100 refunded giving ₱100.
- **B2.** `REFUNDED` and `VOID` are excluded; two invoices never net against each other.
- **B3.** A total above 32 bits is exact; one above `MAX_SAFE_INTEGER` throws.
- **B4.** A `null` tenant or missing customer returns `null` and runs no invoice query.
- **L1.** Every loyalty row of the §4.4 table; no payments gives 0 and 0.
- **L2.** Two retained amounts for one order count once and sum once.
- **L3.** The large-sum cases of B3, and the `null` cases of B4.
- **I1.** The import boundary. It also asserts that the loyalty module exists and that a planted specifier is detected.

**E2e, against real Postgres**
- **E1. Lifecycle through real operations:** order, invoice, first payment, partial refund, full refund, payment again, overpayment, void, replacement unpaid, then paid. Both queries are checked after each step. A second order is invoiced and then cancelled; both reads show its unpaid invoice as outstanding until it is voided (call 3).
- **E2. Historical payments:** rows inserted directly, some back-dated, are counted with no backfill.
- **E3. Agreement:** outstanding minus credit equals the sum of `amountDueMinorUnits` from the `invoices` query, over a mixed set of invoices.
- **E4. Several orders and a large sum:** exact over HTTP, above the 32-bit range.
- **E5. Read-only:** invoice, payment, order and audit rows are identical before and after both reads.
- **E6. Independence:** with the loyalty service replaced by one that throws, payment, refund and `customerBalance` still succeed, and `customerLoyalty` alone fails.
- **A1. Roles:** all seven roles on both queries; `FINANCE` and `SUPER_ADMIN` are refused.
- **A2. Tenancy:** a foreign customer returns `null`, exactly like a random id; another tenant's invoices never change a figure.
- **A3. Malformed id:** the fixed #272 error on both queries.

- **E7. End to end, in Task 5:** through the real operations, an order is received, weighed, priced and invoiced. That invoice is voided and its replacement is paid. The order, which is for pickup, is then marked paid, processed, made ready, moved to awaiting pickup and completed by its own operations, because paying an invoice does not move an order. The same customer also has an older order. The test then loads the four client documents from `packages/client/src/operations/` and runs them against the API. The order appears once, above the older one, as `COMPLETED`, with the replacement's payment status, total and due and never the void invoice's, beside the matching balance and loyalty figures.

**Web**
- **H1. Row rules:** active invoice, no invoice priced and unpriced, overpaid, fully refunded ("—"), and replaced (the active invoice, never the void one).
- **H2. Unresolved invoices:** loading and failed never give "Not invoiced", a zero, or the order's own total.
- **W1.** Each section's loading, error and populated states, history's empty state, and credit shown only above 0.
- **W2.** One section failing alone, for each of the three; details, properties and the others still work.
- **W3.** Orders shown while invoices load, and while they fail.
- **W4.** Pagination requests the right offset, and resets for another customer.
- **W5.** Selecting a row opens `/app/laundry/[id]`, by click and by keyboard.
- **W6.** Reopening the drawer fetches the figures again.

**Characterization tests** (already-correct behavior). For each, M6 makes the named break outside the committed change, sees the named test fail, and does not commit the break.
- **C1. Customer create, edit and property edit** still work from the page and drawer. Breaks: the edit form stops sending the customer's changes; the create form stops refreshing the list; property edit stops sending its changes.
- **C2. Billing's due is unchanged.** Covered by the existing test "amountDueMinorUnits is total minus amount paid" in `invoice.resolver.spec.ts`. Break: the shared rule ignores the amount paid.
- **C3. The release gate still rejects any other result without an `id`,** including one shaped like the new figures under another field name. Covered by new cases in `outcome.e2e-spec.ts`. Break: the figures rule applies to every field.
- **Existing assertions** for customers, billing, payments and voiding stay unchanged and passing. The billing DI spec only gains the new export.

## Full checks

- `pnpm lint`. API lint runs with `--fix`, so check `git status` afterwards for unintended edits.
- `pnpm test`
- `pnpm --filter api exec tsc --noEmit` and `pnpm --filter web exec tsc --noEmit`
- `pnpm --filter "./packages/**" run --if-present build`
- `pnpm --filter api build:graphiql`, then `DB_NAME=slice41_test pnpm --filter api test:e2e --testPathIgnorePatterns two-tenant-release-gate`
- `DB_NAME=slice41_test pnpm --filter api test:e2e:release-gate`
- `pnpm --filter web build`
- Expected: all exit 0; no file under `migrations/` changed; nothing under "Must stay untouched" changed.

## Traceability

- **D1, calls 7 and 8, §4.4:** Task 3; L1–L3, E1, E2.
- **D2, §4.2:** Tasks 2–4; E2, E5, and the no-migration check.
- **D3, §4.5:** Task 3; I1, E6.
- **D4, call 1, §4.3:** Tasks 1–2; B1–B3, E3, C2.
- **Calls 2 and 5:** nothing built; checked in the M7 diff review.
- **Call 3:** the calculations never receive an order status; E1 covers a cancelled order.
- **§7 "End to end":** Task 5; E7.
- **§4.5, loyalty reads no other module's tables, entities or repositories:** Task 3; checked in the M7 diff review, since I1 covers only the reverse direction.
- **Calls 4 and 9, §4.6:** Task 4; A1–A3 and the release gate.
- **Call 6, §4.7:** Tasks 6–7; H1. The billing page is untouched.

## Risks

- **Release gate weakened by accident.** The new classifier rule is limited to two field names, and C3 proves that other fields still need an `id`.
- **Stale invoice cells after changing page.** Results count only once finished and error-free, through the existing `resolvedQueryData` and `resolvedInvoiceNodes` helpers.
- **`main` moves.** Follow `CLAUDE.md` "Merge preflight": no rebase, no force-push, and approval before an update push.

## Authorization gates

Each needs the owner's own go-ahead:
1. M5 plan review (given 2026-12-24).
2. M6 implementation, including local commits.
3. Push and opening the PR.
4. Any update push, the merge, and each destructive closeout item.

## Closeout inventory

Evidence archive: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/41/`.
- **Worktree** `.worktrees/41`. Created by this slice: yes. Fate: remove after the archive is verified. Authorization: automatic when every `CLAUDE.md` condition holds, otherwise ask. Asking is likely, because the web and GraphiQL builds leave `.next/`, `next-env.d.ts` and `public/`, which are not on its regenerable list.
- **Local branch** `feat/41-customer-laundry-history-loyalty`. Created: yes. Fate: remove with `git branch -d` after the worktree is gone. Authorization: automatic.
- **Remote branch** `feat/41-customer-laundry-history-loyalty`. Created: not yet. Fate: remove. Authorization: explicit approval naming the branch and its tip.
- **Database** `slice41_test`. Created: not yet (Task 0). Fate: remove. Authorization: explicit approval at closeout naming it, with no active connections.
- **Evidence** `.superpowers/sdd/2026-12-24-customer-laundry-history-loyalty-plan/`. Created: not yet. Fate: archive with a `sha256sum` manifest. Authorization: automatic (local copy).
- **Scratch scripts** `/tmp/claude-1000/s/319371095881/scratchpad/rev2.py`, `/tmp/claude-1000/s/319371095881/scratchpad/accept.py`, `/tmp/claude-1000/s/319371095881/scratchpad/planrev2.py` and `/tmp/claude-1000/s/319371095881/scratchpad/planrev3.py`. Created: yes. Fate: remove. Authorization: its own named item at closeout.
- **This draft** `/home/rex/.claude/plans/47b97bf0-48eb-42c3-99eb-0b9eb221f089-drafts/plan-for-review.md`. Created: yes. Fate: keep. Authorization: none needed.
- **Scratch migration databases** `clensy_migration_<32 hex>_test`. Created and dropped by the existing e2e suites. Any leftover is reported, not dropped.
- **Containers, images, volumes:** none created. The running `clensy-platform-postgres-1` is used as found.

## M5 record

- **Round 1**, 2026-12-24, fresh independent reviewer, read-only, on revision 1 (SHA-256 `5460505e66c2bc2344dfdb3ee77328ae3ce8ab9998a217d88f31075d921104ab`): **Returned for Revision**. Three blockers, all in the test strategy; no hidden redesign and no spec gap.
  1. C2's break could not fail the test it named. Fixed in C2.
  2. The §7 end-to-end requirement had no task. Added E7 in Task 5.
  3. The classifier's scoping tests pass already but were listed as failing first. Now C3.
- The nine non-blocking notes are applied too: cancelled order (E1), query-plan size (U3), exact figures in the gate probes, Task 5's failing test, "existing assertions", loyalty's own boundary, likely worktree question, this draft's authorization, and the count comments.
- **Round 2**, 2026-12-24, same reviewer, read-only, re-read all of revision 2 (SHA-256 `f64c990c65ecec4f0ef29589f50768b1846b8fe14729034aa98d2749c8d12efc`): **Accepted**, no plan blockers. It ran no tests; its conclusions come from reading the code.
- **Revision 3** applies the five round 2 notes: U3 is a one-off measurement, E7 has an older order and names the order's own steps, the history sort ends with `id`, and the gate probe's customer has credit. The reviewer said none needs another round. Revision 3 itself has not been re-reviewed. It changes no task, scope or product behavior.
- This acceptance authorizes no implementation, commit, push or cleanup.

## M6 record (2026-12-24)

Authorized by the owner on 2026-12-24, following revision 3 of this plan (SHA-256 `601f9801dce3ba47940ab52c5cf9d39fae1d8de6b6d5e2568af0bedc143f927e`, committed as `2a2acf9`). Everything above this section is unchanged since then. Node v20.20.0, database `slice41_test` only. No push, PR or other external write was made.

### Commits

Base: `b282745`.

| Commit | Task | Subject |
| --- | --- | --- |
| `d0034ee`, `2a2acf9` | — | the accepted specification and plan |
| `13f999e` | 1 | refactor(41): put the amount-due rule in one billing function |
| `114788a` | 2 | feat(41): calculate a customer's balance from billing's amount due |
| `ca02848` | 3 | feat(41): add the loyalty module, calculated from billing's retained amounts |
| `888d2fd` | 4 | feat(41): add the customerBalance and customerLoyalty queries |
| `bdf7478` | 5 | feat(41): add the client operations for the customer drawer |
| `1f6031a` | 6 | feat(41): add the laundry history row rules |
| `0c67a37` | 7 | feat(41): show balance, loyalty and laundry history in the customer drawer |
| `bbe3864` | 8 | docs(41): document the customer balance, loyalty figures and laundry history |

### Evidence

Files are in the evidence archive named in the closeout inventory.

- **Failing first:** each code task's tests were run and failed before its implementation (`t1-red.txt` to `t7-red.txt`, `t4-red-gate.txt`).
- **C1:** each of the three breaks failed exactly its own test (`c1-breaks.txt`).
- **C2:** the break failed "amountDueMinorUnits is total minus amount paid", 2725 expected and 3725 received (`c2-break.txt`).
- **C3:** with the figures rule applied to every field, both scoping cases failed (`c3-break.txt`). The break also failed the two exact-key cases.
- **I1:** a real planted import in billing also failed the guard. It was removed at once.
- **U3:** with 10,000 invoices over 500 customers, after `ANALYZE`, both statements use `IDX_invoice_customer_id`: 20 rows each, under 0.1 ms (`u3-result.txt`). The rows were seeded in a transaction that was rolled back. No index is needed.
- **U2, browser:** checked at 1280, 768 and 390 px (`browser/`). The six columns fit at 760 px, the phone shows cards, and nothing overflows. The figures matched the seeded data. Paging, opening a row by keyboard, and Back also worked. The only console error was a missing `favicon.ico`, which this slice does not touch. The seeded tenant was removed.

### Full checks

Before (`2a2acf9`, `baseline/`) and after (`bbe3864`, `final/`). All steps exited 0 in both runs, and the tree stayed clean.

| Check | Before | After |
| --- | --- | --- |
| Lint, both type-checks, packages, GraphiQL and web builds | pass | pass |
| API unit | 1732 | 1785 |
| Web app | 3101 | 3126 |
| `@clensy/web`, `ui`, `client`, `validation` | 1867, 210, 19, 79 | 1867, 210, 19, 79 |
| API e2e | 880, 1 skipped | 904, 1 skipped |
| Release gate | 12 | 12 |

The skipped test is the existing customer-search performance test, which runs only on request. No migration, entity, dependency, CI file or file under "Must stay untouched" changed.

### Deviations

- **E6** makes the live loyalty service throw, instead of booting a second app with a replacement. Closing a second app in the same process broke the first app's database connection. The behavior tested is the same.
- **The final checks** ran in parallel lanes (`full-checks-parallel.sh`), with e2e and the release gate still one after the other.

- **`test/release-gate/probes/shapes.ts`** also changed: it holds the `customerFiguresProbe` that Task 4's two probes share. The plan's file list names only `probes/{customers,billing}.ts`. (Added after M7 round 1.)

### Noticed, not changed

- The module table in `docs/architecture/overview.md` has no `payments` or `logistics` row. The namespace list in `packages/web/README.md` also lacked `jobs` and `customers`; that is fixed below.

## M7 round 1 and its fixes (2026-12-24)

A fresh independent reviewer, who did not implement the change, reviewed `b282745..cf02eae` and decided **Approved for merge** with no blocking findings (`m7/review.md`). The owner then asked for its non-blocking findings to be fixed and for M7 to be run again. No requirement, task or product behavior changed.

| Finding | Fix | Commit | Evidence |
| --- | --- | --- | --- |
| No test failed when the history's `key` was removed | A drawer test changes the customer in place, with no loading state, and expects page 1 | `9839b97` | With the `key` removed, only this test failed: offset 0 expected, 10 sent (`web-break.txt`) |
| The tenant e2e test would not notice a lost tenant filter in the invoice reads | An e2e test lets another tenant's caller past the customer check and expects zero figures | `9839b97` | With either filter removed, only this test failed (`e2e-break-balance.txt`, `e2e-break-loyalty.txt`) |
| `probes/shapes.ts` missing from the deviations | Added above | the commit of this record | — |
| `loyalty`, `payments` and `logistics` missing from `apps/api/README.md`; `customers` and `jobs` from `packages/web/README.md` | Added | `716fea2` | — |
| Why only the lifetime sum is checked was not explained | A comment in `loyalty-figures.ts`, no code change | `52990a3` | — |

Both new tests pass on the unchanged code, so their evidence is the break runs. Every break was restored and none was committed. The logs are in `m7-fixes/`.

Full checks on `716fea2` (`m7-fixes/full/`): all nine steps exited 0. Web app 3127, API e2e 905 with the same 1 skipped, API unit 1785, release gate 12.

## M7 record, round 2 (2026-12-24)

- **Decision: Approved for merge**, no blocking findings. Subject: `b282745..2c9c36a0eb9400e8019ca4a8fb352f8cd8620c2c`, the whole branch.
- **Reviewer:** another fresh agent on the most capable model, which neither implemented the change nor took part in round 1. This record cites its report, `m7-round2/review.md`.
- **Plan tasks 0 to 8:** all covered; none deferred or missing.
- **Verification it ran itself:** all nine full-check steps exited 0 on `2c9c36a` (API unit 1785, web app 3127, API e2e 905 with 1 skipped, release gate 12). It repeated the three round 1 break runs in a throwaway copy; each failed only its own new test.
- **Taken from the M6 evidence:** the baseline, the failing-first runs, C1 to C3, the U3 query plan and the browser check. There is no CI run yet.
- **Non-blocking observations:** four, none needing a change. They are in the report.

## M8 record (2026-12-24)

- **Decision: N/A.** No worthwhile maintainability improvement was found, so no code changed and there is no before-and-after run.
- **Scope:** the code this slice added in `billing`, `loyalty`, `apps/web/components/customers/` and `apps/web/lib/customer-laundry-history.ts`. **Authorization:** M7 round 2, Approved for merge.
- **Considered and rejected**, by the implementer and the round 2 reviewer:
  - One wrapper for the balance and loyalty sections: it saves little and ties together two sections the spec keeps independent.
  - Sharing the `RetainedAmount` type with billing: the three-line copy keeps the loyalty calculation free of a billing import.
  - One constant for the five customer-view roles: it would also change the customers module, outside this slice.

## M9 record (2026-12-25)

- **Decision: Complete.** Based on M7 round 2, Approved for merge, and M8 N/A.
- **Scope:** the Markdown files this branch changes, plus `docs/history/shipped-slices.md`.
- **Already updated in M6 and after M7 round 1:** `docs/features/laundry.md`, `docs/superpowers/README.md`, `apps/web/README.md`, `apps/api/README.md`, `packages/web/README.md`, and the `billing` and `loyalty` rows of `docs/architecture/overview.md`.
- **Content added now:**
  - `docs/history/shipped-slices.md`: the #41 note, as recent API slices such as #42 and #272 have. Task 8 did not list it.
  - `docs/architecture/overview.md`: the `payments` (#39) and `logistics` (#42) rows, an older gap noticed in M6.
- **Editorial changes:** none.
- **Verification:** all 243 relative links and heading anchors in the nine changed Markdown files resolve. Headings, terms and status fields were checked against the Accepted spec. The spec and plan are listed as Accepted.
- **Left as is:** the plan's header still says "M6 has not started". The accepted text is kept byte for byte, so the records from "M6 record" on give the current state.
- No code, contract or behavior changed.

## M10 record (2026-12-25)

- **Decision: N/A.** M10 applies only when a slice changes workflow assets (process specification §2.12). `git diff --name-only b282745 -- docs/workflows workflow.yaml .claude CLAUDE.md` is empty.

## Slice Completion Report

| Field | Result |
| --- | --- |
| Slice | #41 Customer laundry history, balance & loyalty figures |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/41 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** (round 2, fresh independent reviewer, head `2c9c36a`) |
| M8 | **N/A** |
| M9 | **Complete** |
| M10 | **N/A** |
| Branch | `feat/41-customer-laundry-history-loyalty` (local only) |
| PR | None (not authorized yet) |
| Status | **Ready for push and PR**, pending the owner's approval |

### Shipped

- `customerBalance` and `customerLoyalty`, calculated on read from billing, with nothing stored.
- One shared amount-due rule for invoices and the balance.
- A `loyalty` module that no other module may import.
- Balance, loyalty and laundry history sections in the customer drawer.

### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** |
| Typecheck | **Passed** |
| Lint | **Passed** |
| Build | **Passed** |
| Package validation | **Passed** |

### Next Gate

**Push and PR**, with the owner's approval. Then the four required checks and the `CLAUDE.md` merge preflight
