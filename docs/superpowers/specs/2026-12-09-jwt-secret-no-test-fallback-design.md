# JWT Secret Without a Test Fallback — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** (revision 2), 2026-12-09 (M3 round 2, with the owner's §10 Q1 answer). |
| M3 decision | **Accepted** — 2026-12-09. The fresh independent reviewer's round 2 decision was "Accepted pending the owner's §10 Q1 answer" (round 2, 2026-12-09, fresh independent reviewer, no blocking findings). The reviewer found either Q1 option design-neutral. Recording the answer in §10, non-goal 4 and §2 is wording, and no further M3 round is needed. The owner answered Q1 with option (a) on 2026-12-09, and the answer is recorded in §10, non-goal 4 and §2. M4 hints R2-N1 to R2-N3 are carried in "M3 history". Does not authorise implementation. |
| M3 history | **Round 1** (fresh independent reviewer, 2026-12-09, reviewed revision 1, uncommitted): **Returned for Revision**. Blocking B1: goal 4 and §8 claim out-of-process proof for both constructors, but §4.5 items 2–3 could only observe `TokenService`. Under `AppModule`, `TokenService` fails first, because `JwtStrategy` waits on the database-backed `ADMIN_IDENTITY_LOOKUP`. Non-blocking: N1 (unit dependents list wrong), N2 (child `DB_*` must never fall to the developer-database defaults), N3 (`setupFilesAfterEnv`), N4 (the `.env` bypass also applies to unit tests), N5 (docs and comments that become false), N6 (scope invariant 6), N7 (turbo strict env), all M2 wording; N8 and N9 are M4 hints; N10 needs no change. The reviewer verified the startup experiment: an `AppModule` child from a cwd with no `.env` exits in about 1 s with `TokenService`'s message, before any database activity. **Round 2** (same reviewer, 2026-12-09, reviewed revision 2, uncommitted): **Accepted pending the owner's Q1 answer**, no blocking findings. B1 and N1–N7 confirmed resolved, and N8–N9 correctly placed in §4.6. Child 2a's `TokenService`-first result follows from the dependency structure, not from timing. M4 hints: R2-N1 (state that 2a's ordering is structural; prove "no connection" with a recording listener); R2-N2 (invariant 8 applies to children 2b and 2c too: give them a dead `DB_*` address); R2-N3 (2b and 2c need no `PassportModule`; ts-node children need `TS_NODE_PROJECT=apps/api/tsconfig.json`). R2-N4 needs no change. |
| Revision history | Revision 1: first draft. Revision 2: applies M3 round 1. **B1:** option (a). §4.5 item 2 now requires each class's own message out of process: the real entrypoint for `TokenService`, and a minimal per-class module for `JwtStrategy` (goal 4, §4.5, §8). **N1:** §1.1 unit dependents corrected. **N2:** the child's `DB_*` is always set explicitly (§4.5, invariant 8). **N3:** `setupFilesAfterEnv` (§4.2). **N4:** the `.env` consequence covers both suites (§4.2). **N5:** the stale docs are listed for M9 (§2), and the `.env.example` comment is an owner question (§10 Q1). **N6:** invariant 6 is scoped. **N7:** turbo env note (§4.3). M4 hints N8 and N9 are carried in §4.6. |
| Date | 2026-12-09 |
| Document kind | Architecture RFC (small). It defines when the API may sign and verify session JWTs, and how test runs get a signing secret. |
| Tracking issue | [#262](https://github.com/rexescario-dev/clensy-platform/issues/262) "fix(api): don't fall back to a committed JWT secret when NODE_ENV=test". Found in the M7 re-review of PR #261 (#226). |
| Depends on | No Accepted specification is amended. **Relies upon**, unchanged: the admin foundation's session JWT design ([admin foundation](2026-08-14-admin-foundation-design.md) §4.1, §4.8: `sub`-only payload, cookie transport, `JWT_EXPIRES_IN` default `8h`); the runtime secret configuration of #226 ([API runtime secret configuration](2026-12-09-api-runtime-secret-configuration-design.md): `JWT_SECRET` reaches the container from `apps/api/.env` through `env_file`; its invariant 4 "MUST NOT introduce a fallback or default `JWT_SECRET`, anywhere", which this slice makes true for the code as well); the E2E isolation design ([E2E database isolation](2026-11-06-e2e-database-isolation-dev-owner-design.md): the `setupFiles` / `globalSetup` ordering and the rule that e2e code reads `DB_*` only through the published target). **Constrains** `TokenService`, `JwtStrategy`, the API's Jest configuration (unit and e2e), and one comment in `.github/workflows/ci.yml`. |
| Owner decisions (2026-12-09) | **Approach 1: remove the fallback entirely.** No environment-based exception and no test-process detection in production code. A shared Jest setup generates a cryptographically random secret once per Jest invocation when `JWT_SECRET` is absent or empty, and keeps an explicitly supplied one; every worker in a run sees the same value. No committed fixed test secret, no CI secret, no `.env` change. Out-of-process startup tests for unset and empty `JWT_SECRET` under `NODE_ENV=test`, and a check that the placeholder cannot be used. Keep the three auth unit specs that already supply `'test-secret'`. No unrelated authentication changes. This approval covers implementation and testing, not commits, pushes, PR creation or merging. |
| Slice type | Application code (`apps/api/src/platform/auth/infrastructure/`), test configuration and tests, one CI comment. Under `CLAUDE.md`, M7 needs a fresh independent reviewer (application code and authorization). No live setting outside the repository, so the [configuration-change convention](../../workflows/conventions/configuration-change.md) does not apply. |

## 1. Primary question and thesis

**Question:** Under what conditions may the API sign or verify a session JWT, and where does a test run get its secret?

**Thesis:** Only with a non-empty `JWT_SECRET` from its configuration, under every `NODE_ENV` and every other environment variable. The committed placeholder `test-only-placeholder-secret` is removed from the code, so no configuration can make it a valid key. Test runs get a secret from the test runner instead: a shared Jest global setup generates a random one per invocation when none is supplied. The secret lives in no file and in no CI configuration.

### 1.1 Background (state on `main` at `0adf111`, verified 2026-12-09)

- **The fallback.** `TokenService` (`token.service.ts:8, 35-40`) and `JwtStrategy` (`jwt.strategy.ts:14, 46-54`) each define `TEST_ONLY_FALLBACK_SECRET = 'test-only-placeholder-secret'`. Each throws `JWT_SECRET must be set — platform/auth <TokenService|JwtStrategy> refuses to start without it.` only when `!secret && process.env.NODE_ENV !== 'test'`, then uses `secret ?? TEST_ONLY_FALLBACK_SECRET`. An empty string with `NODE_ENV=test` is kept as the secret (`??` does not replace `''`).
- **`NODE_ENV=test` is reachable outside Jest.** `docker-compose.yml` sets `NODE_ENV: ${NODE_ENV:-development}` for `api`, from the root `.env` or the shell. A host-run `pnpm start` takes whatever the shell exports. Jest itself sets `NODE_ENV=test` when it is unset.
- **Where the secret comes from today.** `ConfigModule.forRoot({ isGlobal: true })` loads `.env` from the working directory and copies a file value into `process.env` only when the key is not already there. Locally, `apps/api/.env` supplies `JWT_SECRET`. In CI, the `api-e2e` and `release-gate` jobs set only `DB_*`, and `ci.yml` says "no secret is needed (tests use the built-in JWT fallback)". So CI e2e signs and verifies with the placeholder today.
- **Who depends on the fallback.** The e2e suites that build `AppModule` (32 files under `apps/api/test/`) in CI. Among unit specs, only `auth.module.composition-root.spec.ts`: M3 ran the whole unit suite from a working directory with no `.env`, no `JWT_SECRET` and `NODE_ENV=production` (equivalent to no fallback), and only that suite failed (3 tests; 90 suites passed). Locally it passes today because Jest workers run with working directory `apps/api`, so its real `ConfigModule.forRoot` reads the developer's `apps/api/.env`. `token.service.spec.ts`, `jwt.strategy.spec.ts` and `auth.guard.spec.ts` already supply `'test-secret'` through a `ConfigService` stub; `admin.resolver.spec.ts` uses `{} as TokenService`.
- **Startup order.** In `AuthModule` (`auth.module.ts`), `TokenService` needs only `JwtService` and `ConfigService`; `JwtStrategy` also needs `ADMIN_IDENTITY_LOOKUP`, which needs the database. Nest builds providers concurrently, and the first rejection ends startup. So an `AppModule` startup with no secret shows `TokenService`'s message only. M3 confirmed this: from a working directory with no `.env`, `main.ts` exited with status 1 in about 1 s with `TokenService`'s message, before any database connection; with today's `NODE_ENV=test` fallback the same command instead retried the database for about 26 s.
- **Database defaults.** `database.module.ts` defaults to `localhost:5432`, database `clensy`: the developer database.
- **The existing missing-secret test** (`token.service.spec.ts`, "throws when JWT_SECRET is unset outside a test environment") sets `NODE_ENV=production`. It does not cover `test`. `JwtStrategy` has no missing-secret test.
- **Jest configuration.** Unit: the `jest` block in `apps/api/package.json` (`rootDir: src`), with no `globalSetup` or `setupFiles`. E2E: `apps/api/test/jest-e2e.json`, with `setupFiles: [setup-e2e-env.ts]`, `globalSetup: global-setup.ts` and `maxWorkers: 1`. Jest is 30.4.2.
- **Jest propagates a `globalSetup` environment change to every worker.** Checked 2026-12-09 with the repository's Jest 30.4.2: a `globalSetup` that sets a variable when it is unset gave the same value in three separate worker processes (same parent, `JEST_WORKER_ID` 1–3). With the variable already exported, every worker saw the exported value.
- **No e2e static guard limits `JWT_SECRET` reads.** `e2e-static-guards.e2e-spec.ts` guards `DB_*` reads and `clensy` fallbacks only.

### 1.2 Goals and non-goals

**Goals**

1. No configuration of the running API, in a container or on the host, signs or verifies a token with a committed constant. The placeholder string no longer appears in `apps/api/src`.
2. A missing or empty `JWT_SECRET` fails at construction of `TokenService` and of `JwtStrategy` with the existing messages, whatever `NODE_ENV` is (`test`, `development`, `production`, unset, or any other value).
3. The unit and e2e suites pass locally and in CI without anyone supplying a real secret, and without a fixed secret in any file or CI configuration.
4. Regression tests prove goals 1 and 2 for separately started processes, not only in-process: the real API entrypoint refuses to start, and each of `TokenService` and `JwtStrategy` is shown failing with its own message (§4.5 item 2).

**Non-goals**

1. Changing the JWT payload, algorithm, expiry, cookie, `AuthGuard`, or the identity re-check in `JwtStrategy.validate`.
2. Validating secret strength, length or entropy beyond "non-empty", or adding a config validation schema.
3. Moving the secret check into a shared helper or a config module, or otherwise refactoring the two constructors beyond the fallback removal.
4. Changing any `.env` file, `docker-compose.yml`, `Dockerfile`, or the `NODE_ENV` defaults. Exception (§10 Q1, option (a)): the comment on `.env.example` lines 7–8 changes to say `JWT_SECRET` is required in all environments, including test. Nothing else in that file changes, and `JWT_SECRET=` stays empty.
5. Adding a secret, variable or step to any CI workflow. The only CI change is the comment in §4.4.
6. Rotating or changing any developer's `JWT_SECRET`.
7. Changing the three auth unit specs that already supply `'test-secret'`, except as §4.5 requires for the missing-secret cases.
8. Changing the E2E isolation rules or the `DB_*` handling in `setup-e2e-env.ts` and `global-setup.ts`.

**Anti-goals** (the change fails even if tests pass)

- Any branch in production code that reads `NODE_ENV`, `JEST_WORKER_ID` or any other variable to decide whether a missing secret is acceptable.
- A fixed test secret committed anywhere, including in Jest configuration or a test helper.
- Different secrets in different workers of one Jest run.

## 2. Scope

**In scope (normative):** `apps/api/src/platform/auth/infrastructure/token.service.ts` and `jwt.strategy.ts`; the API's unit and e2e Jest configuration and one shared setup module both use; the auth unit specs' missing-secret cases; new regression tests (§4.5); the `ci.yml` comment.

**Documentation that becomes false (M9 scope, wording only):**
- `docs/development/testing-and-ci.md:32`: "No `JWT_SECRET` is needed: under Jest (`NODE_ENV=test`) the auth services fall back to a test-only secret." It becomes: no secret is needed, because the Jest global setup generates one per run unless `JWT_SECRET` is exported.
- `docs/architecture/auth-and-tenancy.md:51`: "… refuse to start without it, except in tests." The exception is removed.
- `.env.example:7-8`: "Required outside test environments". Under §10 Q1, option (a), only this comment changes, to say the secret is required in all environments, including test. `JWT_SECRET=` stays empty, and nothing else in the file changes.

**Informative:** `docs/getting-started/local-development.md` already says the API "refuses to start without" `JWT_SECRET`, which becomes true under every `NODE_ENV`.

**Out of scope:** everything in §1.2 Non-goals.

## 3. Terminology

- **Explicitly supplied secret:** a non-empty `JWT_SECRET` in the environment of the process that runs Jest (exported in the shell or set by CI) when Jest starts.
- **Run secret:** the value every test process of one Jest invocation sees as `JWT_SECRET`: the explicitly supplied secret, otherwise one generated by the shared setup.
- **Out-of-process startup:** the API's startup code, run in a child process that Jest did not create as a worker (no `JEST_WORKER_ID`), with an environment the test sets.

## 4. Design

### 4.1 Production code

In both `TokenService` and `JwtStrategy`:

- Delete `TEST_ONLY_FALLBACK_SECRET` and its comment.
- Throw the existing message when `ConfigService.get('JWT_SECRET')` is `undefined`, `null` or the empty string. There is no condition on `NODE_ENV` or any other variable.
- Use the configured value directly (`this.secret = secret`; `secretOrKey: secret`), typed as a `string` once the check has passed.
- Update the comments that describe a test exception so they describe the unconditional rule.

The messages stay byte-for-byte the same, so the troubleshooting entry in `local-development.md` and any log search keep working.

Whitespace-only values: today a value such as `' '` passes the `!secret` check. This slice keeps that unchanged (non-goal 2). M4 MUST NOT add trimming.

### 4.2 Shared Jest setup

- One module, used by both Jest configurations, ensures a run secret before any test file or worker starts:
  - when `process.env.JWT_SECRET` is undefined or empty, it sets it to a value from Node's `crypto` CSPRNG (`crypto.randomBytes`, at least 32 bytes, encoded as hex or base64url);
  - otherwise it leaves it unchanged.
- It runs from Jest `globalSetup`, once per invocation, in the parent process, so every worker inherits the same value (§1.1, verified). It MUST NOT run from `setupFiles`, `setupFilesAfterEnv` or a test file, which run per worker or per file.
- Unit: the API's unit Jest configuration gains a `globalSetup` that calls it.
- E2E: `apps/api/test/global-setup.ts` calls it as well. Its order relative to the existing target resolution and provisioning does not matter for correctness; M4 chooses it, and MUST NOT change the `DB_*` handling (non-goal 8).
- The module never prints, logs or writes the secret, and Jest output never contains it.

Consequence, accepted: the run secret is in `process.env` before `ConfigModule.forRoot` loads `apps/api/.env` (Jest workers run with working directory `apps/api`), and `ConfigModule` never overrides a key already in `process.env`. So neither the unit suite nor e2e uses the developer's `apps/api/.env` `JWT_SECRET` any more, unless it is exported in the shell. Tests do not depend on a developer's real secret.

### 4.3 Test-run behaviour

| Jest started with | Run secret |
| --- | --- |
| `JWT_SECRET` unset | Generated, one value for every worker of that run |
| `JWT_SECRET=''` | Generated, as above |
| `JWT_SECRET=<value>` | `<value>`, unchanged |

Two separate invocations generate different secrets. No test may depend on the value. "Exported" means in the environment of the Jest process: `pnpm --filter api test` passes an exported `JWT_SECRET` through, but the root `pnpm test` runs through turbo, whose strict environment mode may not, in which case the run secret is generated. Either is correct.

### 4.4 CI

`.github/workflows/ci.yml`: the `release-gate` comment "no secret is needed (tests use the built-in JWT fallback)" becomes accurate again, for example "no secret is needed (the Jest global setup generates one per run)". No job gains a secret, variable or step. Both `API e2e` and `Release gate` MUST pass on the slice's pull request.

### 4.5 Tests

1. **Constructor cases (unit).** For both `TokenService` and `JwtStrategy`, with a `ConfigService` stub: construction throws the existing message for `JWT_SECRET` unset and empty, under each of `NODE_ENV` = `test`, `development`, `production` and unset; and succeeds with a non-empty secret. The existing `token.service.spec.ts` case is renamed or extended to match, keeping its `'test-secret'` cases.
2. **Out-of-process startup, unset.** Each of the following runs as a child process with `NODE_ENV=test`, no `JWT_SECRET` and no `JEST_WORKER_ID`. Each exits with a non-zero status, and its output contains that class's **full** message:
   - a. **The real API entrypoint** (`src/main.ts`, building `AppModule`): `JWT_SECRET must be set — platform/auth TokenService refuses to start without it.`
   - b. **A minimal module with `TokenService`**, the real `ConfigModule` and `JwtModule`: the `TokenService` message.
   - c. **A minimal module with `JwtStrategy`**, the real `ConfigModule` and a stub `ADMIN_IDENTITY_LOOKUP` that needs no database: `JWT_SECRET must be set — platform/auth JwtStrategy refuses to start without it.`

   For every child:
   - It MUST NOT be able to read any `.env` file containing `JWT_SECRET` (for example, its working directory has no `.env`), and MUST NOT read the developer's real `apps/api/.env`.
   - Its environment is built explicitly, not by spreading the test process's environment, which carries the run secret and `JEST_WORKER_ID`.
   - Its `DB_*` values are always set explicitly, never left to the defaults in `database.module.ts`: either the E2E target under the E2E isolation rules, or an address where no database listens. Item 2a MUST also show that no database connection was made, or that only the E2E target could have been reached.
   - The assertion is on the class's full message, so a failure for any other reason (a database error, a missing build, the other class failing) fails the test.
3. **Out-of-process startup, empty.** As item 2 (all of a, b and c), with `JWT_SECRET=''`.
4. **Placeholder cannot be used.**
   - a. A check that `test-only-placeholder-secret` does not occur in any file under `apps/api/src`. The search string is assembled from fragments, so the test file itself does not match a repository search for it.
   - b. Behavioural: against an API instance built with the run secret, a session cookie whose JWT is signed with `test-only-placeholder-secret` for an existing active admin is rejected (`401` / unauthenticated). This shows that a token forged with the published string is not accepted.
5. **Run secret shared and non-committed.** A test proves that the shared setup generates a non-empty value when `JWT_SECRET` is unset or empty and keeps an explicit one. Whether the "same value in every worker" property is shown by an automated test or by recorded M6 evidence (a run with several workers) is M4's choice; either way, M6 records the evidence.

Where items 2 and 3 run (unit or e2e suite), and how the children start (`ts-node` or a minimal script), is left to M4, under the constraints in item 2. The classes under test are the real `TokenService` and `JwtStrategy`, reading `JWT_SECRET` through the real `ConfigModule`; only the identity lookup may be stubbed.

### 4.6 Hints for M4 (from M3 round 1; not normative)

- `dist/` is not built in CI (`api-e2e` runs only `build:graphiql`), so children should start through `ts-node` (transpile-only startup took about 1 s in M3's experiment) rather than `dist/main.js`.
- Keep the shared setup module outside `src/`, so it is not in `dist` or coverage.
- The unit `globalSetup` MUST NOT import `apps/api/test/global-setup.ts`. That would provision a database and break the static guard that only the two known entrypoints reach `provision-test-database.ts`.
- Item 5's test can call the setup function with an injected environment object, rather than changing the real `process.env`.

## 5. Invariants

1. **MUST NOT:** any code under `apps/api/src` contains a default, fallback or placeholder JWT secret, or a condition that lets the API run without a non-empty configured `JWT_SECRET`.
2. **MUST:** `TokenService` and `JwtStrategy` throw their existing messages for an unset or empty `JWT_SECRET` under every `NODE_ENV`.
3. **MUST NOT:** commit a fixed JWT secret in any test file, helper, Jest configuration, CI workflow or `.env*` file.
4. **MUST:** the generated run secret comes from a CSPRNG, is generated at most once per Jest invocation, and is the same in every worker of that invocation.
5. **MUST:** an explicitly supplied non-empty `JWT_SECRET` is used unchanged.
6. **MUST NOT:** the shared setup module and this slice's new tests print, log or write the run secret, and no test asserts on or snapshots its value. Existing tests that pass their environment to child processes are unchanged.
7. **MUST NOT:** change the JWT payload, signing options, cookie handling or the E2E isolation behaviour.
8. **MUST:** every child process this slice's tests start has its `DB_*` set explicitly, to the E2E target or to an address where no database listens, never to the defaults that name the developer database.

## 6. Rationale

- **Removal, not a better gate (owner decision, approach 1).** Gating on `JEST_WORKER_ID` instead of `NODE_ENV` would leave the published constant in production code, behind another variable any process can set. Only removal satisfies goal 1. The cost is that test runs need a secret from elsewhere, which §4.2 supplies.
- **Random per run, from `globalSetup`.** A random value means nothing to publish or leak. `globalSetup` runs once in the parent before workers start, so the value is shared, which matters because a token issued in one module instance must verify in another within the same process, and a value per worker would make any cross-worker assumption flaky. `setupFiles` would run once per test file, so a module re-generating there could differ between files of one worker.
- **Keep an explicit secret.** It lets a developer or CI reproduce a run with a chosen value, and it matches how `ConfigModule` treats the process environment as authoritative.
- **Empty treated like unset.** The API rejects an empty secret, so a test run with `JWT_SECRET=''` would otherwise fail every suite for a reason unrelated to the test.
- **Out-of-process tests.** The original defect was environment-dependent behaviour that in-process unit tests with Jest's own `NODE_ENV=test` cannot see without overriding globals. A child process without `JEST_WORKER_ID` reproduces the real failure mode: a non-Jest process with `NODE_ENV=test`.

## 7. Acceptance criteria for this specification

This specification may move from Draft to Accepted after M3 when:

- the thesis, goals, non-goals and anti-goals match the owner's approach 1 decision and the issue's acceptance list;
- §4.2's `globalSetup` mechanism and its stated consequence for `apps/api/.env` are accepted;
- §4.5's test obligations are specific enough that M4 need not invent semantics, and the constraints on the out-of-process entrypoint are accepted;
- the invariants are consistent with #226's invariant 4 and the E2E isolation design;
- the owner has decided §10 Q1 (decided 2026-12-09: option (a)).

## 8. Product acceptance (traceability to #262)

| #262 acceptance | Covered by |
| --- | --- |
| No configuration of the running API signs or verifies tokens with a committed constant | Goal 1; §4.1; invariant 1; §4.5 items 2–4 |
| A missing or empty `JWT_SECRET` fails at startup with the existing message, whatever `NODE_ENV` is | Goal 2; §4.1; invariant 2; §4.5 item 1 (every `NODE_ENV`, both classes, in process) and items 2–3 (`NODE_ENV=test` out of process: the real entrypoint, plus each class's own message) |
| The existing unit and e2e suites still pass without needing a real secret | Goal 3; §4.2–§4.4; invariants 3–5 |

## 9. Deferrals

- A config validation schema for the API (strength, length, other required keys).
- One shared helper for the duplicated secret check in the two constructors.
- Other `NODE_ENV`-keyed behaviour in the API (`main.ts`, GraphiQL, Swagger); this slice changes none of it.

## 10. Owner questions

- **Q1. `.env.example` comment.** Lines 7–8 say `JWT_SECRET` is "Required outside test environments", which becomes false. You said "Do not modify `.env` files". #226 allowed a comment-only `.env.example` fix when a sentence became false. Options:
  - (a) Allow a comment-only fix to "Required — TokenService/JwtStrategy refuse to start without it, in every environment", with the `JWT_SECRET=` value left empty. **Recommended.**
  - (b) Leave `.env.example` untouched and record the stale comment as a follow-up.

  **Owner decision (2026-12-09): option (a).** Change only the comment on lines 7–8, to say `JWT_SECRET` is required in all environments, including test. Keep `JWT_SECRET=` empty, and make no other change to the file.
