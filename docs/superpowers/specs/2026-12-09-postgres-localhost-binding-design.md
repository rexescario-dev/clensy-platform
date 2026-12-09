# Postgres Localhost Binding — Design

| Field | Value |
| --- | --- |
| Status | **Draft** (revision 1), 2026-12-09. Returned for Revision at M3 round 1; back to M2. |
| M3 history | **Round 1** (fresh independent reviewer, 2026-12-09, reviewed revision 1 at `c472747`): **Returned for Revision**. Blocking B1 (goals, rationale accuracy, "M4 would not need to invent semantics"): the thesis (§1), goal 1 (§1.2), §4 item 3, invariant 1 (§5) and the documentation wording for goal 3 (§2) treat a `127.0.0.1` binding as full protection from other machines. Docker's port-publishing documentation says that before Engine 28.0.0, hosts on the same network segment can still reach ports published to localhost. The owner's machine runs Engine 27.1.1 with IP forwarding on, so "reachable from this machine only" would be false there, and the §7.4 self-connect probe could not detect it. Required: bound the claim to non-loopback host addresses, record the Engine < 28 residual risk, say what the docs state, and defer an Engine upgrade to the owner (§9); keeping the hard-coded `127.0.0.1` is unaffected. Non-blocking notes N1–N12 are listed in the review record; N1, N2, N3, N5 (wording) and N8 are recommended for M2, N5 (method), N6, N7 and N9 are M4 hints, and N4 and N10–N12 need no change. The owner's §10 Q1 decision, option (a), is recorded by the reviewer as N1 and is not yet applied to the text. |
| Date | 2026-12-09 |
| Document kind | Architecture RFC (small). It defines which network addresses the local stack's Postgres port is published on. |
| Tracking issue | [#263](https://github.com/rexescario-dev/clensy-platform/issues/263) "fix(compose): publish the Postgres port on localhost only". Found during the #226 post-closeout security follow-ups (2026-12-09). |
| Depends on | No Accepted specification. **Relies upon**, unchanged: the Compose network address `postgres:5432` that `migrate` and `api` use (`docker-compose.yml`), and the host-side connection settings `DB_HOST=localhost` and `DB_PORT` that `docs/getting-started/local-development.md` documents. **Constrains** the `postgres` service's `ports` entry in `docker-compose.yml` and the setup documentation that describes it. |
| Related, not changed | #226 (`env_file` for the `api` service; its spec is unaffected). #262 (the `NODE_ENV=test` placeholder secret). |
| Owner decisions (2026-12-09) | Bind the published Postgres port to localhost in a narrowly scoped slice. Do **not** rotate `DB_PASSWORD` in this slice. Do not change the database or the Compose configuration outside this slice's reviewed scope. Replacing the committed default credentials and rotating the local password are a separate, later consideration (§9). |
| Slice type | Settings/configuration and docs only (`docker-compose.yml`, Markdown), unless §10 Q1 adds a test. Under `CLAUDE.md`, M7 may then be a self-review labelled **self-review**; the owner may request a fresh reviewer. If a test under `apps/**` or `packages/**` is added, the slice changes application code under `CLAUDE.md`, and M7 needs a fresh independent reviewer. No live setting outside the repository, so the [configuration-change convention](../../workflows/conventions/configuration-change.md) does not apply: the local Docker stack is a developer machine, not a deployed target. |

## 1. Primary question and thesis

**Question:** On which host addresses should the local stack publish the Postgres port?

**Thesis:** On the IPv4 loopback address only, `127.0.0.1:${DB_PORT}:5432`. Every consumer of the database is either another container on the Compose network or a tool on the same machine, so nothing needs the port to be reachable from another machine. Publishing it on every interface exposes a superuser with a well-known default password to the network.

### 1.1 Background (state on `main` at `f673b49`, verified 2026-12-09)

- **The port is published on every interface.** The `postgres` service has `ports: - '${DB_PORT}:5432'`. With no host address, Docker publishes on all host interfaces. On the owner's machine, the port listens on `0.0.0.0:5432` and `[::]:5432` (observed with `ss -ltn`, 2026-12-09).
- **The role is a superuser with a well-known password.** The official `postgres` image makes `POSTGRES_USER` (`DB_USERNAME`, `clensy` in `.env.example`) a superuser. `.env.example` and the API's database configuration fallbacks give it a documented default password. The image's `pg_hba.conf` ends with `host all all all scram-sha-256`, so a remote client that knows the password can log in.
- **Containers use the Compose network.** `migrate` and `api` set `DB_HOST: postgres` and `DB_PORT: 5432` in `environment:`. They never use the published port.
- **Host tools use `localhost`.** `pnpm db:seed`, the migration commands and `db:seed:dev-owner` read `DB_HOST=localhost` and the host-mapped `DB_PORT` from `apps/api/.env`. `pnpm --filter api test:e2e` connects to `localhost:${DB_PORT}` (`docs/getting-started/local-development.md`, "Development and e2e databases").
- **CI does not use Compose.** `.github/workflows/ci.yml` runs its own `postgres` service container with `5432:5432` on the CI runner. `docker-compose.yml` is not used in CI.
- **No documented workflow needs remote access.** The README and the setup guide describe only local use. No document, script or configuration connects to the stack's Postgres from another machine (repository search, 2026-12-09).

### 1.2 Goals and non-goals

**Goals**

1. Another machine cannot connect to the local stack's Postgres through the published port.
2. Everything that works today on the same machine keeps working: `migrate`, `api`, `web`, and the host-side tools that connect through `localhost:${DB_PORT}`.
3. The setup documentation says the database is reachable from this machine only.

**Non-goals**

1. Changing or rotating `DB_PASSWORD`, or the committed default credentials in `.env.example` and the API's fallbacks (owner decision; §9).
2. The `api` (3000) and `web` (3001) published ports.
3. Any change to the database: roles, privileges, `pg_hba.conf`, `postgresql.conf`, the data volume or its contents.
4. Protection against other processes or users on the same machine. Loopback binding does not provide it.
5. CI configuration.
6. Recreating the owner's running local stack. That is an owner action after merge (§9).

## 2. Scope

**In scope (normative)**

- The host side of the `postgres` service's `ports` entry in `docker-compose.yml`.
- A comment beside that entry in `docker-compose.yml` saying why it is bound to loopback.
- The setup documentation that describes the Postgres port: `docs/getting-started/local-development.md` (the services table's host-port cell for `postgres`, and the **Ports** paragraph) and `README.md` (the prerequisites line naming port 5432). M4 confirms the full list with a repository search.

**Informative**

- Applying the change to a running stack recreates the `postgres` container, because its port configuration changes. The data lives in the named volume `clensy_postgres_data`, which a recreate keeps.

**Out of scope**

- Everything listed under non-goals.

## 3. Terminology

- **Published port:** a container port that Docker maps to a host address and port (`ports:` in Compose).
- **Loopback address:** an address that only the same machine can reach. In this document, `127.0.0.1`.
- **Non-loopback host address:** any other address of the host, for example its LAN address or a Docker bridge gateway address.

## 4. Behavior

1. The `postgres` service publishes container port `5432` on host address `127.0.0.1`, host port `${DB_PORT}`. No other host address publishes it.
2. A client on the same machine connecting to `localhost:${DB_PORT}` or `127.0.0.1:${DB_PORT}` reaches Postgres as before.
3. A connection to a non-loopback host address on `${DB_PORT}` is refused.
4. `migrate` and `api` reach Postgres at `postgres:5432` over the Compose network, unchanged.

**IPv6.** The port is not published on `::1`. On a machine where `localhost` resolves to `::1` before `127.0.0.1`, clients still connect, because they try each resolved address: libpq tries every address in turn, and Node.js 20 (the version this repository uses) tries both address families by default (`net.getDefaultAutoSelectFamily()` is `true`). On the owner's machine `localhost` resolves to `127.0.0.1` only, so this path is not exercised locally. If a developer's client does not fall back, `DB_HOST=127.0.0.1` in `apps/api/.env` is the documented workaround (§7.6).

## 5. Invariants

1. The `postgres` service publishes its port on `127.0.0.1` only. It MUST NOT be published on `0.0.0.0`, `::`, or any other non-loopback address.
2. The container port (`5432`), the `DB_PORT` variable, the service name, `environment:`, `volumes:`, `healthcheck:` and `restart:` of the `postgres` service MUST NOT change.
3. `migrate` and `api` MUST keep using `postgres:5432` over the Compose network.
4. No `.env` file, `.env.example`, credential, database role, or database setting changes.
5. The `api` and `web` services' `ports` entries MUST NOT change.
6. No new environment variable is introduced.
7. Documentation MUST NOT contain a password value.

## 6. Rationale

- **Chosen: hard-code `127.0.0.1` in the `ports` entry.** It closes the network exposure for every checkout, needs no setting, and matches how every documented workflow already connects.
- **Rejected: a configurable bind address** (for example `${DB_BIND_ADDRESS:-127.0.0.1}`). No consumer needs remote access, and a variable is an easy way to reopen the exposure by accident. A developer who really needs remote access can use a local `docker-compose.override.yml`, which this slice neither adds nor documents.
- **Rejected: remove the published port.** Host-side tools (seed, migrations, the e2e run) connect through it.
- **Rejected: also publish on `[::1]`.** Publishing on an IPv6 address depends on the Docker daemon's IPv6 configuration and can fail on machines where it is off. The IPv4 loopback is enough, because clients fall back between address families (§4).
- **Deferred: credentials.** Rotating the password or replacing the committed defaults is defense in depth. It does not change who can reach the port, and the owner has kept it out of this slice.

## 7. Verification requirements

M4 turns these into tasks and commands. Evidence MUST NOT print or record any password value.

1. **Rendered configuration.** `docker compose config` shows the `postgres` port with `host_ip: 127.0.0.1`, and no other published entry for it. The `api` and `web` port entries are byte-identical to `main`.
2. **Rest of the configuration unchanged.** Apart from the `postgres` port's host address, the rendered configuration is identical to `main`'s.
3. **Listening sockets.** On a running stack, `ss -ltn` (or equivalent) shows the Postgres host port on `127.0.0.1` only, not on `0.0.0.0` or `[::]`.
4. **Remote-path refusal.** A TCP connection to a non-loopback host address on the Postgres host port is refused, while the same check against `127.0.0.1` succeeds.
5. **Stack health.** `migrate` exits 0, `api` answers GraphQL `{ __typename }`, `web` answers on 3001, and `postgres` is healthy.
6. **Host-side connectivity.** A host-side connection through `localhost:${DB_PORT}`, using the repository's own tooling, succeeds without writing to the database.
7. **Data preserved.** When the change is applied to an existing stack, the data in the volume is unchanged by the recreate, shown by comparing counts that do not reveal content (for example the number of applied migrations and of admin accounts) before and after.
8. **CI.** Lint, Test, API e2e and Release gate pass on the pull request.

The running-stack checks (3–7) MUST NOT disrupt the owner's running stack without the owner's approval. M4 decides whether they run on a throwaway Compose project or on the owner's stack with approval.

## 8. Acceptance criteria for this specification

This specification may move from Draft to Accepted after M3 when:

- the thesis, invariants and non-goals are agreed, including that credentials stay out of scope;
- the IPv6 reasoning in §4 is accepted, or M3 asks for a change;
- §10 Q1 is decided by the owner;
- the verification requirements in §7 are sufficient to show the issue's acceptance criteria:

| #263 acceptance criterion | Covered by |
| --- | --- |
| `docker compose config` shows the port on `127.0.0.1` only | §7.1 |
| Listens on `127.0.0.1:${DB_PORT}` only; a non-loopback connection is refused | §7.3, §7.4 |
| `migrate`, the API and host-side tools still work | §7.5, §7.6 |
| Documentation says the database is reachable from this machine only | §2, invariant 7 |

## 9. Explicit deferrals

- **Credentials.** Replacing the committed default password with a non-production placeholder, and rotating the local `DB_PASSWORD`. Owner decision, 2026-12-09: a separate, later consideration.
- **`api` and `web` ports.** They are also published on every interface. Whether to bind them to loopback is a separate question, because the web app's and the API's browser-facing addresses depend on them.
- **The owner's running stack.** After merge, the owner's stack keeps the old binding until the `postgres` container is recreated (`docker compose up -d`). That recreate is an owner action, not part of this slice.
- **Same-machine protection.** Out of scope (non-goal 4).

## 10. Questions for M3

- **Q1. Add an automated regression check?** A static check, for example in the API's e2e static guards, could fail CI if the `postgres` port loses its loopback binding.
  - **(a) No automated check** (recommended). The change is one line, the comment beside it explains it, and the slice stays settings/configuration and docs only. M7 may then be a self-review.
  - **(b) Add the check.** It prevents a regression, but it adds a test under `apps/**`. The slice then counts as application code under `CLAUDE.md`, and M7 needs a fresh independent reviewer.
