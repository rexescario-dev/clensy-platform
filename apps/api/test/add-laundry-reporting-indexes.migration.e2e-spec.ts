import { randomUUID } from 'crypto';
import { DataSource, QueryRunner } from 'typeorm';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import { AddLaundryReportingIndexes1791388800000 } from '../src/platform/database/migrations/1791388800000-AddLaundryReportingIndexes';
import { migrationsBefore } from './helpers/migration-db';
import {
  e2eConnectionOptions,
  ScratchDatabases,
} from './support/e2e-connection';

// One registry per file: scratch databases are created and dropped only
// through it (E2E isolation spec §4.5 item 2, invariant 4).
const scratch = new ScratchDatabases();

// The three indexes of plan decision P7, as PostgreSQL reports them, sorted
// by name.
const NEW_INDEXES = [
  'CREATE INDEX idx_laundry_logistics_event_tenant_occurred ON public.laundry_logistics_event_entity USING btree ("tenantId", "occurredAt")',
  'CREATE INDEX idx_laundry_order_line_tenant_created ON public.laundry_order_line_entity USING btree ("tenantId", "createdAt")',
  'CREATE INDEX idx_payment_tenant_paid ON public.payment_entity USING btree ("tenantId", "paidAt")',
];

const INDEXED_TABLES = [
  'laundry_logistics_event_entity',
  'laundry_order_line_entity',
  'payment_entity',
];

interface Schema {
  columns: string[];
  constraints: string[];
  extensions: string[];
  functions: string[];
  indexes: string[];
  sequences: string[];
  triggers: string[];
  types: string[];
}

// #43 (laundry reporting spec §4.10; plan decision P7): three plain indexes
// that support the report range filters, and no other schema change.
// Throwaway database migrated to just before the migration, with a row in
// each indexed table. Sequential cases.
describe('AddLaundryReportingIndexes migration (real Postgres)', () => {
  const database = scratch.generate();
  const migration = new AddLaundryReportingIndexes1791388800000();
  let admin: DataSource;
  let dataSource: DataSource;
  let queryRunner: QueryRunner;
  let schemaBefore: Schema;
  let rowsBefore: unknown[];

  async function inTransaction(run: (r: QueryRunner) => Promise<void>) {
    await queryRunner.startTransaction();
    try {
      await run(queryRunner);
      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    }
  }

  async function lines(sql: string): Promise<string[]> {
    const rows: { line: string }[] = await dataSource.query(sql);
    return rows.map((r) => r.line);
  }

  async function schema(): Promise<Schema> {
    return {
      columns: await lines(
        `SELECT concat_ws(' ', "table_name", "column_name", "data_type", "is_nullable", "column_default") AS "line" FROM information_schema.columns WHERE "table_schema" = 'public' ORDER BY "table_name", "column_name"`,
      ),
      constraints: await lines(
        `SELECT concat_ws(' ', "conrelid"::regclass::text, "conname", pg_get_constraintdef("oid")) AS "line" FROM pg_constraint WHERE "connamespace" = 'public'::regnamespace ORDER BY "conrelid"::regclass::text, "conname"`,
      ),
      extensions: await lines(
        `SELECT concat_ws(' ', "extname", "extversion") AS "line" FROM pg_extension ORDER BY "extname"`,
      ),
      functions: await lines(
        `SELECT concat_ws(' ', "oid"::regprocedure::text, "prosrc") AS "line" FROM pg_proc WHERE "pronamespace" = 'public'::regnamespace ORDER BY "oid"::regprocedure::text`,
      ),
      indexes: await lines(
        `SELECT "indexdef" AS "line" FROM pg_indexes WHERE "schemaname" = 'public' ORDER BY "indexname"`,
      ),
      sequences: await lines(
        `SELECT concat_ws(' ', "sequencename", "data_type", "start_value", "increment_by") AS "line" FROM pg_sequences WHERE "schemaname" = 'public' ORDER BY "sequencename"`,
      ),
      triggers: await lines(
        `SELECT pg_get_triggerdef("oid") AS "line" FROM pg_trigger WHERE NOT "tgisinternal" ORDER BY pg_get_triggerdef("oid")`,
      ),
      types: await lines(
        `SELECT "typname" AS "line" FROM pg_type WHERE "typnamespace" = 'public'::regnamespace ORDER BY "typname"`,
      ),
    };
  }

  async function rows(): Promise<unknown[]> {
    const result: unknown[] = [];
    for (const table of INDEXED_TABLES) {
      result.push(
        await dataSource.query(`SELECT * FROM "${table}" ORDER BY "id"`),
      );
    }
    return result;
  }

  // One priced order with a line, its invoice and a payment, and one
  // logistics leg with an event.
  async function seed(): Promise<void> {
    const [staff, customer, service, order, invoice, leg] = Array.from(
      { length: 6 },
      () => randomUUID(),
    );
    await dataSource.query(
      `INSERT INTO "admin_user_entity" ("id", "email", "passwordHash", "role", "scope", "tenantId") VALUES ($1, $2, 'x', 'OPS_MANAGER', 'TENANT', $3)`,
      [staff, `${staff}@example.com`, BOOTSTRAP_TENANT_ID],
    );
    await dataSource.query(
      `INSERT INTO "customer_entity" ("id", "tenantId", "fullName", "email", "phone") VALUES ($1, $2, 'Report Customer', $3, '555-0100')`,
      [customer, BOOTSTRAP_TENANT_ID, `${customer}@example.com`],
    );
    await dataSource.query(
      `INSERT INTO "service_entity" ("id", "tenantId", "name", "durationMinutes") VALUES ($1, $2, 'Report Wash', 60)`,
      [service, BOOTSTRAP_TENANT_ID],
    );
    await dataSource.query(
      `INSERT INTO "laundry_order_entity" ("id", "customerId", "tenantId", "fulfillmentType", "status", "weightGrams", "totalMinorUnits") VALUES ($1, $2, $3, 'DELIVERY', 'PRICED', 1000, 1500)`,
      [order, customer, BOOTSTRAP_TENANT_ID],
    );
    await dataSource.query(
      `INSERT INTO "laundry_order_line_entity" ("id", "tenantId", "laundryOrderId", "serviceId", "pricingSnapshotDescription", "pricingSnapshotRateMinorUnits", "pricingSnapshotUnit", "pricingSnapshotQuantity", "pricingSnapshotAmountMinorUnits", "pricingSnapshotMinimumChargeApplied") VALUES ($1, $2, $3, $4, 'Report Wash', 1500, 'FLAT', 1, 1500, false)`,
      [randomUUID(), BOOTSTRAP_TENANT_ID, order, service],
    );
    await dataSource.query(
      `INSERT INTO "invoice_entity" ("id", "tenantId", "invoiceNumber", "laundryOrderId", "customerId", "subtotalMinorUnits", "discountMinorUnits", "totalMinorUnits", "amountPaidMinorUnits", "paymentStatus", "paymentTerms", "issueDate") VALUES ($1, $2, 'INV-2026-000001', $3, $4, 1500, 0, 1500, 500, 'PARTIALLY_PAID', 'PAY_NOW', now())`,
      [invoice, BOOTSTRAP_TENANT_ID, order, customer],
    );
    await dataSource.query(
      `INSERT INTO "payment_entity" ("id", "tenantId", "invoiceId", "type", "method", "amountMinorUnits", "status", "paidAt", "recordedByStaffId", "idempotencyKey") VALUES ($1, $2, $3, 'PAYMENT', 'CASH', 500, 'COMPLETED', now(), $4, $5)`,
      [randomUUID(), BOOTSTRAP_TENANT_ID, invoice, staff, randomUUID()],
    );
    await dataSource.query(
      `INSERT INTO "laundry_logistics_entity" ("id", "tenantId", "laundryOrderId", "direction", "addressLabel", "addressLine1", "city", "region", "postalCode", "feeMinorUnits", "status") VALUES ($1, $2, $3, 'COLLECTION', 'Home', '1 Ayala Avenue', 'Makati', 'NCR', '1200', 5000, 'UNSCHEDULED')`,
      [leg, BOOTSTRAP_TENANT_ID, order],
    );
    await dataSource.query(
      `INSERT INTO "laundry_logistics_event_entity" ("id", "tenantId", "legId", "sequence", "type", "status", "feeMinorUnits", "actorStaffId") VALUES ($1, $2, $3, 1, 'CREATED', 'UNSCHEDULED', 5000, $4)`,
      [randomUUID(), BOOTSTRAP_TENANT_ID, leg, staff],
    );
  }

  beforeAll(async () => {
    admin = new DataSource(e2eConnectionOptions());
    await admin.initialize();
    await scratch.create(admin, database);
    dataSource = new DataSource({
      ...e2eConnectionOptions(database),
      migrations: migrationsBefore('1791388800000'),
    });
    await dataSource.initialize();
    await dataSource.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await dataSource.runMigrations();
    queryRunner = dataSource.createQueryRunner();
    await seed();
    schemaBefore = await schema();
    rowsBefore = await rows();
  }, 120_000);

  afterAll(async () => {
    await queryRunner?.release();
    if (dataSource?.isInitialized) {
      await dataSource.destroy();
    }
    if (admin) {
      await scratch.drop(admin, database);
    }
    if (admin?.isInitialized) {
      await admin.destroy();
    }
  });

  // The schema after `up`: what was there before, plus the three indexes.
  async function expectOnlyTheIndexesAdded(): Promise<void> {
    const after = await schema();
    expect(
      after.indexes.filter((def) => !schemaBefore.indexes.includes(def)).sort(),
    ).toEqual(NEW_INDEXES);
    expect({
      ...after,
      indexes: after.indexes.filter((def) => !NEW_INDEXES.includes(def)),
    }).toEqual(schemaBefore);
    expect(await rows()).toEqual(rowsBefore);
  }

  it('M1. up() creates exactly the three indexes on a populated database and nothing else', async () => {
    expect(rowsBefore.map((r) => (r as unknown[]).length)).toEqual([1, 1, 1]);
    await inTransaction((r) => migration.up(r));
    await expectOnlyTheIndexesAdded();
  });

  it('M1. down() removes them and restores the previous schema, keeping the data', async () => {
    expect((await schema()).indexes).toEqual(
      expect.arrayContaining(NEW_INDEXES),
    );
    await inTransaction((r) => migration.down(r));
    expect(await schema()).toEqual(schemaBefore);
    expect(await rows()).toEqual(rowsBefore);
  });

  it('M1. up() applies again after down()', async () => {
    await inTransaction((r) => migration.up(r));
    await expectOnlyTheIndexesAdded();
  });
});
