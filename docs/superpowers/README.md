# Design records

Specifications and implementation plans, produced by the project's [engineering workflow](../workflows/README.md) (M2 spec → M3 design review → M4 plan → M5 plan review → M6 implementation). They are **records**: they explain why the system is the way it is. For how it works now, start at the [documentation home](../README.md).

## How to read them

- **Specs** (`specs/`) define contracts. A spec whose Status is **Accepted** is binding for the behavior it covers, including any Accepted amendments recorded in its Status row. If a current guide and an Accepted spec disagree, the spec wins and the guide is a bug to fix.
- **Plans** (`plans/`) are execution records for one delivery slice: task lists, review rounds, rulings and verification. They are historical once the slice merges; don't update them to match later code.
- File names start with the date the document was written. New specs and plans go here, named `YYYY-MM-DD-<topic>-design.md` and `YYYY-MM-DD-<topic>-plan.md`.

## Specifications by area

### Platform and API

| Spec | Status |
| --- | --- |
| [Phase 1 design](specs/2026-08-14-clensy-platform-phase1-design.md): product scope, monorepo layout, module layering | Foundational; no Status field. Its planned `quality` and `dashboard` modules were not built. |
| [Admin foundation](specs/2026-08-14-admin-foundation-design.md): auth, roles, staff accounts, audit | Accepted |
| [Multi-tenant architecture](specs/2026-09-23-multi-tenant-architecture-design.md): tenants, scopes, roles, isolation, relation-field authorization | Accepted, with amendments |
| [nestjs-query GraphQL reads](specs/2026-08-28-nestjs-query-graphql-reads-design.md) | Accepted |
| [Paginated GraphQL collections](specs/2026-08-28-paginated-graphql-collections-design.md) | Accepted, with Amendment #43 (calculated report rows) |
| [Required CI checks on `main`](specs/2026-10-06-required-ci-checks-design.md) | Accepted |
| [React Hooks lint rules](specs/2026-10-18-react-hooks-lint-rules-design.md): `rules-of-hooks` and `exhaustive-deps` at `error` in the React workspaces | Accepted |
| [E2E database isolation & development owner seeder](specs/2026-11-06-e2e-database-isolation-dev-owner-design.md): the `clensy_test` e2e database, the e2e `DataSource` guard, `pnpm db:seed:dev-owner` | Accepted, with revisions 5–5c |
| [GraphQL error stack traces](specs/2026-11-26-graphql-error-stacktrace-design.md): `extensions.stacktrace` only with `APP_DEBUG=true`, never in production | Accepted |
| [Postgres localhost binding](specs/2026-12-09-postgres-localhost-binding-design.md): the Compose Postgres port is published on `127.0.0.1` only; the Docker Engine 28.0 condition for other machines (#263) | Accepted |
| [JWT secret without a test fallback](specs/2026-12-09-jwt-secret-no-test-fallback-design.md): `JWT_SECRET` required under every `NODE_ENV`; Jest generates one per run (#262) | Accepted |
| [Type-check the workspace packages in CI](specs/2026-12-22-ci-package-type-check-design.md): CI's **Lint** job runs the `build` script (`tsc --noEmit`) of every package under `packages/` that has one, independent of Turborepo's `test` graph, so a package's `build` must stay a type-check (#169) | Accepted, with Amendment A1 |
| [Shared Postgres unique-violation helper in jobs and catalog](specs/2026-12-22-shared-unique-violation-helper-design.md): jobs uses the shared `isPostgresUniqueViolation` in `platform/database`; catalog keeps its own checks, which behave differently, each with a comment saying why (#225) | Accepted |

### Business modules

| Spec | Status |
| --- | --- |
| [Customers & properties](specs/2026-08-15-customers-properties-design.md) | Accepted |
| [Cleaners & teams](specs/2026-08-16-cleaners-teams-design.md) | Accepted |
| [Catalog](specs/2026-08-16-catalog-design.md) | Accepted |
| [Bookings](specs/2026-08-22-bookings-design.md) | Accepted |
| [Jobs & checklists](specs/2026-08-27-jobs-checklists-design.md) | Accepted |
| [Laundry architecture & catalog foundation](specs/2026-09-06-laundry-catalog-foundation-design.md) | Accepted |
| [Laundry orders & lifecycle](specs/2026-09-06-laundry-orders-lifecycle-design.md) | Accepted, with Amendments #164 (order workspace), #182 (customer search by name, phone and email) and #42 (collection intake and logistics coupling) |
| [Laundry invoices](specs/2026-09-06-laundry-invoices-design.md) | Accepted, with Amendment #39 (payment recording), Amendment #222 (voiding and replacement) and Amendment #42 (logistics fee lines) |
| [Laundry invoice payments & refunds](specs/2026-11-02-laundry-payments-design.md) | Accepted |
| [Invoice voiding & replacement](specs/2026-12-09-invoice-voiding-design.md): `voidInvoice`, one active invoice per order, replacement invoices linked by `replacesInvoiceId` (#222) | Accepted |
| [Laundry collection & return delivery logistics](specs/2026-12-11-laundry-logistics-design.md): collection and return-delivery legs for laundry orders, their history, fees and invoicing (#42) | Accepted |
| [Customer laundry history, balance & loyalty figures](specs/2026-12-24-customer-laundry-history-loyalty-design.md): the customer drawer's balance, informational loyalty figures and laundry history, calculated on read from billing with nothing stored (#41, [plan](plans/2026-12-24-customer-laundry-history-loyalty-plan.md)) | Accepted |
| [Laundry promotions & discounts](specs/2026-12-26-laundry-promotions-design.md): tenant promotions, applying one to a priced laundry order by code or selection, usage limits under locks, and the discount copied onto the invoice (#40, [plan](plans/2026-12-26-laundry-promotions-plan.md)) | Accepted |
| [Laundry reporting & operational insights](specs/2026-12-29-laundry-reporting-design.md): eight read-only reports for a range of Manila dates, calculated on read from one snapshot, and the `/app/reports` page (#43, [plan](plans/2026-12-29-laundry-reporting-plan.md)) | Accepted |

### Web console

| Spec | Status |
| --- | --- |
| [Dashboard UX foundation](specs/2026-08-17-dashboard-ux-foundation-design.md) | Accepted |
| [Web shell & design system](specs/2026-09-10-web-shell-and-design-system-design.md) | Accepted |
| [i18n architecture (next-intl)](specs/2026-09-13-web-i18n-architecture-design.md) | Accepted |
| [`@clensy/validation`](specs/2026-09-15-clensy-validation-design.md) | Accepted |
| [`@clensy/ui` as the shared UI system](specs/2026-09-16-shadcn-ui-boundary-design.md) | Accepted |
| [`@clensy/web` and the login form](specs/2026-09-19-clensy-web-login-form-design.md) | Accepted |
| [Reusable `DataTable`](specs/2026-09-19-reusable-data-table-design.md) | Accepted |
| [Component `errorMessage` API](specs/2026-09-20-component-error-message-api-design.md) | Accepted |
| [Self-translating `LoginForm`](specs/2026-09-20-login-form-self-translating-design.md) | Accepted |
| [`BookingDataTable` sorting and pagination](specs/2026-09-21-booking-datatable-sorting-pagination-design.md) | Accepted |
| [Single app i18n provider](specs/2026-10-02-single-app-i18n-provider-design.md) | Accepted, with amendments |
| [Tenant label overrides](specs/2026-10-03-tenant-label-overrides-design.md) | Accepted, with amendment |
| [Role-aware typed URLs](specs/2026-10-04-role-aware-typed-urls-design.md) | Accepted, with amendments |
| [Session routing](specs/2026-10-07-session-routing-design.md) | Accepted, with amendment |
| [Document titles](specs/2026-10-08-app-document-titles-design.md) | Accepted |
| [Billing drawer payment terms labels](specs/2026-12-08-billing-drawer-payment-terms-labels-design.md): the `/app/billing` drawer shows payment terms through the `paymentTerms.*` messages (#233) | Accepted |
| [Booking edit form status labels](specs/2026-12-08-booking-edit-status-labels-design.md): the `/app/bookings` edit form shows its Status label and options through the `bookings` messages, using the shared `BOOKING_STATUS_LABEL_KEYS` map (#248) | Accepted |
| [Booking drawer and dialog labels](specs/2026-12-08-booking-drawer-dialog-labels-design.md): the `/app/bookings` header, detail drawer, delete confirmation and create dialog show their text through the `bookings` messages (#252) | Accepted |
| [Bookings page loading text](specs/2026-12-09-bookings-loading-text-design.md): the `/app/bookings` Suspense fallback and the drawer's loading state show `bookings.page.loading` (#257) | Accepted |
| [Refund button accessible names](specs/2026-12-08-refund-button-accessible-names-design.md): payment-history Refund buttons named after their payment | Accepted |
| [Jobs status labels](specs/2026-12-10-jobs-status-labels-design.md): the `/app/jobs` list and drawer show job and booking statuses through the `jobs` and `bookings` messages, and `BookingDataTable` treats only own map entries as known statuses (#247) | Accepted, with Amendment A1 |
| [Payment dialog stale submit error](specs/2026-12-10-payment-dialog-stale-error-design.md): the Record payment and Refund dialogs hide a failed write's error alert on any field edit or new submit (#231) | Accepted |
| [Malformed IDs, error reasons and dialog height](specs/2026-12-11-error-contracts-dialog-height-design.md): shared `Modal`, `FormDialog` and `ConfirmDialog` capped at the viewport, with a scrolling content area and the action row (and `FormDialog`'s pinned message) kept on screen, and a focused field kept in view with its focus ring (§6; §6.3 invariant 2 added in revision 5, #272 O-1); also the API's malformed-ID handling (§4) and machine-readable error reasons (§5), delivered in a second slice (#272, [plan](plans/2026-12-12-error-contracts-api-plan.md)) | Accepted |
| [Intake dialog manual accessibility pass with Orca](specs/2026-12-23-intake-orca-accessibility-pass-design.md): how #181's outstanding screen-reader and visual checks are run, judged and recorded, with Orca 45.0 as a substitute for NVDA or VoiceOver. It changes no product behavior (#181) | Accepted |
| [Intake dialog: server error announced once and visible](specs/2026-12-23-intake-server-error-focus-design.md): after a server rejection the dialog shows every field error, moves focus to the first rejected field 100 ms later, and scrolls just enough to show that field with its whole error (#281, [plan](plans/2026-12-23-intake-server-error-focus-plan.md)) | Accepted |
| [Promotion refusal: refresh the order's invoice state](specs/2026-12-29-promotion-refusal-invoice-refresh-design.md): when an apply or a removal is refused because of an active invoice, the order page reloads its invoices once, and the Promotion section follows the result (#292, [plan](plans/2026-12-29-promotion-refusal-invoice-refresh-plan.md)) | Accepted |

## Plans

One plan per delivery slice, 103 so far, in [`plans/`](plans/). The file name gives the date and topic; the plan's header names its GitHub issue and spec. Slices that changed the API's behavior also have a short note in [shipped slices](../history/shipped-slices.md).
