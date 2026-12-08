# API Runtime Secret Configuration — Design

| Field | Value |
| --- | --- |
| Status | **Draft** (revision 1), 2026-12-09. Ready for Design Review (M3). |
| Date | 2026-12-09 |
| Document kind | Architecture RFC (small). It defines how the API container receives its configuration, and what the Docker build context and images may contain. |
| Tracking issue | [#226](https://github.com/rexescario-dev/clensy-platform/issues/226) "fix(api): pass JWT_SECRET at runtime; keep apps/api/.env out of the image". Found during #209 M6 (2026-11-03). |
| Depends on | No Accepted specification. **Relies upon**, unchanged: the fail-closed `JWT_SECRET` check in `TokenService` and `JwtStrategy` (`apps/api/src/platform/auth/infrastructure/`); the `JWT_EXPIRES_IN` default of `8h` (`token.service.ts`, `admin.resolver.ts`); the Compose `NODE_ENV` default (#109); the `APP_DEBUG` and `WEB_ORIGIN` pass-through in `docker-compose.yml`. **Constrains** `.dockerignore`, `docker-compose.yml` and the setup documentation. |
| Related, not changed | #209 (browser check, blocked on this issue); #236 (its spec, §1.1, records that `apps/api/.env` reaches a bare image). |
| Owner decisions (brainstorm, 2026-12-09) | Source of the container's API configuration: **option A**, `apps/api/.env` through Compose `env_file` (§6). Boundaries and non-goals as given by the owner (§1.2, §2). |
| Slice type | Settings/configuration and docs only (`.dockerignore`, `docker-compose.yml`, Markdown). No application code. Under `CLAUDE.md`, M7 may be a self-review labelled **self-review**; the owner may request a fresh reviewer. No live setting outside the repository, so the [configuration-change convention](../../workflows/conventions/configuration-change.md) does not apply: the local Docker stack is a developer machine, not a deployed target. |

## 1. Primary question and thesis

**Question:** How does the API container get `JWT_SECRET` and the rest of its configuration, if not from a file copied into the image?

**Thesis:** At runtime, from `apps/api/.env`, through Compose `env_file` on the `api` service. No `.env` file at any depth enters the Docker build context, so none can reach an image layer. The existing explicit `environment:` entries keep overriding the file. The API's own fail-closed check stays the guard for a missing secret.

### 1.1 Background (state on `main` at `211eba1`, verified 2026-12-09)

- **The API needs `JWT_SECRET`.** `TokenService` and `JwtStrategy` read it through `ConfigService` and throw `JWT_SECRET must be set — platform/auth … refuses to start without it.` when it is unset outside tests. There is no fallback secret. `JWT_EXPIRES_IN` is read with a default of `8h`, in `token.service.ts` (token lifetime) and `admin.resolver.ts` (session cookie `Max-Age`).
- **How the API reads configuration.** `AppConfigModule` calls `ConfigModule.forRoot({ isGlobal: true })`. It reads `.env` from the working directory (`apps/api`) and copies a value into `process.env` only when the key is not already set, so the process environment wins (#236 spec §1.1). `data-source.ts` (TypeORM CLI, migrations) uses `dotenv/config` with the same rule.
- **How it reaches the container today.** `Dockerfile` and `Dockerfile.web` both run `COPY . .`. `.dockerignore` excludes only the root `.env` (pattern `.env`, which matches the context root only). So `apps/api/.env`, secret included, is in the build context, in a layer of the API image, and in a layer of the web image. The container's `ConfigModule` then reads it from `/repo/apps/api/.env`. This is documented as intended in `docs/getting-started/local-development.md` ("How `apps/api/.env` reaches the container").
- **Compose passes only some values.** The `api` service's `environment:` sets `DB_HOST: postgres`, `DB_PORT: 5432`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` (from the root `.env`), `APP_DEBUG`, `WEB_ORIGIN` and `NODE_ENV`. It does not set `JWT_SECRET` or `JWT_EXPIRES_IN`. `migrate` sets the `DB_*` values only.
- **The failure.** An image built from a clean checkout has no `apps/api/.env`, so the API exits at startup and `restart: unless-stopped` loops it (#226; 15,149 restarts observed 2026-12-08). `clensy-platform-api:latest` currently points to that image (`b8d74fa2cbc7`).
- **Two secrets exist locally.** The root `.env` also has a `JWT_SECRET` key, with a value that differs from the one in `apps/api/.env` (compared by hash, 2026-12-09; no value recorded). Compose does not pass the root value to any service today.
- **File syntax today.** Every entry in the local `apps/api/.env` is an unquoted `KEY=value` with no `$`, space or `#` in the value (checked by shape only, 2026-12-09). `.env.example` uses the same form.
- **Tooling.** Docker 27.1.1, Docker Compose v2.29.1 locally.

### 1.2 Goals and non-goals

**Goals:**

1. A clean build from a tracked commit starts under Compose when `apps/api/.env` supplies the secret.
2. No `.env` file, and so no secret, is in the build context, an image layer or an image filesystem, for the API or the web image.
3. The container receives `JWT_SECRET` and `JWT_EXPIRES_IN` at runtime, and nothing prints the secret.
4. A missing secret fails clearly and predictably.
5. Local development (host-run API, seeds, migrations, e2e) keeps working unchanged, and the documentation describes the new path.

**Non-goals:**

1. Any application code change, including a `_FILE` or Docker-secrets reader, a configuration validation layer, or a different error message.
2. Deleting or rotating either existing `JWT_SECRET`.
3. Changing the root `.env`, or reconciling its `JWT_SECRET` with `apps/api/.env`.
4. Removing, retagging or modifying any existing image, including `97833f0c7104` and `b8d74fa2cbc7`.
5. Pushing, publishing or deploying any image.
6. Changing restart policy, ports, `NODE_ENV` defaults, the web service's runtime configuration, or `Dockerfile` / `Dockerfile.web` instructions.
7. A production deployment story. There is no deployment target configured; this slice defines the local Compose mechanism and the image contract any later deployment must respect (invariants 1–3).

## 2. Scope

**In scope (normative):**

1. `.dockerignore`: exclude `.env` files at every depth (§4.1).
2. `docker-compose.yml`, `api` service: add `env_file` naming `apps/api/.env`, and keep every existing `environment:` entry (§4.2).
3. Setup documentation: `README.md` (Run locally, Troubleshooting) and `docs/getting-started/local-development.md` (Environment files, Start the stack and any other section that says `apps/api/.env` is copied into the image). The documentation states that `.env` files are runtime configuration, not image content, and lists the variables the API container requires.
4. Verification of the above (§7).

**Informative:** Compose's documented `env_file` and precedence behaviour, and Docker's `.dockerignore` matching, as installed.

**Out of scope:** everything in §1.2 Non-goals; the `migrate` and `web` services' runtime configuration; `.env.example` content (it already documents `JWT_SECRET` and `JWT_EXPIRES_IN`; M4 may adjust a comment only if a sentence in it becomes false); #209's verification itself.

## 3. Terminology

- **Build context:** the set of files the Docker client sends to the builder for `context: .`, after `.dockerignore` is applied.
- **`.env` file:** a file whose name is exactly `.env`, at any depth. `.env.example` and other `.env.*` names are not `.env` files for this spec (see §10, Q1).
- **Runtime configuration:** values that reach the container's process environment when the container is created, through Compose `environment:` or `env_file`, and not through the image.
- **Clean build:** an image built from a fresh checkout of a tracked commit, with no untracked files in the working tree.

## 4. Behavior

### 4.1 Build context

`.dockerignore` excludes every `.env` file at every depth (the root `.env`, `apps/api/.env`, `apps/web/.env` and any other). `.env.example` stays in the context. The exclusion applies to both `Dockerfile` and `Dockerfile.web`, which share the root context.

### 4.2 Compose `api` service

- `env_file` names `apps/api/.env`. Compose loads every key from it into the container's environment.
- The existing `environment:` block is unchanged. Compose gives `environment:` precedence over `env_file`, so these keep their current values in the container whatever `apps/api/.env` says: `DB_HOST` (`postgres`), `DB_PORT` (`5432`), `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` (root `.env`), `APP_DEBUG`, `WEB_ORIGIN`, `NODE_ENV`.
- So the container's `JWT_SECRET`, `JWT_EXPIRES_IN`, `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD` come from `apps/api/.env`; every other key the API reads comes from `environment:` as today.
- The file stays required (Compose's default). If `apps/api/.env` is missing, `docker compose up` (and `create`) refuses with `env file …/apps/api/.env not found`, before creating any container. Read-only and teardown commands (`ps`, `config`, `down`) still work (§10, Q2).
- `migrate` and `web` get no `env_file`.

### 4.3 Missing or unset secret

| Situation | Result |
| --- | --- |
| `apps/api/.env` missing | `docker compose up` refuses, naming the missing file. No container is created. |
| File present, `JWT_SECRET` absent or empty | The `api` container starts and exits with the existing `JWT_SECRET must be set — …` message, and restarts per `unless-stopped`, as today. |
| File present, `JWT_SECRET` set | The API starts. |
| `JWT_EXPIRES_IN` set | Tokens and the session cookie use that lifetime. |
| `JWT_EXPIRES_IN` absent | The existing `8h` default applies. |

### 4.4 Equivalence with today

For a working-directory build that today carries `apps/api/.env`, the container's effective configuration is unchanged: every key that today comes from the baked file now comes from `env_file`, and every key Compose already overrides is still overridden. The only intended difference is where the values come from.

## 5. Invariants

1. **MUST NOT:** any `.env` file is in the build context, in any image layer, or in any image filesystem built from this repository's Dockerfiles.
2. **MUST NOT:** a secret value is written into `Dockerfile`, `Dockerfile.web`, `docker-compose.yml`, documentation, an image `ENV`/`ARG`, or a build argument.
3. **MUST:** the API image is configuration-free for secrets. It starts only when the runtime supplies `JWT_SECRET`.
4. **MUST NOT:** introduce a fallback or default `JWT_SECRET`, anywhere.
5. **MUST:** every value set in the `api` service's `environment:` block today keeps winning over `apps/api/.env` in the container.
6. **MUST NOT:** change how the host-run API, `pnpm db:seed`, `pnpm db:seed:dev-owner`, migrations or e2e read configuration.
7. **MUST NOT:** record a secret value in evidence, logs, the PR, the issue or any commit. Checks compare by presence or hash. Commands that print resolved environment values (for example `docker compose config` without filtering, `docker inspect` of `Config.Env`, `env` inside the container) MUST NOT have their raw output recorded.
8. **MUST NOT:** the documentation instruct anyone to print the resolved configuration or container environment unfiltered.

## 6. Rationale

- **`env_file` from `apps/api/.env` (owner decision, option A).** It keeps one source of truth for API configuration, whether the API runs on the host or in a container, and keeps today's behaviour for every key (§4.4). The alternative, listing `JWT_SECRET: ${JWT_SECRET}` in `environment:` from the root `.env`, would make the root `.env` a second copy of the secret, and the two copies already differ (§1.1). Option A was chosen.
- **Trade-off accepted with option A.** The container also receives `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD`, which the API process does not use. They are local development values, and the image itself carries none of them.
- **Excluding `.env` at every depth, not only `apps/api/.env`.** The issue asks that no `.env` below the root enter the context. A single depth-independent rule also covers `apps/web/.env` and future packages.
- **No application change.** The fail-closed check already gives a clear message. Docker secrets (`/run/secrets`, `_FILE` variables) would need an application change, which the issue puts out of scope.
- **Required `env_file`.** A missing file is a setup error the README already makes step 1. Refusing early with the file's name is clearer than starting containers that then loop.

## 7. Verification requirements

M4 chooses the commands. Each requirement needs recorded evidence that respects invariant 7.

1. **Build context:** proof that `apps/api/.env` (and every other `.env` file) is excluded from the build context itself, not only absent from the final filesystem. The proof inspects what the builder receives for `context: .`, with a `.env` file present at the root, in `apps/api` and in `apps/web` of the checkout being built.
2. **Clean builds:** the API and web images built from a clean checkout of the slice's commit.
3. **Image contents:** for both images, no `.env` file in the image filesystem, and no `.env` file in any layer (layer-by-layer inspection, not only the final filesystem). No image `ENV` or build history entry contains `JWT_SECRET`.
4. **Start with runtime configuration:** the clean API image, under Compose with `apps/api/.env` present, starts and answers the GraphQL `{ __typename }` check, and the `migrate` service still completes.
5. **Secret reaches the container without being printed:** `JWT_SECRET` is present in the container's environment, checked by presence or hash only; the API's startup logs contain no secret value.
6. **Overrides kept:** in the container, `DB_HOST` is `postgres`, `DB_PORT` is `5432`, and `NODE_ENV`, `APP_DEBUG` and `WEB_ORIGIN` follow the root `.env`/shell as before, even when `apps/api/.env` sets different values.
7. **Missing secret:** with `JWT_SECRET` absent from the file the API reads, the container exits with the existing `JWT_SECRET must be set` message. With the file missing, Compose refuses and names the file. The run uses a temporary file or project, never the developer's real `apps/api/.env`, and restores nothing it did not change.
8. **`JWT_EXPIRES_IN` honoured:** with a non-default `JWT_EXPIRES_IN` in the file, a login issues a token and session cookie with that lifetime.
9. **Existing checks:** `api` lint and unit tests pass; the e2e suite passes if M4 finds it affected. CI's required checks pass on the PR.
10. **Documentation:** the updated sections match the behaviour verified above, and no longer say `apps/api/.env` is copied into the image.

## 8. Acceptance criteria for this specification

This specification may move from Draft to Accepted after M3 when:

1. It answers the primary question with one mechanism (§4.2), consistent with the owner's option A decision.
2. §5 invariants cover all six of the issue's acceptance criteria: clean start (1, 3), no secret in layers or filesystem (1, 2), no secret in logs (7), clear failure (3, 4 and §4.3), documentation (§2 item 3), existing functionality (6).
3. §7 makes every goal in §1.2 verifiable without recording a secret value.
4. §10's questions are decided or explicitly carried into M4.
5. It plans no tasks and prescribes no commands beyond the behaviour in §4.

## 9. Explicit deferrals

- Removing the old local images (`97833f0c7104`, `b8d74fa2cbc7`) and rotating the local `JWT_SECRET` (owner decisions recorded on #226; a separate task under `CLAUDE.md` "Post-merge cleanup").
- Reconciling or removing the root `.env` `JWT_SECRET`.
- Docker secrets or `_FILE` variables, and a production deployment configuration.
- Configuration validation at startup (for example a schema for all required variables).
- Excluding `.env.*` variants other than `.env.example` (§10, Q1), if not decided in M3.

## 10. Questions for M3

- **Q1. Should `.dockerignore` also exclude `.env.*` variants (for example `.env.local`, `.env.production`) other than `.env.example`?** The author proposes **no, `.env` only**, matching the owner's stated boundary and the issue. None exist in the repository today. Excluding them would also change the web build: Next.js reads `apps/web/.env.local` and `.env.production` at build time for `NEXT_PUBLIC_*` values, so a developer's such file would stop reaching the web image. The alternative is `**/.env.*` with `!**/.env.example`, which is broader protection with that side effect.
- **Q2. Required or optional `env_file`?** The author proposes **required** (§4.2, §6): a missing `apps/api/.env` stops Compose with the file's name. The alternative, `required: false`, would let `postgres`, `migrate` and `web` start and leave `api` in the restart loop with the API's own message. Probed on Compose v2.29.1 (2026-12-09, throwaway project): a missing required `env_file` makes `create`/`up` fail naming the file, while `config`, `ps` and `down` still run, so teardown is not blocked.
