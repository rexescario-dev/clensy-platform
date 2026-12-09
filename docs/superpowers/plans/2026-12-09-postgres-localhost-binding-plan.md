# Postgres Localhost Binding Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** (revision 2), 2026-12-09 (M5 round 2). |
| M5 decision | **Accepted** — 2026-12-09, by the independent reviewer's round 2 decision (no plan blockers), recorded on the owner's instruction to report an acceptance before implementation is authorised. M6 may run Tasks 0–3 and 5 when the owner authorises implementation. **Task 4 additionally needs the owner's explicit approval G1**; neither this acceptance nor the option (ii) choice is G1. M6 notes from round 2: R2-1 (leak count: check that the file exists first, or print `ERROR` when `n` is empty, so a missing file never reads as `leaks: 0`); R2-4 (the G1 request states that the recreated `api` loads the current `.env` values). The Accepted spec governs product semantics; this plan governs sequencing. |
| M5 history | **Round 1** (fresh independent reviewer, 2026-12-09, reviewed revision 1 at `33422b8`): **Returned for Revision**. P1 (executability, sequencing; G1 accuracy under spec §7.1 N6): with the planned edit, `dcb --dry-run up -d` recreates all four containers (`postgres`, `migrate`, `api`, `web`), not `postgres` only, because Compose recreates the dependents of a recreated service; `--no-deps postgres` recreates `postgres` only. Task 3 Step 4 would therefore always fail, G1 (a) and (c) describe the wrong action and rollback, and Task 4 Steps 1, 3 and 5 expect unchanged `api`/`web` IDs. Reproduced by the author with dry-runs (an unmodified copy recreates nothing). Required: re-plan Stage B with either `--no-deps postgres` or a full recreate stated in G1, and dry-run both the apply and the rollback in Stage A. P2 (executability, invariant 7): Task 3 Step 6's `(PASSWORD|SECRET)=` count over the whole diff matches the plan's own fake values (2 today), and the "cannot reach" count matches the spec and plan (13 today); both need a pathspec limited to the three changed product files. Non-blocking notes: N1 (README wording reads as a prerequisite; use "upgrading … gives that protection"), N2 (`docker ps -a`), N3 (outcome if G1 is declined), N6 (M5 records in the closeout inventory) for M4; N5 (leak count strips quotes; `grep -c` exits 1 on no match) for M4 or M6; N4, N7, N8 as M6 notes; N9 part of P1; N10, N11 no change; N12 at closeout. Verified adequate: the rendered diff (`>         host_ip: 127.0.0.1`), the Step 2 JSON, the seeder guard, the filtered config, the probes, secret safety, `migration:show`, the issue wording and the closeout inventory. **Round 2** (same reviewer, 2026-12-09, reviewed revision 2 at `7428b5b`): **Accepted**, no plan blockers. P1 confirmed resolved against Compose itself (the apply dry-run recreates exactly the four containers with no volume lines; the rollback dry-run on the current state recreates nothing; Task 4 Step 3a cannot be pre-tested and falls under Step 8); P2 confirmed resolved; the adopted notes are applied, and the leak count was tested on fake files (`leaks: 0` clean, `leaks: 3` with plain, single- and double-quoted values). Non-blocking: R2-1 and R2-4, M6 notes (see "M5 decision"); R2-2, the broken table cell, fixed in the acceptance commit; R2-3 and R2-5, no change. |
| Revision history | Revision 1: first draft (`33422b8`). Revision 2 (`7428b5b`) applies M5 round 1 and the owner's G1 decision. **P1:** Stage B recreates the whole stack (Architecture, Pre-validation, Global Constraints, Review Focus 2–3 and 5, G1 (a)–(c), Task 3 Step 4, Task 4 Steps 1, 3, 3a, 5 and 7, Risks, Closeout inventory); Stage A dry-runs both the apply and the rollback (Task 3 Step 4). **P2:** the Task 3 Step 6 checks use the three changed files only. **Notes adopted:** N1, "Upgrading … gives that protection" (Task 2 Steps 1 and 3); N2, `docker ps -a`; N3, the outcome if G1 is declined (Task 4); N5, the leak count strips quotes and reads `grep -c` output, not its exit status (Shared definitions); N6, the M5 records in the Closeout inventory; M6 notes N4 (Task 1 Step 3), N7 (Task 0 Step 2) and N8 (Task 4 Step 6). The mechanism, the documentation statements, Stage A's non-disruptive scope and the gate itself are unchanged. After M5 round 2, only this cell's formatting changed (R2-2). |
| Owner decision (2026-12-09, after M5 round 1) | **G1 design is option (ii):** Stage B recreates the whole stack with `up -d`, to verify the real post-merge path. The owner accepts about a minute of interruption, provided the existing database volume and its data are kept. **This is a design decision, not approval G1:** no container is recreated until the owner gives G1 explicitly. No database volume deletion or reset is permitted. |
| Date | 2026-12-09 |
| Tracking issue | [#263](https://github.com/rexescario-dev/clensy-platform/issues/263) |
| Branch | `fix/263-postgres-localhost-binding`, from `main` at `f673b49`, no upstream configured. Worktree: `.worktrees/263-postgres-localhost-binding`. |
| Scope | Files: `docker-compose.yml`, `README.md`, `docs/getting-started/local-development.md`, this plan. No file under `apps/**`, `packages/**`, `.github/**`; no `.env*` file. |
| Implements (Accepted) | [Postgres Localhost Binding — Design](../specs/2026-12-09-postgres-localhost-binding-design.md), Status **Accepted** (revision 2, `0632915`; M3 round 2 recorded in `a7e5f8c`). |
| Relies on (Accepted) | None beyond the spec. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. Directory names, the Compose project name `c263render`, the fake values, the comment and documentation wording, and task order are planning decisions, not product semantics. |
| M7 reviewer | Settings/configuration and docs only; no test, no file under `apps/**` or `packages/**` (spec "Slice type", §10 Q1 option (a)). Under `CLAUDE.md` a self-review is permitted, labelled **self-review**; the owner may request a fresh reviewer. |

**Goal:** Publish the `postgres` service's port on `127.0.0.1` only, explain why in a comment, and update the setup documentation to say what spec goal 3 requires, without overstating the protection on Docker Engine before 28.0 (spec §1.3, §2).

**Architecture:**
- `docker-compose.yml`: the `postgres` `ports` entry `'${DB_PORT}:5432'` becomes `'127.0.0.1:${DB_PORT}:5432'`, with a comment (spec §4, invariants 1–2).
- Docs: `README.md` (prerequisites) and `docs/getting-started/local-development.md` (services table, **Ports** paragraph, host-tool troubleshooting row) (spec §2, goal 3).
- Verification in two stages:
  - **Stage A, non-disruptive** (Task 3). Renders with fake values, a Compose dry-run against the owner's project, and probes of the current stack. Creates, changes and stops nothing.
  - **Stage B, disruptive and gated** (Task 4). Recreates the owner's whole stack (`postgres`, `migrate`, `api`, `web`) with the branch's file through `up -d`, which is the path the owner will run after the merge, then checks it. The existing database volume is kept. It runs only after the owner's separate approval **G1** (below).

**Tech Stack:** Docker Engine 27.1.1, Docker Compose v2.29.1, `jq`, bash `/dev/tcp`, `ss`.

**Spec:** `docs/superpowers/specs/2026-12-09-postgres-localhost-binding-design.md`

**Pre-validation (partial).** These read-only commands ran during planning (2026-12-09), against the unchanged file:
- `docker compose --dry-run up -d`, from the main checkout and via `--project-directory <main> -f <worktree>/docker-compose.yml`. Both report no recreate: `postgres`, `api` and `web` are `Running`, and `migrate` would run again, as on every `up`.
- The `jq`-filtered `config --format json` resolves `api.build.context` to the main checkout and merges `apps/api/.env`.
- The count queries in Task 4 Step 2 return values.

At M5 round 1, `dcb --dry-run up -d` ran against a scratch copy with Task 1's edit applied, from the reviewer and reproduced by the author. It reports `Recreate`/`Recreated` for all four containers. An unmodified copy run the same way recreates nothing, so the `postgres` change pulls in its dependents. `--dry-run up -d --no-deps postgres` would recreate `postgres` only; this plan does not use it (owner decision, option (ii)).

Not run: every command that depends on the edited files in the worktree (Tasks 1–3), and all of Task 4.

## Global Constraints

Copied from the Accepted spec; every task includes them.

- The `postgres` port is published on `127.0.0.1` only. Its container port `5432`, `DB_PORT`, service name, `environment:`, `volumes:`, `healthcheck:` and `restart:` do not change. The `api` and `web` `ports` entries do not change. No new environment variable (invariants 1–2, 5–6).
- No `.env` file, `.env.example`, credential, database role or database setting changes. No `DB_PASSWORD` rotation (invariant 4, non-goals 1, 3).
- No test, static guard or CI change. No file under `apps/**` or `packages/**` (invariant 9, §10 Q1 option (a)).
- **No secret value** (passwords, `JWT_SECRET`) in any file, commit, evidence or recorded output. Never record unfiltered `docker compose config` output that used the real `.env` files; filter it with `jq` to the fields named below. Fake values in Task 3's render are not secrets, but only their diff and hashes are recorded (invariant 7, §7 preamble).
- **Documentation never overstates the protection:**
  - every statement that other machines cannot reach the port carries the Docker Engine 28.0 condition, and the default-firewall-rules qualifier (M3 round 2 note R2-N1);
  - the older-engine statement is present;
  - nothing says or implies that the binding alone protects on Docker Engine before 28.0 (invariant 8, goal 3).
- **The Compose comment never names a seeder.** `apps/api/test/e2e-static-guards.e2e-spec.ts` matches `seed-dev-owner`, `db:seed`, `seed.ts`, `seed.js`, `/seed` followed by a quote, and a quote followed by `…dev-owner/` against `docker-compose.yml`, comments included (spec §7.1, N7).
- **The owner's running stack** (project `clensy-platform`, main checkout) is not recreated, stopped or restarted, and its files are not changed, except in Task 4, where all four containers are recreated under approval G1 (spec §7.1, N6). Stage A uses `config`, `--dry-run`, `ss`, `docker port`, `docker inspect`, read-only SQL and TCP connects only.
- **The database volume is never deleted or reset.**
  - Never run `docker compose down`, `-v`/`--volumes`, `--renew-anon-volumes`, `docker volume rm`, or any database drop or reset.
  - Stage B uses `up -d` only, which keeps the named volume `clensy-platform_clensy_postgres_data`.
- **No Docker Engine upgrade**, and no change to Docker daemon settings (non-goal 7).
- **The residual risk stays a risk.** Nothing in the evidence, records or documentation may claim that this change stops other machines reaching Postgres on the owner's machine (Engine 27.1.1, spec §1.3).
- No push, PR, merge or deployment without the owner's separate request.

## Review Focus

1. **A self-connect test is not proof of network isolation.** Task 3 Step 5 and Task 4 Step 4 connect from this machine to its own non-loopback addresses. That shows only that nothing is published there (spec §4 item 3, §7 item 4). The evidence states this in words, and makes no claim about other machines.
2. **What Stage B touches.** Changing `postgres` makes `up -d` recreate all four of the project's containers (M5 round 1). Task 3 Step 4's dry-run must show `Recreate` for exactly `clensy-platform-{postgres,migrate,api,web}-1`. It must show no other container and no volume removal. Otherwise Stage B does not start. The rollback is dry-run too, and both outputs go to the owner with the G1 request.
3. **The `api` actually reaching the database after the recreate.** `{ __typename }` does not touch the database, so Task 4 Step 5 also uses a query that does (a login with unknown credentials), with bounded retries.
4. **Secrets in tool output.** `docker compose config` with the real files includes `JWT_SECRET` and `DB_PASSWORD`, and `migration:show` reads `apps/api/.env`. Every recorded output is filtered, or grepped for the real values (by count only) before it is kept.
5. **Reverting before merge.** After Stage B, running a plain `docker compose up -d` from the main checkout (old file) would recreate all four containers and publish Postgres on every interface again. The M6 record tells the owner this.

## Shared definitions

- `MAIN` = `/home/rex/Project/clensy-platform` (the main checkout, at `main` `f673b49`; its `.env` and `apps/api/.env` are the owner's real files). `WT` = `MAIN/.worktrees/263-postgres-localhost-binding`.
- `$EV` = `WT/.superpowers/sdd/2026-12-09-postgres-localhost-binding-plan/evidence` (gitignored by `.superpowers/`). Every recorded output goes here.
- `$V` = a new empty directory under the M6 session's scratchpad, for example `<scratchpad>/263-verify`. It is never inside a repository.
- **Fake render configuration** in `$V/render`:
  - `$V/render/.env`: `DB_USERNAME=fake263`, `DB_PASSWORD=fake-not-a-secret`, `DB_NAME=fake263`, `DB_PORT=55463`.
  - `$V/render/apps/api/.env`: `JWT_SECRET=fake-not-a-secret`, `JWT_EXPIRES_IN=8h`.
- **Render command** (from `$V/render`, clean environment):
  `env -u DB_USERNAME -u DB_PASSWORD -u DB_NAME -u DB_PORT -u NODE_ENV -u APP_DEBUG -u WEB_ORIGIN -u JWT_SECRET docker compose -p c263render config`
  This is written below as `rcfg`. `config` creates no container, network or volume.
- **Owner-project command, branch file** (from any directory):
  `docker compose --project-directory "$MAIN" -p clensy-platform -f "$WT/docker-compose.yml"`
  This is written below as `dcb`. It reads the main checkout's real `.env` files, so its `config` output is only recorded through `jq` filters.
- **Self-connect probe** for `<addr>`: `timeout 3 bash -c "exec 3<>/dev/tcp/<addr>/<port>" && echo open || echo closed`. Where `<port>` is the owner's `DB_PORT`, read it as `grep -E '^DB_PORT=' "$MAIN/.env" | cut -d= -f2-` (not a secret).
- **Non-loopback IPv4 addresses**: `ip -4 -o addr show scope global`. Record the interface name and the result, not the address.
- **Real-value leak count** for a file `<f>`, never printing the values. Surrounding single or double quotes are stripped from each value. The count is read from `grep -c`'s output, which prints `0` and exits 1 when nothing matches, so the exit status is not used:
  `n=$(grep -cF -f <(grep -hE '^(DB_PASSWORD|JWT_SECRET|ADMIN_SEED_PASSWORD)=' "$MAIN/apps/api/.env" "$MAIN/.env" | cut -d= -f2- | sed -E "s/^['\"]//; s/['\"]$//" | grep .) "<f>" || true); echo "leaks: ${n:-0}"`
  Expected: `leaks: 0`.
- **Read-only counts** (owner's database, through the container's local socket):
  `docker exec -i clensy-platform-postgres-1 psql -U <DB_USERNAME> -d <DB_NAME> -At`
  The queries are `SELECT count(*) FROM migrations`, `… FROM admin_user_entity`, `… FROM tenant_entity`, and `SELECT count(*) FROM pg_stat_user_tables`. The values are counts only (spec §7 item 7).

---

### Task 0: Prepare the worktree and commit the Accepted plan (type: docs/process)

- [ ] **Step 1:** In `WT`, `git status --porcelain` is empty and `git log -1` is this plan's M5 acceptance state. `mkdir -p $EV $V`.
- [ ] **Step 2:** Record the baseline into `$EV/t0-baseline.txt`:
  - `docker version --format '{{.Server.Version}}'`. Expected: `27.1.1`.
  - `sysctl -n net.ipv4.ip_forward`.
  - `docker port clensy-platform-postgres-1`. Expected: `0.0.0.0:<DB_PORT>` and `[::]:<DB_PORT>`.
  - `ss -ltn "sport = :<DB_PORT>"`.
  - `docker ps -a --filter label=com.docker.compose.project=clensy-platform`, plus the container IDs, `StartedAt` and `RestartCount` of `clensy-platform-{postgres,migrate,api,web}-1`. `migrate` has exited, so use `-a` (N2).
  - `docker inspect -f '{{range .Mounts}}{{.Name}} {{end}}' clensy-platform-postgres-1`. Expected: `clensy-platform_clensy_postgres_data`.
  - `env | grep -c '^COMPOSE_'`. Expected: `0`; no `COMPOSE_*` variable changes Compose's behaviour (N7). If it is not 0, stop and report.

  These are the "before" facts for spec §1.1, §1.3 and §7 item 3.

No commit in this task. The plan's acceptance is committed by M5, and M6 starts from that commit.

### Task 1: Publish the Postgres port on loopback only (type: code; failing-first by render)

Implements spec §4 items 1–4, invariants 1–2, 5–6.

**Files:** Modify `docker-compose.yml`, the `postgres` service's `ports:` block (lines 9–10 on `main`).

- [ ] **Step 1: Failing-first.** Set up `$V/render` with the fake configuration. Then `git -C $WT show f673b49:docker-compose.yml > $V/render/docker-compose.yml` and `(cd $V/render && rcfg) > $V/base.yml`. Then `jq` over `(cd $V/render && rcfg --format json)`: `.services.postgres.ports` has no `host_ip`. Save that `jq` output to `$EV/t1-before.json`.
- [ ] **Step 2:** Replace the `ports:` block of `postgres` with exactly:

  ```yaml
      ports:
        # Published on localhost (127.0.0.1) only, never on the machine's other
        # addresses (#263). On Docker Engine before 28.0, hosts on the same local
        # network can still reach a port published on localhost; see
        # docs/getting-started/local-development.md.
        - '127.0.0.1:${DB_PORT}:5432'
  ```

  Change nothing else in the file.
- [ ] **Step 3: Guard check.** Write a small script to `$V/guard.cjs` with a heredoc, not `node -e`: the expression contains `'`. It builds the guard's `references` regex, copied verbatim from `apps/api/test/e2e-static-guards.e2e-spec.ts`, and prints whether it matches `docker-compose.yml`. Expected: `false`. Save to `$EV/t1-guard.txt`.
- [ ] **Step 4:** Commit: `git commit -am "fix(compose): publish the Postgres port on localhost only (#263)"`. No trailer.

### Task 2: Update the setup documentation (type: docs/process; verification by Task 3 Step 6)

Implements spec §2, goal 3, invariants 7–8, §7 item 9. TDD does not apply.

**Files:** Modify `README.md` and `docs/getting-started/local-development.md`.

- [ ] **Step 1: `README.md`, prerequisites line** (line 27, "Free host ports **3000** … **5432** (Postgres)…"). Keep the line, and append:

  > Postgres is published on localhost (`127.0.0.1`) only. With Docker's default firewall rules on Docker Engine 28.0 or later, other machines cannot reach it through that port; on older Docker Engine versions, hosts on the same local network may still be able to. Upgrading to Docker Engine 28.0 or later gives that protection. See [ports](docs/getting-started/local-development.md#start-the-stack).

- [ ] **Step 2: `docs/getting-started/local-development.md`, services table** (line 52).
  - The `postgres` row's host-port cell becomes `` `127.0.0.1:${DB_PORT}` ``.
  - Its notes cell becomes `Data in the clensy_postgres_data volume. Localhost only; see **Ports**.` Keep the existing code formatting of the volume name.
- [ ] **Step 3: the same file, **Ports** paragraph** (line 57). After the sentence "Only the Postgres host port is configurable (`DB_PORT`).", insert:

  > Postgres is published on localhost (`127.0.0.1`) only, never on the machine's other network addresses. With Docker's default firewall rules on Docker Engine 28.0 or later, other machines cannot reach it through that port. On older Docker Engine versions, hosts on the same local network may still be able to reach a port published on localhost. Upgrading to Docker Engine 28.0 or later gives that protection (`docker version --format '{{.Server.Version}}'` shows your version).

- [ ] **Step 4: the same file, troubleshooting row "`pnpm db:seed` cannot connect"** (line 194).
  - Cause cell: `Host-side values in apps/api/.env do not match the stack, or localhost resolved to IPv6 (::1) and the client did not fall back to IPv4`. Keep the existing code formatting.
  - Fix cell: keep the current text, then append:

    > Postgres is published on IPv4 localhost only. If `localhost` resolves to `::1` first and the tool does not fall back (for example Node.js earlier than 20), set `DB_HOST=127.0.0.1` in `apps/api/.env`.
- [ ] **Step 5: Search (spec §7.1 N9).** Run:

  `git grep -nE '5432|DB_PORT|DB_HOST|host port|Postgres port' -- '*.md' ':!docs/superpowers' ':!docs/workflows'`

  Review every hit against the new behaviour. Expected to stay unchanged, because they remain accurate:
  - `README.md` troubleshooting "Postgres cannot bind port 5432";
  - `local-development.md` lines 19, 22, 28, 114–117, 124 and 191;
  - `docs/development/database-migrations.md` line 11.

  Any other hit that the change makes inaccurate is fixed in this step. Record the reviewed list in `$EV/t2-search.txt`.
- [ ] **Step 6:** Commit: `git commit -am "docs(263): document the localhost-only Postgres port"`.

### Task 3: Stage A — non-disruptive verification (type: code; no edits expected)

Implements spec §7 items 1, 2, 9, and the "before" half of items 3–4. Every step saves to `$EV/t3-<step>.txt`. A failure stops the task. Record it and return to the owner; do not edit to make it pass (it may need M4/M5 or M2/M3).

- [ ] **Step 1: Rendered diff (§7 items 1–2).**
  - Run `git -C $WT show HEAD:docker-compose.yml > $V/render/docker-compose.yml` and `(cd $V/render && rcfg) > $V/new.yml`. That's the same directory, project name and fake values as Task 1 Step 1, so absolute paths match.
  - `diff $V/base.yml $V/new.yml`. Expected, exactly, a single added line under the `postgres` port: `>         host_ip: 127.0.0.1`. The line number in the `diff` header may vary.
  - Record the `diff` output and `sha256sum` of both files. The files hold fake values only, but are not kept.
- [ ] **Step 2: Rendered ports.** Extract `.services | {postgres: .postgres.ports, api: .api.ports, web: .web.ports}` with `jq` from `(cd $V/render && rcfg --format json)`. Expected:
  - `postgres` is `[{"mode":"ingress","host_ip":"127.0.0.1","target":5432,"published":"55463","protocol":"tcp"}]`;
  - `api` and `web` equal the same extraction from the `main` render.
- [ ] **Step 3: Owner-project config (filtered).** Run `dcb config --format json | jq -c '{pg: .services.postgres.ports, api: .services.api.ports, web: .services.web.ports, ctx: .services.api.build.context}'`. Expected:
  - `pg` carries `host_ip` `127.0.0.1` and the owner's `DB_PORT`;
  - `api` and `web` as on `main`;
  - `ctx` is `MAIN`.

  Record only this `jq` output.
- [ ] **Step 4: Dry-run the apply and the rollback (Review Focus 2).**
  - **Apply:** `dcb --dry-run up -d > $EV/t3-4-apply-dryrun.txt 2>&1`. Expected:
    - exit 0;
    - `Recreate` and `Recreated` lines for exactly `clensy-platform-postgres-1`, `clensy-platform-migrate-1`, `clensy-platform-api-1` and `clensy-platform-web-1`, and for no other container;
    - no line naming a volume removal or a `Removed` volume.
  - **Rollback (current state):** from `MAIN`, `docker compose --dry-run up -d > $EV/t3-4-rollback-dryrun.txt 2>&1`. Expected: exit 0, and no `Recreate` line, since `main`'s file is what is live now. This shows the rollback command is valid and inert today; Task 4 Step 3a shows what it would do after the apply.
  - Run the leak count on both files: `0`.
  - Confirm the container IDs, `StartedAt` and `RestartCount` match `$EV/t0-baseline.txt`, so the dry-runs changed nothing.
  - If the apply dry-run would recreate anything other than those four containers, or touch a volume, **stop**: Stage B must not run.
- [ ] **Step 5: Current stack, "before" (§7 items 3–4).**
  - `ss -ltn "sport = :<DB_PORT>"` shows `0.0.0.0` and `[::]`.
  - Run the self-connect probe on `127.0.0.1`, on `::1` (`/dev/tcp/::1/…`), and on every non-loopback IPv4 address. Record `interface: open|closed`. Expected today: `127.0.0.1` and the non-loopback addresses are `open`.
  - Write in the record: *"A connection from this machine to its own address does not show whether another machine can connect; this is a self-connect check only (spec §7 item 4)."*
- [ ] **Step 6: Documentation (§7 item 9).** On `git diff f673b49..HEAD -- README.md docs/getting-started/local-development.md`, record a table with one row per goal-3 statement:
  1. localhost only;
  2. Engine 28.0 or later, with the default firewall rules;
  3. older engines and same-network hosts;
  4. upgrade;
  5. the `DB_HOST=127.0.0.1` workaround.

  Each row gives the file, the line and the quoted text. Then:
  - `git diff f673b49..HEAD -- docker-compose.yml README.md docs/getting-started/local-development.md | grep '^+' | grep -iE 'cannot reach|this machine only|unreachable'`. Every printed line also carries the Engine 28.0 condition; check each by eye and record the result. The spec and this plan are excluded, because they discuss these phrases by design (P2).
  - `git diff f673b49..HEAD -- docker-compose.yml README.md docs/getting-started/local-development.md | grep '^+' | grep -cE '(PASSWORD|SECRET)=[^<[:space:]]' || true`. Expected output: `0` (invariant 7). It is limited to the three changed product files: this plan's own fake values would otherwise match (P2).
- [ ] **Step 7: Scope.** `git diff --name-only f673b49..HEAD` lists exactly:
  - `docker-compose.yml`;
  - `README.md`;
  - `docs/getting-started/local-development.md`;
  - `docs/superpowers/specs/2026-12-09-postgres-localhost-binding-design.md`;
  - `docs/superpowers/plans/2026-12-09-postgres-localhost-binding-plan.md`.
- [ ] **Step 8:** Remove `$V/render`, `$V/base.yml` and `$V/new.yml` (fake values only).

**Stop after Task 3.** Report Stage A to the owner, include both dry-run outputs from Step 4, and ask for approval G1 for Task 4. Do not start Task 4 in the same turn as that request.

### Task 4: Stage B — apply to the owner's stack and verify (type: code; GATED by G1)

Implements spec §7 items 3–7 (the "after" half). **Runs only after approval G1 is recorded.** Every step saves to `$EV/t4-<step>.txt`.

**Approval G1 (the exact gate).** Before Step 1, the owner gives an explicit approval in the conversation, recorded in the M6 record with its date and wording. It must name all of the following:
- **(a) the action:** recreate all four containers of the `clensy-platform` project (`postgres`, `migrate`, `api`, `web`) with `dcb up -d`. It uses the branch's `docker-compose.yml`, the main checkout's `.env` files, and the existing volume `clensy-platform_clensy_postgres_data`, which is kept and not reset. The stack is unavailable for about a minute: Postgres restarts, `migrate` runs again, and `api` and `web` start again. Nothing is deleted except the replaced containers.
- **(b) the window:** now, or a time the owner names.
- **(c) the rollback**, used only if a check in Steps 3–7 fails: plain `docker compose up -d` from `MAIN`. It recreates all four containers again with `main`'s file, on the same volume, and so publishes Postgres on every interface again. It is never `down`, `-v` or a volume reset.

Accepting this plan is not approval G1, and neither is the owner's choice of option (ii). If the owner declines or defers G1 (N3):
- Task 4 is blocked, and this is recorded;
- M6 ends with Stage A;
- §7 items 3–7 stay unverified, and the M6 record lists them as open for M7;
- the owner decides whether to proceed to merge without them, or to schedule G1 later.

- [ ] **Step 1: Preconditions.**
  - `docker ps -a` shows the four containers as in `$EV/t0-baseline.txt`.
  - Re-run Task 3 Step 4's apply dry-run. Same expectation: exactly the four containers are recreated, and no volume is touched.
- [ ] **Step 2: Counts before (§7 item 7).** Read-only counts into `$EV/t4-2-before.txt`.
- [ ] **Step 3: Apply.**
  - Run `dcb up -d > $EV/t4-3-up.txt 2>&1`. Expected:
    - exit 0;
    - all four containers have new IDs;
    - `postgres` is `healthy`;
    - `migrate` is `Exited (0)`, with logs ending "No migrations are pending";
    - `api` and `web` are running.
  - Leak count on the file: `0`.
- [ ] **Step 3a: Rollback dry-run (after the apply).** From `MAIN`, `docker compose --dry-run up -d > $EV/t4-3a-rollback-dryrun.txt 2>&1`. Expected: `Recreate` for the same four containers, and no volume removal. This confirms the G1 rollback is available. Leak count `0`. This is a no-op; confirm the container IDs are unchanged since Step 3.
- [ ] **Step 4: Binding (§7 items 3–4).**
  - `docker port clensy-platform-postgres-1`: `127.0.0.1:<DB_PORT>` only.
  - `ss -ltn "sport = :<DB_PORT>"`: `127.0.0.1` only, with no `0.0.0.0` or `[::]` entries.
  - Self-connect probe:
    - `127.0.0.1` is `open`;
    - `::1` is `closed`;
    - every non-loopback IPv4 address is `closed`.
  - Write the Task 3 Step 5 sentence into the record again, plus: *"The owner's Docker Engine is 27.1.1: same-segment hosts may still reach this port (spec §1.3). This check does not test that."*
- [ ] **Step 5: Stack health (§7 item 5).**
  - `postgres` `healthy`, and `migrate` `Exited (0)`.
  - `{ __typename }` returns `{"data":{"__typename":"Query"}}`, and `web` `/login` returns 200.
  - The database path from `api`: a GraphQL `login` with `nobody@invalid.test` and a made-up password returns the error "Invalid email or password". Retry up to 3 times, 5 s apart, and record each result.
  - The new `api` container's `RestartCount` is `0` after 30 s.
- [ ] **Step 6: Host-side connectivity (§7 item 6).**
  - Record `git -C "$MAIN" rev-parse HEAD`. Expected: `f673b49…` (N8).
  - From `MAIN`, run `pnpm --filter api typeorm migration:show > $EV/t4-6-show.txt 2>&1`. The main checkout's code is identical to the branch's (this slice changes no code), and it holds the `apps/api/.env` that host tools read, with `DB_HOST=localhost`. Expected: exit 0, and every listed migration marked applied (`[X]`).
  - The command reads only; it creates nothing, because the `migrations` table exists.
  - Leak count on the file: `0`.
- [ ] **Step 7: Data preserved (§7 item 7).** Read-only counts into `$EV/t4-7-after.txt`, which equal `t4-2-before.txt`. Record the volume mounted at `/var/lib/postgresql/data` on the new container: it is `clensy-platform_clensy_postgres_data`, the same as in `$EV/t0-baseline.txt`.
- [ ] **Step 8: On a failure in Steps 3–7.** Stop. Record the live state (`docker ps -a`, `docker port`, the failing output). Run the G1 rollback (plain `docker compose up -d` from `MAIN`), and record:
  - that all four containers are recreated;
  - that the binding is back to `0.0.0.0` and `[::]`;
  - that the volume is the same;
  - that the counts are unchanged. Report the diagnosis to the owner: a return to M4/M5, or to M2/M3. Never invent another recovery.
- [ ] **Step 9: Tell the owner (Review Focus 5).** The M6 record says:
  - the owner's stack now runs with the branch's binding;
  - a plain `docker compose up` from the main checkout before the merge would publish Postgres on every interface again;
  - after the merge, and `git pull` in the main checkout, the two agree.

### Task 5: Record M6 (type: docs/process)

- [ ] **Step 1:** Append the M6 record and the Slice Completion Report to this plan's "Gate outcomes". The record covers:
  - Stage A results;
  - approval G1 (or its absence) and Stage B results;
  - the residual risk statement (below).
- [ ] **Step 2:** Commit: `git commit -am "docs(263): record M6"`.

**Deferred to the PR stage (spec §7 item 8):** Lint, Test (which runs the e2e static guards), API e2e and Release gate pass on the PR. They are checked by `CLAUDE.md` "Merge preflight" when the owner requests a PR. No PR is opened under this plan without that request. Local lint and unit runs are not planned: no source or test file changes.

## Residual risk (recorded, not resolved)

- **The risk.** The owner's machine runs Docker Engine 27.1.1 with IP forwarding on. On it, hosts on the same local network segment may still reach the Postgres port after this change (spec §1.3). The role is a superuser with a well-known default password.
- **What this slice does.** It removes the publication on every non-loopback address. It does not close that path on this machine.
- **What closes it.** Upgrading Docker Engine to 28.0 or later, with the default firewall rules (no `DOCKER_INSECURE_NO_IPTABLES_RAW`). That is a separate owner action (spec §9).
- **Further mitigation.** Changing the default credentials would reduce what such a host could do. It is a separate, later decision (spec §9).

## Traceability

| Spec | Task |
| --- | --- |
| §4 items 1–4, invariants 1–2, 5–6 | Task 1; Task 3 Steps 1–3 |
| §4 item 5, §1.3, invariant 8 | Task 2; Task 3 Step 6; Task 4 Step 4 (no claim); Residual risk |
| §4 "IPv6", goal 3 workaround | Task 2 Step 4; Task 3 Step 6 |
| Goal 3, §2, §7 item 9 | Task 2; Task 3 Step 6 |
| Invariant 3 | Task 3 Steps 1–2 (environment unchanged); Task 4 Step 3 (`migrate` exit 0) |
| Invariant 4, non-goals 1, 3 | Global Constraints; Task 3 Step 7 (file scope); Task 4 Step 7 |
| Invariant 7, §7 preamble | Shared definitions (leak count, filtered config); Task 3 Step 6 |
| Invariant 9, §10 Q1 | Task 3 Step 7 (no `apps/**`, `packages/**`, `.github/**`) |
| §7 items 1–2 | Task 3 Steps 1–3 |
| §7 items 3–4 | Task 3 Step 5 (before); Task 4 Step 4 (after) |
| §7 items 5–7 | Task 4 Steps 5–7 (gated) |
| §7 item 8 | Deferred to the PR stage |
| §7.1 (N6, N7, N9) | Task 4 gate G1; Task 1 Steps 2–3; Task 2 Step 5 |

## Risks (execution only)

- **The apply dry-run differs from the four expected recreates, or names a volume.** Stop before Stage B (Task 3 Step 4). That points to a change outside the planned scope, or to Compose behaviour this plan did not expect.
- **`api` cannot reach the database after the recreate.** If the bounded retries in Task 4 Step 5 fail, that is a Step 8 failure: roll back under G1 and report. Do not restart anything on the plan's own initiative.
- **`migration:show` prompts, or needs dependencies.** The main checkout has `node_modules`, used by earlier work. If it fails for an environment reason, record it, and use Task 4 Step 5's `login` check as the host-independent database evidence. Report the gap for item 6 to M7 instead of improvising another tool.
- **The owner runs `docker compose up` from the main checkout between Stage B and the merge.** All four containers are recreated and Postgres goes back to every interface. Re-run Task 4 Step 4 before M7 if that is suspected.

## Closeout inventory

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Branch `fix/263-postgres-localhost-binding` (local) | Yes | Remove | Automatic, after its worktree is removed (`git branch -d`) | — |
| Branch `fix/263-postgres-localhost-binding` (remote, if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | — |
| Worktree `.worktrees/263-postgres-localhost-binding` | Yes | Remove | Automatic, once clean and the evidence is archived | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/263/` |
| `$EV` (`.superpowers/sdd/2026-12-09-postgres-localhost-binding-plan/evidence/`) | Yes | Archive | Automatic (local copy, `sha256sum` manifest) | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/263/` |
| M3 and M5 review records (`evidence/263/20261209-m3-round1/`, `20261209-m3-round2/`, `20261209-m5-round1/`, and later M5 rounds) | Yes | Keep (archived with `sha256sum` manifests) | — | Same |
| Scratch directory `$V` | Yes | Removed in Task 3 Step 8 (fake values only) | Automatic | — |
| Containers `clensy-platform-{postgres,migrate,api,web}-1` | No (the owner's). Task 4 replaces each with a new container of the same name; `postgres` keeps the volume `clensy-platform_clensy_postgres_data`. Under G1 only | Keep | G1 | — |

This slice creates no Docker image, network, volume or database. `rcfg` and `--dry-run` create nothing.

## Closeout: proposed correction to issue #263

The issue says the binding makes the database reachable "from this machine only". The Accepted spec (§1.3, goal 3) narrows that claim. At closeout, with the owner's approval (a GitHub write, behind the configuration guard), the issue body is edited as follows. No other text changes.

- **Acceptance criterion 2**
  - From: "On a running stack, the port listens on `127.0.0.1:${DB_PORT}` only, and a connection to the host's non-loopback address on that port is refused."
  - To: "On a running stack, the port listens on `127.0.0.1:${DB_PORT}` only, and a connection from the host to its own non-loopback addresses on that port is refused (a self-connect check; it does not test other machines)."
- **Acceptance criterion 4**
  - From: "The setup documentation states that the database is reachable from this machine only."
  - To: "The setup documentation states that Postgres is published on localhost only; that with Docker's default firewall rules on Docker Engine 28.0 or later, other machines cannot reach it through that port; that on older Docker Engine versions hosts on the same local network may still reach it, so upgrading is recommended; and that `DB_HOST=127.0.0.1` is the workaround when `localhost` resolves to IPv6 first."
- **Closing note**
  - From: "Note: loopback binding stops access from other machines through the published port. It does not protect against other processes or users on the same machine."
  - To: "Note: on Docker Engine 28.0 or later, with Docker's default firewall rules, loopback binding stops access from other machines through the published port. On older engines, hosts on the same local network may still reach it (spec §1.3). It does not protect against other processes or users on the same machine."

## Gate outcomes

*(M5 and later records are appended here.)*

### M6 — Implementation (2026-12-09)

Authorised by the owner for Tasks 0–3 and 5, then M7. **Task 4 (Stage B) was not run: approval G1 has not been given.** Evidence: `$EV` (`.superpowers/sdd/2026-12-09-postgres-localhost-binding-plan/evidence/`, gitignored).

| Task | Result | Commit / evidence |
| --- | --- | --- |
| 0 Baseline | Spec and plan Accepted; branch at `76dab5d` on `f673b49` (= `origin/main`); clean. Engine 27.1.1, `ip_forward` 1, `DB_PORT` 5432, Postgres on `0.0.0.0:5432` and `[::]:5432`; volume `clensy-platform_clensy_postgres_data`; 0 `COMPOSE_*` variables | `t0-baseline.txt` |
| 1 Compose | Failing first: `main`'s render has no `host_ip` (`t1-before.json`). Edit as planned. Guard check (script file, N4): `false` for `docker-compose.yml`; positive control (`pnpm db:seed` text) `true` | `1341d14`; `t1-guard.txt` |
| 2 Docs | README line 27; local-development lines 52, 57, 194, as planned. Step 5 search: 14 hits, 4 edited, 10 unchanged and still accurate | `a60b624`; `t2-search.txt` |
| 3 Stage A | All 8 steps pass (below) | `t3-*.txt` |

Stage A (spec §7 items 1, 2, 9 and the "before" half of 3–4):
1. Rendered diff (fake values): exactly `>         host_ip: 127.0.0.1` (`70a71`).
2. Rendered ports: `postgres` `[{"mode":"ingress","host_ip":"127.0.0.1","target":5432,"published":"55463","protocol":"tcp"}]`; `api` and `web` equal to `main`.
3. Owner-project config (jq-filtered): `pg` `host_ip` `127.0.0.1`, published `5432`; `api` and `web` as on `main`; `ctx` = `MAIN`.
4. Apply dry-run: exit 0; `Recreate`/`Recreated` for exactly `clensy-platform-{postgres,migrate,api,web}-1`; no other container; no volume line. Rollback dry-run from `MAIN`: exit 0, no `Recreate`. Leak count `leaks: 0` on both (R2-1 applied: a missing file prints `leaks: ERROR`, tested). Container IDs, `StartedAt` and `RestartCount` equal the baseline.
5. Before: `ss` shows `0.0.0.0:5432` and `[::]:5432`; self-connect `open` on `127.0.0.1`, `::1` and every non-loopback IPv4 interface (28). A connection from this machine to its own address does not show whether another machine can connect; this is a self-connect check only (spec §7 item 4).
6. Documentation: all five goal-3 statements present (table in `t3-6.txt`); both "cannot reach" lines carry the Engine 28.0 condition; secret-pattern count in added lines of the three product files: `0`.
7. Scope: exactly the five planned files.
8. Fake-value render files removed.

**Not verified (needs G1):** spec §7 items 3–7 after the change (binding, health, host tools, data preservation). If G1 is declined, they stay open and the owner decides whether to proceed.

**Residual risk** (see "Residual risk"): Docker Engine 27.1.1 — hosts on the same local network may still reach the port after this change. Not resolved by this slice.

#### Slice Completion Report (M6)

| Field | Result |
| --- | --- |
| Slice | #263 Postgres localhost binding |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/263 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** (round 2) |
| M6 | **Complete** for Tasks 0–3 and 5; Task 4 awaits G1 |
| M7 | Pending |
| M8 | Pending |
| M9 | Pending |
| Branch | `fix/263-postgres-localhost-binding` |
| PR | none (not requested) |
| Status | **Ready for M7** |

##### Shipped

- Compose publishes Postgres on `127.0.0.1` only (`1341d14`).
- Setup docs state localhost-only, the Engine 28.0 condition, the older-Engine caveat, the upgrade and the `DB_HOST=127.0.0.1` workaround (`a60b624`).

##### Validation

| Check | Result |
| --- | --- |
| Tests | N/A locally (no source or test change); CI at the PR stage |
| Typecheck | N/A |
| Lint | N/A locally; CI at the PR stage |
| Build | N/A |
| Package validation | N/A |
| Compose render and dry-runs (Stage A) | **Passed** |
| Seeder guard (local regex) | **Passed** |

##### Next Gate

**M7 — Code Review**

### M7 — Code Review (2026-12-09)

**Approved**, by a fresh, independent reviewer that did not implement the change (required by `CLAUDE.md`, owner request; not a self-review). Reviewed `f673b49..f24b641` against the Accepted spec and plan. Record: `$EV/m7-review.md`.

The reviewer verified independently:
- scope (the five planned files only; no trailers);
- the binding `'127.0.0.1:${DB_PORT}:5432'`, with api/web unchanged;
- its own fake-value render (diff exactly `host_ip: 127.0.0.1`) and the jq-filtered owner config;
- the seeder guard (regex identical to `e2e-static-guards.e2e-spec.ts:514-523`; `false` on the Compose file, `true` on a positive control);
- the documentation against goal 3, invariants 7–8 and R2-N1, with the tables and anchor well-formed;
- no self-connect claim of remote isolation, and the residual risk recorded as unresolved;
- the owner's stack untouched (IDs, `StartedAt`, `RestartCount`, binding, volume, Engine).

| Finding | Severity | Disposition |
| --- | --- | --- |
| O1: spec §7 items 3–7 unverified, because G1 was not given; the approval covers the change set, not those items. Item 8 (CI) is left to the merge preflight | Major (process) | Open. The owner decides via G1 (Task 4, N3) |
| O2: `t3-4` files lack the exit codes, leak counts and post-dry-run ID comparison, and there is no Step 8 file; these are in the M6 record only | Minor (evidence) | Accepted, no change. The reviewer re-checked the IDs and the removal |
| O3: the Compose comment says "can", the docs say "may" | Nit | No change; both accurate |
| O4: "same local network" rather than "layer-2 segment" | Nit | No change; matches spec goal 3 |

Next: the owner's G1 decision; then, if requested, a PR and the merge preflight.

### M6 addendum — Stage B (Task 4) under G1 (2026-12-09)

**Approval G1**, given by the owner in the conversation on 2026-12-09: "G1 is explicitly authorized by the owner for immediate execution." It named:
- the action: recreate all four containers with `up -d` from the branch's file, keeping `clensy-platform_clensy_postgres_data`;
- the window: now;
- the rollback: plain `docker compose up -d` from `MAIN`.

Command, run 05:56 UTC: `docker compose --project-directory /home/rex/Project/clensy-platform -p clensy-platform -f <WT>/docker-compose.yml up -d`, using the branch's file at `9a4823f`. Exit 0. Evidence: `$EV/t4-*.txt`.

| Step | Result |
| --- | --- |
| 1 Preconditions | Branch and file confirmed; `MAIN` at `f673b49`; both `.env` files readable (10 keys each, values not read); containers equal the baseline; volume attached; apply dry-run recreates exactly the four containers, with no volume lines |
| 2 Counts before | `migrations` 30, `admin_user_entity` 3, `tenant_entity` 1, `pg_stat_user_tables` 21 |
| 3 Apply | Four new IDs (`postgres` `c369022a106f`, `migrate` `b1b5b7ce2bb7`, `api` `9449de331c18`, `web` `d8a8b7b99284`). Postgres stopped about 05:56:3x and `api` started 05:56:48. `postgres` `healthy`; `migrate` `Exited (0)`, "No migrations are pending". Leak count 0 |
| 3a Rollback dry-run | Exit 0; would recreate the four containers, with no volume lines; IDs unchanged afterwards |
| 4 Binding | `docker port`: `127.0.0.1:5432` only; `ss`: `127.0.0.1:5432` only; self-connect `127.0.0.1` open, `::1` closed, all 28 non-loopback IPv4 interfaces closed |
| 5 Health | `{ __typename }` → `{"data":{"__typename":"Query"}}`; web `/login` 200; `login` with `nobody@invalid.test` → "Invalid email or password" on attempt 1; `api` `RestartCount` 0 after 30 s. `api`'s `JWT_SECRET` and `DB_PASSWORD` equal the current `.env` files by SHA-256 comparison (no values printed) |
| 6 Host access | `MAIN` HEAD `f673b49`; `DB_HOST=localhost`; `migration:show` exit 0, 30 `[X]`, 0 pending; leak count 0 |
| 7 Data | Counts after equal counts before; the new `postgres` mounts `clensy-platform_clensy_postgres_data` (created 2026-08-14T08:46:01+08:00, unchanged); it is the only volume in the project |
| 8 Failure path | Not used; no rollback |

A connection from this machine to its own address does not show whether another machine can connect; this is a self-connect check only (spec §7 item 4). The owner's Docker Engine is 27.1.1: same-segment hosts may still reach this port (spec §1.3). This check does not test that, and the residual risk stays open.

**Step 9: for the owner.**
- The owner's stack now runs with the branch's binding.
- Until the merge, a plain `docker compose up` from the main checkout, which still has `main`'s file, would recreate all four containers and publish Postgres on every interface again.
- After the merge and a `git pull` in the main checkout, the two agree.

M7 finding O1 (spec §7 items 3–7 unverified) is resolved by this addendum.

### M8 — Refactoring (2026-12-09)

```text
Decision: N/A
Subject: PR #264, branch fix/263-postgres-localhost-binding
Scope: docker-compose.yml (postgres ports), README.md, docs/getting-started/local-development.md
Accepted specification: docs/superpowers/specs/2026-12-09-postgres-localhost-binding-design.md
Accepted implementation plan: docs/superpowers/plans/2026-12-09-postgres-localhost-binding-plan.md
M7 / authorization: Approved for merge (independent reviewer); owner request to merge, 2026-12-09
Maintainability goals: none. The change is one Compose port entry with a comment, plus documentation; there is no code to restructure.
Verification: not run (N/A)
Externally observable behavior changes: None
Gate: N/A — proceed to M9.
```

### M9 — Documentation (2026-12-09)

```text
Decision: Complete
Subject: PR #264 (#263)
Accepted specification: docs/superpowers/specs/2026-12-09-postgres-localhost-binding-design.md
Accepted implementation plan: docs/superpowers/plans/2026-12-09-postgres-localhost-binding-plan.md
M7: Approved for merge
M8: N/A
Documentation scope:
- The setup documentation for the change itself shipped in M6 Task 2 (README.md line 27; local-development.md services table, Ports, troubleshooting) and was reviewed at M7.
- The design-record index.
Updated artifacts:
- docs/superpowers/README.md ← the new spec: a row under "Platform and API"; the plan count, 85 → 87 (the count on main was already one behind; #226's plan is counted, its spec row is not added here)
- this plan ← M8 and M9 records; the M6 Slice Completion Report headings nested under "Gate outcomes"
Not updated: docs/history/shipped-slices.md. Its index says slices that changed the API's behavior get a note; this slice changes no API behavior.
Verification:
- Links checked: the new README link and its #start-the-stack anchor resolve; the new index link resolves
- Heading hierarchy checked: Gate outcomes sections are now nested correctly
- Status consistency checked: spec Accepted (rev 2), plan Accepted (rev 2), M6 Complete, M7 Approved, Stage B passed
- Cross-references checked: spec, plan, issue #263, PR #264
- Terminology checked: "published on localhost", "Docker Engine 28.0 or later", "default firewall rules" match spec goal 3
- Duplicates / outdated refs checked: the 10 unchanged Postgres-port mentions remain accurate (M6 Task 2 Step 5)
Gate: Documentation complete. Code/behavior/contracts unchanged by this stage.
```

M10: does not apply (no workflow asset changes).

#### Slice Completion Report (M9)

| Field | Result |
| --- | --- |
| Slice | #263 Postgres localhost binding |
| Tracking | https://github.com/rexescario-dev/clensy-platform/issues/263 |
| M4 | Plan **Accepted** |
| M5 | Review **Accepted** |
| M6 | **Complete** (Stage A and Stage B passed) |
| M7 | **Approved** |
| M8 | **N/A** |
| M9 | **Complete** |
| Branch | `fix/263-postgres-localhost-binding` |
| PR | https://github.com/rexescario-dev/clensy-platform/pull/264 |
| Status | **Ready for merge** |

##### Shipped

- Postgres published on `127.0.0.1` only; the owner's stack runs with it (Stage B).
- Setup documentation for the binding, the Engine 28.0 condition and the `DB_HOST` workaround; the spec indexed.

##### Validation

| Check | Result |
| --- | --- |
| Tests | **Passed** (CI on `ec61581`) |
| Typecheck | N/A |
| Lint | **Passed** (CI on `ec61581`) |
| Build | N/A |
| Package validation | N/A |

##### Next Gate

**Closeout (§2.12)**
