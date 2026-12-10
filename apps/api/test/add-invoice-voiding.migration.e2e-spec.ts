import { randomUUID } from 'crypto';
import { DataSource, QueryRunner } from 'typeorm';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import { AddInvoiceVoiding1791129600000 } from '../src/platform/database/migrations/1791129600000-AddInvoiceVoiding';
import { migrationsBefore } from './helpers/migration-db';
import {
  e2eConnectionOptions,
  ScratchDatabases,
} from './support/e2e-connection';

// One registry per file: scratch databases are created and dropped only
// through it (E2E isolation spec §4.5 item 2, invariant 4).
const scratch = new ScratchDatabases();

const VOID_COLUMNS = [
  'voidedAt',
  'voidedByStaffId',
  'voidReason',
  'replacesInvoiceId',
];

const NEW_CONSTRAINTS = [
  'ck_invoice_replaces_not_self',
  'ck_invoice_void_fields',
  'fk_invoice_replaces_invoice',
  'fk_invoice_voided_by_staff_tenant',
  'uq_invoice_id_order_tenant',
];

const NEW_INDEXES = [
  'uq_invoice_active_laundry_order',
  'uq_invoice_replaces_invoice',
];

interface InvoiceRow {
  orderId: string;
  replacesInvoiceId?: string | null;
  tenantId: string;
  // When set, the row is inserted VOID with all three void fields.
  voidedBy?: string;
}

// Invoice Voiding spec §4.8 (#222; Amendment #222 §10.1 items 1, 4): the four
// nullable columns, `uq_invoice_laundry_order` replaced by the partial
// `uq_invoice_active_laundry_order`, `ck_invoice_void_fields`, the composite
// FKs `fk_invoice_voided_by_staff_tenant` / `fk_invoice_replaces_invoice`
// (target `uq_invoice_id_order_tenant`), `uq_invoice_replaces_invoice` and
// the self-reference CHECK; `down()` refuses while voiding data exists.
// Throwaway database migrated to just before it. Sequential cases.
describe('AddInvoiceVoiding migration (real Postgres)', () => {
  const database = scratch.generate();
  const migration = new AddInvoiceVoiding1791129600000();
  let admin: DataSource;
  let dataSource: DataSource;
  let queryRunner: QueryRunner;

  const secondTenant = randomUUID();
  let staff: string;
  let secondStaff: string;
  const seededInvoices: string[] = [];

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

  // Runs `run` in a transaction that is always rolled back, so a case can
  // build a state the constraints forbid (by dropping one first) without
  // leaving anything behind.
  async function inRolledBackTransaction(
    run: (r: QueryRunner) => Promise<void>,
  ) {
    await queryRunner.startTransaction();
    try {
      await run(queryRunner);
    } finally {
      await queryRunner.rollbackTransaction();
    }
  }

  async function seedStaff(tenantId: string): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO "admin_user_entity" ("id", "email", "passwordHash", "role", "scope", "tenantId") VALUES ($1, $2, 'x', 'FINANCE', 'TENANT', $3)`,
      [id, `${id}@example.com`, tenantId],
    );
    return id;
  }

  // One customer and PRICED order in `tenantId`, with no invoice.
  async function seedOrder(tenantId: string): Promise<string> {
    const customerId = randomUUID();
    const orderId = randomUUID();
    await dataSource.query(
      `INSERT INTO "customer_entity" ("id", "tenantId", "fullName", "email", "phone") VALUES ($1, $2, 'Void Customer', $3, '555-0100')`,
      [customerId, tenantId, `${customerId}@example.com`],
    );
    await dataSource.query(
      `INSERT INTO "laundry_order_entity" ("id", "customerId", "tenantId", "fulfillmentType", "status", "weightGrams", "totalMinorUnits") VALUES ($1, $2, $3, 'PICKUP', 'PRICED', 1000, 1500)`,
      [orderId, customerId, tenantId],
    );
    return orderId;
  }

  async function insertInvoice(
    row: InvoiceRow,
    runner: { query: DataSource['query'] } = dataSource,
  ): Promise<string> {
    const id = randomUUID();
    const [{ customerId }] = await runner.query(
      `SELECT "customerId" FROM "laundry_order_entity" WHERE "id" = $1`,
      [row.orderId],
    );
    await runner.query(
      `INSERT INTO "invoice_entity" ("id", "tenantId", "invoiceNumber", "laundryOrderId", "customerId", "subtotalMinorUnits", "discountMinorUnits", "totalMinorUnits", "amountPaidMinorUnits", "paymentStatus", "paymentTerms", "issueDate") VALUES ($1, $2, $3, $4, $5, 1500, 0, 1500, 0, 'UNPAID', 'PAY_NOW', now())`,
      [id, row.tenantId, `INV-2026-${id.slice(0, 8)}`, row.orderId, customerId],
    );
    return id;
  }

  // Inserts with the new columns (after `up`).
  async function insertVoidingInvoice(
    row: InvoiceRow,
    runner: { query: DataSource['query'] } = dataSource,
  ): Promise<string> {
    const id = randomUUID();
    const [{ customerId }] = await runner.query(
      `SELECT "customerId" FROM "laundry_order_entity" WHERE "id" = $1`,
      [row.orderId],
    );
    const voided = row.voidedBy !== undefined;
    await runner.query(
      `INSERT INTO "invoice_entity" ("id", "tenantId", "invoiceNumber", "laundryOrderId", "customerId", "subtotalMinorUnits", "discountMinorUnits", "totalMinorUnits", "amountPaidMinorUnits", "paymentStatus", "paymentTerms", "issueDate", "voidedAt", "voidedByStaffId", "voidReason", "replacesInvoiceId") VALUES ($1, $2, $3, $4, $5, 1500, 0, 1500, 0, $6, 'PAY_NOW', now(), $7, $8, $9, $10)`,
      [
        id,
        row.tenantId,
        `INV-2026-${id.slice(0, 8)}`,
        row.orderId,
        customerId,
        voided ? 'VOID' : 'UNPAID',
        voided ? new Date() : null,
        voided ? row.voidedBy : null,
        voided ? 'Wrong terms' : null,
        row.replacesInvoiceId ?? null,
      ],
    );
    return id;
  }

  async function voidInPlace(invoiceId: string, voidedBy: string) {
    await dataSource.query(
      `UPDATE "invoice_entity" SET "paymentStatus" = 'VOID', "voidedAt" = now(), "voidedByStaffId" = $2, "voidReason" = 'Wrong terms' WHERE "id" = $1`,
      [invoiceId, voidedBy],
    );
  }

  async function columnNames(): Promise<string[]> {
    const rows: { name: string }[] = await dataSource.query(
      `SELECT "column_name" AS "name" FROM information_schema.columns WHERE "table_name" = 'invoice_entity' AND "column_name" = ANY($1) ORDER BY "column_name"`,
      [VOID_COLUMNS],
    );
    return rows.map((r) => r.name);
  }

  async function invoiceConstraints(): Promise<
    { def: string; name: string; type: string }[]
  > {
    return dataSource.query(
      `SELECT c."conname" AS "name", c."contype" AS "type", pg_get_constraintdef(c."oid") AS "def" FROM pg_constraint c WHERE c."conrelid" = 'invoice_entity'::regclass ORDER BY c."conname"`,
    );
  }

  async function invoiceIndexes(): Promise<{ def: string; name: string }[]> {
    return dataSource.query(
      `SELECT "indexname" AS "name", "indexdef" AS "def" FROM pg_indexes WHERE "tablename" = 'invoice_entity' ORDER BY "indexname"`,
    );
  }

  function constraintOf(error: unknown): string | undefined {
    const e = error as {
      constraint?: string;
      driverError?: { constraint?: string };
    };
    return e.driverError?.constraint ?? e.constraint;
  }

  async function rejectedBy(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      return constraintOf(error) ?? `no constraint: ${String(error)}`;
    }
    throw new Error('expected the statement to be rejected');
  }

  beforeAll(async () => {
    admin = new DataSource(e2eConnectionOptions());
    await admin.initialize();
    await scratch.create(admin, database);
    dataSource = new DataSource({
      ...e2eConnectionOptions(database),
      migrations: migrationsBefore('1791129600000'),
    });
    await dataSource.initialize();
    await dataSource.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await dataSource.runMigrations();
    queryRunner = dataSource.createQueryRunner();

    await dataSource.query(
      `INSERT INTO "tenant_entity" ("id", "name") VALUES ($1, 'Second')`,
      [secondTenant],
    );
    staff = await seedStaff(BOOTSTRAP_TENANT_ID);
    secondStaff = await seedStaff(secondTenant);
    // Each tenant: an order with an invoice and one payment on it.
    for (const [tenantId, recorder] of [
      [BOOTSTRAP_TENANT_ID, staff],
      [secondTenant, secondStaff],
    ]) {
      const invoiceId = await insertInvoice({
        orderId: await seedOrder(tenantId),
        tenantId,
      });
      seededInvoices.push(invoiceId);
      await dataSource.query(
        `INSERT INTO "payment_entity" ("id", "tenantId", "invoiceId", "type", "method", "amountMinorUnits", "status", "paidAt", "recordedByStaffId", "idempotencyKey") VALUES ($1, $2, $3, 'PAYMENT', 'CASH', 500, 'COMPLETED', now(), $4, $5)`,
        [randomUUID(), tenantId, invoiceId, recorder, randomUUID()],
      );
    }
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

  it('1. up() succeeds on a populated database, and every existing row has four null columns', async () => {
    await inTransaction((r) => migration.up(r));

    expect(await columnNames()).toEqual([...VOID_COLUMNS].sort());
    const rows: Record<string, unknown>[] = await dataSource.query(
      `SELECT "voidedAt", "voidedByStaffId", "voidReason", "replacesInvoiceId" FROM "invoice_entity"`,
    );
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(Object.values(row)).toEqual([null, null, null, null]);
    }
  });

  it('2. adds the hand-written constraints and indexes, and drops uq_invoice_laundry_order', async () => {
    const constraints = (await invoiceConstraints()).map((c) => c.name);
    expect(constraints).toEqual(expect.arrayContaining(NEW_CONSTRAINTS));
    expect(constraints).not.toContain('uq_invoice_laundry_order');

    const indexes = await invoiceIndexes();
    const active = indexes.find(
      (i) => i.name === 'uq_invoice_active_laundry_order',
    );
    expect(active?.def).toContain('UNIQUE INDEX');
    expect(active?.def).toContain('("tenantId", "laundryOrderId")');
    expect(active?.def).toContain(`WHERE ("paymentStatus" <> 'VOID'`);
    const replaces = indexes.find(
      (i) => i.name === 'uq_invoice_replaces_invoice',
    );
    expect(replaces?.def).toContain('UNIQUE INDEX');
    expect(replaces?.def).toContain('("replacesInvoiceId")');
    expect(indexes.map((i) => i.name)).not.toContain(
      'uq_invoice_laundry_order',
    );
  });

  it('3. uq_invoice_active_laundry_order rejects a second active invoice, and allows one once the first is VOID', async () => {
    const orderId = await seedOrder(BOOTSTRAP_TENANT_ID);
    const first = await insertVoidingInvoice({
      orderId,
      tenantId: BOOTSTRAP_TENANT_ID,
    });

    expect(
      await rejectedBy(
        insertVoidingInvoice({ orderId, tenantId: BOOTSTRAP_TENANT_ID }),
      ),
    ).toBe('uq_invoice_active_laundry_order');

    await voidInPlace(first, staff);
    await expect(
      insertVoidingInvoice({ orderId, tenantId: BOOTSTRAP_TENANT_ID }),
    ).resolves.toEqual(expect.any(String));
  });

  it('4. ck_invoice_void_fields rejects VOID without fields, fields on an active row, and a partial set', async () => {
    const invoiceId = await insertVoidingInvoice({
      orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
      tenantId: BOOTSTRAP_TENANT_ID,
    });

    expect(
      await rejectedBy(
        dataSource.query(
          `UPDATE "invoice_entity" SET "paymentStatus" = 'VOID' WHERE "id" = $1`,
          [invoiceId],
        ),
      ),
    ).toBe('ck_invoice_void_fields');
    expect(
      await rejectedBy(
        dataSource.query(
          `UPDATE "invoice_entity" SET "voidedAt" = now(), "voidedByStaffId" = $2, "voidReason" = 'x' WHERE "id" = $1`,
          [invoiceId, staff],
        ),
      ),
    ).toBe('ck_invoice_void_fields');
    expect(
      await rejectedBy(
        dataSource.query(
          `UPDATE "invoice_entity" SET "paymentStatus" = 'VOID', "voidedAt" = now(), "voidedByStaffId" = $2 WHERE "id" = $1`,
          [invoiceId, staff],
        ),
      ),
    ).toBe('ck_invoice_void_fields');
  });

  it('5. fk_invoice_voided_by_staff_tenant rejects a voider from another tenant', async () => {
    const invoiceId = await insertVoidingInvoice({
      orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
      tenantId: BOOTSTRAP_TENANT_ID,
    });

    expect(await rejectedBy(voidInPlace(invoiceId, secondStaff))).toBe(
      'fk_invoice_voided_by_staff_tenant',
    );
  });

  it('6. fk_invoice_replaces_invoice rejects a predecessor of another order or another tenant', async () => {
    const predecessor = await insertVoidingInvoice({
      orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
      tenantId: BOOTSTRAP_TENANT_ID,
      voidedBy: staff,
    });

    expect(
      await rejectedBy(
        insertVoidingInvoice({
          orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
          replacesInvoiceId: predecessor,
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('fk_invoice_replaces_invoice');
    expect(
      await rejectedBy(
        insertVoidingInvoice({
          orderId: await seedOrder(secondTenant),
          replacesInvoiceId: predecessor,
          tenantId: secondTenant,
        }),
      ),
    ).toBe('fk_invoice_replaces_invoice');
  });

  it('7. ck_invoice_replaces_not_self rejects an invoice naming itself', async () => {
    const invoiceId = await insertVoidingInvoice({
      orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
      tenantId: BOOTSTRAP_TENANT_ID,
    });

    expect(
      await rejectedBy(
        dataSource.query(
          `UPDATE "invoice_entity" SET "replacesInvoiceId" = "id" WHERE "id" = $1`,
          [invoiceId],
        ),
      ),
    ).toBe('ck_invoice_replaces_not_self');
  });

  it.each(['active', 'void'] as const)(
    '8. uq_invoice_replaces_invoice allows one replacement per void invoice (first replacement %s)',
    async (firstState) => {
      const orderId = await seedOrder(BOOTSTRAP_TENANT_ID);
      const predecessor = await insertVoidingInvoice({
        orderId,
        tenantId: BOOTSTRAP_TENANT_ID,
        voidedBy: staff,
      });
      await insertVoidingInvoice({
        orderId,
        replacesInvoiceId: predecessor,
        tenantId: BOOTSTRAP_TENANT_ID,
        voidedBy: firstState === 'void' ? staff : undefined,
      });

      // The second replacement is VOID so that only the replaces index can
      // reject it (the active index ignores VOID rows).
      expect(
        await rejectedBy(
          insertVoidingInvoice({
            orderId,
            replacesInvoiceId: predecessor,
            tenantId: BOOTSTRAP_TENANT_ID,
            voidedBy: staff,
          }),
        ),
      ).toBe('uq_invoice_replaces_invoice');
    },
  );

  // Each refusal is built in a transaction that is rolled back. Because the
  // constraints make a second invoice or a non-null column imply a VOID row,
  // the later two states are built by dropping the constraint that forbids
  // them first, inside the same transaction.
  it.each([
    {
      condition: 'VOID',
      message: /paymentStatus VOID/,
      build: async (r: QueryRunner) => {
        await r.query(
          `UPDATE "invoice_entity" SET "paymentStatus" = 'VOID', "voidedAt" = now(), "voidedByStaffId" = $2, "voidReason" = 'x' WHERE "id" = $1`,
          [seededInvoices[0], staff],
        );
      },
    },
    {
      condition: 'non-null column',
      message: /voidedAt, voidedByStaffId, voidReason or replacesInvoiceId/,
      build: async (r: QueryRunner) => {
        await r.query(
          `ALTER TABLE "invoice_entity" DROP CONSTRAINT "ck_invoice_void_fields"`,
        );
        await r.query(
          `UPDATE "invoice_entity" SET "voidReason" = 'x' WHERE "id" = $1`,
          [seededInvoices[0]],
        );
      },
    },
    {
      condition: 'two invoices for one order',
      message: /more than one invoice/,
      build: async (r: QueryRunner) => {
        await r.query(`DROP INDEX "uq_invoice_active_laundry_order"`);
        const [{ orderId }] = (await r.query(
          `SELECT "laundryOrderId" AS "orderId" FROM "invoice_entity" WHERE "id" = $1`,
          [seededInvoices[0]],
        )) as { orderId: string }[];
        await insertInvoice({ orderId, tenantId: BOOTSTRAP_TENANT_ID }, r);
      },
    },
  ])(
    '9. down() refuses, changing nothing, when $condition',
    async ({ build, message }) => {
      // Start from a database holding only the seeded rows.
      await dataSource.query(
        `UPDATE "invoice_entity" SET "replacesInvoiceId" = NULL WHERE "replacesInvoiceId" IS NOT NULL`,
      );
      await dataSource.query(
        `DELETE FROM "invoice_entity" WHERE "id" <> ALL($1)`,
        [seededInvoices],
      );

      await inRolledBackTransaction(async (r) => {
        await build(r);
        await expect(migration.down(r)).rejects.toThrow(message);
        // Refused before any DDL: the columns and the replaces FK are intact.
        const [{ count }] = (await r.query(
          `SELECT count(*)::int AS "count" FROM information_schema.columns WHERE "table_name" = 'invoice_entity' AND "column_name" = ANY($1)`,
          [VOID_COLUMNS],
        )) as { count: number }[];
        expect(count).toBe(4);
        const [{ present }] = (await r.query(
          `SELECT count(*)::int AS "present" FROM pg_constraint WHERE "conname" = 'fk_invoice_replaces_invoice'`,
        )) as { present: number }[];
        expect(present).toBe(1);
      });
    },
  );

  it('10. down() on a clean database restores uq_invoice_laundry_order as a UNIQUE constraint and drops the columns', async () => {
    await inTransaction((r) => migration.down(r));

    expect(await columnNames()).toEqual([]);
    const constraints = await invoiceConstraints();
    const names = constraints.map((c) => c.name);
    for (const name of NEW_CONSTRAINTS) {
      expect(names).not.toContain(name);
    }
    const restored = constraints.find(
      (c) => c.name === 'uq_invoice_laundry_order',
    );
    expect(restored).toEqual({
      def: 'UNIQUE ("laundryOrderId")',
      name: 'uq_invoice_laundry_order',
      type: 'u',
    });
    const indexNames = (await invoiceIndexes()).map((i) => i.name);
    for (const name of NEW_INDEXES) {
      expect(indexNames).not.toContain(name);
    }
  });
});
