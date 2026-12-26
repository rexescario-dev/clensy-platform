import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { TenantEntity } from '../src/modules/admins/infrastructure/persistence/tenant.entity';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import { e2eConnectionOptions } from './support/e2e-connection';
import {
  createTestTenant,
  removeTestTenants,
} from './helpers/seed-tenant-admin';

const BOOTSTRAP_COUNTED = [
  'laundry_order_entity',
  'laundry_order_line_entity',
  'invoice_entity',
  'invoice_line_entity',
  'invoice_number_counter',
  'payment_entity',
  'laundry_logistics_entity',
  'laundry_logistics_event_entity',
  'promotion_entity',
  'applied_promotion_entity',
] as const;

// #87 Task 1 Step 5 (F8): `removeTestTenants` removes a test tenant's whole
// laundry/billing graph — order, lines, invoice, invoice lines and counter
// row — without a RESTRICT FK blocking it, and never touches the bootstrap
// tenant's rows. #39 (decision s): the graph includes a `COMPLETED`
// `PAYMENT` and a `REFUND` of it, recorded by the tenant's own admin, which
// exercises `fk_payment_refunded_payment`, `fk_payment_invoice_tenant` and
// `fk_payment_recorded_by_staff_tenant` (all RESTRICT) during removal.
// #42 (decision u): the graph includes a logistics leg on the order,
// assigned to the tenant's admin, with one event acted by that admin, which
// exercises `fk_laundry_logistics_order_tenant`,
// `fk_laundry_logistics_assigned_staff_tenant`,
// `fk_laundry_logistics_event_leg_tenant` and
// `fk_laundry_logistics_event_actor_tenant` (all RESTRICT) during removal.
// #40 (plan P9): the graph includes a promotion targeting the tenant's
// service and a removed applied promotion on the order, for the order's
// customer, applied and removed by the tenant's admin, which exercises
// `fk_promotion_service_tenant`, `fk_applied_promotion_order_tenant`,
// `fk_applied_promotion_customer_tenant`,
// `fk_applied_promotion_applied_by_tenant` and
// `fk_applied_promotion_removed_by_tenant` (all RESTRICT) during removal.
describe('removeTestTenants — laundry & billing rows (#87)', () => {
  let dataSource: DataSource;
  let billingLock: BillingDbTestLock;
  let laundryLock: LaundryDbTestLock;

  beforeAll(async () => {
    dataSource = new DataSource({
      ...e2eConnectionOptions(),
      entities: [TenantEntity],
    });
    await dataSource.initialize();
    billingLock = await acquireBillingDbTestLock(dataSource);
    laundryLock = await acquireLaundryDbTestLock(dataSource);
  });

  afterAll(async () => {
    await laundryLock?.release();
    await billingLock?.release();
    await dataSource?.destroy();
  });

  const count = async (sql: string, params: unknown[]): Promise<number> =>
    (await dataSource.query(sql, params))[0].count;

  const bootstrapState = async () => {
    const counts: Record<string, number> = {};
    for (const table of BOOTSTRAP_COUNTED) {
      counts[table] =
        table === 'invoice_line_entity'
          ? await count(
              `SELECT COUNT(*)::int AS "count" FROM "invoice_line_entity" l JOIN "invoice_entity" i ON i."id" = l."invoiceId" WHERE i."tenantId" = $1`,
              [BOOTSTRAP_TENANT_ID],
            )
          : await count(
              `SELECT COUNT(*)::int AS "count" FROM "${table}" WHERE "tenantId" = $1`,
              [BOOTSTRAP_TENANT_ID],
            );
    }
    const counter: unknown = await dataSource.query(
      `SELECT "lastValue" FROM "invoice_number_counter" WHERE "tenantId" = $1`,
      [BOOTSTRAP_TENANT_ID],
    );
    return { counter, counts };
  };

  it('removes the tenant’s orders, lines, invoices, invoice lines, counter row, payments, refunds, logistics legs and events, promotions and applied promotions', async () => {
    const before = await bootstrapState();

    const tenantId = await createTestTenant(dataSource);
    const customer = randomUUID();
    const service = randomUUID();
    const addOn = randomUUID();
    const order = randomUUID();
    const invoice = randomUUID();
    const staff = randomUUID();
    const payment = randomUUID();
    const refund = randomUUID();
    const leg = randomUUID();
    const legEvent = randomUUID();
    const promotion = randomUUID();
    const appliedPromotion = randomUUID();
    await dataSource.query(
      `INSERT INTO "customer_entity" ("id", "tenantId", "fullName", "email", "phone") VALUES ($1, $2, 'Cleanup Customer', $3, '555-0100')`,
      [customer, tenantId, `cleanup-${customer}@example.com`],
    );
    await dataSource.query(
      `INSERT INTO "service_entity" ("id", "tenantId", "name", "durationMinutes") VALUES ($1, $2, $3, 60)`,
      [service, tenantId, `Cleanup Wash ${service}`],
    );
    await dataSource.query(
      `INSERT INTO "add_on_entity" ("id", "tenantId", "name", "priceMinorUnits") VALUES ($1, $2, $3, 500)`,
      [addOn, tenantId, `Cleanup Fold ${addOn}`],
    );
    await dataSource.query(
      `INSERT INTO "laundry_order_entity" ("id", "tenantId", "customerId", "fulfillmentType", "status", "weightGrams", "totalMinorUnits") VALUES ($1, $2, $3, 'PICKUP', 'PRICED', 1000, 1500)`,
      [order, tenantId, customer],
    );
    for (const [serviceId, addOnId] of [
      [service, null],
      [null, addOn],
    ]) {
      await dataSource.query(
        `INSERT INTO "laundry_order_line_entity" ("tenantId", "laundryOrderId", "serviceId", "addOnId", "pricingSnapshotRateMinorUnits", "pricingSnapshotUnit", "pricingSnapshotQuantity", "pricingSnapshotAmountMinorUnits", "pricingSnapshotMinimumChargeApplied", "pricingSnapshotDescription") VALUES ($1, $2, $3, $4, 1000, 'FLAT', 1, 1000, false, 'Wash')`,
        [tenantId, order, serviceId, addOnId],
      );
    }
    await dataSource.query(
      `INSERT INTO "invoice_entity" ("id", "tenantId", "invoiceNumber", "laundryOrderId", "customerId", "subtotalMinorUnits", "discountMinorUnits", "totalMinorUnits", "amountPaidMinorUnits", "paymentStatus", "paymentTerms", "issueDate") VALUES ($1, $2, 'INV-2026-000001', $3, $4, 1500, 0, 1500, 0, 'UNPAID', 'PAY_NOW', now())`,
      [invoice, tenantId, order, customer],
    );
    await dataSource.query(
      `INSERT INTO "invoice_line_entity" ("invoiceId", "description", "quantity", "unit", "rateMinorUnits", "amountMinorUnits") VALUES ($1, 'Wash', 1, 'FLAT', 1500, 1500)`,
      [invoice],
    );
    await dataSource.query(
      `INSERT INTO "invoice_number_counter" ("tenantId", "lastValue") VALUES ($1, 1)`,
      [tenantId],
    );
    await dataSource.query(
      `INSERT INTO "admin_user_entity" ("id", "email", "passwordHash", "role", "scope", "tenantId") VALUES ($1, $2, 'x', 'FINANCE', 'TENANT', $3)`,
      [staff, `cleanup-${staff}@example.com`, tenantId],
    );
    for (const [id, type, refundedPaymentId] of [
      [payment, 'PAYMENT', null],
      [refund, 'REFUND', payment],
    ]) {
      await dataSource.query(
        `INSERT INTO "payment_entity" ("id", "tenantId", "invoiceId", "type", "method", "amountMinorUnits", "status", "paidAt", "refundedPaymentId", "recordedByStaffId", "idempotencyKey") VALUES ($1, $2, $3, $4, 'CASH', 500, 'COMPLETED', now(), $5, $6, $7)`,
        [id, tenantId, invoice, type, refundedPaymentId, staff, randomUUID()],
      );
    }

    await dataSource.query(
      `INSERT INTO "laundry_logistics_entity" ("id", "tenantId", "laundryOrderId", "direction", "addressLabel", "addressLine1", "city", "region", "postalCode", "feeMinorUnits", "scheduledAt", "assignedStaffId", "status") VALUES ($1, $2, $3, 'RETURN_DELIVERY', 'Home', '1 Cleanup Street', 'Cleanup City', 'CC', '0000', 5000, now(), $4, 'SCHEDULED')`,
      [leg, tenantId, order, staff],
    );
    await dataSource.query(
      `INSERT INTO "laundry_logistics_event_entity" ("id", "tenantId", "legId", "sequence", "type", "status", "scheduledAt", "assignedStaffId", "feeMinorUnits", "actorStaffId") VALUES ($1, $2, $3, 1, 'CREATED', 'UNSCHEDULED', NULL, NULL, 5000, $4)`,
      [legEvent, tenantId, leg, staff],
    );

    await dataSource.query(
      `INSERT INTO "promotion_entity" ("id", "tenantId", "name", "code", "discountType", "discountValue", "startsAt", "status", "serviceId", "redemptionCount") VALUES ($1, $2, 'Cleanup Promotion', 'CLEANUP', 'PERCENTAGE', 1000, now(), 'ACTIVE', $3, 0)`,
      [promotion, tenantId, service],
    );
    await dataSource.query(
      `INSERT INTO "applied_promotion_entity" ("id", "tenantId", "laundryOrderId", "customerId", "promotionId", "name", "code", "discountType", "discountValue", "discountBaseMinorUnits", "discountMinorUnits", "appliedAt", "appliedBy", "removedAt", "removedBy") VALUES ($1, $2, $3, $4, $5, 'Cleanup Promotion', 'CLEANUP', 'PERCENTAGE', 1000, 1500, 150, now(), $6, now(), $6)`,
      [appliedPromotion, tenantId, order, customer, promotion, staff],
    );

    await expect(
      removeTestTenants(dataSource, [tenantId]),
    ).resolves.toBeUndefined();

    for (const [sql, params] of [
      [
        `SELECT COUNT(*)::int AS "count" FROM "laundry_order_entity" WHERE "tenantId" = $1`,
        [tenantId],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "laundry_order_line_entity" WHERE "tenantId" = $1 OR "laundryOrderId" = $2`,
        [tenantId, order],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "invoice_entity" WHERE "tenantId" = $1 OR "id" = $2`,
        [tenantId, invoice],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "invoice_line_entity" WHERE "invoiceId" = $1`,
        [invoice],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "invoice_number_counter" WHERE "tenantId" = $1`,
        [tenantId],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "payment_entity" WHERE "tenantId" = $1 OR "id" = ANY($2)`,
        [tenantId, [payment, refund]],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "laundry_logistics_entity" WHERE "tenantId" = $1 OR "id" = $2`,
        [tenantId, leg],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "laundry_logistics_event_entity" WHERE "tenantId" = $1 OR "id" = $2`,
        [tenantId, legEvent],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "promotion_entity" WHERE "tenantId" = $1 OR "id" = $2`,
        [tenantId, promotion],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "applied_promotion_entity" WHERE "tenantId" = $1 OR "id" = $2`,
        [tenantId, appliedPromotion],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "admin_user_entity" WHERE "tenantId" = $1`,
        [tenantId],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "customer_entity" WHERE "tenantId" = $1`,
        [tenantId],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "service_entity" WHERE "tenantId" = $1`,
        [tenantId],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "add_on_entity" WHERE "tenantId" = $1`,
        [tenantId],
      ],
      [
        `SELECT COUNT(*)::int AS "count" FROM "tenant_entity" WHERE "id" = $1`,
        [tenantId],
      ],
    ] as const) {
      expect({ sql, remaining: await count(sql, [...params]) }).toEqual({
        sql,
        remaining: 0,
      });
    }

    expect(await bootstrapState()).toEqual(before);
  });
});
