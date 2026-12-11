import { randomUUID } from 'crypto';
import { DataSource, QueryRunner } from 'typeorm';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import { CreateLaundryLogistics1791216000000 } from '../src/platform/database/migrations/1791216000000-CreateLaundryLogistics';
import { migrationsBefore } from './helpers/migration-db';
import {
  e2eConnectionOptions,
  ScratchDatabases,
} from './support/e2e-connection';

// One registry per file: scratch databases are created and dropped only
// through it (E2E isolation spec §4.5 item 2, invariant 4).
const scratch = new ScratchDatabases();

type Runner = { query: DataSource['query'] };

const NEW_ENUMS = [
  'invoice_line_kind_enum',
  'laundry_intake_method_enum',
  'laundry_logistics_direction_enum',
  'laundry_logistics_event_type_enum',
  'laundry_logistics_status_enum',
];

const LEG_CONSTRAINTS = [
  'ck_laundry_logistics_completed_at',
  'ck_laundry_logistics_fee',
  'ck_laundry_logistics_scheduled_at',
  'fk_laundry_logistics_assigned_staff_tenant',
  'fk_laundry_logistics_order_tenant',
  'fk_laundry_logistics_tenant',
  'uq_laundry_logistics_id_tenant',
  'uq_laundry_logistics_order_direction',
];

const EVENT_CONSTRAINTS = [
  'ck_laundry_logistics_event_sequence',
  'fk_laundry_logistics_event_actor_tenant',
  'fk_laundry_logistics_event_assigned_staff_tenant',
  'fk_laundry_logistics_event_leg_tenant',
  'fk_laundry_logistics_event_tenant',
  'uq_laundry_logistics_event_leg_sequence',
];

interface LegRow {
  assignedStaffId?: string | null;
  completedAt?: Date | null;
  direction?: 'COLLECTION' | 'RETURN_DELIVERY';
  feeMinorUnits?: number;
  addressLine1?: string;
  orderId: string;
  scheduledAt?: Date | null;
  status?: string;
  tenantId: string;
}

interface EventRow {
  actorStaffId: string;
  assignedStaffId?: string | null;
  legId: string;
  sequence?: number;
  tenantId: string;
}

// Laundry Logistics spec §4.2, §4.3, §4.6, §4.11; lifecycle §10.1 item 12;
// invoices §11.1 item 1; plan decisions s, t. `AWAITING_COLLECTION` is added
// BEFORE 'RECEIVED' and used only after `up` commits; the two logistics
// tables carry the decision t constraints; `intakeMethod` and invoice line
// `kind` backfill to their defaults; `down()` refuses while logistics data
// exists and otherwise drops everything `up` created except the enum value.
// Throwaway database migrated to just before it. Sequential cases.
describe('CreateLaundryLogistics migration (real Postgres)', () => {
  const database = scratch.generate();
  const migration = new CreateLaundryLogistics1791216000000();
  let admin: DataSource;
  let dataSource: DataSource;
  let queryRunner: QueryRunner;

  const secondTenant = randomUUID();
  let staff: string;
  let secondStaff: string;
  let secondOrder: string;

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
      `INSERT INTO "admin_user_entity" ("id", "email", "passwordHash", "role", "scope", "tenantId") VALUES ($1, $2, 'x', 'SCHEDULER', 'TENANT', $3)`,
      [id, `${id}@example.com`, tenantId],
    );
    return id;
  }

  // A customer and a PRICED order in `tenantId` (columns that exist before
  // `up`, so `intakeMethod` takes its default).
  async function seedOrder(tenantId: string): Promise<string> {
    const customerId = randomUUID();
    const orderId = randomUUID();
    await dataSource.query(
      `INSERT INTO "customer_entity" ("id", "tenantId", "fullName", "email", "phone") VALUES ($1, $2, 'Logistics Customer', $3, '555-0100')`,
      [customerId, tenantId, `${customerId}@example.com`],
    );
    await dataSource.query(
      `INSERT INTO "laundry_order_entity" ("id", "customerId", "tenantId", "fulfillmentType", "status", "weightGrams", "totalMinorUnits") VALUES ($1, $2, $3, 'DELIVERY', 'PRICED', 1000, 1500)`,
      [orderId, customerId, tenantId],
    );
    return orderId;
  }

  async function seedInvoice(orderId: string, tenantId: string) {
    const id = randomUUID();
    const [{ customerId }] = await dataSource.query(
      `SELECT "customerId" FROM "laundry_order_entity" WHERE "id" = $1`,
      [orderId],
    );
    await dataSource.query(
      `INSERT INTO "invoice_entity" ("id", "tenantId", "invoiceNumber", "laundryOrderId", "customerId", "subtotalMinorUnits", "discountMinorUnits", "totalMinorUnits", "amountPaidMinorUnits", "paymentStatus", "paymentTerms", "issueDate") VALUES ($1, $2, $3, $4, $5, 1500, 0, 1500, 0, 'UNPAID', 'PAY_NOW', now())`,
      [id, tenantId, `INV-2026-${id.slice(0, 8)}`, orderId, customerId],
    );
    await insertLine(id);
    return id;
  }

  // Without `kind` unless given: before `up` the column does not exist.
  async function insertLine(
    invoiceId: string,
    kind?: string,
    runner: Runner = dataSource,
  ): Promise<string> {
    const id = randomUUID();
    if (kind === undefined) {
      await runner.query(
        `INSERT INTO "invoice_line_entity" ("id", "invoiceId", "description", "quantity", "unit", "rateMinorUnits", "amountMinorUnits") VALUES ($1, $2, 'Wash', 1, 'FLAT', 1500, 1500)`,
        [id, invoiceId],
      );
    } else {
      await runner.query(
        `INSERT INTO "invoice_line_entity" ("id", "invoiceId", "description", "quantity", "unit", "rateMinorUnits", "amountMinorUnits", "kind") VALUES ($1, $2, 'Fee', 1, 'FLAT', 500, 500, $3)`,
        [id, invoiceId, kind],
      );
    }
    return id;
  }

  async function insertLeg(
    row: LegRow,
    runner: Runner = dataSource,
  ): Promise<string> {
    const id = randomUUID();
    const status = row.status ?? 'SCHEDULED';
    await runner.query(
      `INSERT INTO "laundry_logistics_entity" ("id", "tenantId", "laundryOrderId", "direction", "addressLabel", "addressLine1", "addressLine2", "city", "region", "postalCode", "accessNotes", "sourcePropertyId", "feeMinorUnits", "scheduledAt", "assignedStaffId", "status", "completedAt", "lastFailureReason") VALUES ($1, $2, $3, $4, 'Home', $5, NULL, 'Makati', 'NCR', '1200', NULL, NULL, $6, $7, $8, $9, $10, NULL)`,
      [
        id,
        row.tenantId,
        row.orderId,
        row.direction ?? 'COLLECTION',
        row.addressLine1 ?? '1 Ayala Avenue',
        row.feeMinorUnits ?? 5000,
        row.scheduledAt === undefined ? new Date() : row.scheduledAt,
        row.assignedStaffId ?? null,
        status,
        row.completedAt === undefined
          ? status === 'COMPLETED'
            ? new Date()
            : null
          : row.completedAt,
      ],
    );
    return id;
  }

  async function insertEvent(
    row: EventRow,
    runner: Runner = dataSource,
  ): Promise<string> {
    const id = randomUUID();
    await runner.query(
      `INSERT INTO "laundry_logistics_event_entity" ("id", "tenantId", "legId", "sequence", "type", "status", "scheduledAt", "assignedStaffId", "feeMinorUnits", "reason", "actorStaffId") VALUES ($1, $2, $3, $4, 'CREATED', 'UNSCHEDULED', NULL, $5, 5000, NULL, $6)`,
      [
        id,
        row.tenantId,
        row.legId,
        row.sequence ?? 1,
        row.assignedStaffId ?? null,
        row.actorStaffId,
      ],
    );
    return id;
  }

  async function constraintNames(table: string): Promise<string[]> {
    const rows: { name: string }[] = await dataSource.query(
      `SELECT c."conname" AS "name" FROM pg_constraint c WHERE c."conrelid" = $1::regclass ORDER BY c."conname"`,
      [table],
    );
    return rows.map((r) => r.name);
  }

  async function indexDef(name: string): Promise<string | undefined> {
    const rows: { def: string }[] = await dataSource.query(
      `SELECT "indexdef" AS "def" FROM pg_indexes WHERE "indexname" = $1`,
      [name],
    );
    return rows[0]?.def;
  }

  async function tableExists(table: string): Promise<boolean> {
    const [{ present }] = await dataSource.query(
      `SELECT to_regclass($1) IS NOT NULL AS "present"`,
      [table],
    );
    return present;
  }

  async function enumNames(): Promise<string[]> {
    const rows: { name: string }[] = await dataSource.query(
      `SELECT "typname" AS "name" FROM pg_type WHERE "typname" = ANY($1) ORDER BY "typname"`,
      [NEW_ENUMS],
    );
    return rows.map((r) => r.name);
  }

  async function columnExists(table: string, column: string) {
    const [{ count }] = await dataSource.query(
      `SELECT count(*)::int AS "count" FROM information_schema.columns WHERE "table_name" = $1 AND "column_name" = $2`,
      [table, column],
    );
    return count === 1;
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

  async function rejectionCode(promise: Promise<unknown>): Promise<string> {
    try {
      await promise;
    } catch (error) {
      const e = error as { code?: string; driverError?: { code?: string } };
      return e.driverError?.code ?? e.code ?? String(error);
    }
    throw new Error('expected the statement to be rejected');
  }

  beforeAll(async () => {
    admin = new DataSource(e2eConnectionOptions());
    await admin.initialize();
    await scratch.create(admin, database);
    dataSource = new DataSource({
      ...e2eConnectionOptions(database),
      migrations: migrationsBefore('1791216000000'),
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
    // Each tenant: an order with an invoice and one line.
    await seedInvoice(
      await seedOrder(BOOTSTRAP_TENANT_ID),
      BOOTSTRAP_TENANT_ID,
    );
    secondOrder = await seedOrder(secondTenant);
    await seedInvoice(secondOrder, secondTenant);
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

  it('1. up() succeeds on a populated database; existing orders are DROP_OFF and existing lines ORDER_LINE', async () => {
    await inTransaction((r) => migration.up(r));

    expect(await enumNames()).toEqual(NEW_ENUMS);
    const orders: { intakeMethod: string }[] = await dataSource.query(
      `SELECT "intakeMethod" FROM "laundry_order_entity"`,
    );
    expect(orders).toHaveLength(2);
    expect(orders.map((o) => o.intakeMethod)).toEqual(['DROP_OFF', 'DROP_OFF']);
    const lines: { kind: string }[] = await dataSource.query(
      `SELECT "kind" FROM "invoice_line_entity"`,
    );
    expect(lines).toHaveLength(2);
    expect(lines.map((l) => l.kind)).toEqual(['ORDER_LINE', 'ORDER_LINE']);
  });

  it('2. after up() commits, a new transaction can use AWAITING_COLLECTION, which sorts immediately before RECEIVED', async () => {
    const [{ values }] = await dataSource.query(
      `SELECT enum_range(NULL::"laundry_order_status_enum")::text[] AS "values"`,
    );
    expect(values.indexOf('AWAITING_COLLECTION')).toBe(0);
    expect(values[values.indexOf('AWAITING_COLLECTION') + 1]).toBe('RECEIVED');

    const orderId = await seedOrder(BOOTSTRAP_TENANT_ID);
    await inTransaction(async (r) => {
      await r.query(
        `UPDATE "laundry_order_entity" SET "status" = 'AWAITING_COLLECTION', "intakeMethod" = 'COLLECTION', "weightGrams" = NULL, "totalMinorUnits" = NULL WHERE "id" = $1`,
        [orderId],
      );
    });
    const [{ status }] = await dataSource.query(
      `SELECT "status" FROM "laundry_order_entity" WHERE "id" = $1`,
      [orderId],
    );
    expect(status).toBe('AWAITING_COLLECTION');
    await dataSource.query(
      `DELETE FROM "laundry_order_entity" WHERE "id" = $1`,
      [orderId],
    );
  });

  it('3. creates every decision t constraint and index', async () => {
    expect(await tableExists('laundry_logistics_entity')).toBe(true);
    expect(await tableExists('laundry_logistics_event_entity')).toBe(true);
    expect(await constraintNames('laundry_logistics_entity')).toEqual(
      expect.arrayContaining(LEG_CONSTRAINTS),
    );
    expect(await constraintNames('laundry_logistics_event_entity')).toEqual(
      expect.arrayContaining(EVENT_CONSTRAINTS),
    );
    const feeKind = await indexDef('uq_invoice_line_fee_kind');
    expect(feeKind).toContain('UNIQUE INDEX');
    expect(feeKind).toContain('("invoiceId", kind)');
    expect(feeKind).toContain(`WHERE (kind <> 'ORDER_LINE'`);

    // Every new FK is ON DELETE RESTRICT.
    const fks: { name: string; onDelete: string }[] = await dataSource.query(
      `SELECT "conname" AS "name", "confdeltype" AS "onDelete" FROM pg_constraint WHERE "contype" = 'f' AND "conrelid" IN ('laundry_logistics_entity'::regclass, 'laundry_logistics_event_entity'::regclass) ORDER BY "conname"`,
    );
    expect(fks.map((f) => f.name)).toEqual(
      [...LEG_CONSTRAINTS, ...EVENT_CONSTRAINTS]
        .filter((n) => n.startsWith('fk_'))
        .sort(),
    );
    for (const fk of fks) {
      expect(fk).toEqual({ name: fk.name, onDelete: 'r' });
    }
  });

  it.each([
    ['UNSCHEDULED', true],
    ['CANCELLED', true],
    ['SCHEDULED', false],
    ['EN_ROUTE', false],
    ['FAILED', false],
    ['COMPLETED', false],
  ])(
    '4. ck_laundry_logistics_scheduled_at: null scheduledAt with %s accepted=%s',
    async (status, accepted) => {
      const insert = insertLeg({
        orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
        tenantId: BOOTSTRAP_TENANT_ID,
        scheduledAt: null,
        status,
      });
      if (accepted) {
        await expect(insert).resolves.toEqual(expect.any(String));
      } else {
        expect(await rejectedBy(insert)).toBe(
          'ck_laundry_logistics_scheduled_at',
        );
      }
    },
  );

  it('5. ck_laundry_logistics_completed_at and ck_laundry_logistics_fee', async () => {
    const orderId = await seedOrder(BOOTSTRAP_TENANT_ID);
    expect(
      await rejectedBy(
        insertLeg({
          orderId,
          tenantId: BOOTSTRAP_TENANT_ID,
          completedAt: null,
          status: 'COMPLETED',
        }),
      ),
    ).toBe('ck_laundry_logistics_completed_at');
    expect(
      await rejectedBy(
        insertLeg({
          orderId,
          tenantId: BOOTSTRAP_TENANT_ID,
          completedAt: new Date(),
          status: 'EN_ROUTE',
        }),
      ),
    ).toBe('ck_laundry_logistics_completed_at');
    expect(
      await rejectedBy(
        insertLeg({
          orderId,
          tenantId: BOOTSTRAP_TENANT_ID,
          feeMinorUnits: -1,
        }),
      ),
    ).toBe('ck_laundry_logistics_fee');
    await expect(
      insertLeg({
        orderId,
        tenantId: BOOTSTRAP_TENANT_ID,
        feeMinorUnits: 0,
        status: 'COMPLETED',
      }),
    ).resolves.toEqual(expect.any(String));
  });

  it('6. composite FKs reject cross-tenant order, staff, leg and actor', async () => {
    expect(
      await rejectedBy(
        insertLeg({ orderId: secondOrder, tenantId: BOOTSTRAP_TENANT_ID }),
      ),
    ).toBe('fk_laundry_logistics_order_tenant');
    expect(
      await rejectedBy(
        insertLeg({
          assignedStaffId: secondStaff,
          orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('fk_laundry_logistics_assigned_staff_tenant');

    const secondLeg = await insertLeg({
      orderId: await seedOrder(secondTenant),
      tenantId: secondTenant,
    });
    expect(
      await rejectedBy(
        insertEvent({
          actorStaffId: staff,
          legId: secondLeg,
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('fk_laundry_logistics_event_leg_tenant');

    const leg = await insertLeg({
      orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
      tenantId: BOOTSTRAP_TENANT_ID,
    });
    expect(
      await rejectedBy(
        insertEvent({
          actorStaffId: secondStaff,
          legId: leg,
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('fk_laundry_logistics_event_actor_tenant');
    expect(
      await rejectedBy(
        insertEvent({
          actorStaffId: staff,
          assignedStaffId: secondStaff,
          legId: leg,
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('fk_laundry_logistics_event_assigned_staff_tenant');
    await expect(
      insertEvent({
        actorStaffId: staff,
        assignedStaffId: staff,
        legId: leg,
        tenantId: BOOTSTRAP_TENANT_ID,
      }),
    ).resolves.toEqual(expect.any(String));
  });

  it('7. one leg per order and direction; one event per (legId, sequence); sequence >= 1', async () => {
    const orderId = await seedOrder(BOOTSTRAP_TENANT_ID);
    const leg = await insertLeg({ orderId, tenantId: BOOTSTRAP_TENANT_ID });
    expect(
      await rejectedBy(insertLeg({ orderId, tenantId: BOOTSTRAP_TENANT_ID })),
    ).toBe('uq_laundry_logistics_order_direction');
    await expect(
      insertLeg({
        direction: 'RETURN_DELIVERY',
        orderId,
        tenantId: BOOTSTRAP_TENANT_ID,
      }),
    ).resolves.toEqual(expect.any(String));

    await insertEvent({
      actorStaffId: staff,
      legId: leg,
      tenantId: BOOTSTRAP_TENANT_ID,
    });
    expect(
      await rejectedBy(
        insertEvent({
          actorStaffId: staff,
          legId: leg,
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('uq_laundry_logistics_event_leg_sequence');
    expect(
      await rejectedBy(
        insertEvent({
          actorStaffId: staff,
          legId: leg,
          tenantId: BOOTSTRAP_TENANT_ID,
          sequence: 0,
        }),
      ),
    ).toBe('ck_laundry_logistics_event_sequence');
  });

  it('8. uq_invoice_line_fee_kind: one line per fee kind per invoice; ORDER_LINE unrestricted', async () => {
    const invoiceId = await seedInvoice(
      await seedOrder(BOOTSTRAP_TENANT_ID),
      BOOTSTRAP_TENANT_ID,
    );
    await insertLine(invoiceId, 'ORDER_LINE');
    await insertLine(invoiceId, 'COLLECTION_FEE');
    await insertLine(invoiceId, 'RETURN_DELIVERY_FEE');
    expect(await rejectedBy(insertLine(invoiceId, 'COLLECTION_FEE'))).toBe(
      'uq_invoice_line_fee_kind',
    );
    const [{ count }] = await dataSource.query(
      `SELECT count(*)::int AS "count" FROM "invoice_line_entity" WHERE "invoiceId" = $1 AND "kind" = 'ORDER_LINE'`,
      [invoiceId],
    );
    expect(count).toBe(2);
  });

  it('9. the address columns enforce their limits (201-character addressLine1 rejected; 200 accepted)', async () => {
    expect(
      await rejectionCode(
        insertLeg({
          addressLine1: 'x'.repeat(201),
          orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('22001'); // string_data_right_truncation
    await expect(
      insertLeg({
        addressLine1: 'x'.repeat(200),
        orderId: await seedOrder(BOOTSTRAP_TENANT_ID),
        tenantId: BOOTSTRAP_TENANT_ID,
      }),
    ).resolves.toEqual(expect.any(String));

    const lengths: { column: string; length: number }[] =
      await dataSource.query(
        `SELECT "column_name" AS "column", "character_maximum_length" AS "length" FROM information_schema.columns WHERE "table_name" IN ('laundry_logistics_entity', 'laundry_logistics_event_entity') AND "character_maximum_length" IS NOT NULL ORDER BY "table_name", "column_name"`,
      );
    expect(lengths).toEqual([
      { column: 'accessNotes', length: 1000 },
      { column: 'addressLabel', length: 100 },
      { column: 'addressLine1', length: 200 },
      { column: 'addressLine2', length: 200 },
      { column: 'city', length: 100 },
      { column: 'lastFailureReason', length: 500 },
      { column: 'postalCode', length: 20 },
      { column: 'region', length: 100 },
      { column: 'reason', length: 500 },
    ]);
  });

  // Each refusal is built in a transaction that is always rolled back.
  it.each([
    {
      condition: 'a logistics leg exists',
      message: /1 laundry logistics leg\(s\) exist/,
      build: async (r: QueryRunner) => {
        await insertLeg({ orderId: secondOrder, tenantId: secondTenant }, r);
      },
    },
    {
      condition: 'an order has intakeMethod COLLECTION',
      message:
        /1 laundry order\(s\) have intakeMethod COLLECTION or status AWAITING_COLLECTION/,
      build: async (r: QueryRunner) => {
        await r.query(
          `UPDATE "laundry_order_entity" SET "intakeMethod" = 'COLLECTION' WHERE "id" = $1`,
          [secondOrder],
        );
      },
    },
    {
      condition: 'an order is AWAITING_COLLECTION',
      message:
        /1 laundry order\(s\) have intakeMethod COLLECTION or status AWAITING_COLLECTION/,
      build: async (r: QueryRunner) => {
        await r.query(
          `UPDATE "laundry_order_entity" SET "status" = 'AWAITING_COLLECTION' WHERE "id" = $1`,
          [secondOrder],
        );
      },
    },
    {
      condition: 'a fee line exists',
      message: /1 invoice line\(s\) have a kind other than ORDER_LINE/,
      build: async (r: QueryRunner) => {
        const [{ id }] = (await r.query(
          `SELECT "id" FROM "invoice_entity" WHERE "laundryOrderId" = $1`,
          [secondOrder],
        )) as { id: string }[];
        await insertLine(id, 'RETURN_DELIVERY_FEE', r);
      },
    },
  ])(
    '10. down() refuses, changing nothing, when $condition',
    async ({ build, message }) => {
      // Start from a database holding no logistics data.
      await dataSource.query(`DELETE FROM "laundry_logistics_event_entity"`);
      await dataSource.query(`DELETE FROM "laundry_logistics_entity"`);
      await dataSource.query(
        `DELETE FROM "invoice_line_entity" WHERE "kind" <> 'ORDER_LINE'`,
      );

      await inRolledBackTransaction(async (r) => {
        await build(r);
        await expect(migration.down(r)).rejects.toThrow(message);
        await expect(migration.down(r)).rejects.toThrow(
          /^CreateLaundryLogistics down\(\) refused: /,
        );
        // Refused before any DDL: the tables and columns are intact.
        const [{ present }] = (await r.query(
          `SELECT (to_regclass('laundry_logistics_entity') IS NOT NULL AND to_regclass('laundry_logistics_event_entity') IS NOT NULL) AS "present"`,
        )) as { present: boolean }[];
        expect(present).toBe(true);
        const [{ count }] = (await r.query(
          `SELECT count(*)::int AS "count" FROM information_schema.columns WHERE ("table_name", "column_name") IN (('laundry_order_entity', 'intakeMethod'), ('invoice_line_entity', 'kind'))`,
        )) as { count: number }[];
        expect(count).toBe(2);
      });
    },
  );

  it('10. down() on a clean database drops every object up() created and keeps AWAITING_COLLECTION', async () => {
    await inTransaction((r) => migration.down(r));

    expect(await tableExists('laundry_logistics_entity')).toBe(false);
    expect(await tableExists('laundry_logistics_event_entity')).toBe(false);
    expect(await enumNames()).toEqual([]);
    expect(await columnExists('laundry_order_entity', 'intakeMethod')).toBe(
      false,
    );
    expect(await columnExists('invoice_line_entity', 'kind')).toBe(false);
    expect(await indexDef('uq_invoice_line_fee_kind')).toBeUndefined();

    const [{ values }] = await dataSource.query(
      `SELECT enum_range(NULL::"laundry_order_status_enum")::text[] AS "values"`,
    );
    expect(values).toContain('AWAITING_COLLECTION');
    // The targets the new FKs used belong to earlier migrations and stay.
    expect(await constraintNames('laundry_order_entity')).toContain(
      'uq_laundry_order_id_tenant',
    );
    expect(await constraintNames('admin_user_entity')).toContain(
      'uq_admin_user_id_tenant',
    );
  });
});
