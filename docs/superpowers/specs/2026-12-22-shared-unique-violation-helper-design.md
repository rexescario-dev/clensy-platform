# Share the Postgres Unique-Violation Helper in Jobs and Catalog — Design

| Field | Value |
| --- | --- |
| Status | **Accepted**, 2026-12-22 (M3 round 1). |
| M3 decision | **Accepted** — 2026-12-22, by a fresh independent reviewer (most capable model, not the author), on the owner's instruction to run M2 and M3. Reviewed the Draft, uncommitted, SHA-256 `e5b216c7cd3f2eca540c6d99bb625064f17708812c56c27ec73f84298db53758`, taken before this row and the Status row were filled in. No design blockers. The reviewer re-verified §1.1 against `1252824`, the installed typeorm 1.1.0, the migrations and the ESLint configuration. Record: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/225/20261222-m3-round1/`. Non-blocking notes carried into M4 as hints:<br>- **N1**, corrected line ranges at `1252824`: the jobs copy is lines 33–49; `services.service.spec.ts` case 428–457; `add-ons.service.spec.ts` case 361–388; the pricing-rules comment is lines 28–31 and the constant is line 32.<br>- **N2**, provenance: #38 created the helper in billing, and #39's M8 *moved* it to `platform/database`. The M8 record in `plans/2026-11-02-laundry-payments-plan.md` (about L810–835) is the better citation.<br>- **N3**, §4.2 reason (a) (top-level code) is a difference in the code path, not an outcome difference on its own. The concrete outcome differences come from (b) and (c). The M6 comments must word (a) accordingly.<br>- **N4**, `pnpm --filter api run lint` runs `eslint --fix`. Evidence uses `pnpm --filter api exec eslint "{src,test}/**/*.ts"` with no `--fix`.<br>- **N5**, E3's minimum also includes `catalog.service.e2e-spec.ts` (name conflicts and the real-Postgres pricing race) and `catalog.e2e-spec.ts`; `add-catalog-tenant.migration.e2e-spec.ts` is optional.<br>- **N6**, the full `api` unit run in E2 covers the suites E2 does not name.<br>- **N7**, after the swap the typeorm import is `DataSource, In, Repository`. The import path follows the existing `../../../../platform/...` depth. There is no cycle and no boundary lint rule.<br>- **N8**, billing uses the helper through `invoice-generation-conflict.ts`.<br>- **N9**, the pricing message quoted is the code's current text.<br><br>This decision authorizes M4 planning only. It does not authorize implementation, commits, pushes, a PR, or GitHub or Jira changes. |
| Date | 2026-12-22 |
| Document kind | Architecture RFC (small). It constrains where the API's jobs and catalog modules get their Postgres unique-violation check. It changes no product behavior. |
| Tracking issue | [#225](https://github.com/rexescario-dev/clensy-platform/issues/225) "Share the Postgres unique-violation helper in jobs and catalog". It follows up #39's M8 refactor (PR #220), which created the shared helper. |
| Depends on | **Relies upon, unchanged:** the shared helper `isPostgresUniqueViolation(error, constraint)` in `apps/api/src/platform/database/unique-violation.ts`, created at #39's M8 and now used by billing, payments and logistics. **Constrained by, unchanged:** [Jobs & Checklists](2026-08-27-jobs-checklists-design.md) §4.2, §4.7 and §5 ("`23505` translation **only** for `UQ_cleaning_job_booking_id`"); [Catalog](2026-08-16-catalog-design.md) §4.2 and §4.7, and [Laundry Catalog Foundation](2026-09-06-laundry-catalog-foundation-design.md) §4.4 and §4.7 (the `23505` → `ConflictException` translations for the name races and the pricing open-interval race). This spec changes none of these contracts. |
| Followed by | None. |
| Owner decisions (2026-12-22) | Design approved in brainstorming, with the conditions in §2, §5 and §6: replace the jobs copy; drop the jobs-local `23505` constant if it is unused afterward; keep all three catalog implementations, each with a short comment naming its difference; correct the shared helper's comment; change no tests; add no unit test for the shared helper; keep customers, admins, cleaners and teams out of scope. The owner then asked for M2 and M3 to run. Neither stage authorizes implementation, commits, pushes, a PR, or GitHub or Jira changes. |
| Slice type | Application code (`apps/api/src/**`). Under `CLAUDE.md`, M7 needs a fresh, independent reviewer. No schema, migration, authorization or tenant-isolation change. No live setting outside the repository, so the [configuration-change convention](../../workflows/conventions/configuration-change.md) does not apply. |

## 1. Primary question and thesis

**Question:** Which jobs and catalog copies of the Postgres unique-violation check can be replaced by the shared helper without changing behavior? What happens to the copies that can't?

**Thesis:** Exactly one copy is identical to the shared helper: the exported `isPostgresUniqueViolation` in `jobs.service.ts`. It is deleted and `jobs.service.ts` imports the shared helper. The three catalog copies are not identical, so they stay. Each gets a comment naming how it differs. The shared helper's comment is corrected to match. Runtime behavior and every test stay exactly as they are.

### 1.1 Background (state on `main` at `1252824`, verified 2026-12-22)

Each item is marked **[confirmed]** (read in the code or the installed dependency) or **[assumption]**.

- **Shared helper** — `apps/api/src/platform/database/unique-violation.ts`. [confirmed]
  - It has a module-private `POSTGRES_UNIQUE_VIOLATION = '23505'`.
  - `isPostgresUniqueViolation(error: unknown, constraint: string): boolean`: if `error instanceof QueryFailedError`, read `error.driverError`, otherwise read `error` itself. Return `driver?.code === '23505' && driver?.constraint === constraint`.
  - Its comment says "billing and payments use it; `catalog` and `jobs` still carry their own copies". That is out of date twice over: logistics also uses it (`laundry-logistics.service.ts:9`), and after this slice jobs will not have a copy.
  - It has no unit test of its own under `src/platform/database/tests/`.
- **Jobs copy** — `apps/api/src/modules/jobs/application/services/jobs.service.ts`. [confirmed]
  - Line 30: `const POSTGRES_UNIQUE_VIOLATION = '23505';`. Line 31: `JOB_BOOKING_UNIQUE_CONSTRAINT = 'UQ_cleaning_job_booking_id'`.
  - Lines 33–48: an exported `isPostgresUniqueViolation(error, constraint)` and its comment. Signature, `QueryFailedError.driverError` unwrap, the `'23505'` code and the code-and-constraint comparison are identical to the shared helper's, token for token.
  - Line 303, the only call site: `createFromBooking`'s `catch` maps a match on `JOB_BOOKING_UNIQUE_CONSTRAINT` to `ConflictException('A job already exists for this booking')` and rethrows anything else.
  - Nothing else imports `isPostgresUniqueViolation` from `jobs.service.ts`, in `src/` or `test/`. The export is unused outside the file.
  - Line 9 imports `QueryFailedError` from `typeorm`. The copy at line 42 is its only use in the file.
  - Tests that exercise it: `jobs.service.spec.ts` lines 188–204 reject with the plain objects `{ code: '23505', constraint: 'UQ_cleaning_job_booking_id' }` (mapped) and `{ code: '23505', constraint: 'UQ_something_else' }` (rethrown as the same object). The shared helper handles both shapes the same way, via its non-`QueryFailedError` branch.
- **Catalog services copy** — `apps/api/src/modules/catalog/application/services/services.service.ts`. [confirmed]
  - Line 23 `POSTGRES_UNIQUE_VIOLATION = '23505'`; line 25 `SERVICE_TENANT_NAME_CONSTRAINT = 'uq_service_tenant_name_lower'`.
  - The private `translateUniqueViolation<T>(fn)` (comment from line 220, method lines 225–245) catches, then: if top-level `err.code === '23505'`, take `constraint = err.driverError?.constraint ?? err.constraint`. If that is `undefined` or `SERVICE_TENANT_NAME_CONSTRAINT`, throw `ConflictException('Service name is already in use')`. Otherwise rethrow.
  - Test: `services.service.spec.ts` lines 428–455 reject with the plain objects `{ code: '23505', driverError: { constraint: 'uq_service_tenant_name_lower' } }` (mapped) and `{ code: '23505', driverError: { constraint: 'uq_service_id_tenant' } }` (rethrown).
- **Catalog add-ons copy** — `apps/api/src/modules/catalog/application/services/add-ons.service.ts`. [confirmed] Same shape as services. Line 23 constant; line 25 `ADD_ON_TENANT_NAME_CONSTRAINT = 'uq_add_on_tenant_name_lower'`; `translateUniqueViolation` (comment from line 217, method lines 222–242), mapping to `ConflictException('Add-on name is already in use')`. Test: `add-ons.service.spec.ts` lines 361–380, with the same `driverError`-only object shapes.
- **Catalog pricing-rules copy** — `apps/api/src/modules/catalog/application/services/pricing-rules.service.ts`. [confirmed]
  - Lines 27–32: a comment explaining the deliberate local constant, then `POSTGRES_UNIQUE_VIOLATION = '23505'`.
  - Lines 170–179: around `manager.save(entity)` in `createPricingRule`, `if ((error as { code?: string }).code === '23505')` throws `ConflictException('Pricing for this target was just updated — please retry')`. It checks no constraint.
  - The `pricing_rule_entity` unique indexes in the migrations include `uq_pricing_rule_open_service`, `uq_pricing_rule_open_addon` and the legacy `uq_pricing_rule_active_service`.
- **TypeORM error shape** (`typeorm` 1.1.0, installed). [confirmed] `QueryFailedError`'s constructor stores `driverError` and also copies every driver-error property except `name` onto the error itself (`ObjectUtils.assign(this, { ...otherProperties })`). On the real Postgres path, `error.code` and `error.constraint` therefore equal `error.driverError.code` and `error.driverError.constraint`.
- **Out of scope, unchanged:** `customers.service.ts`, `admins.service.ts`, `cleaners.service.ts` and `teams.service.ts` keep their own `23505` handling (issue #225).

## 2. Scope

### In scope (normative)

1. `jobs.service.ts`: delete the local `isPostgresUniqueViolation` with its comment, and `POSTGRES_UNIQUE_VIOLATION`. Import `isPostgresUniqueViolation` from `platform/database/unique-violation`. Drop the `QueryFailedError` import if nothing else in the file uses it. Keep `JOB_BOOKING_UNIQUE_CONSTRAINT` and the line-303 mapping as they are.
2. `services.service.ts` and `add-ons.service.ts`: a comment at `translateUniqueViolation` saying why it does not use the shared helper (§4.2).
3. `pricing-rules.service.ts`: a comment at the `23505` check, or at its constant, saying why it does not use the shared helper (§4.2).
4. `platform/database/unique-violation.ts`: correct the comment's list of users and copies (§4.3).

### Informative

- `pricing-rules.service.ts` lines 27–31 already explain the local constant by pointing to "spec §3". The new comment may sit next to that text or extend it. The spec reference itself is left as is.
- `JOB_BOOKING_UNIQUE_CONSTRAINT`'s value `UQ_cleaning_job_booking_id` keeps its mixed case, as Postgres reports it.

### Out of scope (normative)

- `customers.service.ts`, `admins.service.ts`, `cleaners.service.ts`, `teams.service.ts`, and any other module's unique-violation handling.
- Changing the shared helper's code or signature, for example to accept several constraints, to allow "any constraint", or to read `driverError` from plain objects.
- Changing any catalog copy's logic, including its `constraint === undefined` fallback.
- Any test file: unit, e2e or migration spec. No test is added, removed or edited. That includes a new unit test for the shared helper.
- Schema, migration, GraphQL, error-message or audit changes.

## 3. Terminology

- **Shared helper:** `isPostgresUniqueViolation` exported from `apps/api/src/platform/database/unique-violation.ts`.
- **Copy:** module-local code that decides whether a caught error is a Postgres `23505` unique violation that should become a `ConflictException`.
- **Behavior-identical:** for every possible thrown value, the copy and the shared helper (called with the copy's constraint) return the same decision. The issue lists three conditions: the same `23505` code, the same `QueryFailedError.driverError` unwrap, and the same code-and-constraint check.
- **Plain-object error:** a thrown value that is not a `QueryFailedError`. The unit tests use these (`manager.save.mockRejectedValue({...})`).

## 4. Contracts

### 4.1 Jobs

After the change, `JobsService.createFromBooking` behaves exactly as before for every thrown value:

- A match on `UQ_cleaning_job_booking_id` (a `QueryFailedError`, or a plain object with top-level `code` and `constraint`) becomes `ConflictException('A job already exists for this booking')`.
- Anything else is rethrown as the same reference.

This holds because the deleted copy and the shared helper are behavior-identical (§1.1). `jobs.service.ts` no longer exports `isPostgresUniqueViolation`. Nothing imports that export today (§1.1).

### 4.2 Retained catalog copies and why

Each retained site gets a short comment, a few lines at most, naming its difference from the shared helper. The comment must not claim the difference is a bug or a decision to change it later. The required content:

| Site | Why it cannot use the shared helper without changing behavior |
| --- | --- |
| `ServicesService.translateUniqueViolation`, `AddOnsService.translateUniqueViolation` | (a) **Top-level code:** it reads `code` from the thrown value itself, not from `driverError`. (b) **`driverError` constraint first:** it takes `driverError.constraint` first, then the top-level `constraint`, *even for plain objects*. The shared helper reads `driverError` only from a `QueryFailedError`. For the plain object `{ code: '23505', driverError: { constraint: '<name>' } }`, used by the unchanged unit tests, the shared helper reads `constraint` as `undefined` and returns `false`, so the expected `ConflictException` would not be thrown. (c) **No constraint is still a name conflict:** when no constraint name is present, it maps any `23505` to the name `ConflictException`. The shared helper returns `false`, and the error would be rethrown. |
| `PricingRulesService.createPricingRule` | **Code only:** it maps *any* `23505` from the save to `ConflictException('Pricing for this target was just updated — please retry')`, whatever the constraint. The shared helper needs exactly one constraint name. Calling it with `uq_pricing_rule_open_service` or `uq_pricing_rule_open_addon` would stop mapping violations of any other unique index on the table (for example the legacy `uq_pricing_rule_active_service`) and violations that carry no constraint name. |

### 4.3 Shared helper comment

The comment in `unique-violation.ts` stops saying jobs carries its own copy. It names the modules that use the helper after this slice (billing, payments, logistics, jobs) and says that catalog keeps its own differently-behaving checks, with a pointer to the comments added under §4.2. The function's code does not change.

## 5. Invariants and boundaries

1. **MUST NOT** change runtime behavior. Every thrown value produces the same outcome (mapped exception and message, or rethrow of the same reference) before and after.
2. **MUST NOT** modify, add or delete any file under `apps/api/test/` or any `*.spec.ts`/`*.e2e-spec.ts` file.
3. **MUST NOT** change the shared helper's code, signature or exports. Only its comment changes.
4. **MUST NOT** change catalog logic. Comments only, in the three catalog services.
5. **MUST NOT** touch customers, admins, cleaners or teams.
6. **MUST** leave no unused import or constant in `jobs.service.ts`. The `QueryFailedError` import and the local `23505` constant go if unused, so lint and `tsc` stay clean.
7. **MUST** leave the existing jobs and catalog unit and e2e tests passing unchanged.

## 6. Goals and non-goals

**Goals**

- One source for the constraint-scoped unique-violation check wherever the behavior is the same: billing, payments, logistics and now jobs.
- A reader of each catalog copy learns from the code, without reading this spec, why it is not the shared helper.
- The shared helper's comment is accurate again.

**Non-goals**

- Unifying the catalog behavior with the shared helper. That would change observable behavior, or need test or helper changes, and the issue rules it out.
- Deciding whether the catalog `constraint === undefined` fallback, or pricing's code-only check, is desirable.
- Consolidating customers, admins, cleaners or teams.
- Adding test coverage for the shared helper.

**Anti-goals** (would make the slice a failure even if CI passes)

- Any edit to a test file to make it pass.
- A catalog copy forced onto the shared helper, or the shared helper widened to fit catalog.

## 7. Rationale

### 7.1 Approaches considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| A. Replace the jobs copy; keep the catalog copies with explanatory comments; fix the helper comment | Smallest change; no behavior change; leaves three local checks in catalog | **Chosen** (owner-approved) |
| B. Also move catalog onto the shared helper, editing the unit tests to throw `QueryFailedError` or top-level `constraint` | One more site shared, but changes test inputs, and for services and add-ons drops the no-constraint fallback | Rejected: changes behavior and tests, against #225's acceptance criteria |
| C. Widen the shared helper (multi-constraint, "any constraint", plain-object `driverError` unwrap) so catalog fits | Could absorb catalog, but changes a helper billing, payments and logistics rely on, and needs new tests | Rejected: out of scope; changes a shared contract |

### 7.2 Why the jobs swap is behavior-preserving

The deleted copy and the shared helper are textually the same function: same parameters, same `instanceof QueryFailedError` branch, same `driverError` cast, same `'23505'` literal, same `&&` comparison. The only difference is where the module lives. The call site passes the same `JOB_BOOKING_UNIQUE_CONSTRAINT`.

### 7.3 Uncertainties (not resolved here)

- **U1 [assumption]:** whether the catalog differences are intended. The `undefined` constraint fallback is documented as intentional in the code comments ("with no constraint name available, fall back to the code alone"). The plain-object `driverError` read looks like a test-shape convenience. This spec preserves both and decides neither (§6).
- **U2 [assumption]:** in production, whether the pricing save can raise a unique violation on an index other than the two open-interval indexes. The legacy `uq_pricing_rule_active_service` still exists in the migrations. Either way the code-only check stays, so the answer does not affect this slice.
- **U3 [confirmed absent, not addressed]:** the shared helper has no direct unit test. The jobs and billing/payments/logistics suites cover it indirectly. A dedicated test is out of scope by owner decision.

## 8. Required evidence (for M6/M7)

- **E1:** before and after, `pnpm --filter api exec tsc --noEmit` and `pnpm --filter api run lint` pass.
- **E2:** the jobs and catalog unit suites pass unchanged (`jobs.service.spec.ts`, `jobs.module.di.spec.ts`, `services.service.spec.ts`, `add-ons.service.spec.ts`, `pricing-rules.service.spec.ts`), and so does the full `api` unit suite.
- **E3:** the jobs and catalog e2e suites pass unchanged, at least `jobs.e2e-spec.ts`, `jobs.service.e2e-spec.ts`, `jobs-checklists.tenant-isolation.e2e-spec.ts` and `catalog.tenant-isolation.e2e-spec.ts`. Where the plan requires it, the full `api` e2e suite passes too.
- **E4:** `git diff --name-only main...HEAD` lists no test file. Under `apps/api/src/` it lists only the five files in §2.
- **E5:** `grep -n "23505\|QueryFailedError" jobs.service.ts` shows no local constant, copy or unused import.

## 9. Acceptance criteria for this specification

This specification may move from Draft to Accepted when M3 finds that:

1. It identifies every jobs and catalog copy named in #225, with file and line locations matching `main` at `1252824`.
2. It shows that the jobs copy is behavior-identical to the shared helper, and that each of the three catalog copies is not, with a concrete input on which the outcome would differ.
3. Its invariants make "no behavior change" and "no test change" checkable (§5, §8).
4. It keeps customers, admins, cleaners and teams, shared-helper changes and new tests out of scope.
5. It marks facts as confirmed or assumed, and lists its open uncertainties (§7.3) without resolving them silently.
6. M4 can plan from it without inventing normative behavior.
