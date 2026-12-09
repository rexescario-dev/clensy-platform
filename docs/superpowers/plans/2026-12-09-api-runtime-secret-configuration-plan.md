# API Runtime Secret Configuration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-09 (revision 4) |
| M5 decision | **Accepted** — 2026-12-09, by the owner, on the independent reviewer's round 4 recommendation (no plan blockers). M6 implements Tasks 0–4 as written. The Accepted spec governs product semantics; this plan governs sequencing. |
| Owner decisions at acceptance (2026-12-09) | (1) Erratum E1: the spec stays unchanged; the plan and the documentation follow the verified Compose behaviour; M2/M3 are not reopened. (2) **Teardown approved**: at the end of M6, `docker compose down -v` for projects `c226t2` and `c226final` only — their containers, networks `c226t2_default` and `c226final_default`, volumes `c226t2_clensy_postgres_data` and `c226final_clensy_postgres_data`, and the fake databases in them (`c226` in both, `c226_test` in `c226final`). Images are kept. Nothing of the real `clensy-platform` stack is touched. (3) Not authorized: push, PR, deployment, secret rotation, any other Docker cleanup. |
| M5 history | **Round 1** (fresh independent reviewer, 2026-12-09, reviewed revision 1): **Returned for Revision**. P1 (executability): `docker compose build api` exits 1 without `apps/api/.env`; only bare `docker compose build` works, and with `-f`, `ps`/`logs` also fail. Fixed in Task 3 Step 2 and Task 4 Steps 4, 10; spec erratum E1 below. P2 (executability): e2e needs `build:graphiql` first. Fixed in Task 0 Step 2. P3 (sequencing): Task 4's port check would stop on Task 2's own project. Fixed: Task 2 ends with `stop`, Task 4 uses its own project. P4 (project rules): plan acceptance cannot authorize `down -v`; probe builds left dangling images. Fixed: teardown needs a separate named owner approval (Closeout inventory); probes use `--output type=cacheonly`. P5 (coverage): §7.9's CI part had no task. Fixed: explicit deferral to the PR stage. Non-blocking notes 1–9 adopted; note 10 is erratum E1. **Round 2** (same reviewer, reviewed revision 2): **Returned for Revision**; P1–P5 confirmed resolved. Q1 (executability): Task 4 Step 4's `env … dcf build` could not work (a function cannot be run by `env`, and `dcf` unsets the values). Fixed: the command is written out in full. Q2 (traceability): the shape-only exception named Step 11 instead of Step 12. Fixed. Non-blocking notes 1–6 adopted (Step 13 reference, Steps 4/10 reference, no `c226t2-web` image, `build.out` predates the secret so Task 2's output is grepped instead, teardown-from-any-directory, `-p` stop fallback). **Round 3** (same reviewer, reviewed revision 3): **Returned for Revision**; Q1, Q2 confirmed resolved. R1 (sequencing): Task 2 Step 5's secret grep needed Step 2's full `up --build` and `logs` output, which Step 2 did not save (and recreating the container discards old logs). Fixed in revision 4: Step 2 saves both to files; Step 5 saves its own and records counts only. **Round 4** (same reviewer, reviewed revision 4): **recommended Accepted**, no plan blockers; R1 confirmed resolved. Non-blocking note: Task 2 Step 5 named `dc2 up -d api` twice; applied as wording in revision 4 (one redirected command). Still with the owner: erratum E1 and the separate teardown approval. |
| Spec erratum E1 (owner: spec unchanged) | Spec §4.2 and §10 Q2 say `build`, `ps`, `logs` and `down` still work when `apps/api/.env` is missing. M5 round 1 probes: true for bare `docker compose build` (no service names) and for `ps`, `logs`, `down` without `-f`; `docker compose build api` exits 1, and with `-f docker-compose.yml`, `ps` and `logs` exit 14. The spec's normative point (a clean checkout can be built, and a stack torn down, without the file) holds. This plan follows the verified behaviour; whether to amend the spec text is the owner's decision. |
| Date | 2026-12-09 |
| Tracking issue | [#226](https://github.com/rexescario-dev/clensy-platform/issues/226) |
| Branch | `fix/226-jwt-secret-runtime-config`, from `main` at `211eba1`, no upstream configured. Worktree: `.worktrees/226-jwt-secret-runtime-config`. |
| Scope | Repository root and docs only. Files: `.dockerignore`, `docker-compose.yml`, `README.md`, `docs/getting-started/local-development.md`, `apps/api/README.md`, this plan. No file under `apps/api/src`, `apps/api/test`, `apps/web`, `packages/**`. |
| Implements (Accepted) | [API Runtime Secret Configuration — Design](../specs/2026-12-09-api-runtime-secret-configuration-design.md), Status **Accepted** (revision 3, M3 round 2 plus owner acceptance, 2026-12-09, commit `5399933`). |
| Relies on (Accepted) | None beyond the spec. The spec's "Depends on" row lists the code it relies on unchanged. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. Directory names, the Compose project names `c226t2` and `c226final`, the fake values, the comment wording and task order are planning decisions, not product semantics. |
| M7 reviewer | This plan adds no test and changes no file under `apps/**` or `packages/**` except `apps/api/README.md` (docs). Under `CLAUDE.md` a self-review is permitted, labelled **self-review**; the owner chose fresh independent reviewers for M3 on this slice and may request one for M7. |

**Goal:** Keep every `.env` file out of the Docker build context, give the `api` service its configuration from `apps/api/.env` at runtime through Compose `env_file`, and update the setup documentation (spec §2).

**Architecture:**
- `.dockerignore`: the root-only pattern `.env` becomes `**/.env` (spec §4.1).
- `docker-compose.yml`: the `api` service gains a required `env_file: [apps/api/.env]`; its `environment:` block is unchanged and keeps precedence (spec §4.2).
- Docs: the five sites in spec §2 item 3.
- Verification runs in **throwaway Compose projects** (`-p c226t2` for Task 2, `-p c226final` for Task 4) built from `git archive` exports, with **freshly generated fake values only**. The developer's real `.env` files, the `clensy-platform` Compose project and every existing image are never read for values, started, stopped or changed.

**Tech Stack:** Docker 27.1.1 (BuildKit), Docker Compose v2.29.1, Node 20 / pnpm 10.30.3 in the images, NestJS API.

**Spec:** `docs/superpowers/specs/2026-12-09-api-runtime-secret-configuration-design.md`

**Pre-validation:** none claimed. No command below has been run against this plan's edits. (Facts in this plan come from the spec's §1.1 and the M3 probes.)

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- Exclude files named exactly `.env`, at any depth. Do **not** exclude `.env.example`, `.env.local`, `.env.development` or any other `.env.*` (§3, §10 Q1).
- `env_file` is required (Compose default; no `required: false`) and names `apps/api/.env` (§4.2, §10 Q2).
- The `api` service's `environment:` block is unchanged; `migrate` and `web` get no `env_file` (§4.2, invariant 5).
- No application code change; no fallback `JWT_SECRET`; no change to `Dockerfile`, `Dockerfile.web`, ports, restart policy or `NODE_ENV` defaults (non-goals 1, 6; invariant 4).
- No secret value in any file, commit, evidence or output that is recorded. Values are compared by hash or presence only (invariant 7). Verification uses fake values generated for this slice, never the developer's real `.env` files. **One exception:** Task 4 Step 12 reads the main checkout's `apps/api/.env` by shape only (spec §7.11), recording no value.
- No destructive removal (`down -v`, `rm` of a container, volume or image) without the separate named owner approval in the Closeout inventory.
- Never touch the `clensy-platform` Compose project, the root or `apps/api/.env` of the main checkout, or any existing image (including `97833f0c7104`, `b8d74fa2cbc7`) (non-goals 2–5).
- No `docker-compose.yml` comment may match the e2e seeder guard (`apps/api/test/e2e-static-guards.e2e-spec.ts:510-570`): no `db:seed`, `seed.ts`, `seed.js`, `dev-owner`, `/seed"`.
- No push, PR or deployment without the owner's separate request.

## Review Focus

1. **The build context, not just the image.** A check that only looks in the final image would pass even if `.env` reached an intermediate layer. Task 1 inspects what the builder receives; Task 4 Step 5 inspects every layer (spec §7.1, §7.3).
2. **`environment:` vs `env_file` precedence.** If an `environment:` entry were dropped, a value from `apps/api/.env` (for example `DB_HOST=localhost`) would silently win. The fake `apps/api/.env` deliberately sets wrong values for every overridden key; Task 4 Step 8 checks the container sees the Compose values (spec §7.6).
3. **A secret printed by tooling.** Compose interpolation warnings and API logs are grepped for the fake secret in Task 4 Step 7 (invariant 10).
4. **`.env.*` variants.** `apps/web/.env.local` must still reach the context (owner decision Q1). Task 1's probe plants one and expects it.
5. **The developer's stack.** Port 3000 is fixed; if the main `api` container is running, the throwaway project cannot start. Task 2 Step 1 and Task 4 Step 1 check first and stop rather than touching the main stack.

## Shared definitions (used by Tasks 1, 2 and 4)

- `$EV` = `.superpowers/sdd/2026-12-09-api-runtime-secret-configuration-plan/evidence` inside the worktree (gitignored by `.superpowers/`). Every recorded output goes here.
- `$V` = a new empty directory under the M6 session's scratchpad, for example `<scratchpad>/226-verify`. Never under `/tmp` directly, never inside the repository.
- **Export of commit `<sha>`** into `<dir>`: `mkdir -p <dir> && git archive <sha> | tar -x -C <dir>`. An export contains only tracked files.
- **Context probe** (`$V/probe/Dockerfile`, no `Dockerfile.dockerignore` beside it):

  ```dockerfile
  FROM busybox:latest
  COPY . /ctx
  RUN find /ctx -name '.env*' | sort
  ```

  Run: `docker build --no-cache --progress=plain --output type=cacheonly -f $V/probe/Dockerfile <context-dir> 2>&1 | grep -o '/ctx/[^ ]*' | sort -u`. It lists the `.env*` files the builder received; `--output type=cacheonly` creates no image. Compare the list **as a set**. `busybox:latest` (`08ef35a1c3f0`) is already present locally.
- **Planted files** for a context probe (contents `PLANTED=1`, no secret): `<dir>/.env`, `<dir>/apps/api/.env`, `<dir>/apps/web/.env`, `<dir>/packages/ui/.env`, `<dir>/apps/web/.env.local`.
- **Fake configuration** for a throwaway project directory `<run>`, generated fresh (supported syntax, spec §3):
  - `<run>/.env` (root, Compose interpolation): `DB_USERNAME=c226`, `DB_PASSWORD=<openssl rand -hex 16>`, `DB_NAME=c226`, `DB_PORT=55426`. No `JWT_SECRET`, no `NODE_ENV`, `APP_DEBUG` or `WEB_ORIGIN`.
  - `<run>/apps/api/.env`: `JWT_SECRET=<openssl rand -base64 32>`, `JWT_EXPIRES_IN=2h`, `ADMIN_SEED_EMAIL=owner@c226.test`, `ADMIN_SEED_PASSWORD=<openssl rand -hex 16>`, and deliberately wrong values for every key Compose overrides: `DB_HOST=localhost`, `DB_PORT=5999`, `DB_USERNAME=wrong`, `DB_PASSWORD=wrong`, `DB_NAME=wrong`, `NODE_ENV=production`, `APP_DEBUG=true`, `WEB_ORIGIN=http://override.invalid`.
  - These are throwaway values for a throwaway database. Still, record only hashes and presence (invariant 7).
- **Compose command**, always run from the project directory `<run>`, with no `-f`, and a clean environment for the keys Compose interpolates:
  `env -u NODE_ENV -u APP_DEBUG -u WEB_ORIGIN -u DB_NAME -u DB_PORT -u DB_USERNAME -u DB_PASSWORD -u JWT_SECRET -u JWT_EXPIRES_IN -u ADMIN_SEED_EMAIL -u ADMIN_SEED_PASSWORD docker compose -p <project> <args>` — written below as `dc2 <args>` (project `c226t2`, directory `$V/t2`) and `dcf <args>` (project `c226final`, directory `$V/final`).

---

### Task 0: Prepare the worktree and commit the plan (type: code — environment setup)

- [ ] **Step 1:** In the worktree, `pnpm install --frozen-lockfile`. Expected: exit 0; `git status --short` shows nothing tracked changed.
- [ ] **Step 2: Baseline.** `pnpm --filter api build:graphiql` (generates the gitignored `apps/api/public/graphiql/` that the e2e suite serves, as CI does). Then `pnpm --filter api exec eslint "{src,test}/**/*.ts"` (no `--fix`) and `pnpm --filter api test`. Expected: all pass. Record the counts in `$EV/t0-baseline.txt`.
- [ ] **Step 3:** Commit the Accepted plan: `git add docs/superpowers/plans/2026-12-09-api-runtime-secret-configuration-plan.md && git commit -m "docs(226): accept the API runtime secret configuration plan (M5)"`. No trailer.

### Task 1: Keep every `.env` file out of the build context (type: code; failing-first by context probe)

Implements spec §4.1, invariant 1, §7.1.

**Files:** Modify `.dockerignore` (the line `.env`).

- [ ] **Step 1: Failing-first.** Export `HEAD` (Task 0's commit) into `$V/ctx-before`, add the planted files, run the context probe on it. Save to `$EV/t1-probe-before.txt`. Expected (the defect): the list includes `/ctx/apps/api/.env`, `/ctx/apps/web/.env` and `/ctx/packages/ui/.env`, and does **not** include `/ctx/.env`.
- [ ] **Step 2:** In `.dockerignore`, replace the line `.env` with `**/.env`. Change nothing else.
- [ ] **Step 3:** Commit: `git commit -am "fix(docker): keep every .env file out of the build context (#226)"`.
- [ ] **Step 4: Passing.** Export the new `HEAD` into `$V/ctx-after`, plant the same files, run the probe, save to `$EV/t1-probe-after.txt`. Expected exactly: `/ctx/.env.example`, `/ctx/apps/web/.env.example`, `/ctx/apps/web/.env.local`. No path ending in `/.env`.

### Task 2: Pass `apps/api/.env` to the `api` container at runtime (type: code; failing-first by container start)

Implements spec §4.2, §4.3, invariants 3 and 5.

**Files:** Modify `docker-compose.yml` (the `api` service only).

- [ ] **Step 1: Prerequisite.** `ss -ltn '( sport = :3000 or sport = :55426 )'` shows no listener. If either port is in use, **stop** and report; do not stop any other container.
- [ ] **Step 2: Failing-first.** Export `HEAD` (Task 1's commit) into `$V/t2`. Write the fake configuration there (shared definitions). Run `dc2 up -d --build api > $V/t2-up.out 2>&1`. After 30 s, `dc2 logs api > $V/t2-logs-before.out 2>&1`; it contains `JWT_SECRET must be set`, and `dc2 ps -a api` shows the container restarting or exited. Save the lines matching `JWT_SECRET must be set` and the `ps` line to `$EV/t2-before.txt`. This reproduces #226: the clean image carries no `.env`, and Compose does not pass the file. Then `dc2 stop api`.
- [ ] **Step 3:** In `docker-compose.yml`, in the `api` service, directly before `environment:`, add:

  ```yaml
      # Runtime configuration (#226): JWT_SECRET, JWT_EXPIRES_IN and the rest of
      # apps/api/.env reach the container here, never through the image
      # (.dockerignore excludes every .env). The environment: entries below
      # take precedence over this file. Required: `docker compose up` refuses
      # to start when it is missing.
      env_file:
        - apps/api/.env
  ```

  Change nothing else in the file.
- [ ] **Step 4:** Commit: `git commit -am "fix(compose): pass apps/api/.env to the api container at runtime (#226)"`.
- [ ] **Step 5: Passing.** Copy the committed `docker-compose.yml` over `$V/t2/docker-compose.yml` (no rebuild is needed for this check). `dc2 up -d api > $V/t2-up2.out 2>&1`. Expected: within 60 s, `curl -s http://localhost:3000/graphql -H 'content-type: application/json' -d '{"query":"{ __typename }"}'` prints `{"data":{"__typename":"Query"}}`. Save the result to `$EV/t2-after.txt`. Then `dc2 logs api > $V/t2-logs-after.out 2>&1`. `grep -cF` of the fake `JWT_SECRET` over `$V/t2-up.out`, `$V/t2-logs-before.out`, `$V/t2-up2.out` and `$V/t2-logs-after.out` is `0` for each; record only the counts, never the files (invariant 7). Then `dc2 stop` (stopped containers hold no ports; nothing is removed).

### Task 3: Update the setup documentation (type: docs/process; verification by review against spec §2 item 3)

Implements spec §2 item 3, invariants 8 and 9, §7.10. TDD does not apply; Task 4 Step 13 checks the text against the verified behaviour.

**Files:** Modify `README.md`, `docs/getting-started/local-development.md`, `apps/api/README.md`.

- [ ] **Step 1: `README.md`.**
  - Run locally step 1–2: `.env` files are runtime configuration and never enter an image; `apps/api/.env` reaches the `api` container through Compose `env_file`. State the supported syntax in one sentence: one `KEY=value` per line, values unquoted without `$`, `#`, spaces or quotes, or single-quoted; Compose expands `$`. Keep `openssl rand -base64 32` as the generator.
  - Troubleshooting (`:86`): the `JWT_SECRET must be set` fix becomes "set `JWT_SECRET` in `apps/api/.env`, then `docker compose up -d api`" (no `--build`). Add a row: `env file …/apps/api/.env not found` → create it (step 1).
  - Line `:59` ("After code changes, run … --build") stays: it is about code, not `.env`.
- [ ] **Step 2: `docs/getting-started/local-development.md`.**
  - Environment files table (`:20`): `apps/api/.env` is also read by the `api` container, through Compose `env_file`.
  - Replace the paragraph at `:22` ("How `apps/api/.env` reaches the container"): no `.env` file is copied into any image (`.dockerignore` excludes `.env` at every depth); Compose loads `apps/api/.env` into the `api` container when it is created; the `environment:` entries (`DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME`, `APP_DEBUG`, `WEB_ORIGIN`, `NODE_ENV`) win over the file; after editing the file, recreate the container with `docker compose up -d api`, no rebuild; while the file is missing, `docker compose up`, `create`, `run`, `config` and `build <service>` refuse; `docker compose build` with no service names, `ps`, `logs` and `down` still work (without `-f`). List the variables the container requires: `JWT_SECRET` (required), `JWT_EXPIRES_IN` (default `8h`). State the supported syntax and that Compose expands `$` (invariant 9).
  - `:26` (apps/web): the web image no longer takes values from `apps/web/.env`; `NEXT_PUBLIC_API_URL` defaults to `http://localhost:3000/graphql` unless a `.env.*` file such as `apps/web/.env.local` sets it (spec §6).
  - `:105`: keep `docker compose config | grep DB_NAME` (filtered); add that it needs `apps/api/.env` to exist, and that unfiltered `docker compose config` output includes `JWT_SECRET`, so do not share it (invariant 8).
  - Troubleshooting (`:184`): cause becomes "`JWT_SECRET` missing or empty in `apps/api/.env`"; fix becomes `docker compose up -d api` (no `--build`). Add the `env file … not found` row.
- [ ] **Step 3: `apps/api/README.md:31`.** Add one sentence: in the Compose stack, the same values reach the container as environment variables through `env_file`, not as a file in the image.
- [ ] **Step 4:** Over the whole repository except `docs/superpowers/`, `docs/workflows/` and `node_modules`: `git grep -n -e 'copied into the API image' -e 'after changing .apps/api/.env' -e 'when the image was built' -- ':!docs/superpowers' ':!docs/workflows'` prints nothing, and `git grep -nE 'JWT_SECRET=[^<[:space:]]' -- '*.md' ':!docs/superpowers' ':!docs/workflows'` prints nothing (no value). Any other stale site found is fixed in this step (spec §2 item 3, "plus any other").
- [ ] **Step 5:** Commit: `git commit -am "docs(226): document runtime configuration for the api container"`.

### Task 4: Whole-change verification from a clean export (type: code; no edits expected)

Implements spec §7.1–7.11. Every step saves its output to `$EV/t4-<step>.txt`. If a step fails, stop, record it, and do not edit to make it pass without returning to the owner (a failure here may need M4/M5 or M2/M3).

- [ ] **Step 1: Prerequisite.** `dc2 stop` (idempotent; frees any port Task 2's project held). Then `ss -ltn '( sport = :3000 or sport = :55426 )'` shows no listener. If either port is in use, **stop** and report; do not stop any other container.
- [ ] **Step 2: Clean export (§7.2).** Export the final `HEAD` into a new `$V/final`. `git -C <worktree> status --porcelain` is empty; record `HEAD`. `$V/final` now holds tracked files only.
- [ ] **Step 3: Build context (§7.1).** Repeat Task 1 Step 4 on a separate export of the final `HEAD`. Same expected set.
- [ ] **Step 4: Clean builds (§7.2).** In `$V/final`, before any untracked file exists: `env -u NODE_ENV -u APP_DEBUG -u WEB_ORIGIN -u JWT_SECRET -u JWT_EXPIRES_IN -u ADMIN_SEED_EMAIL -u ADMIN_SEED_PASSWORD DB_PORT=55426 DB_USERNAME=c226 DB_NAME=c226 DB_PASSWORD=unused docker compose -p c226final build > $V/build.out 2>&1` (written out in full, not through `dcf`; bare `build`, no service names: it works without `apps/api/.env`). Expected: exit 0; images `c226final-api`, `c226final-web`, `c226final-migrate`.
- [ ] **Step 5: Image contents (§7.3).** For each of `c226final-api` and `c226final-web`:
  - `docker run --rm --entrypoint sh <image> -c "find / -xdev -name .env 2>/dev/null"` prints nothing.
  - `docker save <image> -o $V/<name>.tar`, extract it, read `manifest.json`, and for each archive in its `Layers` list `tar -tf <layer> | grep -E '(^|/)\.env$'` prints nothing. Record the layer count.
  - `docker history --no-trunc --format '{{.CreatedBy}}' <image> | grep -c JWT_SECRET` is `0`; `docker image inspect -f '{{json .Config.Env}}' <image> | grep -c JWT_SECRET` is `0`.
  - Delete the `.tar` and extracted files after recording.
- [ ] **Step 6: Start with runtime configuration (§7.4).** Now write the fake configuration into `$V/final` (new values). `dcf up -d api 2> $V/up.err`. `dcf ps -a migrate` shows `Exited (0)`. The `{ __typename }` check prints `{"data":{"__typename":"Query"}}`.
- [ ] **Step 7: Secret reaches the container, never printed (§7.5, invariant 10).** Let `S` be the fake `JWT_SECRET`.
  - `dcf exec -T api sh -c 'printf %s "$JWT_SECRET" | sha256sum'` equals `printf %s "$S" | sha256sum`. Record both hashes (the value is not recorded).
  - Each of `$V/up.err`, `dcf ps -a` and `dcf logs api` gives `grep -cF -- <x>` = `0` for `x` = `S`, its first 12, last 12 and middle 12 characters.
  - `$V/build.out` predates the secret (Step 4), so it is not grepped; `build` output is covered by Task 2's `up --build`, which ran with a fake secret in the file: `grep -cF` of that secret over Task 2's saved output is `0` (record it in Task 2 Step 5).
  - Compare inside the container only; do not use `docker compose config` output for this (M3 round 2 note 2).
- [ ] **Step 8: Overrides kept (§7.6).** `dcf exec -T api printenv DB_HOST DB_PORT DB_USERNAME DB_NAME NODE_ENV APP_DEBUG WEB_ORIGIN` prints `postgres`, `5432`, `c226`, `c226`, `development`, an empty line, `http://localhost:3001` — not the wrong values from `apps/api/.env`. (Non-secret; may be recorded.) `DB_PASSWORD` is compared by hash with the root `.env` value.
- [ ] **Step 9: `JWT_EXPIRES_IN` honoured (§7.8).** Seed the fake owner inside the container: `dcf exec -T api pnpm db:seed`. Expected: exit 0, and the output does not contain `Skipping dev Owner seed`. Then log in:

  `curl -s -D $V/login.h -o $V/login.b http://localhost:3000/graphql -H 'content-type: application/json' -d '{"query":"mutation($i: LoginInput!){ login(loginInput: $i){ success } }","variables":{"i":{"email":"owner@c226.test","password":"<fake ADMIN_SEED_PASSWORD>"}}}'`

  Expected: the body has `"success":true`; the `clensy_admin_session` `Set-Cookie` header has `Max-Age=7200`; the cookie's JWT payload (decoded with `node -e`) has `exp - iat = 7200`. Record only `success`, `Max-Age` and `exp - iat`, never the token. Delete `$V/login.h` and `$V/login.b`.
- [ ] **Step 10: Missing secret and missing file (§7.7, §4.3).**
  - Remove the `JWT_SECRET` line from `$V/final/apps/api/.env`; `dcf up -d --force-recreate api`; after 30 s, `dcf logs api | grep -c 'JWT_SECRET must be set'` ≥ 1 and the container is restarting or exited. `dcf stop api`.
  - Move `$V/final/apps/api/.env` aside. `dcf up -d api` exits `14` and stderr contains `env file` and `apps/api/.env not found`; `dcf config -q` exits `14`; `dcf build api` exits non-zero naming the file; bare `dcf build` (cached), `dcf ps -a` and `dcf logs api` exit `0`. Move the file back. Record these exit codes for erratum E1.
- [ ] **Step 11: Existing checks (§7.9, invariant 6).** In the worktree: `pnpm --filter api exec eslint "{src,test}/**/*.ts"` and `pnpm --filter api test` pass. Run the API e2e suite against the **throwaway** Postgres, so no shared database is touched:

  `env -u NODE_ENV -u APP_DEBUG -u JWT_SECRET -u JWT_EXPIRES_IN -u ADMIN_SEED_EMAIL -u ADMIN_SEED_PASSWORD DB_HOST=localhost DB_PORT=55426 DB_USERNAME=c226 DB_PASSWORD=<fake> DB_NAME=c226_test pnpm --filter api test:e2e`

  Expected: pass, including `e2e-static-guards.e2e-spec.ts` and the GraphiQL checks (Task 0 built them). Record counts. The worktree has no `apps/api/.env`; e2e takes these values from the launch environment. Also record `git diff --stat 211eba1..HEAD`: it lists no file under `apps/api/src`, `apps/api/test`, `apps/web` or `packages/` (invariant 6: host-run seeds and migrations read configuration unchanged).
- [ ] **Step 12: Supported syntax (§7.11).** By shape only (Global Constraints exception), the developer's `apps/api/.env` in the main checkout: every non-blank, non-comment line is `KEY=value` with the value unquoted and free of `$`, `#`, whitespace and quotes, or single-quoted. Record per-key `plain`/`single-quoted`/`OUTSIDE`, never values. `openssl rand -base64 32` output matches `^[A-Za-z0-9+/=]+$` (run 20 times, record the count of matches).
- [ ] **Step 13: Documentation (§7.10).** Each site in spec §2 item 3 states what Steps 4–10 showed. Record a site-by-site table in the M6 record.
- [ ] **Step 14: Stop, then teardown only if approved.** `dcf stop`. The owner's separate named teardown approval is recorded (header, 2026-12-09): run `dc2 down -v` and `dcf down -v` (no `--rmi`) and record that zero containers, networks and volumes remain for `c226t2` and `c226final`. Otherwise leave them stopped and list them in the M6 record; a later approved teardown runs as `docker compose -p <project> down -v` from any directory (no compose file needed; M5 round 2 probe). Remove `$V` (fake values and exports only). Record `docker image ls 'c226*'`.
- [ ] **Step 15:** Commit the M6 record into this plan's "Gate outcomes" section (`docs(226): record M6`).

**Deferred to the PR stage (spec §7.9, CI part):** "CI's required checks pass on the PR" is satisfied when the owner requests a PR, by `CLAUDE.md` "Merge preflight" step 5 (Lint, Test, API e2e and Release gate pass on the current head). No PR is opened under this plan without that request.

## Traceability

| Spec | Task |
| --- | --- |
| §4.1, invariant 1 | Task 1; Task 4 Steps 3, 5 |
| §4.2, invariant 5 | Task 2; Task 4 Step 8 |
| §4.3 | Task 2 Step 2; Task 4 Steps 6, 9, 10 |
| §4.4, §3 supported syntax, invariant 9 | Task 3; Task 4 Step 12 |
| Invariants 2, 3, 4 | Task 4 Step 5 (no `ENV`/history entry); Task 2 Step 2 (image does not start without runtime secret); Global Constraints (no fallback) |
| Invariant 6 | Task 4 Step 11 (host-run e2e, unit, lint; `git diff --stat` shows no `apps/api/src` or `apps/api/test` change) |
| Invariants 7, 8, 10 | Shared definitions; Task 3 Steps 2, 4; Task 4 Step 7 |
| §2 item 3, §7.10 | Task 3; Task 4 Step 13 |
| §7.1–7.11 | Task 4 Steps 3–13; §7.9 CI part deferred to the PR stage (Task 4, deferral) |

## Risks (execution only)

- **Port 3000 or 55426 in use.** Stop and report (Task 2 Step 1); never stop the developer's containers.
- **Seeding inside the container fails** (for example `ts-node` missing in the image). Fallback, recorded as such: run `pnpm --filter api db:seed` on the host from the worktree with the launch environment `DB_HOST=localhost DB_PORT=55426 DB_USERNAME=c226 DB_PASSWORD=<fake> DB_NAME=c226 ADMIN_SEED_EMAIL=… ADMIN_SEED_PASSWORD=…` (needs Task 0's `pnpm install`).
- **Build time.** Two image builds (Task 2, Task 4) plus cache-only probe builds; layer caching applies.
- **Scratchpad cleared mid-run.** `dc2 stop` then fails for lack of `$V/t2`; use `docker compose -p c226t2 stop` from any directory. Restart Task 4 from Step 1 (with a new project name if `c226final`'s volume holds a different fake password); `$EV` (in the worktree) keeps what was recorded.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `fix/226-jwt-secret-runtime-config` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `fix/226-jwt-secret-runtime-config` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/226-jwt-secret-runtime-config` | Yes | Remove | Automatic once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/226/` |
| `.worktrees/226-jwt-secret-runtime-config/node_modules` and other build output | Yes | Remove with the worktree | Regenerable | — |
| `$EV` (`.superpowers/sdd/2026-12-09-api-runtime-secret-configuration-plan/evidence/`) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/226/` |
| Compose projects `c226t2` and `c226final`: their containers, networks `c226t2_default` and `c226final_default`, volumes `c226t2_clensy_postgres_data` and `c226final_clensy_postgres_data` (fake data; databases `c226` in both, and `c226_test` in `c226final`) | Yes | Remove with `down -v` at the end of M6 (Task 4 Step 14), **only under a separate explicit owner approval naming these projects, networks, volumes and databases**. Accepting this plan does not authorize it. Without that approval: keep, stopped, for a separate task. | Separate named owner approval | — |
| Images `c226t2-api`, `c226t2-migrate`, `c226final-api`, `c226final-web`, `c226final-migrate`; BuildKit build cache | Yes | Keep | Docker images are never removed in a slice closeout (`CLAUDE.md`); a separate task | — |
| Scratch directory `$V` | Yes | Removed in Task 4 Step 14 | Automatic (holds only fake values and exports) | — |

Context probes use `--output type=cacheonly` and create no image.

No shared database, no `clensy-platform` container, image or volume is created, changed or removed. The local `clensy-platform` stack still points at the broken `clensy-platform-api:latest`; rebuilding it after the merge is the owner's separate action (#226 comment, 2026-12-08).

## Gate outcomes

### M6 — Complete (2026-12-09)

- **Gates confirmed:** spec Accepted (revision 3, `5399933`); plan Accepted (revision 4, `d85cc43`).
- **Commits:** `1bc6b2c` (Task 1, `.dockerignore`), `725690d` (Task 2, `docker-compose.yml`), `fb88fa1` (Task 3, docs). Task 0 Step 3's plan commit was made at acceptance (`d85cc43`).
- **Environment:** Node v20.20.0 and pnpm 10.30.3 (corepack), selected by `PATH`, because the shell's default Node is v24. Docker 27.1.1, Compose v2.29.1.
- **Evidence:** `.superpowers/sdd/2026-12-09-api-runtime-secret-configuration-plan/evidence/` (19 files plus `MANIFEST.sha256`, verified). Values were generated fake ones only; no secret or password, fake or real, appears in any evidence file (checked by `grep -F` of every fake value before the scratch directory was removed: 0).
- **Deviations from the plan:** none in substance. Additions: a positive control for the layer scan (Task 4 Step 5) and a note on expected e2e log noise (Step 11).

| Plan step | Result |
| --- | --- |
| Task 0 baseline | `build:graphiql` exit 0; eslint exit 0; unit 91 suites, 1426 tests passed |
| Task 1 Step 1, failing-first | Context probe on `d85cc43` with planted files received `apps/api/.env`, `apps/web/.env`, `packages/ui/.env` (and `.env.example`s, `apps/web/.env.local`); root `.env` excluded. Defect confirmed. |
| Task 1 Step 4, passing | On `1bc6b2c`: exactly `/ctx/.env.example`, `/ctx/apps/web/.env.example`, `/ctx/apps/web/.env.local` |
| Task 2 Step 2, failing-first | Clean export of `1bc6b2c`, no `env_file`: `api` restarting, `JWT_SECRET must be set` ×10, RestartCount 10. #226 reproduced. |
| Task 2 Step 5, passing | With `env_file` (`725690d`): `{"data":{"__typename":"Query"}}`; fake secret in the four saved `up`/`logs` outputs: 0, 0, 0, 0 |
| Task 3 Step 4 | Stale-text grep: no match; value grep: no match; remaining `apps/api/.env` + image/build mentions are the new text only |
| Task 4 Step 1 | `c226t2` stopped; no listener on 3000 or 55426 |
| Task 4 Step 2 | Export of `fb88fa1`; worktree clean; no `.env` in the export |
| Task 4 Step 3 (§7.1) | Same three-file set as Task 1 Step 4 |
| Task 4 Step 4 (§7.2) | Bare `docker compose -p c226final build` in the clean export, no `apps/api/.env`: exit 0, no warnings; `c226final-api` `76e428f53e84`, `-web` `7a498717b7a2`, `-migrate` `e8aef78d2f7c` |
| Task 4 Step 5 (§7.3) | api and web: 0 `.env` in the filesystem; 10 layers each, 0 `.env` entries; 0 history and 0 `Config.Env` entries naming `JWT_SECRET`. Positive control: the same scan finds 2 `.env.example` entries in the api layers. |
| Task 4 Step 6 (§7.4) | `up` exit 0; `migrate` Exited (0); `{"data":{"__typename":"Query"}}` |
| Task 4 Step 7 (§7.5, inv. 10) | Container and file `JWT_SECRET` SHA-256 equal; full, first-12, last-12 and middle-12 fragments: 0 in `up` stderr, `ps`, `logs` |
| Task 4 Step 8 (§7.6) | `DB_HOST=postgres`, `DB_PORT=5432`, `DB_USERNAME=c226`, `DB_NAME=c226`, `NODE_ENV=development`, `APP_DEBUG=` (empty), `WEB_ORIGIN=http://localhost:3001`, despite opposite values in `apps/api/.env`; `DB_PASSWORD` hash equals the root `.env` value |
| Task 4 Step 9 (§7.8) | In-container `pnpm db:seed` exit 0, owner seeded; login `success: true`; `Max-Age=7200`; JWT `exp - iat = 7200` |
| Task 4 Step 10 (§7.7) | No `JWT_SECRET`: `JWT_SECRET must be set` ×8, restarting. No file: `up -d api` 14, `config -q` 14, `build api` 1 (each naming `apps/api/.env not found`); bare `build`, `ps -a`, `logs api` 0. Matches erratum E1. |
| Task 4 Step 11 (§7.9, inv. 6) | eslint exit 0; unit 91/1426 passed; e2e 65 suites, 733 tests passed (`c226_test` on the throwaway Postgres, launch environment only), including `e2e-static-guards` and `app`. The `refused: database "clensy" is not a Test database` log lines come from the deliberate refusal test at `datasource-guard.e2e-spec.ts:263`. `git diff --stat 211eba1..HEAD`: `.dockerignore`, `docker-compose.yml`, `README.md`, `apps/api/README.md`, `docs/getting-started/local-development.md`, the spec and this plan; nothing under `apps/api/src`, `apps/api/test`, `apps/web` or `packages/`. |
| Task 4 Step 12 (§7.11) | Main checkout `apps/api/.env`, by shape: all 10 keys `plain`; `openssl rand -base64 32` inside the syntax 20/20 |
| Task 4 Step 13 (§7.10) | See the table below |
| Task 4 Step 14 | Owner-approved teardown: `down -v` of `c226t2` and `c226final` exit 0; afterwards 0 containers, 0 networks, 0 volumes for each. Images kept: `c226t2-api`, `c226t2-migrate`, `c226final-api`, `c226final-web`, `c226final-migrate`. `clensy-platform` containers unchanged (web and postgres up, api exited as before, migrate exited). Scratch directory removed. |
| §7.9 CI part | Deferred to the PR stage (plan, Task 4 deferral) |

**Documentation against verified behaviour (Task 4 Step 13):**

| Site | States | Verified by |
| --- | --- | --- |
| `README.md` Run locally step 1 | `.env` files are runtime configuration, never copied into an image; Compose passes `apps/api/.env` to `api` | Steps 3, 5, 6 |
| `README.md` step 2 | Supported syntax; Compose expands `$`; `openssl rand -base64 32` | Step 12 |
| `README.md` Common issues | `JWT_SECRET must be set` → `docker compose up -d api`, no rebuild; `env file … not found` row | Steps 7, 10 |
| `local-development.md` Environment files table | `apps/api/.env` read by the `api` container through `env_file` | Step 7 |
| `local-development.md` "How `apps/api/.env` reaches the container" | No `.env` in context or image; `environment:` wins (list); `JWT_SECRET` required, `JWT_EXPIRES_IN` default `8h`; recreate not rebuild; which commands need the file (E1 forms); syntax | Steps 3, 5, 8, 9, 10, 12 |
| `local-development.md` apps/web paragraph | `apps/web/.env` excluded; `.env.*` such as `.env.local` still reach the build | Step 3 |
| `local-development.md` `docker compose config` hint | Needs the file; keep the `grep`, full output includes `JWT_SECRET` | Step 10 (`config -q` 14) |
| `local-development.md` Troubleshooting | `JWT_SECRET` missing/empty → `up -d api`; `env file … not found` row | Step 10 |
| `apps/api/README.md` Configuration | In Compose, values arrive as environment variables through `env_file`, not as a file in the image | Steps 5, 7 |

### M7 — Approved for merge (2026-12-09)

- **Verdict:** **Approved for merge**. No merge blockers.
- **Subject:** branch `fix/226-jwt-secret-runtime-config`, range `211eba1..3eef686` (`08d967c`, `5399933`, `d85cc43`, `1bc6b2c`, `725690d`, `fb88fa1`, `3eef686`). No PR (not authorized).
- **Accepted specification:** `docs/superpowers/specs/2026-12-09-api-runtime-secret-configuration-design.md` (revision 3). **Accepted plan:** this document (revision 4).
- **Review basis: an independent review.** A fresh agent context on the most capable model reviewed the change; it did not implement it, and had not seen the M3 or M5 reviews. It was given the Accepted spec, the Accepted plan, the branch range and the M6 evidence, and worked read-only. `CLAUDE.md` would permit a self-review for this settings- and docs-only slice; an independent review was used to keep the standard the owner set for M3. This record is written by the implementer and cites that review.
- **Live configuration:** N/A (no live setting outside the repository).
- **Plan tasks:** Task 0 ✓, Task 1 ✓, Task 2 ✓, Task 3 ✓, Task 4 ✓; §7.9 CI part deferred to the PR stage (Merge preflight step 5).
- **Verification reviewed:** `MANIFEST.sha256` 19/19 OK, and every evidence file read; failing-first runs for Tasks 1 and 2 confirmed genuine; scope (`git diff --name-only 211eba1..3eef686`) equals the plan's file list; no `Co-Authored-By` or "Generated" line in any commit message; compose comment checked against the e2e seeder guard (`e2e-static-guards.e2e-spec.ts:513-522`); no secret-like run in the evidence apart from digests. Reviewer probe (busybox, fake values, project `m7probe226`, removed afterwards): editing the `env_file` and running `docker compose up -d <service>` recreates the container with the new value (confirms the docs' recreate-not-rebuild instruction), and `environment:` overrides `env_file`.
- **Non-blocking observations (not merge blockers):**
  - N7-1: `README.md:31` says Compose passes the file "when it starts it"; `docker compose start`/`restart` do not re-read `env_file`. "creates it" would be exact (`local-development.md:22` already says so). M9 candidate.
  - N7-2: the M6 record's "every fake value grepped: 0" check is recorded in evidence only for the DB password. The reviewer's own pattern scan found no secret. Process note for future slices: save per-value counts.
  - N7-3: the `e2e-static-guards:` and `app e2e (GraphiQL):` lines in `t4-11.txt` are empty (the grep matched nothing); 65/65 suites equal the 65 `*.e2e-spec.ts` files, which include both.
  - N7-4: `down` without the file was verified in the M3/M5 probes, not re-run in M6 Step 10b.
  - N7-5: `local-development.md:25` omits `pull` from the commands that need the file (harmless). M9 candidate.
  - N7-6: the pre-existing comment at `docker-compose.yml:56` ("`.env` is dockerignored") means the root `.env`; it is now ambiguous beside `env_file`. Outside this slice's authorized edit. M9 candidate.
  - N7-7: erratum E1 remains open in the spec text (owner decision: spec unchanged).

### Slice Completion Report (M6, superseded by M7 below)

| Field | Result |
| --- | --- |
| Slice | #226 API runtime secret configuration |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/226 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | Pending |
| M8 | Pending |
| M9 | Pending |
| Branch | `fix/226-jwt-secret-runtime-config` (local only, not pushed) |
| PR | None (not authorized) |
| Status | **Ready for M7** |

#### Shipped

- No `.env` file at any depth enters the Docker build context, so none reaches an API or web image layer.
- The `api` service receives `apps/api/.env` at runtime through a required Compose `env_file`; the existing `environment:` overrides still win.
- A clean build from a tracked commit starts under Compose; a missing `JWT_SECRET` fails with the existing message; a missing file stops `docker compose up` naming it.
- Setup documentation describes runtime configuration, the supported file syntax, recreate-not-rebuild, and the commands that need the file.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** — unit 1426/1426; API e2e 733/733 (throwaway Postgres) |
| Typecheck | N/A — no TypeScript changed |
| Lint | **Passed** — `api` eslint, no output |
| Build | **Passed** — clean `docker compose build` of api, web and migrate from `fb88fa1` |
| Package validation | **Passed** — build-context probe, layer scan (with positive control), runtime hash, overrides, token lifetime, missing-secret and missing-file checks (Task 4 Steps 3–12) |

#### Next Gate

**M7 — Code Review**

### Slice Completion Report (M7)

| Field | Result |
| --- | --- |
| Slice | #226 API runtime secret configuration |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/226 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** |
| M8 | Pending |
| M9 | Pending |
| Branch | `fix/226-jwt-secret-runtime-config` (local only, not pushed) |
| PR | None (not authorized) |
| Status | **Ready for M8** |

#### Shipped

- No `.env` file at any depth enters the Docker build context or any API or web image layer.
- The `api` container receives `apps/api/.env` at runtime through a required Compose `env_file`; the `environment:` overrides still win.
- A clean build from a tracked commit starts under Compose; a missing secret or file fails clearly.
- Setup documentation describes the runtime configuration path.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** — unit 1426/1426; API e2e 733/733 (M6) |
| Typecheck | N/A — no TypeScript changed |
| Lint | **Passed** — `api` eslint |
| Build | **Passed** — clean `docker compose build` from `fb88fa1` |
| Package validation | **Passed** — M6 Task 4 Steps 3–12, re-read by the M7 reviewer |

#### Next Gate

**M8 — Refactoring**


### M8 — Complete (2026-12-09)

```text
Decision: Complete
Subject: branch fix/226-jwt-secret-runtime-config; docker-compose.yml (api service comments only)
Scope:
- docker-compose.yml, the comments on the api service's APP_DEBUG, WEB_ORIGIN and NODE_ENV entries
Accepted specification: docs/superpowers/specs/2026-12-09-api-runtime-secret-configuration-design.md (revision 3)
Accepted implementation plan: this document (revision 4)
M7 / authorization: Approved for merge (7c0abea); owner request 2026-12-09 to complete M8 and M9 and resolve every reviewer observation

Maintainability goals:
- N7-6: the pre-existing comment ".env is dockerignored — pass through so the container sees the host value" meant the
  root .env and read ambiguously beside the new env_file entry. State which .env these entries come from, that
  build-context exclusion and Compose substitution are separate, and that the entries override apps/api/.env.

Changes:
- 024bc12 refactor(compose): rewritten comments only (one comment block before APP_DEBUG; the WEB_ORIGIN comment no
  longer says "regardless of .env", which env_file made untrue; "root .env" in the NODE_ENV comment). No key, value,
  order or indentation changed. The comments match none of the e2e seeder-guard patterns (Global Constraints).

Verification:
Before and after (evidence m8-config-equivalence.txt): in one scratch project directory with identical fake values,
docker compose -p c226m8 config renders HEAD's file (7c0abea) and the edited file byte-for-byte identically
(sha256 5647fc34…82c6 both); a scratch mutation (WEB_ORIGIN default 3001→3009) changes the output (control).
A first attempt used three directories and differed only by absolute paths; it was discarded and is noted in the file.
After, on ccb69c3: the full final verification below, including e2e-static-guards (55/55 passed).

Externally observable behavior changes: None

Gate: Complete — proceed to M9.
```

No other refactoring is worthwhile: the slice's code is one `.dockerignore` line and one `env_file` entry.

### M9 — Complete (2026-12-09)

```text
Decision: Complete
Subject: #226, branch fix/226-jwt-secret-runtime-config
Accepted specification: docs/superpowers/specs/2026-12-09-api-runtime-secret-configuration-design.md (revision 3)
Accepted implementation plan: this document (revision 4)
M7: Approved for merge (7c0abea)
M8: Complete (024bc12)

Documentation scope:
- README.md (Run locally, step 1)
- docs/getting-started/local-development.md ("How apps/api/.env reaches the container" bullets)
- this plan's Gate outcomes (records only)

Updated artifacts:
- README.md ← N7-1 (M7 record); verified by F10
- docs/getting-started/local-development.md ← N7-1 and N7-5 (M7 record); verified by F10 and F12
- this plan ← M8, M9, final verification and evidence-remediation records (corrected after the M7 re-review, NB-2: this line
  first also named the M7 re-review and M10 records, which were written later, below)
- README.md step 1 ← M7 re-review NB-3 (d8c59f7): "no file named .env", variants such as .env.local not excluded

Editorial changes:
- none beyond the content changes below

Content updates (ccb69c3):
- README step 1: Compose reads apps/api/.env when it creates the api container, not each time it starts;
  docker compose restart keeps the old values; docker compose up -d api recreates it with the new ones (was:
  "passes … when it starts it").
- local-development.md, "After editing" bullet: restart, or stop then start, keeps the values the container was
  created with.
- local-development.md, "The file must exist" bullet: pull added; the commands that stop without the file
  (up, create, run, pull, config, build <service>) and those that still work (bare build, ps, logs, down) are listed
  as two separate groups.

Verification:
- Every changed claim checked against F10 and F12 below
- Links: no link added or changed
- Heading hierarchy: unchanged
- Status consistency: spec Accepted (revision 3, unchanged; erratum E1 stays in this plan, owner decision); plan Accepted
  (revision 4); gate records appended, earlier records unchanged
- Terminology: "creates"/"recreate" used as in local-development.md and Compose; "env_file", "environment:" as in the spec
- Duplicates / outdated refs: README.md and local-development.md now agree on create vs restart; the old "starts it"
  wording is gone (grep: 0)

Gate: Documentation complete. Code/behavior/contracts unchanged by this stage.
```

### Final verification on `ccb69c3` (M8/M9, 2026-12-09)

Plan Task 4 repeated on the final code head, with project `c226m9` (directory: a new scratchpad export; fake values generated for this run; removed afterwards), plus the checks the M7 observations asked for. Evidence: batch `m8-m9/` beside the M6 evidence (`MANIFEST-m8-m9.sha256`), archived as described in the handoff.

| Check | Result | Evidence |
| --- | --- | --- |
| Clean export, ports | `ccb69c3`; worktree clean; no listener on 3000 or 55426; export has no `.env` | `f01-f02-prereq-export.txt` |
| Build context (§7.1); api and web share context `.` and the one `.dockerignore` | Planted `.env` at root, `apps/api`, `apps/web`, `packages/ui`: none received. Received: `.env.example`, `apps/web/.env.example`, `apps/web/.env.local`, `apps/api/.env.development` (variants unaffected, Q1) | `f03-context-probe.txt` |
| Clean bare build (§7.2), no `.env` files present | exit 0; `c226m9-api` `333971c4b91d`, `-web` `b878757f69ae`, `-migrate` `22a6f5a0c0b8`; warnings are pnpm download-speed and "ignored build scripts" notices only | `f04-build.txt` |
| Image contents (§7.3) | api and web: 0 `.env` in filesystem; 10 layers each, 0 `.env` entries; positive control 2 `.env.example` each; 0 `JWT_SECRET` in history and `Config.Env` | `f05-image-contents.txt` |
| Start (§7.4) | `up -d api` 0; migrate Exited (0); `{"data":{"__typename":"Query"}}` | `f06-f08-runtime.txt` |
| Secret reaches container (§7.5) | Container and file SHA-256 equal; full and 12-character fragments: 0 in `up` stdout/stderr, `ps`, `logs` | `f06-f08-runtime.txt` |
| Overrides win (§7.6) | `postgres`, `5432`, `c226`, `c226`, `development`, empty, `http://localhost:3001` against wrong values in the file; `DB_PASSWORD` hash equals the root value, not the file's | `f06-f08-runtime.txt` |
| `JWT_EXPIRES_IN` (§7.8) | Seed exit 0; login success; `Max-Age=7200`; JWT `exp - iat = 7200` | `f09-f10-login-restart.txt` |
| Restart vs recreate (N7-1) | After editing the file (new secret, `3h`): `restart` and `stop`+`start` keep the container ID, `2h`, the old secret hash and `Max-Age=7200`; `up -d api` recreates it: new ID, `3h`, new secret hash, `Max-Age=10800`, `exp - iat = 10800` | `f09-f10-login-restart.txt` |
| Missing and empty `JWT_SECRET` (§7.7); no fallback | Absent: `JWT_SECRET must be set` ×8, restarting, exit 1, GraphQL unreachable. Empty (`JWT_SECRET=`): same. Container `NODE_ENV=development`; the guards fall back only under `NODE_ENV=test`, and no file under `apps/api/src` changed | `f11-f12-failures.txt` |
| Missing file (§4.3, E1, N7-4, N7-5) | `up -d api`, `create`, `run`, `pull`, `config -q`: 14; `build api`: 1, each naming `apps/api/.env not found`. Bare `build`, `ps -a`, `logs api`, `--dry-run down`: 0 | `f11-f12-failures.txt` |
| eslint, unit (§7.9) | eslint exit 0, no output; unit 91 suites, 1426 tests passed | `f13a-eslint.log`, `f13b-unit.log` |
| e2e (§7.9), throwaway `c226_test` on `c226m9` Postgres | Run 1: exit 0, 65/65 suites, 733/733 tests (complete log). Run 2 (`--verbose --json`): exit 0; per-suite list, all 65 `PASSED`, including `test/e2e-static-guards.e2e-spec.ts` 55/55 and `test/app.e2e-spec.ts` 8/8 (five GraphiQL tests) | `f13c-e2e-run1.log`, `f13d-e2e-run2-suites.txt`, `f13e-e2e-run2.log`, `f13f-e2e-run2.json` |
| Syntax (§7.11) | Main checkout `apps/api/.env`: all 10 keys `plain` (shape only); `openssl rand -base64 32` 20/20 | `f14-f15-syntax-scope.txt` |
| Scope | `211eba1..ccb69c3`: `.dockerignore`, `docker-compose.yml`, `README.md`, `apps/api/README.md`, `local-development.md`, spec, plan; nothing under `apps/api/src`, `apps/api/test`, `apps/web`, `packages/`; no `Co-Authored-By` or "Generated with" line | `f14-f15-syntax-scope.txt` |
| Secret leak (N7-2) | See "Evidence remediation" | `f16-secret-scan.txt` |
| State | `c226m9` stopped (not removed); `c226t2`/`c226final` 0/0/0; `clensy-platform` containers as before; scratch removed | `f17-stop-state.txt` |

### Evidence remediation (M8/M9, 2026-12-09)

- **N7-3 (empty e2e summary lines).** Cause: the e2e Jest config uses the default reporter, which wrote no per-suite `PASS` line into the captured output (run 1 at `ccb69c3` also has 0), so M6's `grep` for those suites matched nothing. M6's raw e2e output was in the removed scratch directory and cannot be recovered. The M6 file `t4-11.txt` is kept unchanged. Resolution: two new runs on `ccb69c3`. Run 1 keeps the complete log, and run 2 adds Jest's JSON with a status for each suite and test; both exit 0, with 65/65 suites and 733/733 tests. A first attempt at run 2 passed `--` through pnpm: Jest read the flags as a test-path pattern, matched 0 suites, and exited 1 without running a test. It was rerun; this is noted in `f13e`'s header.
- **N7-2 (secret-leak check recorded only for the DB password).** `f16-secret-scan.txt` (method in `f16-leakscan.sh`) counts, without printing any value, every match of the full value and of 12-character fragments:
  - **Real values:** `JWT_SECRET`, `DB_PASSWORD`, `ADMIN_SEED_PASSWORD` and `ADMIN_SEED_EMAIL` from the main checkout's root `.env` and `apps/api/.env`.
  - **This run's fake values:** two JWT secrets, the DB password and the seed password.
  - **Scope:** the M6 evidence, the M8/M9 evidence, the branch diff and commit messages, and the raw scratch output.

  Every count is 0. M6's own fake values were discarded with its scratch directory, so they can't be checked by value. A pattern scan for 32-hex strings, long base64 runs and JWTs covers their shapes: 0 hits in the M6 evidence. The hits elsewhere are pnpm store hashes and file paths, plus 30 bcrypt hashes of e2e test-fixture passwords (TypeORM query log). Those hashes are redacted in `f13e-e2e-run2.log`, and the file says so.
- **N7-4 (`down` without the file).** Checked as `docker compose --dry-run down`: exit 0. Not run for real, because it would remove the stopped project.
- **The whole set.** The M6 `MANIFEST.sha256` still verifies 19/19, unchanged. The new files have their own `MANIFEST-m8-m9.sha256`.

**New resources (not in the Closeout inventory, which predates them):** Compose project `c226m9`. Its containers `c226m9-api-1`, `c226m9-migrate-1` and `c226m9-postgres-1` are stopped. It also has network `c226m9_default` and volume `c226m9_clensy_postgres_data`, which holds fake data in databases `c226` and `c226_test`. Images `c226m9-api`, `c226m9-web` and `c226m9-migrate` were also created. Under the Global Constraints, none is removed without a separate named owner approval, and images are kept (a separate task).

### M7 re-review after M8/M9 — Approved for merge (2026-12-09)

- **Verdict:** **Approved for merge**. No blocking findings.
- **Subject:** `211eba1..b4ec829`, with focus on `7c0abea..b4ec829` (`024bc12`, `ccb69c3`, `b4ec829`).
- **Review basis: an independent review.** A fresh agent context on the most capable model did the review. It had not implemented any of the change, and it had not seen the earlier reviewers' reports; it saw only the gate records in this plan. It worked read-only. It was given the Accepted spec, the plan with all its records, the branch diff and both evidence sets, and was told to check the files rather than the records' claims. Requested by the owner (2026-12-09).
- **Verified by the reviewer:**
  - **Compose change.** Comment-only: the diff without comment lines is empty, and the reviewer's own `config` render of `7c0abea` and `b4ec829` was identical apart from paths. Every new comment is true, and none matches a seeder-guard pattern.
  - **Docs.** README and `local-development.md` agree with each other and with F10 and F12.
  - **Evidence.** Both manifests verify: 19/19 and 18/18. Every final-verification row is supported. The e2e JSON shows 65/65 suites and 733/733 tests passed, matching the 65 spec files. The reviewer reproduced the N7-3 cause: Jest 30 with redirected output prints no `PASS` headers. The redaction note is accurate.
  - **Leak scan.** Re-run over all 39 evidence files: 0 for every real value and fragment, and 0 JWTs.
  - **Scope and history.** Scope is as listed; there are no trailers; the plan diff `7c0abea..b4ec829` removes 0 lines, so the M6 and M7 records are unchanged. No Docker resource was created or changed.
- **Findings and resolution:**
  - NB-1: Slice Completion Reports for M8 and M9 were missing. **Resolved:** added below.
  - NB-2: the M9 record's "Updated artifacts" named records that did not yet exist. **Resolved:** corrected in place, with a note.
  - NB-3: README step 1's "no `.env` file" could be read as covering `.env.*`. **Resolved:** `d8c59f7` says "no file named `.env`, at any depth … variants such as `.env.local` are not excluded". The compose comments were kept, as the reviewer allowed.
- **Outside #226 (pre-existing, not a finding):** the test-only fallback secret is used whenever `NODE_ENV=test`, and the `api` container's `NODE_ENV` comes from the root `.env` (`docker-compose.yml`, `NODE_ENV: ${NODE_ENV:-development}`). A root `.env` with `NODE_ENV=test` would therefore start the container with the test placeholder secret. This predates the slice and is application code (`token.service.ts`, `jwt.strategy.ts`). It is reported to the owner as a candidate for a separate issue, not changed here.
- **Head after resolution:** `d8c59f7` (docs) and `3f0ed58` (this record). The reviewer's focused confirmation follows in "M7 re-review: confirmation of the resolutions".

### M10 — Workflow validation: does not apply; owner-requested run Accepted (2026-12-09)

Under spec §2.12, M10 applies only when a slice changes workflow assets. `git diff --name-only 211eba1..HEAD -- docs/workflows workflow.yaml .claude` is empty, so M10 is not required for #226. The owner asked for M10 to be run (2026-12-09), so the checklist was run read-only against the installed assets and recorded here.

```text
Decision: Accepted
Subject: workflow prompt library (installed assets, unchanged by #226)
Governing specification: docs/workflows/specs/agent-workflow-design.md

Asset inventory:
- M1 conventions/prompt-library.md (+ conventions/reporting-conventions.md, conventions/configuration-change.md)
- M2 prompts/specification.md, M3 prompts/design-review.md, M4 prompts/implementation-planning.md,
  M5 prompts/plan-review.md, M6 prompts/implementation-execution.md, M7 prompts/code-review.md,
  M8 prompts/refactoring.md, M9 prompts/documentation-execution.md, M10 prompts/workflow-validation.md
- README.md (stage map M1–M10), specs/agent-workflow-design.md (process specification)

Checks:
- Every stage M1–M10 has output + asset: yes (spec §2.1/§2.2; README stage map lists all ten)
- No orphan assets: yes (14 files, each mapped above)
- Each prompt names its stage and references the governing spec: yes (9/9)
- Every gate reachable from the prior stage's success path (§2.10 item 2): yes. Each prompt's Preconditions name the
  prior gate: M3 needs an M2 Draft, M4 an Accepted spec, M5 an M4 Draft, M6 an M5-Accepted plan, M7 the M6 change set,
  M8 M7 Approved, M9 M7 Approved (or merged), M10 the process spec and M1–M9 assets
- Stage responsibilities do not overlap (§2.10 item 3): yes. One question per stage (spec §2.1). The author/review pairs
  (M2/M3, M4/M5, M6/M7) each say in their non-goals or preconditions not to do the other's work (for example
  design-review.md: no re-authoring under M2 rules). M8 excludes docs (M9), and M9 excludes M10
- Artifacts trace to Accepted predecessors (§2.10 item 4): yes. implementation-planning, plan-review,
  implementation-execution, code-review, refactoring and documentation-execution each list the Accepted spec in their
  Preconditions (and the plan from M6 on)
- M6 MUST NOT begin before M5 Accept: stated in spec and in implementation-execution.md:13-19
- Cross-references: 74 relative links in docs/workflows, 0 broken
- Providers: workflow.yaml issueTracker/sourceControl/pullRequests = github, used throughout this slice
- Configuration-change checks (C8, C9): not applicable — no live setting outside the repository
- Executability: this slice ran M2–M9 from these assets without invented stage instructions

Blocking findings:
- None

Non-blocking observations:
- The workflow defines no explicit "re-review after M8/M9" step; this slice ran one at the owner's request under the
  M7 prompt. Project policy, if wanted, belongs in CLAUDE.md, not docs/workflows (installer-managed).

Gate: Workflow validated
```

### Slice Completion Report (M8)

| Field | Result |
| --- | --- |
| Slice | #226 API runtime secret configuration |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/226 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** |
| M8 | **Complete** |
| M9 | Pending |
| Branch | `fix/226-jwt-secret-runtime-config` (local only, not pushed) |
| PR | None (not authorized) |
| Status | **Ready for M9** |

#### Shipped

- The `api` service comments in `docker-compose.yml` now state which `.env` each value comes from and that the `environment:` entries override `apps/api/.env`. Comment-only (`024bc12`).

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** — e2e 733/733 incl. `e2e-static-guards` 55/55, on `ccb69c3` |
| Typecheck | N/A — no TypeScript changed |
| Lint | **Passed** — `api` eslint |
| Build | **Passed** — clean bare build from `ccb69c3` |
| Package validation | **Passed** — rendered `docker compose config` byte-identical before and after; mutation control differs |

#### Next Gate

**M9 — Documentation**

### Slice Completion Report (M9)

| Field | Result |
| --- | --- |
| Slice | #226 API runtime secret configuration |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/226 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** |
| M7 | **Approved** (re-review after M8/M9: **Approved**) |
| M8 | **Complete** |
| M9 | **Complete** |
| M10 | Does not apply (no workflow asset changed); owner-requested run **Accepted** |
| Branch | `fix/226-jwt-secret-runtime-config` (local only, not pushed) |
| PR | None (not authorized) |
| Status | **Ready for PR** (on the owner's request) |

#### Shipped

- No file named `.env`, at any depth, enters the Docker build context or any API or web image; `.env.*` variants still do.
- The `api` container receives `apps/api/.env` at runtime through a required Compose `env_file`; `environment:` overrides still win.
- The docs state that Compose reads the file when it creates the container. `restart` keeps the old values, and `up -d api` picks up changes. The docs also list which commands need the file, `pull` included.
- Evidence gaps N7-2 and N7-3 are closed with complete e2e logs, per-suite JSON and a value-level secret scan.

#### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** — unit 1426/1426; API e2e 733/733, 65/65 suites (two runs, `ccb69c3`) |
| Typecheck | N/A — no TypeScript changed |
| Lint | **Passed** — `api` eslint |
| Build | **Passed** — clean `docker compose build` of api, web and migrate from `ccb69c3` |
| Package validation | **Passed** — final verification F01–F17 (context, layers, runtime hash, overrides, token lifetime, restart vs recreate, missing secret and file, leak scan) |

#### Next Gate

**PR and merge preflight** — only on the owner's request. CI's required checks (spec §7.9, CI part) are deferred to that stage.

### M7 re-review: confirmation of the resolutions (2026-12-09)

- **Subject:** `b4ec829..3f0ed58` (`d8c59f7` README, `3f0ed58` plan records). The same independent reviewer, read-only, made no Docker calls.
- **Verdict:** **Approved for merge carries over to `3f0ed58`**.
- **What it confirmed:**
  - NB-1, NB-2 and NB-3 are resolved.
  - The README change is docs-only and matches `f03-context-probe.txt`; no rebuild or re-test is needed.
  - The plan diff removes exactly one line (the corrected M9 entry) and otherwise only appends.
  - Only `README.md` and the plan changed, and no commit carries a trailer.
  - The M10 record is honest: it says M10 does not apply under §2.12, and that this run was at the owner's request. The 14 files and 74 links (0 broken) were re-counted.
- **New non-blocking findings, all records only, resolved in the commit that adds this section:**
  - N-1: the re-review record overstated the reviewer's independence ("not seen the earlier reviews"). It now says the reviewer had not seen the earlier reviewers' reports, only the gate records in this plan.
  - N-2: the re-review record pointed to this confirmation before it existed. It now points here.
  - N-3: the M10 record lacked §2.10 items 2–4. A line was added for each, checked against the prompts' Preconditions, non-goals and citation requirements.
- **Third check (`3f0ed58..7ee945d`), same reviewer:** **Approved for merge carries over to `7ee945d`**. It confirmed that N-1, N-2 and N-3 are resolved, that §2.10 items 2–4 hold against the prompts, that this section summarises its second report accurately, and that only the plan changed. One more non-blocking finding, N-4: the item-4 line listed design-review (M3, which reviews a Draft) instead of implementation-planning (M4), and gave per-prompt counts from an unstated grep. **Resolved** by replacing that line with the reviewer's suggested wording, without the counts, in the commit that adds this bullet. The change is records-only and was applied exactly as the reviewer suggested; it was not sent back for another review.
