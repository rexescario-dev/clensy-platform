# Translated Booking Statuses in the Booking Edit Form — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 2) |
| Revision | 2 — 2026-12-08. M3 round 1 return: blocking finding R1-1 (the §4.1 type), and non-blocking R1-2 to R1-6. Revision 1 was the subject of M3 round 1. |
| Date | 2026-12-08 |
| Document kind | Architecture RFC (web presentation contract) |
| Tracking issue | [#248](https://github.com/rexescario-dev/clensy-platform/issues/248): fix(web): bookings edit dialog displays raw booking statuses. Found while following up [#233](https://github.com/rexescario-dev/clensy-platform/issues/233). |
| Depends on (Accepted) | [Bookings](2026-08-22-bookings-design.md) (#5). **Constrained:** its §4.6 booking drawer has an inline edit form with a `status` select. This spec fixes how that select's label and option text are presented. The `BookingStatus` enum, its four values, its transition-free update semantics, and the submitted `updateBooking` input are unchanged. [`BookingDataTable` sorting and pagination](2026-09-21-booking-datatable-sorting-pagination-design.md). **Relied upon and preserved:** status labels come from `useClensyTranslations('bookings')`, the badge variant is a separate lookup, and an unrecognized status degrades to the raw string (§4.5 there). This spec moves the status→key half of the table's lookup into a shared export without changing what the table renders. [Web i18n Architecture](2026-09-13-web-i18n-architecture-design.md). **Relied upon:** user-facing copy comes from `@clensy/web` messages. [Single-App i18n Provider](2026-10-02-single-app-i18n-provider-design.md). **Relied upon:** `/app/*` pages read messages through `useClensyTranslations`, under the one app provider. [`@clensy/web` and the login form](2026-09-19-clensy-web-login-form-design.md). **Relied upon:** `src/index.ts` is the package's public export surface. |
| Followed by | None. |
| Pre-M2 decision | Owner, 2026-12-08 (brainstorm). **Mapping: shared export.** `@clensy/web` exports one status→label-key lookup, and both `BookingDataTable` and the edit form use it. Rejected: a second, local map in `apps/web` (two maps to keep in sync), and `` t(`status.${status.toLowerCase()}`) `` at the call site (no check that the key exists). **Scope: option text and the Status label.** The form's "Status" label is also translated, through the existing `bookings.columns.status` message. This widens the slice beyond the issue's text, by owner decision. No other label in the drawer changes. |
| M3 history | **Round 1 — Returned for revision**, 2026-12-08, on revision 1. The reviewer was a fresh agent, on the most capable model, that did not author the spec. It reviewed against `main` at `b10c728` and verified the §1.1 citations, the type compatibility of `@clensy/client`'s and `@clensy/web`'s `BookingStatus`, that invariant 3 holds today, and that §6 is achievable and non-vacuous. **R1-1 (blocking):** `` Record<BookingStatus, `status.${Lowercase<BookingStatus>}`> `` lets `CANCELLED: 'status.pending'` compile (checked with tsc 5.9.3 `--strict`), so §4.1's claim that the type ties each key to its status was false; a mapped type rejects the swap (TS2322). **R1-2:** the label assertion and the override claim in invariant 3 pass on `main`, so they need an override case. **R1-3:** scope invariant 3 to production source. **R1-4:** three line citations. **R1-5:** state the form's `t`-miss behavior. **R1-6:** name the test directory. **R1-7 (info):** optional citation wording for the Web i18n Architecture dependency; not applied, as in #233. Revision 2 applies R1-1 (the preferred mapped type) and R1-2 to R1-6. The author checked the R1-1 correction with the repository's TypeScript 5.9.3 (`tsc --strict --noEmit`): the mapped type rejects `CANCELLED: 'status.pending'` with TS2322 and accepts the correct map. Revision 2 has **not** had another independent M3 review. |
| M3 decision | **Accepted** — 2026-12-08, by the owner, on revision 2 at commit `b1ed5a0` (SHA-256 `c69330c20d985a74056ff733825123218e9665a96007acd5fc86f9dad4c33cbe`; that value is from before this row was filled in). The owner found that R1-1 and the applied non-blocking findings are adequately addressed, accepted the author's TypeScript check of the mapped type, and declined a second independent M3 review. R1-7 stays intentionally unapplied, consistent with #233. This decision authorizes M4 planning only. M6 needs M5 acceptance first. |

---

## 1. Primary question and thesis

**Question:** How should the booking drawer's edit form present the Status field?

**Thesis:** The field label is `t('columns.status')` and each option's text is `t(BOOKING_STATUS_LABEL_KEYS[status])`, both from the `bookings` namespace. `BOOKING_STATUS_LABEL_KEYS` is a new `@clensy/web` export, and it is the only status→key map: `BookingDataTable` reads its keys from it too. Option values, the submitted data and the message catalog are unchanged.

### 1.1 Background (state on `main` at `b10c728`)

- `apps/web/app/app/bookings/page.tsx:40` declares `BOOKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']`.
- The edit form's status select (`page.tsx:520–537`) has a hardcoded `Status` label (`:521–523`) and renders each option as `<option key={status} value={status}>{status}</option>` (`:531–535`). Users see `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`.
- The page does not call `useClensyTranslations` anywhere today.
- The English catalog (`packages/web/src/i18n/messages/en/bookings.ts`) has `columns.status: 'Status'` and `status.{pending,confirmed,cancelled,completed}` → "Pending", "Confirmed", "Cancelled", "Completed". The status keys are lowercase, unlike the laundry catalog, whose keys equal the enum values. So a status needs a mapping to its key.
- `packages/web/src/bookings/booking-data-table.tsx:152–157` holds that mapping today, privately: `BOOKING_STATUS_CONFIG: Record<BookingStatus, { variant, labelKey }>`. `bookingStatusBadge` (`:231–236`) falls back to the raw status when the status is unknown or when `t` misses (`t` returns the key itself on a miss, `packages/web/src/i18n/use-clensy-translations.ts:14–17`).
- `@clensy/web` exports its own `BookingStatus` (`booking-data-table.tsx:7`), structurally identical to `@clensy/client`'s generated `BookingStatus`.
- **Existing page test.** `apps/web/lib/bookings-delete.interaction.test.tsx` renders the real page with the drawer open (booking `status: 'CONFIRMED'`). It mocks `@clensy/web` as `{ BookingDataTable: () => null }` (:44). Once the page imports more from `@clensy/web`, that mock no longer supplies everything the page imports (informative for M4).
- **Existing table test.** `packages/web/src/bookings/booking-data-table.test.tsx:190–214` asserts each status's translated badge label and the unknown-status fallback.

## 2. Scope

### In scope (normative)

- A new public export, `BOOKING_STATUS_LABEL_KEYS`, from `@clensy/web` (§4.1).
- `BookingDataTable` reads status label keys from it. Its rendered output is unchanged (§4.2).
- The edit form's Status label and option text (§4.3).
- Tests (§6).

### Out of scope (normative)

- Every other drawer and form label ("Scheduled at", "Team", "Unassigned", button text, and so on), and the create dialog. They stay as they are.
- Message catalog changes. No key is added, renamed or reworded.
- Option values, option order, `BOOKING_STATUSES`, the submitted `updateBooking` input, and the `BookingStatus` enum and API.
- The table's badge variants and unknown-status fallback, beyond reading the key from the shared export.
- Locales other than English.

## 3. Terminology

- **Edit form:** the inline `<form>` inside the `/app/bookings?detail=<id>` drawer.
- **Status label key:** the `bookings` message key for a status, for example `status.pending` for `PENDING`.
- **`BOOKING_STATUS_LABEL_KEYS`:** the shared, exported status → status label key lookup.

## 4. Design

### 4.1 Shared export

`@clensy/web` MUST export, from `src/index.ts`:

```ts
export const BOOKING_STATUS_LABEL_KEYS: { readonly [S in BookingStatus]: `status.${Lowercase<S>}` };
// { CANCELLED: 'status.cancelled', COMPLETED: 'status.completed',
//   CONFIRMED: 'status.confirmed', PENDING: 'status.pending' }
```

The mapped type makes the map total over the enum, and its per-member value type ties each key to its own status's name: `CANCELLED: 'status.pending'` does not compile. A `Record<BookingStatus, …>` type MUST NOT be used instead, because its single value type would accept a swapped key (M3 R1-1). The module it lives in, under `packages/web/src/bookings/`, is M4's choice.

### 4.2 `BookingDataTable`

`BookingDataTable` MUST take each status's label key from `BOOKING_STATUS_LABEL_KEYS`, not from a key it declares itself. The badge variant stays a local lookup. The unknown-status and `t`-miss fallbacks to the raw status are unchanged. For every input, the table renders the same output as before.

### 4.3 Edit form

The edit form's drawer component calls `useClensyTranslations('bookings')`. Then:

- the `<label htmlFor="edit-status">` text MUST be `t('columns.status')`;
- for each `status` in `BOOKING_STATUSES`, the option MUST be `<option key={status} value={status}>{t(BOOKING_STATUS_LABEL_KEYS[status])}</option>`.

| Option `value` | Option text (en) |
| --- | --- |
| `PENDING` | Pending |
| `CONFIRMED` | Confirmed |
| `CANCELLED` | Cancelled |
| `COMPLETED` | Completed |

The label's English text stays "Status". The select's `id`, `name`, `value` binding and `onChange` are unchanged.

The form has no raw-status fallback, unlike the table. A `t` miss is unreachable: the map is total, every key is defined in the default catalog (§6.2), and overrides are deep-merged onto it.

### 4.4 Invariants

1. The edit form MUST NOT show a raw `BookingStatus` value as option text.
2. Option values MUST remain the `BookingStatus` enum values, in the current order, so the submitted data is unchanged.
3. `BOOKING_STATUS_LABEL_KEYS` MUST be the only status → status label key map in production source (tests excluded). The table and the edit form therefore resolve a status through the same key, and a message change or an `APP_I18N_OVERRIDES` override reaches both.
4. `@clensy/web` messages MUST be unchanged.
5. `BookingDataTable`'s rendered output MUST be unchanged.
6. No other drawer or form label changes.

## 5. Rationale

- **One map (owner decision).** The lowercase keys need a mapping. The table already has one. Exporting it, rather than copying it into `apps/web`, keeps one source of truth, so the two screens cannot drift. This follows the package's precedent of exporting domain presentation lookups (`LAUNDRY_STATUS_TONE`, `STAFF_ROLE_OPTIONS`).
- **Keys only, not variants.** The edit form needs keys, not badge variants. Exporting the variant config would publish a table-specific concern.
- **Not `toLowerCase()`.** It would also produce the right keys today, but nothing would check that the key exists. The accepted table spec's text shows the `toLowerCase()` form, but the code it produced uses a typed map, and this spec keeps the typed map.
- **The Status label too (owner decision).** `columns.status` already says "Status", so translating the label adds no message and makes the field consistent with its options.

## 6. Verification contract

1. **Edit form test (new, in `apps/web/lib/`).** It renders the real `/app/bookings` page with the drawer open, with the real `useClensyTranslations` and `BOOKING_STATUS_LABEL_KEYS` (no provider, so `@clensy/web`'s default English applies). It MUST assert that:
   - the `edit-status` select's option texts are exactly "Pending", "Confirmed", "Cancelled", "Completed", in order;
   - its option values are exactly `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, in order;
   - no option's text equals a raw `BookingStatus` value;
   - the `<label for="edit-status">` text is "Status".

   One further case renders the page under `ClensyI18nProvider` with `overrides: { bookings: { columns: { status: <X> }, status: { pending: <Y> } } }`, and asserts that the label text is X and the `PENDING` option's text is Y. This case proves the label change and invariant 3's override claim.
   Whether this is a new file or a new case in an existing page test is M4's choice.
2. **Export test (new, in `packages/web`).** For every `BookingStatus`, `BOOKING_STATUS_LABEL_KEYS[status]` resolves to a string in the default English `bookings` catalog, not to the key itself.
3. **Unchanged.** `booking-data-table.test.tsx` passes unchanged. `bookings-delete.interaction.test.tsx` keeps its assertions; only its `@clensy/web` mock may change, to supply what the page now imports.

The negative check and the override case in item 1 MUST fail on `main` (`b10c728`), so they are not vacuous.

## 7. Worked example

Opening `/app/bookings?detail=<id>` for a `CONFIRMED` booking:

- before: label `Status`; options `PENDING`, `CONFIRMED` (selected), `CANCELLED`, `COMPLETED`.
- after: label `Status`; options `Pending`, `Confirmed` (selected), `Cancelled`, `Completed`. Choosing "Cancelled" and saving still sends `status: CANCELLED`.

## 8. Non-goals

- Making the booking drawer or the create dialog fully localizable.
- Changing booking statuses, transitions or the API.
- Exporting a status list, or badge variants, from `@clensy/web`.
- Adding test dependencies or a browser/end-to-end check.

## 9. Follow-ons (explicit deferrals)

- **Booking drawer and dialog labels.** Move the remaining hardcoded labels ("Scheduled at", "Team", "Unassigned", "Save changes", "Delete booking", the create dialog's fields, and so on) onto messages. Not created by this spec.

## 10. Acceptance criteria (for this specification)

This specification may move from Draft to Accepted when Design Review (M3) confirms that:

1. It records the owner's two pre-M2 decisions, and their exclusions, faithfully.
2. §4 fixes the export, the table change and the form change with no semantics left for M4 to invent.
3. §1.1's background matches `main` at `b10c728`.
4. The dependencies are cited with honest relationships, and the spec contradicts none of them.
5. §6 satisfies issue #248's acceptance criteria and is specific enough for M4 to plan the tests.
