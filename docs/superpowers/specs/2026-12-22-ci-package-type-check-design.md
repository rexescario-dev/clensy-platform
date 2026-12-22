# Type-check the Workspace Packages in CI — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** (revision 1), 2026-12-22 (M3 round 1). **Amendment A1: Accepted**, 2026-12-22 (M3), against #169. The unchanged remainder stayed Accepted throughout. |
| M3 decision | **Accepted** — 2026-12-22, by a fresh independent reviewer (most capable model, not the author), on the owner's instruction to run M2 and M3. Reviewed revision 1, uncommitted, SHA-256 `662f9f93c8cd0427e1499660f6d4bd6b7fd5de830aeb74ebeefe72959e01621f`, taken before this row and the Status row were filled in. No design blockers. The reviewer re-ran the §1.1 baseline on `990da7e` and got the same result. Non-blocking notes carried into M4 as hints. **N1:** the §1 thesis says "every file in those packages". Coverage is the `tsconfig` `include` (`src/**`), as invariant 5 says. The step comment and the docs must not claim more. **N2:** #140's spec is Accepted and relied upon, despite this table's "No Accepted specification" wording. **N3:** M4 names the exact negative-control edit and the expected diagnostic (file:line). **N4:** E3 records that `Type-check apps/web` passed on the control commit. **N5:** pnpm bails on the first failure, so E2's "exactly four" comes from the passing run. **N6:** E1 is re-run on the actual base `3614674` or later. **N7:** the §7.2 fallback covers only `packages/client/src/session-signal.test.ts`. Any other failure stops M6 and returns to the owner. **N8:** optionally clarify that root `pnpm build` is not the CI type-check (`testing-and-ci.md` line 15). **N9:** the plan includes the closeout inventory. **N10:** an update merge from `main` that touches `.github/**` forces a fresh M7. **N11:** the negative-control push and the revert push are separate owner-approval points. This decision authorizes M4 planning only. It does not authorize implementation, commits or pushes. |
| Amendment A1 M3 decision | **Accepted**, 2026-12-22, by a fresh independent reviewer on the most capable model who had not been involved in the slice before. No design blockers. Reviewed file SHA-256 `e668e7b5bf9d3d406c1da74a98c3e2bf454e8feca9ea42f5accafd298d73cedc`, taken before this row and the Status row were updated. The reviewer verified the corrected facts against `turbo.json` history, the package dependencies and the Test logs of runs 51005374242 and 51006717206. Record: `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/169/20261222-m3-a1-round1/`. Carried as hints:<br>- **A1-N1**, the implemented artifacts that conflict with A1 and must change: the `ci.yml` step comment (`380ab48`); the plan's Task 1 comment text and its Task 4 "Test is expected to pass" line, which need a plan amendment at M4 and M5; the PR #276 description; and the M6 record's E3 wording. The docs do not conflict.<br>- **A1-N2**, `test.dependsOn: ["^build"]` originates in `fd30953` (2026-08-13), not `bfbb67e`.<br>- **A1-N3**, read §1.1's "before any workspace's tests run" as "before a workspace's tests run".<br>- **A1-N4**, the archive path in the row below is under `/home/rex/Project/ContextForge/repositories/clensy-platform/`.<br>- **A1-N5**, §7.3's last sentence also constrains docs and records.<br>- **A1-N6**, the remainder stays Accepted whatever A1's outcome.<br><br>This decision authorizes no push, PR edit, issue comment or merge. |
| Amendment A1 | Opened 2026-12-22 by the owner's decision (Option A) after M6 evidence E3: CI run [51006717206](https://github.com/rexescario-dev/clensy-platform/actions/runs/51006717206) on the negative-control commit `99574c9`. On that run the **Test** job failed with the same TS2344 as the new Lint step. Root cause: `turbo.json` `"test": { "dependsOn": ["^build"] }`. **What A1 changes:** the factual background (§1, §1.1), the reason for the step (new §7.3), the §4.2 comment contract, two added goals (§6), the E3 expectation (§8) and acceptance criterion 7 (§9). It also adds a §2 informative bullet. **What A1 does not change:** the step itself (§4.1), the docs contract (§4.3), the invariants (§5), the approach decision (§7.1), the fallback (§7.2), the evidence items E1, E2, E4 and E5, and acceptance criteria 1–6. Revision 1's text and its M3 record are kept in the evidence archive (`evidence/169/20261222-m3-round1/spec-as-recorded.md`) and in git history (`0a401bc`). |
| Date | 2026-12-22 |
| Document kind | Process specification (small). It defines which type-checks CI runs on a pull request. It changes no product behavior. |
| Tracking issue | [#169](https://github.com/rexescario-dev/clensy-platform/issues/169) "Type-check the workspace packages in CI". Recorded as non-blocking observation 1 in the #157 M10 record (`docs/superpowers/plans/2026-10-10-laundry-ui-foundation-plan.md`). |
| Depends on | No Accepted specification. **Relies upon**, unchanged: the four CI jobs and their names in `.github/workflows/ci.yml`, made a contract by [Required CI Checks on `main`](2026-10-06-required-ci-checks-design.md) (#140) §5 invariant 3. This spec adds a step inside the `Lint` job and changes no job name, so it **relies upon** and does not change that contract. |
| Followed by | None. |
| Owner decisions (2026-12-22) | Approach approved in brainstorming: one step in the `Lint` job running `pnpm --filter "./packages/**" run --if-present build`. The owner's conditions are carried into §2, §5 and §8. Document the convention that a package's `build` script must stay suitable for CI type-checking (§4.3). The approval covered writing this Draft and preparing it for design review. It did not authorize implementation, commits, pushes, a PR or the negative-control run. |
| Slice type | CI configuration and docs only (`.github/workflows/ci.yml`, Markdown). Under `CLAUDE.md`, M7 may be a self-review labelled **self-review**, as #169 states. If the slice ends up touching application or test code (§7.2), a fresh independent reviewer is required. No live setting outside the repository changes, so the [configuration-change convention](../../workflows/conventions/configuration-change.md) does not apply. |

## 1. Primary question and thesis

**Question:** How does CI catch type errors in `packages/*`, including type-level assertions in package test files?

**Thesis:** Add one step to the CI `Lint` job, right after `Type-check apps/web`. It runs the `build` script, which is `tsc --noEmit`, in every workspace package under `packages/` that has one. Each such package's `tsconfig.json` includes all of `src`, test files too, so the step type-checks the files those configurations include. *(A1)* CI's `Test` job already runs these same four `build` scripts indirectly, through Turborepo's `test.dependsOn: ["^build"]` (§1.1). This step makes the package type-check explicit: it covers every package with a `build` script whatever the Turborepo dependency graph says, and it reports a package type error in a named `Lint` step (§7.3). The packages are found by a path filter, not a list, so a future package with a `build` script is checked without editing CI. In exchange, a package's `build` script must stay a type-check that is safe and fast to run in CI. The repository's developer docs state that convention.

### 1.1 Background (state on `main` at `990da7e`, verified 2026-12-22)

- **CI type-checks the apps in `Lint`, and the four packages only indirectly, in `Test`.** *(A1: corrected. Revision 1 said "CI type-checks only the apps".)*
  - The `Lint` job in `.github/workflows/ci.yml` runs `pnpm install --frozen-lockfile`, `pnpm run lint`, then `Type-check apps/api` (`pnpm --filter api exec tsc --noEmit`) and `Type-check apps/web` (`pnpm --filter web exec tsc --noEmit`).
  - The `Test` job runs `pnpm run test`, which is `turbo run test`. `turbo.json` has `"test": { "dependsOn": ["^build"] }`, so before any workspace's tests run, Turborepo runs `build` in each workspace that one depends on. `apps/web` depends on `@clensy/client`, `@clensy/ui`, `@clensy/validation` and `@clensy/web`. So their `build` (`tsc --noEmit`) runs in the `Test` job, over each package's `tsconfig` `include`, test files too.
  - This has been the configuration since at least `bfbb67e` (2026-08-14), so it was in place at `8cdd6b1`, the state #169 describes. It is visible in the `Test` logs of the slice's CI runs, as `@clensy/{validation,client,ui,web}:build` groups.
  - Vitest itself does not type-check.
- **`apps/web`'s `tsc` does not cover package tests.** It reaches the package **source** that `apps/web` imports. It never reaches a package's test files, or package source that `apps/web` doesn't import.
- **The #169 example is already caught.** *(A1: corrected. Revision 1 said "A real gap exists" and that only a local build catches an extra key.)* `packages/web/src/laundry/laundry-order-progress.test.tsx:160` asserts `expectTypeOf<keyof typeof laundry.progress.terminal>().toEqualTypeOf<LaundryTerminalStatus>()`. An extra catalog key fails that assertion. Before this slice, CI caught it in the `Test` job, through `@clensy/web#build`. M6 evidence E3 shows it: on the negative-control commit, `Test` failed with `laundry-order-progress.test.tsx(160,74): error TS2344`. #169's premise, that CI never type-checks `packages/*` and that only a local build catches an extra key, is therefore wrong for the four packages with a `build` script.
- **What remains uncovered today.** The indirect coverage holds only while two things stay true:
  - a package is a dependency of some workspace that has a `test` script;
  - `turbo.json` keeps `test.dependsOn: ["^build"]`.
  A package with a `build` script that no tested workspace depends on would not be type-checked by CI. Today there is none.
- **Packages.** `pnpm-workspace.yaml` lists `apps/*` and `packages/*`. `packages/` holds nine workspace packages:

  | Package | `build` script | `tsconfig.json` `include` |
  | --- | --- | --- |
  | `@clensy/client` | `tsc --noEmit` | `["src"]` |
  | `@clensy/ui` | `tsc --noEmit` | `["src"]` |
  | `@clensy/validation` | `tsc --noEmit` | `["src"]` |
  | `@clensy/web` | `tsc --noEmit` | `["src"]` |
  | `@clensy/auth`, `@clensy/config`, `@clensy/domain`, `@clensy/graphql`, `@clensy/testing` | none | no `tsconfig.json` |

- **Local baseline (pnpm 10.30.3, Node 20.20.0, on `990da7e`).** This is baseline evidence only, not proof that CI passes:
  - `tsc --noEmit` in each of `client`, `ui`, `validation` and `web`: exit 0, no diagnostics. The 3 `@clensy/client` errors in #169 (`Cannot find module 'vitest'` and two implicit `any`s) do not reproduce. That supports #169's reading that they came from a stale local install.
  - `pnpm --filter "./packages/**" ls --depth -1` selects exactly the nine `packages/*` projects ("Scope: 9 of 12 workspace projects"). The three projects left out are the root and `apps/api` and `apps/web`.
  - `pnpm --filter "./packages/**" run --if-present build` runs `tsc --noEmit` in exactly `client`, `ui`, `validation` and `web`, skips the five script-less packages without error, and exits 0 in about 8 seconds.
- **`origin/main` has moved since** to `3614674` (#275), which changes `packages/ui` source. M6 repeats the baseline on its own base commit.
- **The root `build` is not suitable.** Root `pnpm run build` is `turbo run build`. That would also run `apps/web`'s `next build` and `apps/api`'s `nest build`. #169 puts `next build` out of scope.
- **Docs list the type-checks.** `CONTRIBUTING.md` (lines 24–25) and `docs/development/testing-and-ci.md` (the command table, lines 13–14, and the Lint row of the CI-jobs table, line 41) name only the `apps/api` and `apps/web` type-checks.

## 2. Scope

### In scope (normative)

1. One new step in the `Lint` job of `.github/workflows/ci.yml` (§4.1).
2. A comment above that step, in the style of the two neighboring type-check comments (§4.2).
3. Documentation of the step and of the `build`-script convention in `CONTRIBUTING.md` and `docs/development/testing-and-ci.md` (§4.3).
4. Evidence that the step runs on the PR head and passes, and that it fails CI on a type error in a package test file (§8).

### Informative

- The step also type-checks package source that `apps/web` does not import. That is intended.
- If a package's `tsconfig.json` is later narrowed to exclude test files, this step stops covering them. §4.3 covers this.
- *(A1)* While `turbo.json` keeps `test.dependsOn: ["^build"]`, the `Test` job also runs the same four `build` scripts. A package type error then fails both `Lint` and `Test`. The duplicated time is a few seconds. Changing `turbo.json` to remove the duplication is out of scope.

### Out of scope (normative)

- Running `next build` or `nest build` in CI, or the root `pnpm run build`.
- Adding `build` scripts, `tsconfig.json` files or tests to the five script-less packages.
- Renaming the packages' `build` script, for example to `typecheck`.
- Changing lint rules, or any existing CI step, job, job name, trigger or service.
- Changing the `main: required CI checks` ruleset.
- Turbo caching of the type-check in CI.
- Any change to application code or to tests' behavior, except the bounded fallback in §7.2.

## 3. Terminology

- **Package** — a pnpm workspace project whose directory is under `packages/`.
- **Package type-check step** — the CI step this spec adds (§4.1).
- **`build` script** — the `scripts.build` entry of a package's `package.json`. In every package that has one today, it is `tsc --noEmit`.
- **Negative control** — a throwaway commit on the PR branch that adds a deliberate type error to a package test file, to show that the package type-check step fails CI on it. It is reverted before review (§8, E3–E4).

## 4. Contracts

### 4.1 The step

| Property | Value |
| --- | --- |
| File | `.github/workflows/ci.yml` |
| Job | `lint` (check-run name `Lint`) |
| Position | Immediately after the `Type-check apps/web` step, as the last step of the job. |
| `name` | `Type-check packages` |
| `run` | `pnpm --filter "./packages/**" run --if-present build` |

The command's parts carry these meanings:

- `--filter "./packages/**"` selects workspace projects by directory under `packages/`. It never selects the root, `apps/api` or `apps/web`.
- `run --if-present build` runs each selected package's `build` script, and skips a package without one without failing.
- pnpm's recursive run exits non-zero when any selected package's script fails. That makes the step, and so `Lint`, fail. §8 E3 shows this in CI.

### 4.2 The step comment

The comment says why the step exists, in the style of the two type-check comments next to it. *(A1: revision 1 required the comment to call this "the only CI check" of package type errors. That is false, and the comment MUST NOT say it.)* The comment states:

- the step type-checks the files each package's `tsconfig` includes, test files too, including type assertions such as `expectTypeOf` (#169);
- the `Test` job reaches package builds only through Turborepo's `test.dependsOn: ["^build"]` graph, while this step covers every package with a `build` script, independent of that graph, and names the failure in `Lint`;
- the step runs each package's `build` script, so that script must stay a type-check.

The comment MUST NOT claim that the step is the only CI check of package type errors, or that it catches anything the `Test` job does not catch today.

### 4.3 Documentation

- `CONTRIBUTING.md`: the local type-check commands also list `pnpm --filter "./packages/**" run --if-present build`.
- `docs/development/testing-and-ci.md`: the command table gets a row for that command. The `Lint` row of the CI-jobs table adds the packages. A short note states the **`build`-script convention**: in a package under `packages/`, the `build` script MUST stay a side-effect-free type-check (`tsc --noEmit` today) whose `tsconfig.json` covers the package's test files. CI runs it on every pull request. A package that needs a real build gives that a different script name, or changes this step and its docs in the same pull request.

These docs describe the step. They do not need to quote the workflow file.

## 5. Invariants and boundaries

1. **Existing CI is unchanged.** Every existing step, job, job id, job `name:`, trigger and service in `ci.yml` stays byte-for-byte as it is. The diff to `ci.yml` only adds lines: the step and its comment. In particular, the four check-run names `Lint`, `Test`, `Release gate` and `API e2e` are unchanged, so the [required-checks ruleset](2026-10-06-required-ci-checks-design.md) needs no change.
2. **No root build.** The step MUST NOT run the root `pnpm run build` or `turbo run build`, or anything that runs `next build` or `nest build`.
3. **Exact selection.** The step's filter selects exactly the workspace projects under `packages/`. On the slice's base it runs `build` in exactly `client`, `ui`, `validation` and `web`.
4. **Script-less packages do not fail.** A package without a `build` script is skipped and does not fail the step.
5. **Failure propagates.** A type error in any file in a checked package's `tsconfig` `include`, test files included, makes the step and the `Lint` job fail.
6. **No exclusions.** No package with a `build` script is excluded from the step, `@clensy/client` included.
7. **The merged head has no deliberate type error.** The negative control is reverted before review, and the head M7 reviews passes the step.
8. **No application change.** No file under `apps/**` or `packages/**` changes, except under the fallback in §7.2.

## 6. Goals and non-goals

**Goals**

1. CI fails on a type error in any `packages/*` file that a package's `tsconfig` includes, test files included.
2. A future package with a `build` script is covered without a CI edit.
3. The `Lint` job's runtime grows by seconds, not minutes.
4. *(A1)* CI's package type-check does not depend on `turbo.json`'s `test` dependency graph, or on which workspaces depend on a package.
5. *(A1)* A package type error fails a dedicated, clearly named `Lint` step, `Type-check packages`.

**Non-goals**

- Making `build` a real build in any package.
- Type-checking packages that have no `tsconfig.json`.
- Changing how developers run type-checks locally, beyond documenting the new command.

**Anti-goals** (failure even if CI is green)

- A green step that checked nothing, for example a filter matching no package. §8 E2 and E3 rule this out.
- Using the step as a reason to change a package's `build` into something slow or with side effects.

## 7. Rationale

### 7.1 Approaches considered

| Approach | Trade-off | Decision |
| --- | --- | --- |
| **A. Path filter, `--if-present build`** | Covers future packages automatically. Relies on `build` meaning "type-check" in packages, which §4.3 makes an explicit convention. | **Chosen** (owner, 2026-12-22). |
| B. Explicit list of the four packages | Nothing implicit, but a new package is unchecked until someone remembers to add it. That gap is the same kind #169 is about. | Rejected. |
| C. Root `pnpm run build` / `turbo run build` | Runs `next build` and `nest build`: slow, and out of scope. | Rejected. Invariant 2. |
| D. A new `typecheck` script in each package | The clearest name, but it changes four `package.json` files and how developers run type-checks, beyond #169's scope. | Rejected for this slice. Open to a later issue. |

The step goes in `Lint` beside the two other type-checks. A new job would add a check-run name that the ruleset would then have to require. That is out of scope (invariant 1).

### 7.2 `@clensy/client` fallback

#169 requires `@clensy/client` to pass on a clean install, and forbids excluding it. The local baseline passes. If CI still reports type errors in `packages/client/src/session-signal.test.ts` on a clean `pnpm install --frozen-lockfile`, the slice fixes that file's typing in the same PR, without changing what the test checks. That change touches test code under `packages/**`. It then counts as application code under `CLAUDE.md`, and M7 needs a fresh independent reviewer.

### 7.3 Why the step is still wanted *(A1)*

Revision 1 justified the step by a gap that does not exist today (§1.1). The step is kept for three reasons. The owner chose to continue on that basis, as Option A, on 2026-12-22.

1. **Explicit package-wide coverage.** It type-checks every package under `packages/` that has a `build` script, including a future package that no tested workspace depends on. Through Turborepo's graph, such a package would not be checked.
2. **Protection against `turbo.json` changes.** If `test.dependsOn` stops including `^build`, for example to speed up tests, the indirect coverage disappears without anyone noticing. This step does not depend on it.
3. **Clear failure attribution.** A package type error fails `Lint` at `Type-check packages`, instead of only surfacing in `Test` among the test output.

The step does not add detection for any defect the `Test` job catches at the slice's base, including the #169 extra-key example. No record, comment or doc may claim that it does.

## 8. Required evidence

The plan (M4) states how each item is produced. The M6 record keeps each one separately:

- **E1. Base baseline.** On the slice's base commit: each package's `tsc --noEmit` result, and the local result of the step's command. Baseline only.
- **E2. Selection.** The step's CI log on the PR shows `build` running in exactly `client`, `ui`, `validation` and `web`, and no other package failing.
- **E3. Negative control.** A throwaway commit adds one extra key to `laundry.progress.terminal`, or makes another deliberate type error in a package test file. The CI run on that commit shows `Lint` failing at `Type-check packages` with the expected diagnostic, while `apps/web`'s type-check step passes. Record the run URL and commit. *(A1)* The `Test` job is expected to fail too, with the same diagnostic, through `@clensy/web#build` (§1.1). E3 is judged on the `Lint` job. The record states the `Test` outcome separately, and does not describe the `Test` failure as caused by the new step.
- **E4. Revert.** A separate commit reverts the negative control. The CI run on the PR head after it shows all four required checks passing, `Type-check packages` included. Record the run URL and commit. The final diff of the PR contains no part of the negative control.
- **E5. Diff shape.** The PR's `ci.yml` diff only adds lines (invariant 1).

Pushing the negative-control commit is an external write. It needs the owner's approval at M6, like any other push.

## 9. Acceptance criteria for this specification

This specification may move from Draft to Accepted when M3 finds that:

1. The step's file, job, position, name and command are pinned exactly (§4.1).
2. The invariants preserve every existing CI step and job name, and exclude the root build (§5).
3. The `build`-script convention and its docs locations are stated (§4.3).
4. The evidence separates the baseline, the negative control and the revert (§8).
5. The `@clensy/client` fallback and its effect on M7 reviewer independence are stated (§7.2).
6. Nothing in it contradicts the [required-checks spec](2026-10-06-required-ci-checks-design.md) or #169's acceptance criteria.
7. *(A1)* The factual background matches the repository, including the `Test` job's indirect package type-check. The rationale for the step (§7.3) does not rest on the corrected claim. The §4.2 comment contract forbids "only check" claims.
