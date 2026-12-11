# Malformed IDs, Error Reasons and Dialog Height — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-11 (revision 4). |
| Revision | 4 — 2026-12-11. Applies M3 round 3 non-blocking findings R3-1 to R3-3 (citation paths and lines in §1.1, §5.2 item 4 and §6.2 item 2), by owner decision, and records the M3 decision. Wording only: no requirement, invariant, test or recommended decision changes. Revision 3 (2026-12-11, uncommitted, SHA-256 `acb1391bd6a34273fd478a14010d6ef9804f2a97a4005d38861443e162218b45`) was the subject of M3 round 3. Revision 3 applied M3 round 2 (Returned for Revision): the blocking finding (GraphQL null propagation through this schema's non-null relation connections) in §4.2 item 1 and §7.1 item 2.4, and non-blocking findings R2-1 to R2-4 (§4.3 invariant 7, §1.1 `serviceErrorMessage`, §1.1 counting rule, §4.4 batched relation fields). No recommended decision changes. Revision 2 (2026-12-11, uncommitted, SHA-256 `80deb683f1b47fb8c1f19cd9959c45d024b635a8a7a8180bb7b8709ba133483a`) was the subject of M3 round 2. Revision 2 applied M3 round 1 (Returned for Revision): blocking findings 1 (four §1.1 citations) and 2 (the like-family filter comparisons and per-field errors), and non-blocking findings R1-1 to R1-8, all as wording; no recommended decision changes. Revision 1 (2026-12-11, uncommitted, SHA-256 `3ac3b0ef2d1ff0bf44858253c2943f5f9de0789dd410fdc20f4fe4a0662f2081`) was the subject of M3 round 1. |
| Date | 2026-12-11 |
| Document kind | Architecture RFC. It defines three cross-cutting product contracts: how the API answers a malformed ID (§4), how the API tells a client which domain refusal happened (§5), and how high a shared dialog may grow (§6). It defines no engineering process. |
| Tracking issue | [#272](https://github.com/rexescario-dev/clensy-platform/issues/272): investigate cross-cutting API error contracts and shared dialog constraints. The three concerns are #42 M7 observations M9 (malformed ID), round 2 N3 (invoice-limit message match) and the shared `Modal` follow-up (deviation D8, round 2 N5). #42 is merged (#273) and is not reopened. |
| Depends on | See §9. In short: **relies upon** the [GraphQL error stack traces](2026-11-26-graphql-error-stacktrace-design.md) spec and [Multi-tenant architecture](2026-09-23-multi-tenant-architecture-design.md); **constrains** the [Laundry collection & return delivery logistics](2026-12-11-laundry-logistics-design.md) intake dialog (retires deviation D8's local workaround). |
| Followed by | Up to three implementation slices, one per concern (§8). #272 creates no issues itself; the owner authorizes each slice separately. |
| Slice type | #272 itself is docs-only: this specification. Each follow-on slice changes application code, so under `CLAUDE.md` its M7 needs a fresh, independent reviewer. No live setting outside the repository, so the [configuration-change convention](../../workflows/conventions/configuration-change.md) does not apply. |
| Recommended decisions | §3 lists the five decisions this draft recommends. They are the author's recommendations, not owner decisions yet. The M3 decision row records which the owner accepts. |
| M3 history | **Round 1: Returned for Revision**, 2026-12-11, on revision 1. The reviewer was a fresh agent that did not author the spec. It worked read-only, checked every §1.1 citation at `990da7e`, read the installed `@nestjs/graphql`, `@nestjs/apollo`, `@nestjs/common`, `typeorm` and nestjs-query source, and ran read-only `SELECT`/`PREPARE` statements on the local Postgres 16 container. Blocking 1: four §1.1 citations were wrong (`require-tenant-id.ts:80–84`, `update-booking.dto.ts:27–30`, `graphql.module.ts:45`, and 29 rather than 31 input ID fields). Blocking 2: §4.2 claimed the `like` family of `ID` filter comparisons, which fail with `42883`, not `22P02`; and it promised "one error" where a relation field fails once per parent. Non-blocking R1-1 to R1-8. All are applied in revision 2. **Round 2: Returned for Revision**, 2026-12-11, on revision 2. The reviewer was a second fresh agent that did not author the spec or do round 1. It re-checked every §1.1 citation (all correct), the `IDFilterComparison` operators, the `42883`/`22P02` split on Postgres 16, `apollo-base.driver.js:234` and every cross-reference. Blocking: revision 2's "one error per failing path" and §7.1 item 2.4's "one error per parent, parents' fields still returned" are false here. Every relation connection and every `nodes` list in the generated schema is non-null, so with `graphql` 17.0.2 a relation field failing under three parents gives one error and `data: null` (reproduced; a nullable variant gives three errors and keeps the data). Non-blocking R2-1 to R2-4; R2-5 needs no change. All are applied in revision 3. **Round 3: Accepted, no design blockers**, 2026-12-11, on revision 3 (SHA-256 `acb1391bd6a34273fd478a14010d6ef9804f2a97a4005d38861443e162218b45`). The reviewer was a third fresh agent that did not author the spec or do rounds 1–2. It worked read-only, reproduced the null propagation with `graphql` 17.0.2, cross-checked nullability against the `@OffsetConnection` decorators (the main checkout's generated `schema.gql` is stale), read the nestjs-query 9.5.0 pager, and spot-checked 20 §1.1 citations. Non-blocking: **R3-1** `isCanonicalUuid` returns a boolean; the throw is at `payments.service.ts:290`. **R3-2** `invoices.service.ts` needs its full path and `:228–234`. **R3-3** `invoice-void-dialog.tsx` needs its full path. **R3-4 (info)** the nullability claim holds by the decorators even though the local `schema.gql` is stale. **R3-5 (info)** a `totalCount`-only selection is resolved outside interceptors; M4 test design should not rely on one. By owner decision, 2026-12-11, revision 4 applies R3-1 to R3-3; R3-4 and R3-5 stay informational and are not applied. |
| M3 decision | **Accepted** — 2026-12-11, by the owner, on M3 round 3's outcome (Accepted, no design blockers). The owner accepts recommended decisions R1–R5 (§3) as written: R1 central `22P02` mapping, R2 400 `BAD_REQUEST`, R3 an error `reason` in the exception body, R4 reason literals copied per side and pinned by tests, R5 the shared `Modal` cap with pinned action rows. The owner authorized revision 4's wording corrections (R3-1 to R3-3), which change no design. This decision covers revision 4 as committed in `fe4d875` (`fe4d875fdd649e8d3303f87d6fa92f4a2fec3e18`, file SHA-256 `aa1e798ee25071ca1c22335e5f35948c4bb8da7dc404439fd3310c86bd2b5c81`), with this row; revision 4 has not had a further independent review. The M3 review records are in the #272 evidence archive, batch `20261211-m2-m3` (`m3-round1-review.md`, `m3-round2-review.md`, `m3-round3-review.md`), prepared but not yet committed to ContextForge. This decision authorizes no implementation: each slice in §8 needs its own issue and owner authorization, then M4 and M5 acceptance before M6. |

---

## 1. Primary question and thesis

**Question:** For each of the three concerns #42's review deferred, what single repository-wide contract should replace today's behavior?

**Thesis:**

1. **Malformed ID → 400, centrally.** The API turns a Postgres `22P02` (invalid text representation) into a client error with a fixed message, in one place that covers every REST route, every GraphQL root operation and every relation field where that error arises. Per-field UUID validation is not required. The `like` family of filter comparisons on `ID` fields, which fails differently, stays as today (§4.2 item 5).
2. **Domain refusals carry an error reason.** When a client must react to one specific refusal, the API adds a stable, machine-readable `reason` to the exception body, beside the unchanged human message. The web classifies by `reason` and never by message text. The invoice-limit refusal is the first reason.
3. **Shared dialogs fit the viewport.** `Modal`'s panel is capped at the viewport height. The title stays fixed and the content scrolls. `FormDialog` and `ConfirmDialog` keep their action buttons pinned below the scrolling content. The #42 intake dialog drops its own cap.

### 1.1 Background (state on `main` at `990da7e`)

Paths under `apps/api/` are given from the repository root.

#### Malformed IDs

- **Columns.** Every entity primary key is `@PrimaryGeneratedColumn('uuid')` (21 entities, e.g. `apps/api/src/modules/bookings/infrastructure/persistence/booking.entity.ts:37`). Foreign keys and `tenantId` are `uuid` columns (e.g. `booking.entity.ts:40–41`). The only non-uuid ID columns are the audit table's `varchar` `actorId`, `tenantId` and `entityId` (`apps/api/src/platform/audit/infrastructure/persistence/audit-event.entity.ts:20–25, 40–41, 49–50`), which are written by the server, not read from client input.
- **Entry points, none format-checked.**
  - REST: one business controller, `booking.controller.ts`, with `@Param('id') id: string` at `:66`, `:79`, `:93` and no `ParseUUIDPipe`. Five REST DTO ID fields, all `@IsString()` (`create-booking.dto.ts:12–26`, `update-booking.dto.ts:22–25`).
  - GraphQL: 31 `@Field(() => ID)` fields in `@InputType` and `@ArgsType` classes (counted per class decorator, excluding `@ObjectType` fields), all `@IsString()`; 21 `@Args(…, { type: () => ID })` scalar arguments with no validation (e.g. `customer.resolver.ts:53`, `logistics.resolver.ts:142`); one nestjs-query `one` query, `booking(id:)` (`booking-read.resolver.ts:37`).
  - nestjs-query `filter` inputs on every `many` query and relation connection accept `id` and `@FilterableField(() => ID)` foreign keys through the generated `IDFilterComparison` type (`eq`, `neq`, `in`, `notIn`, `gt`, `gte`, `lt`, `lte`, `is`, `isNot`, `like`, `notLike`, `iLike`, `notILike`) (e.g. `apps/api/test/laundry-billing.tenant-isolation.e2e-spec.ts:535` sends `{ id: { in: ids } }`). These input types are generated by the library; the project cannot decorate their fields.
  - On a `uuid` column, a malformed value in an equality, ordering or `in` comparison fails with `22P02`. The `like` family fails with `42883` (`operator does not exist: uuid ~~ unknown`) whatever the value, because Postgres has no `LIKE` for `uuid` (M3 round 1, checked with read-only statements on the local Postgres 16).
  - The tenant comes only from the authenticated principal, and no request header carries an ID. The JWT carries only `sub`. `JwtStrategy.validate` verifies it and loads the principal, including its `tenantId`, from the active admin row (`apps/api/src/platform/auth/infrastructure/jwt.strategy.ts:62–69`, `apps/api/src/modules/admins/infrastructure/admin-identity-lookup.service.ts:24–32`).
- **Why `@IsString()`.** `apps/api/src/modules/bookings/presentation/graphql/create-booking.input.ts:4–13` records the convention: whitelist mode needs a decorator on every property, and `@IsUUID()`'s default rejects the project's deterministic non-v4 seed and fixture IDs (`00000000-0000-0000-0001-…`). `create-booking.dto.ts:5–9` points to it; `laundry-order.inputs.ts:16–19`, `logistics.inputs.ts:19–20`, `generate-invoice-from-order.input.ts:5–7` and `update-booking.input.ts:8` restate it.
- **The one existing format check** is the payments idempotency key: `isCanonicalUuid` (`apps/api/src/modules/payments/domain/idempotency-key.ts:1–7`, 8-4-4-4-12 hex, case-insensitive), which returns a boolean; on `false`, `apps/api/src/modules/payments/application/services/payments.service.ts:290` throws `BadRequestException('The request key must be a UUID.')`. It is not an entity ID.
- **No central error handling.** `applyPlatformPipes` registers `ClampPagingLimitPipe` and a global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`) with no `exceptionFactory` (`apps/api/src/platform/graphql/apply-platform-pipes.ts:9–17`). There is no `@Catch(`, no `APP_FILTER`/`APP_INTERCEPTOR` and no `formatError` in `apps/api/src`. Postgres errors are mapped per service: `23505` through `isPostgresUniqueViolation` (`apps/api/src/platform/database/unique-violation.ts:16–27`) and module copies; `23503` in `bookings.service.ts:221–229`. Nothing handles `22P02`.
- **GraphQL field resolvers.** `fieldResolverEnhancers: ['interceptors']` (`apps/api/src/platform/graphql/graphql.module.ts:44`) applies interceptors, but not exception filters, to field resolvers, including nestjs-query relation fields.
- **Effect.** A non-UUID ID reaches Postgres, which raises `22P02`. TypeORM throws `QueryFailedError`, which is not an `HttpException`. REST answers Nest's generic 500; GraphQL answers `extensions.code: 'INTERNAL_SERVER_ERROR'`, and with no `formatError` the message is Postgres's own text, which echoes the submitted value. Stack traces are absent unless `APP_DEBUG=true` outside production (stack-trace spec). #42's Task 4 observed the 500 for leg, order and staff IDs. `apps/api/test/customers-properties.e2e-spec.ts:653–659` records that a non-UUID ID "would fail differently (a DB type error)". No test sends a malformed ID.

#### The invoice-limit error

- **API.** `apps/api/src/modules/billing/application/services/invoices.service.ts:228–234` throws `new BadRequestException('Invoice total exceeds the maximum of ₱21,474,836.47')` when the subtotal or total passes `MAX_INVOICE_MINOR_UNITS` (`apps/api/src/modules/billing/domain/invoice-limits.ts:5`). The client receives `extensions.code: 'BAD_REQUEST'` and the message; the e2e test pins both (`apps/api/test/logistics-billing.e2e-spec.ts:596–599`).
- **Web.** `apps/web/lib/use-generate-laundry-invoice.ts:8–11` holds `INVOICE_TOTAL_TOO_LARGE_MESSAGE`, a copy of that message, and `carriesTotalTooLarge` (`:20–24`) compares each error's top-level `message` to it. A match selects the `totalTooLarge` copy (`laundry-invoice-payment.tsx:202`); anything else is `generic`. The hook test "the constant is the API message" (`use-generate-laundry-invoice.hook.test.tsx:113–115`) compares the constant to a repeated literal, not to the API, so an API wording change silently reverts the UI to the generic copy.
- **Error shape.** The API throws Nest `HttpException`s with string messages only: no custom subclasses, no object payloads and no `GraphQLError` extensions in `apps/api/src`. `@nestjs/apollo` copies the exception's response object to `extensions.originalError` (`{ message, error, statusCode }`), sets `extensions.code` (named codes for 400, 401, 403, 422 only) and sets `extensions.status` for other statuses (stack-trace spec §1.1).
- **Other web readers.** `graphQLErrorMessage` (`apps/web/lib/graphql-error-message.ts:12–22`) displays `originalError.message`, falling back to `message`; it never branches on the text. `serviceErrorMessage` (`apps/web/components/laundry/create-laundry-order-dialog.tsx:68`) displays `originalError.message` only when it is a string. `staffMutationErrorKey` (`apps/web/lib/staff-console.ts:21–29`) branches on the HTTP status only and "never inspects message text". `session-signal.ts:15–28` (in `@clensy/client`) branches on `extensions.code`. Two other places depend on API text: the missing-price regex (`apps/web/lib/laundry-service-selection.ts:206`, paired with `laundry-orders.service.ts:624`; it shows the raw text when it does not match) and `normalizeApiValidationErrors`, which takes the field name from the first word of each `ValidationPipe` constraint string (`packages/validation/src/normalize.ts:42`).
- **Package boundaries.** `apps/api/package.json` has no `@clensy/*` dependency, and nothing in `apps/api` imports one. `@clensy/domain` is an empty placeholder whose comment says to promote a type only once a second app needs it (`packages/domain/src/index.ts`). Every value shared between API and web today is a commented copy: `ADDRESS_LIMITS` → `LOGISTICS_ADDRESS_LIMITS` (`apps/web/lib/create-laundry-order-form.ts:48–58`), `VOID_REASON_MAX_LENGTH` (`apps/web/lib/invoice-voiding.ts:11`), `MAX_MINOR_UNITS` (`apps/web/lib/invoice-payments.ts:7`).

#### Shared dialog height

- **`Modal`** (`packages/ui/src/base/modal.tsx`) takes `open`, `onClose`, `title`, `children` only. It renders inline (no portal). The overlay is `fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4` (`:21`); the panel is `w-full max-w-lg rounded-lg bg-white p-6 shadow-lg …` (`:30`) with no height limit and no overflow rule; the content is `<div className="mt-4">` (`:35`). Content taller than the viewport overflows above and below the centred panel and cannot be scrolled to.
- **`FormDialog`** (`packages/ui/src/base/dialogs/form-dialog.tsx:41–52`) renders `<form>` with the children in `flex flex-col gap-4` and its Cancel/submit row (`mt-6 flex justify-end gap-3`) inside the form. **`ConfirmDialog`** (`confirm-dialog.tsx:54–66`) renders a description `<p>` and its own action row. Both ignore dismissal while busy. Neither takes a `className`.
- **Shared behavior** lives in `useDialogBehavior` (`packages/ui/src/internal/use-dialog-behavior.ts`): dialog stack, initial focus, focus restore, Escape for the topmost dialog only, Tab wrap, backdrop click on the overlay itself.
- **Consumers.** 13 non-test files in `apps/web` render `Modal`, `FormDialog` or `ConfirmDialog`. Most are short. The tall ones are the bookings create form (`apps/web/app/app/bookings/page.tsx:230`), the laundry intake dialog (`apps/web/components/laundry/create-laundry-order-dialog.tsx:237`) and the add-return-delivery dialog (`apps/web/components/laundry/laundry-logistics-leg-dialogs.tsx:332`), whose full leg fieldset has no scroll region. `apps/web/components/billing/invoice-void-dialog.tsx:78` is the only direct `Modal` consumer; it renders its own form, a `role="status"` hint and an action row.
- **The #42 workaround (D8).** The intake dialog wraps its fields in `max-h-[calc(100dvh-14rem)] … overflow-y-auto` (`create-laundry-order-dialog.tsx:251`) and renders its `formError` alert outside that region, next to the buttons (`:333–338`). `apps/web/lib/laundry-list-page.interaction.test.tsx:1255–1289` pins that structure. The 14rem allowance does not include the alert, so a multi-line alert can still push the buttons off-screen.
- **Popups.** Every select and date input in these dialogs is native, drawn by the browser outside the page, so an overflow container cannot clip it. The one inline popup is the customer combobox (`packages/web/src/laundry/laundry-search-combobox.tsx:208`, `absolute … top-full`), used in the intake dialog. Inside a scroll region it extends the scroll area instead of overlaying it.
- **Tooling.** Tailwind v4 (`apps/web/package.json`), CSS-first config in `apps/web/app/globals.css`, which sources `packages/ui` and `packages/web`; `dvh` units are available and already used. There is no `modal.test.tsx` and no browser-automation test suite in the repository; layout has been verified by manual browser checks (#42 plan Task 15).

## 2. Scope

**In scope (normative):**

1. The API's response to a malformed ID, or any other value Postgres rejects with `22P02`, on every REST route and GraphQL field where that error arises (§4).
2. A repository-wide error-reason contract for domain refusals a client must tell apart, and its first use: the invoice-total refusal and the web's generate-invoice classification (§5).
3. The height, scrolling and action-row behavior of `@clensy/ui`'s `Modal`, `FormDialog` and `ConfirmDialog`, and the intake dialog's move off its local cap (§6).
4. The tests each of the above requires (§7).

**Informative:** the delivery recommendation (§8): how to split the work into slices, their order and rough size. It does not decompose tasks; M4 does that per slice.

**Out of scope:**

- Changing any existing error's message, HTTP status or GraphQL `extensions.code`, apart from the `22P02` case in §4.
- Migrating the missing-price regex or `normalizeApiValidationErrors` to error reasons (§10, deferrals 3 and 4).
- Error masking or a GraphQL `formatError`, beyond what §4 needs.
- Portalling or repositioning the customer combobox popup (§10, deferral 5).
- Adding a browser-automation test suite (§10, deferral 6).
- Dialog width, padding, colours or any visual change other than the height cap and the incidental spacing effect of the content area's new layout (§6.2 item 2).
- `DetailDrawer` and `Sheet`, which already scroll.
- The other #42 observations (M10, M12b), its "Notes for M9" (`tenantId` exposure, complete-then-cancel) and its per-task review notes, as #272 states.

## 3. Recommended decisions

The owner confirms or overrides these at the M3 decision.

| # | Decision | Recommended | Main alternative |
| --- | --- | --- | --- |
| R1 | How malformed IDs become client errors | Central mapping of `22P02` (§4) | UUID validation on every ID field and argument |
| R2 | Status for a malformed ID | 400 `BAD_REQUEST` | 404 Not Found |
| R3 | How the web recognises a specific refusal | A `reason` field in the exception body (§5) | A shared message constant in a workspace package |
| R4 | Where reason literals live | Defined in the owning API module, copied into the web with a comment, pinned by tests on both sides | A shared package imported by both |
| R5 | Dialog height | Cap in `Modal`, actions pinned by `FormDialog`/`ConfirmDialog`, intake drops D8 (§6) | Per-dialog scroll regions like D8 |

## 4. Malformed IDs

### 4.1 Terminology

- **Malformed value:** a client-supplied value that Postgres refuses to convert to its column type, reported as SQLSTATE `22P02` (`invalid_text_representation`). In this schema, in practice, a string sent for a `uuid` column that is not a UUID. Enum and integer inputs are already validated by GraphQL types and `class-validator`.
- **Malformed-value error:** the client error the API returns for a malformed value (§4.2).

### 4.2 Contract

1. When resolving a REST request or a GraphQL field raises a TypeORM `QueryFailedError` whose driver error has SQLSTATE `22P02`, and nothing in the request path has already turned it into another exception, that failure is reported as a **malformed-value error**:
   - REST: HTTP 400, body `{ statusCode: 400, error: 'Bad Request', message: 'Invalid ID or value format.' }` (Nest's `BadRequestException` body).
   - GraphQL: every error caused this way has `extensions.code: 'BAD_REQUEST'`, `extensions.originalError` equal to the REST body above, and top-level `message` `'Invalid ID or value format.'`. No `INTERNAL_SERVER_ERROR` caused by a `22P02` remains in the response.
   - This contract fixes the shape of each such error, not how many there are or how much data survives. Those follow GraphQL's null propagation and the schema's nullability, which this spec does not change. In this schema every relation connection, every `nodes` list and every root connection is non-null, so a relation field that fails under one or more parents typically yields one error and `data: null`.
2. The message is fixed. It MUST NOT include the submitted value, the column, the table, the SQL or Postgres's text.
3. The mapping applies wherever the error surfaces: REST controllers, GraphQL root queries and mutations, and GraphQL field resolvers, including nestjs-query relation fields and their `filter` arguments at any depth, for every comparison that raises `22P02` (`eq`, `neq`, `in`, `notIn`, `gt`, `gte`, `lt`, `lte`).
4. Exactly one mechanism does this mapping, registered once for the whole application. Modules MUST NOT add their own `22P02` handling.
5. **Not covered:** the `like`, `notLike`, `iLike` and `notILike` comparisons on `ID` or `uuid` fields. They fail with SQLSTATE `42883` whatever the value, so they are a type error in the generated filter, not a malformed value. They keep today's response (§4.3 invariant 1) and are deferred (§10, deferral 7).

### 4.3 Invariants

1. **Narrow match.** Only `QueryFailedError` with SQLSTATE `22P02` is mapped. Every other database error, and every other non-HTTP error, keeps today's response.
2. **Existing mappings win.** An exception a service already throws, including its `23505` and `23503` mappings, passes through unchanged. The mapping never rewraps an `HttpException`.
3. **No partial writes from the mapping.** The mapping acts only after the error has left the service, so any transaction around the failed query has already rolled back. It MUST NOT retry, swallow or continue a request. Whether earlier writes of the same request survive is unchanged from today: none do when the failing query precedes every write or shares their transaction, which is the case for every entry point §7.1 tests.
4. **Tenant neutrality.** The answer depends only on the value's syntax. It is the same whatever tenant the caller belongs to and whether or not a matching row exists anywhere, so it reveals nothing across tenants (Multi-tenant architecture spec, relied upon).
5. **Well-formed IDs unchanged.** A well-formed UUID that matches no row keeps today's answer (for example 404 `NotFoundException`, or an empty connection). The `@IsString()` convention on ID fields (`create-booking.input.ts:4–13`) stays, and seed and fixture IDs keep working.
6. **Stack traces** follow the stack-trace spec unchanged: a malformed-value error carries one only when that spec allows it.
7. **No branching on the message.** The malformed-value message is for display. Clients MUST NOT compare or pattern-match it; a client that must react to a malformed value reads the 400 status or `extensions.code`.

### 4.4 Rationale

- **Coverage.** A central mapping covers every path at once, including the nestjs-query `filter` inputs, which are generated types that cannot carry decorators, and service-level `In(ids)` lookups. Field-level validation would need about 60 decorators and pipes (5 REST DTO fields, 3 `@Param`s, 31 input fields, 21 `@Args`) and would still leave the filters at 500.
- **No drift.** Every future ID field is covered without anyone remembering to decorate it.
- **Fixture compatibility.** `@IsUUID()`'s default rejects the project's non-v4 fixture IDs; field validation would need a custom loose-UUID decorator. The central mapping uses Postgres's own `uuid` parser, which accepts exactly what the column accepts.
- **400, not 404 (R2).** The request is malformed whatever the data, so 400 is the accurate class, and it matches the existing idempotency-key refusal. A 404 would also make a syntax error look like a missing row.
- **Every `22P02` is a 400.** The schema has 20 enum and 2 `jsonb` columns, so a server-side bug that builds a bad enum or JSON literal would also raise `22P02` and would now read as a client error. Client input reaching those columns is already validated by GraphQL enum types and `class-validator`, so a client-caused `22P02` is in practice a malformed ID. The design accepts the small risk of misclassifying a server bug in exchange for not matching on message text or column names.
- **Fixed message.** Postgres's text echoes client input. A fixed message removes that reflection and gives clients a stable display string. Clients MUST NOT branch on it (§4.3 invariant 7); none needs to today.
- **Batched relation fields.** nestjs-query resolves relation fields through DataLoader batches, but each field's own promise still rejects with the batch's error, so an interceptor on that field sees the `QueryFailedError`.
- **Mechanism.** Interceptors run on field resolvers here (`fieldResolverEnhancers: ['interceptors']`) and exception filters do not, so a global interceptor reaches relation fields without widening the enhancer list. Choosing between that and another single, global mechanism that meets §4.2 item 3 is left to M4.
- **Cost of the alternative.** Explicit validation adds earlier rejection (before any query) and per-field messages. Neither is needed for the observed defect, and both can be added later as defence in depth (§10, deferral 1) without changing this contract.

## 5. Error reasons for domain refusals

### 5.1 Terminology

- **Domain refusal:** an `HttpException` a service throws on purpose for a business rule, such as the invoice-total bound.
- **Error reason:** a stable, machine-readable identifier for one kind of domain refusal. A string in upper snake case, such as `INVOICE_TOTAL_TOO_LARGE`.
- **Reason-bearing refusal:** a domain refusal that carries an error reason.

### 5.2 Contract

1. A reason-bearing refusal's response body is Nest's usual body plus one field: `{ statusCode, error, message, reason }`. The body MUST carry all four fields: `@nestjs/apollo` treats an exception as an HTTP exception only when its body has a `statusCode` (`apollo-base.driver.js:234`, 13.4.4), and Nest uses an object body verbatim, so a body without `statusCode` would surface as `INTERNAL_SERVER_ERROR`. REST returns that body. In GraphQL it reaches the client at `extensions.originalError.reason`, through `@nestjs/apollo`'s existing copy of the body.
2. `statusCode`, `error`, `message`, `extensions.code` and `extensions.status` are exactly what the same refusal without a reason would produce. Adding a reason changes nothing else in the response.
3. A reason is added only where a client needs to tell that refusal apart from others. Other refusals stay as they are.
4. **First reason.** The invoice-total refusal (`apps/api/src/modules/billing/application/services/invoices.service.ts:228–234`) carries `reason: 'INVOICE_TOTAL_TOO_LARGE'`. Its message, its 400 status and its `BAD_REQUEST` code stay as today.
5. **Web classification.** `useGenerateLaundryInvoice` reports `totalTooLarge` when, and only when, an error in the result's `errors` or the thrown error's `graphQLErrors` has `extensions.originalError.reason === 'INVOICE_TOTAL_TOO_LARGE'`. Every other outcome, including an error whose message equals the old text but has no reason, is `generic`. The user-facing copy is unchanged.

### 5.3 Invariants

1. **Stability.** Once shipped, a reason's value is never renamed and never reused for another meaning. Changing a refusal's message, or the amount in it, does not change its reason.
2. **No text matching.** Web code that chooses behavior from a domain refusal reads `reason`, or the HTTP status as `staff-console.ts` does. It MUST NOT compare or pattern-match the message. Displaying the message, as `graphQLErrorMessage` does, is not branching and is unaffected. (The two existing text dependencies are deferred, §10.)
3. **One definition per side.** The API defines each reason once, in the owning module's domain layer (for the first one, `apps/api/src/modules/billing/domain/`). The web defines its copy once, next to its consumer, with a comment naming the API file, as `LOGISTICS_ADDRESS_LIMITS` does.
4. **Backward compatible.** Existing readers of `originalError.message` (`graphQLErrorMessage`, `serviceErrorMessage`, `normalizeApiValidationErrors`) see the same message as before.

### 5.4 Rationale

- **Reason, not shared message (R3).** A shared message constant would keep a human sentence, which may later be reworded or translated, as the contract. A reason separates "what happened" from "how it is worded".
- **Copied literal, not shared package (R4).** `apps/api` has no workspace dependencies, and whether its Nest build can consume a TypeScript-source workspace package is untested. Every API–web value today is a commented copy, and `packages/domain` says to promote only when needed. A reason is append-only by invariant 1, so a copy cannot drift silently once both sides' tests pin it (§7.2). A shared package stays open as a later, separate decision (§10, deferral 2).
- **In the body, not a new GraphQL extension.** `@nestjs/apollo` already copies the exception body to `extensions.originalError`, and the web already reads from there. A top-level `extensions.reason` would need a custom `formatError`, which the stack-trace spec chose not to add.
- **Opt-in.** Giving every one of the API's 144 refusals a reason now would be churn with no reader.

## 6. Shared dialog height

### 6.1 Terminology

- **Panel:** the `role="dialog"` element `Modal` renders.
- **Content area:** the part of the panel below the title, where `Modal` renders its children.
- **Action row:** the Cancel and confirm or submit buttons of `FormDialog` and `ConfirmDialog`.
- **Pinned message:** a dialog-level message, such as a server-error alert, that a `FormDialog` consumer wants shown next to the action row rather than scrolled with the fields.

### 6.2 Contract

1. **Cap.** The panel's height never exceeds the dynamic viewport height minus the overlay's padding. A panel whose content fits keeps its natural height. There is no minimum height and no change of width, padding or position for content that fits.
2. **Modal.** The title stays visible. When the content is taller than the cap allows, the content area scrolls vertically. A direct `Modal` consumer, such as `apps/web/components/billing/invoice-void-dialog.tsx`, gets this with no change of its own; its whole content, including its own buttons, scrolls. `ModalProps` cannot change (§6.3 invariant 5), so `FormDialog` and `ConfirmDialog` build their inner scroll region through layout alone, inside a content area that lets its child shrink. That change of layout may alter margin collapsing at the top or bottom of a direct consumer's content; the §7.3 browser check covers the void dialog for it.
3. **FormDialog.** Its children scroll in a region between the title and the action row. The action row stays visible below that region at every viewport height where the panel can show the title, one line of content and the action row. `FormDialog` gains one optional pinned-message slot, rendered between the scrolling region and the action row, outside the scroll. Without it, `FormDialog` renders as today apart from the cap.
4. **ConfirmDialog.** Its description scrolls if it must, and its action row stays visible, as in item 3. It gains no new slot.
5. **Intake dialog.** `create-laundry-order-dialog.tsx` removes its local cap and scroll region (D8) and renders its `formError` alert through the pinned-message slot. Its fields then scroll in `FormDialog`'s region, and the alert and buttons stay visible together, including a multi-line alert.
6. **No other consumer changes.** The remaining 12 consumer files need no edit. Each becomes scrollable where it overflowed before. Moving another consumer's alert into the pinned-message slot is allowed later but not required.

### 6.3 Invariants

1. **Behavior unchanged.** Dialog stacking, initial focus, focus restore, Escape for the topmost dialog only, Tab wrap, backdrop-click dismissal, and the busy guards of `FormDialog` and `ConfirmDialog` behave as today. The `role`, `aria-modal` and `aria-labelledby` attributes are unchanged.
2. **Focus visibility.** Focus rings of controls inside a scroll region are not clipped, and moving focus to a control inside the region scrolls it into view (the browser default for a focusable element in a scroll container).
3. **Focus order.** The scroll region is not itself focusable: it gets no `tabIndex`, because `useDialogBehavior` collects `[tabindex]:not([tabindex="-1"])` elements (`use-dialog-behavior.ts:10–11`), so a focusable region would change initial focus and Tab order. A region holding no focusable control, such as a long `ConfirmDialog` description, relies on the browser's default keyboard and pointer scrolling. Making such a region keyboard-focusable is not required.
4. **Form semantics.** `FormDialog`'s submit button still submits its form, and Enter in a field still submits, with the pinned-message slot and the action row outside the scroll region.
5. **Public API.** `ModalProps` and `ConfirmDialogProps` are unchanged. `FormDialogProps` changes only by the optional pinned-message prop. No existing prop is removed or changes meaning.
6. **Boundary.** App code keeps using these components through `@clensy/ui` only.

### 6.4 Rationale

- **One shared rule (R5).** Thirteen files inherit the unbounded panel, and at least three are tall enough to put their buttons off-screen on a short viewport. Per-dialog regions like D8 fix one dialog at a time and need a per-dialog height allowance; D8's 14rem already misses the alert.
- **Pinned actions.** A form whose submit button scrolls away is harder to use and to verify. `FormDialog` and `ConfirmDialog` own their action rows, so they can keep them outside the scroll; a direct `Modal` consumer owns its own buttons, so `Modal` can only make its content reachable.
- **Pinned-message slot.** Without it, retiring D8 would move the intake alert into the scrolling fields, where a sighted user at the top of the form might not see it. The slot keeps D8's "alert next to the buttons" behavior with no per-dialog height arithmetic.
- **Dynamic viewport units.** They track mobile browser chrome. The project already uses them, and Tailwind v4 provides them. Where a browser lacks them, the panel falls back to today's unbounded behavior, which is no worse.
- **One shared change, not a shared "size" prop.** Every consumer benefits from the cap. Short dialogs are unaffected because the cap only applies when content overflows.

## 7. Required tests

Each slice MUST show its new tests failing before its change (or after a break run that reverts the change), as the project's M6 practice requires.

### 7.1 Malformed IDs (API)

1. **Unit:** the mapping turns a `QueryFailedError` with SQLSTATE `22P02` into the §4.2 error. It passes through unchanged a `22P02`-free `QueryFailedError` (for example `23505` and `22003`), a plain `Error` and an `HttpException`.
2. **E2E, one case per entry kind**, each asserting the §4.2 error shape and, for a mutation, that no row changed:
   1. a GraphQL mutation `ID` argument;
   2. a GraphQL input-object `ID` field;
   3. a nestjs-query `filter` on `id` with `eq`, and with `in` holding one valid and one malformed value;
   4. a relation connection's `filter` reached through a parent (a field resolver), with at least two parents: at least one error, every error §4.2-shaped, none `INTERNAL_SERVER_ERROR`, and `data` `null` as this schema's non-null connections make it (no assertion of one error per parent);
   5. REST `GET /bookings/:id` with a malformed `:id`, and a REST body ID field.
3. **E2E controls:** a well-formed UUID that matches no row keeps its current answer; an existing `23505` or `23503` mapping still returns its current error; a `like` comparison on `id` keeps today's response (§4.2 item 5).
4. **Message:** at least one case asserts the response contains neither the submitted value nor Postgres's text.

### 7.2 Error reasons (API and web)

1. **API unit:** the invoice-total refusal carries `reason: 'INVOICE_TOTAL_TOO_LARGE'`, status 400 and the unchanged message (`invoices.service.spec.ts`).
2. **API e2e:** extends `logistics-billing.e2e-spec.ts:596–599` to assert `extensions.originalError.reason` alongside the existing code and message.
3. **Web unit** (`use-generate-laundry-invoice.hook.test.tsx`):
   1. a result error and a thrown `graphQLErrors` error with the reason → `totalTooLarge`;
   2. the reason with a different message → `totalTooLarge`;
   3. the old message without the reason → `generic` (proves no text matching);
   4. another reason, no extensions, and a network error → `generic`.
   The test that compares the message constant to a literal is removed with the constant.
4. **Render:** `laundry-invoice-payment.render.test.tsx:232–238` passes `failure: 'totalTooLarge'` as a prop, so it is unaffected and stays unchanged. The hook tests in item 3 carry the reason.

### 7.3 Dialog height (UI and web)

1. **`@clensy/ui` unit** (jsdom cannot measure layout, so these assert structure):
   1. a new `modal.test.tsx`: the panel carries the cap; the title is outside the content area; the content area is the scroll container; the existing roles and labels are present;
   2. `form-dialog.test.tsx`: children are inside the scroll region; the action row and the pinned message are outside it; Enter in a field and the submit button both submit; the existing dismissal and stacking cases pass unchanged;
   3. `confirm-dialog.test.tsx`: the action row is outside the scroll region; existing cases pass unchanged.
2. **Web:** `laundry-list-page.interaction.test.tsx:1255–1289` is updated to the new structure: the fields are inside `FormDialog`'s scroll region, the local cap is gone, and the alert and buttons are outside the region. Every other dialog test in `apps/web` passes unchanged.
3. **Browser check (manual, evidence archived):** at viewport heights 568 px and 720 px, and at 1280 × 800, the intake dialog (staff collection + delivery, with a multi-line server error), the bookings create dialog, the add-return-delivery dialog, the invoice void dialog and one short confirm dialog. Each shows its title and, for `FormDialog`/`ConfirmDialog`, its action row; the content scrolls; a short dialog looks as before. Screenshots go to the slice's evidence archive.

## 8. Delivery recommendation *(informative)*

**Three separate slices, one issue each.** The concerns share no files, touch different packages (`apps/api`; `apps/api` + `apps/web`; `packages/ui` + `apps/web`), need different reviewers' attention and carry independent risk. One combined PR would mix a platform error change with a UI layout change in a single M7.

**Recommended order:**

1. **Dialog height (§6).** The only concern users can hit today: the add-return-delivery and bookings create dialogs can put their buttons off-screen. Rough size: small to medium. About 3 `@clensy/ui` files and their tests, a new `modal.test.tsx`, the intake dialog and its test, plus the manual browser check.
2. **Malformed IDs (§4).** A server error and input reflection, but the web never sends a malformed ID, so only direct API callers see it. Rough size: small to medium. One platform mechanism and its registration, one unit spec, and one new e2e spec with about seven cases.
3. **Error reasons (§5).** Latent: today's fallback is safe. Rough size: small. One API refusal and its domain constant, one web hook, and the tests in §7.2.

The three are independent: any order works, and none needs another to land first.

**Slice-specific completion:** §4 and §5 need the API e2e suite; §6 needs the archived manual browser check of §7.3 item 3. Everything else is the usual M6–M7 gate.

## 9. Relationships

| Document | Relationship |
| --- | --- |
| [GraphQL error stack traces](2026-11-26-graphql-error-stacktrace-design.md) (#236) | **Relied upon.** Stack-trace inclusion is unchanged (§4.3 invariant 6). Its invariant 5 says the other parts of an error response "MUST stay as they are today, whatever the setting"; in context it governs what the `APP_DEBUG` setting may change, and this spec does not make any response depend on that setting, so it does not contradict invariant 5. Its non-goals (no `formatError`, no masking, no change to other parts of an error response) scoped its own change. This spec changes the response only for the `22P02` case (§4) and adds `reason` to opted-in refusals (§5); it needs no `formatError` for either. Its deferred "masking unexpected errors" stays deferred. |
| [Multi-tenant architecture](2026-09-23-multi-tenant-architecture-design.md) | **Relied upon.** The tenant comes from the principal; §4.3 invariant 4 keeps the malformed-value error tenant-neutral. |
| [Laundry collection & return delivery logistics](2026-12-11-laundry-logistics-design.md) (#42) and its plan's deviation D8 | **Constrained.** §6.2 item 5 replaces the intake dialog's local cap with the shared one, keeping D8's purpose (buttons and alert on screen). Nothing else in #42 changes. |
| [Laundry invoices](2026-09-06-laundry-invoices-design.md) and its #42 amendment | **Relied upon.** The invoice-total bound and its message are unchanged; §5.2 item 4 adds a reason to that refusal only. |
| [Bookings](2026-08-22-bookings-design.md) and `create-booking.input.ts`'s `@IsString()` convention | **Relied upon.** The convention stays (§4.3 invariant 5). |
| [`@clensy/ui` boundary](2026-09-16-shadcn-ui-boundary-design.md) | **Relied upon.** App code reaches dialogs only through `@clensy/ui` (§6.3 invariant 6). |

## 10. Deferrals and follow-ons

1. **Explicit UUID validation at boundaries,** as defence in depth on top of §4. It would need a loose-UUID decorator that accepts fixture IDs.
2. **A shared workspace package for API–web constants** (reasons, limits), once the Nest build is shown to consume one.
3. **Missing-price refusal as a reason.** `laundry-service-selection.ts:206` matches API text but degrades to the raw text; moving it to a reason with the ID in a structured field is a separate change.
4. **Structured field errors** instead of parsing `ValidationPipe` constraint strings in `normalizeApiValidationErrors`.
5. **Customer combobox popup** (`laundry-search-combobox.tsx:208`): portal or position it so it overlays the scroll region instead of extending it.
6. **Browser-automation tests** for layout, which the repository does not have; §7.3 item 3 stays manual until then.
7. **`like`-family comparisons on `ID` fields** (§4.2 item 5): either remove them from the generated `ID` filter type or map `42883` from them to a client error. Either needs its own decision.

## 11. Acceptance criteria for this specification

This specification may move from Draft to Accepted when:

1. M3 finds that §1.1 describes the current behavior of all three concerns accurately at `990da7e`, with checkable citations.
2. Each concern has its alternatives and trade-offs evaluated (§3, §4.4, §5.4, §6.4) and one recommended approach stated as a contract with invariants (§4.2–4.3, §5.2–5.3, §6.2–6.3).
3. Affected consumers and the required regression tests are identified (§1.1, §7).
4. Implementation scope is broken down enough for a separate authorization decision per slice (§8).
5. An M4 for any one slice could plan it from its section without inventing normative behavior.
6. The owner records a decision on R1–R5 (§3) in the M3 decision row.
7. Nothing in #272 changes application code, shared components, tests, configuration or dependencies.
