# Postgres Localhost Binding — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** (revision 2), 2026-12-09 (M3 round 2). |
| M3 decision | **Accepted** — 2026-12-09, by the fresh independent reviewer's round 2 decision (no design blockers), recorded on the owner's instruction to record an acceptance and stop at the M3/M4 boundary. Carried into M4 as hints: round 2 note R2-N1 (the "Docker Engine 28.0 or later" statements in goal 1, goal 3, §4 item 5 and §6 omit the `DOCKER_INSECURE_NO_IPTABLES_RAW` opt-out named in §1.3; the documentation M4 plans should qualify them, for example "with Docker's default firewall rules"), plus the §7.1 constraints. Does not authorise implementation. |
| M3 history | **Round 1** (fresh independent reviewer, 2026-12-09, reviewed revision 1 at `c472747`): **Returned for Revision**. Blocking B1 (goals, rationale accuracy, "M4 would not need to invent semantics"): the thesis (§1), goal 1 (§1.2), §4 item 3, invariant 1 (§5) and the documentation wording for goal 3 (§2) treat a `127.0.0.1` binding as full protection from other machines. Docker's port-publishing documentation says that before Engine 28.0.0, hosts on the same network segment can still reach ports published to localhost. The owner's machine runs Engine 27.1.1 with IP forwarding on, so "reachable from this machine only" would be false there, and the §7.4 self-connect probe (revision 1 numbering; §7 item 4 in revision 2) could not detect it. Required: bound the claim to non-loopback host addresses, record the Engine < 28 residual risk, say what the docs state, and defer an Engine upgrade to the owner (§9); keeping the hard-coded `127.0.0.1` is unaffected. Non-blocking notes N1–N12 are listed in the review record; N1, N2, N3, N5 (wording) and N8 are recommended for M2, N5 (method), N6, N7 and N9 are M4 hints, and N4 and N10–N12 need no change. The owner's §10 Q1 decision, option (a), is recorded by the reviewer as N1 and is not yet applied to the text. **Round 2** (same independent reviewer, 2026-12-09, reviewed revision 2 at `0632915`): **Accepted**, no design blockers. B1 confirmed resolved, including the Engine 28.0 distinction and the `DOCKER_INSECURE_NO_IPTABLES_RAW` opt-out (checked against Docker's port-publishing documentation, moby#45610, moby PR 49621 and GHSA-x4rx-4gw3-53p4); N1, N2, N3, N5 and N8 resolved; no scope change; §7.1 carries N6, N7 and N9 accurately and authorises nothing. Non-blocking notes: R2-N1, carried to M4 (see "M3 decision"); R2-N3, the "§7.4" reference above, annotated; R2-N2 (§7.1 keeps all of items 3–7 on the owner's stack, the safer choice), R2-N4 (other Docker networks on the same machine fall under non-goal 4), R2-N5 (the issue's wording is for the owner at closeout) and R2-N6 (Docker 29 nftables not verified; the spec makes no claim) need no change. |
| Revision history | Revision 1: first draft (`c472747`). Revision 2: applies M3 round 1 and the owner's decisions of 2026-12-09. **B1:** the security claim is bounded to non-loopback host addresses, and the Docker Engine < 28.0 residual risk is defined (thesis §1, new §1.3, §1.1 last bullet, goals 1 and 3 and non-goals 7–8 in §1.2, §2, §3, §4 items 3 and 5, invariants 8–9 in §5, §6, §7 item 4, §8, §9). **N1:** Q1 recorded as option (a) (header "Owner decisions" and "Slice type", non-goal 8, invariant 9, §8, §10). **N2:** the `DB_HOST=127.0.0.1` workaround is now in the documentation scope (§2, §4 "IPv6", §7 item 9, §8). **N3:** "Node.js 20 or later" (§4 "IPv6"). **N5:** "secret value" in place of "password value" (invariant 7, §7 preamble). **N8:** the documentation acceptance row cites goal 3 (§8). M4 hints N6, N7 and N9 are carried as constraints in §7.1. The mechanism (`127.0.0.1:${DB_PORT}:5432`, hard-coded) and every other decision are unchanged. |
| Date | 2026-12-09 |
| Document kind | Architecture RFC (small). It defines which network addresses the local stack's Postgres port is published on. |
| Tracking issue | [#263](https://github.com/rexescario-dev/clensy-platform/issues/263) "fix(compose): publish the Postgres port on localhost only". Found during the #226 post-closeout security follow-ups (2026-12-09). |
| Depends on | No Accepted specification. **Relies upon**, unchanged: the Compose network address `postgres:5432` that `migrate` and `api` use (`docker-compose.yml`), and the host-side connection settings `DB_HOST=localhost` and `DB_PORT` that `docs/getting-started/local-development.md` documents. **Constrains** the `postgres` service's `ports` entry in `docker-compose.yml` and the setup documentation that describes it. |
| Related, not changed | #226 (`env_file` for the `api` service; its spec is unaffected). #262 (the `NODE_ENV=test` placeholder secret). |
| Owner decisions (2026-12-09) | Bind the published Postgres port to localhost in a narrowly scoped slice. Do **not** rotate `DB_PASSWORD` in this slice. Do not change the database or the Compose configuration outside this slice's reviewed scope. Replacing the committed default credentials and rotating the local password are a separate, later consideration (§9). After M3 round 1: **§10 Q1 is option (a)**, no automated regression check. **Documentation wording is option (i)**: conditional on the Docker Engine version (goal 3), not a new minimum-version prerequisite. Upgrading Docker Engine is not part of this slice. |
| Slice type | Settings/configuration and docs only (`docker-compose.yml`, Markdown). No test, static guard or CI change (§10 Q1, option (a)). Under `CLAUDE.md`, M7 may be a self-review labelled **self-review**; the owner may request a fresh reviewer. No live setting outside the repository, so the [configuration-change convention](../../workflows/conventions/configuration-change.md) does not apply: the local Docker stack is a developer machine, not a deployed target. |

## 1. Primary question and thesis

**Question:** On which host addresses should the local stack publish the Postgres port?

**Thesis:** On the IPv4 loopback address only, `127.0.0.1:${DB_PORT}:5432`. Every consumer of the database is either another container on the Compose network or a tool on the same machine, so nothing needs the port to be published on the host's non-loopback addresses. Publishing it on every interface exposes a superuser with a well-known default password to anything that can route to the host. With the loopback binding, a connection through any non-loopback host address no longer reaches Postgres. On Docker Engine 28.0 or later, Docker also blocks the remaining path by which another machine could reach a port published on localhost; on older engines that path stays open to hosts on the same local network segment (§1.3). This slice does not close that residual path; upgrading Docker Engine does.

### 1.1 Background (state on `main` at `f673b49`, verified 2026-12-09)

- **The port is published on every interface.** The `postgres` service has `ports: - '${DB_PORT}:5432'`. With no host address, Docker publishes on all host interfaces. On the owner's machine, the port listens on `0.0.0.0:5432` and `[::]:5432` (observed with `ss -ltn`, 2026-12-09).
- **The role is a superuser with a well-known password.** The official `postgres` image makes `POSTGRES_USER` (`DB_USERNAME`, `clensy` in `.env.example`) a superuser. `.env.example` and the API's database configuration fallbacks give it a documented default password. The image's `pg_hba.conf` ends with `host all all all scram-sha-256`, so a remote client that knows the password can log in.
- **Containers use the Compose network.** `migrate` and `api` set `DB_HOST: postgres` and `DB_PORT: 5432` in `environment:`. They never use the published port.
- **Host tools use `localhost`.** `pnpm db:seed`, the migration commands and `db:seed:dev-owner` read `DB_HOST=localhost` and the host-mapped `DB_PORT` from `apps/api/.env`. `pnpm --filter api test:e2e` connects to `localhost:${DB_PORT}` (`docs/getting-started/local-development.md`, "Development and e2e databases").
- **CI does not use Compose.** `.github/workflows/ci.yml` runs its own `postgres` service container with `5432:5432` on the CI runner. `docker-compose.yml` is not used in CI.
- **No documented workflow needs remote access.** The README and the setup guide describe only local use. No document, script or configuration connects to the stack's Postgres from another machine (repository search, 2026-12-09).
- **The owner's machine runs Docker Engine 27.1.1** with IPv4 forwarding on (`net.ipv4.ip_forward=1`) and Docker's userland proxy in use (observed 2026-12-09). The residual risk in §1.3 applies to it.

### 1.2 Goals and non-goals

**Goals**

1. The Postgres port is published on `127.0.0.1` only, so no connection through a non-loopback host address reaches it. On Docker Engine 28.0 or later, this also means other machines cannot reach it through the published port (§1.3).
2. Everything that works today on the same machine keeps working: `migrate`, `api`, `web`, and the host-side tools that connect through `localhost:${DB_PORT}`.
3. The setup documentation states, without overstating it, that:
   - Postgres is published on localhost only;
   - on Docker Engine 28.0 or later, other machines cannot reach it through that port;
   - on older Docker Engine versions, hosts on the same local network may still be able to reach it;
   - upgrading Docker Engine to 28.0 or later gives that protection;
   - if a host tool cannot connect through `localhost`, setting `DB_HOST=127.0.0.1` in `apps/api/.env` makes it connect over IPv4 (§4 "IPv6").

**Non-goals**

1. Changing or rotating `DB_PASSWORD`, or the committed default credentials in `.env.example` and the API's fallbacks (owner decision; §9).
2. The `api` (3000) and `web` (3001) published ports.
3. Any change to the database: roles, privileges, `pg_hba.conf`, `postgresql.conf`, the data volume or its contents.
4. Protection against other processes or users on the same machine. Loopback binding does not provide it.
5. CI configuration.
6. Recreating the owner's running local stack. That is an owner action after merge (§9).
7. Closing the Docker Engine < 28.0 same-segment path (§1.3), upgrading Docker Engine on any machine, or making Docker Engine 28.0 a documented prerequisite (owner decision (i)).
8. An automated regression check, test or static guard (§10 Q1, option (a)).

### 1.3 Residual risk: Docker Engine before 28.0

Docker's port-publishing documentation (<https://docs.docker.com/engine/network/port-publishing/>) states that in releases older than 28.0.0, hosts on the same layer-2 network segment can reach ports published to localhost. Such a host sends a packet addressed to `127.0.0.1` to this machine's network interface, and Docker's own port-forwarding rule redirects it to the container before the kernel would discard it. Engine 28.0 adds firewall rules that drop these packets. Setting `DOCKER_INSECURE_NO_IPTABLES_RAW=1` on the daemon removes those rules again.

What this means for this slice:

- **On Docker Engine 28.0 or later** (without that opt-out), the loopback binding means other machines cannot reach the Postgres port through the published port.
- **On older engines**, the loopback binding still removes the publication on every non-loopback address, so the port is no longer reachable through the host's LAN or other addresses. A host on the same local network segment that deliberately sends packets addressed to `127.0.0.1` to this machine may still reach it. Because the role is a superuser with a well-known default password (§1.1), such a host could then log in.
- **The owner's machine** (Engine 27.1.1) keeps this residual risk until its Docker Engine is upgraded to 28.0 or later. Upgrading is an owner action, outside this slice (§9).
- **No check in this slice can show that another machine cannot connect.** A connection from this machine to its own non-loopback address does not take the path a packet from another machine takes (§7 item 4).

## 2. Scope

**In scope (normative)**

- The host side of the `postgres` service's `ports` entry in `docker-compose.yml`.
- A comment beside that entry in `docker-compose.yml` saying why it is bound to loopback.
- The setup documentation that describes the Postgres port, so that it says what goal 3 requires: `docs/getting-started/local-development.md` (the services table's host-port cell for `postgres`, and the **Ports** paragraph) and `README.md` (the prerequisites line naming port 5432). M4 confirms the full list with a repository search (§7.1).
- The `DB_HOST=127.0.0.1` workaround (goal 3, last bullet), in the `docs/getting-started/local-development.md` troubleshooting row for a host tool that cannot connect (today "`pnpm db:seed` cannot connect").

**Informative**

- Applying the change to a running stack recreates the `postgres` container, because its port configuration changes. The data lives in the named volume `clensy_postgres_data`, which a recreate keeps.

**Out of scope**

- Everything listed under non-goals.

## 3. Terminology

- **Published port:** a container port that Docker maps to a host address and port (`ports:` in Compose).
- **Loopback address:** an address that only the same machine can reach through its own network stack. In this document, `127.0.0.1`. On Docker Engine before 28.0, a port Docker publishes on it can still be reached from the same network segment (§1.3).
- **Non-loopback host address:** any other address of the host, for example its LAN address or a Docker bridge gateway address.
- **Same-segment host:** another machine on the same layer-2 network as this one (for example the same LAN or Wi-Fi network), which can send packets directly to this machine's network interface.

## 4. Behavior

1. The `postgres` service publishes container port `5432` on host address `127.0.0.1`, host port `${DB_PORT}`. No other host address publishes it.
2. A client on the same machine connecting to `localhost:${DB_PORT}` or `127.0.0.1:${DB_PORT}` reaches Postgres as before.
3. A connection to a non-loopback host address on `${DB_PORT}` is refused, because the port is not published there.
4. `migrate` and `api` reach Postgres at `postgres:5432` over the Compose network, unchanged.
5. On Docker Engine 28.0 or later, a same-segment host cannot reach the port by sending packets addressed to `127.0.0.1`. On older engines it may (§1.3); this slice does not change that.

**IPv6.** The port is not published on `::1`. On a machine where `localhost` resolves to `::1` before `127.0.0.1`, clients still connect, because they try each resolved address: libpq tries every address in turn, and Node.js 20 or later tries both address families by default (`net.getDefaultAutoSelectFamily()` is `true`). On the owner's machine `localhost` resolves to `127.0.0.1` only, so this path is not exercised locally. If a developer's client does not fall back (for example Node.js earlier than 20), setting `DB_HOST=127.0.0.1` in `apps/api/.env` makes host tools connect over IPv4. The setup documentation states this workaround (§2). `127.0.0.1` is in the local-host allowlist that the e2e and `db:seed:dev-owner` guards use (`LOCAL_HOST_ALLOWLIST` in `effective-connection-settings.ts`), so those guards accept it.

## 5. Invariants

1. The `postgres` service publishes its port on `127.0.0.1` only. It MUST NOT be published on `0.0.0.0`, `::`, or any other non-loopback address.
2. The container port (`5432`), the `DB_PORT` variable, the service name, `environment:`, `volumes:`, `healthcheck:` and `restart:` of the `postgres` service MUST NOT change.
3. `migrate` and `api` MUST keep using `postgres:5432` over the Compose network.
4. No `.env` file, `.env.example`, credential, database role, or database setting changes.
5. The `api` and `web` services' `ports` entries MUST NOT change.
6. No new environment variable is introduced.
7. Documentation MUST NOT contain a secret value (passwords, `JWT_SECRET`).
8. Documentation MUST NOT say or imply that the loopback binding alone stops other machines reaching the port on Docker Engine before 28.0.
9. No test, static guard, or CI configuration is added or changed.

## 6. Rationale

- **Chosen: hard-code `127.0.0.1` in the `ports` entry.** It removes the publication on every non-loopback address for every checkout, needs no setting, and matches how every documented workflow already connects. On Docker Engine 28.0 or later it closes the network path through the published port. On older engines it narrows the exposure from anything that can route to the host to same-segment hosts that deliberately send packets addressed to `127.0.0.1` (§1.3).
- **Chosen: conditional documentation wording** (owner decision (i)). The documentation states the Docker Engine 28.0 condition and recommends upgrading, so it is accurate on every engine without adding a prerequisite for every developer.
- **Rejected: require Docker Engine 28.0 or later** (owner decision (i)). It would make the documentation simpler, but adds a prerequisite that this repository does not otherwise need.
- **Rejected: a configurable bind address** (for example `${DB_BIND_ADDRESS:-127.0.0.1}`). No consumer needs remote access, and a variable is an easy way to reopen the exposure by accident. A developer who really needs remote access can use a local `docker-compose.override.yml`, which this slice neither adds nor documents.
- **Rejected: remove the published port.** Host-side tools (seed, migrations, the e2e run) connect through it.
- **Rejected: also publish on `[::1]`.** Publishing on an IPv6 address depends on the Docker daemon's IPv6 configuration and can fail on machines where it is off. The IPv4 loopback is enough, because clients fall back between address families, and the `DB_HOST=127.0.0.1` workaround covers those that do not (§4).
- **Deferred: credentials.** Rotating the password or replacing the committed defaults is defense in depth. It does not change who can reach the port, though on Docker Engine before 28.0 it would reduce what a same-segment host could do. The owner has kept it out of this slice.

## 7. Verification requirements

M4 turns these into tasks and commands. Evidence MUST NOT print or record any secret value (passwords, `JWT_SECRET`). `docker compose config` renders secret values from the `.env` files, so its output MUST NOT be recorded unfiltered.

1. **Rendered configuration.** `docker compose config` shows the `postgres` port with `host_ip: 127.0.0.1`, and no other published entry for it. The `api` and `web` port entries are byte-identical to `main`.
2. **Rest of the configuration unchanged.** Apart from the `postgres` port's host address, the rendered configuration is identical to `main`'s.
3. **Listening sockets.** On a running stack, `ss -ltn` (or equivalent) shows the Postgres host port on `127.0.0.1` only, not on `0.0.0.0` or `[::]`.
4. **Non-loopback refusal.** A TCP connection from this machine to one of its own non-loopback addresses on the Postgres host port is refused, while the same check against `127.0.0.1` succeeds. This shows only that the port is not published on a non-loopback address (§4 item 3). It does not show that another machine cannot connect, and the evidence MUST NOT claim that it does. No check in this slice tests access from another machine (§1.3).
5. **Stack health.** `migrate` exits 0, `api` answers GraphQL `{ __typename }`, `web` answers on 3001, and `postgres` is healthy.
6. **Host-side connectivity.** A host-side connection through `localhost:${DB_PORT}`, using the repository's own tooling, succeeds without writing to the database.
7. **Data preserved.** When the change is applied to an existing stack, the data in the volume is unchanged by the recreate, shown by comparing counts that do not reveal content (for example the number of applied migrations and of admin accounts) before and after.
8. **CI.** Lint, Test, API e2e and Release gate pass on the pull request.
9. **Documentation.** The changed documentation contains each statement goal 3 requires, including the Docker Engine condition and the `DB_HOST=127.0.0.1` workaround. It does not say or imply more than §1.3 supports (invariant 8), and contains no secret value (invariant 7).

### 7.1 Constraints for M4

These constrain the plan. They do not authorize any action.

- **Running-stack checks (N6).** Items 3–7 need the owner's running stack: a second full stack cannot run beside it, because ports 3000, 3001 and the Postgres host port are taken, and item 7 is only meaningful on the existing volume. Any step that recreates or disrupts the owner's stack MUST have the owner's separate, explicit approval and a scheduled window. Accepting this specification or the plan is not that approval.
- **The Compose comment (N7).** The comment beside the `ports` entry MUST NOT name a seeder (for example `db:seed`, `seed-dev-owner`, `seed.ts`): `apps/api/test/e2e-static-guards.e2e-spec.ts` scans `docker-compose.yml` for those names, and the Test job would fail.
- **Documentation search (N9).** M4's search for text describing the Postgres port covers at least `README.md` (the prerequisites line and the troubleshooting row "Postgres cannot bind port 5432"), `docs/getting-started/local-development.md` (the environment-file section, the services table, the **Ports** paragraph and the troubleshooting rows for the Postgres port and for a host tool that cannot connect), and `docs/development/database-migrations.md`. Text that stays accurate after the change needs no edit.

## 8. Acceptance criteria for this specification

This specification may move from Draft to Accepted after M3 when:

- the thesis, invariants and non-goals are agreed, including that credentials stay out of scope;
- the Docker Engine < 28.0 residual risk (§1.3) is stated accurately, and no goal, invariant, verification item or documentation requirement claims more than it supports;
- the IPv6 reasoning and the `DB_HOST=127.0.0.1` workaround in §4 are accepted, or M3 asks for a change;
- the owner's decisions are recorded: §10 Q1 option (a), and documentation wording option (i);
- the verification requirements in §7 are sufficient to show the issue's acceptance criteria:

| #263 acceptance criterion | Covered by |
| --- | --- |
| `docker compose config` shows the port on `127.0.0.1` only | §7 item 1 |
| Listens on `127.0.0.1:${DB_PORT}` only; a non-loopback connection is refused | §7 items 3 and 4 |
| `migrate`, the API and host-side tools still work | §7 items 5 and 6 |
| Documentation says the database is reachable from this machine only | Goal 3, §2, §7 item 9. Under owner decision (i), goal 3 replaces the issue's unconditional wording with the Docker Engine 28.0 condition. |

## 9. Explicit deferrals

- **Credentials.** Replacing the committed default password with a non-production placeholder, and rotating the local `DB_PASSWORD`. Owner decision, 2026-12-09: a separate, later consideration.
- **`api` and `web` ports.** They are also published on every interface. Whether to bind them to loopback is a separate question, because the web app's and the API's browser-facing addresses depend on them.
- **Docker Engine upgrade.** Upgrading the owner's Docker Engine from 27.1.1 to 28.0 or later closes the residual path in §1.3 on that machine. It is an owner action, outside this slice.
- **The owner's running stack.** After merge, the owner's stack keeps the old binding until the `postgres` container is recreated (`docker compose up -d`). That recreate is an owner action, not part of this slice.
- **Same-machine protection.** Out of scope (non-goal 4).

## 10. Decided questions

- **Q1. Add an automated regression check?** **Decided by the owner, 2026-12-09: option (a), no automated check.** The slice stays settings/configuration and docs only, and M7 may be a self-review. The option not taken was (b): a static check in the API's e2e static guards, which would have added a test under `apps/**` and required a fresh independent M7 reviewer.
