# Malformed IDs and Error Reasons Implementation Plan (#272 §4–§5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — revision 4, 2026-12-13, at M5 round 3. The reviewed text is revision 3 (SHA-256 `6d72f6d4d077e5b7847f90f571dbede4fe170bfdc6b371f34f99eac736a112b8`); the only changes since are round 3's six non-blocking corrections and this record. Not committed. **[Updated 2026-12-13:]** "Not committed" was true at M5. Revision 4 (`60f4ed3a…cc12`) was committed unchanged with Task 1 in `dc193ef`. M6 to M10 are recorded under Gate outcomes; later edits to this file are records only. |
| Amendment (revision 5) | 2026-12-13, **Accepted** at M5 round 2 (was Draft, pending M5; see "Amendment FU1" below). **M5, revision 5, round 1** (2026-12-13, fresh independent reviewer, together with spec revision 6's M3 round 1): Returned for Revision, for the duplicate warning under several parents (A1) and a missing pre-validation statement (A2). It also raised B1 (a lint check that cannot see uncommitted files) and wording findings. All are addressed in this text. This is an owner-authorized follow-up to M7 round 1's findings R1-1 to R1-4. It implements spec revision 6 (§4.3 invariant 8; §7.1 items 2.3 and 5) through Tasks 5–8. Revision 4's text above, Tasks 0–4 and their records are unchanged. **M5, revision 5, round 2** (2026-12-13, a different fresh independent reviewer): **Accepted**, no blockers. Its non-blocking findings N1–N7 are applied below: the b5 parameter name and expectations, BASE on the working tree, `where` in the unit fake, the pre-validation list, the comment's lines 654–666, the reviewer-folder row, and the spec revision. This revision implements spec **revision 6** (Accepted at its M3 round 2); the Implements row above, which cites revision 5, describes revision 4 of this plan. |
| Date | 2026-12-12 |
| Tracking issue | [#272](https://github.com/rexescario-dev/clensy-platform/issues/272), the API part: spec §4 (malformed IDs) and §5 (error reasons). §6 (dialog height and O-1) is delivered by PR #274. |
| Implements | [Malformed IDs, Error Reasons and Dialog Height — Design](../specs/2026-12-11-error-contracts-dialog-height-design.md), **Accepted** (revision 5, committed in `c8c4a24`), §4, §5, §7.1 and §7.2, with the owner's M3 decisions R1–R4 (§3) as recommended. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. File names, module names (`platform/errors/`), the helper `badRequestWithReason`, test titles and task grouping are planning decisions, not product semantics. |
| Owner decisions | 2026-12-12: deliver §4 and §5 as **one combined slice**. This overrides the spec's informative §8 recommendation of separate slices; §8 is informative (spec §2), so no spec change is needed. |
| Branch and base | `feat/272-error-contracts-api` (worktree `/home/rex/Project/clensy-platform/.worktrees/272-api`), created at `b966e37`, the head of PR #274, because the spec is not on `main` until #274 merges. Default (owner-overridable): the PR is opened against `main` after #274 merges; see Planning defaults, item 1. **[Updated 2026-12-13:]** #274 merged as `6185b91`. With the owner's approval, `origin/main` was merged in (`git merge --no-ff`, no conflicts) as `fe9766d`, so `BASE` is now `6185b91`. The slice's patch-id is unchanged (`4b749b6a…`). |
| Scope | `apps/api` and `apps/web` only. <ul><li>Production: new `apps/api/src/platform/errors/` (4 files: `malformed-value.ts`, `malformed-value.interceptor.ts`, `errors.module.ts`, `bad-request-with-reason.ts`); `apps/api/src/app/app.module.ts`; new `apps/api/src/modules/billing/domain/invoice-refusal-reasons.ts`; `apps/api/src/modules/billing/application/services/invoices.service.ts`; `apps/web/lib/use-generate-laundry-invoice.ts`.</li><li>Tests: new `apps/api/src/platform/errors/tests/malformed-value.interceptor.spec.ts`, new `apps/api/src/platform/errors/tests/bad-request-with-reason.spec.ts`, new `apps/api/test/malformed-ids.e2e-spec.ts`; `apps/api/src/modules/billing/tests/application/invoices.service.spec.ts`; `apps/api/test/logistics-billing.e2e-spec.ts`; `apps/web/lib/use-generate-laundry-invoice.hook.test.tsx`; `apps/api/test/customers-properties.e2e-spec.ts` (comment-only rewording at lines 653–659, Planning defaults item 2).</li><li>In total **15 files**: 8 production, 7 test. The M5 reviewer's prototype of Tasks 1–3 (no e2e files) touched 12 of them.</li></ul> |
| Depends on (Accepted) | [GraphQL error stack traces](../specs/2026-11-26-graphql-error-stacktrace-design.md) (#236), [Multi-tenant architecture](../specs/2026-09-23-multi-tenant-architecture-design.md), [Laundry invoices](../specs/2026-09-06-laundry-invoices-design.md), each as spec §9 relies on it. |

**Goal:** Turn every Postgres `22P02` into one fixed 400 malformed-value error across REST and GraphQL (root and field resolvers), and give the invoice-total refusal a machine-readable `reason` that the web classifies by, instead of by message text.

**Architecture:** One global Nest interceptor, registered once through `APP_INTERCEPTOR`, catches a TypeORM `QueryFailedError` with SQLSTATE `22P02` and rethrows `new BadRequestException('Invalid ID or value format.')`. Interceptors already run on field resolvers here (`fieldResolverEnhancers: ['interceptors']`, `apps/api/src/platform/graphql/graphql.module.ts:44`), so one registration reaches REST handlers, root operations and nestjs-query relation fields (spec §4.4 "Mechanism"). Reason-bearing refusals use a small platform helper that builds Nest's full body plus `reason`; `@nestjs/apollo` already copies that body to `extensions.originalError` (`node_modules/.pnpm/@nestjs+apollo@13.4.4*/…/apollo-base.driver.js:232–260`).

**Tech Stack:** NestJS 11.1.29, `@nestjs/apollo` 13.4.4, TypeORM 1.1.0, nestjs-query 9.5.0, rxjs 7.8, Jest (API unit and e2e), Vitest + jsdom (web).

**Spec:** `docs/superpowers/specs/2026-12-11-error-contracts-dialog-height-design.md`

## Global Constraints

- Malformed-value message, exactly: `Invalid ID or value format.` (spec §4.2 item 1). REST body exactly `{ error: 'Bad Request', message: 'Invalid ID or value format.', statusCode: 400 }`; GraphQL `extensions.code: 'BAD_REQUEST'`, `extensions.originalError` equal to that body, top-level `message` equal to the message.
- Map **only** `QueryFailedError` whose `driverError.code === '22P02'` (§4.3 invariant 1). Never rewrap an `HttpException` (§4.3 invariant 2). Never retry, swallow or continue (§4.3 invariant 3).
- Exactly one mechanism, registered once; no module adds its own `22P02` handling (§4.2 item 4).
- `like`, `notLike`, `iLike`, `notILike` on ID fields keep today's response (§4.2 item 5).
- `@IsString()` stays on every ID field; no `@IsUUID()`, no `ParseUUIDPipe` (§4.3 invariant 5).
- Stack-trace behavior unchanged (§4.3 invariant 6); no `formatError` (spec §2 out of scope).
- First reason literal, exactly: `INVOICE_TOTAL_TOO_LARGE` (§5.2 item 4). Its refusal keeps message `Invoice total exceeds the maximum of ₱21,474,836.47`, status 400 and `BAD_REQUEST` (§5.2 items 2, 4).
- A reason-bearing body carries all four fields `{ error, message, reason, statusCode }` (§5.2 item 1). Every four-key literal in code and tests is written in this order, which `contextforge/record-key-order` (`tooling/eslint.contextforge.mjs:401`, four or more keys) requires and `eslint --fix` does not repair; `toEqual` makes the order semantically irrelevant.
- The API defines the reason once in `apps/api/src/modules/billing/domain/`; the web defines its copy once, next to its consumer, with a comment naming the API file (§5.3 invariant 3). No shared package (R4).
- Web classifies `totalTooLarge` by `extensions.originalError.reason` only, never by message (§5.2 item 5, §5.3 invariant 2). User-facing copy unchanged.
- No other error's message, status or `extensions.code` changes (spec §2 out of scope).
- Every e2e command runs against this slice's own Test database, `DB_NAME=errors272_test` set explicitly on every e2e command and never exported (`docs/getting-started/local-development.md:109–119`), so no command can fall back to the default `clensy_test`; never `clensy`. Every e2e command, and every command that runs a package script which calls `pnpm`, also puts the Task 0 shim on `PATH` (`PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH"`), per command.

## Review Focus

1. **A malformed ID inside a mutation that writes before it reads.** A reasonable person expects no partial write. §4.3 invariant 3 holds only where the failing query precedes every write or shares its transaction; Task 1's e2e asserts "no row changed" for `createProperty` and `createBooking`. Test: in Task 1 Step 1, both mutation cases also assert the audit-event count is unchanged.
2. **A relation field failing under several parents.** Each error must be §4.2-shaped and none `INTERNAL_SERVER_ERROR`, though the count is not fixed. Test: Task 1 Step 1 case 2.4 with two customer parents.
3. **`in` mixing a valid and a malformed UUID.** A reasonable person expects the same 400, not a partial list. Test: Task 1 Step 1 case 2.3b.
4. **A reason-bearing refusal over REST.** Only GraphQL reaches it today, but the body contract is transport-neutral (§5.2 item 1). Test: Task 2 Step 1's helper unit test asserts `getResponse()` is exactly the four-field body and `getStatus()` is 400.
5. **A web error that carries the reason but a different or missing message.** It must still be `totalTooLarge`. Test: Task 3 Step 1 case "the reason with a different message".

---

## Ownership boundaries

- **Owned:** `apps/api/src/platform/errors/` (new), its registration in `AppModule`, the billing refusal and its domain constant, the web hook `use-generate-laundry-invoice.ts`, and the tests listed in Scope.
- **Untouched:** every resolver, controller, DTO and input (no ID validation is added); `apply-platform-pipes.ts`; `graphql.module.ts` (`fieldResolverEnhancers` stays `['interceptors']`); `packages/*`; `laundry-invoice-payment.tsx` and its render test (spec §7.2 item 4); `graphql-error-message.ts`, `serviceErrorMessage`, `normalizeApiValidationErrors` (§5.3 invariant 4); the missing-price regex (deferral 3).

## Contract inventory

| Surface | Before | After | Spec |
| --- | --- | --- | --- |
| REST, `22P02` | 500 Nest default | 400 `{ error: 'Bad Request', message: 'Invalid ID or value format.', statusCode: 400 }` | §4.2 item 1 |
| GraphQL root or field, `22P02` | `INTERNAL_SERVER_ERROR`, Postgres text | `BAD_REQUEST`, fixed message, `originalError` = REST body | §4.2 items 1–3 |
| `like` family on ID, `42883` | `INTERNAL_SERVER_ERROR` | unchanged | §4.2 item 5 |
| Invoice-total refusal | `{ error, message, statusCode }` | same plus `reason: 'INVOICE_TOTAL_TOO_LARGE'` | §5.2 items 1, 2, 4 |
| Web `useGenerateLaundryInvoice` | message equality | `originalError.reason` equality | §5.2 item 5 |

## TDD and verification strategy

- Each task writes its tests first and watches them fail for the right reason, then implements.
- **Characterization tests** (pin behavior already correct today): Task 1's e2e controls (well-formed UUID with no row; the existing `23505` mapping; the `like` comparison). They pass before the change; Task 1 Step 2 is the gate that confirms it. Each control's break, made outside the committed change and never committed, is recorded in Task 1 Step 7, or the step states why no break can fail it.
- **Task 1's unit pass-through cases** are characterization in intent (they pin the narrow match), but they **fail first**: the spec file imports `../malformed-value.interceptor`, which does not exist until Step 5, so the whole suite fails with module not found. They are then pinned by breaks b2, b3, b4 and b6.

### Pre-validation (**partial**)

Validated by the M5 round 1 reviewer's prototype of Tasks 1–3 (`/tmp/claude-1000/s/155349133643/scratchpad/m5-272api/repo/`; logs `api-jest-baseline.log`, `web-vitest-baseline.log` beside it):
- Task 0 Step 1 api unit baseline: 1719 passed. With the prototype's Task 1–2 unit specs: 1729 passed. **[M6 note 2026-12-13:]** the delivered specs give 1730 (1719 + 8 for Task 1 + 3 for Task 2), which meets Task 4 Step 3's Expected line. The 1729 was the prototype's count.
- Task 0 Step 1 web baseline: 3061 passed.
- Task 3 Step 2 fail-first: exactly 3 failed cases (cases 2, 3 and 5).
- The prototype's diff is 12 files (every Scope file except the three e2e specs).

Validated by the M5 round 2 reviewer (`/tmp/claude-1000/s/155349133643/scratchpad/m5r2-272api/`, logs `api-build.log`, `api-build-shim.log`): `corepack pnpm --filter api run build` exits 1 without a `pnpm` on `PATH` (the `prebuild` script runs `pnpm build:graphiql`) and exits 0 with the shim `shim/pnpm` (`#!/bin/sh` / `exec corepack pnpm "$@"`). That is why Task 0 Step 0 exists.

Validated by the M5 rounds 2 and 3 reviewers (`/tmp/claude-1000/s/155349133643/scratchpad/m5r3-272api/`, logs `breaks-unit.log`, `t1s4-failfirst.log`, `t2s2-failfirst.log`, `t2s2-failfirst-b.log`, `t2s5-break.log`), each matching this plan:
- the unit parts of breaks b1–b6;
- Task 2 Step 5's unit break (1 of 122 cases fails; **[M6 note 2026-12-13:]** the reviewer's run covered 12 suites, while Step 5's command runs 2 suites with 60 cases, of which 1 fails);
- Task 3 Step 5's break (cases 2 and 3 fail);
- Task 1 Step 4's fail-first (the suite fails with module not found, 0 tests run);
- Task 2 Step 2's fail-first (both suites fail with module not found, given that the pin case imports the domain constant).

**Not run at planning time** (their Expected lines are predictions; the pre-validation stays **partial**):
- Task 0 Step 0 as written (the shim at this plan's path), and Task 0 Step 1's e2e run;
- every e2e command: Task 1 Steps 2, 6 and 6a; Task 2 Steps 2 and 4; Task 4 Step 4;
- Task 3 Step 4's render test (`laundry-invoice-payment.render.test.tsx`);
- Task 4 Step 1 with the shim as written, and Steps 2, 5, 6 and 7;
- every break run's e2e part. No test database was created at planning time; `errors272_test` is first created at M6 Task 0.
- Task 4 runs the whole-change checks, including the full API e2e suite and the release gate on `errors272_test`.

---

## Tasks

### Task 0: Baseline (type: code — environment; no edits)

- [ ] **Step 0: Put a `pnpm` shim on `PATH`.** `pnpm` is not on this machine's `PATH`; only `corepack pnpm` works. `apps/api`'s `prebuild` runs `pnpm build:graphiql`, and the e2e `globalSetup` spawns `pnpm run migration:run` (`apps/api/test/support/provision-test-database.ts:37`; the #262 plan recorded `spawn pnpm ENOENT` without a shim, `docs/superpowers/plans/2026-12-09-jwt-secret-no-test-fallback-plan.md:248`). Create the shim outside the repository:
  `mkdir -p /tmp/claude-1000/s/155349133643/scratchpad/272-api-shim && printf '#!/bin/sh\nexec corepack pnpm "$@"\n' > /tmp/claude-1000/s/155349133643/scratchpad/272-api-shim/pnpm && chmod +x /tmp/claude-1000/s/155349133643/scratchpad/272-api-shim/pnpm && PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" pnpm --version`. Expected: a version line (the same as `corepack pnpm --version`). Never edit a shell profile and never export `PATH`; each command below adds `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH"` itself. If M6 runs in a session whose scratchpad differs, use that session's scratchpad, record the exact path in `baseline.md`, use it in every command below, and add it to the Closeout inventory by exact path.
- [ ] **Step 1:** In the worktree at `b966e37`, run and record in `.superpowers/sdd/2026-12-12-error-contracts-api-plan/baseline.md`:
  - `corepack pnpm --filter api exec jest`. Expected: 1719 passed (the count at `c8c4a24`).
  - `corepack pnpm --filter web exec vitest run`. Expected: 3061 passed.
  - `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e`. Expected: every suite passes; record the suite and test counts. `globalSetup` creates and migrates `errors272_test` on first use (it prints `created=true`).
  - `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e:release-gate`. Expected: passes; record its suite and test counts separately (the release gate runs only `two-tenant-release-gate`, `apps/api/package.json:24`).

### Task 1: Malformed-value mapping (type: code) — spec §4, §7.1

**Files:**
- Create: `apps/api/src/platform/errors/malformed-value.ts`, `apps/api/src/platform/errors/malformed-value.interceptor.ts`, `apps/api/src/platform/errors/errors.module.ts`
- Modify: `apps/api/src/app/app.module.ts` (import `ErrorsModule`)
- Test: `apps/api/src/platform/errors/tests/malformed-value.interceptor.spec.ts`, `apps/api/test/malformed-ids.e2e-spec.ts`

**Interfaces:**
- Produces: `MALFORMED_VALUE_MESSAGE = 'Invalid ID or value format.'`; `isMalformedValueError(error: unknown): error is QueryFailedError` (true only for `QueryFailedError` with `driverError.code === '22P02'`); `class MalformedValueInterceptor implements NestInterceptor`; `@Module ErrorsModule` providing `{ provide: APP_INTERCEPTOR, useClass: MalformedValueInterceptor }`.

- [ ] **Step 1: Write the failing e2e spec** `malformed-ids.e2e-spec.ts`, in the `bookings-rest.e2e-spec.ts` pattern (`AppModule`, `cookieParser`, `applyPlatformPipes`, `seedTenantAdmin(dataSource, Role.TENANT_OWNER, BOOTSTRAP_TENANT_ID)`, cookie login, run-unique fixtures: two customers with one property each, one service, one booking). `const BAD = 'not-a-uuid'`. Helper `expectMalformed(errors)` asserts, for every error: `extensions.code === 'BAD_REQUEST'`, `extensions.originalError` toEqual `{ error: 'Bad Request', message: 'Invalid ID or value format.', statusCode: 400 }`, `message === 'Invalid ID or value format.'`; and that `JSON.stringify(errors)` contains neither `BAD` nor `invalid input syntax`. Cases (spec §7.1 item 2):
  1. `createProperty(customerId: BAD, input: {…})` (mutation `ID` argument, `property.resolver.ts:56`): malformed; property count and the `audit_event_entity` row count (via `AuditEventEntity`, as in `bookings.service.e2e-spec.ts:3`) for the tenant unchanged.
  2. `createBooking(createBookingInput: { customerId: BAD, … })` (input-object `ID` field, `create-booking.input.ts:16–18`): malformed; booking and audit counts unchanged.
  3. a. `customers(filter: { id: { eq: BAD } })`; b. `customers(filter: { id: { in: [<real customer id>, BAD] } })`: malformed, `data` null.
  4. `customers(filter: { id: { in: [c1, c2] } }) { nodes { properties(filter: { id: { eq: BAD } }) { nodes { id } } } }`: at least one error, every error malformed, none `INTERNAL_SERVER_ERROR`, `data` null (no assertion of one error per parent).
  5. a. `GET /bookings/not-a-uuid` → 400, body toEqual the REST body; b. `POST /bookings` with `customerId: BAD` → 400, same body, booking count unchanged.
  
  Controls (spec §7.1 item 3, **characterization**): well-formed random UUID → `customer` is null with no errors, and `GET /bookings/<uuid>` is 404; duplicate customer email → `Email is already in use`; `customers(filter: { id: { like: "%a%" } })` → `INTERNAL_SERVER_ERROR` (today's answer; Step 2 confirms it).
- [ ] **Step 2: Run it to see it fail.** `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e -- malformed-ids`. Expected: cases 1–5 fail (`INTERNAL_SERVER_ERROR`, or REST 500); the four controls pass. **This is the characterization gate:** if any control fails here, stop and report, because the spec's "today's response" premise does not hold.
- [ ] **Step 3: Write the failing unit spec** `malformed-value.interceptor.spec.ts`. Build errors with `new QueryFailedError('select 1', [], Object.assign(new Error('pg'), { code }))`. Call `interceptor.intercept(context, { handle: () => throwError(() => error) })` and await with `lastValueFrom`. Cases (spec §7.1 item 1):
  - `22P02` → rejects with a `BadRequestException` whose `getResponse()` toEqual `{ error: 'Bad Request', message: 'Invalid ID or value format.', statusCode: 400 }`;
  - `23505` and `22003` `QueryFailedError`s, a plain `Error` with `code: '22P02'`, a `new Error('x')`, and a `NotFoundException` → each rejects with the **same instance** (`toBe`) (they pin the narrow match, §4.3 invariants 1–2; they fail first with the rest of the suite, see TDD strategy);
  - a successful handle → emits its value unchanged;
  - registration: `Reflect.getMetadata('providers', ErrorsModule)` toContainEqual `{ provide: APP_INTERCEPTOR, useClass: MalformedValueInterceptor }`, and `Reflect.getMetadata('imports', AppModule)` contains `ErrorsModule`.
- [ ] **Step 4: Run it to see it fail.** `corepack pnpm --filter api exec jest platform/errors`. Expected: FAIL; the suite fails to load with module not found for a `platform/errors` module, so no case runs.
- [ ] **Step 5: Implement.** `malformed-value.ts` holds `MALFORMED_VALUE_MESSAGE`, the SQLSTATE `'22P02'` and `isMalformedValueError` (an `instanceof QueryFailedError` check, then `driverError.code`; unlike `unique-violation.ts`, no plain `{ code }` fallback, per §4.3 invariant 1). The interceptor returns `next.handle().pipe(catchError((error) => throwError(() => isMalformedValueError(error) ? new BadRequestException(MALFORMED_VALUE_MESSAGE) : error)))`. `ErrorsModule` registers it as `APP_INTERCEPTOR`; `AppModule` imports `ErrorsModule`. A header comment cites spec §4 and why an interceptor (filters do not run on field resolvers here).
- [ ] **Step 6: Run both specs to see them pass.** `corepack pnpm --filter api exec jest platform/errors` and `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e -- malformed-ids`. Expected: all pass.
- [ ] **Step 6a: Reword the stale comment** (Planning defaults item 2, owner-overridable): in `apps/api/test/customers-properties.e2e-spec.ts:653–659`, replace "would fail differently (a DB type error)" with wording that a non-UUID string is answered with the 400 malformed-value error (#272 §4) before the service's `NotFoundException` check runs. Comment only; no assertion changes. Re-run `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e -- customers-properties`. Expected: pass.
- [ ] **Step 7: Break runs** (outside the commit; restore with `git checkout --` and confirm `git status` clean). Each run names the behavior broken and the tests expected to fail. For each of b1–b6, apply the one change, then run both lines:
  - unit: `corepack pnpm --filter api exec jest platform/errors`;
  - e2e: `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e -- malformed-ids`.

  Then `git checkout -- apps/api/src` and confirm `git status --porcelain` shows only the slice's uncommitted Task 1 files.
  | # | Behavior broken (exact change) | Expected failures | Expected to stay green |
  | --- | --- | --- | --- |
  | b1 | `AppModule` does not import `ErrorsModule` | e2e cases 1–5; unit registration case | every control; every other unit case |
  | b2 | `isMalformedValueError` drops the SQLSTATE check: every `QueryFailedError` maps | unit `23505` and `22003` cases; e2e `like` control (`42883` is a `QueryFailedError`) | e2e duplicate-email control: `CustomersService.translateUniqueViolation` (`customers.service.ts:175–194`) turns `23505` into `ConflictException` inside the handler, before the interceptor sees it |
  | b3 | `isMalformedValueError` drops the `instanceof QueryFailedError` check and reads `error?.code ?? error?.driverError?.code` (optional chaining, so a `NotFoundException` or a plain `Error` without `driverError` still passes through instead of throwing `TypeError`) | unit plain-`Error` `22P02` case | every e2e case and control |
  | b4 | The interceptor's condition becomes `isMalformedValueError(error) \|\| error instanceof HttpException` (every `HttpException` is rewrapped; non-HTTP errors still pass through) | unit `NotFoundException` case; e2e REST 404 control (`GET /bookings/<uuid>`); e2e duplicate-email control (`ConflictException`) | unit `23505`, `22003`, plain-`Error` and `new Error('x')` cases; e2e `like` control |
  | b5 | The mapped message appends `error.message` (the driver's text) | unit `22P02` body case; e2e `expectMalformed` message and reflection assertions (cases 1–5) | every control |
  | b6 | The interceptor's condition becomes `!(error instanceof HttpException)` (every non-HTTP error maps) | unit `23505`, `22003`, plain-`Error` and `new Error('x')` cases; e2e `like` control | unit `NotFoundException` case; e2e duplicate-email and REST 404 controls |

  **The control "well-formed random UUID → `customer` null, no errors"** has no break. The interceptor acts only inside `catchError`, and this request throws nothing (`customer.resolver.ts:52–61` returns `null`), so no change to the mapping can reach it. The only change that could fail it is one that acts on success values, and that path is pinned by the unit case "a successful handle emits its value unchanged". The control stays as a characterization guard for §4.3 invariant 5 (well-formed IDs unaffected).

- [ ] **Step 7a: Lint the changed files.** `git status --porcelain > /tmp/claude-1000/s/155349133643/scratchpad/272-api-st-before.txt && corepack pnpm --filter api exec eslint src/platform/errors src/app/app.module.ts test/malformed-ids.e2e-spec.ts test/customers-properties.e2e-spec.ts; git status --porcelain | diff /tmp/claude-1000/s/155349133643/scratchpad/272-api-st-before.txt -`. Expected: eslint prints no problem and exits 0, and `diff` prints nothing (`eslint` without `--fix` rewrites nothing; if a file did change, stop and report). Paths are relative to the package.
- [ ] **Step 8: Commit** (only with the owner's authorization): `fix(api): answer a malformed ID or value with 400 instead of 500 (#272)`.

### Task 2: Reason-bearing refusals and the invoice-total reason (type: code) — spec §5.1–§5.4, §7.2 items 1–2

**Files:**
- Create: `apps/api/src/platform/errors/bad-request-with-reason.ts`, `apps/api/src/modules/billing/domain/invoice-refusal-reasons.ts`
- Modify: `apps/api/src/modules/billing/application/services/invoices.service.ts:228–234`
- Test: new `apps/api/src/platform/errors/tests/bad-request-with-reason.spec.ts`; `apps/api/src/modules/billing/tests/application/invoices.service.spec.ts:496–527`; `apps/api/test/logistics-billing.e2e-spec.ts:596–599`

**Interfaces:**
- Produces: `badRequestWithReason(message: string, reason: string): BadRequestException` whose `getResponse()` is `{ error: 'Bad Request', message, reason, statusCode: 400 }`; `export const INVOICE_TOTAL_TOO_LARGE = 'INVOICE_TOTAL_TOO_LARGE'` in `invoice-refusal-reasons.ts`.
- Consumed by Task 3 only through the wire: `extensions.originalError.reason`.

- [ ] **Step 1: Write the failing tests.**
  - `bad-request-with-reason.spec.ts`: `badRequestWithReason('m', 'R')` → `getStatus()` 400, `getResponse()` toEqual `{ error: 'Bad Request', message: 'm', reason: 'R', statusCode: 400 }`, `.message === 'm'`; a `badRequestWithReason('m', 'R')` thrown from a minimal `@Query` in a new test module, `GraphQLModule.forRoot<ApolloDriverConfig>({ driver: ApolloDriver, autoSchemaFile: true })` executed through Apollo, yields `extensions.code: 'BAD_REQUEST'` and `extensions.originalError.reason === 'R'` (§5.2 item 1's `statusCode` requirement).
  - `invoices.service.spec.ts` "invoice total bound": the refusal case also asserts the thrown error's `getResponse()` toEqual `{ error: 'Bad Request', message: MESSAGE, reason: 'INVOICE_TOTAL_TOO_LARGE', statusCode: 400 }` and `getStatus()` 400 (§7.2 item 1). A new case pins `INVOICE_TOTAL_TOO_LARGE === 'INVOICE_TOTAL_TOO_LARGE'`.
  - `logistics-billing.e2e-spec.ts` case 8: `toMatchObject` gains `extensions: { code: 'BAD_REQUEST', originalError: { message: MESSAGE, reason: 'INVOICE_TOTAL_TOO_LARGE', statusCode: 400 } }` (§7.2 item 2).
- [ ] **Step 2: Run them to see them fail.** `corepack pnpm --filter api exec jest platform/errors/tests/bad-request-with-reason billing/tests/application/invoices.service` (Expected: FAIL; the `bad-request-with-reason` suite and the whole `invoices.service.spec` suite each fail to load with module not found, `../bad-request-with-reason` and `invoice-refusal-reasons` respectively, so no case in either runs) and `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e -- logistics-billing` (Expected: case 8 fails on `originalError.reason`).
- [ ] **Step 3: Implement.** `badRequestWithReason` passes the full four-field object, keys in the order `error, message, reason, statusCode`, to `new BadRequestException(body)` (Nest uses an object body verbatim). `invoices.service.ts` throws `badRequestWithReason('Invoice total exceeds the maximum of ₱21,474,836.47', INVOICE_TOTAL_TOO_LARGE)`; the message literal is unchanged. `invoice-refusal-reasons.ts` carries a comment: reasons are append-only and never renamed or reused (§5.3 invariant 1), and the web copy lives in `apps/web/lib/use-generate-laundry-invoice.ts`.
- [ ] **Step 4: Run them to see them pass.** Same commands. Expected: all pass.
- [ ] **Step 5: Break run** (outside the commit): the refusal drops `reason` (plain `BadRequestException(message)`). Run `corepack pnpm --filter api exec jest platform/errors/tests/bad-request-with-reason billing/tests/application/invoices.service` and `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e -- logistics-billing`. Expected: the `invoices.service.spec.ts` body case fails (1 of the 122 unit cases in these two suites; **[M6 note 2026-12-13:]** the two suites hold 60 cases, so 1 of 60) and e2e case 8 fails; nothing else. Restore with `git checkout -- apps/api/src/modules/billing/application/services/invoices.service.ts`.
- [ ] **Step 5a: Lint the changed files.** `git status --porcelain > /tmp/claude-1000/s/155349133643/scratchpad/272-api-st-before.txt && corepack pnpm --filter api exec eslint src/platform/errors src/modules/billing/domain/invoice-refusal-reasons.ts src/modules/billing/application/services/invoices.service.ts src/modules/billing/tests/application/invoices.service.spec.ts test/logistics-billing.e2e-spec.ts; git status --porcelain | diff /tmp/claude-1000/s/155349133643/scratchpad/272-api-st-before.txt -`. Expected: eslint prints no problem and exits 0, and `diff` prints nothing (`eslint` without `--fix` rewrites nothing; if a file did change, stop and report). Paths are relative to the package.
- [ ] **Step 6: Commit** (only with the owner's authorization): `feat(api): give the invoice-total refusal the reason INVOICE_TOTAL_TOO_LARGE (#272)`.

### Task 3: Web classification by reason (type: code) — spec §5.2 item 5, §5.3, §7.2 items 3–4

**Files:**
- Modify: `apps/web/lib/use-generate-laundry-invoice.ts:8–24`
- Test: `apps/web/lib/use-generate-laundry-invoice.hook.test.tsx:104–145`

**Interfaces:**
- Produces: `export const INVOICE_TOTAL_TOO_LARGE_REASON = 'INVOICE_TOTAL_TOO_LARGE'` (comment: copy of `INVOICE_TOTAL_TOO_LARGE` in `apps/api/src/modules/billing/domain/invoice-refusal-reasons.ts`; append-only). `INVOICE_TOTAL_TOO_LARGE_MESSAGE` is removed. `GenerateLaundryInvoiceFailure` is unchanged.

- [ ] **Step 1: Rewrite the "failure reason" describe** (spec §7.2 item 3). `const withReason = (reason: string, message = 'anything') => ({ message, extensions: { originalError: { error: 'Bad Request', message, reason, statusCode: 400 } } })`. Cases:
  1. a result whose `errors` include `withReason('INVOICE_TOTAL_TOO_LARGE', 'Invoice total exceeds the maximum of ₱21,474,836.47')` → `totalTooLarge`; a thrown `ApolloError({ graphQLErrors: [withReason(…)] })` → `totalTooLarge`;
  2. the reason with a different message (`'Total too big'`) → `totalTooLarge`;
  3. the old message `'Invoice total exceeds the maximum of ₱21,474,836.47'` with no `extensions` → `generic` (proves no text matching);
  4. `withReason('OTHER_REASON')` → `generic`; `{ message: 'Conflict' }` with no extensions → `generic`; a thrown network `Error` → `generic` (keep the existing success-clears-failure tail);
  5. `INVOICE_TOTAL_TOO_LARGE_REASON === 'INVOICE_TOTAL_TOO_LARGE'`.
  Delete "the constant is the API message" (spec §7.2 item 3, last sentence).
- [ ] **Step 2: Run to see it fail.** `corepack pnpm --filter web exec vitest run lib/use-generate-laundry-invoice.hook.test.tsx`. Expected: FAIL: cases 2 and 3 (today's code matches the message), case 5 (export missing).
- [ ] **Step 3: Implement** `carriesTotalTooLarge(source: unknown): boolean` reading `error?.extensions?.originalError?.reason === INVOICE_TOTAL_TOO_LARGE_REASON` across `errors` and `graphQLErrors`, guarding every level with `typeof … === 'object'`. Remove the message constant and its comment.
- [ ] **Step 4: Run to see it pass.** Same command. Expected: all pass. Then `corepack pnpm --filter web exec vitest run lib/laundry-invoice-payment.render.test.tsx`. Expected: pass, unchanged (spec §7.2 item 4).
- [ ] **Step 5: Break run** (outside the commit): classify by message again. Run `corepack pnpm --filter web exec vitest run lib/use-generate-laundry-invoice.hook.test.tsx`. Expected: cases 2 and 3 fail; nothing else. Restore with `git checkout -- apps/web/lib/use-generate-laundry-invoice.ts`.
- [ ] **Step 5a: Lint the changed files.** `git status --porcelain > /tmp/claude-1000/s/155349133643/scratchpad/272-api-st-before.txt && corepack pnpm --filter web exec eslint lib/use-generate-laundry-invoice.ts lib/use-generate-laundry-invoice.hook.test.tsx; git status --porcelain | diff /tmp/claude-1000/s/155349133643/scratchpad/272-api-st-before.txt -`. Expected: eslint prints no problem and exits 0, and `diff` prints nothing (`eslint` without `--fix` rewrites nothing; if a file did change, stop and report). Paths are relative to the package.
- [ ] **Step 6: Commit** (only with the owner's authorization): `fix(web): recognise the invoice-total refusal by its reason, not its message (#272)`.

### Task 4: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" corepack pnpm --filter api run build` (the `prebuild` script runs `pnpm build:graphiql`; without the shim it exits 1) and `corepack pnpm --filter web exec tsc --noEmit`. Expected: exit 0 each.
- [ ] **Step 2:** Record `git status --porcelain`, run `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" corepack pnpm exec turbo run lint --force`, and record `git status --porcelain` again. Expected: all lint tasks pass, and the two status listings are identical (the `api` lint script runs `eslint --fix`, so a difference means lint rewrote a file; stop and report it).
- [ ] **Step 3:** `corepack pnpm --filter api exec jest` (Expected: Task 0 count + Task 1 and Task 2 unit cases, all pass) and `corepack pnpm --filter web exec vitest run` (Expected: 3064 passed, Task 0's 3061 plus 3; the hook test file goes from 24 to 27 cases: one deleted, four added, all pass). Record each count.
- [ ] **Step 4:** `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e`, then `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e:release-gate`. Expected: the full e2e run passes every suite, with counts equal to Task 0's full-run counts plus the `malformed-ids` suite and its cases (and Task 2's changed case 8, which adds no case). The release-gate run passes with exactly Task 0's release-gate suite and test counts: it runs only `two-tenant-release-gate`, which this slice neither adds to nor changes.
- [ ] **Step 5: Scope.** Set `BASE=$(git merge-base HEAD <merged-ref>)`, where `<merged-ref>` is the ref most recently merged into this branch: `origin/docs/272-error-contracts-dialog-constraints` while #274 is open (#274 is still gaining test and docs commits), or `origin/main` once #274 has merged and `main` has been merged in. If nothing has been merged in since the branch was created, `BASE` is `b966e37`. Record `BASE`. Run `git diff --name-only "$BASE" HEAD -- apps packages | sort`. Expected: exactly these 15 paths, nothing under `packages`:
  `apps/api/src/app/app.module.ts`; `apps/api/src/modules/billing/application/services/invoices.service.ts`; `apps/api/src/modules/billing/domain/invoice-refusal-reasons.ts`; `apps/api/src/modules/billing/tests/application/invoices.service.spec.ts`; `apps/api/src/platform/errors/bad-request-with-reason.ts`; `apps/api/src/platform/errors/errors.module.ts`; `apps/api/src/platform/errors/malformed-value.interceptor.ts`; `apps/api/src/platform/errors/malformed-value.ts`; `apps/api/src/platform/errors/tests/bad-request-with-reason.spec.ts`; `apps/api/src/platform/errors/tests/malformed-value.interceptor.spec.ts`; `apps/api/test/customers-properties.e2e-spec.ts`; `apps/api/test/logistics-billing.e2e-spec.ts`; `apps/api/test/malformed-ids.e2e-spec.ts`; `apps/web/lib/use-generate-laundry-invoice.hook.test.tsx`; `apps/web/lib/use-generate-laundry-invoice.ts`.
- [ ] **Step 6: Single mechanism.** `git grep -n "22P02" -- apps/api/src ':!apps/api/src/platform/errors'`. Expected: no output (§4.2 item 4). `git grep -n "INVOICE_TOTAL_TOO_LARGE_MESSAGE\|exceeds the maximum of" -- apps/web`. Expected: test-file hits only (§5.3 invariant 2).
- [ ] **Step 7:** `git grep -n "IsUUID\|ParseUUIDPipe" -- apps/api/src`. Expected: output identical to `git grep -n "IsUUID\|ParseUUIDPipe" "$BASE" -- apps/api/src` with the `$BASE:` prefix removed (`BASE` from Step 5). At `b966e37` that is exactly 9 comment lines, all `//` comments explaining why `@IsString()` is used: `billing/presentation/graphql/generate-invoice-from-order.input.ts:6`; `bookings/presentation/graphql/create-booking.input.ts:4,7`; `bookings/presentation/graphql/update-booking.input.ts:8`; `bookings/presentation/rest/create-booking.dto.ts:5,7`; `laundry/presentation/graphql/laundry-order.inputs.ts:16,18`; `logistics/presentation/graphql/logistics.inputs.ts:19` (paths under `apps/api/src/modules/`). No decorator or pipe use. Then `git diff "$BASE" HEAD -- apps/api/src | grep -c "IsUUID\|ParseUUIDPipe"`. Expected: `0` (§4.3 invariant 5).

## Amendment FU1: diagnostics, comparison coverage, comment (revision 5, 2026-12-13)

**Why.** These are the owner's 2026-12-13 instructions to resolve M7 round 1's findings R1-1 to R1-4 after M6–M10:
- **R1-1:** a mapped `22P02` left no server-side record. Nest 11's REST and GraphQL exception filters skip every `HttpException`, so neither path logs it, and before the slice both logged Postgres's text. Spec revision 6 adds §4.3 invariant 8.
- **R1-4:** spec §4.2 item 3 names `neq`, `notIn`, `gt`, `gte`, `lt` and `lte`, but the committed suite covers only `eq` and `in`.
- **R1-2:** a comment reflow.
- **R1-3:** no change (see below).

`CLAUDE.md` classes a production change as a spec and plan amendment, not a test-only follow-up, so spec revision 6 goes through M3 and this revision through M5 before M6.

**Scope.** These are the same files as revision 4, with no new file:
- `apps/api/src/platform/errors/malformed-value.interceptor.ts` (production);
- `apps/api/src/platform/errors/tests/malformed-value.interceptor.spec.ts`;
- `apps/api/test/malformed-ids.e2e-spec.ts`;
- `apps/api/test/customers-properties.e2e-spec.ts` (comment only).

Task 8 Step 2's scope check therefore still expects exactly the 15 Scope paths.

**Pre-validation (revision 5): none.** Every Expected line in Tasks 5–8 is a prediction:
- Task 5 Steps 2, 4, 6 and 6a; Task 6 Step 2; Task 7 Step 2;
- Task 8 Step 1 (counts, identical lint hashes), Step 2 (15 paths), and the break rows (b1–b9, Task 2, Task 3).

The M5 reviewer checked the counts and the break predictions by reading the code, not by running them.

**Commits.** None without the owner's separate authorization (owner instruction, 2026-12-13). The changes stay uncommitted next to the uncommitted M9 records, so every break restores from a hash-verified backup, never with `git checkout --`.

**R1-3: no change, by evidence.** The Apollo case in `bad-request-with-reason.spec.ts` asserts `extensions.code` and `originalError.reason` only. Two existing pieces of evidence already cover the full four-field `originalError`:
- the same file's unit case pins `getResponse()` to exactly `{ error, message, reason, statusCode }`;
- `@nestjs/apollo` 13.4.4 copies `exceptionRef.response` verbatim into `extensions.originalError` (`apollo-base.driver.js` `createTransformHttpErrorFn`), which `malformed-ids.e2e-spec.ts`'s `expectMalformed` already proves end to end, with `toEqual` on `originalError` over the GraphQL path.

No change in this repository's code could alter the Apollo copy without failing one of those. A full-body assertion here would duplicate them.

### Task 5: Server-side diagnostics (type: code) — spec §4.3 invariant 8, §7.1 item 5

**Interfaces.** `MalformedValueInterceptor` gets a `private readonly logger = new Logger(MalformedValueInterceptor.name)` and a `private readonly logged = new WeakSet<object>()`. The interceptor is an application singleton, and the `WeakSet` lets each error instance be logged once (spec invariant 8: once per failed statement, since DataLoader rejects every parent of a batched relation field with the same error). Its `catchError` keeps the ternary `isMalformedValueError(error) ? <mapped> : error`, so the b4, b5 and b6 edits still apply. The mapped branch calls a private method. That method's parameter is named `error` (so b5's edit, `(error as Error).message`, applies unchanged) and typed `unknown`, so b4 and b6 still compile, and it reads the driver error's `code` and `routine` and the error's `query` defensively. It writes one `warn` unless that error object was already logged (it adds only objects to the `WeakSet`, so a primitive under a break cannot throw), and returns `new BadRequestException(MALFORMED_VALUE_MESSAGE)`. The warning names the SQLSTATE, the routine, `context.getType()`, `context.getClass().name` and `context.getHandler().name`, and the SQL text. It never contains the error's `message`, its `parameters`, the driver's message, or any other driver field (such as `where` or `detail`).

- [ ] **Step 1: Write the failing unit cases** in `malformed-value.interceptor.spec.ts`.
  - Spy on `Logger.prototype.warn` (silenced), as `tenant-label-overrides.e2e-spec.ts` does. Pass every call a fake `ExecutionContext` with `getType`, `getClass` and `getHandler`.
  - `queryFailed` gains the value-bearing shape a real driver error has: SQL `SELECT "c"."id" FROM "customer_entity" "c" WHERE "c"."id" = $1`, parameters `['not-a-uuid']`, driver message `invalid input syntax for type uuid: "not-a-uuid"`, `routine: 'string_to_uuid'`, `where: "unnamed portal parameter $1 = 'not-a-uuid'"` (a real driver error can carry it; TypeORM copies every driver field onto the `QueryFailedError`).
  - New case: a mapped `22P02` writes exactly one warning. It contains `22P02`, `string_to_uuid`, the request kind, `<Class>.<method>` and the SQL text. It contains neither `not-a-uuid` nor `invalid input syntax`.
  - New case: the same error instance mapped by two `intercept` calls writes exactly one warning, and both calls reject with a `BadRequestException` (`instanceof` only; the body is pinned by the existing 22P02 case).
  - The pass-through `it.each` also asserts that no warning was written. These assertions are **characterization**: they pass before the change. Breaks b4 and b6 fail them (Task 8).
- [ ] **Step 2: Run to see it fail.** `corepack pnpm --filter api exec jest platform/errors`. Expected: the two new cases fail (0 calls). The pass-through cases pass, since today nothing is logged.
- [ ] **Step 3: Write the failing e2e cases** in `malformed-ids.e2e-spec.ts`, in a `describe('server-side diagnostics (§4.3 invariant 8)')` with the same spy. Each case asserts that the interceptor's warnings (those containing `22P02`) contain `string_to_uuid`, and neither `BAD` nor `invalid input syntax`:
  - REST `GET /bookings/<BAD>`: exactly one, naming `http` and the controller's `<Class>.<method>`;
  - root `customers(filter: { id: { eq: BAD } })`: exactly one, naming `graphql` and the resolver's `<Class>.<method>`;
  - case 2.4's relation filter under two parents: exactly one, naming `graphql` and the relation field's handler (the name is learned at RED and then asserted exactly).
- [ ] **Step 4: Run to see it fail.** `PATH="/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim:$PATH" DB_NAME=errors272_test corepack pnpm --filter api test:e2e -- malformed-ids`. Expected: the three diagnostics cases fail (no warning); every other case passes.
- [ ] **Step 5: Implement**, as in Interfaces, with a comment citing invariant 8.
- [ ] **Step 6: Run both to see them pass.** The same two commands. Expected: all pass.
- [ ] **Step 6a: Lint the changed files, without `--fix`.** `corepack pnpm --filter api exec eslint src/platform/errors test/malformed-ids.e2e-spec.ts test/customers-properties.e2e-spec.ts`. Expected: no problem, exit 0. The `api` lint script runs `eslint --fix`, and these files are uncommitted, so a `git status` comparison could not see a rewrite.

### Task 6: Every named comparison (type: code — tests only) — spec §4.2 item 3, §7.1 item 2.3

- [ ] **Step 1:** In `malformed-ids.e2e-spec.ts`, add one `it.each` over the root `customers` filter on `id`, for `neq: BAD`, `notIn: [customer1.id, BAD]`, `gt: BAD`, `gte: BAD`, `lt: BAD` and `lte: BAD`. Each case asserts `expectMalformed` and `data` null.
- [ ] **Step 2:** Run the `malformed-ids` e2e command. Expected: the 6 new cases pass. These are **characterization** tests, since the mapping already exists; their evidence is breaks b1 and b5 (Task 8).

### Task 7: Comment reflow (R1-2; comment only)

- [ ] **Step 1:** Reflow the comment at `apps/api/test/customers-properties.e2e-spec.ts:654–666` (the bad wrap is at line 660; line 653 is blank), with the same words.
- [ ] **Step 2:** `git diff -U0` on that file. Expected: every changed line is a `//` comment line, and the comment's words are unchanged (compare the word sequences). Then run the `customers-properties` e2e command. Expected: pass.

### Task 8: Whole-change verification and break runs (no edits expected)

- [ ] **Step 0:** Set `BASE=$(git merge-base HEAD origin/main)`, used by Steps 1 and 2.
- [ ] **Step 1:** Run Task 4 Steps 1–4 and 6–7 again on the final tree. Around Task 4 Step 2's `turbo run lint --force`, compare `sha256sum` of every file `git status --porcelain` lists, before and after, in addition to the status listing. Expected: identical. Task 4 Step 7's diff count runs on the working tree: `git diff "$BASE" -- apps/api/src | grep -c "IsUUID\|ParseUUIDPipe"`.
  - api unit: Expected 1732 (1730 + Task 5's 2 new cases).
  - web: Expected 3064.
  - e2e: Expected 892 passed + 1 skipped (883 + Task 5's 3 + Task 6's 6), in the same suites.
  - release gate: Expected 12.
  - Lint must leave `git status` unchanged.
- [ ] **Step 2:** Run Task 4 Step 5 (scope) against `BASE` = `git merge-base HEAD origin/main`, on the committed diff plus the working tree (`git diff --name-only "$BASE" -- apps packages`). Expected: exactly the 15 Scope paths.
- [ ] **Step 3: Break runs** on the final tree. Before each, back up the file under `.superpowers/sdd/2026-12-12-error-contracts-api-plan/fu1/`; after it, restore from the backup and check the SHA-256 and `git status --porcelain` against the pre-break listing. Each break runs the unit line `jest platform/errors` and the e2e line `malformed-ids`, as in Task 1 Step 7, plus the extra line in the Task 2 and Task 3 rows.

  | # | Behavior broken | Expected failures | Expected to stay green |
  | --- | --- | --- | --- |
  | b1–b6 | as in Task 1 Step 7, with the same edits | as in Task 1 Step 7. b1 and b5 also fail Task 6's 6 comparison cases. b1 also fails the 3 diagnostics cases. b5 leaves the unit warning and dedupe cases and Task 5's 3 e2e diagnostics cases green (it changes only the response message). | as in Task 1 Step 7. b2, b3, b4 and b6 leave Task 6's and Task 5's e2e cases green. |
  | b7 | the mapped branch no longer writes the warning | unit warning and dedupe cases; e2e 3 diagnostics cases | everything else |
  | b8 | the warning also appends the error's `message` (Postgres's text, with the value) | unit warning case and dedupe case (no-value assertion, which both make); e2e 3 diagnostics cases | everything else |
  | b9 | no dedupe: the `WeakSet` check is removed, so every mapping logs | unit dedupe case; e2e relation-field diagnostics case (2 warnings for 2 parents) | everything else |
  | Task 2 | as in Task 2 Step 5 | as there | as there |
  | Task 3 | as in Task 3 Step 5 | as there | as there |

- [ ] **Step 4:** Record the results in the ledger and the evidence directory, with a SHA-256 manifest.

**Traceability (revision 5).**

| Requirement | Task and test |
| --- | --- |
| §4.3 invariant 8: one warning per failed statement, with the named fields | Task 5 unit warning and dedupe cases; e2e diagnostics cases (exactly one each); breaks b7 and b9 |
| §4.3 invariant 8: never the value, parameters or Postgres's text | Task 5 unit and e2e no-value assertions; break b8 |
| §4.3 invariant 8: client response unchanged | the Task 1 cases, unchanged and green |
| §4.2 item 3 / §7.1 item 2.3: `neq`, `notIn`, `gt`, `gte`, `lt`, `lte` | Task 6; breaks b1 and b5 |

## Traceability

| Spec requirement | Task and test |
| --- | --- |
| §4.2 item 1 REST shape | Task 1 e2e 5a, 5b; unit 22P02 case |
| §4.2 item 1 GraphQL shape, no `INTERNAL_SERVER_ERROR` left | Task 1 e2e 1–4 (`expectMalformed`) |
| §4.2 item 2 fixed message, no reflection | Task 1 e2e reflection assertion (§7.1 item 4); break b5 |
| §4.2 item 3 every surface and comparison | Task 1 e2e 1–5 (`eq`, `in`; root, field, REST). `neq`/ordering comparisons reach the same `22P02` and the same interceptor; not separately tested. **[Superseded by revision 5:]** Task 6 tests every named comparison; see the revision 5 traceability table. |
| §4.2 item 4 one mechanism | Task 1 unit registration case; Task 4 Step 6 |
| §4.2 item 5 `like` unchanged | Task 1 e2e `like` control |
| §4.3 inv. 1 narrow match | Task 1 unit pass-through cases; breaks b2, b3, b6 |
| §4.3 inv. 2 existing mappings win | Task 1 unit `NotFoundException` case; e2e duplicate-email control; break b4 |
| §4.3 inv. 3 no partial writes | Task 1 e2e 1, 2, 5b row and audit counts |
| §4.3 inv. 4 tenant neutrality | By construction (the answer depends only on the SQLSTATE); Task 1 e2e runs with one tenant. Not separately tested |
| §4.3 inv. 5 well-formed IDs, `@IsString()` stays | Task 1 e2e well-formed controls (no break can fail the `customer` null control; see Step 7); Task 4 Step 7 |
| §4.3 inv. 6 stack traces | By construction: no change to `graphql.module.ts` or to error formatting; the interceptor only replaces the thrown error. `error-stacktrace.spec.ts` does not load `ErrorsModule`, so its staying green (Task 4 Step 3) is not evidence for this invariant |
| §4.3 inv. 7 no branching on the message | No client change for §4 |
| §5.2 item 1 four-field body | Task 2 helper unit test |
| §5.2 item 2 nothing else changes | Task 2 unit body equality; e2e case 8 keeps `BAD_REQUEST` and the message |
| §5.2 items 3–4 opt-in; first reason | Task 2 |
| §5.2 item 5 web classification | Task 3 cases 1–4 |
| §5.3 inv. 1 stability | Task 2 and Task 3 literal pins; constant comments |
| §5.3 inv. 2 no text matching | Task 3 case 3; Task 4 Step 6 |
| §5.3 inv. 3 one definition per side | Task 2 Files; Task 3 Interfaces |
| §5.3 inv. 4 backward compatible readers | Message unchanged (Task 2 unit); readers untouched |
| §7.1 items 1–4 | Task 1 Steps 1, 3 |
| §7.2 items 1–4 | Task 2 Step 1; Task 3 Steps 1, 4 |
| §7 "failing before its change" | Task 1 Steps 2, 4; Task 2 Step 2; Task 3 Step 2; break runs |

## Non-goals of this plan

Explicit UUID validation (deferral 1); a shared constants package (deferral 2); the missing-price refusal (deferral 3); structured field errors (deferral 4); `like`-family handling (deferral 7); any `formatError`; any change to §6 or PR #274.

## Risks

- **Every field resolver now runs one more interceptor.** It adds an rxjs `pipe` per resolved field. Measured cost is not planned; Task 4's full e2e run (including `customer-search.performance.e2e-spec.ts`) shows no regression.
- **A server-side bug that builds a bad enum or JSON literal would read as a client 400** (spec §4.4, accepted risk).
- **DataLoader batching.** Spec §4.4 states each relation field's promise rejects with the batch error; Task 1 case 2.4 is the check. If it shows a different shape, stop and report; do not widen the mechanism.
- **Stacked branch.** The branch starts at PR #274's head, `b966e37`, and #274 is still gaining commits (tests and docs). When this branch merges #274's newer head, or `main` after #274 merges, it does so with `git merge` (no rebase). Every scope or diff check then runs against `BASE`, the merge base with the merged ref (Task 4 Step 5), never against the hard-coded `b966e37`, so #274's new files are not counted as this slice's. M7 runs on the merged head.
- **Shared Postgres.** `errors272_test` lives on the owner's Compose Postgres (`127.0.0.1:5432`); every e2e command sets `DB_NAME=errors272_test` itself, so none can default to `clensy_test`.

## Planning defaults (owner-overridable; the owner has not answered yet)

These were open questions in revision 1. Revision 2 adopts the M5 round 1 reviewer's recommendations as defaults. The owner may override either before M6.

1. **PR base.** This slice's PR is opened against `main` after #274 merges. Override: open it now against `docs/272-error-contracts-dialog-constraints`.
2. **Stale test comment.** `apps/api/test/customers-properties.e2e-spec.ts:653–659` says a non-UUID "would fail differently (a DB type error)". After Task 1 that becomes the 400 malformed-value error. Default: reword the comment in Task 1's commit (Task 1 Step 6a); the file is in Scope and in Task 4 Step 5. Override: leave it unchanged, and drop Step 6a and the file from Scope (14 files).

## Closeout inventory (this slice)

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `feat/272-error-contracts-api` (local, and remote once pushed) | Yes | Remove | Local: automatic after the worktree is removed (`git branch -d`). Remote: owner approval at closeout naming the branch and its merged tip | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/272-api/` |
| Worktree `/home/rex/Project/clensy-platform/.worktrees/272-api` | Yes | Remove | Automatic only when every `CLAUDE.md` condition holds: the evidence archive is verified; `git status --porcelain` is empty; and `git status --porcelain --ignored` lists only regenerable paths (`node_modules/`, `dist/`, `coverage/`, `.turbo/`, generated `src/schema.gql`) plus the archived evidence. Never `--force`. Otherwise ask, listing what would be lost | as above |
| Slice evidence `.superpowers/sdd/2026-12-12-error-contracts-api-plan/` | Yes | Archive | Automatic (local copy with a verified `sha256sum` manifest) | as above |
| Test database `errors272_test` (created by e2e `globalSetup` at Task 0) | Yes | Remove | Owner approval at closeout naming `errors272_test`, separate from this inventory's approval; no active connections | — |
| Install log `/tmp/claude-1000/s/155349133643/scratchpad/272-api-install.log` (M4 planning) | Yes | Remove | Owner approval at closeout, by exact path | — |
| M5 round 1 reviewer folder `/tmp/claude-1000/s/155349133643/scratchpad/m5-272api/` (prototype repo and logs) | Yes | Remove | Owner approval at closeout, by exact path. Any later reviewer folder (M5 or M7) is added here the same way, by exact path | — |
| M5 round 2 reviewer folder `/tmp/claude-1000/s/155349133643/scratchpad/m5r2-272api/` (build logs, `shim/pnpm`) | Yes | Remove | Owner approval at closeout, by exact path | — |
| M5 round 3 reviewer folder `/tmp/claude-1000/s/155349133643/scratchpad/m5r3-272api/` (prototype repo, logs, `shim/`) | Yes | Remove | Owner approval at closeout, by exact path | — |
| M6 `pnpm` shim directory `/tmp/claude-1000/s/155349133643/scratchpad/272-api-shim/` (Task 0 Step 0), or the exact path recorded in `baseline.md` if M6 used another scratchpad | Yes | Remove | Owner approval at closeout, by exact path | — |
| *[Added at M9, 2026-12-13]* M7 round 1 reviewer folder `/tmp/claude-1000/s/155349133643/scratchpad/m7r1-272api/` (8 logs) | Yes | Remove | Owner approval at closeout, by exact path | — |
| *[Added in revision 5]* M3/M5 amendment reviewer folders `/tmp/claude-1000/s/155349133643/scratchpad/m35-fu1-272api/` (round 1) and `/tmp/claude-1000/s/155349133643/scratchpad/m35r2-fu1-272api/` (round 2) | Yes | Remove | Owner approval at closeout, by exact path | — |
| *[Added at M9]* M6 step files in `/tmp/claude-1000/s/155349133643/scratchpad/`, each by exact path: `272-api-st-before.txt` (Steps 7a, 5a), `272-scope.txt` (Task 4 Step 5), `272-isuuid-head.txt` and `272-isuuid-base.txt` (Task 4 Step 7), `hook-before.tsx` (Task 3 backup), `272-isuuid-head2.txt` and `272-isuuid-base2.txt` (Step 7 on the merged head), `272-merge-in.txt` and `272-slice-files.txt` (the merge's file lists), `m6r2-list.txt` (the re-run evidence list) | Yes | Remove | Owner approval at closeout, by exact path | Their results are in the ledger and in `m6r2/` |
| *[Added at FU1 M9]* M7 round 2 reviewer folder `/tmp/claude-1000/s/155349133643/scratchpad/m7r2-272api/`; FU1 step files `/tmp/claude-1000/s/155349133643/scratchpad/272-isuuid-head3.txt` and `/tmp/claude-1000/s/155349133643/scratchpad/272-isuuid-base3.txt` | Yes | Remove | Owner approval at closeout, by exact path | Results in the ledger and `fu1/` |
| *[Added at M9]* Ignored build outputs in the worktree: `apps/api/public/` (`build:graphiql`), `apps/api/dist/` (api build), `apps/web/tsconfig.tsbuildinfo` (`tsc --noEmit`), `apps/*/.turbo/` and `packages/*/.turbo/` (turbo lint), `apps/api/src/schema.gql` (generated) | Yes (regenerated) | Removed with the worktree | Part of the worktree "ask" path below | — |

No container, image or volume is created. The shared `clensy_test` and `clensy` databases are not used.

**Worktree removal takes the "ask" path.** Task 4 Step 1 leaves the ignored build outputs `apps/api/public/` (from `build:graphiql`) and `apps/web/tsconfig.tsbuildinfo` (from `tsc --noEmit`, incremental). Neither is on `CLAUDE.md`'s regenerable list, so `git status --porcelain --ignored` will not list only regenerable paths. At closeout the agent asks the owner, listing these and any other non-regenerable ignored paths, before removing the worktree.

## M5 history

| Round | Date | Outcome | Findings | Reviewer scratch |
| --- | --- | --- | --- | --- |
| 1 | 2026-12-12 | **Returned for Revision** | Blocking: (1) the break table had wrong expected failures (b2 does not fail the duplicate-email control; b4 was undefined; no break covered the random-UUID control); (2) Task 4 Step 7's Expected (no output) cannot hold, since 9 comment lines match at `b966e37`, and Scope said 3 `platform/errors` production files instead of 4; no pre-validation statement; (3) Task 0 Step 2's throwaway jest file outside `apps/api/test` could not run and had no command. Non-blocking: module-not-found wording (Task 1 Step 4, Task 2 Step 2); unit pass-through cases fail first; closeout inventory (worktree conditions, reviewer folder); §4.3 inv. 6 "by construction"; Task 2 Step 1 harness; open questions to become defaults. All addressed in revision 2. | `/tmp/claude-1000/s/155349133643/scratchpad/m5-272api/` |
| 2 | 2026-12-12 | **Returned for Revision** (round 1's findings all resolved) | Blocking: `pnpm` is not on `PATH`, so Task 4 Step 1's build (`prebuild` runs `pnpm build:graphiql`) and every e2e command (`globalSetup` spawns `pnpm run migration:run`) fail as written; a shim step was needed, the pre-validation had to be labelled partial and list every command not run, and every e2e command had to set `DB_NAME=errors272_test`. Non-blocking: Task 1 Step 4 module wording; b3 needed optional chaining; Task 4 Steps 5 and 7 diffed against a hard-coded `b966e37` (the Risk restated); explicit web counts (hook file 24 → 27, suite 3061 → 3064); inventory rows for the round 2 folder and the M6 shim. Planning defaults confirmed. All addressed in revision 3. | `/tmp/claude-1000/s/155349133643/scratchpad/m5r2-272api/` |
| 3 | 2026-12-13 | **Accepted** (revision 3, `6d72f6d4…`); no blocking findings | Non-blocking, all applied in revision 4: (1) four-key literals reordered to `error, message, reason, statusCode` for `contextforge/record-key-order`, and a lint-the-changed-files step added before each commit (Task 1 Step 7a, Task 2 Step 5a, Task 3 Step 5a); (2) exact unit and e2e command lines for every break run; (3) pre-validation updated with the break and fail-first runs, still partial; (4) Task 4 Step 4's release gate has its own expectation, and Task 0 records a release-gate count; (5) inventory rows for the round 3 folder, and worktree removal takes the "ask" path because of `apps/api/public/` and `apps/web/tsconfig.tsbuildinfo`; (6) `audit_event` corrected to `audit_event_entity` via `AuditEventEntity`. | `/tmp/claude-1000/s/155349133643/scratchpad/m5r3-272api/` |

## Gate outcomes

| Gate | Outcome | Record |
| --- | --- | --- |
| M4 Implementation Planning | Complete | Revisions 1–3, 2026-12-12 |
| M5 Plan Review | **Accepted**, round 3, 2026-12-13 | M5 history above; reviewed revision 3 (`6d72f6d4…`), revision 4 applies the non-blocking findings only |
| M6 Implementation Execution | **Complete**, 2026-12-13, under the owner's M6 authorization. The first run was on `b966e37`. It was re-verified on the merged head `fe9766d` after the owner approved merging `origin/main`. **[Updated 2026-12-13, FU1:]** re-run for plan revision 5 (Tasks 5–8) on `fe9766d` plus the uncommitted follow-up. See "Follow-up FU1 record". | See "M6 record" below. Evidence: `.superpowers/sdd/2026-12-12-error-contracts-api-plan/` (`m6.sha256`; re-run in `m6r2/`, `m6r2.sha256`). |
| M7 Code Review | **Approved for merge**, 2026-12-13, round 1, on `fe9766d`. A fresh, independent reviewer on the most capable model did the review. It did not implement the change and took no part in M4–M6, per `CLAUDE.md` "M7 code review". **[Updated 2026-12-13, FU1:]** round 2 **Approved for merge** on `fe9766d` plus the follow-up diff `ef4d6195…`, by a fresh independent reviewer that took no part in round 1 or the amendment reviews. | See "M7 record" below |
| M8 Refactoring | **N/A**, 2026-12-13 **[Updated, FU1:]** N/A again for the follow-up. | See "M8 — Refactoring: N/A" below |
| M9 Documentation | **Complete**, 2026-12-13. Not committed; the commit needs owner authorization. **[Updated, FU1:]** reconciled with the follow-up. Still not committed. | See "M9 record" below |
| M10 Workflow validation | **N/A**, 2026-12-13 **[Updated, FU1:]** still N/A. | No workflow asset changed; see "M10" below |

## M6 record

Tasks 0–4 were implemented as written, on `feat/272-error-contracts-api`. These are local commits only, made under the owner's M6 authorization of 2026-12-13; nothing was pushed.

| Commit | Task |
| --- | --- |
| `dc193ef` | Task 1, with this plan (revision 4, unchanged): malformed ID or value → 400 |
| `aaa3e9a` | Task 2: `badRequestWithReason` and `INVOICE_TOTAL_TOO_LARGE` |
| `2166d9c` | Task 3: the web classifies by reason |
| `fe9766d` | Merge of `origin/main` (`6185b91`, PR #274's merge), with the owner's approval. `git merge --no-ff`, no conflicts. |

**The merge.**
- Patch-ids:
  - before the merge (`A` = `2166d9c`, `M` = `b966e37`): `git diff M A | git patch-id --stable` = `4b749b6a64819f4b14443a34793776f8de6cf68e`;
  - after it (`B` = `6185b91`, `N` = `fe9766d`): `git diff B N | git patch-id --stable` gives the same value.
- **What the merge brought in:** four files, none of them a slice file and none a dependency or shared-configuration file:
  - `docs/superpowers/plans/2026-12-11-dialog-focus-ring-plan.md`
  - `docs/superpowers/specs/2026-12-11-error-contracts-dialog-height-design.md`
  - `packages/ui/src/base/dialogs/form-dialog.test.tsx`
  - `packages/ui/src/base/modal.test.tsx`
- No M7 existed before the merge, so M7 ran on `N`.

| Plan step | Result |
| --- | --- |
| Task 0 baseline | api unit 1719; web 3061; e2e 76 suites + 1 skipped, 872 tests + 1 skipped; release gate 1 suite, 12 tests. `errors272_test` was created (`created=true`, 32 migrations). |
| Task 1 fail-first | e2e: 7 failed (cases 1–5), 4 controls passed, of 11; the characterization gate holds. Unit: module not found, 0 run. |
| Task 1 green | unit 8/8; `malformed-ids` 11/11; `customers-properties` (Step 6a) passed |
| Task 2 fail-first, green | unit: both suites fail with module not found; e2e case 8 fails on `originalError.reason`. Green: unit 60/60, `logistics-billing` 8/8. |
| Task 3 fail-first, green | 3 of 27 fail (cases 2, 3, 5); green 27/27; render test 24/24, unchanged |
| Break runs (re-run on `fe9766d`, committed code) | Every break matches its row in the table:<ul><li>b1: unit registration case 1/10; e2e cases 1–5, 7/11</li><li>b2: unit 23505 and 22003, 2/10; e2e `like` control 1/11</li><li>b3: unit plain-`Error` 22P02, 1/10; e2e all green</li><li>b4: unit `NotFoundException` 1/10; e2e REST 404 and duplicate-email controls 2/11</li><li>b5: unit 22P02 body case 1/10; e2e cases 1–5, 7/11</li><li>b6: unit 4/10 (23505, 22003, both plain `Error`s); e2e `like` control 1/11</li><li>Task 2 break: unit 1 of 60; e2e case 8, 1 of 8</li><li>Task 3 break: cases 2 and 3, 2 of 27</li></ul>The unit command now also runs `bad-request-with-reason.spec.ts`, hence 10 cases, not 8. |
| Task 4 on `fe9766d` | <ul><li>api build 0; web `tsc` 0</li><li>`turbo run lint --force` 6/6, `git status` unchanged</li><li>api unit 1730; web 3064</li><li>e2e 77 suites + 1 skipped, 883 tests + 1 skipped; release gate 1 suite, 12 tests</li><li>Scope: exactly the 15 paths</li><li>Step 6: no `22P02` outside `platform/errors`; one web hit, in the test file</li><li>Step 7: 9 comment lines, identical to `BASE`; diff count 0</li></ul> |

**Rulings** (all recorded in the ledger):
1. A fresh worktree has no `apps/api/public/`. It was built with `build:graphiql` before the e2e baseline.
2. The break restores used hash-verified backups during the first run, because `git checkout --` would also have reverted the uncommitted implementation. On `fe9766d` the implementation is committed, so the restores used `git checkout -- <file>`, each followed by a clean `git status`.
3. The first run's Task 1 lint fixes came after its break runs. The re-run on the committed code supersedes that question.
4. Task 2's break assertions are in the existing refusal case, through a third `generateFromOrder` call.
5. "1 of 122" should read 1 of 60.
6. Task 3's break keeps `reasonOf` referenced.

## M7 record

```text
Decision: Approved for merge
Subject: feat/272-error-contracts-api at fe9766d (slice diff 6185b91..fe9766d, patch-id 4b749b6a…)
Accepted specification: docs/superpowers/specs/2026-12-11-error-contracts-dialog-height-design.md (revision 5), §4, §5, §7.1, §7.2
Accepted implementation plan: this plan (revision 4, 60f4ed3a…cc12)
Reviewer: fresh independent agent on the most capable model; no part in M4–M6 (CLAUDE.md "M7 code review")

Plan tasks reviewed:
- Task 0: ✓  - Task 1: ✓  - Task 2: ✓  - Task 3: ✓  - Task 4: ✓

Verification evidence (re-run by the reviewer on fe9766d):
- api jest 1730; web hook + render 27 + 24; e2e targeted 52; e2e full 883 + 1 skipped; release gate 12
- eslint (no --fix) on the changed files 0; web tsc 0; Task 4 Steps 5–7
- every m6r2 break log checked against the break table: each assigned test failed for its break's reason; nothing else failed
- extra break: fieldResolverEnhancers [] fails only case 2.4 (proves field-level interception)
- extra probe: neq, gt, gte, lt, lte, notIn on id all §4.2-shaped

Blocking findings: None
Non-blocking observations: R1-1 to R1-5 (below)
```

| ID | Finding | Class | Resolution |
| --- | --- | --- | --- |
| R1-1 | `malformed-value.interceptor.ts:36–40`: the original `QueryFailedError` is not logged server-side. On REST, Nest's base filter logs only non-HTTP errors; on GraphQL, the log shows only the new `BadRequestException`. This makes spec §4.4's accepted risk (a server-side bug reads as a client 400) harder to diagnose. The spec says nothing about logging. | C, follow-up | Not fixed: logging is new behavior outside this plan. A later slice can log the original error server-side, or attach it as `cause`, never in the response. |
| R1-2 | `customers-properties.e2e-spec.ts:658–661`: ragged comment wrap | D | Not fixed |
| R1-3 | `bad-request-with-reason.spec.ts:58–71`: the Apollo case asserts only `code` and `reason`. The four-field body is pinned by the unit case and by e2e case 8. | D | Not fixed |
| R1-4 | `neq`, `notIn` and the ordering comparisons are not in the committed suite, as the Traceability row for §4.2 item 3 declares. The reviewer's probe shows them correct. | D, informational | None |
| R1-5 | This plan's stale Status and Gate rows, the "1 of 122" and "1729" counts, and the `m6.sha256` `progress.md` entry | C | Fixed at M9 (this record and the dated notes above) and M10 (the final manifest) |

**[FU1, 2026-12-13:]** the owner then authorized resolving R1-1 to R1-4. R1-1 is resolved by spec §4.3 invariant 8, R1-2 by the reflow, R1-4 by Task 6's tests, and R1-3 is kept unchanged with evidence. See "Follow-up FU1 record".

No A or B finding, so the M6/M7 cycle did not repeat. Reviewer logs: `/tmp/claude-1000/s/155349133643/scratchpad/m7r1-272api/`.

## M8 — Refactoring: N/A (2026-12-13)

**Scope reviewed:** the 8 production and 7 test files of `6185b91..fe9766d`.

**Candidates examined:**
- **Sharing a matcher with `platform/database/unique-violation.ts`.** They differ on purpose: `isMalformedValueError` has no plain `{ code }` fallback (§4.3 invariant 1, pinned by b3), so merging them would weaken the narrow match.
- **The interceptor's conditional rethrow.** It is the plan's verbatim shape, pinned by b4, b5 and b6.
- **`malformed-ids.e2e-spec.ts`.** It is already factored into `expectMalformed`, `gql`, `auditCount`, `saveCustomer` and `saveProperty`.
- **The web `reasonOf` and `carriesTotalTooLarge`.** They have one guard per level, as Task 3 specifies.

No change is worth its risk, and any change would diverge from the exact-string break runs. Decision: **N/A**. No file changed.

## M9 record

```text
Decision: Complete (not committed; the commit needs owner authorization)
Subject: feat/272-error-contracts-api at fe9766d (M7 Approved for merge; not merged, not pushed)
Accepted specification: docs/superpowers/specs/2026-12-11-error-contracts-dialog-height-design.md (revision 5)
Accepted implementation plan: this plan (revision 4)
M7: Approved for merge (round 1, fresh independent review)
M8: N/A
Documentation scope:
- this plan (records only: Status and Branch-and-base notes, two count notes, Closeout inventory rows, Gate outcomes, M6–M10 records, completion report)
- docs/superpowers/README.md
- docs/history/shipped-slices.md
- docs/features/laundry.md
Updated artifacts:
- this plan ← M6, M7 and M8 outcomes, the merge of origin/main, M7 R1-5
- docs/superpowers/README.md ← this plan (plan count 96 → 97; the #272 spec row says §4–§5 are delivered in a second slice and links this plan)
- docs/history/shipped-slices.md ← the slice changes API behavior (the README's rule: such slices have a note); new section "Malformed IDs and error reasons (#272 §4–§5)"
- docs/features/laundry.md ← spec §5.2 item 4: the invoice-total ceiling paragraph names the reason INVOICE_TOTAL_TOO_LARGE and the web's classification by it
Editorial changes: none beyond the above
Content updates: as listed; history is annotated with dated notes, not rewritten
Verification:
- Links checked: every new relative link resolves to an existing file, and the laundry.md anchor #invoices-and-fee-lines matches its heading
- Heading hierarchy checked: the new shipped-slices section is an H2, like its siblings; the new plan sections are H2
- Status consistency checked: plan Status, Gate outcomes, ledger and handoff agree
- Cross-references checked: the spec row, plan and shipped-slices note link each other
- Terminology checked: "malformed-value error", "reason", "INVOICE_TOTAL_TOO_LARGE" as in spec §4–§5
- Duplicates and outdated refs checked: "later slices (#272)" replaced; no other mention of §4–§5 as future work
Gate: Documentation complete. Code, behavior and contracts unchanged by this stage.
```

M9 is a docs-only change after M7. Under `CLAUDE.md`'s reviewer rule it is checked by **self-review**; no application code or test changed.

## M10 — Workflow validation: N/A (2026-12-13)

No workflow asset changed:
- `git diff --name-only 6185b91 HEAD -- docs/workflows workflow.yaml .claude` prints nothing;
- `git status --porcelain -- docs/workflows workflow.yaml .claude` prints nothing.

M10 applies only when a slice changes workflow assets (workflow spec §2.12), so it is N/A, as in the #272 dialog-height and focus-ring plans. The slice-level completion check the owner asked for is in the ledger ("M10 completion check") and its final manifest, `final.sha256`.

## Follow-up FU1 record (2026-12-13)

This is the owner's instruction of 2026-12-13: resolve R1-1 to R1-4, with no commit and no push without separate authorization. The records above are kept as they were written; this section adds to them.

| Stage | Outcome |
| --- | --- |
| M2/M3 | Spec revision 6. Round 1 was Returned (one blocker: one warning per parent); round 2 **Accepted**. Each round had a different fresh independent reviewer. |
| M4/M5 | Plan revision 5 (Amendment FU1). Round 1 was Returned (the same blocker, plus a missing pre-validation statement); round 2 **Accepted**, with N1–N7 applied. |
| M6 | **Complete**. See the next three subsections. |
| M7 | Round 2 **Approved for merge**. Fresh independent reviewer, who took no part in round 1 or the amendment reviews. |
| M8 | **N/A** |
| M9 | **Complete**, not committed |
| M10 | **N/A** |

**M6 fail-first.**
- Unit: 2 of 12 failed, the warning and dedupe cases, on "Received length: 0".
- e2e: 3 of 14 failed, the three diagnostics cases, on "Received length: 0".

**M6 green.**
- Unit 12/12; `malformed-ids` 20/20 (11 + 3 diagnostics + 6 comparisons); `customers-properties` 33/33.
- eslint without `--fix` exits 0 on the changed files. It first found formatting problems and one `unbound-method`; fixed with Prettier on those files only and a plain named function.

**Task 8**, on the final tree:
- api build 0; web `tsc` 0.
- `turbo run lint --force` 6/6, with `git status` and the SHA-256 of all 9 modified files identical before and after.
- api unit 1732; web 3064; e2e 892 + 1 skipped; release gate 12.
- Scope: 15 paths. The `22P02`, web and `IsUUID` greps are unchanged.
- Breaks b1–b9, Task 2 and Task 3 all match the revision 5 table: b1 fails 16/20 e2e cases, b5 13/20, b7 and b8 2/12 unit and 3/20 e2e, b9 1/12 unit and 1/20 e2e. Each break was restored from a hash-checked backup, and the tree was identical to the start at the end.

**Rulings.**
- The GraphQL handler names could not be learned at RED, because no warning existed yet. They were learned after GREEN from a temporary, restored edit, then pinned: `CustomerReadResolver.queryMany` and `CustomerReadResolver.queryProperties`; REST is `BookingController.findOne`.
- The comment range is 654–666, as the M5 reviewer said.

**Evidence.** `.superpowers/sdd/2026-12-12-error-contracts-api-plan/fu1/` (manifest `fu1-m6.sha256`). The code diff is `fu1/fu1-code.diff` (SHA-256 `ef4d6195…24f3fb`).

**M7 round 2** checked the following itself:
- it re-ran api unit 1732, e2e 892 + 1 skipped, the release gate 12, and eslint;
- it checked every break and fail-first log;
- its probe logged every `Logger` level across 13 mapped requests. Each wrote exactly one warning and nothing else at warning or error level, with no submitted value or Postgres text. The SQL held only `$n` placeholders and inlined `LIMIT`/`OFFSET` integers.

| ID | Finding | Class | Resolution |
| --- | --- | --- | --- |
| R1-1 | No server-side record of a mapped `22P02` | B | **Resolved**: spec §4.3 invariant 8; Task 5; breaks b7, b8, b9 |
| R1-2 | Ragged comment wrap | D | **Resolved**: Task 7, comment only, same words |
| R1-3 | The Apollo case asserts only code and reason | D | **No change**: covered by the unit `getResponse()` pin, Apollo's verbatim copy and `expectMalformed`'s `toEqual` (revision 5) |
| R1-4 | `neq`, `notIn` and ordering not tested | B | **Resolved**: Task 6; breaks b1 and b5 |
| R1-5 | Plan record bookkeeping | C | Resolved at M9; verified intact |
| R2-1 | e2e cases don't assert that no other log line is written | C, follow-up | **Accepted.** The M7 probe shows no other line today. A future change could add one; asserting no `Logger.prototype.error` call in the diagnostics cases would close that. |
| R2-2 | Duplicated no-value assertion in the dedupe case | D | **Accepted**: the plan's b8 row assigns it |

**M8: N/A.** The follow-up's production change is about 50 lines in one class: a logger, a `WeakSet`, one private method and two module functions. It is already factored, and its exact strings are pinned by breaks b4–b9. Restructuring would only invalidate those.

**M9: Complete, not committed.** Updated:
- this record and the dated notes above;
- the Closeout inventory rows for the new reviewer folders and scratch files;
- the `docs/history/shipped-slices.md` note (diagnostics and comparisons).

The links resolve and `git diff --check` is clean. Self-review, docs only.

**M10: N/A.** No workflow asset changed.

## Slice Completion Report

| Field | Result |
| --- | --- |
| Slice | #272 §4–§5: malformed IDs and error reasons (API slice) |
| Tracking | [#272](https://github.com/rexescario-dev/clensy-platform/issues/272) |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** (round 3) |
| M6 | **Complete** |
| M7 | **Approved** (round 1, fresh independent review; **[FU1:]** round 2 Approved on the follow-up) |
| M8 | N/A |
| M9 | **Complete** (not committed) |
| Branch | `feat/272-error-contracts-api` at `fe9766d`, local only |
| PR | none yet; opening one needs owner authorization |
| Status | **Ready for merge** once committed (owner authorization), pushed with a PR, and the merge preflight passes |

### Shipped

- A Postgres `22P02` (a malformed ID or value) is answered with a fixed 400 malformed-value error on REST, and with `BAD_REQUEST` on GraphQL root and field resolvers. Before, it was a 500 or `INTERNAL_SERVER_ERROR`.
- One global interceptor, registered once. Every other error passes through unchanged, and `like` on an ID keeps today's answer.
- Reason-bearing refusals: `{ error, message, reason, statusCode }`. The invoice-total refusal carries `INVOICE_TOTAL_TOO_LARGE`.
- The web classifies that refusal by its reason, not its message.

### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** (api unit 1730; web 3064; e2e 883 + 1 skipped; release gate 12. **[FU1:]** api unit 1732; e2e 892 + 1 skipped; web 3064; release gate 12) |
| Typecheck | **Passed** (web `tsc --noEmit`; api build) |
| Lint | **Passed** (`turbo run lint --force` 6/6) |
| Build | **Passed** (api build) |
| Package validation | N/A |

### Next Gate

**Closeout (§2.12)**: push and PR (owner authorization), then the merge preflight readiness run.
