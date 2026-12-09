# Translated Bookings Page Loading Text — Design

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-09 (revision 1, with the R1-1 and R1-2 wording fixes) |
| Date | 2026-12-09 |
| Document kind | Architecture RFC (web presentation contract) |
| Tracking issue | [#257](https://github.com/rexescario-dev/clensy-platform/issues/257): fix(web): translate the bookings page loading text. A follow-up of [#252](https://github.com/rexescario-dev/clensy-platform/issues/252), whose spec §2 excluded this text. |
| Depends on (Accepted) | [Booking drawer and dialog labels](2026-12-08-booking-drawer-dialog-labels-design.md) (#252). **Extends:** it adds one key to the `bookings` catalog that #252 completed, and uses #252's page test harness. It lifts #252's §2 exclusion of the `LoadingState` text on this page, which was scoped to #252's slice ("neither in #252's list nor in the owner's scope"). Every #252 key, value and call site is unchanged. [Bookings](2026-08-22-bookings-design.md) (#5). **Constrained:** the page and drawer keep their behavior, including when loading shows. [`@clensy/ui` as the shared UI system](2026-09-16-shadcn-ui-boundary-design.md). **Relied upon, unchanged:** the page uses `LoadingState` from `@clensy/ui` and its existing `message` prop. [Web i18n Architecture](2026-09-13-web-i18n-architecture-design.md) and [Single-App i18n Provider](2026-10-02-single-app-i18n-provider-design.md). **Relied upon:** `/app/*` pages read `@clensy/web` messages through `useClensyTranslations`, under the one app provider, which deep-merges `APP_I18N_OVERRIDES` onto the defaults. [Tenant label overrides](2026-10-03-tenant-label-overrides-design.md). **Relied upon, unchanged:** tenants can override only `en.roles.*`, so not the key this spec adds. |
| Followed by | None. |
| Pre-M2 decision | Owner, 2026-12-08, recorded in #257. **One shared key.** Both loading states use a single `bookings` key, because they mean the same thing. This follows #252's rule of reusing a key where the meaning matches. The spec names the key. |
| M3 history | **Round 1 — Accepted (reviewer recommendation)**, 2026-12-09, on revision 1 (uncommitted; worktree HEAD `0adf111`). The reviewer was a fresh agent, on the most capable model, that did not author the spec. No design blockers. It verified §1.1 against the code at `0adf111`, that the two `LoadingState`s are the only ones in `page.tsx`, that the hook in `BookingsPage` cannot suspend and runs under `AppI18nProvider`, §6.5's D9 claim, and §6.3's feasibility, by rendering a suspending child's fallback with the repository's React 19.2.8 and jsdom in a throwaway script outside the repository. **R1-1:** §9 wrongly said #255 covers the `LoadingState` default. **R1-2:** §1.1 omitted `useBookingTableUrlState` as a `useSearchParams()` reader. Both were applied after round 1 as wording fixes to §1.1 and §9 only. **R1-3 (for M4):** §6.4 allows either adding `page.loading` to the harness's shared `OVERRIDES` or a dedicated override object; M4 chooses. **R1-4 (info):** staff's `page.loading` renders in a `<p>`, not through `LoadingState`; §1.1 is accurate. **R1-5 (for M4):** the §6.3 test needs a per-test `useSearchParams` switch on the hoisted `page` state, reset in `beforeEach`; a synchronous `act` render shows the fallback. The reviewer's acceptance is conditional on §10 AC1: the owner must accept the key name `page.loading`. |
| M3 decision | **Accepted** — 2026-12-09, by the owner, on revision 1 with the R1-1 and R1-2 wording fixes (uncommitted; SHA-256 `7690e03a33ac9bb9878fd28ff26297d5ebee67fb558ae8bca34f556df0f33ea7`; that value is from before this row and the Status row were filled in), following the reviewer's round 1 recommendation. The owner accepts the key name `bookings.page.loading` (§10 AC1). R1-3 and R1-5 are left for M4. No follow-up issue is created for `LoadingState`'s default. This decision authorizes M4 planning only. M6 needs M5 acceptance first. No push, PR or merge is authorized. |

---

## 1. Primary question and thesis

**Question:** Where should the loading text on `/app/bookings` come from?

**Thesis:** Both loading states on the page pass `LoadingState` the message `t('page.loading')`, read through `useClensyTranslations('bookings')`. The new key's English value is `Loading…`, today's text, so the default rendering does not change. An `APP_I18N_OVERRIDES` entry for `bookings.page.loading` changes the text, visible and accessible, in both places at once. `@clensy/ui` and loading behavior do not change.

### 1.1 Background (state on `main` at `0adf111`)

- **`LoadingState`** (`packages/ui/src/base/loading-state.tsx:1–16`) takes an optional `message`, defaulting to `'Loading…'` (:5). It renders the message twice: as the `aria-label` of a `<span role="status">` (:9–10), which is the spinner's accessible name, and as the text of a `<p>` (:13). The `<span>` has no text content.
- **Page Suspense fallback.** `BookingsPage` (`apps/web/app/app/bookings/page.tsx:63–69`) renders `<Suspense fallback={<LoadingState />}>` (:65) around `BookingsPageContent`. The boundary exists because hooks inside `BookingsPageContent` read `useSearchParams()`: `useDetailDrawer` (comment at :60–62) and `useBookingTableUrlState` (`apps/web/lib/use-booking-table-url-state.ts:65`). `BookingsPage` does not call `useClensyTranslations`.
- **Drawer loading.** `BookingDetailDrawer` renders `<LoadingState />` (:473) while the booking query loads. It already has `const t = useClensyTranslations('bookings')` (:372).
- **Catalog** (`packages/web/src/i18n/messages/en/bookings.ts`). Since #252 it has `page: { title: 'Bookings' }` and no loading key. Every other user-facing string on the page comes from this namespace.
- **Precedents.** `staff` has `page.loading: 'Loading…'` beside `page.title` (`packages/web/src/i18n/messages/en/staff.ts:33–37`), used at `apps/web/app/app/admin/page.tsx:43`. `page-visibility-gate.tsx:45` passes a translation to `LoadingState`'s `message`.
- **`useClensyTranslations`** (`packages/web/src/i18n/use-clensy-translations.ts`) reads context only. It does not suspend. It returns the key when the key is missing.
- **Tests.** `packages/web/src/i18n/bookings-messages.test.ts` pins the #252 keys (exactly 30) and the older keys. `apps/web/lib/bookings-page-labels.render.test.tsx` renders the real page with mocked `next/navigation` and `@clensy/client`; its `useSearchParams` mock does not suspend, so the Suspense fallback is never rendered there today. Row `D1: drawer loading` asserts only the drawer title. Row `D9: update succeeds` asserts `expect(texts('[role="status"]')).toContain(x.updated)`, where `texts` maps each match to its `textContent`.

## 2. Scope

### In scope (normative)

- The text of the two `LoadingState`s on `/app/bookings` (§1.1): the page's Suspense fallback and the drawer's loading state.
- One new key in the English `bookings` catalog (§4.1).
- Tests (§6).

### Out of scope (normative)

- `@clensy/ui`: `LoadingState`'s default, markup and behavior.
- Loading text on other pages (customers, cleaners, teams, catalog, jobs, billing, laundry), and `BookingDataTable`'s own loading presentation.
- When loading shows: the Suspense placement, query flags and the drawer's loading branch.
- Existing `bookings` keys and values; `useClensyTranslations`, `ClensyI18nProvider`, `APP_I18N_OVERRIDES` and the tenant allowlist.
- Locales other than English.

## 3. Terminology

- **Page:** `/app/bookings` (`page.tsx`), including the detail drawer.
- **Page fallback:** the `LoadingState` passed to the page's `<Suspense fallback>` (:65).
- **Drawer loading state:** the `LoadingState` the drawer renders while its booking loads (:473).
- **Loading text:** a `LoadingState`'s message, in both of its renderings: the visible `<p>` text and the `role="status"` element's `aria-label` (its accessible name).

## 4. Design

### 4.1 The key

The English `bookings` catalog MUST add exactly one key:

| Key | English value |
| --- | --- |
| `page.loading` | `Loading…` (with U+2026, as `LoadingState`'s default) |

It sits under `page`, beside `page.title`, as `staff`'s `page.loading` does. The drawer reuses it (owner decision, one shared key). `page.loading` is the author's choice of name, offered for M3 and owner review. The issue gives it as an example.

### 4.2 Call sites

1. **Page fallback.** `BookingsPage` calls `useClensyTranslations('bookings')` and renders `<LoadingState message={t('page.loading')} />` as the fallback. The hook is called in `BookingsPage`, outside the boundary. It reads context only and does not suspend, so the boundary and the time the fallback shows are unchanged.
2. **Drawer loading state.** The drawer renders `<LoadingState message={t('page.loading')} />`, using its existing `t` (:372).

No other line of the page changes.

### 4.3 Invariants

1. With no overrides, both loading states render `Loading…` as visible text and as the `role="status"` accessible name, as on `main` at `0adf111`.
2. Both call sites use the same key. Overriding `bookings.page.loading` changes both, visible and accessible.
3. Existing `bookings` keys and values are unchanged. Every other namespace and the translation setup are unchanged.
4. Loading behavior is unchanged: the Suspense boundary's position and children, and the drawer's `loading ? … : error ? … : …` branch order and conditions.
5. `@clensy/ui` is unchanged.

## 5. Rationale

- **One key (owner decision).** Both states say the same thing about the same page. One key means one override renames both, as #252's reused keys do.
- **`page.loading`.** The page fallback is page-level, so the key belongs under `page`, beside `page.title`. `staff` already uses this exact name and value, so the two catalogs stay parallel. A top-level `loading` was considered. It would also fit the shared meaning, but it breaks the parallel with `staff`.
- **Pass `message`, do not change `LoadingState`.** `LoadingState` already takes the message, and `page-visibility-gate.tsx` already uses it this way. Changing its default would change every page (a non-goal).
- **Hook in `BookingsPage`.** The fallback renders outside `BookingsPageContent`, so `BookingsPage` itself must read the message. This is safe because the hook does not suspend.

## 6. Verification contract

1. **Catalog (`packages/web/src/i18n/bookings-messages.test.ts`).** `page.loading` resolves, in the default English `bookings` catalog, to `Loading…`, not to the key. The existing assertions keep holding: the #252 list of 30 keys and the older keys are unchanged. Adding the new key to that test MUST NOT be done by changing the #252 list or its count of 30. It is a separate assertion.
2. **Drawer loading state (`apps/web/lib/bookings-page-labels.render.test.tsx`).** In the drawer-loading state (`page.query = 'loading'`):
   - with no provider, the drawer shows `Loading…` as visible text, and a `role="status"` element in the drawer has `aria-label` `Loading…` (characterization);
   - under `ClensyI18nProvider` with an override of `bookings.page.loading` that differs from the English, the drawer shows the override as visible text and as that `aria-label`, and `Loading…` does not appear.
3. **Page fallback (same file).** The fallback MUST be rendered in jsdom. The test makes a hook inside `BookingsPageContent` suspend (for example, the `useSearchParams` mock throws a pending promise for that test), so React renders the fallback. In that state it asserts the same two cases as item 2: default English, and the override, each as visible text and `aria-label`. If M4 finds that the fallback cannot be rendered this way, it stops and returns to M2. It does not substitute a weaker check.
4. **One key, both places.** Items 2 and 3 use the same override of the single key `bookings.page.loading`. No other key is overridden to make either pass.
5. **Unchanged.** The existing rows of `bookings-page-labels.render.test.tsx`, including `D1` and `D9`, and `bookings-delete.interaction.test.tsx`, `bookings-edit-status.render.test.tsx` and `booking-data-table.test.tsx`, pass without changes to their assertions. `D9`'s `[role="status"]` check stays correct: it requires one element whose `textContent` equals the toast text, and a `LoadingState`'s `role="status"` element has empty `textContent`.
6. **Gates.** Type-check, lint and tests pass for `@clensy/web` and `apps/web`.

**Non-vacuity.** The override assertions in items 2 and 3 MUST fail on `main` at `0adf111`, where both loading states render `LoadingState`'s default.

## 7. Worked example

The owner sets `APP_I18N_OVERRIDES = { bookings: { page: { loading: 'Fetching bookings…' } } }`. Then:

- while the page suspends, the spinner's accessible name and the text below it read "Fetching bookings…";
- while a booking loads in the drawer, both read "Fetching bookings…";
- every other string on the page, and every other page's loading text, stays as it is.

## 8. Non-goals

- Changing `LoadingState` or any other `@clensy/ui` component.
- Translating loading text on other pages, or `BookingDataTable`'s loading presentation.
- Changing when or where loading shows.
- Adding a namespace, an interpolation API, a locale or test dependencies.
- Letting tenants override the key.

## 9. Follow-ons (explicit deferrals)

- **Loading text on the other `/app/*` pages** that render `LoadingState`'s default (customers, cleaners, teams, catalog, add-ons, jobs, billing, laundry). Not created by this spec.
- **Shared `@clensy/ui` text.** [#255](https://github.com/rexescario-dev/clensy-platform/issues/255) covers "Cancel" and "Close" only, and this spec does not depend on it. `LoadingState`'s own "Loading…" default stays untranslated: #255 excludes it by owner decision, and no follow-up issue exists for it.

## 10. Acceptance criteria (for this specification)

This specification may move from Draft to Accepted when Design Review (M3) confirms that:

1. It records the owner's one-shared-key decision faithfully, and the owner accepts the key name `page.loading`.
2. §1.1 matches `main` at `0adf111`, and the two `LoadingState`s it lists are the only ones on the page.
3. §4 fixes the key, its value and both call sites, with nothing left for M4 to invent.
4. The dependencies are cited with honest relationships, and the spec contradicts none of them.
5. §6 satisfies #257's acceptance criteria and required tests, including how the page fallback is verified, and is specific enough for M4 to plan the tests.
