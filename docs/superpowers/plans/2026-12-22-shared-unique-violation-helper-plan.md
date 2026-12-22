# Share the Postgres Unique-Violation Helper in Jobs and Catalog — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted**, 2026-12-22 (M5 round 1). |
| M5 decision | **Accepted**, 2026-12-22, by a fresh independent reviewer on the most capable model (not the author), on the owner's instruction to run M5. No plan blockers. It covers the Draft as reviewed, SHA-256 `472bcf88a41f360a4829e9083660e6bec5fd9a74c73047e3abd83ff5c6c41555`, taken before this row and the Status row were filled in. The reviewer verified the plan's line numbers, test names, import paths, the lint script and the e2e target rules against the code. It replayed Tasks 1–3 in a scratch copy of `1252824`, where E-J1, E-J2, E5, E-C, E-H, ESLint (no `--fix`), `prettier --check`, `tsc`, the full unit run (106 suites, 1732 tests) and BR1 (exactly one expected failure) gave their Expected results. Record: `ARCH/20261222-m5-round1/`. Carried into M6 as hints:<br>- **R1-N1**, run E-C and E-H in `$API`, or with root-relative paths. Also require at least one added `//` line in each of the three catalog files and the helper, or run the check as `git diff -U0 T1 T2` / `T2 T3`. From the wrong directory the check prints `0` on an empty diff.<br>- **R1-N2**, Task 0 Step 4 writes the `SRC` hashes to `$EV/before-src.sha256`, not to `before-tests.sha256`, so Task 4 Step 4's `sha256sum -c` covers test files only. Run `-c` from the directory the paths are relative to.<br>- **R1-N3**, `build:graphiql` writes the ignored `apps/api/public/`. Task 4 Step 6 allows it, and at closeout worktree removal asks the owner, listing it, unless it is accepted as regenerable.<br>- **R1-N4**, a failure in the full e2e run, which has no before-run, is first re-run on `BASE`. If it is pre-existing, it is reported and not fixed.<br>- **R1-N5**, wording: `DB_NAME` is read only from the launch environment, never from a file.<br>- The reviewer's scratch mirror `/tmp/claude-1000/s/539657590796/scratchpad/m5-225/` is removed at M6 start (automatic; it holds only a copy of `1252824` and logs).<br><br>This acceptance authorizes none of G0, G1 or GM, no commit to the ContextForge archive, and no removal from the closeout inventory. M6 begins only when the owner authorizes it (G0). |
| Date | 2026-12-22 |
| Tracking issue | [#225](https://github.com/rexescario-dev/clensy-platform/issues/225) |
| Branch | `refactor/225-unique-violation-helper`, a local branch from `main` at `1252824` (`1252824bdcdfafde7884bd4756228f58cad375ad`), with no upstream. It is currently checked out in the main checkout, holding the spec and this plan as untracked files. Task 0 moves it into a worktree. |
| Scope | Five source files under `apps/api/src/` (spec §2), plus the spec and this plan. No test file. |
| Implements (Accepted) | [Share the Postgres Unique-Violation Helper in Jobs and Catalog — Design](../specs/2026-12-22-shared-unique-violation-helper-design.md). Status **Accepted** (M3 round 1, 2026-12-22). The reviewed text has SHA-256 `e5b216c7cd3f2eca540c6d99bb625064f17708812c56c27ec73f84298db53758`. The file with its M3 rows has SHA-256 `35faa13ea7480e877117ff04e9cc55066539c326c9ee86ad4a5f260a3dd0f894`, verified at the start of M4. It carries M3 notes N1–N9. |
| Relies on (Accepted) | Jobs & Checklists §4.2, §4.7 and §5; Catalog §4.2 and §4.7; Laundry Catalog Foundation §4.4 and §4.7. Each is relied on unchanged, as the spec's "Depends on" row says. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. Comment wording, evidence file names, the worktree, the e2e database name and the task order are planning decisions, not product semantics. |
| M7 reviewer | Application code, so under `CLAUDE.md` a **fresh independent reviewer on the most capable model** is required, given the spec, this plan and the branch diff. |

**Goal:** Replace the jobs copy of `isPostgresUniqueViolation` with the shared helper. Add comments, and nothing else, to the three catalog checks and to the shared helper. Prove that behavior and tests are unchanged (spec §2, §4, §8).

**Architecture:** Three source commits, one per concern: the jobs import swap (Task 1), the catalog comments (Task 2) and the shared-helper comment (Task 3). Each is checked mechanically. The suites run before (Task 0) and after (Task 4) on the same e2e database. One break run, outside the commit, shows that the jobs unit tests reach the new import path (Task 1).

**Tech Stack:** NestJS 11, TypeORM 1.1.0, Jest (unit `jest`, e2e `jest --config ./test/jest-e2e.json`), ESLint, TypeScript `tsc --noEmit`, Node 20, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-22-shared-unique-violation-helper-design.md`

**Pre-validation (partial).** Run during planning on 2026-12-22, in the main checkout at `1252824` (Node v20.20.0), on unchanged sources. A `sha256sum` of the five §2 files was identical before and after, and `git status --porcelain` listed only the untracked spec both times:
- `pnpm exec tsc --noEmit` in `apps/api`: exit 0.
- `pnpm exec eslint <the five §2 files>`, with no `--fix`: exit 0, no output.
- `pnpm exec jest src/modules/jobs src/modules/catalog`: 16 suites passed, 190 tests passed.

**Not run:** the full unit suite, the full-tree ESLint (`"{src,test}/**/*.ts"`), every e2e suite (no e2e database was created before acceptance), BR1, and every command that depends on Tasks 1–3.

## Global Constraints

- No file under `apps/api/test/` and no `*.spec.ts` or `*.e2e-spec.ts` file is created, edited or deleted (spec §5 inv. 2).
- The shared helper's code, signature and exports do not change. Only its comment changes (spec §5 inv. 3).
- The three catalog services change by **added comment lines only**. No logic line, constant, import or existing comment line changes (spec §5 inv. 4). The existing pricing-rules "spec §3" comment (lines 28–31) is left as it is (spec §2 informative).
- No change to customers, admins, cleaners, teams or any other module (spec §5 inv. 5).
- After Task 1, `jobs.service.ts` keeps `JOB_BOOKING_UNIQUE_CONSTRAINT` and its line-303 call unchanged. It has no `POSTGRES_UNIQUE_VIOLATION`, no local `isPostgresUniqueViolation`, and imports only `DataSource, In, Repository` from `typeorm` (spec §2 item 1, §5 inv. 6, M3 N7).
- **ESLint is never run with `--fix` for verification.** `pnpm --filter api run lint` is never used, because it runs `eslint ... --fix` (M3 N4). The command is `pnpm exec eslint "{src,test}/**/*.ts"`, run in `apps/api`. Prettier `--write` (`pnpm format`) is never run either.
- Catalog comments name exactly the spec §4.2 distinctions. Reason (a), top-level `code`, is described as a difference in the code path that does not change an outcome by itself. The outcome differences are attributed only to (b) and (c), and for pricing to "any constraint" (M3 N3). No comment calls a difference a bug or promises a future change (spec §4.2).
- No commit message carries a `Co-Authored-By` trailer, and the PR description has no "Generated with Claude Code" line or other generated-by attribution (owner's global instructions).
- Every external write (push, PR create or edit) is ONE command line: the Context Forge configuration guard from the #225 task contract, then `&&`, then the write. It runs only with the owner's explicit approval of that write (Gates).

## Review Focus

1. **A test silently edited or reformatted.** A `--fix` or `format` run, or an editor save, could touch a test file. E4 checks the name-only diff against `BASE`, and Task 0 records test-file hashes that Task 4 re-checks.
2. **A "comment-only" catalog edit that moves code.** An added comment placed inside an expression, or a stray re-indent, would change logic lines. The E-C check in Task 2 fails on any changed line that is not an added `//` line.
3. **The swapped jobs import not actually exercised.** Both unit-test inputs are plain objects, which go through the helper's non-`QueryFailedError` branch. BR1 shows that the unit tests fail when the jobs mapping is broken through the new import. The real-Postgres race (`jobs.service.e2e-spec.ts`, the "two concurrent createFromBooking calls" test) exercises the `QueryFailedError` branch whenever the race reaches the insert.
4. **The pricing code-only path not reached by any run.** Only `catalog.service.e2e-spec.ts` exercises it against real Postgres: the concurrent `createPricingRule` tests at L890 (service), L944 (predecessor) and L1223 (add-on), with a save barrier. Task 4 requires those three test names to appear as passed in the output.
5. **e2e results that depend on database state.** Both runs use the same freshly created slice database `slice225_test`, never `clensy`, `clensy_test` or `clensy_e2e*`, so they compare like with like.

## Shared definitions

- `MAIN=/home/rex/Project/clensy-platform` (the main checkout).
- `WT=$MAIN/.worktrees/225-unique-violation-helper` (ignored by `.gitignore` `.worktrees/`).
- `API=$WT/apps/api`.
- `EV=$WT/.superpowers/sdd/2026-12-22-shared-unique-violation-helper-plan/evidence` (ignored by `.gitignore` `.superpowers/`).
- `ARCH=/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/225/`.
- `BASE=1252824bdcdfafde7884bd4756228f58cad375ad`, the pinned base. It never changes.
- `B`, the comparison base: `B=$BASE` by default. After an owner-approved update merge from `main`, `B=$(git rev-parse <merge>^2)` of the latest such merge, as `CLAUDE.md` "Merge preflight" step 3.2 defines it. Record the merge SHA and `B` in `$EV`.
- `SRC` = the five §2 files, relative to `apps/api`:
  - `src/modules/jobs/application/services/jobs.service.ts`
  - `src/modules/catalog/application/services/services.service.ts`
  - `src/modules/catalog/application/services/add-ons.service.ts`
  - `src/modules/catalog/application/services/pricing-rules.service.ts`
  - `src/platform/database/unique-violation.ts`
- `CAT` = the three catalog files from `SRC`.
- **e2e environment.** Run from `$API` with:
  - PATH starting with `/home/rex/.nvm/versions/node/v20.20.0/bin`;
  - `export $(grep -E '^DB_(HOST|PORT|USERNAME|PASSWORD)=' $MAIN/apps/api/.env | xargs)`, so no other `.env` value is taken;
  - `export DB_NAME=slice225_test`.

  `globalSetup` creates `slice225_test` if it is missing and runs the migrations. `DB_NAME` from the launch environment wins over the `.env` value (`docs/development/testing-and-ci.md`).
- **E2E_SUITES** (spec E3, M3 N5):
  - `test/jobs.e2e-spec.ts`
  - `test/jobs.service.e2e-spec.ts`: the real-Postgres jobs race, L330.
  - `test/jobs-checklists.tenant-isolation.e2e-spec.ts`
  - `test/catalog.e2e-spec.ts`: name "already in use", L827 and L853.
  - `test/catalog.service.e2e-spec.ts`: duplicate-name conflicts at L148 and L345. Also the **real-database pricing-rules conflict tests** at L890 ("two concurrent createPricingRule calls for the same service…"), L944 ("…extending an existing predecessor (serviceId)…") and L1223 ("…for the same addOnId…").
  - `test/catalog.tenant-isolation.e2e-spec.ts`
  - `test/add-catalog-tenant.migration.e2e-spec.ts`
- **UNIT_RUN** = `pnpm exec jest` in `$API` (the full `api` unit suite; spec E2, M3 N6). Its jobs and catalog subset includes `jobs.service.spec.ts`, `jobs.module.di.spec.ts`, `services.service.spec.ts`, `add-ons.service.spec.ts` and `pricing-rules.service.spec.ts`.
- **E2E_RUN** = `pnpm exec jest --config ./test/jest-e2e.json --runInBand --verbose <E2E_SUITES>` in `$API`, with the e2e environment.
- **LINT_RUN** = `pnpm exec eslint "{src,test}/**/*.ts"` in `$API`. It is read-only: there is no `--fix`.
- **TSC_RUN** = `pnpm exec tsc --noEmit` in `$API`.
- `GUARD` is the configuration-guard command from the Context Forge task contract for #225, used verbatim.

## Gates (owner approvals at M6)

| Gate | Action | Approval |
| --- | --- | --- |
| G0 | Task 0: switch the main checkout back to `main`, add the worktree, create `slice225_test` through the e2e run, and commit the spec, this plan and the Task 1–3 commits locally | The owner's authorization of M6 |
| G1 | First push of `refactor/225-unique-violation-helper` (`git push -u origin refactor/225-unique-violation-helper`) and `gh pr create` | Explicit, for this push and PR |
| GM | Push of the M6 record commit (Task 5), if it is made after G1 | Explicit, separate |

Accepting this plan is none of G0, G1 or GM. If a gate is declined, M6 stops before that action and records it. Committing the ContextForge evidence archive (`ARCH`) is a separate ContextForge authorization, outside this plan.

### Task 0: Worktree, records and baseline (type: docs/process)

**Files:** the spec and this plan (committed).

- [ ] **Step 1: State check.** In `MAIN`:
  - `git rev-parse HEAD` equals `BASE`, and the branch is `refactor/225-unique-violation-helper`.
  - `git status --porcelain` lists only the spec and this plan.
  - The spec's SHA-256 is `35faa13e…f894`, unless M5 has since changed only rows of this plan.
- [ ] **Step 2: Commit the records** on the branch, in `MAIN`. Run `git add <spec> <plan> && git commit -m "docs(225): accepted spec and plan"`. Then `git switch main`, and `git status --porcelain` is empty.
- [ ] **Step 3: Worktree.** Run `git worktree add .worktrees/225-unique-violation-helper refactor/225-unique-violation-helper`, then in `WT` run `pnpm install --frozen-lockfile` and `mkdir -p $EV`. `git fetch origin`. If `origin/main` is not `BASE`, record it in `$EV/e0-base.txt` and do not merge it without the owner's approval.
- [ ] **Step 4: Before-baseline (E-before),** on the Step 2 commit, whose source equals `BASE`. Record each item in `$EV/before-*.txt`, with the command, its output and `echo "exit $?"`:
  - `sha256sum` of `SRC` and of every file under `apps/api/test/` and every `*.spec.ts` under `apps/api/src/` (`$EV/before-tests.sha256`);
  - TSC_RUN;
  - LINT_RUN;
  - UNIT_RUN;
  - E2E_RUN.

  Expected: every run exits 0, and the jest runs report `0 failed`. In the E2E_RUN `--verbose` output, the L330, L890, L944 and L1223 test names show as passed. **Any failure stops M6.** It is a pre-existing failure, which this slice must not fix, and it is reported to the owner.

### Task 1: Jobs uses the shared helper (type: code; spec §2 item 1, §4.1, §7.2)

**Files:** Modify `apps/api/src/modules/jobs/application/services/jobs.service.ts`, lines 9, 30 and 33–49 (M3 N1).

**Interfaces:** Consumes `isPostgresUniqueViolation(error: unknown, constraint: string): boolean` from `../../../../platform/database/unique-violation`, the same path depth `payments.service.ts:13` and `laundry-logistics.service.ts:9` use. Produces nothing new. `jobs.service.ts` no longer exports `isPostgresUniqueViolation`, and nothing imports that export.

TDD does not apply. The behavior already exists and is pinned by the unchanged tests `jobs.service.spec.ts` L188 ("maps 23505 on UQ_cleaning_job_booking_id to ConflictException") and L199 ("rethrows a 23505 for any other constraint unchanged"). No new test is written, so no test is labelled a characterization test. BR1 below is evidence that the existing tests reach the swapped path.

- [ ] **Step 1: Code identity (E-J1).** Run `diff <(git show $BASE:apps/api/src/modules/jobs/application/services/jobs.service.ts | sed -n 37,49p) <(git show $BASE:apps/api/src/platform/database/unique-violation.ts | sed -n 16,28p)` and save it to `$EV/e-j1-identity.txt`. Expected: no output, exit 0.
- [ ] **Step 2: Edit.** Delete line 30 (`POSTGRES_UNIQUE_VIOLATION`), the comment and function at lines 33–49, and the blank line that would otherwise be doubled. Change line 9 to `import { DataSource, In, Repository } from 'typeorm';`. Add `import { isPostgresUniqueViolation } from '../../../../platform/database/unique-violation';` with the other relative imports. Keep line 31 and the line-303 call unchanged.
- [ ] **Step 3: Diff shape (E-J2).** `git diff -U0 -- apps/api/src/modules/jobs/application/services/jobs.service.ts > $EV/e-j2-diff.txt`. Expected:
  - removed lines are exactly the old line 9, line 30, lines 33–49 and one blank line;
  - added lines are exactly the new `typeorm` import and the new `unique-violation` import;
  - `grep -nE "23505|QueryFailedError|POSTGRES_UNIQUE_VIOLATION|export function isPostgresUniqueViolation" <file>` prints nothing (spec E5);
  - `grep -n "isPostgresUniqueViolation(error, JOB_BOOKING_UNIQUE_CONSTRAINT)" <file>` prints the single call.
- [ ] **Step 4: Verify.** In `$API`:
  - TSC_RUN exits 0;
  - `pnpm exec eslint src/modules/jobs/application/services/jobs.service.ts` exits 0 with no output;
  - `pnpm exec jest src/modules/jobs` reports 0 failed.
- [ ] **Step 5: Commit.** `git add <file> && git commit -m "refactor(225): use the shared unique-violation helper in jobs"`. Record the SHA as `T1`.
- [ ] **Step 6: Break run BR1, outside the commit, never committed.**
  - **Behavior broken:** a `23505` on `UQ_cleaning_job_booking_id` from `createFromBooking` is no longer mapped to `ConflictException`. M6 chooses the edit, for example at the line-303 call, and the edit must go through the imported shared helper's call site.
  - **Expected to fail:** `jobs.service.spec.ts` "maps 23505 on UQ_cleaning_job_booking_id to ConflictException".
  - **Also run and record, not required to fail:** `jobs.service.e2e-spec.ts` "two concurrent createFromBooking calls…" (`-t`). It has no save barrier, so whether the race reaches the insert rather than the pre-check is not deterministic (see Uncertainties P-U1).
  - Save the outputs and the break diff to `$EV/br1-*.txt`. Then run `git restore apps/api/src/modules/jobs/application/services/jobs.service.ts`; `git status --porcelain` is empty and `git rev-parse HEAD` is still `T1`.

  If the unit test does not fail, stop and report to the owner.

### Task 2: Catalog comments (type: code, comment-only; spec §2 items 2–3, §4.2)

**Files:** Modify only by adding comment lines:
- `services.service.ts`, directly above `private async translateUniqueViolation` (line 225), after the existing comment block at lines 220–224;
- `add-ons.service.ts`, the same position: above line 222, after lines 217–221;
- `pricing-rules.service.ts`, directly above `if ((error as { code?: string }).code === POSTGRES_UNIQUE_VIOLATION)` (line 173), inside the `catch`.

**Required content** (wording is M6's, within these points; the text below is the recommended form):

`services.service.ts` and `add-ons.service.ts`:
```ts
  // Not the shared `isPostgresUniqueViolation` (platform/database/
  // unique-violation.ts), which would change two outcomes: this check reads
  // `driverError.constraint`, then `constraint`, on any thrown value, not only
  // on a `QueryFailedError`; and it treats a 23505 with no constraint name as a
  // name conflict, where the shared helper returns false. It also reads `code`
  // from the thrown value itself; TypeORM copies `code` onto a
  // `QueryFailedError`, so that alone changes no outcome.
```

`pricing-rules.service.ts`:
```ts
          // Code only, by design here: any 23505 from this save maps to the
          // retry conflict, whatever the constraint (the open-interval indexes,
          // the legacy `uq_pricing_rule_active_service`, or none). The shared
          // `isPostgresUniqueViolation` matches one named constraint, so it
          // would rethrow the rest.
```

- [ ] **Step 1: Edit** the three files as above. Change nothing else.
- [ ] **Step 2: Comment-only check (E-C).** Run `git diff -U0 -- $CAT | grep -E '^[+-]' | grep -vE '^(\+\+\+|---) ' | grep -vE '^\+[[:space:]]*//' > $EV/e-c-noncomment.txt; wc -l < $EV/e-c-noncomment.txt`. Expected: `0`. Judge by the printed count; `grep` exits 1 when nothing matches, so do not chain this with `&&` or run it under `set -e`. Also save `git diff -- $CAT` to `$EV/e-c-diff.txt`.
- [ ] **Step 3: Verify.** In `$API`:
  - `pnpm exec eslint <CAT>` exits 0 with no output;
  - `pnpm exec prettier --check <CAT>` exits 0;
  - `pnpm exec jest src/modules/catalog` reports 0 failed.
- [ ] **Step 4: Commit.** `git commit -m "docs(225): explain why catalog keeps its own unique-violation checks" -- <CAT>`. Record the SHA as `T2`.

### Task 3: Shared-helper comment (type: code, comment-only; spec §2 item 4, §4.3)

**Files:** Modify `apps/api/src/platform/database/unique-violation.ts`, comment lines 5–6 only.

Recommended replacement for the two lines "Constraint-scoped unique-violation check shared across modules (billing / and payments use it; `catalog` and `jobs` still carry their own copies).":
```ts
// Constraint-scoped unique-violation check shared across modules (billing,
// payments, logistics and jobs use it). `catalog` keeps its own checks, which
// behave differently; the comments at `ServicesService` and `AddOnsService`
// `translateUniqueViolation` and in `PricingRulesService.createPricingRule`
// say how.
```

- [ ] **Step 1: Edit** those lines only. Lines 7 onward, and lines 1–3, are unchanged.
- [ ] **Step 2: Comment-only check (E-H).** Run `git diff -U0 -- src/platform/database/unique-violation.ts | grep -E '^[+-]' | grep -vE '^(\+\+\+|---) ' | grep -vE '^[+-][[:space:]]*//' | wc -l`. Expected: `0`. Save the diff to `$EV/e-h-diff.txt`.
- [ ] **Step 3: Verify.** `pnpm exec eslint src/platform/database/unique-violation.ts` and `pnpm exec prettier --check` on the same file both exit 0.
- [ ] **Step 4: Commit.** `git commit -m "docs(225): correct the shared unique-violation helper comment" -- <file>`. Record the SHA as `T3`.

### Task 4: After-verification (type: code, verification only; spec §5, §8 E1–E5)

- [ ] **Step 1: E1.** TSC_RUN and LINT_RUN on `T3`, saved to `$EV/after-tsc.txt` and `$EV/after-lint.txt`. Both exit 0. LINT_RUN prints nothing.
- [ ] **Step 2: E2.** UNIT_RUN to `$EV/after-unit.txt`: 0 failed. The suite count equals E-before's, and the test count equals E-before's.
- [ ] **Step 3: E3.** E2E_RUN to `$EV/after-e2e.txt`, on the same `slice225_test`: 0 failed, and the same suite and test counts as E-before. The `--verbose` output shows the L330, L890, L944 and L1223 tests as passed. Then the full e2e suite (`pnpm exec jest --config ./test/jest-e2e.json --runInBand`) to `$EV/after-e2e-full.txt`: 0 failed. The full run is also required by CI's API e2e and Release gate checks.
- [ ] **Step 4: E4, the diff shape.**
  - `git diff --name-only $B..HEAD` lists exactly the spec, this plan and the five `SRC` files, as paths from the repository root.
  - `sha256sum -c $EV/before-tests.sha256` gives all OK.

  Save both to `$EV/e4.txt`.
- [ ] **Step 5: E5.** Rerun Task 1 Step 3's two `grep` checks on `HEAD` and save them to `$EV/e5.txt`.
- [ ] **Step 6: Clean tree.** `git status --porcelain` in `WT` is empty. Ignored files may exist only under `node_modules/`, `dist/`, `coverage/`, `.turbo/`, `src/schema.gql` and `.superpowers/`.

### Task 5: Record M6 (type: docs/process)

- [ ] **Step 1:** Append the M6 record under "Gate outcomes" in this plan. It contains:
  - the commits `T1`–`T3`;
  - BR1 (the behavior broken, the outputs, and the restore);
  - each evidence item E-before, E-J1, E-J2, E-C, E-H and E1–E5, with its first-16-hex SHA-256 in `$EV`;
  - deviations;
  - a Slice Completion Report per `docs/workflows/conventions/reporting-conventions.md`, with Next Gate **M7, fresh independent reviewer**.

  Commit: `git commit -m "docs(225): record M6" -- <plan>`.
- [ ] **Step 2:** Copy `$EV` to `$ARCH/m6-evidence/`, write `SHA256SUMS`, and run `sha256sum -c`.
- [ ] **Step 3 (G1):** Only with the owner's explicit approval, run `GUARD && git push -u origin refactor/225-unique-violation-helper`, then `GUARD && gh pr create …`. The body has no attribution line. Take the PR URL from `gh pr view --json url`.

## Traceability

| Spec | Plan |
| --- | --- |
| §2 item 1, §4.1, §7.2 | Task 1 |
| §2 items 2–3, §4.2 | Task 2 |
| §2 item 4, §4.3 | Task 3 |
| §5 inv. 1, 7 | Task 0 Step 4, Task 4 Steps 2–3 |
| §5 inv. 2 | Global Constraints, Task 4 Step 4 |
| §5 inv. 3, 4 | Tasks 2 and 3 Step 2 (E-C, E-H) |
| §5 inv. 5 | Task 4 Step 4 |
| §5 inv. 6 | Task 1 Step 3, Task 4 Step 5 |
| §8 E1–E5 | Task 4 Steps 1–5 |
| M3 N1 | The line numbers in Tasks 1–3 |
| M3 N2 | No action: provenance only; the plan cites the code |
| M3 N3 | Global Constraints, Task 2 content |
| M3 N4 | Global Constraints (LINT_RUN) |
| M3 N5 | E2E_SUITES, Review Focus 4 |
| M3 N6 | UNIT_RUN |
| M3 N7 | Task 1 Interfaces and Step 2 |
| M3 N8 | Task 3 content |
| M3 N9 | No action |

## Facts, assumptions and open questions

- **Confirmed (M4, at `1252824`):**
  - the five `SRC` files and their line numbers, per M3 N1;
  - the helper function is lines 16–28 and the jobs copy is lines 37–49;
  - `QueryFailedError` is used only at `jobs.service.ts:42`;
  - the e2e test names and lines listed under E2E_SUITES;
  - `pnpm --filter api run lint` includes `--fix` (`apps/api/package.json` line 18);
  - the pre-validation results above.
- **Assumptions:** local Postgres at the `.env` host and port is reachable and its user may `CREATE DATABASE`. Pre-validation did not test this. If it does not hold, Task 0 Step 4 stops M6.
- **Open, not resolved by this plan:**
  - spec U1–U3, unchanged;
  - **P-U1**, whether `jobs.service.e2e-spec.ts` L330's race reaches the unique index on a given run, or loses at the pre-check. It has no barrier, so the e2e result in BR1 is informative only.

## Risks (execution only)

- An owner-approved update merge from `main` that touches any of the five `SRC` files or the tests listed above means E-before no longer matches. Re-run Task 0 Step 4 on the merged base before Task 4. `CLAUDE.md` merge-preflight step 4 decides whether M7 approval carries over.
- The worktree needs its own `pnpm install`. No `build:graphiql` is needed for E2E_SUITES, but the full e2e run includes `app.e2e-spec.ts`, which serves the GraphiQL bundle. If the bundle is missing, run `pnpm --filter api build:graphiql` once and record it.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `refactor/225-unique-violation-helper` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `refactor/225-unique-violation-helper` (remote, once pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/225-unique-violation-helper` (with its `node_modules/`) | Yes | Remove | Automatic, once clean and `$EV` is archived | `ARCH` |
| `$EV` (`.superpowers/sdd/2026-12-22-shared-unique-violation-helper-plan/evidence/`) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `ARCH/m6-evidence/` |
| Database `slice225_test` | Yes (Task 0 Step 4, through `globalSetup`) | Remove | Explicit owner approval at closeout that names `slice225_test`, separate from approving this inventory; it must have no active connections | — |
| Scratch migration databases `clensy_migration_<32 hex>_test` | Created and dropped by the migration suites during the full e2e run | None expected to remain; any leftover is reported, not dropped | Not part of this closeout | — |
| M3 and M5 review records (`ARCH/20261222-m3-round1/`, `ARCH/20261222-m5-round*/`) | Yes | Keep (`sha256sum` manifests) | — | `ARCH` |
| Planning scratch hash file `/tmp/claude-1000/s/539657590796/scratchpad/pre.sha` | Yes (M4 pre-validation) | Remove at M6 start; it holds only hashes of `SRC` | Automatic | — |

This slice creates no container, image or volume.

## Gate outcomes

*(M5 decision rows are added to the header table. The M6–M9 records are appended here.)*

### M6 — Implementation (2026-12-22)

Authorized by the owner on 2026-12-22 (G0). Executed inline under superpowers:executing-plans, in `WT`, on Node v20.20.0. M5 hints R1-N1 to R1-N5 were applied. No push, PR, GitHub or Jira write, or ContextForge commit was made.

#### Commits on `refactor/225-unique-violation-helper`

Base: `BASE` = `B` = `1252824bdcdfafde7884bd4756228f58cad375ad`. `origin/main` was still `BASE` at Task 0, and no update merge was made.

| Commit | Task | Subject |
| --- | --- | --- |
| `3b18d40` | 0 | docs(225): accepted spec and plan |
| `2bee7a0` (`T1`) | 1 | refactor(225): use the shared unique-violation helper in jobs |
| `faaa561` (`T2`) | 2 | docs(225): explain why catalog keeps its own unique-violation checks |
| `d24d8ae` (`T3`) | 3 | docs(225): correct the shared unique-violation helper comment |

#### Evidence

Evidence is in `$EV`, archived to `ARCH/m6-evidence/` with a `SHA256SUMS` manifest. The hash after each file name is the first 16 hex characters of its SHA-256.

- **E-before** (on `3b18d40`, source equal to `BASE`):
  - `tsc` exit 0 (`before-tsc.txt` `ba21ef21aa439007`).
  - ESLint `"{src,test}/**/*.ts"`, no `--fix`: exit 0, no output (`before-lint.txt` `7610a5412fbbc4ec`).
  - Full unit run: 106 of 106 suites, 1732 of 1732 tests (`before-unit.txt` `6d7cd8d167020416`).
  - The seven E2E_SUITES on `slice225_test`: 7 of 7 suites, 109 of 109 tests (`before-e2e.txt` `8e233cb778dd7670`). The JSON re-run gave the same result (`before-e2e.json` `3db7466984a7ade2`, named tests in `before-e2e-named.txt` `50ff9689fa22926f`).
  - Hashes: `before-src.sha256` `ae352e3a304da897` (5 files) and `before-tests.sha256` `e0201a0efedbbbf6` (239 files), kept separate per R1-N2.
- **E-J1:** the jobs lines 37–49 and the helper lines 16–28 at `BASE` diff to nothing, exit 0 (`e-j1-identity.txt` `af549cf714ea1c5e`).
- **E-J2:** 20 lines removed (old line 9, line 30, lines 33–49, one blank) and 2 added (the `typeorm` import, the helper import). The E5 grep prints nothing. The single call is at line 285 (`e-j2-diff.txt` `ac5d958bb5d747e9`).
- **BR1**, outside the commit and not committed. Behavior broken: a 23505 on `UQ_cleaning_job_booking_id` was no longer mapped to `ConflictException`, by passing another constraint name to the imported shared helper at the call site.
  - Unit: exactly 1 failure, "JobsService › createFromBooking › maps 23505 on UQ_cleaning_job_booking_id to ConflictException" (`br1-unit.txt` `64997bff40ce9017`).
  - e2e, informative: "two concurrent createFromBooking calls…" also failed, receiving a `QueryFailedError`, so on this run the race reached the unique index (`br1-e2e.txt` `dacf27dd2fed01f4`).
  - Restored with `git restore`. The tree was clean at `T1`.
- **E-C**, run in `apps/api` per R1-N1: 0 non-comment changed lines. Added `//` lines: 7 in services, 7 in add-ons, 5 in pricing-rules (`e-c-check.txt` `9dd8d10d839242fa`, `e-c-diff.txt` `d63230e3f86ba2e8`). ESLint and `prettier --check` passed. Catalog units: 10 of 10 suites, 120 of 120 tests.
- **E-H**, in `apps/api`: 0 non-comment changed lines, 5 `//` lines added and 2 removed (`e-h-check.txt` `d7b5bc2b53c918fc`, `e-h-diff.txt` `57c2552e8b6dba6d`). ESLint and `prettier --check` passed.
- **E1:** `tsc` exit 0 (`after-tsc.txt` `824d2af4169d63b5`). ESLint, no `--fix`: exit 0, no output (`after-lint.txt` `7610a5412fbbc4ec`, byte-identical to before).
- **E2:** full unit run, 106 of 106 suites, 1732 of 1732 tests, the same counts as before (`after-unit.txt` `37fc98abcac7a0bc`).
- **E3:**
  - The seven E2E_SUITES: 7 of 7 suites, 109 of 109 tests, the same counts as before (`after-e2e.txt` `b71ae6235676f5db`, `after-e2e.json` `0866b3aecccdd66d`).
  - The named tests passed before and after, and their sorted sets are identical (`e3-named-compare.txt` `fd8b5278b418566c`). They are: L330 (jobs race), L148 and L345 (catalog duplicate name), and the real-database pricing-rule conflict tests at L890, L944 and L1223.
  - Full e2e run, after `pnpm run build:graphiql` (R1-N3): 892 passed, 0 failed, `success: true`. The 78th suite, `customer-search.performance.e2e-spec.ts`, is skipped by design without `CUSTOMER_SEARCH_PERF=1`, and its one test is pending (`after-e2e-full.txt` `69c1b8cba4dd7f60`, `after-e2e-full.json` `404df26f57dba2dc`, `after-e2e-full-summary.txt` `7829260cfaf475ac`). No failure, so R1-N4's re-run on `BASE` was not needed.
- **E4:** `git diff --name-only B..HEAD` lists exactly the five `SRC` files, the spec and this plan. `sha256sum -c before-tests.sha256` gives 239 OK, 0 not OK. `after-tests.sha256` is byte-identical to `before-tests.sha256` (`e0201a0efedbbbf6`). Only the five `SRC` hashes changed (`e4.txt` `d30eabc9b372a99c`, `after-src.sha256` `6bf9b7d567b20b4a`, `hash-compare.txt` `eed945ed66a3d56b`).
- **E5:** no `23505`, `QueryFailedError`, `POSTGRES_UNIQUE_VIOLATION` or exported copy in `jobs.service.ts`. One call to the helper (`e5.txt` `0ea546e2ddb899e5`).
- **Clean tree:** `git status --porcelain` is empty. Ignored paths: `.superpowers/`, `apps/api/dist/`, `apps/api/public/` (GraphiQL, R1-N3), `apps/api/src/schema.gql` and `node_modules/`.

#### Deviations and rulings

- `jest --verbose` printed no per-test lines in this non-TTY run with TypeORM query logging. The named-test check therefore uses `--json --outputFile` plus a title filter. The E-before e2e run was repeated once with JSON output, giving the same counts.
- Task 3 named no unit run. The task check ran the helper's consumers (jobs, billing, payments, logistics). The full run follows in Task 4.
- The planning scratch files `/tmp/claude-1000/s/539657590796/scratchpad/pre.sha` and `m5-225/` were **not** removed at M6 start. The owner's M6 authorization barred automatic cleanup. They are harmless copies and remain for a later cleanup decision.
- The executing-plans whole-branch review is deferred to M7, which needs a fresh independent reviewer.

#### Slice Completion Report (M6)

| Field | Result |
| --- | --- |
| Slice | #225 Shared unique-violation helper |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/225 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | Pending |
| M8 | Pending |
| M9 | Pending |
| Branch | `refactor/225-unique-violation-helper` (local only, not pushed) |
| PR | None (G1 not granted) |
| Status | **Ready for M7** |

##### Shipped

- Jobs uses the shared `isPostgresUniqueViolation`. Its identical local copy, the `23505` constant and the `QueryFailedError` import are gone. The booking-conflict mapping is unchanged.
- The three catalog checks are kept, each with a comment that names its real difference from the shared helper.
- The shared helper's comment lists its current users and points to the catalog explanations.

##### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed**: unit 1732 of 1732 (same as before); seven e2e suites 109 of 109 (same as before); full e2e 892 passed, 0 failed, 1 env-gated skip |
| Typecheck | **Passed**: `tsc --noEmit` exit 0 |
| Lint | **Passed**: ESLint `"{src,test}/**/*.ts"`, no `--fix`, exit 0 |
| Build | N/A: no build change |
| Package validation | N/A |

##### Next Gate

**M7 — Code Review**, by a fresh independent reviewer on the most capable model (`CLAUDE.md`).

### M7 — Code Review (2026-12-22) — fresh independent reviewer

The owner instructed "run m7". `CLAUDE.md` requires a fresh, independent reviewer for application code, so the review was done by a fresh agent on the most capable model. It had not written the spec, the plan or the implementation, and worked read-only. It was given the Accepted spec, the Accepted plan and the branch diff `1252824..6c9c1e8`. Record: `ARCH/20261222-m7-round1/`.

```text
Decision: Approved for merge
Subject: local branch refactor/225-unique-violation-helper, head 6c9c1e89040cb7b665945cce67a1a71a40bb4d4d, base 1252824bdcdfafde7884bd4756228f58cad375ad (not pushed, no PR)
Accepted specification: docs/superpowers/specs/2026-12-22-shared-unique-violation-helper-design.md (35faa13e…f894, unchanged at 3b18d40 and HEAD)
Accepted implementation plan: docs/superpowers/plans/2026-12-22-shared-unique-violation-helper-plan.md (986c5e2f…df92 at 3b18d40; only the M6 record appended afterwards)
Live configuration: n/a

Plan tasks reviewed:
- Task 0: ✓
- Task 1 (jobs swap, BR1): ✓
- Task 2 (catalog comments, 7/7/5 comment lines only): ✓
- Task 3 (helper comment; code with comments stripped is identical to BASE): ✓
- Task 4 (E1–E5): ✓, re-run independently
- Task 5: ✓ Steps 1–2; Step 3 (G1) correctly not performed

Verification evidence (re-run by the reviewer at 6c9c1e8, Node v20.20.0):
- E-J1 identity: empty diff. No importer of the removed jobs export at BASE.
- tsc --noEmit: exit 0.
- ESLint on the 5 SRC files and on "{src,test}/**/*.ts", no --fix: exit 0, silent.
- prettier --check on the 5 SRC files: pass.
- Full unit run: 106/106 suites, 1732/1732 tests.
- 7 E2E_SUITES on slice225_test: 109/109. L330 and the pricing races L890/L944/L1223 passed.
- git diff --name-only BASE..HEAD: 5 SRC files plus the spec and plan.
- before-tests.sha256 at HEAD: 239/239 OK.
- ARCH/m6-evidence SHA256SUMS: 36 OK.
- No Co-Authored-By or generated-by lines.

Review summary: The jobs swap is behavior-preserving. Catalog and helper changes are comment-only and technically accurate: reason (a) is not claimed to change outcomes, which matches typeorm 1.1.0; the pricing index list and the helper's user list match the code. All five Review Focus items were checked.
Blocking findings: None (no merge blockers)

Non-blocking observations:
- O1: the catalog translateUniqueViolation reads err.code without optional chaining. A null or undefined throw would raise a TypeError where the helper returns false, a third, pathological difference not named in the comment. manager.save never rejects with null. No action.
- O2: "Code only, by design here" asserts intent mildly but is consistent with spec §4.2 and §6.
- O3: spec §8 E1 still names `pnpm --filter api run lint` (--fix). The plan's read-only ESLint superseded it (M3 N4). Stale spec wording, no action in this slice.
- O4: named.js, progress.md and SHA256SUMS exist only in the archive. Expected.
- O5: scratch leftovers pre.sha, m5-225/ and m7-225/ remain for a later cleanup decision.

Gate: Merge per human/project norms. G1 push/PR still needs explicit owner approval, then Merge preflight. M8/M9 may follow.
```

#### Slice Completion Report (M7)

| Field | Result |
| --- | --- |
| Slice | #225 Shared unique-violation helper |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/225 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** (fresh independent reviewer) |
| M8 | Pending |
| M9 | Pending |
| Branch | `refactor/225-unique-violation-helper` (local only, not pushed) |
| PR | None (G1 not granted) |
| Status | **Ready for M8** |

##### Shipped

- Jobs uses the shared unique-violation helper. The catalog's three differing checks are kept and explained. The shared helper's comment is accurate. No behavior or test changed.

##### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed**: reviewer re-run, unit 1732/1732; seven e2e suites 109/109 on `slice225_test` |
| Typecheck | **Passed**: `tsc --noEmit` exit 0 |
| Lint | **Passed**: ESLint, no `--fix`, exit 0 |
| Build | N/A |
| Package validation | N/A |

##### Next Gate

**M8 — Refactoring**

### M8 — Refactoring (2026-12-22): **N/A**

The owner asked to "run m8-m10" and authorized M8 and M9. **Prerequisite:** M7 Approved for merge at `6c9c1e8`, by a fresh independent reviewer (record at `15ec586`).

```text
Decision: N/A
Scope considered: the five SRC files changed by this slice (spec §2); no other path.
Rationale:
- The slice is itself a behavior-preserving consolidation. The jobs copy was textually identical to the shared helper (E-J1) and is now gone, so no duplication remains to remove in jobs.
- The three catalog checks stay on purpose. Spec §4.2 shows each one behaves differently from the shared helper, and spec §5 inv. 4 and §6 forbid changing their logic. Merging them is a behavior change, not M8 work.
- The shared helper's code is unchanged by spec §5 inv. 3. Only its comment changed.
- No new structure, naming or control-flow problem was introduced. M7 raised no maintainability finding. O1 (the catalog `err.code` read without optional chaining) is a pre-existing, unreachable difference whose change would alter behavior, so it is outside M8.
Changes: none. No commit.
Verification: n/a. The M7-approved code is unchanged by this stage. `git diff --name-only 6c9c1e8 HEAD -- apps/` is empty.
```

### M9 — Documentation (2026-12-22) — **self-review**

This is a **self-review** by the M6 implementer of a docs-only edit, which `CLAUDE.md` permits for docs-only changes. **Prerequisite:** M7 Approved for merge, and M8 N/A.

```text
Decision: Complete
Subject: branch refactor/225-unique-violation-helper (local, not pushed; no PR)
Accepted specification: docs/superpowers/specs/2026-12-22-shared-unique-violation-helper-design.md
Accepted implementation plan: docs/superpowers/plans/2026-12-22-shared-unique-violation-helper-plan.md
M7: Approved for merge (fresh independent reviewer)
M8: N/A

Documentation scope:
- docs/superpowers/README.md (the design-records index) only.
- Considered and left unchanged:
  - docs/history/shipped-slices.md keeps notes for slices that changed the API's behavior, and this slice changes none (spec §5 inv. 1).
  - No current guide (docs/architecture, docs/development, docs/features, README.md, CONTRIBUTING.md, apps/api) mentions the unique-violation helper or the jobs and catalog copies (grep). Nothing is stale.
  - The spec and this plan are preserved as Accepted. M7 O3's stale `run lint` wording in spec §8 E1 is not edited: the spec is Accepted and authoritative, and the plan already supersedes that command (M3 N4).

Updated artifacts:
- docs/superpowers/README.md ← caused by the spec's Accepted Status and this plan's file:
  - a "Platform and API" row for the spec;
  - the plan count, 98 → 99.

Editorial changes:
- None

Content updates:
- An index row, Status "Accepted", describing the slice as the spec does: jobs uses the shared helper; catalog keeps its differing checks, each with a comment.
- The plan count, 99, which matches the 99 files in plans/.

Verification (m9-m10-checks.txt):
- Links: all 52 relative links in the README resolve, 0 broken.
- Headings: identical to BASE.
- Status consistency: the row's "Accepted" matches the spec's Status row.
- Cross-references: the spec is indexed exactly once; the plan count equals the file count.
- Terminology: "shared helper", "unique-violation" and `isPostgresUniqueViolation`, as in spec §3.
- Duplicates and outdated references: no duplicate row; no other doc describes the helper.
- Formatting: prettier --check on the README fails both at BASE and at HEAD (exit 1). The repository keeps its Markdown tables compact, and Prettier would pad every row of every table. This was already true before the slice, so the new row follows the file's existing compact style and Prettier is not run on it (m9-m10-checks.txt).

Gate: Documentation complete. Code, behavior and contracts are unchanged by this stage.
```

### M10 — Workflow Validation (2026-12-22): **N/A**

Process spec §2.12 applies M10 only when a slice changes workflow assets. This slice changes no file under `docs/workflows/`, and none of `workflow.yaml`, `.claude/` or `CLAUDE.md`: 0 files against `B` (`m9-m10-checks.txt`). It is not a configuration-change slice.

#### Slice Completion Report (M9)

| Field | Result |
| --- | --- |
| Slice | #225 Shared unique-violation helper |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/225 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** (fresh independent reviewer) |
| M8 | **N/A** |
| M9 | **Complete** (**self-review**, docs-only) |
| Branch | `refactor/225-unique-violation-helper` (local only, not pushed) |
| PR | None (G1 not granted) |
| Status | **Ready for closeout**, after these owner-approved steps: the push and PR (G1), all four required checks green on the pushed head, and the merge-preflight readiness run. M10 is N/A. |

##### Shipped

- The spec is indexed under "Platform and API" in the design-records index, and the plan count is 99.

##### Validation

| Check | Result |
| --- | --- |
| Tests | N/A for this stage. No code changed after M7, and the M7 reviewer's re-run passed. |
| Typecheck | N/A (no code change) |
| Lint | N/A (no code change). prettier --check on the README already failed at BASE (compact tables, see M9); unchanged by this slice. |
| Build | N/A |
| Package validation | N/A |

##### Next Gate

**Closeout**: G1 push and PR (owner approval), then the merge preflight.
