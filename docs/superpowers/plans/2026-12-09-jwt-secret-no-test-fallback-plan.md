# JWT Secret Without a Test Fallback Implementation Plan

> **For agentic workers:** execute task by task, in order. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** (revision 2), 2026-12-09 (M5 round 2) |
| M5 decision | **Accepted** — 2026-12-09, by the fresh independent reviewer's round 2 decision (no blocking findings). The owner asked for M5 to be run (2026-12-09). The round 2 wording notes R2-N1 and R2-N2 are applied in revision 2 (the `seedOwner` counts in Task 4 Step 1 and Risks; the TDD map row for items 2–3). M6 implements Tasks 0–6 as written. The Accepted spec governs product semantics; this plan governs sequencing. |
| M5 history | **Round 1** (fresh independent reviewer, 2026-12-09, reviewed revision 1, uncommitted): **Returned for Revision**. **P1 (TDD reason):** with the fallback, `JwtStrategy` with `JWT_SECRET=''` under `NODE_ENV=test` already throws passport-jwt's `TypeError: JwtStrategy requires a secret or key`, so its unit case and child 2c/empty fail on the message assertion, not by "no throw" or "exit 0". Fixed in the TDD map, the C1 break and Task 2 Step 4. **P2 (evidence):** one probe file runs in one worker, so it cannot show two PIDs. Fixed: Task 1 Step 5 uses four named probe files. **P3 (executability):** `admin-foundation.e2e-spec.ts` takes no admin lock and does no owner cleanup. Fixed: Task 4 follows the `seedOwner` precedent (random email, no lock, owner left in place); Risks corrected. Non-blocking notes applied: N1 (Jest per-test timeout 90 s; 2a's real failing-first behaviour), N2 (eslint without `--fix`, plus `tsc --noEmit`), N3 (`record-key-order`), N4 (`delete` an originally-undefined `NODE_ENV`), N5 (`printf '%s'` for hashing), N6 (inventory rows). N7 needs no change. **Round 2** (same reviewer, 2026-12-09, reviewed revision 2, uncommitted): **Accepted**, no blocking findings. P1–P3 and N1–N6 confirmed resolved. P2 was re-run by experiment in a scratch copy, with the planned unit `globalSetup` and four probe files: 4 distinct PIDs and 1 distinct hash on a first run, on a cached repeat, and with an exported value whose hash matched `printf '%s'`. Notes: R2-N1 (`seedOwner` is called by 11 suites, not 12) and R2-N2 (the TDD map row for items 2–3 should match Task 2 Step 4), both applied as wording; R2-N3 (M6 hint: keep each probe's wait at 1 s or more, so cached timings do not make Jest run them in band); R2-N4 needs no change. |
| Revision history | Revision 1: first draft. Revision 2: applies M5 round 1 (see "M5 history"). |
| Date | 2026-12-09 |
| Tracking issue | [#262](https://github.com/rexescario-dev/clensy-platform/issues/262) |
| Branch | `fix/262-jwt-secret-no-test-fallback`, from `origin/main` at `0adf111`. Worktree: `.worktrees/fix-262-jwt-secret`. The spec is committed at `479dc3e`. No push without owner approval. |
| Scope | `apps/api/src/platform/auth/infrastructure/{token.service,jwt.strategy}.ts`; `apps/api/src/platform/auth/tests/{token.service,jwt.strategy}.spec.ts`; new `apps/api/src/platform/auth/tests/jwt-run-secret.spec.ts`; the `jest` block of `apps/api/package.json`; new `apps/api/test/support/jwt-run-secret.ts`, `apps/api/test/unit-global-setup.ts`, `apps/api/test/support/jwt-secret-probe.ts`; `apps/api/test/global-setup.ts`; new `apps/api/test/jwt-secret-startup.e2e-spec.ts` and `apps/api/test/jwt-placeholder-secret.e2e-spec.ts`; one comment in `.github/workflows/ci.yml`; the comment on `.env.example` lines 7–8; this plan. Documentation (`docs/development/testing-and-ci.md`, `docs/architecture/auth-and-tenancy.md`) is M9 (spec §2). |
| Implements (Accepted) | [JWT Secret Without a Test Fallback — Design](../specs/2026-12-09-jwt-secret-no-test-fallback-design.md), Status **Accepted** (revision 2, M3 round 2 plus the owner's Q1 answer, 2026-12-09, commit `479dc3e`). |
| Relies on (Accepted) | The [E2E database isolation](../specs/2026-11-06-e2e-database-isolation-dev-owner-design.md) design (the `setupFiles`/`globalSetup` contract, the E2E target, the DataSource guard), unchanged. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. File names, the probe script, the sentinel values, test names and task order are planning decisions, not product semantics. |
| M7 reviewer | Application code and authorization change: under `CLAUDE.md`, M7 needs a **fresh independent reviewer** on the most capable model, given the Accepted spec, this Accepted plan and the branch diff. |

## Goal

Implement spec §4: remove the committed fallback secret from `TokenService` and `JwtStrategy` (§4.1); give every Jest run one CSPRNG secret from `globalSetup` (§4.2, §4.3); correct the CI and `.env.example` comments (§4.4, §10 Q1); and add the regression tests in §4.5 items 1–5.

## Global Constraints (from the spec)

- SHALL NOT leave any default, fallback or placeholder JWT secret, or any `NODE_ENV`/`JEST_WORKER_ID`/other-variable condition, in `apps/api/src` (invariant 1, anti-goals).
- SHALL keep both error messages byte-for-byte (§4.1). SHALL NOT trim the secret (§4.1, non-goal 2).
- SHALL NOT commit a fixed JWT secret anywhere (invariant 3). Tests that need a known key for signing use the run secret from `process.env.JWT_SECRET`, or a value generated in the test with `crypto.randomBytes`. The only literal secrets that stay are the existing `'test-secret'` stubs in the three auth unit specs (non-goal 7; the owner's "preserve" decision).
- SHALL generate the run secret only in `globalSetup` (invariant 4), and keep an explicitly supplied non-empty value (invariant 5).
- SHALL NOT print, log or write the run secret from the setup module or the new tests, and no test asserts on or snapshots its value (invariant 6). Evidence records hashes or counts only.
- Every child process the new tests start: its environment is built explicitly (no `...process.env`), its working directory is a fresh temporary directory with no `.env`, and its `DB_*` points at a counting listener, never at the defaults (§4.5 item 2, invariant 8).
- SHALL NOT change `setup-e2e-env.ts`, the `DB_*` handling in `global-setup.ts`, the DataSource guard, `docker-compose.yml`, `Dockerfile`, any real `.env` file, or any CI job's steps or variables (non-goals 4, 5, 8).
- `.env.example`: only the comment on lines 7–8 changes, to say `JWT_SECRET` is required in all environments, including test. `JWT_SECRET=` stays empty (§10 Q1, option (a)).

## Shared definitions

- `W` = `/home/rex/Project/clensy-platform/.worktrees/fix-262-jwt-secret`; `API` = `$W/apps/api`.
- `EV` = `$W/.superpowers/sdd/2026-12-09-jwt-secret-no-test-fallback-plan/evidence/` (git-ignored; archived at closeout).
- **Test shell.** Every test command runs in a shell where:
  - `unset JWT_SECRET` has run, unless a step says otherwise;
  - the e2e connection values are exported from the main checkout's `apps/api/.env`, for `DB_HOST`, `DB_PORT`, `DB_USERNAME` and `DB_PASSWORD` only, never `DB_NAME` or `JWT_SECRET`: `eval "$(grep -E '^DB_(HOST|PORT|USERNAME|PASSWORD)=' /home/rex/Project/clensy-platform/apps/api/.env | sed 's/^/export /')"`;
  - nothing is echoed. The worktree has no `apps/api/.env`, so, as in CI, nothing supplies `JWT_SECRET` except the Jest setup.
- **Hash-only recording.** Where a step records a secret's identity, it records `sha256sum` of the value, never the value. In the shell, hash with `printf '%s' "$value" | sha256sum` (no trailing newline), so the hash matches Node's sha256 of the string.

## Review Focus

1. No secret literal and no environment exception left in `src`, in either class.
2. The run secret is created once, in `globalSetup`, and is shared by every worker.
3. Child processes cannot reach a developer database or a developer `.env`.
4. Each failing-first step really fails before its fix, and the characterization break really breaks.

## TDD map

| Spec item | Test | Kind |
| --- | --- | --- |
| §4.5 item 5 (run secret) | `src/platform/auth/tests/jwt-run-secret.spec.ts` | Failing-first: the module does not exist |
| §4.5 item 1 (constructors, every `NODE_ENV`, unset and empty) | `token.service.spec.ts`, `jwt.strategy.spec.ts` | Failing-first for `NODE_ENV=test`: `TokenService` unset and empty, and `JwtStrategy` unset, do not throw today; `JwtStrategy` empty already throws, but passport-jwt's `TypeError: JwtStrategy requires a secret or key`, not the class's message, so it fails on the message assertion. The `development`, `production` and unset-`NODE_ENV` throw cases already pass: they are **characterization tests**, group C1 |
| §4.5 item 1 (succeeds with a non-empty secret) | same files | **Characterization**, group C2 |
| §4.5 items 2–3 (out of process, children a–c, unset and empty) | `test/jwt-secret-startup.e2e-spec.ts` | Failing-first: with the fallback, 2b (unset, empty) and 2c (unset) exit 0; 2c (empty) exits 1 with passport-jwt's `TypeError`, not the class's message; 2a exits 1 after about 28 s with database connections counted and no message |
| §4.5 item 4a (placeholder absent from `src`) | `test/jwt-secret-startup.e2e-spec.ts` (static block) | Failing-first: the string is in two files |
| §4.5 item 4b (forged placeholder cookie rejected) | `test/jwt-placeholder-secret.e2e-spec.ts` | **Characterization**, group C3 (passes before the fix, because Task 1 already provides a run secret) |

**Characterization breaks.** Each is made outside the committed change, run, recorded in `$EV`, and reverted. None is committed.

- **C1:** the constructors accept a missing or empty secret under every `NODE_ENV`. Expected to fail: every unset/empty throw case in both specs. For `JwtStrategy` with an empty secret, "accepting" still ends in passport-jwt's `TypeError`; the case fails on the message assertion.
- **C2:** the constructors reject a non-empty secret. Expected to fail: every "succeeds with a non-empty secret" case, plus the existing `'test-secret'` cases.
- **C3:** the API verifies session JWTs with the placeholder. The run-time form of this break: run the 4b suite with `JWT_SECRET` exported as the placeholder string (assembled in the shell, not typed into any file). Expected to fail: the "forged cookie is rejected" case. Its positive control still passes.

## Tasks

### Task 0: Prepare the worktree and commit the plan (type: code — environment setup)

- [ ] **Step 1.** In `$W`: `pnpm install --frozen-lockfile`, then `pnpm --filter api build:graphiql`. Expected: exit 0 for both.
- [ ] **Step 2. Baseline, in the test shell.**
  - `pnpm --filter api exec eslint "{src,test}/**/*.ts"` (no `--fix`; `pnpm --filter api lint` runs `--fix` and can rewrite files).
  - `pnpm --filter api exec tsc --noEmit` (the CI Lint job runs it; it type-checks `test/`, which ts-node only transpiles).
  - `pnpm --filter api test`.
  - `pnpm --filter api test:e2e`.

  Record the suite and test counts in `$EV/baseline.txt`. Expected: lint and unit pass. In this worktree (no `apps/api/.env`, no exported secret), the e2e suites pass only because of the fallback (spec §1.1), which is the CI situation.
- [ ] **Step 3.** Commit this plan once it is Accepted (`docs(262): add the Accepted implementation plan`).

### Task 1: Shared run secret in `globalSetup` (type: code; failing-first) — spec §4.2, §4.3, §4.5 item 5, invariants 3–6

- [ ] **Step 1. Failing test.** Create `src/platform/auth/tests/jwt-run-secret.spec.ts`, importing `ensureJwtRunSecret` from `../../../../test/support/jwt-run-secret`. The function takes an environment object (default `process.env`) and changes only that object. Cases, each on a fresh plain object, never on the real `process.env`:
  - `JWT_SECRET` absent: afterwards it is a non-empty string of at least 43 characters (32 bytes as base64url) or 64 (hex);
  - `JWT_SECRET: ''`: as above;
  - `JWT_SECRET: <value generated in the test with randomBytes>`: unchanged;
  - two calls on two fresh objects give different values;
  - no other key is added or changed.

  Assertions compare values with each other or check length and character set. No value is printed or snapshotted. Run: `pnpm --filter api test -- jwt-run-secret`. Expected: **FAIL** (module not found). Save the output to `$EV/t1-fail.txt`.
- [ ] **Step 2. Implement** `test/support/jwt-run-secret.ts`: `export function ensureJwtRunSecret(env: NodeJS.ProcessEnv = process.env): void`. It sets `env.JWT_SECRET = randomBytes(32).toString('base64url')` when the value is `undefined` or `''`. No logging.
- [ ] **Step 3. Wire it.**
  - Create `test/unit-global-setup.ts`: `export default function unitGlobalSetup(): void { ensureJwtRunSecret(); }`. It MUST NOT import `global-setup.ts` or anything under `support/provision-*` (spec §4.6).
  - Add `"globalSetup": "<rootDir>/../test/unit-global-setup.ts"` to the `jest` block of `apps/api/package.json`.
  - In `test/global-setup.ts`, call `ensureJwtRunSecret()` as the first statement of `globalSetup()`, leaving the existing lines, and `provisionTestDatabase(target)` with its single argument, unchanged.
- [ ] **Step 4. Passing.** Run `pnpm --filter api test -- jwt-run-secret`: PASS. Then the full unit suite and `pnpm --filter api test:e2e`, in the test shell. Expected: the same counts as the baseline, plus the new suite. Save the outputs to `$EV/t1-pass-*.txt`.
- [ ] **Step 5. Worker-sharing evidence** (spec §4.5 item 5: recorded M6 evidence). Outside the commit, add four temporary probe specs, `src/zz-run-secret-probe-{1,2,3,4}.spec.ts`. Each waits at least 1 s (shorter waits let cached timings run them in band, M5 R2-N3), then appends `JEST_WORKER_ID`, `process.pid` and the sha256 hex of `JWT_SECRET` to `$EV/t1-workers.raw`.
  - Run only them: `pnpm --filter api test -- --maxWorkers=4 zz-run-secret-probe`.
  - Record in `$EV/t1-workers.txt` the number of distinct PIDs (expected ≥ 2) and of distinct hashes (expected exactly 1).
  - Repeat once with `JWT_SECRET` exported as a value generated in the shell. Expected: exactly 1 distinct hash, equal to `printf '%s' "$value" | sha256sum`.
  - Delete all four probe files and `unset JWT_SECRET`. `git status --porcelain` shows no probe file.
- [ ] **Step 6. Commit:** `test(262): generate one JWT run secret per Jest invocation`.

### Task 2: Regression tests, failing-first (type: code) — spec §4.5 items 1–4a, invariants 2, 8

- [ ] **Step 1. Constructor cases (item 1).** In `token.service.spec.ts` and `jwt.strategy.spec.ts`, add a table-driven `describe` over `NODE_ENV` ∈ {`test`, `development`, `production`, unset} × `JWT_SECRET` ∈ {unset, `''`}. Each case expects construction to reject with that class's full message.
  - `NODE_ENV` is set and restored in `try/finally`. Restoring an original `undefined` MUST `delete` the key: assigning `undefined` sets the string `'undefined'`, a flaw in the existing `token.service.spec.ts` pattern. The unset case deletes the key.
  - Object literals with four or more keys follow the `contextforge/record-key-order` lint rule (this includes the child `env` objects in Step 3).
  - Add a "succeeds with a non-empty secret under each `NODE_ENV`" case, using a value generated with `randomBytes` in the test.
  - `JwtStrategy` is built with a stub `ADMIN_IDENTITY_LOOKUP`, as `jwt.strategy.spec.ts` already does.
  - Fold the existing "throws when JWT_SECRET is unset outside a test environment" case into the table. Keep the `'test-secret'` cases unchanged.
- [ ] **Step 2. Probe script for children 2b and 2c.** Create `test/support/jwt-secret-probe.ts`. It reads `process.argv[2]` ∈ {`token-service`, `jwt-strategy`}, then:
  - for `token-service`: `NestFactory.createApplicationContext` of a module importing `ConfigModule.forRoot({ isGlobal: true })` and `JwtModule.register({})`, providing the real `TokenService`;
  - for `jwt-strategy`: the same, providing the real `JwtStrategy` plus `{ provide: ADMIN_IDENTITY_LOOKUP, useValue: { findActiveAdminById: async () => null } }`;
  - on success, closes the context and exits 0; on a startup error, lets Nest report it and exits non-zero.

  It imports no database or TypeORM module and no `PassportModule` (spec R2-N3).
- [ ] **Step 3. Out-of-process suite (items 2–3).** Create `test/jwt-secret-startup.e2e-spec.ts`.
  - **Listener.** One `startCountingListener()` for the whole file (`support/counting-listener.ts`).
  - **Spawning.** A helper spawns `process.execPath` with `-r <API>/node_modules/ts-node/register -r <API>/node_modules/tsconfig-paths/register <entry> [arg]`, through `support/run-child.ts`'s `runChild(command, args, env, 60_000, { cwd })`. Every case sets a Jest per-test timeout of 90 s (above the child's 60 s; `jest-e2e.json` has no `testTimeout`, so the default 5 s would otherwise apply), as `seed-dev-owner-cli.e2e-spec.ts` does.
    - Working directory: a fresh `mkdtemp` directory with no `.env`, removed afterwards.
    - Environment, built explicitly with no spread: `PATH`, `HOME`, `NODE_ENV=test`, `TS_NODE_PROJECT=<API>/tsconfig.json`, `TS_NODE_TRANSPILE_ONLY=true`, `DB_HOST=127.0.0.1`, `DB_PORT=<listener port>`, `DB_USERNAME`/`DB_PASSWORD`/`DB_NAME` set to sentinels (for example `jwt_startup_sentinel`), and, for the "empty" cases only, `JWT_SECRET=''`.
    - No `JEST_WORKER_ID`.
  - **Cases.** `it.each` over {unset, empty} × {2a `src/main.ts`, 2b probe `token-service`, 2c probe `jwt-strategy`}. Each asserts:
    - a non-zero exit status, with no timeout;
    - the output contains the class's full message: `TokenService`'s for 2a and 2b, `JwtStrategy`'s for 2c;
    - for 2a: the listener's accepted-connection count did not increase during the run.

    2a's `TokenService`-first result is structural: `JwtStrategy` waits on the database-backed `ADMIN_IDENTITY_LOOKUP`, and `TokenService` does not (spec §1.1 "Startup order", R2-N1). The test asserts it and does not depend on timing.
  - **Static block (item 4a).** Walk `apps/api/src` recursively and assert that no file contains the placeholder. The string is assembled from fragments (`['test', 'only', 'placeholder', 'secret'].join('-')`), so this test file does not match a search for it.
  - **Leak check (invariant 6).** Assert that no child's output contains the current `process.env.JWT_SECRET` value. The value is compared, never printed.
- [ ] **Step 4. Run failing-first,** before any `src` change, in the test shell.
  - `pnpm --filter api test -- token.service jwt.strategy`. Expected: **FAIL** for every `NODE_ENV=test` unset/empty case. `TokenService` unset and empty, and `JwtStrategy` unset, fail because nothing is thrown. `JwtStrategy` empty fails because the error is passport-jwt's `TypeError: JwtStrategy requires a secret or key`, not the class's message. The `development`/`production`/unset-`NODE_ENV` cases pass (group C1).
  - `pnpm --filter api test:e2e -- jwt-secret-startup`. Expected: **FAIL**.
    - 2b (unset, empty) and 2c (unset) exit 0.
    - 2c (empty) exits 1 with passport-jwt's `TypeError`, not the class's message.
    - 2a (unset, empty) exits 1 after about 28 s, with connections counted by the listener (TypeORM retries) and without the message.
    - The static block fails, naming both files.

  Save to `$EV/t2-fail-*.txt`.
- [ ] **Step 5. Characterization breaks C1 and C2** (outside the commit, in the working tree, reverted with `git checkout -- <file>` and checked with `git diff --quiet`).
  - C1: make both constructors accept a missing or empty secret under every `NODE_ENV`.
  - C2: make both constructors reject every secret.

  Run the two unit specs under each break. Expected: the C1 and C2 cases named in the TDD map fail. Save to `$EV/c1.txt` and `$EV/c2.txt`.
- [ ] **Step 6. Commit the failing tests?** No. Task 2's tests are committed together with Task 3's fix, so that every commit on the branch keeps the suites green. The failing-first runs are the evidence.

### Task 3: Remove the fallback (type: code) — spec §4.1, invariants 1–2

- [ ] **Step 1.** In `token.service.ts` and `jwt.strategy.ts`:
  - delete `TEST_ONLY_FALLBACK_SECRET` and its comment;
  - change the condition to `if (!secret)` (no `NODE_ENV`), keeping each message byte-for-byte;
  - assign the narrowed `string` (`this.secret = secret;` / `secretOrKey: secret`);
  - reword the comments that mention a test exception, so they state the unconditional rule and say that test runs get their secret from the Jest global setup.
- [ ] **Step 2. Passing.** In the test shell:
  - `pnpm --filter api test -- token.service jwt.strategy jwt-run-secret`: PASS;
  - `pnpm --filter api test:e2e -- jwt-secret-startup`: PASS, with 2a's listener count unchanged;
  - `grep -rn "$(printf '%s-%s-%s-%s' test only placeholder secret)" apps/api/src`: no output.

  Save to `$EV/t3-pass-*.txt`.
- [ ] **Step 3.** Full unit suite and full e2e in the test shell: PASS, with counts recorded. This shows the suites need no real secret (goal 3).
- [ ] **Step 4. Commit** the Task 2 tests and the Task 3 fix: `fix(262): require JWT_SECRET under every NODE_ENV; remove the committed fallback`.

### Task 4: Placeholder cannot be used (type: code; characterization) — spec §4.5 item 4b

- [ ] **Step 1.** Create `test/jwt-placeholder-secret.e2e-spec.ts`.
  - **Bootstrap.** Mirror `admin-foundation.e2e-spec.ts`: `Test.createTestingModule({ imports: [AppModule] })`, `cookieParser()`, `applyPlatformPipes`, `app.init()`.
  - **Seeding.** Seed one active owner with `seedOwner(adminUserRepository)` from `helpers/seed-owner.ts`, following the precedent of `admin-foundation.e2e-spec.ts` and the other 10 suites that call `seedOwner`: a random email, no admin DB lock, and the owner row left in place (no extra cleanup). `afterAll` closes the app.
  - **Signing.** Sign `{ sub: owner.id }` with `new JwtService().sign(payload, { secret, expiresIn: '5m' })`.
  - **Case 1 (forged).** With the placeholder, assembled from fragments: a `currentAdmin` query with the cookie `SESSION_COOKIE_NAME=<token>` returns `UNAUTHENTICATED` and no `data.currentAdmin`.
  - **Case 2 (positive control).** The same request with a token signed with `process.env.JWT_SECRET` (the run secret, read and never printed) returns the owner. This shows the rejection in case 1 is caused by the key.
- [ ] **Step 2.** Run it in the test shell. Expected: PASS.
- [ ] **Step 3. Break C3** (run-time, outside the commit). Run the suite with `JWT_SECRET` exported as the placeholder, built in the shell from fragments. Expected: case 1 **FAILS** (the forged cookie is accepted) and case 2 passes. Save to `$EV/c3.txt` with the secret redacted. Unset it afterwards.
- [ ] **Step 4. Commit:** `test(262): a session cookie signed with the old placeholder is rejected`.

### Task 5: Comments (type: docs/process; verification by review against spec §4.4 and §10 Q1)

- [ ] **Step 1.** `.github/workflows/ci.yml`, `release-gate` job: replace "no secret is needed (tests use the built-in JWT fallback)" with "no secret is needed (the Jest global setup generates one per run)". No other change: `git diff -U0 .github` shows one changed comment line.
- [ ] **Step 2.** `.env.example` lines 7–8: change only the comment, to say that `JWT_SECRET` is required in all environments, including test, and that `TokenService`/`JwtStrategy` refuse to start without it. `git diff -U0 .env.example` shows only comment lines; `JWT_SECRET=` is unchanged.
- [ ] **Step 3. Commit:** `chore(262): correct the JWT secret comments in ci.yml and .env.example`.

### Task 6: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1.** In the test shell: eslint without `--fix` and `tsc --noEmit` (as in Task 0), the full unit suite and the full e2e suite, then `pnpm --filter api test:e2e:release-gate`. `git status --porcelain` is empty afterwards. Expected: all pass. Record the counts in `$EV/final.txt`.
- [ ] **Step 2.** Repeat the unit suite and the startup suite with `JWT_SECRET=''` exported (spec §4.3, row 2). Expected: PASS.
- [ ] **Step 3. Scope check.** `git diff --name-only 0adf111..HEAD` lists exactly the files in the "Scope" row, plus the spec and this plan.
- [ ] **Step 4. Secret hygiene.**
  - `git grep -nE "$(printf '%s-%s-%s-%s' test only placeholder secret)"` matches nothing outside this plan's and the spec's prose.
  - `git diff 0adf111..HEAD` adds no secret literal other than the fragment-assembled placeholder.
  - `test/support/jwt-run-secret.ts`, `test/unit-global-setup.ts` and the new tests contain no `console.`, `process.stdout`/`process.stderr` write or logger call that could emit the secret (invariant 6). Evidence in `$EV` records only hashes, counts and redacted output.
- [ ] **Step 5. CI (deferred to the PR stage).** `API e2e` and `Release gate` passing on the PR (spec §4.4) is verified after the owner approves a push and a PR. Until then it is recorded as pending.

## Traceability

| Spec | Task |
| --- | --- |
| §4.1, invariants 1–2 | Task 3; Task 2 Step 1; Task 6 Step 4 |
| §4.2, §4.3, invariants 3–6 | Task 1; Task 6 Step 2 |
| §4.4 | Task 5 Step 1; Task 6 Step 5 |
| §4.5 item 1 | Task 2 Step 1 |
| §4.5 items 2–3, invariant 8 | Task 2 Steps 2–4; Task 3 Step 2 |
| §4.5 item 4a / 4b | Task 2 Step 3 / Task 4 |
| §4.5 item 5 | Task 1 Steps 1, 5 |
| §10 Q1 | Task 5 Step 2 |
| §2 documentation | M9 (`testing-and-ci.md:32`, `auth-and-tenancy.md:51`) |

## Risks (execution only)

- **ts-node start time.** 2a compiles `AppModule` through ts-node. With the fix it took 2–6 s under parallel load in M5. The child's 60 s timeout and the per-test 90 s leave room on CI.
- **Seeded owner.** 4b seeds one owner with a random email and no lock, like the 11 existing `seedOwner` suites. Under `maxWorkers: 1` it cannot collide with another suite.
- **Exported `DB_NAME`.** If the shell exports `DB_NAME`, e2e refuses unless it is a Test database (by design). The test shell never exports it.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `fix/262-jwt-secret-no-test-fallback` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `fix/262-jwt-secret-no-test-fallback` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/fix-262-jwt-secret` | Yes | Remove | Automatic once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/262/` |
| `node_modules`, `dist`, generated GraphiQL/schema output in the worktree | Yes | Remove with the worktree | Regenerable | — |
| `$EV` | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/262/` |
| Temporary child working directories (`mkdtemp`) | Yes, by the tests | Removed by the tests | Automatic | — |
| Test database `clensy_test` (or the configured E2E target) | No (shared) | Keep | Never dropped in a slice closeout | — |
| M3 and M5 review experiment files: `/tmp/claude-1000/s/822048576309/scratchpad/m3-262/`, `/tmp/claude-1000/s/822048576309/scratchpad/m5-262/`, and the M2 Jest probe in `/tmp/claude-1000/s/822048576309/scratchpad/jestenv/` | Yes | Discard (throwaway probes; their results are recorded in the spec and plan history) | Automatic | — |

The slice creates no Docker container, image, network or volume.

## Gate outcomes

*(M5–M10 records are appended here.)*

### M6 — Complete (2026-12-09)

Implemented Tasks 0–6 as written, on `fix/262-jwt-secret-no-test-fallback`. Local commits only, under the owner's M6 authorization of 2026-12-09; no push. Evidence is in `$EV` (archived at closeout to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/262/`).

| Commit | Task |
| --- | --- |
| `7105a1b` | Task 0: the Accepted plan |
| `049baf9` | Task 1: one JWT run secret per Jest invocation |
| `9c83292` | Tasks 2 and 3: regression tests and the fallback removal (one commit, so every commit stays green) |
| `c8337b8` | Task 4: placeholder-signed cookie rejected (characterization C3) |
| `99978d6` | Task 5: `ci.yml` and `.env.example` comments |

| Plan step | Result |
| --- | --- |
| Task 0 baseline | eslint 0, `tsc --noEmit` 0. Unit: 91 suites, 1426 tests passed. e2e: 65 suites, 733 tests passed. The first e2e attempt failed in `globalSetup` with `spawn pnpm ENOENT`, an environment issue: `pnpm` is available only through `corepack` on this machine. It was resolved with a `pnpm` shim on `PATH` in the session scratchpad; no repository change. |
| Task 1 Step 1, failing-first | `Cannot find module '../../../../test/support/jwt-run-secret'`, as planned |
| Task 1 Step 4 | Focused: 5/5. Unit: 92 suites, 1431 tests. e2e: 65 suites, 733 tests. eslint and tsc 0 (after a Prettier fix to the new files). |
| Task 1 Step 5, worker sharing | Four probe files, 1.2 s wait, `--maxWorkers=4`. Run 1: 4 distinct PIDs, 1 distinct hash. Run 2: 4 PIDs, 1 hash, different from run 1's. With an exported value: 4 PIDs, 1 hash, equal to `printf '%s' "$value" \| sha256sum`. The probes were deleted, and `git status` showed no probe file. |
| Task 2 Step 4, failing-first (unit) | 4 failed, 24 passed. The failures are exactly the `NODE_ENV=test` unset/empty cases of both classes. `JwtStrategy`/empty received `JwtStrategy requires a secret or key`, as P1 predicted. |
| Task 2 Step 4, failing-first (e2e) | 7 of 7 failed, as planned. 2a (unset, empty) exits non-zero without the message, after TypeORM retried the counting listener. 2b (unset, empty) and 2c (unset) exit 0. 2c (empty) fails with passport-jwt's `TypeError`. The static block names both files. |
| Task 2 Step 5, C1 | 16 failed, 12 passed. The 16 are exactly the unset/empty throw cases. Reverted; `git diff --quiet`. Successful. |
| Task 2 Step 5, C2 | 12 failed, 16 passed. The 12 are the 8 "starts with a non-empty secret" cases and the 4 existing `'test-secret'` cases. Reverted. Successful. |
| Task 3 Step 2 | Focused unit: 33/33. Startup suite: 7/7. Placeholder grep in `apps/api/src`: no match. |
| Task 3 Step 3 | Unit: 92 suites, 1454 tests. e2e: 66 suites, 740 tests. eslint and tsc 0. |
| Task 4 Steps 2–3 | 2/2 pass. C3 (placeholder exported as `JWT_SECRET`): only "rejects a session cookie signed with the placeholder" fails; the positive control passes. The secret string appears 0 times in the saved output. Successful. |
| Task 5 | `git diff -U0`: one comment line in `ci.yml` and two comment lines in `.env.example`; `JWT_SECRET=` unchanged |
| Task 6 Step 1 | eslint 0, tsc 0. Unit: 1454 passed. e2e: 742 passed. Release gate: 12 passed. `git status` clean. |
| Task 6 Step 2 (`JWT_SECRET=''` exported) | Unit: 1454 passed. Startup and placeholder suites: 9 passed. |
| Task 6 Step 3, scope | `git diff --name-only 0adf111..HEAD` lists exactly the Scope row's files, plus the spec and this plan |
| Task 6 Step 4, hygiene | The placeholder occurs only in the spec's prose. No added secret literal. No output call in the setup module, the global setups or the new tests. The probe writes only an error message to stderr. |
| Task 6 Step 5, CI | Pending: needs the owner's approval of a push and a PR |

No unexpected behaviour or scope change. Node 24.23.0 locally; CI uses Node 20.

### M7 — Approved (2026-12-09, fresh independent review)

**Reviewer.** A fresh independent reviewer (Opus 5.5) that did not implement the change, as `CLAUDE.md` requires for application code and authorization. It was given the Accepted spec (`479dc3e`), the Accepted plan (`7105a1b`) and the diff `0adf111..99978d6`.

**Decision.** **Approved, with non-blocking observations**; no blocking findings. Every plan task was checked against spec invariants 1–8 and §4.1–§4.5. The scope matches the Scope row, and no secret leaks.

**Independent runs.**
- Unit: 1454 passed. Full e2e: 742 passed.
- eslint, `tsc --noEmit` and Prettier: clean.
- The startup suite: 5 runs with all 8 CPUs saturated, 7/7 each time, with a listener count of 0.
- Node 20.20.0 with `--no-cache`: auth unit specs 61/61; startup and placeholder suites 9/9.
- Worker sharing: 4 PIDs and 1 hash per run; `--runInBand` gave 1 hash; with `JWT_SECRET=''`, 1 generated hash.
- The M6 record's counts were checked against the evidence files.

**Non-blocking observations.**

| # | Observation | Disposition |
| --- | --- | --- |
| 1 | 2a's zero-connection result also relies on Nest's `ExceptionsZone` calling `process.exit(1)` synchronously before TypeORM connects. This is deterministic, and a future change would fail safe (the count assertion fails). | Comment wording; candidate for M8 or a later touch |
| 2 | The listener's sensitivity is shown by failing-first evidence, not by an in-suite assertion | No change (an existing, proven helper) |
| 3 | The M6 record is uncommitted | Commit with this record, under owner approval |
| 4 | `withNodeEnv` is duplicated in the two auth specs; a constant sits between two top-level `describe` blocks | Style; candidate for M8 |
| 5 | `testing-and-ci.md:32` and `auth-and-tenancy.md:51` stay false until M9 | M9, as spec §2 plans |
| 6 | The local Jest is 30.4.1, while spec §1.1 says 30.4.2 | Informational |
| 7 | Watch mode keeps one secret per session | Consistent with invariant 4 |
| 8 | API e2e and Release gate must pass on the PR | Pending the owner's push and PR approval (plan Task 6 Step 5) |

### M7 follow-ups — resolving the first review's observations (2026-12-09)

The owner asked for every M7 observation to be resolved. The Accepted Scope row is not amended; the files this round adds are recorded here.

| # | Resolution | Commit |
| --- | --- | --- |
| 1 | The startup suite's comment names both reasons child a makes no database connection: dependency order, and Nest's synchronous `ExceptionsZone` exit before TypeORM connects (M8) | `2b37aee` |
| 2 | An in-suite positive control: a TCP connection raises the listener's count by one | `5425ccf` |
| 3 | The M6 and M7 records are committed | `a1e7783` |
| 4 | The `NODE_ENV` case table and the `withNodeEnv` helper are shared through `apps/api/test/support/node-env.ts`; `MISSING_SECRET_MESSAGE` moves to the top of its spec (M8) | `2b37aee` |
| 5 | The two docs that describe the old fallback | M9 (spec §2) |
| 6 | No change: the `jest` package is 30.4.2, as spec §1.1 says; 30.4.1 is `@jest/transform` | — |
| 7 | No change: one secret per watch session is consistent with invariant 4 | — |
| 8 | CI on a PR | Waits for the owner's push and PR approval |

**`5425ccf` (test-only, M6-style):**
- The control passes: the startup suite has 8/8.
- Break, made outside the commit and reverted with `git diff --quiet`: a listener that never counts. An unfiltered run of the startup suite gives 1 failed, 7 passed, and the only failure is the control (`evidence/f2-break-unfiltered.txt`). This replaces the earlier filtered run (`f2-break.txt`, 1 failed and 7 skipped), as the M7 re-review asked.
- eslint and `tsc --noEmit` exit 0, run from `apps/api`. An earlier lint run from the repository root exited 2 with a configuration error before the commit was made; the correct run followed immediately.

### M8 — Complete (2026-12-09)

**Intent.** Behaviour-preserving maintainability only, after the first M7 approval.

**Declared scope:**
- `apps/api/src/platform/auth/tests/token.service.spec.ts`;
- `apps/api/src/platform/auth/tests/jwt.strategy.spec.ts`;
- the comment in `apps/api/test/jwt-secret-startup.e2e-spec.ts`;
- new `apps/api/test/support/node-env.ts`: test-only, outside `dist` (`tsconfig.build.json` excludes `test/`), and next to `jwt-run-secret.ts`. This is "module organization within existing boundaries".

**Goals:**
- remove the duplicated `NODE_ENV` table and helper (observation 4);
- move the constant that sat between two `describe` blocks to the top of its spec;
- make the comment explain all of child a's zero-connection result (observation 1).

**Characterization.** No new characterization test is needed: the refactor changes test code only. The existing breaks C1 and C2 were re-run against the refactored specs and fail exactly the same sets as in M6 (`m8-c1-failed.txt` = `c1-failed.txt`, 16 tests; `m8-c2-failed.txt` = `c2-failed.txt`, 12 tests). Both breaks were reverted.

**Verification:**
- Before and after, the same 28 auth unit tests pass, with identical names and statuses (`m8-before-names.txt` = `m8-after-names.txt`).
- eslint 0, `tsc --noEmit` 0.
- Unit: 92 suites, 1454 tests. Full e2e: 67 suites, 743 tests.

**Commit:** `2b37aee`. **Decision: Complete.**

### M7 re-review — Approved (2026-12-09, fresh independent review)

**Reviewer.** A second fresh independent reviewer (Opus 5.5), which implemented none of the change. It reviewed `99978d6..2b37aee` against the Accepted spec and plan.

**Decision.** **Approved, with non-blocking observations**; no blocking findings. Its own checks:
- the refactor preserves behaviour: same table rows, same restore semantics (a 24-combination script outside Jest), same 28 test names;
- the helper stays out of `dist`, and the static guards pass;
- the `ExceptionsZone` claim was verified in `@nestjs/core`;
- the listener control is sound: 15/15 consecutive passes, and its own unfiltered listener break gave 1 failed, 7 passed;
- the startup suite passed 3/3 with all CPUs saturated;
- unit 1454 and full e2e 743 passed.

| # | Re-review finding | Disposition |
| --- | --- | --- |
| R1 | This round's M6-style, M8 and M7 records were not yet written | Resolved by this record |
| R2 | The listener-break evidence was a filtered run | Resolved: `f2-break-unfiltered.txt` (1 failed, 7 passed; only the control fails) |
| R3 | "It cannot pass by accident" in the comment leaves a theoretical gap: a connection opened just before `process.exit` might be accepted after the child exits | Informational; the reviewer requires no change. The realistic regression, TypeORM retrying, is counted (M6 failing-first). The wording is kept, to avoid another code change after review. |

Observations 5 (M9) and 8 (CI on a PR) stay open.

### M9 — Complete (2026-12-09)

```text
Decision: Complete
Shipped: #262, JWT_SECRET required under every NODE_ENV, with one Jest run secret per invocation
  (spec 479dc3e, plan 7105a1b, M6 Complete, M7 Approved twice, M8 Complete)
Scope (exact paths):
  - docs/development/testing-and-ci.md (line 32)
  - docs/architecture/auth-and-tenancy.md (line 51)
  - apps/api/README.md (configuration paragraph)
  - docs/superpowers/README.md (design-record index)
  - this plan (Gate outcomes)
Content updates:
  - testing-and-ci.md: "auth services fall back to a test-only secret" replaced. There is no fallback;
    Jest's globalSetup generates one secret per run, shared by every worker; an exported JWT_SECRET is
    used instead, and apps/api/.env's is not. Cause: spec §2 (documentation that becomes false), §4.2,
    §4.3; commits 049baf9, 9c83292.
  - auth-and-tenancy.md: "except in tests" removed. JWT_SECRET is required in every environment,
    NODE_ENV=test included. Cause: spec §4.1; commit 9c83292.
  - apps/api/README.md: "required outside tests" corrected the same way. Found by the M9 inventory
    (a repository-wide search for test-fallback wording), not listed in spec §2. It is the same false
    sentence, so it is in M9 scope.
  - docs/superpowers/README.md: the spec added to the "Platform and API" index (Accepted), as for #263.
Editorial updates: none
Verification:
  - Links checked: the new index link resolves to the spec file
  - Heading hierarchy checked: no heading added or changed in the edited docs; Gate outcomes headings
    in this plan are at the same level as the earlier records
  - Status consistency checked: spec Accepted (rev 2), plan Accepted (rev 2), M6 Complete, M7 Approved
    (two independent reviews), M8 Complete
  - Duplicates / outdated refs checked: a repository-wide search (outside docs/superpowers records)
    finds no "test-only secret", "except in tests", "outside tests" or "built-in JWT fallback";
    local-development.md and README.md already say JWT_SECRET is required, and remain accurate
  - Terminology checked: "run secret" and "Jest global setup" match spec §3 and §4.2
Gate: Documentation complete. Code, behaviour and contracts are unchanged by this stage. Commit f435c1b.
```

**M7 for the M9 commit: self-review** (docs-only, permitted by `CLAUDE.md`). `f435c1b` changes four Markdown files and no code. Every changed sentence matches the shipped behaviour as verified in M6 and the two M7 reviews:
- no fallback secret under any `NODE_ENV`;
- one generated secret per Jest run, shared by every worker;
- an exported value is kept;
- `apps/api/.env` is not used by tests.

No finding.

### M10 — N/A (2026-12-09)

M10 does not apply. Process spec §2.12 says M10 applies only when a slice changes workflow assets. `git diff --name-only 0adf111..HEAD` lists nothing under `docs/workflows/`, `workflow.yaml` or `.claude/`.

### Open items (2026-12-09)

- **M7 observation 8 / plan Task 6 Step 5:** `API e2e` and `Release gate` must pass on the slice's pull request (spec §4.4). This needs the owner's approval of a push and a PR. Every check passes locally, including the auth and secret-related suites on Node 20.
