# Translated Booking Drawer and Dialog Labels — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 2) |
| Revision | 2 — 2026-12-08. M3 round 1 return: blocking findings 1 (key placement vs the owner decision) and 2 (§6 per-key coverage), and non-blocking R1-1 to R1-8. Revision 1 was the subject of M3 round 1. |
| Date | 2026-12-08 |
| Document kind | Architecture RFC (web presentation contract) |
| Tracking issue | [#252](https://github.com/rexescario-dev/clensy-platform/issues/252): fix(web): translate remaining booking drawer and dialog labels. A follow-on of [#248](https://github.com/rexescario-dev/clensy-platform/issues/248) (§9 of its spec). |
| Depends on (Accepted) | [Booking edit form status labels](2026-12-08-booking-edit-status-labels-design.md) (#248). **Relied upon and preserved:** the edit form's Status label (`columns.status`) and options (`BOOKING_STATUS_LABEL_KEYS`) are unchanged. This spec does the follow-on that its §9 deferred. It lifts two of that spec's freezes, both scoped to #248's slice: the freeze on the other drawer and form labels (§2 out of scope, first bullet; §4.4 item 6), and the freeze on the message catalog (§2 out of scope, "Message catalog changes"; §4.4 item 4). This spec adds keys but changes no existing key or value. [Bookings](2026-08-22-bookings-design.md) (#5). **Constrained:** its §4.6 page, drawer, edit form, delete flow and create dialog keep their behavior. This spec fixes only where their user-facing text comes from. [`BookingDataTable` sorting and pagination](2026-09-21-booking-datatable-sorting-pagination-design.md). **Relied upon:** the `bookings` namespace and its `columns.*`, `status.*` and `unassigned` keys. Their values are unchanged. [Web i18n Architecture](2026-09-13-web-i18n-architecture-design.md). **Relied upon:** user-facing copy comes from `@clensy/web` messages. [Single-App i18n Provider](2026-10-02-single-app-i18n-provider-design.md). **Relied upon:** `/app/*` pages read messages through `useClensyTranslations`, under the one app provider, which deep-merges `APP_I18N_OVERRIDES` onto the defaults. [Tenant label overrides](2026-10-03-tenant-label-overrides-design.md). **Relied upon, unchanged:** the tenant layer accepts only `en.roles.*`, so tenants cannot override any key this spec adds. |
| Followed by | None. |
| Pre-M2 decision | Owner, 2026-12-08 (brainstorm). **Keys: reuse matching keys (option A).** Where an existing `bookings` key already has the right English meaning, the drawer and dialog use it: `columns.customer`, `columns.property`, `columns.service`, `columns.price`, `columns.team`, `columns.status`, `unassigned`. New keys are added only for strings with no equivalent, under `detail.*`, `create.*` and `delete.*` as appropriate. Rejected: separate keys for each screen (option B), which allow independent overrides but grow the catalog and turn one rename into several. **Interpolation:** use the laundry screens' `{name}` placeholder and `.replace()` pattern. **Constraints:** preserve behavior, submitted values and permissions. Do not modify the translation setup or unrelated catalog entries. **Owner clarification, 2026-12-08 (M3 round 1, finding 1):** the owner approved two keys outside `detail.*`/`create.*`/`delete.*`: `page.title` for the page header, and one top-level `scheduledAt` shared by the create dialog and the edit form. |
| M3 history | **Round 1 — Returned for revision**, 2026-12-08, on revision 1 (`70ea1ed`). The reviewer was a fresh agent, on the most capable model, that did not author the spec. It verified §1.1's inventory as complete against `page.tsx` at `f694e3b`, the `$&` claim, §4.3's achievability without touching `useClensyTranslations`, and that the three existing tests stay valid. **Finding 1 (blocking):** `page.title` and top-level `scheduledAt` sit outside the owner's `detail.*`/`create.*`/`delete.*` namespaces, and M3 cannot ratify a departure from an owner decision. **Finding 2 (blocking):** §6 left about eight new keys without a page-level assertion (in-flight labels, `create.placeholders.property`, `detail.job.view`, `detail.fallbackTitle`, `detail.loadError`, `detail.notFound`), and "without a failure" was undefined. **R1-1:** also name #248's catalog freeze. **R1-2:** restate why `LoadingState` text is out of scope (it takes a `message` prop). **R1-3:** item 4 is a regression guard, not an override case. **R1-4:** exercise §4.3 rule 3. **R1-5:** two range citations. **R1-6 (info):** Web i18n Architecture citation wording, as #248's R1-7; not applied. **R1-7 (info):** stale catalog comments; an M6 detail. **R1-8 (info):** `create.open` naming; acceptable. Revision 2 applies finding 2 and R1-1 to R1-5. Finding 1 is resolved by the owner (Pre-M2 decision row, owner clarification). **Round 2 — Accepted (reviewer recommendation)**, 2026-12-08, on revision 2 (`199d091`), by the same reviewer. Both blocking findings resolved, R1-1 to R1-5 applied correctly, and no new contradiction. The reviewer walked each of the 30 §4.2 keys to a defined state where it renders. **R2-1:** the `LoadingState` precedent in §2 named staff wrongly. Applied after round 2, as a wording fix to §2 only. **R2-2 (for M4):** the create, job and save in-flight labels follow only the mutation's `loading` flag. Only the delete trigger also follows the pending promise (`deleting \|\| removing`). M4's tests set the flag for those three. |
| M3 decision | **Accepted** — 2026-12-08, by the owner, on revision 2 at commit `5674e82` (SHA-256 `9b7130887981c8c8d72b67dc59ebc50b6ffdc85145ae85ebcd374c80ceb48ea6`; that value is from before this row was filled in), following the reviewer's round 2 recommendation. The R2-1 wording fix is included. R1-6 to R1-8 stay intentionally unapplied. The owner requires the plan to preserve the approved scope: all 30 new keys, all 7 reused keys, exhaustive override testing, and unchanged application behavior. This decision authorizes M4 planning only. M6 needs M5 acceptance first. No push, PR or merge is authorized. |

---

## 1. Primary question and thesis

**Question:** Where should the user-facing text of the `/app/bookings` page header, booking detail drawer, delete confirmation and create dialog come from?

**Thesis:** All of it comes from the `@clensy/web` `bookings` namespace, read through `useClensyTranslations('bookings')`. Strings whose English meaning matches an existing key reuse that key. The rest get new keys, listed exhaustively in §4.2, with English values equal to today's literals. So the default English rendering is unchanged, and an `APP_I18N_OVERRIDES` entry changes the text. Option values, submitted data, behavior and permissions do not change.

### 1.1 Background (state on `main` at `f694e3b`)

All citations are to `apps/web/app/app/bookings/page.tsx` unless stated otherwise.

- **Page.** `BookingsPageContent` does not call `useClensyTranslations`. Its header title is `"Bookings"` (:181), and the create button reads `+ New Booking` (:184).
- **Create dialog** (`FormDialog`, :227–331). Title `"New booking"` (:230). Submit `'Creating…'` / `'Create booking'` (:232). Field labels `Customer` (:237), `Property` (:258), `Service` (:282), `Team (optional)` (:303), `"Scheduled at"` (:322). Placeholder options `Select a customer` (:247), `Select a customer first` / `Select a property` (:270), `Select a service` (:292), `Unassigned` (:312). Error `'Unable to create booking.'` (:152).
- **Detail drawer** (`BookingDetailDrawer`). It already calls `useClensyTranslations('bookings')` (:370), for #248's Status field only (:521–538). Drawer title `` `${fullName} — ${service.name}` ``, falling back to `'Booking'` (:464). `ErrorState` message `"Unable to load booking."` (:471). `Booking not found.` (:473). `<dt>` labels `Customer`, `Property`, `Service`, `Price` (:477–483). Job actions `View job` (:496) and `'Creating…'` / `'Create job'` (:505). Edit form `"Scheduled at"` (:513), `Team` (:542), `Unassigned` (:551), `'Saving…'` / `'Save changes'` (:562). Delete trigger `'Deleting…'` / `'Delete booking'` (:576).
- **Delete confirmation** (`ConfirmDialog`, :581–589). Title `"Delete this booking?"` (:585). Description `` `This will permanently delete the booking for ${fullName} (${service.name}). This cannot be undone.` `` (:586). Confirm label `"Delete"` (:587).
- **Messages.** Toast `'Booking updated.'` (:417). Errors `'Unable to update booking.'` (:419), `'Unable to delete booking.'` (:435), `'Unable to create job.'` (:456).
- **Catalog** (`packages/web/src/i18n/messages/en/bookings.ts`). It has `columns.{customer,price,property,scheduled,service,status,team}`, `empty`, `error`, `sort.*`, `status.*` and `unassigned`. `columns.scheduled` is "Scheduled", not "Scheduled at". `ClensyMessages` is the type of the default catalog (`packages/web/src/i18n/messages.ts`). `t` returns its key when the key is missing (`use-clensy-translations.ts:14–17`), and it has no interpolation.
- **Interpolation precedent.** Laundry screens fill placeholders at the call site, e.g. `` t('order.services.noPrice').replace('{name}', name) `` (`apps/web/components/laundry/laundry-services-editor.tsx:68`). With a string replacement argument, `String.prototype.replace` expands `$&`, `$'`, `` $` `` and `$$`. For example, `'for {customer}'.replace('{customer}', 'A $& Co')` yields `'for A {customer} Co'` (checked with Node).
- **Precedents for page-level keys.** `staff` uses `page.title` (`apps/web/app/app/admin/page.tsx:116`). `laundry` uses `list.title` and `create.title`.
- **Existing page tests** (`apps/web/lib/`). `bookings-delete.interaction.test.tsx` asserts the English strings `Delete booking`, `Deleting…`, `Delete this booking?` and `Unable to delete booking.` (:136, :143, :215, :271). `bookings-edit-status.render.test.tsx` (#248) renders the page with the drawer open and has an override case under `ClensyI18nProvider`.

## 2. Scope

### In scope (normative)

- Every user-facing string listed in §1.1, in the page header, create dialog, detail drawer, edit form, delete trigger and confirmation, toasts and error messages (§4.1, §4.2).
- New keys in the English `bookings` catalog (§4.2).
- Placeholder substitution for the drawer title and the delete description (§4.3).
- Tests (§6).

### Out of scope (normative)

- Text rendered inside `@clensy/ui` components: `FormDialog` and `ConfirmDialog` "Cancel", and the `DetailDrawer` chrome ("Close"). These are literals inside that shared package.
- The `LoadingState` text on this page. It is `LoadingState`'s default "Loading…", not a literal in `page.tsx`. `LoadingState` takes a `message` prop, and `page-visibility-gate.tsx:45` already passes it a translated message, so a page could translate it without changing `@clensy/ui`. It is excluded because it is neither in #252's list nor in the owner's scope.
- The sidebar item and document title for `/app/bookings`. They come from next-intl `nav` messages.
- The bookings table (`BookingDataTable`) and the edit form's Status field (#248).
- Data values: customer, property, service and team names; the formatted price; the date-time input's value format.
- Changes to existing catalog keys or values, `useClensyTranslations`, `ClensyI18nProvider`, `deepMerge`, `APP_I18N_OVERRIDES`, or the tenant override allowlist.
- Locales other than English.

## 3. Terminology

- **Page:** `/app/bookings` (`page.tsx`), including the header, the create dialog and the detail drawer.
- **Reused key:** an existing `bookings` key that is used, unchanged, for a drawer or dialog string with the same English meaning.
- **New key:** a key added by this spec (§4.2).
- **Placeholder:** a `{customer}` or `{service}` token in a message, filled at the call site (§4.3).

## 4. Design

### 4.1 Reused keys

| Text | Where | Key |
| --- | --- | --- |
| Customer | create dialog label; drawer `<dt>` | `columns.customer` |
| Property | create dialog label; drawer `<dt>` | `columns.property` |
| Service | create dialog label; drawer `<dt>` | `columns.service` |
| Price | drawer `<dt>` | `columns.price` |
| Team | edit form label | `columns.team` |
| Status | edit form label (already, #248) | `columns.status` |
| Unassigned | create dialog team option; edit form team option | `unassigned` |

### 4.2 New keys

The English catalog MUST add exactly these keys, with these values. Each value is identical to today's literal, so the default English rendering does not change. Existing keys MUST NOT change.

| Key | English value | Replaces (§1.1) |
| --- | --- | --- |
| `page.title` | `Bookings` | header title |
| `scheduledAt` | `Scheduled at` | create dialog and edit form field label |
| `create.open` | `+ New Booking` | header button |
| `create.title` | `New booking` | dialog title |
| `create.submit` | `Create booking` | submit label |
| `create.submitting` | `Creating…` | submit label while creating |
| `create.teamOptional` | `Team (optional)` | team field label |
| `create.placeholders.customer` | `Select a customer` | customer placeholder option |
| `create.placeholders.propertyNeedsCustomer` | `Select a customer first` | property placeholder, no customer chosen |
| `create.placeholders.property` | `Select a property` | property placeholder, customer chosen |
| `create.placeholders.service` | `Select a service` | service placeholder option |
| `create.error` | `Unable to create booking.` | create failure |
| `detail.title` | `{customer} — {service}` | drawer title (loaded) |
| `detail.fallbackTitle` | `Booking` | drawer title (not loaded) |
| `detail.loadError` | `Unable to load booking.` | `ErrorState` message |
| `detail.notFound` | `Booking not found.` | not-found text |
| `detail.job.view` | `View job` | job button |
| `detail.job.create` | `Create job` | job button |
| `detail.job.creating` | `Creating…` | job button while creating |
| `detail.job.error` | `Unable to create job.` | job creation failure |
| `detail.save` | `Save changes` | edit submit |
| `detail.saving` | `Saving…` | edit submit while saving |
| `detail.updated` | `Booking updated.` | success toast |
| `detail.updateError` | `Unable to update booking.` | update failure |
| `delete.trigger` | `Delete booking` | drawer delete button |
| `delete.deleting` | `Deleting…` | drawer delete button while deleting |
| `delete.title` | `Delete this booking?` | confirmation title |
| `delete.description` | `This will permanently delete the booking for {customer} ({service}). This cannot be undone.` | confirmation description |
| `delete.confirm` | `Delete` | confirmation button |
| `delete.error` | `Unable to delete booking.` | delete failure |

Placement of keys (the first two approved by the owner, 2026-12-08; the last two are the author's calls):

- **`page.title`** is outside `detail`/`create`/`delete`, because the header belongs to none of them. It follows `staff`'s `page.title`.
- **`scheduledAt`** is one top-level key, beside `unassigned`, because the create dialog and the edit form share the field. This applies option A's "one key per meaning" to a new key. It is not `columns.scheduled`, whose English ("Scheduled") differs.
- **`create.open`** is the button that opens the create dialog. Its text keeps today's `+ ` prefix and capitalization.
- **"Creating…"** gets two keys (`create.submitting`, `detail.job.creating`), because it describes two different actions.

### 4.3 Placeholder substitution

`detail.title` and `delete.description` are filled at the call site with the booking's `customer.fullName` for `{customer}` and `service.name` for `{service}`, following the laundry `{name}` and `.replace()` pattern. The substitution MUST:

1. insert each value literally, so `$`-patterns in a name are not expanded (for example, use a replacement function, not a replacement string);
2. not substitute again inside an inserted value, so a customer name containing `{service}` appears as typed;
3. replace every occurrence of each placeholder in the message, so an override may repeat or reorder them.

Whether this is an inline expression or a small helper local to `apps/web` is M4's choice. It MUST NOT change `useClensyTranslations` or add an interpolation API to `@clensy/web` (owner constraint).

### 4.4 Call sites

- `BookingsPageContent` calls `useClensyTranslations('bookings')`. The header, create button and create dialog use the keys in §4.1 and §4.2.
- `BookingDetailDrawer` keeps its one `t` (:370) and uses it for every drawer, edit form and delete string, toast and error message.
- The error messages stored in state (`formError`, `editError`, `deleteError`, `jobError`) hold the translated text. They are set exactly when they are set today.
- Every `id`, `name`, option `value`, `required` and `disabled` condition, every handler and the in-flight delete guard (#205) are unchanged.

### 4.5 Invariants

1. With no overrides, the page renders the same English text as on `main` at `f694e3b`, character for character, in every state listed in §1.1.
2. No string listed in §1.1 remains a hardcoded literal in `page.tsx`. Each comes from `t`.
3. Reused keys are shared. Overriding `columns.customer`, for example, changes the table header, the create dialog label and the drawer `<dt>` together.
4. Existing `bookings` keys and their values, every other namespace, and the translation setup are unchanged (§2).
5. Submitted mutation inputs (`createBooking`, `updateBooking`, `removeBooking`, `createJobFromBooking`), navigation, permissions and the #205 delete guard are unchanged.
6. Customer and service names appear in the drawer title and delete description exactly as stored (§4.3).

## 5. Rationale

- **Reuse where the meaning matches (owner decision, option A).** One rename reaches every place the same word appears. This follows #248's reuse of `columns.status`. The trade-off is accepted: a column header cannot be renamed without renaming the matching form label.
- **English values equal to today's literals.** This keeps the slice a pure refactor of where text comes from. Existing English assertions in the page tests keep passing, and the default experience does not change.
- **Literal substitution (§4.3).** Customer and service names are free text entered by tenant staff. The laundry pattern's string-form `.replace()` would corrupt a name containing `$&`, or one containing the other placeholder. This spec keeps the pattern (call-site `.replace()` with `{name}` tokens) and closes those two cases without touching the translation setup.
- **The `{customer} — {service}` title is a message.** The separator and order are presentation, and another locale might want different ones. Making it a message costs one key.
- **`@clensy/ui` text is out of scope.** "Cancel" and "Close" are literals inside the shared package, used on every page. Translating them is application-wide work, which #252 lists as a non-goal. The page's loading text is a per-page choice (§2), left out because neither the issue nor the owner's scope includes it.

## 6. Verification contract

**States.** The page states used below are: *header*; *create dialog open*, before and after a customer is chosen; *create submitting* (the create mutation in flight); *drawer loading*; *drawer load error*; *drawer not found*; *drawer loaded*, with and without an existing job; *job creating*, *saving* and *deleting* (that mutation in flight); *delete confirmation open*; and the failure and success outcomes in item 3. "In flight" means the mutation's `loading` is true, or its promise is pending.

1. **Default English (page tests, `apps/web/lib/`).** These render the real page with the real `useClensyTranslations` and catalog, and no provider. In each state above, they MUST assert the English text that §1.1 gives for that state. This characterizes invariant 1.
2. **Every key at its call site, under override (page tests).** These render under `ClensyI18nProvider` with overrides. For **every** key in §4.2, and for every reused-key call site in §4.1, a test MUST override that key and assert that the overridden text appears where §4.1 or §4.2 places it, in the state where it renders. The overrides must differ from the English. This proves invariant 2, and catches a mistyped key at a call site, which item 5 cannot catch because `t` returns any missing key as text. No key is exempt. In particular:
   - `columns.customer`, `columns.property` and `columns.service` are asserted in both the create dialog and the drawer. `unassigned` and `scheduledAt` are asserted in both the create dialog and the edit form.
   - The `detail.title` and `delete.description` overrides MUST use both placeholders, in reverse order, and MUST repeat one of them (§4.3 rule 3).
   - The `columns.status` label stays covered by #248's test.
3. **Failure and success messages.** Mocked rejections of `createBooking`, `updateBooking`, `removeBooking` and `createJobFromBooking`, and a resolved `updateBooking`, MUST show the overridden `create.error`, `detail.updateError`, `delete.error`, `detail.job.error` and `detail.updated` text. These are the item 2 assertions for those keys.
4. **Literal names (§4.3), a regression guard.** With a customer named `A $& Co {service}`, the drawer title and the delete description MUST contain that name exactly, in the default English messages. This item passes on `f694e3b`, because template literals do not expand `$&`. It exists to fail for a naive string-form `.replace()`.
5. **Catalog (in `packages/web`).** Every key in §4.2 resolves, in the default English `bookings` catalog, to the value in §4.2, not to the key.
6. **Unchanged.** `bookings-delete.interaction.test.tsx`, `bookings-edit-status.render.test.tsx` and `booking-data-table.test.tsx` pass without changes to their assertions.

**Non-vacuity.** The override assertions in items 2 and 3 MUST fail on `main` at `f694e3b`, where every text they check is hardcoded.

## 7. Worked example

The owner sets `APP_I18N_OVERRIDES = { bookings: { columns: { customer: 'Client' }, delete: { description: 'Remove {service} for {customer}?' } } }`. Then:

- the table header, the create dialog's first label and the drawer's first `<dt>` all read "Client";
- for Ana Reyes's Deep clean booking, the delete confirmation reads "Remove Deep clean for Ana Reyes?";
- every other string stays as it is today, and saving, creating and deleting send the same inputs as before.

## 8. Non-goals

- Translating `@clensy/ui` component defaults, the sidebar or the document title.
- Adding an interpolation API, a pluralization API or a new namespace.
- Changing booking workflows, validation, enum values or API contracts.
- Letting tenants override booking labels (the tenant allowlist stays `roles`).
- Reworking #248's status translation.
- Other screens (for example, the billing invoice drawer in #246).
- Adding test dependencies or an end-to-end check.

## 9. Follow-ons (explicit deferrals)

- **Shared `@clensy/ui` text** ("Cancel", "Loading…"). Not created by this spec.
- **A shared interpolation helper** for `@clensy/web` messages, to replace call-site `.replace()` across laundry and bookings. Not created by this spec.

## 10. Acceptance criteria (for this specification)

This specification may move from Draft to Accepted when Design Review (M3) confirms that:

1. It records the owner's pre-M2 decision (option A, the `.replace()` pattern, and the constraints) faithfully.
2. §1.1 matches `main` at `f694e3b`, and its inventory covers every user-facing literal in `page.tsx` that is in scope.
3. §4 fixes every key, value, reuse and substitution rule, with no semantics left for M4 to invent.
4. The dependencies are cited with honest relationships, and the spec contradicts none of them.
5. §6 satisfies issue #252's acceptance criteria and is specific enough for M4 to plan the tests.
