# Laundry orders

A laundry order is received, weighed, priced from the catalog, paid, processed and handed back. This page covers the lifecycle and the API rules that are easy to get wrong. The binding contract is the Accepted [laundry orders lifecycle spec](../superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md), including Amendments #164 (§8.4) and #42 (§10, collection intake); pricing comes from the [laundry catalog foundation spec](../superpowers/specs/2026-09-06-laundry-catalog-foundation-design.md) and invoices from the [laundry invoices spec](../superpowers/specs/2026-09-06-laundry-invoices-design.md).

Collection and return-delivery trips are specified in the Accepted [laundry logistics spec](../superpowers/specs/2026-12-11-laundry-logistics-design.md) and described under [Collection and return delivery](#collection-and-return-delivery-42). Promotions and discounts are specified in the Accepted [laundry promotions spec](../superpowers/specs/2026-12-26-laundry-promotions-design.md) and described under [Promotions and discounts](#promotions-and-discounts-40). The reports over all of these are specified in the Accepted [laundry reporting spec](../superpowers/specs/2026-12-29-laundry-reporting-design.md) and described under [Reports](#reports-43).

The web screens (list, intake dialog, order page with weighing, services, price review, invoice and payment, lifecycle actions and activity) are documented in [`apps/web/README.md`](../../apps/web/README.md#laundry-list-applaundry).

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> RECEIVED: receiveLaundryOrder (drop-off)
  [*] --> AWAITING_COLLECTION: receiveLaundryOrder (collection)
  AWAITING_COLLECTION --> RECEIVED: collection leg completed or cancelled
  AWAITING_COLLECTION --> CANCELLED: cancelLaundryOrder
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

**Intake method (#42).** `receiveLaundryOrder` takes `intakeMethod`: `DROP_OFF` (the default; the order starts at `RECEIVED`) or `COLLECTION` (staff collect the laundry; the order starts at `AWAITING_COLLECTION` with no lines and no total). It is set at intake and never changes. `AWAITING_COLLECTION` is creation-only: no transition leads into it, and the only ways out are `RECEIVED` and `CANCELLED`. Orders that existed before the migration are `DROP_OFF`.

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

## Collection and return delivery (#42)

Staff book a trip to collect a customer's laundry, and a trip to return finished laundry. The binding contract is the Accepted [laundry logistics spec](../superpowers/specs/2026-12-11-laundry-logistics-design.md), with Amendment #42 (§10) to the [lifecycle spec](../superpowers/specs/2026-09-06-laundry-orders-lifecycle-design.md#10-amendment-42--collection-intake-and-logistics-coupling) and Amendment #42 (§11) to the [invoices spec](../superpowers/specs/2026-09-06-laundry-invoices-design.md#11-amendment-42--logistics-fee-lines). The code is module `logistics` in `apps/api`.

- **Legs.** A leg is one trip, `COLLECTION` or `RETURN_DELIVERY`, with an address copied at booking, a fee, an optional time and an optional assigned staff member. An order has at most one leg per direction. A collection leg exists only for an order received with `intakeMethod = COLLECTION`. A return-delivery leg is required at intake for a `DELIVERY` order, and `createLaundryReturnDeliveryLeg` adds one later to a `DELIVERY` order that has none (for example one received before this slice). In the web, staff pick the address from the customer's saved addresses or type one in. The picker lists the first 100 saved addresses (the server's page maximum) and says so when the customer has more; the address is then typed in.
- **Leg statuses.** `UNSCHEDULED`, `SCHEDULED`, `EN_ROUTE`, `COMPLETED`, `FAILED`, `CANCELLED`. A leg is `SCHEDULED` when intake gives a time, else `UNSCHEDULED`. `FAILED` is not final: scheduling it again makes it `SCHEDULED` (a `RESCHEDULED` event). `COMPLETED` and `CANCELLED` are final. A leg of a closed order is left as it was.
- **Actions and roles.**

  | Action | Mutation | Roles |
  | --- | --- | --- |
  | Schedule or reschedule, assign staff, start, mark failed (reason), cancel (reason), add return delivery | `scheduleLaundryLogisticsLeg`, `assignLaundryLogisticsStaff`, `startLaundryLogisticsLeg`, `failLaundryLogisticsLeg`, `cancelLaundryLogisticsLeg`, `createLaundryReturnDeliveryLeg` | `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER` |
  | Complete | `completeLaundryLogisticsLeg` | the three above and `CUSTOMER_SUPPORT` |
  | Change fee | `changeLaundryLogisticsFee` | `TENANT_OWNER`, `OPS_MANAGER`, `FINANCE` |
  | Read legs and history | `laundryLogistics` | all six tenant roles |
  | Staff to pick from | `assignableLaundryLogisticsStaff` | `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER` |

  A failure or cancellation reason is trimmed, 1–500 characters. Intake accepts the legs' fees for its four roles, but a `CUSTOMER_SUPPORT` intake cannot assign staff.
- **Order coupling.** Completing the collection leg moves the order `AWAITING_COLLECTION` to `RECEIVED`; so does cancelling it. Completing the return-delivery leg moves `AWAITING_DELIVERY` to `COMPLETED`. The leg write, its history row and the order change commit together, under a lock on the order row. While a return-delivery leg is open (not `COMPLETED` or `CANCELLED`), `completeLaundryOrder` from `AWAITING_DELIVERY` is refused; cancel the leg first. If an order is cancelled and its collection completed at the same time, whichever commits second sees the other: a completion after a cancel is refused, and a cancel after a completion succeeds because `RECEIVED` to `CANCELLED` is legal.
- **History.** Every change appends a `LaundryLogisticsEvent` (`CREATED`, `SCHEDULED`, `RESCHEDULED`, `STAFF_ASSIGNED`, `STAFF_UNASSIGNED`, `EN_ROUTE`, `COMPLETED`, `FAILED`, `CANCELLED`, `FEE_CHANGED`) with the leg's state after the change, a per-leg `sequence`, the reason where there is one, and `actorStaff`, the staff member who made the change, recorded apart from `assignedStaff`. Nothing updates or deletes an event. `tenantId` is not exposed.
- **Fees.** A fee is required for each leg (0 is allowed). No command adds a charge: a failed trip or a reschedule keeps the leg's fee, and a cancelled leg keeps it too until it is changed to zero. When an invoice is generated, each leg with a fee above zero becomes one line (see [Invoices](#invoices-and-fee-lines)).
- **Fee lock.** While the order has an active (non-`VOID`) invoice, `changeLaundryLogisticsFee` and a non-zero fee on `createLaundryReturnDeliveryLeg` are refused with a conflict. A zero-fee return leg may still be added. To correct a fee, void the invoice (see [Voiding and replacement](#voiding-and-replacement-222)), change the fee and generate the replacement. Generation and fee changes take the same order lock, so they cannot race.
- **Pay-on-delivery notice.** The order page shows a notice that money is due when the return-delivery leg is `COMPLETED`, the active invoice has `PAY_ON_DELIVERY` terms and its amount due is above zero. Roles that may record payments get a button that opens the Record payment dialog; `SCHEDULER` sees the notice only. Nothing is recorded unless staff submit that dialog.
- **Web.** The intake dialog's collection and delivery blocks, the Logistics section of `/app/laundry/[id]` and its components are in `apps/web/components/laundry/`; the pure rules are in [`packages/web`](../../packages/web/README.md#laundry-presentation-laundry). The schema is in [database migrations](../development/database-migrations.md#1791216000000-createlaundrylogistics).

### Invoices and fee lines

Invoice lines have a `kind`: `ORDER_LINE`, `COLLECTION_FEE` or `RETURN_DELIVERY_FEE`. A fee line has description "Collection" or "Return delivery", quantity 1, unit `FLAT`, and rate and amount equal to the leg's fee; the invoice totals include it, and the order's own total does not. Lines sort by `kind` (order lines first), then `createdAt`, then `id`; `kind` is filterable and sortable. At most one fee line of each kind exists per invoice, and a replacement invoice copies the fees again. `generateInvoiceFromOrder` now runs entirely inside its transaction and refuses an `AWAITING_COLLECTION` order.

**Invoice-total ceiling.** An invoice's subtotal and total are `integer` columns. Generation refuses a total above 2,147,483,647 minor units (₱21,474,836.47) with "Invoice total exceeds the maximum of ₱21,474,836.47", before an invoice number is allocated; nothing is written, and generation succeeds once a fee is lowered. The refusal (400, `BAD_REQUEST`) carries the machine-readable reason `INVOICE_TOTAL_TOO_LARGE` in its body, at `extensions.originalError.reason` in GraphQL (#272 §5). The web console recognises it by that reason, not by the message.

## Customer balance and loyalty figures (#41)

The customer drawer in `/app/customers` shows what a customer owes, what their business amounts to, and their laundry orders. The binding contract is the Accepted [customer history & loyalty spec](../superpowers/specs/2026-12-24-customer-laundry-history-loyalty-design.md). This section records the behavior that is easy to get wrong.

- **Calculated on read.** `customerBalance(customerId)` (module `billing`) and `customerLoyalty(customerId)` (module `loyalty`) store nothing: there is no table, counter, sync or backfill. Payments recorded before this feature count.
- **Balance.** `outstandingMinorUnits` adds up what is still due and `creditMinorUnits` adds up what was overpaid, over the customer's invoices except `VOID` and `REFUNDED`. The two are never netted. Both use the same amount-due rule as `Invoice.amountDueMinorUnits` (`billing/domain/invoice-amount-due.ts`), so a partial refund on a paid invoice is outstanding again.
- **Loyalty.** `paidTransactionCount` counts orders, not invoices or payments, that still hold money after refunds, so a deposit counts. `lifetimeSpendMinorUnits` is the money kept, including an overpayment until it is refunded. The figures are informational: there are no points, tiers or rewards.
- **Order status is ignored.** A cancelled order's unpaid invoice stays outstanding until it is voided.
- **One-way dependency.** `loyalty` reads billing's `RetainedAmountReader`; no other module may import `loyalty` (`loyalty/tests/loyalty.import-boundary.spec.ts`), so a loyalty fault cannot block a payment or refund.
- **Amounts are `Float` in GraphQL**, always whole minor units, because a customer's sum can pass the 32-bit `Int`. A sum beyond `Number.MAX_SAFE_INTEGER` fails instead of being rounded.
- **Roles.** The five roles that can open a customer; `FINANCE` is not one of them. A missing customer and another tenant's customer are both `null`.
- **Web.** See [`apps/web/README.md`](../../apps/web/README.md#customer-drawer-appcustomers).

## Promotions and discounts (#40)

Staff take money off a priced laundry order through a promotion. The binding contract is the Accepted [laundry promotions spec](../superpowers/specs/2026-12-26-laundry-promotions-design.md). The code is module `promotions` in `apps/api`.

- **Promotion and applied promotion.** A `Promotion` is mutable tenant master data: a name, an optional code, a percentage or fixed amount, a start and an optional end, optional minimum order amount, minimum weight and service, optional total and per-customer limits, and a stored `ACTIVE` or `INACTIVE` status. Applying one writes an `AppliedPromotion`: an immutable snapshot of the promotion's terms and of the computed discount, with a soft pointer back to the promotion. Editing, deactivating or reactivating a promotion never changes an applied promotion or an invoice. A promotion cannot be deleted; deactivate it instead.
- **Discount.** The base is the order's `totalMinorUnits` (the lines total). Collection and return-delivery fees are never discounted and never count towards the minimum amount. A percentage is stored in basis points and rounds half up to a whole minor unit (15% of ₱333.33 is ₱50.00). A fixed amount is capped at the base. A computed discount of 0 is refused.
- **One per order.** An order has at most one in-effect applied promotion. This is an application rule under the order lock; the database has no unique constraint for it.
- **Applying.** Staff apply by code (trimmed, matched ignoring case, within the tenant) or by selection. Only a promotion without a code can be applied by selection; a promotion with a code is applied only by entering it. Eligibility is an ordered list of rules and the first failing rule decides the refusal. Dates are judged against one server clock reading taken after the locks are held: a promotion can be applied exactly at `startsAt` and not exactly at `endsAt`. Eligibility is checked only at apply time, so later edits, deactivation or an end date passing never change an applied promotion, and invoice generation does not re-check it.
- **Changeable order.** A promotion can be applied or removed only while the order is billable (it has a total and is not `AWAITING_COLLECTION`, `CANCELLED`, `REJECTED`, `LOST`, `DAMAGED` or `REFUNDED`) and has no active (non-`VOID`) invoice. To change the promotion on an invoiced order, void the invoice first; the replacement invoice copies the discount again.
- **Removing.** Removal sets the removal fields, keeps the row and lowers the promotion's redemption count by one. A use is released only by staff removal: cancelling or rejecting an order, or voiding an invoice, releases nothing.
- **Limits.** Apply and remove lock the order row, then the promotion row, so the total and per-customer limits hold under concurrent applications. Lowering a limit below current use is allowed and blocks further use.
- **Invoice.** Generation copies the applied discount onto the invoice: `discountMinorUnits`, and the new nullable `discountDescription` (for example "Welcome 10% (WELCOME10)") and `appliedPromotionId`. The invoice total is the subtotal minus the discount. Invoices generated before this slice have discount 0 and both new fields null. The order's lines and `totalMinorUnits` are unchanged, and there is no discount line among the invoice lines. A promotion that takes the whole total of an order with no fees produces an invoice with total 0, which stays `UNPAID` with an amount due of 0 (#39).
- **Roles.**

  | Action | Operations | Roles |
  | --- | --- | --- |
  | Manage | `createPromotion`, `updatePromotion`, `deactivatePromotion`, `reactivatePromotion` | `TENANT_OWNER`, `OPS_MANAGER` |
  | Apply and remove | `applyPromotionToLaundryOrder`, `removePromotionFromLaundryOrder`, `selectablePromotionsForLaundryOrder` | `TENANT_OWNER`, `OPS_MANAGER`, `SCHEDULER`, `FINANCE` |
  | Read | `promotions`, `promotion`, `laundryOrderAppliedPromotion` | all six tenant roles |

- **Refusals.** A refusal is a 400 `BAD_REQUEST` carrying a machine-readable reason at `extensions.originalError.reason` (#272 §5), for example `ORDER_NOT_BILLABLE`, `ORDER_HAS_ACTIVE_INVOICE`, `ORDER_HAS_PROMOTION`, `PROMOTION_CODE_UNKNOWN`, `PROMOTION_USAGE_LIMIT_REACHED`. A duplicate code is a 409 with `PROMOTION_CODE_TAKEN`. A missing order, or another tenant's, is not found. The web console recognises a refusal by its reason, never by its message.
- **Audit.** `promotion.created`, `promotion.updated`, `promotion.deactivated`, `promotion.reactivated`, `promotion.applied` and `promotion.removed`, one per successful write and none for an idempotent no-op.
- **Web.** The `/app/promotions` page and the order page's Promotion section are in [`apps/web/README.md`](../../apps/web/README.md#promotions-apppromotions). The Promotion section shows once the order is priced:
  - **In effect:** the promotion's name, code and discount, and the order total after the discount (before fees). Roles that may apply get Remove, confirmed, while the order is changeable.
  - **None, and the order is changeable:** roles that may apply get a code field and a list of the selectable promotions (those without a code that would pass the rules now). A refusal shows a message specific to its reason next to the field; an outcome the page does not recognise shows a generic failure message.
  - **Not changeable:** read-only, with a hint to void the invoice when an active invoice is the reason.
  - **Refused because of an active invoice the page did not show**, for example one generated in another tab: the page reloads the order's invoices, and the section becomes read-only with that hint. If the reload fails, the section is read-only with the refusal message until the user reloads the page. That message ends when the order is cancelled or otherwise allows no promotion change. If the control the user had is gone, keyboard focus moves to the text that explains why (#292, [spec](../superpowers/specs/2026-12-29-promotion-refusal-invoice-refresh-design.md)).

  The invoice card on the order page and the `/app/billing` drawer show a Discount row, with the description, when the discount is above 0.
- **No cron.** Promotion state (Running, Scheduled, Ended, Used up, Inactive) is derived on read from the stored status, the dates and the counts. The schema is in [database migrations](../development/database-migrations.md#1791302400000-createpromotions).

## Reports (#43)

Eight read-only reports show a period's billing, money received, work done, services, discounts, customers and deliveries. The binding contract is the Accepted [laundry reporting spec](../superpowers/specs/2026-12-29-laundry-reporting-design.md); its §4.12 has a worked example. The code is module `reporting` in `apps/api`, and the page is `/app/reports`.

- **Who.** `TENANT_OWNER`, `OPS_MANAGER`, `FINANCE` and `ANALYST`, for all eight. The API refuses every other role. `FINANCE` sees customer names in the ranking but cannot open a customer.
- **The reports.**

  | Query | Shows | Placed in the period by |
  | --- | --- | --- |
  | `laundryPeriodSummary` | Billed amounts, payments, and orders and weight, in total and by day, week or month | Each figure's own date: invoice issue date, payment date, or the time the order was priced |
  | `laundryPaymentReport` | Received, refunded and kept, in total and for every payment method | Payment date |
  | `laundryReceivablesReport` | How the invoices billed in the period stand today: count, net and paid to date for each payment status, plus outstanding and credit | Invoice issue date |
  | `laundryServiceUsageReport` | One row per service or add-on: orders, weight, items and line amount | Time the order was priced |
  | `laundryPromotionUsageReport` | One row per promotion: invoices, customers and discount billed | Invoice issue date |
  | `laundryCustomerActivity` | Customers with an order, customers who paid, and orders created | Order creation date and payment date |
  | `laundryCustomerRanking` | Customers by money kept (the default) or by orders created | Payment date and order creation date |
  | `laundryDeliveryReport` | For collection and for return delivery: trips requested, completed, failed and cancelled, and fees billed | Time of the trip event; invoice issue date for fees |

- **What the words mean.**
  - **Gross** is services and add-ons. **Fees** are collection and return-delivery fees. **Subtotal** is gross plus fees, and **net** is subtotal minus **discount**. Net is what was billed, not what was received.
  - **Received** and **refunded** are completed payments and refunds. **Kept** is received minus refunded, and is negative when more was refunded in the period than received.
  - **Outstanding** and **credit** use billing's own amount-due rule, leave out `VOID` and `REFUNDED` invoices, and are never netted against each other.
  - No figure is called just "total" or "revenue".
- **What is left out.** `VOID` invoices are in no billed figure. `CANCELLED` orders are in neither volume nor usage. `CANCELLED` and `REJECTED` orders are not counted as created. Lost, damaged and refunded orders stay in.
- **Two order counts.** "Orders" in the summary and in usage means orders priced in the period. "Orders created" in customer activity and the ranking means orders created in it, priced or not.
- **Dates.** A start and an end date, both included, as `YYYY-MM-DD` in Asia/Manila, whatever the server's or browser's time zone. A report covers 1 to 366 days, from 2000-01-01 to 2099-12-31. Future dates are allowed. Weeks start on Monday, and a week or month that crosses an edge of the range is cut there. A bad range is a 400 `BAD_REQUEST` before any data is read.
- **Figures are as recorded now.** Nothing is stored; each report is calculated when it is read. Editing the catalog, prices or promotions never changes a figure, because amounts and item names come from frozen snapshots. The ranking shows the customer's current name. A past period can still change when one of these is recorded later:
  - an invoice is voided: it leaves the billed figures of the period it was issued in;
  - an order is cancelled or rejected;
  - a payment or refund is recorded with a date in that period;
  - any payment or refund, whatever its date, on an invoice billed in that period: paid and unpaid shows today's standing, not the standing on the last day of the range.

  Trip counts never change for a past period. The reports cannot show figures as they stood on an earlier date.
- **Figures that agree, and figures that need not.** For one range, the payment, discount, fee and net figures of the detailed reports add up to the period summary's. Two pairs need not match: line amount in usage is work priced, not work billed; and the discount report counts billed discounts, so it can differ from the uses shown on the promotions page.
- **Failing instead of guessing.** A report fails, rather than leave money out, when a discounted invoice cannot be traced to its promotion, when a paid invoice's customer cannot be found, or when a sum passes `Number.MAX_SAFE_INTEGER`. The client gets "The report could not be calculated"; the cause is only in the server log. Every query is nullable, so the other reports in the same document still answer.
- **One snapshot.** All reports in one GraphQL request read the same snapshot of committed data. Separate requests may fall on either side of a write, and the web page sends one request per report. See the [architecture overview](../architecture/overview.md#reporting).
- **Lists.** Usage, promotion usage and the ranking are paged: 20 rows by default, 100 at most, with `totalCount`. They have a fixed order and no `filter` or `sorting`. Money and weight are `Float` in GraphQL, always whole minor units and grams.
- **Not included.** Exports, printing, saved or scheduled reports, charts, bookings and cleaning jobs, tax, cost and profit, closed accounting periods, and reports across tenants.
- **Web.** See [`apps/web/README.md`](../../apps/web/README.md#reports-appreports). The indexes behind the reports are in [database migrations](../development/database-migrations.md#1791388800000-addlaundryreportingindexes).

## Tenancy

Laundry orders, their lines and invoices are tenant-owned (#87). Lines reference services and add-ons through composite tenant FKs, so a tenant cannot price another tenant's order. Invoice numbers are allocated per tenant. See [authentication and tenancy](../architecture/auth-and-tenancy.md).

## History

The delivery slices are listed in [shipped slices](../history/shipped-slices.md#laundry-price-preview--frozen-line-description-159) and their plans in [design records](../superpowers/README.md).
