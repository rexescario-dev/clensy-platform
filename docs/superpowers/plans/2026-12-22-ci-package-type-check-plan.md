# Type-check the Workspace Packages in CI — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** (revision 4), 2026-12-22 (M5 round 5). |
| M5 decision | **Accepted (revision 4)**, 2026-12-22, by the same independent reviewer's round 5 decision (no plan blockers). Round 5 was scoped to the round 4 findings. It covers revision 4 draft 2 as reviewed, SHA-256 `6ca3c300fb129e42cee11ad1d82d41acce68bb7c1fef5063f6a46da6d2f4405a`, taken before this row, the Status row and the M5 history row were updated. Carried as hints:<br>- **R5-N1**, Task 5a Step 3 commits this plan with its round 4 and round 5 rows;<br>- **R5-N2**, the `-B6` window fits the 5-line comment.<br>This acceptance authorizes none of G4, GP, GF, the M6 record push, any archive commit or push, a merge or cleanup.<br>**Earlier, revision 3:** Accepted (revision 3) — 2026-12-22, by the same independent reviewer's round 3 decision, scoped to the owner safeguards S1–S4 (no plan blockers). It covers revision 3 as reviewed, SHA-256 `49ac20362b9a620bead736a5cac80b5086f76f184724c08be40ec7be0bb2231c`, taken before this row, the Status row and the M5 history row were updated. S1–S4 are each confirmed as incorporated. Nothing else changed from revision 2. Carried into M6 as hints: **R3-N1**, "G-M6" means the Task 6 Step 2 push approval. **R3-N2**, "if Task 0 Step 2 moved the base" and similar wording means "if an owner-approved update merge happened"; after one, find insertion points by content. **R3-N3**, run `git diff --name-only B..HEAD -- packages/` in Task 5 Step 1. **R3-N4**, no `Co-Authored-By` trailer or generated-by line, whatever any harness reminder asks. This acceptance authorizes none of G0–G3, GF or the M6 record push, and no removal from the closeout inventory. **Earlier, revision 2:** accepted 2026-12-22 by the fresh independent reviewer's round 2 decision (no plan blockers), on the owner's instruction to run M5. The decision covers revision 2 as reviewed, SHA-256 `e3d7d5b633c890ed1c6924b00c726a578cbc35f1c4d24bc4ba9b1fc16f8bab77`, taken before this row, the Status row and the M5 history row were updated. Carried into M6 as hints: **R2-N1**, `grep -c` exits 1 when it prints `0`: judge Task 5 Step 5 by the printed count, and do not chain it with `&&` or run it under `set -e`. **R2-N2**, in Task 5 Step 1 use `git diff --name-only BASE..HEAD -- packages/`. This acceptance authorizes none of G0–G3 and no removal from the closeout inventory. M6 begins only when the owner authorizes implementation (G0). |
| M5 history | **Round 5** (same reviewer, 2026-12-22, revision 4 draft 2, `6ca3c300…`): **Accepted**. B1 and B2 resolved, tested in a scratch repository. Record: `ARCH/20261222-m5-round5/`. **Round 4** (same reviewer, 2026-12-22, revision 4 draft 1, `562021fd…`, scoped to A1 and P4-1 to P4-7): **Returned for Revision**. **B1**: Task 5a's `only check` grep could not pass, because the unchanged apps/api and apps/web comments must keep that wording. **B2**: the P4-6 constraint inverted the spec's sense. Record: `ARCH/20261222-m5-round4/`. **Round 3** (same reviewer, 2026-12-22, revision 3, `49ac2036…`, scoped to S1–S4): **Accepted**. Diffed against revision 2 as reviewed (`e3d7d5b6…`). Record: `ARCH/20261222-m5-round3/`. **Round 2** (same reviewer, 2026-12-22, revision 2): **Accepted**. B1 and B2 are resolved. The reviewer replayed Tasks 0–2, `NC` and the revert in a scratch repository built from `git archive 3614674`: E5 and the no-leak checks give their expected results. Record: `ARCH/20261222-m5-round2/`. **Round 1** (fresh independent reviewer, 2026-12-22, reviewed revision 1, SHA-256 `093abf13f8be3f473211846253ce4538a57387f74da233236e5f91d135ccf06d`): **Returned for Revision**. **B1** (executability, E3): inserting `EXTRA` after `REJECTED:` breaks ESLint `sort-keys` in `packages/web`. CI's `pnpm run lint` would then fail before either type-check step runs. **B2** (verification, E5): `git diff BASE..HEAD \| grep -c EXTRA` counts this plan's own text. Notes P-N1 to P-N7. Record: `ARCH/20261222-m5-round1/`. |
| Revision history | Revision 4 (2026-12-22) applies the accepted spec Amendment A1 to this plan, limited to the conflicts listed in A1-N1, on the owner's authorization. Its base is revision 3 as recorded, SHA-256 `2633078a55b19857f86d78dc3b71426e6086154b7bcd2210058931ed6619c3d6`. The changes:<br>- **P4-1**, Task 1: the revision 3 comment text is kept as executed, marked superseded, with a pointer to Task 5a.<br>- **P4-2**, new **Task 5a**: rewrite the `ci.yml` step comment to the amended §4.2, commit it with the A1 spec record, push under a new gate **G4**, and re-check the final head.<br>- **P4-3**, Task 4: the Test-job expectation now says Test fails too, through `@clensy/web#build`, and E3 is judged on Lint.<br>- **P4-4**, Task 6 Step 1: E3 is reported as "Lint matched; Test also failed", never as matching every predicted job outcome. The gates recorded include G4 and GP.<br>- **P4-5**, Gates table: **G4**, plus **GP**, the PR #276 description edit.<br>- **P4-6**, Global Constraints: no "only check" or new-detection claim.<br>- **P4-7**, the Implements row and Traceability gain A1.<br>Every other task, gate, evidence item, expected result and the scope are unchanged.<br>M5 round 4 returned draft 1 (`562021fd…`). Draft 2 fixes it:<br>- **B1**: Task 5a Step 2's `only check` check is scoped to the new comment block. The unchanged apps/api and apps/web comments keep their own wording under invariant 1, and the no-removed-lines check runs again.<br>- **B2**: the P4-6 constraint follows the spec's sense.<br>- Notes adopted: R4-N1 (this history text restored), R4-N2 (Task 5a Step 1), R4-N3 (Task 5a Step 6) and R4-N4 (Task 5a Step 3). Revision 3 (2026-12-22) applies four owner execution safeguards from the M6 readiness assessment, and nothing else. Its base is the current file, SHA-256 `79cbb43d5b679f10a8e0fec2123ee78f5b9dd8c5ebc0ccb6708f09a1b9d3a4d8`: revision 2 as reviewed (`e3d7d5b6…`), plus the M5 acceptance rows. **S1, Task F push:** a new gate GF. A push that contains the Task F commit needs GF, which names that commit. G1, G2, G3 and G-M6 never cover it (Gates table and the sentence after it, Task F Step 3). **S2, G2 declined:** the `git reset --hard` is removed. The `NC` commit is kept locally and nothing is pushed, reset, rewritten or reverted until the owner decides (Task 4 Step 3). **S3, E5 base:** `B` defaults to `BASE`. After an owner-approved update merge from `main`, `B=$(git rev-parse <merge>^2)` of the latest such merge, per `CLAUDE.md` merge preflight. Task 5's comparisons use `B..HEAD` (Shared definitions, Task 5 Steps 1 and 5). **S4, attribution:** no session attribution line in the PR description, no "Generated with Claude Code", no `Co-Authored-By` trailer (Global Constraints, Task 3 Step 2). Revision 2: applies M5 round 1. **B1:** the mutation goes between `DAMAGED:` and `LOST:` (after line 511). Task 4 Step 1 adds `pnpm run lint`. Task 4 Step 5 requires every Lint step before `Type-check packages` to succeed. The pre-validation record is updated. **B2:** the no-leak check excludes `docs/superpowers/` (Task 5 Step 5). **Notes adopted:** P-N1 (Task 2 Step 5), P-N2 (pre-validation, Task 0 Step 2), P-N3 (Task 5 Steps 1 and 5), P-N4 (pre-validation), P-N5 (Task 4 Step 3), P-N6 (closeout inventory). The step, the docs text, the gates and the evidence items are unchanged. |
| Date | 2026-12-22 |
| Tracking issue | [#169](https://github.com/rexescario-dev/clensy-platform/issues/169) |
| Branch | `ci/169-package-typecheck`, from `origin/main` at `3614674` (`36146742e52865f2f56ea9c2ce4f2c02eb279cf6`), no upstream configured. Worktree: `.worktrees/169-package-typecheck`. |
| Scope | Files: `.github/workflows/ci.yml`, `CONTRIBUTING.md`, `docs/development/testing-and-ci.md`, the spec and this plan. No file under `apps/**` or `packages/**`, except under the conditional Task F (spec §7.2). |
| Implements (Accepted) | [Type-check the Workspace Packages in CI — Design](../specs/2026-12-22-ci-package-type-check-design.md), including **Amendment A1** (Accepted at M3, 2026-12-22; the reviewed file is SHA-256 `e668e7b5bf9d3d406c1da74a98c3e2bf454e8feca9ea42f5accafd298d73cedc`; record `ARCH/20261222-m3-a1-round1/`). Before A1: Status **Accepted** (revision 1, M3 round 1, 2026-12-22). The reviewed text has SHA-256 `662f9f93c8cd0427e1499660f6d4bd6b7fd5de830aeb74ebeefe72959e01621f`, from before the Status and M3 decision rows were filled in. It carries M3 notes N1–N11. |
| Relies on (Accepted) | [Required CI Checks on `main`](../specs/2026-10-06-required-ci-checks-design.md) (#140): the four check-run names. This plan relies on it and does not change it. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. The comment and documentation wording, the evidence file names and the task order are planning decisions, not product semantics. |
| M7 reviewer | CI configuration and docs only, so under `CLAUDE.md` a **self-review**, labelled as such, is permitted (spec "Slice type"). Two things require a **fresh independent reviewer on the most capable model** instead: Task F running, because test code under `packages/**` counts as application code, or the owner asking for one. |

**Goal:** Add a `Type-check packages` step to the CI `Lint` job that runs each `packages/*` package's `build` (`tsc --noEmit`) script, and document the step and the `build`-script convention. Prove the step with a passing run, a reverted negative control and a diff-shape check (spec §4, §8).

**Architecture:** One added step and its comment in `ci.yml` (Task 1). Doc edits in two files (Task 2). Then three pushes, each separately approved by the owner: the branch with a PR (Task 3, E2), the negative control (Task 4, E3) and its revert (Task 5, E4 and E2 on the final head). Evidence goes to `$EV`, then to the evidence archive.

**Tech Stack:** GitHub Actions, pnpm 10.30.3, Node 20, TypeScript `tsc --noEmit`, Vitest's `expectTypeOf`.

**Spec:** `docs/superpowers/specs/2026-12-22-ci-package-type-check-design.md`

**Pre-validation (partial).** During planning (2026-12-22), on the worktree at `3614674`, after `pnpm install --frozen-lockfile` (Node 20.20.0, pnpm 10.30.3):
- `./node_modules/.bin/tsc --noEmit` in each of `packages/{client,ui,validation,web}`: exit 0, no output.
- `pnpm --filter "./packages/**" ls --depth -1` lists exactly nine projects, `@clensy/{auth,client,config,domain,graphql,testing,ui,validation,web}`.
- `pnpm --filter "./packages/**" run --if-present build` prints "Scope: 9 of 12 workspace projects", then `build$ tsc --noEmit` and `build: Done` for exactly `packages/{client,ui,validation,web}`, and exits 0.
- **Negative-control dry run, outside the repository.** `packages/web/src`, `tsconfig.json` and `package.json` were copied to the session scratchpad, and `node_modules` was symlinked. The unmutated copy passed `tsc --noEmit`, exit 0. With the original revision 1 mutation (after `REJECTED:`) it exited 2 with exactly one diagnostic: `src/laundry/laundry-order-progress.test.tsx(160,74): error TS2344: Type '"CANCELLED" | "DAMAGED" | "LOST" | "REFUNDED" | "REJECTED"' does not satisfy the constraint '"Expected: literal string: CANCELLED, Actual: literal string: EXTRA" | …'`. No repository file was modified.
- **Revision 2 mutation, M5 round 1 reviewer**, in a full scratch mirror of the worktree with `node_modules` symlinked. With `EXTRA` between `DAMAGED:` and `LOST:`: root `pnpm run lint` exit 0; `packages/web` `tsc --noEmit` exit 2 with the same single TS2344 at `laundry-order-progress.test.tsx(160,74)` naming `Actual: literal string: EXTRA`; `pnpm --filter api exec tsc --noEmit` and `pnpm --filter web exec tsc --noEmit` exit 0; `@clensy/web` tests 21 files, 1867 passed. The revision 1 placement failed `sort-keys` (`515:7 … 'EXTRA' should be before 'REJECTED'`).

**Not run:** every command that depends on Task 1–2 edits; all CI runs. The CI run on `NC` remains the evidence for E3. The local runs above are pre-validation only.

## Global Constraints

- The step is exactly: job `lint`; position immediately after `Type-check apps/web`, as the job's last step; `name: Type-check packages`; `run: pnpm --filter "./packages/**" run --if-present build` (spec §4.1).
- Every existing step, job, job id, job `name:`, trigger and service in `ci.yml` stays byte-for-byte. The `ci.yml` diff adds lines only. No new job (spec §5 inv. 1, §7.1).
- Never run the root `pnpm run build`, `pnpm build`, `turbo run build`, `next build` or `nest build`, in CI or as verification (spec §5 inv. 2).
- No package with a `build` script is excluded. `@clensy/client` is included (spec §5 inv. 6).
- Coverage is the files in each checked package's `tsconfig.json` `include` (`src` today), not every file under `packages/`. No comment or doc says more (M3 N1).
- *(Revision 4, spec A1 §4.2 and §7.3)* No comment, doc, PR text or record claims either of two things: that the step is the only CI check of package type errors, or that it catches anything the `Test` job does not already catch at the slice's base. It adds no new detection (spec §4.2, §7.3). The `Test` job type-checks the same four packages through Turborepo's `test.dependsOn: ["^build"]`. Recording that the step fails on the negative control, as E3 does, is not such a claim.
- No file under `apps/**` or `packages/**` changes, except under Task F (spec §5 inv. 8, §7.2).
- The head M7 reviews contains no part of the negative control (spec §5 inv. 7).
- The `build`-script convention text in §4.3 is preserved as stated there.
- No commit message has a `Co-Authored-By` trailer, and the PR description has no "Generated with Claude Code" line or other generated-by attribution (owner's global instructions; S4).
- Every external write (push, PR create or edit) is ONE command line: the Context Forge configuration guard, then `&&`, then the write. It runs only after the owner's explicit approval of that specific write (gates G1–G3 below).

## Review Focus

1. **A green step that checked nothing.** The filter could match no package, or `--if-present` could skip all of them. Task 3 Step 4 and Task 5 Step 4 check the log for all four `build$ tsc --noEmit` lines.
2. **A failure hidden by an earlier step.** Lint steps run in order. If `Type-check apps/web` fails on the control commit, the new step never runs and E3 proves nothing. Task 4 Step 5 requires that step's conclusion to be `success`.
3. **A control that fails for the wrong reason.** Task 4 Step 5 requires the TS2344 diagnostic at `laundry-order-progress.test.tsx(160,74)`, not just any Lint failure.
4. **Bail hides other packages.** pnpm's recursive run stops at the first failure, so E3's log may not list all four packages (M3 N5). E2 comes from passing runs only.
5. **The control leaks into the final head.** Task 5 Step 5 checks the final diff for `EXTRA` and for any change to `laundry.ts`.

## Shared definitions

- `WT=/home/rex/Project/clensy-platform/.worktrees/169-package-typecheck`
- `EV=$WT/.superpowers/sdd/2026-12-22-ci-package-type-check-plan/evidence` (ignored by `.gitignore` `.superpowers/`)
- `ARCH=/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/169/`
- `BASE=36146742e52865f2f56ea9c2ce4f2c02eb279cf6`, the pinned base. It never changes.
- `B`, the E5 comparison base: `B=$BASE` by default. If an owner-approved update merge from `main` has been made on the branch, `B=$(git rev-parse <merge>^2)` for the **latest** such merge, its `main` parent, as `CLAUDE.md` "Merge preflight" step 3.2 defines `B`. Record the merge SHA and `B` in `$EV/e5-diff.txt`. `B` is never inferred from anything else, and never changed without such a merge (S3).
- `GUARD` is the configuration-guard command from the Context Forge task contract for #169, used verbatim.
- PATH starts with `/home/rex/.nvm/versions/node/v20.20.0/bin` (Node 20, as CI uses).
- **Run log for a job:** `gh run view <run-id> --log --job <job-id>`, from `gh run list --branch ci/169-package-typecheck --json databaseId,headSha,conclusion` and `gh run view <run-id> --json jobs`. Each step's conclusion is read from `jobs[].steps[]` (`name`, `conclusion`).

## Gates (owner approvals at M6)

| Gate | Action | Approval |
| --- | --- | --- |
| G0 | Commit the spec and this plan (Task 0) and the Task 1–2 commits | The owner's authorization of M6 |
| G1 | First push of `ci/169-package-typecheck` (`git push -u origin ci/169-package-typecheck`) and creating the PR with `gh pr create` | Explicit, for this push and PR |
| G2 | Push the negative-control commit (Task 4) | Explicit, separate |
| G3 | Push the revert commit (Task 5) | Explicit, separate |
| G4 | *(Revision 4)* Push the Task 5a commit `CF` (the A1 comment and spec correction), alone, after E4 | Explicit, separate, naming `CF` and the remote movement `RV → CF` |
| GP | *(Revision 4)* Edit the PR #276 description (`gh pr edit 276 --body-file …`) so that it matches A1 | Explicit, separate, with the new text shown first |
| GF | Push the Task F commit `TF`, only if Task F ran. The approval names `TF` and authorizes only that commit's push. | Explicit, separate. Any push whose range contains `TF` needs GF, in addition to that push's own gate (for example G1 when Task F ran from E1). G1, G2, G3 and the M6 record push never cover `TF` on their own (S1). |

Accepting this plan is none of G0–G4, GP or GF. If any gate is declined, M6 stops before that action and records it.

### Task 0: Prepare the worktree and commit the records (type: docs/process)

**Files:** `docs/superpowers/specs/2026-12-22-ci-package-type-check-design.md`, this plan.

- [ ] **Step 1:** In `WT`, `git rev-parse HEAD` equals `BASE` (or this plan's M5 commit, if M5 already committed). `git status --porcelain` lists only the spec and the plan. `mkdir -p $EV`.
- [ ] **Step 2 (E1):** `git fetch origin`. If `origin/main` is not `BASE`, record it in `$EV/e1-baseline.txt`. Do not merge it without the owner's approval. If it is merged, E1 runs on the merged head. In `WT`, `pnpm install --frozen-lockfile`. Then record into `$EV/e1-baseline.txt`: `git rev-parse HEAD`, `node --version`, `pnpm --version`, and for `p` in `client ui validation web`, `(cd packages/$p && ./node_modules/.bin/tsc --noEmit; echo "exit $?")`. Also record `pnpm --filter "./packages/**" ls --depth -1` and `pnpm --filter "./packages/**" run --if-present build; echo "exit $?"`.
  Expected: four `exit 0` with no diagnostics; `ls` lists the nine `@clensy/*` packages; the `run` prints "Scope: 9 of 12 workspace projects" and `build: Done` for exactly the four; `exit 0`. **Any failure stops M6.** A failure confined to `packages/client/src/session-signal.test.ts` goes to Task F. Any other failure is reported to the owner and not fixed (M3 N7).
- [ ] **Step 3:** Commit the spec and plan: `git add <spec> <plan> && git commit -m "docs(169): accepted spec and plan"`. M5 may already have done this, in which case skip it.

### Task 1: Add the step (type: code; verification replaces TDD, CI-file change)

TDD does not apply: the change is a CI step, and its "failing test" is the negative control in Task 4. Local verification checks the YAML and the command.

**Files:** Modify `.github/workflows/ci.yml`: insert after line 36 (`        run: pnpm --filter web exec tsc --noEmit`), before the blank line that ends the `lint` job (line 37) and `  test:` (line 38). Base file SHA-256 `dd1c4c41a3a1863f89eb5b4d7a606690c42b4e4a546e8c93468bdaccae575f02`.

- [ ] **Step 1:** Insert a blank line, then this comment and step, indented to match the neighbouring steps (6 spaces for `#` and `-`, 8 for `run:`):

  ```yaml

      # Vitest does not type-check, and `apps/web`'s tsc never reaches package
      # test files or package source `apps/web` does not import, so this is the
      # only check of type errors in the files each package's tsconfig includes,
      # including type assertions such as `expectTypeOf` (#169). It runs each
      # package's `build` script, so that script must stay a type-check.
      - name: Type-check packages
        run: pnpm --filter "./packages/**" run --if-present build
  ```

  *(Revision 4, P4-1.)* This text was executed under revision 3, in commit `380ab48`. Spec A1 §4.2 forbids its "only check" claim. Task 5a replaces the five comment lines. The step lines are unchanged.
- [ ] **Step 2 (YAML):** `python3 -c "import yaml,sys; d=yaml.safe_load(open('.github/workflows/ci.yml')); s=d['jobs']['lint']['steps']; print(s[-2]['name']); print(s[-1])"`. Expected: `Type-check apps/web`, then `{'name': 'Type-check packages', 'run': 'pnpm --filter "./packages/**" run --if-present build'}`. Also `python3 -c "import yaml; print(list(yaml.safe_load(open('.github/workflows/ci.yml'))['jobs']))"` prints `['lint', 'test', 'release-gate', 'api-e2e']`.
- [ ] **Step 3 (E5, partial):** `git diff --numstat -- .github/workflows/ci.yml` shows `8	0`, and `git diff -U0 -- .github/workflows/ci.yml | grep -c '^-[^-]'` prints `0`.
- [ ] **Step 4:** Run the step's command locally from `WT`: `pnpm --filter "./packages/**" run --if-present build; echo "exit $?"`. Expected: as in E1.
- [ ] **Step 5:** `git commit -am "ci: type-check the workspace packages in the Lint job (#169)"`. Only `ci.yml` is staged.

### Task 2: Document the step and the convention (type: docs/process; verification by review and grep)

**Files:** Modify `CONTRIBUTING.md` (lines 22–27, the "Before you open a pull request" block) and `docs/development/testing-and-ci.md` (lines 13–15 of the command table, line 41 of the CI-jobs table). Base SHA-256s: `e94bdaf8458db0bcf384d2fe5f142bdfa8f6a66ece7f853243f2c49dc5a324d6` and `67fc4fb9a487baacb3cd27d25462eafa80864eae4485a49a127dd60671706211`.

- [ ] **Step 1 (`CONTRIBUTING.md`):** In the code block, after `pnpm --filter web exec tsc --noEmit`, add the line `pnpm --filter "./packages/**" run --if-present build`.
- [ ] **Step 2 (`testing-and-ci.md`, command table):** After the `apps/web` type-check row, add the row `` | `pnpm --filter "./packages/**" run --if-present build` | Type-check every package under `packages/` that has a `build` script (CI runs this in the Lint job). See [the `build`-script convention](#the-build-script-convention-in-packages). | ``. Change the `pnpm build` row's text to `` Every workspace `build` script through Turborepo, including `next build` for `apps/web` and `nest build` for `apps/api`. This is not the CI type-check. `` (M3 N8).
- [ ] **Step 3 (`testing-and-ci.md`, CI-jobs table):** The Lint row's Steps cell becomes `` `pnpm run lint`, then `tsc --noEmit` for `apps/api` and `apps/web`, then each package's `build` script (`tsc --noEmit`) ``.
- [ ] **Step 4 (`testing-and-ci.md`, new subsection):** Directly after the CI-jobs table, before `### Required checks on main`, add:

  ```markdown
  ### The `build`-script convention in packages

  CI's **Lint** job runs the `build` script of every package under `packages/` that has one ([#169](https://github.com/rexescario-dev/clensy-platform/issues/169)). So in a package, `build` must stay a side-effect-free type-check (`tsc --noEmit` today), and the package's `tsconfig.json` must include its test files, so that type assertions such as `expectTypeOf` and `@ts-expect-error` in tests are checked. The check covers the files that `tsconfig.json` includes (`src` today), not files outside it such as `vitest.config.ts`. A package that needs a real build gives it a different script name, or changes the CI step and this section in the same pull request.
  ```
- [ ] **Step 5 (verify):** `grep -n 'packages/\*\*' CONTRIBUTING.md docs/development/testing-and-ci.md` prints exactly two lines: the new `CONTRIBUTING.md` command and the new command-table row. The link target `#the-build-script-convention-in-packages` in that row equals the GitHub anchor of the new heading (lower-case, backticks dropped, spaces to hyphens). `git diff --stat` lists only the two doc files. No sentence claims coverage of "every file" in a package (N1).
- [ ] **Step 6:** `git commit -am "docs(169): document the package type-check and the build-script convention"`.

### Task 3: First push and PR; E2 from a passing run (type: code; GATED by G1)

- [ ] **Step 1:** Ask the owner for G1, naming the branch, its head SHA and the PR to be created. Without it, stop.
- [ ] **Step 2:** `GUARD && git push -u origin ci/169-package-typecheck`. Then `GUARD && gh pr create --base main --head ci/169-package-typecheck --title "ci: type-check the workspace packages in CI (#169)" --body-file <file>`. The body links #169, the spec and plan, and lists G2–G3 as pending. It has no attribution line and no "Generated with Claude Code" (S4). Take the URL from `gh pr view --json url`.
- [ ] **Step 3:** Wait for the `CI` run on head `H1` to finish. Record `$EV/e2-h1.txt`: the run id, `headSha`, every job's conclusion, and the Lint job's step list with conclusions.
- [ ] **Step 4 (E2):** Expected: all four jobs `success`. The `Lint` steps include `Type-check packages` with conclusion `success`, after `Type-check apps/web`. The step's log shows `build$ tsc --noEmit` for exactly `packages/client`, `packages/ui`, `packages/validation` and `packages/web`, and no `build$` line for any other package. Save that log excerpt to `$EV/e2-h1-log.txt`.
  - If `Type-check packages` fails only in `packages/client/src/session-signal.test.ts`, go to Task F.
  - Any other failure: stop, record, report to the owner. Do not fix it (M3 N7).

### Task 4: Negative control; E3 (type: code; GATED by G2)

**Mutation (exact):** In `packages/web/src/i18n/messages/en/laundry.ts`, in `progress.terminal`, insert after line 511 (`      DAMAGED: 'This order was marked damaged.',`), so between `DAMAGED:` and `LOST:`, the line `      EXTRA: 'Negative control (#169).',`. Keys stay in ascending order, as ESLint `sort-keys` requires, so `pnpm run lint` still passes. Line numbers are at `BASE`. If Task 0 Step 2 moved the base, insert between `DAMAGED:` and `LOST:` inside `terminal: {`.

**Expected diagnostic:** `src/laundry/laundry-order-progress.test.tsx(160,74): error TS2344`, with `Actual: literal string: EXTRA` in the message. This is the `expectTypeOf<keyof typeof laundry.progress.terminal>().toEqualTypeOf<LaundryTerminalStatus>()` assertion. *(Revision 4, P4-3; spec A1 §1.1, §8 E3.)* The `Test` job is expected to **fail** too, with the same diagnostic: `pnpm run test` runs `@clensy/web#build` through `turbo.json`'s `test.dependsOn: ["^build"]`. E3 is judged on the `Lint` job only. The `Test` outcome is recorded separately and is not attributed to the new step. Revision 3 said the `Test` job was expected to pass. At execution it failed, as recorded in `$EV/e3-discrepancy.md`.

- [ ] **Step 1:** Make the mutation. `git diff --stat` shows only `laundry.ts`, 1 insertion. Locally, `(cd packages/web && ./node_modules/.bin/tsc --noEmit)` prints the expected diagnostic and exits 2. `pnpm --filter web exec tsc --noEmit` (apps/web) exits 0. `pnpm run lint` exits 0. Record all three in `$EV/e3-local.txt`. If lint fails, stop: do not push.
- [ ] **Step 2:** `git commit -am "test(169): NEGATIVE CONTROL, revert before review: extra terminal catalog key"`. Record its SHA as `NC`.
- [ ] **Step 3:** Ask the owner for G2, naming the commit `NC` and the branch. If G2 is declined: keep the local `NC` commit, record in `$EV/e3-nc.txt` that G2 was declined, with `NC` and `git rev-parse HEAD`, and stop. E3 is missing. Do not push, reset, rewrite or revert `NC`, or clean it up in any other way, without a separate owner decision and authorization. While `NC` is unresolved at the branch tip, **the branch must not be pushed**, under any gate (S2).
- [ ] **Step 4:** `GUARD && git push`.
- [ ] **Step 5 (E3):** Wait for the `CI` run on `NC`. Expected: the `Lint` job concludes `failure`. Every Lint step before `Type-check packages` concludes `success`, including `pnpm run lint` and `Type-check apps/web` (M3 N4). `Type-check packages` concludes `failure`. Its log contains `laundry-order-progress.test.tsx(160,74): error TS2344` and `Actual: literal string: EXTRA`. Record into `$EV/e3-nc.txt` the run URL, the `NC` SHA, every job's conclusion, the Lint step conclusions, and the log excerpt.
  - If Lint fails at any earlier step, or with a different diagnostic, E3 is not shown. Stop and report. Do not change the mutation without the owner.

### Task 5: Revert; E4, E2 on the final head, E5 (type: code; GATED by G3)

- [ ] **Step 1:** `git revert --no-edit NC`. Record its SHA as `RV`. `git diff B..HEAD -- packages/` is empty, or lists only `packages/client/src/session-signal.test.ts` if Task F ran. `B` is as defined in Shared definitions (S3).
- [ ] **Step 2:** Ask the owner for G3, naming the commit `RV`. Then `GUARD && git push`.
- [ ] **Step 3 (E4):** Wait for the `CI` run on `RV`. Expected: all four required checks `success`, and `Type-check packages` `success`. Record `$EV/e4-rv.txt`: run URL, `RV` SHA, job and step conclusions.
- [ ] **Step 4 (E2, final head):** Repeat Task 3 Step 4's log check on the `RV` run. Save the log excerpt to `$EV/e2-rv-log.txt`.
- [ ] **Step 5 (E5 and no-leak):** Record into `$EV/e5-diff.txt`:
  - `git diff --name-only B..HEAD`. Expected: exactly `.github/workflows/ci.yml`, `CONTRIBUTING.md`, `docs/development/testing-and-ci.md`, the spec and the plan (plus `packages/client/src/session-signal.test.ts` only if Task F ran).
  - `git diff --numstat B..HEAD -- .github/workflows/ci.yml` shows `8	0`.
  - `git diff B..HEAD -- . ':(exclude)docs/superpowers/' | grep -c EXTRA` prints `0`. The spec and plan mention `EXTRA` as records. That is expected and excluded.
  - `git diff --name-only B..HEAD -- packages/web/src/i18n/messages/en/laundry.ts` prints nothing.

### Task 5a: A1 correction of the step comment (type: code; after E4; push GATED by G4) *(Revision 4, P4-2)*

**Files:** `.github/workflows/ci.yml`, the comment lines above `- name: Type-check packages`. The spec is committed with its A1 amendment and records.

- [ ] **Step 1:** Check that `git rev-parse HEAD` is `RV` (`47a6389a5e209ec5b6ccb8901115a4de2014eff4`), that `git ls-remote origin refs/heads/ci/169-package-typecheck` prints that SHA, and that E4 (`$EV/e4-rv.txt`) is recorded. Do not start before E4's CI run has completed. Then replace exactly the five comment lines from Task 1 Step 1 with these five lines, with the same 6-space indentation:

  ```yaml
      # Type-checks the files each package's tsconfig includes, tests too, such
      # as `expectTypeOf` assertions (#169). `Test` reaches package builds only
      # through turbo's `test.dependsOn: ["^build"]`; this step covers every
      # package with a `build` script regardless, and fails here, in Lint. It
      # runs each package's `build` script, so that must stay a type-check.
  ```
- [ ] **Step 2 (verify):**
  - Task 1 Step 2's YAML checks give the same output.
  - `git diff --numstat B -- .github/workflows/ci.yml` (working tree against `B`) still shows `8	0`.
  - `grep -B6 'name: Type-check packages' .github/workflows/ci.yml | grep -c 'only check'` prints `0`. The count is printed even though `grep -c` exits 1 at zero (R2-N1). The unchanged apps/api and apps/web comments still say "only check" about their own apps, which invariant 1 requires. They are outside this block.
  - `git diff -U0 B -- .github/workflows/ci.yml | grep -c '^-[^-]'` prints `0`, so no existing line changed.
  - The step's command locally exits 0 for the same four packages.

  Record all of this in `$EV/t5a-verify.txt`.
- [ ] **Step 3:** Commit `ci.yml` and the spec, which carries the A1 text and its M3 record rows. Commit this plan too, with its M5 round 4 rows. Message: `ci(169): correct the package type-check comment and record spec amendment A1`. Record its SHA as `CF`. Re-run Task 5 Step 5 against `B..HEAD`. Expected: the same five files, `ci.yml` `8	0`, `EXTRA` outside `docs/superpowers/` `0`, `laundry.ts` absent. Record the re-run in `$EV/t5a-verify.txt`. `$EV/e5-diff.txt`, the RV-head E5 record, stays as it is.
- [ ] **Step 4:** Ask the owner for G4, naming `CF` and the remote movement `RV → CF`. Then run `GUARD && git push`, and verify the result with `git ls-remote`.
- [ ] **Step 5 (final head):** Wait for the `CI` run on `CF`. Expected: all four checks `success`, and `Type-check packages` `success` for exactly the four packages (Task 3 Step 4's check). Record the run URL, SHA, job and step results in `$EV/final-head.txt`. If anything else happens, stop and report.
- [ ] **Step 6 (GP):** Draft a PR #276 description that matches A1. It must not say that type assertions were enforced only by a local build, and it states the E3 `Lint` and `Test` outcomes separately. It has no attribution line and no "Generated with Claude Code" (S4). It makes no "only check" or new-detection claim (Global Constraints). Show it to the owner. Only with GP, run `GUARD && gh pr edit 276 -R rexescario-dev/clensy-platform --body-file <file>`, then verify the result with `gh pr view 276 --json body`.

### Task F (conditional): `@clensy/client` test typing (type: code; spec §7.2)

Runs only if E1 or the CI run on `H1` shows type errors confined to `packages/client/src/session-signal.test.ts`.

- [ ] **Step 1:** Record the diagnostics in `$EV/f-client.txt` and tell the owner the slice is no longer CI-and-docs only. M7 then needs a fresh independent reviewer on the most capable model. Record this in this plan's M6 record.
- [ ] **Step 2:** Fix the typing in that file only: imports and annotations. No assertion, test case or test name changes. Then `(cd packages/client && ./node_modules/.bin/tsc --noEmit)` exits 0, and `pnpm --filter @clensy/client test` passes with the same test count as before the fix (record both counts).
- [ ] **Step 3:** `git commit -m "test(client): fix session-signal test typing for the package type-check (#169)"`. Record its SHA as `TF`. Do not push it until the owner approves GF, naming `TF`. G1, G2, G3 and the M6 record push do not cover it. Then `GUARD && git push`, together with the gate for that push if one also applies. Continue at the task that sent here (S1).

### Task 6: Record M6 (type: docs/process)

- [ ] **Step 1:** Append the M6 record under **Gate outcomes**: the G0–G4 and GP confirmation events (what the owner approved, when, for which action), E1–E5 with run URLs and SHAs, the final-head run from Task 5a, and whether Task F ran. *(Revision 4, P4-4.)* Report E3 as "Lint matched the prediction; Test also failed, through `@clensy/web#build`, which revision 3 did not predict". Never report it as matching every predicted job outcome. Then the Slice Completion Report (M6) per `docs/workflows/conventions/reporting-conventions.md`, with a Validation row per evidence item.
- [ ] **Step 2:** Commit `docs(169): record M6`. Pushing it is a new external write: it needs the owner's approval and the `GUARD`. The CI run on the pushed head must again pass all four checks before M7.

## Traceability

| Spec | Task |
| --- | --- |
| §4.1 step, §4.2 comment | Task 1; §4.2 as amended by A1: Task 5a |
| A1 (§1.1, §7.3, §8 E3, criterion 7) | Global Constraints, Task 4 expected diagnostic, Task 5a, Task 6 Step 1 |
| §4.3 documentation and convention | Task 2 |
| §5 inv. 1 (no change to existing CI) | Task 1 Steps 2–3, Task 5 Step 5 |
| §5 inv. 2 (no root build) | Global Constraints; no task runs it |
| §5 inv. 3–4 (exact selection; script-less skipped) | Task 0 Step 2, Task 3 Step 4, Task 5 Step 4 |
| §5 inv. 5 (failure propagates) | Task 4 |
| §5 inv. 6 (no exclusions), §7.2 | Global Constraints, Task F |
| §5 inv. 7 (no deliberate error at head) | Task 5 Steps 1, 5 |
| §5 inv. 8 (no app change) | Task 5 Step 5 |
| §8 E1 / E2 / E3 / E4 / E5 | Task 0 Step 2 / Task 3 Step 4 and Task 5 Step 4 / Task 4 / Task 5 Step 3 / Task 1 Step 3 and Task 5 Step 5 |
| M3 N1–N11 | N1: Global Constraints, Task 1 Step 1, Task 2 Steps 4–5. N2: noted, no change needed. N3: Task 4 mutation and diagnostic. N4: Task 4 Step 5. N5: Review Focus 4. N6: Task 0 Step 2. N7: Tasks 0, 3, F. N8: Task 2 Step 2. N9: Closeout inventory. N10: Risks. N11: Gates G2, G3 |

Deferred, out of scope per spec §2: renaming `build` to `typecheck`, scripts for the script-less packages, Turbo caching, ruleset changes.

## Risks (execution only)

- **`main` moves.** If the PR goes `BEHIND`, CLAUDE.md "Merge preflight" applies. This slice changes `.github/**`. An update from `main` that also touches `.github/**`, or any file in the shared-configuration list, forces a fresh M7 on the new head (M3 N10).
- **Flaky jobs unrelated to the step.** `API e2e` or `Release gate` may fail for their own reasons on H1, NC or RV. E2, E3 and E4 judge the `Lint` job and its steps. E4 also needs all four checks green, so a flaky job is re-run (`gh run rerun --failed`, an external write: owner approval and `GUARD`), not ignored.
- **pnpm output wording.** If pnpm's `build$`/`build: Done` lines differ in CI, the E2 check uses the per-package lines pnpm prints for each run script. The selection judgment is unchanged.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `ci/169-package-typecheck` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `ci/169-package-typecheck` (remote, once pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/169-package-typecheck` (with its `node_modules/`) | Yes | Remove | Automatic, once clean and the evidence is archived | `ARCH` |
| `$EV` (`.superpowers/sdd/2026-12-22-ci-package-type-check-plan/evidence/`) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `ARCH` |
| M3 and M5 review records (`ARCH/20261222-m3-round1/`, `ARCH/20261222-m5-round1/`, and any later rounds) | Yes | Keep (`sha256sum` manifests) | — | `ARCH` |
| Scratch negative-control copy (`/tmp/claude-1000/s/995471025656/scratchpad/nc169/`) | Yes (M4 planning) | Remove at M6 start; it holds only a copy of `packages/web/src` | Automatic | — |
| M5 scratch mirror (`/tmp/claude-1000/s/995471025656/scratchpad/m5-169/`) | Yes (M5 round 1) | Remove at M6 start; it holds only a copy of the worktree | Automatic | — |
| Negative-control commit `NC` and revert `RV` | Yes | Keep in the branch history (they are merged with the PR) | — | — |

This slice creates no database, container, image or volume.

## Gate outcomes

*(M5 to M10 records are appended here.)*

### M6 — Implementation (2026-12-22)

**Authority.** The spec is Accepted (revision 1, plus Amendment A1, Accepted at M3 on 2026-12-22). The plan is Accepted (revision 4, M5 round 5, reviewed SHA-256 `6ca3c300…`). Tasks 0–5 ran under revision 3, the version Accepted at the time. Task 5a and this record run under revision 4. Evidence directory: `$EV` = `.superpowers/sdd/2026-12-22-ci-package-type-check-plan/evidence/` in the worktree. A copy is at `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/169/m6-evidence/`, with a `SHA256SUMS` manifest; that copy is not yet committed to ContextForge (a separate gate).

#### Commits on `ci/169-package-typecheck` (base `BASE` = `B` = `36146742e52865f2f56ea9c2ce4f2c02eb279cf6`; no update merge from `main`)

| Commit | Task | Content |
| --- | --- | --- |
| `0a401bc3f2a79a209f7de159f4567f161a799019` | 0 | The Accepted spec and plan (revision 3) |
| `380ab480b207784b62ba4c758aaedb6b481ce09d` | 1 | `ci.yml`: the `Type-check packages` step and its comment (+8 lines) |
| `663e90560229e6cd0f4670fda0c5b442277eb7ef` | 2 | `CONTRIBUTING.md`, `docs/development/testing-and-ci.md` |
| `99574c932986a9a5a0ffc8196793cf91fed0db61` | 4 | `NC`: the negative control, an extra `EXTRA` key in `laundry.progress.terminal` |
| `47a6389a5e209ec5b6ccb8901115a4de2014eff4` | 5 | `RV`: `git revert` of `NC` |
| `3962c3ce9b5d76781113cc92af88d9cb06536851` | 5a | `CF`: the corrected step comment (spec A1 §4.2), spec A1 and its records, plan revision 4 and its records |

No commit has a `Co-Authored-By` trailer or generated-by line (`t5a-verify.txt`).

#### Gate confirmation events (owner)

| Gate | What the owner approved | Action, verified result |
| --- | --- | --- |
| G0 | M6 across Tasks 0–6, Task F only if its condition is met, then M7. The approval kept every push gate separate. | Local commits `0a401bc`, `380ab48`, `663e905` |
| G1 | Push `ci/169-package-typecheck` at `663e905`, and create the PR with the approved title and body | Pushed: `ls-remote` showed `663e905…`. PR [#276](https://github.com/rexescario-dev/clensy-platform/pull/276) created, base `main`. The guard reported `unchanged` before each write. |
| G2 | Push `NC` `99574c9…`; remote expected at `663e905…` | Pushed 08:05:21Z. `ls-remote` showed `99574c9…`. |
| Option A (owner decision after E3) | Continue: amend the spec (A1), get an independent review, prepare `RV` locally | A1 Accepted at M3. `RV` prepared. |
| G3 | Push `RV` `47a6389…` alone, moving `NC → RV` | Pushed 08:18:09Z. `ls-remote` showed `47a6389…`. |
| Revision 4 (owner authorization) | Prepare plan revision 4 for A1 and send it to a scoped M5 review | M5 round 4 Returned; round 5 Accepted |
| G4 | Push `CF` `3962c3c…` only, moving `RV → CF` | Pushed 08:25:26Z. `ls-remote` showed `3962c3c…`. |
| GP | Replace the PR #276 description with the approved file, SHA-256 `e753a7fb…` | Edited. The readback is identical except for one trailing newline added by the `--jq` readback (`gp-applied.txt`). |
| GF | — | Not needed: Task F was not triggered |
| G-M6 | — | Pending, for the push of this record |

#### Evidence

- **E1, baseline at `BASE`** (`e1-baseline.txt`):
  - `tsc --noEmit` exits 0 in client, ui, validation and web.
  - `ls` lists the nine `@clensy/*` packages.
  - The `run` prints "Scope: 9 of 12" and exits 0 over exactly the four.
- **E2, selection.** Head `663e905`, run [51005374242](https://github.com/rexescario-dev/clensy-platform/actions/runs/51005374242): all four checks success. The `Type-check packages` log shows `build$ tsc --noEmit` and `build: Done` for exactly `packages/client`, `ui`, `validation` and `web` (`e2-h1.txt`, `e2-h1-log.txt`). It was confirmed again on the `RV` head (`e2-rv-log.txt`) and on the final head.
- **E3, negative control.** Head `NC` `99574c9`, run [51006717206](https://github.com/rexescario-dev/clensy-platform/actions/runs/51006717206) (`e3-nc.txt`, `e3-nc-log.txt`; local pre-push checks in `e3-local.txt`).
  - **Lint matched the prediction.** `pnpm run lint`, Type-check apps/api and Type-check apps/web succeeded. `Type-check packages` failed with `packages/web build: src/laundry/laundry-order-progress.test.tsx(160,74): error TS2344 … Actual: literal string: EXTRA`, then `ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL`.
  - **Test also failed, through `@clensy/web#build`, which revision 3 did not predict.** It showed the same TS2344. Release gate and API e2e succeeded. E3 did not match every predicted job outcome.
  - **Interpretation** (`e3-discrepancy.md`; spec A1 §1.1):
    - `turbo.json` `"test": { "dependsOn": ["^build"] }` makes `pnpm run test` run `build` (`tsc --noEmit`) in every package a tested workspace depends on. `apps/web` depends on all four.
    - So at this base CI already type-checked these packages, test files included, through the Test job. This has held since `fd30953` (2026-08-13).
    - #169's premise, that CI never type-checks `packages/*`, was wrong. The owner chose to continue (Option A). Spec A1 corrects the background, and spec §7.3 re-founds the rationale: explicit coverage of every package with a `build` script, independence from `turbo.json`'s `test` graph, and a named Lint failure.
    - **The new step adds no new detection at this base.** The Test job already catches everything it catches. E3 shows that the step works. It does not show that the step catches something CI otherwise missed.
- **E4, revert.** Head `RV` `47a6389`, run [51009008197](https://github.com/rexescario-dev/clensy-platform/actions/runs/51009008197): all four checks success, `Type-check packages` success (`e4-rv.txt`). Local pre-push checks (`rv-local.txt`):
  - `laundry.ts` is byte-identical to `663e905`;
  - no `Negative control (#169)` string remains under `packages/`;
  - `packages/web` `tsc`, the step's command, `apps/web` `tsc` and `@clensy/web` lint all exit 0.
- **E5, diff shape at `RV`** (`e5-diff.txt`), with the re-run at `CF` (`t5a-verify.txt`), against `B..HEAD`:
  - the changed files are exactly `ci.yml`, `CONTRIBUTING.md`, `docs/development/testing-and-ci.md`, the spec and the plan;
  - `ci.yml` numstat is `8 0`;
  - `EXTRA` count outside `docs/superpowers/` is `0`;
  - `laundry.ts` and `packages/` are absent.
- **Task 5a, comment correction** (`t5a-verify.txt`):
  - the YAML step, position and jobs are unchanged;
  - `ci.yml` against `B` is `8 0`, with 0 removed lines;
  - `only check` in the new comment block counts `0`. The unchanged apps/api and apps/web comments keep their wording, per invariant 1.
  - the step's command exits 0.
- **Final head.** `CF` `3962c3c`, run [51010332876](https://github.com/rexescario-dev/clensy-platform/actions/runs/51010332876): all four checks success. `Type-check packages` ran exactly the four packages (`final-head.txt`). PR #276 showed `mergeStateStatus: CLEAN` at that time.
- **Task F: not triggered.** `@clensy/client` passed in E1 and in every CI run. No package source or test file changed, so M7 may be a labelled self-review under `CLAUDE.md` (spec "Slice type").

#### Evidence checksums (SHA-256, first 16 hex characters)

| File | SHA-256 |
| --- | --- |
| `e1-baseline.txt` | `c01e05e4a4a0afe1` |
| `e2-h1.txt` / `e2-h1-log.txt` | `ecbe9d8c9df8ef79` / `55da9fc38e984aa7` |
| `e3-local.txt` / `e3-nc.txt` / `e3-nc-log.txt` | `a339adca5f0d605b` / `60bdff5b7ea79b52` / `c58b1c3403051f42` |
| `e3-discrepancy.md` | `cc7c76e376dd4438` |
| `rv-local.txt` / `e4-rv.txt` / `e2-rv-log.txt` | `67caef205ee83ed5` / `8a145bc5084e7cb1` / `8c26926d1dc4fbeb` |
| `e5-diff.txt` / `t5a-verify.txt` | `635946dfeec0172c` / `067d483cca525a0e` |
| `t1-verify.txt` / `t2-verify.txt` | `9898183c8a91fc19` / `6fbb6bf6eb72b395` |
| `final-head.txt` | `db8bb4143833c83b` |
| `gp-pr-body-proposed.md` / `gp-pr-body-readback.md` / `gp-applied.txt` | `e753a7fba26aa4ec` / `338796c5602c1395` / `14dd668d3d47f0d2` |

#### Deviations and limitations

1. **E3's Test outcome differed from revision 3.** That led to spec A1 and plan revision 4. It is recorded above, not hidden.
2. **The `ci.yml` comment changed after the first CI runs.** `380ab48` carried revision 3's comment, which said "only check". `CF` corrected it. E2 and E4 ran with the old comment, which changes no behavior. The final-head run covers the corrected comment.
3. **Revision 3 Task 0 Step 3 and the original spec text** are kept in git history and in the M3/M5 archive records.
4. **The evidence archive copy is not committed to ContextForge yet.** Until it is, citations here name worktree paths. Committing and pushing the archive are separate owner gates.
5. **The step's rationale is now coverage independent of the dependency graph, plus attribution, not new detection.** The step and the Test job both run the four package builds today, which duplicates a few seconds of CI time. Changing `turbo.json` is out of scope (spec A1 §2).

#### Slice Completion Report (M6)

| Field | Result |
| --- | --- |
| Slice | Type-check the workspace packages in CI |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/169 |
| M4 | Plan **Accepted** (revision 4) |
| M5 | Review **Accepted** (round 5) |
| M6 | **Complete** |
| M7 | Pending |
| M8 | Pending |
| M9 | Pending |
| Branch | `ci/169-package-typecheck` |
| PR | https://github.com/rexescario-dev/clensy-platform/pull/276 |
| Status | **Ready for M7** |

##### Shipped

- A `Type-check packages` step in the CI Lint job. It runs every `packages/*` package's `build` (`tsc --noEmit`), today client, ui, validation and web, independent of Turborepo's test dependency graph.
- Docs for the command and the `build`-script convention (`CONTRIBUTING.md`, `docs/development/testing-and-ci.md`).
- Spec Amendment A1 and plan revision 4, which correct #169's premise: the Test job already type-checks these packages through `test.dependsOn: ["^build"]`.
- The PR #276 description updated to match A1.

##### Validation

| Check | Result |
| --- | --- |
| E1, local baseline at `BASE` | **Passed** (`e1-baseline.txt`) |
| E2, selection (`663e905`, run 51005374242; again on `47a6389` and `3962c3c`) | **Passed**: exactly client, ui, validation and web |
| E3, negative control (`99574c9`, run 51006717206) | **Lint: as predicted** (`Type-check packages` failed with TS2344 at (160,74); earlier steps passed). **Test: failed too, not predicted by revision 3**; explained by spec A1. |
| E4, revert (`47a6389`, run 51009008197) | **Passed**: all four checks |
| E5, diff shape (`B..HEAD`, at `RV` and `CF`) | **Passed**: 5 files, `ci.yml` `8 0`, no negative-control residue |
| Task 5a, comment correction | **Passed** (`t5a-verify.txt`) |
| Final-head CI (`3962c3c`, run 51010332876) | **Passed**: all four checks |
| Typecheck (local, the step's command) | **Passed** |
| Lint (CI `pnpm run lint`) | **Passed** on `663e905`, `99574c9`, `47a6389` and `3962c3c` |
| Tests (CI Test job) | **Passed** on `663e905`, `47a6389` and `3962c3c`; failed on `99574c9`, as explained in E3 |
| GP, PR description readback | **Passed** (`gp-applied.txt`) |
| Attribution (commits, PR body) | **None present** |

##### Next Gate

**M7 — Code Review**, after G-M6 pushes this record and CI passes all four checks on the pushed head (Task 6 Step 2).

**G-M6 outcome.** The owner approved G-M6 on 2026-12-22. The guard reported `unchanged`, and the push at 09:23:09Z moved the branch `3962c3c → 342300a` as a fast-forward, with no force. `ls-remote` shows `342300af8616fa43930f5fadc8b0400dd33d4e15`. CI run [51021349337](https://github.com/rexescario-dev/clensy-platform/actions/runs/51021349337), 09:23:14Z–09:28:10Z: Lint, Test, Release gate and API e2e all **success**. `Type-check packages` printed "Scope: 9 of 12" and ran exactly client, ui, validation and web (`m6-head.txt`). PR #276 was `CLEAN`. Task 6 Step 2 is satisfied.

### M7 — Code Review (2026-12-22) — **self-review**

This is a **self-review**: the M6 implementer reviewed the change. `CLAUDE.md` permits that for a CI-configuration and docs-only slice, and this plan's "M7 reviewer" row applies it. Task F did not run, no file under `apps/**` or `packages/**` changed, and the owner did not ask for a fresh reviewer. The slice is not a configuration-change slice (spec "Slice type"), so there is no live-configuration finding. Reviewed head: `342300af8616fa43930f5fadc8b0400dd33d4e15`. Diff base: `B` = `BASE` = `36146742…`. There has been no update merge. The checks were re-run at review time, not copied from the M6 record (`m7-checks.txt`, SHA-256 `a5f7a0f7becaf415…`).

```text
Decision: Approved for merge
Subject: PR #276, branch ci/169-package-typecheck at 342300af8616fa43930f5fadc8b0400dd33d4e15
Accepted specification: docs/superpowers/specs/2026-12-22-ci-package-type-check-design.md (revision 1 + Amendment A1)
Accepted implementation plan: docs/superpowers/plans/2026-12-22-ci-package-type-check-plan.md (revision 4)
Reviewer: self-review (M6 implementer), permitted by CLAUDE.md for a CI-configuration and docs-only slice

Plan tasks reviewed:
- Task 0, records commit: ✓ (0a401bc)
- Task 1, the step: ✓ (380ab48; comment superseded by Task 5a per P4-1)
- Task 2, docs: ✓ (663e905)
- Task 3, first push, PR, E2: ✓ (G1; run 51005374242)
- Task 4, negative control, E3: ✓ (G2; run 51006717206; Lint as predicted, Test also failed, per A1)
- Task 5, revert, E4, E5: ✓ (G3; run 51009008197)
- Task 5a, A1 comment correction: ✓ (G4; 3962c3c; run 51010332876)
- Task F: n/a (not triggered)
- Task 6, M6 record: ✓ (342300a; G-M6; run 51021349337)

Verification evidence:
- CI run 51021349337 on 342300a: Lint, Test, Release gate, API e2e success;
  Type-check packages ran exactly client, ui, validation, web
- Earlier evidence E1–E5 and the final-head run, as recorded in M6
- Re-run at review time (m7-checks.txt):
  - files B..HEAD are exactly ci.yml, CONTRIBUTING.md, testing-and-ci.md,
    the spec and the plan; 0 files under apps/ or packages/
  - ci.yml numstat 8 0, 0 removed lines
  - YAML parses
  - the top level and the test, release-gate and api-e2e jobs equal B;
    lint's B steps are an unchanged prefix
  - Type-check packages is lint's last step, after Type-check apps/web,
    with the exact §4.1 name and run
  - the step's command exits 0 locally: Scope 9 of 12, builds the four packages
  - the four packages' tsconfig include is ["src"], and no test file lies
    outside src, so the docs' coverage statement holds
  - root build is turbo run build, apps/web next build, apps/api nest build,
    so the docs' `pnpm build` row holds
  - the anchor #the-build-script-convention-in-packages resolves
  - no "only check" or new-detection claim in the added ci.yml or docs lines;
    the PR body mentions it only as a negation
  - no EXTRA outside docs/superpowers; packages/ identical to B
  - 0 attribution lines in branch commits

Review summary: The change is the one step pinned by spec §4.1, in the pinned position,
with a comment that meets the A1 §4.2 contract, plus the §4.3 docs, which are accurate
against the repository. Invariants 1–8 hold at the reviewed head. Evidence E1–E5
is complete. E3's unpredicted Test failure is recorded honestly and is explained by
A1, and no record claims new detection. No scope expansion.
Blocking findings: None (no merge blockers)

Non-blocking observations (optional):
- Prettier --check reports ci.yml, CONTRIBUTING.md and testing-and-ci.md, but they
  fail identically at B: single-quoted '20' in ci.yml, unpadded Markdown tables.
  CI does not run Prettier on these files. This is pre-existing, outside this
  slice, and not a defect of the change.
- The step and the Test job both run the four package builds, a few seconds of
  duplicated CI time (spec §2, informative). Removing it would mean changing
  turbo.json, which is out of scope.
- The evidence archive under ContextForge is not yet committed. The citations here
  use worktree paths until that separately gated commit.
(These MUST NOT affect the merge decision.)

Gate: Merge per human/project norms, after the merge preflight readiness run.
M8/M9 may follow when appropriate.
```

The commit that records this review changes only this plan file. The reviewed content is otherwise `342300a`.

#### Slice Completion Report (M7)

| Field | Result |
| --- | --- |
| Slice | Type-check the workspace packages in CI |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/169 |
| M4 | Plan **Accepted** (revision 4) |
| M5 | Review **Accepted** (round 5) |
| M6 | **Complete** |
| M7 | **Approved** (**self-review**) |
| M8 | Pending |
| M9 | Pending |
| Branch | `ci/169-package-typecheck` |
| PR | https://github.com/rexescario-dev/clensy-platform/pull/276 |
| Status | **Ready for M8** |

##### Shipped

- A `Type-check packages` step, last in the CI Lint job. It type-checks every `packages/*` package with a `build` script (client, ui, validation and web today), independent of Turborepo's test graph, and names the failure in Lint.
- Docs for the command and the `build`-script convention.
- Spec A1 and plan revision 4, which correct #169's premise, and a PR description that matches them.

##### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed**: CI Test on `342300a` (run 51021349337) |
| Typecheck | **Passed**: CI Type-check apps/api, apps/web and packages on `342300a`; the step's command locally at review |
| Lint | **Passed**: CI `pnpm run lint` on `342300a` |
| Build | **N/A**: the slice forbids the root build (spec §5 inv. 2); the package `build` scripts are the type-check above |
| Package validation | **Passed**: Release gate and API e2e on `342300a` |

##### Next Gate

**M8 — Refactoring**

### M7 observations — dispositions (2026-12-22)

The owner asked for an explicit, evidence-backed disposition of each non-blocking M7 observation before M8. The checks ran at `06769aba095d9bb5097e31c666742c5033738108`, against `B` = `36146742…`. None of the three needs a source change.

| # | Observation | Evidence (observed) | Disposition |
| --- | --- | --- | --- |
| 1 | Prettier `--check` reports `ci.yml`, `CONTRIBUTING.md` and `testing-and-ci.md` | `prettier-baseline.txt` (SHA-256 `678cfd4247d469b4…`), Prettier 3.10.3. **All three files fail at `B` as well.** Each has the same number of Prettier hunks at `B` and at the head: `ci.yml` 4, `CONTRIBUTING.md` 1, `testing-and-ci.md` 2. In `ci.yml` and `CONTRIBUTING.md`, no slice-added line is changed; the hunks are the base ones shifted by the inserted lines. In `ci.yml` they are four existing `node-version: '20'` quote lines; in `CONTRIBUTING.md` it is an existing table. In `testing-and-ci.md`, the slice-touched lines 15, 16 and 42 are rows of the two tables that Prettier already re-pads wholesale at `B`. Prettier's change to them, and to the whole file, is only whitespace and dash padding (normalized comparison: equal). There is no Prettier configuration file, no format script, and no Prettier step in CI. Prettier is enforced only through `apps/api`'s ESLint config, which does not cover these files. | **Pre-existing, unchanged, non-blocking.** This slice adds no formatting defect. The new rows follow the repository's unpadded-table style. Making the check pass would reformat lines outside this slice, so nothing changes. |
| 2 | The step and the `Test` job both run the four package builds | `duplication.txt` (SHA-256 `ddd47bc5ccd3013e…`). `turbo.json` has `"test": { "dependsOn": ["^build"] }`, since `fd30953` (2026-08-13). The root `test` is `turbo run test`, and the CI Test job runs `pnpm run test`. `apps/web` depends on `@clensy/client`, `ui`, `validation` and `web`; `packages/web` depends on `ui` and `validation`. `turbo run test --dry=json` lists the `build` tasks `@clensy/client#build`, `@clensy/ui#build`, `@clensy/validation#build` and `@clensy/web#build`. The CI Test job on `342300a` (run 51021349337, job 157521869207) ran all four `:build` groups. The Lint step `Type-check packages` took about 6 s (09:24:24Z–09:24:30Z). | **Accepted trade-off, retained as designed** (spec §2, informative; §7.3). The few seconds of duplicate work buy coverage that does not depend on Turborepo's graph and a clear Lint attribution. The step stays where it is, and `turbo.json` is not changed (spec §2, out of scope). The step adds no detection the Test job lacks at this base (A1, §7.3). |
| 3 | The ContextForge evidence archive is not committed | `archive-verify-pre-m8.txt` (SHA-256 `b549d00c00fddb49…`): `sha256sum -c SHA256SUMS` in `ARCH/m6-evidence/` gives 32 of 32 OK, exit 0, before this record. | **Separate gate, open.** Committing and pushing the archive is a ContextForge authorization of its own (Closeout inventory; the owner's gates). Nothing has been committed, pushed or moved. The local copy is refreshed with a verified manifest after each record. |

### M8 — Refactoring (2026-12-22)

**Where the rule comes from.** This plan has no M8 task. Its Gate outcomes section only says that M5 to M10 records are appended. M8 therefore follows `docs/workflows/prompts/refactoring.md` and process spec §2.7: M8 applies to every slice and is passed by a recorded Complete, N/A or Deferred decision. **Precondition:** M7 was Approved for merge at `342300a` (self-review, above).

```text
Decision: N/A
Subject: PR #276, branch ci/169-package-typecheck at 06769aba095d9bb5097e31c666742c5033738108
Scope:
- .github/workflows/ci.yml (the added step and its comment), the slice's only non-Markdown change
Accepted specification: docs/superpowers/specs/2026-12-22-ci-package-type-check-design.md (revision 1 + A1)
Accepted implementation plan: docs/superpowers/plans/2026-12-22-ci-package-type-check-plan.md (revision 4)
M7 / authorization: Approved for merge (self-review, at 342300a)

Maintainability goals:
- None identifiable. The executable change is two YAML lines, a step `name` and a `run`
  command, both pinned verbatim by spec §4.1. Any restructuring changes the Accepted
  contract: renaming, splitting, a new job or a different filter. Changing it is M2–M5 work,
  and new configuration is not acceptable under M8. The comment already meets the A1 §4.2
  contract.

Changes (Complete only):
- None

Verification:
Before (m8-scope.txt, SHA-256 89341f8b44f7f942…):
- B..HEAD changes 5 files: ci.yml (+8/−0), CONTRIBUTING.md (+1), testing-and-ci.md (+7/−2),
  the spec and the plan
- 0 files with a source or config extension (.ts, .tsx, .js, .mjs, .cjs, .json, .sh)
- 0 files under apps/ or packages/
- ci.yml's non-comment added lines are exactly the §4.1 `name` and `run`
After:
- N/A: no structural change was made

Externally observable behavior changes: None

Gate: N/A — proceed to M9.
```

The Markdown changes are documentation and records, which belong to M9, not M8. No characterization test was needed, because nothing was refactored.

#### Slice Completion Report (M8)

| Field | Result |
| --- | --- |
| Slice | Type-check the workspace packages in CI |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/169 |
| M4 | Plan **Accepted** (revision 4) |
| M5 | Review **Accepted** (round 5) |
| M6 | **Complete** |
| M7 | **Approved** (**self-review**; re-review after M8 follows) |
| M8 | **N/A** |
| M9 | Pending |
| Branch | `ci/169-package-typecheck` |
| PR | https://github.com/rexescario-dev/clensy-platform/pull/276 |
| Status | **Ready for M7** (re-review after M8, at the owner's request) |

##### Shipped

- No change. M8 found nothing to refactor, and the three M7 observations are dispositioned without a source change.

##### Validation

| Check | Result |
| --- | --- |
| Tests | **N/A**: no code changed; last CI Test **Passed** on `342300a` |
| Typecheck | **N/A**: no code changed; the step's command is re-run in the M7 re-review |
| Lint | **N/A**: no code changed |
| Build | **N/A**: spec §5 inv. 2 forbids the root build |
| Package validation | **N/A**: no code changed |

##### Next Gate

**M7 — Code Review** (re-review after M8)

### M7 — Code Review, re-review after M8 (2026-12-22) — **self-review**

This is a **self-review**, by the M6 implementer. As for the first M7, `CLAUDE.md` permits a self-review for a CI-configuration and docs-only slice, and this plan's "M7 reviewer" row applies it. Task F did not run, no file under `apps/**` or `packages/**` changed, and the owner did not ask for a fresh reviewer. **No independent review took place.** The owner asked for this re-review after M8. Every check was re-run against the candidate head; none was copied from the first M7 (`m7-rereview-checks.txt`, SHA-256 `ad907c9507ca56d1…`). Three of my own check commands were faulty on the first pass, and the file records them and their corrected re-runs:
- a wrong `tsc` path (exit 127), re-run through `pnpm exec`;
- a regex rejected by the search tool, re-run as a plain grep;
- a Prettier count that missed one file, re-run unfiltered.

```text
Decision: Approved for merge
Subject: PR #276, branch ci/169-package-typecheck at aaa3d5819b1e2b5b0a05bb7e59f78db8aa719899 (local candidate)
Accepted specification: docs/superpowers/specs/2026-12-22-ci-package-type-check-design.md (revision 1 + A1)
Accepted implementation plan: docs/superpowers/plans/2026-12-22-ci-package-type-check-plan.md (revision 4)
Reviewer: self-review (M6 implementer), permitted by CLAUDE.md for a CI-configuration and docs-only slice

Plan tasks reviewed:
- Tasks 0, 1, 2, 3, 4, 5, 5a, 6: ✓ (as in the first M7; the commits are unchanged)
- Task F: n/a (not triggered)
- Records after 342300a: 06769ab (M7) and aaa3d58 (dispositions, M8) change only this plan

Verification evidence (observed at review time):
- State: remote 342300a, unchanged; origin/main = B; no merge commits; clean tree
- Scope:
  - B..HEAD changes exactly ci.yml, CONTRIBUTING.md, testing-and-ci.md, the spec and the plan
  - 0 files under apps/ or packages/
  - 342300a..HEAD changes only the plan
- ci.yml:
  - 8 lines added, 0 removed
  - job ids and names Lint, Test, Release gate and API e2e, as at B
  - the top level and the test, release-gate and api-e2e jobs equal B
  - lint's B steps are an unchanged prefix, and the one added step is the exact §4.1 name and run
  - the step comes after Type-check apps/web and is last; no root build
- Selection and type-check:
  - the filter lists the nine @clensy packages
  - the step's command prints Scope 9 of 12 and runs build in client, ui, validation and web, exit 0
  - each package's tsc --noEmit exits 0
- Docs:
  - the in-page anchor and the #169 link resolve
  - root build is turbo run build, apps/web next build, apps/api nest build
  - each package's tsconfig include is ["src"]; 0 test files lie outside src
- A1:
  - turbo test.dependsOn is ["^build"], since fd30953 (2026-08-13)
  - the added ci.yml and docs lines make no "only check", "catches" or new-detection claim
  - all 18 such phrases in the spec and plan records are prohibitions, negations, or labelled
    revision 3 history (Task 1's superseded comment)
  - the PR body mentions them only as negations
- Negative control: no EXTRA outside docs/superpowers; packages/ identical to B; RV reverts NC
- Attribution: 0 lines in branch commits and in the PR body
- CI: latest run 51021349337 on 342300a, all four checks success; PR CLEAN.
  The plan requires CI on a pushed head (Task 6 Step 2). The two later commits are
  record-only and unpushed, so CI on the candidate runs only after an approved push.
- Observations: the three dispositions above are verified (Prettier: same 3 files flagged,
  baseline-identical; duplication: the graph and the Test job confirm it; archive: 32/32 OK)
- M8: N/A, verified (m8-scope.txt). The only executable change is the §4.1 name and run.

Review summary: Unchanged from the first M7. The candidate adds only plan records. The step,
its comment and the docs meet spec §4.1–§4.3 and invariants 1–8. A1's corrected facts hold
against the repository and CI. E3's unpredicted Test failure stays recorded, and nothing
claims the step adds detection at this base. The observations are dispositioned without
a source change, and M8 is honestly N/A.
Blocking findings: None (no merge blockers)

Non-blocking observations (optional):
- The three observations of the first M7 are closed by the dispositions above:
  1 pre-existing, 2 accepted trade-off, 3 separate gate.
- CI has not run on aaa3d58, or on the record commit for this review, until the owner
  approves their push. The pushed head must pass all four checks before the merge
  preflight readiness run.
(These MUST NOT affect the merge decision.)

Gate: Merge per human/project norms, after the push, CI on the pushed head, and the merge
preflight readiness run. M9 is next.
```

The commit that records this re-review changes only this plan file. The reviewed content is otherwise `aaa3d58`.

#### Slice Completion Report (M7, re-review)

| Field | Result |
| --- | --- |
| Slice | Type-check the workspace packages in CI |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/169 |
| M4 | Plan **Accepted** (revision 4) |
| M5 | Review **Accepted** (round 5) |
| M6 | **Complete** |
| M7 | **Approved** (**self-review**; re-reviewed after M8) |
| M8 | **N/A** |
| M9 | Pending |
| Branch | `ci/169-package-typecheck` |
| PR | https://github.com/rexescario-dev/clensy-platform/pull/276 |
| Status | **Ready for M9** |

##### Shipped

- No change since the first M7, apart from records: the observation dispositions, M8 N/A and this re-review.

##### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed**: CI Test on `342300a`, the last pushed head; later commits change only the plan |
| Typecheck | **Passed**: re-run locally at `aaa3d58`, the step's command and each package's `tsc --noEmit`, exit 0 |
| Lint | **Passed**: CI on `342300a` |
| Build | **N/A**: spec §5 inv. 2 forbids the root build |
| Package validation | **Passed**: Release gate and API e2e on `342300a` |

##### Next Gate

**M9 — Documentation**

### M8 — owner request "run m8-m10" (2026-12-22)

M8 was already recorded **N/A** above, at `aaa3d58`. Nothing has changed since that would reopen it: the commits after it are plan records, and the M9 index edit is Markdown. It was not re-run.

### M9 — Documentation (2026-12-22) — **self-review**

This is a **self-review** by the M6 implementer: a docs-only edit in a CI-configuration and docs-only slice (`CLAUDE.md` reviewer rule). **Prerequisite:** M7 is Approved for merge (re-review, at `aaa3d58`) and M8 is N/A. Following repository precedent (#247 `b0a650c`, #257 `5125b75`), M9 indexes the spec in `docs/superpowers/README.md` and counts the plan. Checks: `m9-m10-checks.txt`, SHA-256 `1fde269a6a713f7b…`.

```text
Decision: Complete
Subject: PR #276, branch ci/169-package-typecheck
Accepted specification: docs/superpowers/specs/2026-12-22-ci-package-type-check-design.md (revision 1 + A1)
Accepted implementation plan: docs/superpowers/plans/2026-12-22-ci-package-type-check-plan.md (revision 4)
M7: Approved for merge (self-review; re-reviewed after M8)
M8: N/A

Documentation scope:
- docs/superpowers/README.md (the design-records index) only
- Considered and left unchanged:
  - CONTRIBUTING.md and docs/development/testing-and-ci.md were updated in M6 (Task 2)
    and verified at M7.
  - docs/history/shipped-slices.md keeps notes only for slices that changed the API's
    behavior; this slice changes no file under apps/.
  - Package READMEs and apps/web/README.md make no claim about package `build` scripts or
    the CI type-check that conflicts with this slice. Spec §5 invariant 8 forbids editing
    files under packages/** in any case.
  - docs/README.md links to testing-and-ci.md, which is already current.

Updated artifacts:
- docs/superpowers/README.md ← caused by the spec's Accepted Status (revision 1 + A1) and
  this plan's file: a "Platform and API" row for the spec, and the plan count 97 → 98

Editorial changes:
- None

Content updates:
- The index row, Status "Accepted, with Amendment A1", describing the step as A1 frames it:
  independent of Turborepo's test graph, with no new-detection or "only" claim
- The plan count, 98, matching the 98 files in plans/

Verification:
- Links checked: the new link resolves; all 51 relative links in the README resolve
- Heading hierarchy checked: unchanged against B
- Status consistency checked: the row matches the spec Status row (Accepted; A1 Accepted)
- Cross-references checked: the spec is indexed exactly once; the plan count equals the file count
- Terminology checked: "package", "build script" and "Lint" as in spec §3
- Duplicates / outdated refs checked: no duplicate row; no other doc describes the Lint job's
  type-check steps differently

Gate: Documentation complete. Code/behavior/contracts unchanged by this stage.
```

### M10 — Workflow Validation (2026-12-22): **N/A**

Process spec §2.12 says M10 applies only when the slice changes workflow assets. This slice changes nothing under `docs/workflows/`, nor `workflow.yaml`, `.claude/` or `CLAUDE.md`: 0 files against `B` (`m9-m10-checks.txt`). It is also not a configuration-change slice (spec "Slice type"), so the C8/C9 row of the M10 checklist does not arise.

#### Slice Completion Report (M9)

| Field | Result |
| --- | --- |
| Slice | Type-check the workspace packages in CI |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/169 |
| M4 | Plan **Accepted** (revision 4) |
| M5 | Review **Accepted** (round 5) |
| M6 | **Complete** |
| M7 | **Approved** (**self-review**; re-reviewed after M8) |
| M8 | **N/A** |
| M9 | **Complete** (**self-review**) |
| Branch | `ci/169-package-typecheck` |
| PR | https://github.com/rexescario-dev/clensy-platform/pull/276 |
| Status | **Ready for closeout**, after the owner-approved push of the record commits, all four checks green on the pushed head, and the merge preflight readiness run. M10 is N/A. |

##### Shipped

- The spec is indexed under "Platform and API" in the design-records index, and the plan count is updated.

##### Validation

| Check | Result |
| --- | --- |
| Tests | **N/A**: Markdown only. Last CI Test **Passed** on `342300a`; CI on the new head runs after an approved push |
| Typecheck | **N/A**: Markdown only |
| Lint | **N/A**: Markdown only |
| Build | **N/A**: spec §5 inv. 2 |
| Package validation | **Passed**: links, Status, count and heading checks (`m9-m10-checks.txt`) |

##### Next Gate

**Closeout — merge preflight readiness run** (`CLAUDE.md`), after the push of the record commits and CI on the pushed head
