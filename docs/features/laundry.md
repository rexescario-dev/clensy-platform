# Laundry orders

A laundry order is received, weighed, priced from the catalog, paid, processed and handed back. This page covers the lifecycle and the API rules that are easy to get wrong. The binding contract is the Accepted [laundry orders lifecycle spec](../superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md), including Amendment #164 (§8.4); pricing comes from the [laundry catalog foundation spec](../superpowers/specs/2026-09-06-laundry-catalog-foundation-design.md) and invoices from the [laundry invoices spec](../superpowers/specs/2026-09-06-laundry-invoices-design.md).

The web screens (list, intake dialog, order page with weighing, services, price review, invoice and payment, lifecycle actions and activity) are documented in [`apps/web/README.md`](../../apps/web/README.md#laundry-list-applaundry).

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> RECEIVED: receiveLaundryOrder
  RECEIVED --> WEIGHED: weighLaundryOrder
  WEIGHED --> WEIGHED: weighLaundryOrder (re-weigh)
  WEIGHED --> PRICED: priceLaundryOrder
  PRICED --> AWAITING_PAYMENT: markLaundryOrderAwaitingPayment
  PRICED --> PAID: markLaundryOrderPaid
  AWAITING_PAYMENT --> PAID: markLaundryOrderPaid
  PAID --> PROCESSING: startLaundryProcessing
  PROCESSING --> READY: markLaundryOrderReady
  READY --> AWAITING_PICKUP: markLaundryOrderAwaitingPickup
  READY --> AWAITING_DELIVERY: markLaundryOrderAwaitingDelivery
  AWAITING_PICKUP --> COMPLETED: completeLaundryOrder
  AWAITING_DELIVERY --> COMPLETED: completeLaundryOrder
  RECEIVED --> REJECTED: rejectLaundryOrder
  WEIGHED --> REJECTED: rejectLaundryOrder
  RECEIVED --> CANCELLED: cancelLaundryOrder
  WEIGHED --> CANCELLED
  PRICED --> CANCELLED
  AWAITING_PAYMENT --> CANCELLED
  REJECTED --> [*]
  CANCELLED --> [*]
```

*The happy path and the early exits. The full matrix is `LaundryOrderStatusTransitionPolicy` in `apps/api/src/modules/laundry/domain/laundry-order-status-transition-policy.ts`; any other transition is rejected with `Laundry order cannot transition from X to Y`.*

Not drawn, to keep the diagram readable:

| From | Also allowed |
| --- | --- |
| `PROCESSING`, `READY`, `AWAITING_PICKUP`, `AWAITING_DELIVERY` | `LOST` (`markLaundryOrderLost`), `DAMAGED` (`markLaundryOrderDamaged`) |
| `PAID`, `PROCESSING`, `READY`, `AWAITING_PICKUP`, `AWAITING_DELIVERY`, `COMPLETED`, `LOST`, `DAMAGED` | `REFUNDED` (`refundLaundryOrder`) |

`CANCELLED`, `REJECTED` and `REFUNDED` are final.

On the order page, the Actions section offers these transitions as buttons from `laundryOrderActions` (the same matrix intersected with the fulfillment branch and the caller's role). Cancel, reject, lost, damaged and refund are confirmed first. The server re-checks every transition, and the page shows its refusal message when it rejects one. The page's Activity section shows only the order's created and updated times and status: audit rows are written for each transition but no API reads them, so there is no history view (#165).

Which roles may call each mutation is pinned in [`role-matrix.ts`](../../apps/api/test/release-gate/role-matrix.ts). Invoices are generated from an order with `generateInvoiceFromOrder` (module `billing`); money is recorded against them as described under [Payments and refunds](#payments-and-refunds-39).

## Weighing

- `weighLaundryOrder` accepts `RECEIVED` and `WEIGHED` orders (re-weighing is allowed until the order is priced).
- `weightGrams` must be a positive integer: `@IsInt() @Min(1)` on the input, and `LaundryOrdersService.weigh` throws `BadRequestException('weightGrams must be a positive integer')` before opening a transaction (#155).
- The database `CHECK` `ck_laundry_order_weight_non_negative` still allows `0`, and orders already stored with `0` grams were not rewritten.

## Price preview and pricing

```mermaid
sequenceDiagram
  participant W as Web (order page)
  participant A as API
  W->>A: previewLaundryOrderPrice(input) (debounced)
  A-->>W: lines with unit, rate and amount, plus the total (nothing written)
  Note over W: staff review the estimate
  W->>A: priceLaundryOrder(same input)
  A->>A: same quote helper, inside a transaction
  A-->>W: order PRICED with frozen pricingSnapshot per line
```

*The estimate and the confirmation run the same calculation; only pricing writes.*

- **Preview** (`previewLaundryOrderPrice`, #159) is read-only, for `TENANT_OWNER`, `OPS_MANAGER` and `SCHEDULER` (the same roles as pricing). It runs the same checks, quantity rules, amount function and error order as `priceLaundryOrder`; both go through one private `quote` helper. It works only on a `WEIGHED` order with a recorded weight, and writes nothing: no transaction, lock, line, status, total or audit event. Each line shows the **current** catalog name. A repeated add-on is quoted as its own line, as pricing treats it.
- **Pricing** (`priceLaundryOrder`) writes the lines, the total and a frozen `pricingSnapshot` per line, including `description`: `Service.name` for the base line, `AddOn.name + " (add-on)"` for an add-on line (the same string invoice lines use). Renaming the service or add-on later does not change it. If a name cannot be read in the caller's tenant, pricing fails with 400 and writes nothing.
- **The snapshot is authoritative** for what was charged. `pricingSnapshotPricingRuleId` is a soft pointer with no FK.
- Lines priced before migration `1790956800000-AddLaundryLineDescription` carry the name as it was when the migration ran, not when they were priced. See [database migrations](../development/database-migrations.md#1790956800000-addlaundrylinedescription).
- **Guards.** The preview query is classified in the root-operation inventory, the release-gate role matrix and probes, the tenant-read authorizer sweep, and the laundry/billing schema guard. The release-gate outcome classifier has one rule limited to `previewLaundryOrderPrice`: it reads each line's single `serviceId`/`addOnId` target and never treats the money total as a count.

## Payments and refunds (#39)

Staff record payments and refunds against an invoice; the binding contract is the Accepted [laundry payments spec](../superpowers/specs/2026-11-02-laundry-payments-design.md) and Amendment #39 (§9) to the [laundry invoices spec](../superpowers/specs/2026-09-06-laundry-invoices-design.md#9-amendment-39--payment-recording). This section records the behavior that is easy to get wrong; the spec has the rules and worked examples.

- **Ledger.** Module `payments` owns an append-only `Payment` ledger per invoice. A row is a `PAYMENT` (money in) or a `REFUND` (money out) with a positive amount in minor units; there is no edit or delete. A refund references the payment it returns and cannot exceed that payment's refundable amount.
- **Derived figures.** `Invoice.amountPaidMinorUnits` and `paymentStatus` are never set by a client. They are re-derived from all `COMPLETED` rows inside the write transaction, under a lock on the invoice. The status can now be `UNPAID`, `PARTIALLY_PAID`, `PAID`, `OVERPAID` (net paid above the total) or `REFUNDED` (everything refunded); `VOID` invoices refuse writes.
- **Mutations and roles.** `recordInvoicePayment` is for `TENANT_OWNER`, `OPS_MANAGER`, `FINANCE` and `CUSTOMER_SUPPORT`; `refundInvoicePayment` is for `TENANT_OWNER` and `FINANCE`. Payments are read through the nested `Invoice.payments` connection (oldest first) by all six tenant roles.
- **Idempotency.** Each write carries a client-made UUID `idempotencyKey`, unique per tenant. A replay of the same write returns the existing row; the same key with different content is a conflict.
- **No order coupling.** Recording or refunding a payment does not change the laundry order's status, and order transitions write no payment rows (the order's `PAID` and `REFUNDED` statuses are separate from the invoice's payment status).
- **Web.** One payments panel shows the figures, status, history (with "Load more") and the Record and Refund dialogs on the order page's Invoice and payment section and in the `/app/billing` invoice drawer; see [`apps/web/README.md`](../../apps/web/README.md#invoice-payments-panel). The schema is in [database migrations](../development/database-migrations.md#1791043200000-createpayments).

## Voiding and replacement (#222)

Staff void an invoice that no longer applies: one whose order was cancelled, or one issued with the wrong terms, which they then replace with a new invoice for the same order. The binding contract is the Accepted [invoice voiding spec](../superpowers/specs/2026-12-09-invoice-voiding-design.md) and Amendment #222 (§10) to the [laundry invoices spec](../superpowers/specs/2026-09-06-laundry-invoices-design.md#10-amendment-222--invoice-voiding-and-replacement). This section records the behavior that is easy to get wrong.

- **Who.** `voidInvoice` is for `TENANT_OWNER` and `FINANCE` ([`role-matrix.ts`](../../apps/api/test/release-gate/role-matrix.ts)). A reason is required: stored trimmed, 1–500 characters.
- **No money held.** A void is refused unless the invoice's net paid (`amountPaidMinorUnits`) is zero, read under the same invoice lock as payments and refunds. Refund every payment first. `VOID` is terminal.
- **What it writes.** One transaction sets `paymentStatus = VOID` and the void fields (when, by whom, why) and emits one `invoice.voided` audit event. The laundry order and the payment ledger are not touched.
- **One active invoice per order.** The old one-invoice-per-order rule now counts only non-`VOID` invoices, so `generateInvoiceFromOrder` can issue a replacement under its usual eligibility rules. The replacement gets a new number, and the server sets its `replacesInvoiceId` to the void invoice. Concurrent generations for the same order are refused as a conflict.
- **Web.** The order page shows the active invoice, the void history and the Replaces link; the `/app/billing` drawer shows the void details and the Replaces / Replaced by links. See [`apps/web/README.md`](../../apps/web/README.md#invoice-payments-panel). The schema is in [database migrations](../development/database-migrations.md#hand-written-objects-by-migration).

## Tenancy

Laundry orders, their lines and invoices are tenant-owned (#87). Lines reference services and add-ons through composite tenant FKs, so a tenant cannot price another tenant's order. Invoice numbers are allocated per tenant. See [authentication and tenancy](../architecture/auth-and-tenancy.md).

## History

The delivery slices are listed in [shipped slices](../history/shipped-slices.md#laundry-price-preview--frozen-line-description-159) and their plans in [design records](../superpowers/README.md).
