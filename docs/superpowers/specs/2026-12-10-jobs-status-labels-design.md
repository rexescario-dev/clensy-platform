# Translated Statuses on the Jobs Screens — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-11 (revision 3). **Amendment A1: Accepted** — 2026-12-11. |
| Amendment A1 | **Accepted** (M3 (A1) round 1 Accepted; post-decision wording confirmed by M5 (A1) round 2), 2026-12-11, tracking #247, by owner instruction ("fix it all") after M7 round 2. It resolves M7 round 2 findings R2-3 and R2-6. **Delta:** (a) §4.3, §4.5 inv. 1 and §6.1 no longer call the `t`-miss fallback unreachable: an override that sets a status message to `undefined` reaches it, and the label is then the raw value (R2-3); (b) §3 defines an **entry** as an own property of a map, so a status named like an inherited property (`constructor`) takes the no-entry fallback (M7 round 1 N2); (c) new §4.6 brings `BookingDataTable`'s inherited-property case into scope so it degrades to the raw value instead of throwing, as the `BookingDataTable` spec §4.5 already requires (R2-6); (d) §6.1 and new §6.4 add the matching tests; (e) §2's in-scope bullet, §4.5 inv. 7, the Depends-on row's "Constrained (A1)" clause for the `BookingDataTable` spec and the note on #248's invariant 5, §5's "Own entries only (A1)" rationale bullet, and §1.1's qualification of `bookingStatusBadge` follow. **Unchanged:** every other requirement, the owner's pre-M2 decisions, the `jobs` content, both maps and their types, tones, and the out-of-scope list apart from §2's new in-scope bullet. Acceptance criteria 1–5 of §10 are unaffected; criterion 6 is added for A1. The remainder stays **Accepted** throughout. |
| Revision | 3 — 2026-12-11. Applies M3 round 2 non-blocking findings R2-1 to R2-3, by owner decision. Revision 2 (2026-12-11, commit `a277aa7`, SHA-256 `604dfe552305379301f624f42543d40dbc084100bb7dd6a0e93d7c9a17437c61`) applied M3 round 1 non-blocking findings R1-1 to R1-3, by owner decision, and was the subject of M3 round 2. Revision 1 (2026-12-10, SHA-256 `08029b51da45781f0566ad43d63bb0febef1c85cac21ac07513e5c067edc7094`, uncommitted) was the subject of M3 round 1. |
| Date | 2026-12-10 |
| Document kind | Architecture RFC (web presentation contract) |
| Tracking issue | [#247](https://github.com/rexescario-dev/clensy-platform/issues/247): fix(web): jobs screens display raw status enum values. Found while following up [#233](https://github.com/rexescario-dev/clensy-platform/issues/233). |
| Depends on (Accepted) | [Jobs and checklists](2026-08-27-jobs-checklists-design.md). **Constrained:** it defines the `/app/jobs` list and drawer. This spec fixes how their job status and booking status values are presented. The `JobStatus` enum, its three values, job transitions and the API are unchanged. [Translated Booking Statuses in the Booking Edit Form](2026-12-08-booking-edit-status-labels-design.md) (#248). **Relied upon and preserved:** `BOOKING_STATUS_LABEL_KEYS` is the only status → `bookings` key map in production source (its §4.4 invariant 3). This spec adds a third consumer of that map and adds no second map. (A1) #248's §4.2 and invariant 5 ("`BookingDataTable`'s rendered output MUST be unchanged") are scoped to #248's own refactor; for a status that names an inherited property, which threw before and so had no rendered output, §4.5 inv. 7 and §4.6 here govern. [`BookingDataTable` sorting and pagination](2026-09-21-booking-datatable-sorting-pagination-design.md). **Constrained (A1):** §4.6 makes `bookingStatusBadge` honour that spec's §4.5 unknown-status fallback for statuses that name inherited properties; nothing else in it changes. **Relied upon:** the bookings list shows a booking status's `bookings` label and degrades to the raw string when the status is unknown or `t` misses (§4.5 there). The jobs drawer copies that behavior so both screens show the same text. [Web i18n Architecture](2026-09-13-web-i18n-architecture-design.md). **Relied upon:** user-facing copy comes from `@clensy/web` messages, one file per namespace. [Single-App i18n Provider](2026-10-02-single-app-i18n-provider-design.md). **Relied upon:** `/app/*` pages read messages through `useClensyTranslations`, under the one app provider, and `APP_I18N_OVERRIDES` is a `DeepPartial<ClensyMessages>`. [`@clensy/web` and the login form](2026-09-19-clensy-web-login-form-design.md). **Relied upon:** `src/index.ts` is the package's public export surface. |
| Followed by | None. |
| Pre-M2 decision | Owner, 2026-12-10 (brainstorm). **Messages: a new `jobs` namespace and a typed map.** `@clensy/web` gains a `jobs` message namespace with `status.pending`, `status.inProgress` and `status.completed`, and exports a typed `JOB_STATUS_LABEL_KEYS` map, the same pattern #248 used for `BOOKING_STATUS_LABEL_KEYS`. Rejected: `jobs` keys equal to the enum values with `` t(`status.${status}`) `` at the call site (the laundry pattern; nothing checks that the key exists), and a `jobStatus` group inside the `bookings` namespace (job copy in the bookings catalog). **Scope: the three status values only.** The English labels are "Pending", "In Progress" and "Completed". The list's "Status" column header, the drawer's "Job status" and "Booking status" labels, and all other jobs-page text stay hardcoded. The owner noted that #248's widening to its Status label does not set a precedent here; a full jobs-page i18n pass is a separate slice. |
| M3 history | **Round 1: Accepted, no design blockers**, 2026-12-11, on revision 1 (SHA-256 above, against `main` at `ddbf99e`). The reviewer was a fresh agent that did not author the spec. It worked read-only and checked every §1.1 citation, the §4.2 type with tsc 5.9.3 `--strict` (it rejects a swapped, missing, extra or wrong-case key), the effect of a new namespace on overrides, deep merge and the tenant layer (none), and that §6 is achievable and non-vacuous. It raised four non-blocking findings. **R1-1:** §1.1 cited `apps/api/src/schema.gql`, which is generated and gitignored, so it is not in `ddbf99e`. **R1-2:** invariant 1's wording read as a negated MUST. **R1-3:** §4.3/§4.4 require the raw-value fallback for an unknown status, but §6 did not test it, and a naive `t(JOB_STATUS_LABEL_KEYS[status])` would pass `undefined` to `t`, whose `path.split` throws (`packages/web/src/i18n/use-clensy-translations.ts:20–21`). **R1-4 (info):** the Web i18n Architecture citation; not applied, consistent with #248 R1-7 and #233. By owner decision, 2026-12-11, revision 2 applies R1-1 to R1-3. **Round 2: Accepted, no design blockers**, 2026-12-11, on revision 2 (commit `a277aa7`, SHA-256 above). The reviewer was a second fresh agent that did not author the spec or do round 1. It worked read-only, confirmed that R1-1 to R1-3 were applied correctly, re-checked every §1.1 citation at `ddbf99e`, the §4.2 type with tsc `--strict`, and the dependency relationships, and found no inconsistency introduced by revision 2. It raised three non-blocking findings. **R2-1:** invariant 1 forbids a raw value for a mapped value, while §4.3/§4.4 show the raw value on a `t` miss; the two formally collide in that edge case, which §4.3 already calls unreachable. **R2-2:** the §6.1 unknown-status case proves only the no-entry fallback, not the `t`-miss branch. **R2-3:** the `t` throw is at `use-clensy-translations.ts:21`, not `:20`. By owner decision, 2026-12-11, revision 3 applies R2-1 to R2-3. R1-4 stays unapplied, deliberately, consistent with #248 R1-7 and #233. |
| M3 decision | **Accepted** — 2026-12-11, by the owner. The owner accepted revision 2 in principle on M3 round 2's outcome and authorized the revision 3 wording cleanup (R2-1 to R2-3), which changes no design. This decision covers revision 3 as committed with this row. Revision 3 has not had a further independent review. This decision authorizes M4 planning only. M6 needs M5 acceptance first. |
| M3 history (A1) | **Round 1 on Amendment A1: Accepted, no design blockers**, 2026-12-11, on the A1 draft (SHA-256 `8941753ff585def1583d367528a2fcf6f79c488ed424d849f8d2542c53396237`, against `782e6a5`). The reviewer was a fresh agent that authored none of the spec, plan, amendment or code and did no earlier review. It confirmed in a throwaway copy that `bookingStatusBadge` throws `TypeError: path.split is not a function` for `constructor`, that `deepMerge` copies `undefined` leaves, and that §4.6 restates the `BookingDataTable` spec §4.5 fallback without new semantics. Findings, all non-blocking or optional: **N1** the delta omitted the Depends-on clause and the §5 bullet; **N2** the invariant 1 "only" was too narrow (a `status` group or namespace set to `undefined` also reaches the `t`-miss branch); **N3** §1.1's `bookingStatusBadge` bullet was false for inherited-property names under the new meaning of "entry"; **N4 (optional)** note that #248's "unchanged output" invariant is scoped to #248; **O1 (optional)** §6.1's "override case MUST fail on `main`" was ambiguous. All five applied after the decision, by owner instruction ("fix it all"), as wording only: no requirement, behavior or test changes. The M5 round 2 reviewer is asked to confirm that. |

---

## 1. Primary question and thesis

**Question:** How should the `/app/jobs` list and drawer present a job's status and its booking's status?

**Thesis:** Each job status is shown as `t(JOB_STATUS_LABEL_KEYS[status])` from a new `jobs` namespace, in both the list badge and the drawer badge. The drawer's booking status is shown as `t(BOOKING_STATUS_LABEL_KEYS[status])` from the existing `bookings` namespace, the same key and the same fallback the bookings list uses. Badge tones, the data and every other piece of jobs-page text are unchanged.

### 1.1 Background (state on `main` at `ddbf99e`)

- `apps/web/app/app/jobs/page.tsx` does not call `useClensyTranslations` and imports nothing from `@clensy/web`.
- **D1, list.** The Status column (`page.tsx:144–149`) renders `<StatusBadge label={row.status} tone={jobStatusTone(row.status)} />` (`:147`). Users see `PENDING`, `IN_PROGRESS`, `COMPLETED`.
- **D2, drawer job status.** The "Job status" row (`page.tsx:334–337`) renders `<StatusBadge label={job.status} tone={jobStatusTone(job.status)} />` (`:336`).
- **D3, drawer booking status.** The "Booking status" row (`page.tsx:328–329`) renders `<dd className="text-slate-900">{job.booking.status}</dd>`. Users see `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`.
- `jobStatusTone` (`page.tsx:62–66`) maps `COMPLETED` → `success`, `IN_PROGRESS` → `warning`, anything else → `neutral`.
- The page's local `JobRow` type (`page.tsx:36–51`) declares `status: JobStatus` (from `@clensy/client`) and `booking.status: string`. The generated `JobsQuery` and `JobQuery` types give `booking.status` as `BookingStatus` (`packages/client/src/generated/graphql.ts:893`, `:900`).
- `JobStatus` is `PENDING | IN_PROGRESS | COMPLETED` (`apps/api/src/modules/jobs/domain/job-status.ts:1–5`).
- `@clensy/web` has five namespaces, `auth`, `bookings`, `laundry`, `roles` and `staff`, assembled by `getDefaultMessages()` (`packages/web/src/i18n/messages.ts:13`). `ClensyMessages` is its return type. There are no job messages.
- `@clensy/web` does not depend on `@clensy/client` (`packages/web/package.json`). It declares its own `BookingStatus` (`packages/web/src/bookings/booking-data-table.tsx:8`), structurally identical to the generated one.
- `BOOKING_STATUS_LABEL_KEYS` (`packages/web/src/bookings/booking-status-labels.ts:7–12`) is exported from `src/index.ts:6`. Its mapped type rejects a swapped key, and `booking-status-labels.test.ts:9–13` pins that with `@ts-expect-error`.
- `bookingStatusBadge` (`booking-data-table.tsx:228–234`) shows the raw status when the status has no entry (except a status that names an inherited property, which throws; see §4.6, A1), or when `t` misses (`t` returns the key itself on a miss, `packages/web/src/i18n/use-clensy-translations.ts:14–17`).
- **No jobs page test exists.** No test under `apps/web/lib/` renders `/app/jobs`. The bookings page tests (`bookings-edit-status.render.test.tsx` and others) show the pattern: render the real page, mock `next/navigation` and `@clensy/client`, use the real `@clensy/web`.

## 2. Scope

### In scope (normative)

- A new `jobs` message namespace in `@clensy/web`, holding the three job status labels (§4.1).
- A new public export, `JOB_STATUS_LABEL_KEYS`, and a `JobStatus` type from `@clensy/web` (§4.2).
- The jobs list's Status badge label (D1) and the drawer's Job status badge label (D2) (§4.3).
- The drawer's Booking status text (D3) (§4.4).
- (A1) `BookingDataTable`'s no-entry check for statuses that name inherited properties (§4.6).
- Tests (§6).

### Out of scope (normative)

- The list's "Status" column header, the drawer's "Job status" and "Booking status" labels, and every other jobs-page string (column headers, "Unassigned", button text, error messages, the drawer title, and so on). They stay hardcoded English.
- Badge tones and `jobStatusTone`.
- Presenting the booking status as a badge. D3 stays plain text in its `<dd>`.
- The `bookings` namespace and `BOOKING_STATUS_LABEL_KEYS`. No key is added, renamed or reworded.
- The `JobStatus` and `BookingStatus` enums, job transitions, queries and the API.
- Locales other than English.

## 3. Terminology

- **Jobs list:** the `DataTable` on `/app/jobs`.
- **Jobs drawer:** the `DetailDrawer` on `/app/jobs?detail=<id>`.
- **Job status label key:** the `jobs` message key for a job status, for example `status.inProgress` for `IN_PROGRESS`.
- **`JOB_STATUS_LABEL_KEYS`:** the exported job status → job status label key lookup.
- **Raw value:** the enum value string as the API returns it, for example `IN_PROGRESS`.
- **Entry (A1):** an **own** property of a status map. An inherited property, such as `constructor` or `toString`, is not an entry, so a status with that name has no entry.

## 4. Design

### 4.1 `jobs` namespace

`@clensy/web` MUST add a `jobs` namespace, in its own file under `packages/web/src/i18n/messages/en/`, registered in `getDefaultMessages()` so that `ClensyMessages` gains a `jobs` key. Its English content is exactly:

```ts
export const jobs = {
  status: {
    completed: 'Completed',
    inProgress: 'In Progress',
    pending: 'Pending',
  },
};
```

The namespace holds only these three messages in this slice. A later jobs-page i18n pass adds to it.

### 4.2 `JOB_STATUS_LABEL_KEYS` and `JobStatus`

`@clensy/web` MUST export, from `src/index.ts`:

```ts
export type JobStatus = 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';

export const JOB_STATUS_LABEL_KEYS: {
  readonly [S in JobStatus]: S extends 'IN_PROGRESS' ? 'status.inProgress' : `status.${Lowercase<S>}`;
};
// { COMPLETED: 'status.completed', IN_PROGRESS: 'status.inProgress', PENDING: 'status.pending' }
```

The mapped type makes the map total over `JobStatus`, and each member's value type names only its own key, so `COMPLETED: 'status.pending'` does not compile. A `Record<JobStatus, …>` type MUST NOT be used, for the reason #248's M3 R1-1 gave. The conditional member type is needed because `IN_PROGRESS`'s key is camel case, which `Lowercase` cannot produce. `JobStatus` is declared in `@clensy/web` because the package does not depend on `@clensy/client`; it is structurally identical to the generated `JobStatus`. The module, under `packages/web/src/jobs/`, is M4's choice.

### 4.3 Job status in the list and the drawer (D1, D2)

The jobs page MUST read `jobs` messages through `useClensyTranslations('jobs')` and present a job status as its **job status label**:

- for a value with an entry in `JOB_STATUS_LABEL_KEYS`, the label is `t(JOB_STATUS_LABEL_KEYS[status])`;
- for a value with no entry, or when `t` misses, the label is the raw value.

The list's `StatusBadge` and the drawer's `StatusBadge` MUST both take the job status label as `label`. Their `tone` stays `jobStatusTone(status)`, computed from the raw value.

| Job status | Label (en) | Tone |
| --- | --- | --- |
| `PENDING` | Pending | neutral |
| `IN_PROGRESS` | In Progress | warning |
| `COMPLETED` | Completed | success |

The fallback keeps a status the web does not yet know (an enum value added to the API first) readable, the same way `BookingDataTable` does. With today's enum and the default catalog, the `t`-miss branch is not reached: the map is total and §6.2 proves each key is defined. (A1) An override can still reach it: `deepMerge` copies an `undefined` leaf, so an override that sets a status message, its `status` group or its namespace to `undefined` makes `t` miss for a mapped status. The label is then the raw value, never the message key.

The list's DataTable and the drawer are separate components. Each calls `useClensyTranslations('jobs')` itself, or receives the resolved labels; where the lookup lives is M4's choice, provided one function or expression resolves the label for both D1 and D2.

### 4.4 Booking status in the drawer (D3)

The drawer's Booking status `<dd>` MUST show the **booking status label**, resolved through `useClensyTranslations('bookings')` exactly as `bookingStatusBadge` resolves its label:

- for a value with an entry in `BOOKING_STATUS_LABEL_KEYS`, the text is `t(BOOKING_STATUS_LABEL_KEYS[status])`;
- for a value with no entry, or when `t` misses, the text is the raw value.

| Booking status | Text (en) |
| --- | --- |
| `PENDING` | Pending |
| `CONFIRMED` | Confirmed |
| `CANCELLED` | Cancelled |
| `COMPLETED` | Completed |

The `<dd>` element and its class are unchanged. Typing `JobRow.booking.status` as `BookingStatus` rather than `string` is M4's choice; the fallback MUST hold either way.

### 4.5 Invariants

1. Provided every mapped key resolves to a string in the merged catalog, the jobs list and the jobs drawer MUST NOT show a raw `JobStatus` or `BookingStatus` value for a value that has an entry in its map. (A1) The proviso fails when an override sets a status message, its `status` group or its whole namespace to `undefined` (`DeepPartial` allows each, and `deepMerge` copies the `undefined`); the `t`-miss fallback then shows the raw value, never the key (§4.3).
2. `JOB_STATUS_LABEL_KEYS` MUST be the only job status → message key map in production source (tests excluded).
3. `BOOKING_STATUS_LABEL_KEYS` stays the only booking status → message key map in production source. The jobs page MUST NOT declare its own. A `bookings.status.*` message change or `APP_I18N_OVERRIDES` override therefore reaches the bookings list, the booking edit form and the jobs drawer alike.
4. Badge tones MUST be unchanged for every job status.
5. The `bookings`, `auth`, `laundry`, `roles` and `staff` namespaces MUST be unchanged.
6. No other jobs-page text changes. In particular the "Status", "Job status" and "Booking status" labels stay hardcoded English.
7. (A1) `BookingDataTable`'s rendered output MUST be unchanged for every status except one that names an inherited property, which now renders as §4.6 states instead of throwing.

### 4.6 `BookingDataTable` inherited-property statuses (A1)

`bookingStatusBadge` (`packages/web/src/bookings/booking-data-table.tsx:228–234` at `ddbf99e`) treats a status as known when `BOOKING_STATUS_VARIANT[status]` is truthy. For a status that names an inherited property, such as `constructor`, that lookup returns an inherited function, so the status passes the check and its "label key" (also an inherited function) reaches `t`, which throws (`use-clensy-translations.ts:20–21`). The table then fails to render, contrary to the `BookingDataTable` spec §4.5.

`bookingStatusBadge` MUST treat a status as known only when the variant map has an **entry** (§3) for it. Any other status renders as that spec's §4.5 unknown-status fallback already states: `variant: 'outline'` and the raw status as the label. The four `BookingStatus` values, their variants and labels, other unknown statuses, and the `t`-miss fallback are unchanged.

## 5. Rationale

- **A `jobs` namespace (owner decision).** Job statuses are job copy. A namespace per screen family matches the catalog's existing layout and gives the later jobs-page i18n pass a home. Putting them under `bookings` would make the bookings catalog hold another domain's copy.
- **A typed map, not enum-valued keys (owner decision).** `useClensyTranslations` returns an untyped `t(key: string)`, so `` t(`status.${status}`) `` compiles for any key. The typed map, with §6.2's catalog check, makes a missing or swapped key a test or compile failure. It also matches `BOOKING_STATUS_LABEL_KEYS`, so both status maps read the same way.
- **"In Progress" (owner decision).** The owner gave the English labels. Title case for the two-word label is the owner's choice and is recorded as is.
- **Reuse `BOOKING_STATUS_LABEL_KEYS`.** The issue requires the drawer to show the bookings list's label. Reusing the map and copying its fallback guarantees it, and keeps #248's single-map invariant.
- **Own entries only (A1).** A status is API data, so a value like `constructor` is possible in principle and must not crash a screen. Checking own properties is the narrowest fix and matches the repository's existing idiom (`apps/web/lib/account-identity.ts:25`). Fixing the bookings table in this slice keeps the jobs drawer and the bookings list consistent, as §4.4 requires, and the owner chose it over a follow-up issue.
- **Raw-value fallback.** Both new call sites read API data whose enum can grow before the web does. The bookings list already degrades to the raw value; doing the same here keeps the two screens consistent and never shows a message key.
- **Values only (owner decision).** The issue asks for the values. Moving labels would start the jobs-page i18n pass inside a status fix.

## 6. Verification contract

1. **Jobs page test (new, in `apps/web/lib/`).** It renders the real `/app/jobs` page, with the real `useClensyTranslations`, `JOB_STATUS_LABEL_KEYS` and `BOOKING_STATUS_LABEL_KEYS` (no provider, so `@clensy/web`'s default English applies). It mocks `next/navigation` and `@clensy/client`. It MUST assert that:
   - **list:** with one job per `JobStatus`, the Status column's badges read "Pending", "In Progress" and "Completed", and no list cell's text equals a raw `JobStatus` value;
   - **drawer, job status:** with the drawer open on an `IN_PROGRESS` job, the Job status badge reads "In Progress" and not `IN_PROGRESS`;
   - **drawer, booking status:** with that job's booking `CONFIRMED`, the Booking status `<dd>` reads "Confirmed" and not `CONFIRMED`;
   - **tones:** the list badges keep their tones: `PENDING` neutral, `IN_PROGRESS` warning, `COMPLETED` success. No existing test observes a `StatusBadge` tone. The test reads it from the badge's tone class (`TONE_CLASSES`, `packages/ui/src/base/status-badge.tsx:8–13`), for example `bg-amber-100` for warning.

   One further case renders the page under `ClensyI18nProvider` with `overrides: { jobs: { status: { inProgress: <X> } }, bookings: { status: { confirmed: <Y> } } }`, and asserts that the drawer's Job status reads X and its Booking status reads Y. This proves that the labels come from the `jobs` namespace and from the shared `bookings` key (invariant 3).

   One further case renders the drawer for a job whose status is a value with no entry in `JOB_STATUS_LABEL_KEYS` (for example `ON_HOLD`), and whose booking's status is a value with no entry in `BOOKING_STATUS_LABEL_KEYS` (for example `RESCHEDULED`). It also renders the list with that job. It asserts that the page renders without throwing, that the list's Status badge and the drawer's Job status badge read the raw job status, and that the drawer's Booking status reads the raw booking status. This proves the §4.3 and §4.4 no-entry fallback. A lookup that passes an undefined key to `t` throws (`packages/web/src/i18n/use-clensy-translations.ts:20–21`), so this case fails if the no-entry fallback is missing. This case passes on `main`, which shows raw values for every status; it is a guard against regression, not a failing-first check.

   (A1) Two further cases: (i) a job status `constructor` and booking status `toString` render as their raw values in the list and the drawer, without throwing; this fails on the helper that only checked for an `undefined` lookup; (ii) under `ClensyI18nProvider` with `overrides: { jobs: { status: { inProgress: undefined } }, bookings: { status: { confirmed: undefined } } }`, the drawer's Job status reads `IN_PROGRESS`, its Booking status reads `CONFIRMED`, and the list's badges read "Pending", `IN_PROGRESS`, "Completed". Case (ii) pins the `t`-miss branch; it is a characterization test, with a break run in which the helper returns the key on a miss.

   The raw-value negative checks and the X/Y override case MUST fail on `main` (`ddbf99e`), so they are not vacuous. The (A1) undefined-override case (ii) passes on `main` and is a characterization test.
2. **Export test (new, in `packages/web`).** It imports from the package entry and asserts that `JOB_STATUS_LABEL_KEYS` equals the §4.2 map, and that for every `JobStatus` the key resolves to a string in `getDefaultMessages().jobs`. A `@ts-expect-error` line assigns a map with a swapped key, as `booking-status-labels.test.ts` does, so a `Record` type would fail the type check.
3. **Unchanged.** Existing `@clensy/web` and `apps/web` tests pass. A test that asserts the exact namespace set of `getDefaultMessages()` or `ClensyMessages`, if any, is updated only to add `jobs`.

4. **(A1) Table test (new case, in `packages/web/src/bookings/booking-data-table.test.tsx`).** A booking whose status is `constructor` renders without throwing, with an outline badge (the same variant as the existing unknown-status case) and the raw text `constructor`. It MUST fail on the table as it stands at `ddbf99e`. The existing status and unknown-status tests pass unchanged.

## 7. Worked example

Opening `/app/jobs?detail=<id>` for an `IN_PROGRESS` job whose booking is `CONFIRMED`:

- before: list Status badge `IN_PROGRESS` (warning); drawer "Booking status" `CONFIRMED`; drawer "Job status" badge `IN_PROGRESS` (warning).
- after: list Status badge `In Progress` (warning); drawer "Booking status" `Confirmed`; drawer "Job status" badge `In Progress` (warning). The labels "Status", "Booking status" and "Job status" are unchanged.

## 8. Non-goals

- Making the jobs list or the jobs drawer fully localizable.
- Changing job or booking statuses, transitions, queries or the API.
- Exporting a job status list, or job badge tones, from `@clensy/web`.
- Showing the booking status as a badge.
- Adding test dependencies or a browser/end-to-end check.

## 9. Follow-ons (explicit deferrals)

- **Jobs page labels.** Move the remaining hardcoded jobs-page text ("Status", "Job status", "Booking status", the other column headers and drawer labels, "Unassigned", button text, error messages) onto the `jobs` namespace. Not created by this spec.

## 10. Acceptance criteria (for this specification)

This specification may move from Draft to Accepted when Design Review (M3) confirms that:

1. It records the owner's pre-M2 decisions, including the English labels and the scope exclusions, faithfully.
2. §4 fixes the namespace, the export, the job status presentation and the booking status presentation with no semantics left for M4 to invent.
3. §1.1's background matches `main` at `ddbf99e`.
4. The dependencies are cited with honest relationships, and the spec contradicts none of them, in particular #248's single-map invariant.
5. §6 satisfies issue #247's acceptance criteria and is specific enough for M4 to plan the tests.
6. (A1) Amendment A1 states its delta exactly, is consistent with the unchanged remainder and with the `BookingDataTable` spec §4.5, and §4.6 and §6.4 leave M4 no semantics to invent.
