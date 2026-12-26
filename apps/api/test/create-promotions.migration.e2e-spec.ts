import { randomUUID } from 'crypto';
import { DataSource, QueryRunner } from 'typeorm';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import { CreatePromotions1791302400000 } from '../src/platform/database/migrations/1791302400000-CreatePromotions';
import { migrationsBefore } from './helpers/migration-db';
import {
  e2eConnectionOptions,
  ScratchDatabases,
} from './support/e2e-connection';

// One registry per file: scratch databases are created and dropped only
// through it (E2E isolation spec §4.5 item 2, invariant 4).
const scratch = new ScratchDatabases();

type Runner = { query: DataSource['query'] };

const NEW_ENUMS = ['promotion_discount_type_enum', 'promotion_status_enum'];

const PROMOTION_CONSTRAINTS = [
  'ck_promotion_code_upper',
  'ck_promotion_discount_value',
  'ck_promotion_min_order_amount',
  'ck_promotion_min_weight',
  'ck_promotion_per_customer_limit',
  'ck_promotion_period',
  'ck_promotion_redemption_count',
  'ck_promotion_usage_limit',
  'fk_promotion_service_tenant',
  'fk_promotion_tenant',
  'uq_promotion_id_tenant',
];

const APPLIED_CONSTRAINTS = [
  'ck_applied_promotion_discount',
  'ck_applied_promotion_removed',
  'fk_applied_promotion_applied_by_tenant',
  'fk_applied_promotion_customer_tenant',
  'fk_applied_promotion_order_tenant',
  'fk_applied_promotion_removed_by_tenant',
  'fk_applied_promotion_tenant',
];

const NEW_INDEXES = [
  'idx_applied_promotion_tenant_order',
  'idx_applied_promotion_tenant_promotion_customer',
  'uq_promotion_tenant_code',
];

interface PromotionRow {
  code?: string | null;
  discountType?: 'FIXED_AMOUNT' | 'PERCENTAGE';
  discountValue?: number;
  endsAt?: Date | null;
  minOrderAmountMinorUnits?: number | null;
  minWeightGrams?: number | null;
  perCustomerLimit?: number | null;
  redemptionCount?: number;
  serviceId?: string | null;
  startsAt?: Date;
  tenantId: string;
  usageLimit?: number | null;
}

interface AppliedRow {
  appliedBy: string;
  customerId: string;
  discountBaseMinorUnits?: number;
  discountMinorUnits?: number;
  orderId: string;
  promotionId?: string | null;
  removedAt?: Date | null;
  removedBy?: string | null;
  tenantId: string;
}

// Laundry Promotions spec §4.1, §4.2 (A2, A3, no FK on `promotionId`) and
// §4.8; plan P9. Tests M1 (every named constraint and index, each CHECK
// enforced, no unique per order, no FK on `promotionId`), M2 (`down()`
// refuses with data, round-trips when empty) and M3 (pre-existing invoices
// keep discount 0 and both new columns null). Throwaway database migrated
// to just before the migration. Sequential cases.
describe('CreatePromotions migration (real Postgres)', () => {
  const database = scratch.generate();
  const migration = new CreatePromotions1791302400000();
  let admin: DataSource;
  let dataSource: DataSource;
  let queryRunner: QueryRunner;

  const secondTenant = randomUUID();
  let staff: string;
  let secondStaff: string;
  let customer: string;
  let order: string;
  let secondCustomer: string;
  let secondOrder: string;
  let service: string;
  let secondService: string;
  let existingInvoices: string[];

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
      `INSERT INTO "admin_user_entity" ("id", "email", "passwordHash", "role", "scope", "tenantId") VALUES ($1, $2, 'x', 'OPS_MANAGER', 'TENANT', $3)`,
      [id, `${id}@example.com`, tenantId],
    );
    return id;
  }

  async function seedCustomer(tenantId: string): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO "customer_entity" ("id", "tenantId", "fullName", "email", "phone") VALUES ($1, $2, 'Promotion Customer', $3, '555-0100')`,
      [id, tenantId, `${id}@example.com`],
    );
    return id;
  }

  async function seedService(tenantId: string): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO "service_entity" ("id", "tenantId", "name", "durationMinutes") VALUES ($1, $2, $3, 60)`,
      [id, tenantId, `Promotion Wash ${id}`],
    );
    return id;
  }

  async function seedOrder(
    tenantId: string,
    customerId: string,
  ): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO "laundry_order_entity" ("id", "customerId", "tenantId", "fulfillmentType", "status", "weightGrams", "totalMinorUnits") VALUES ($1, $2, $3, 'PICKUP', 'PRICED', 1000, 1500)`,
      [id, customerId, tenantId],
    );
    return id;
  }

  // Columns that exist before `up`, so the new ones take their defaults.
  async function seedInvoice(
    orderId: string,
    customerId: string,
    tenantId: string,
  ): Promise<string> {
    const id = randomUUID();
    await dataSource.query(
      `INSERT INTO "invoice_entity" ("id", "tenantId", "invoiceNumber", "laundryOrderId", "customerId", "subtotalMinorUnits", "discountMinorUnits", "totalMinorUnits", "amountPaidMinorUnits", "paymentStatus", "paymentTerms", "issueDate") VALUES ($1, $2, $3, $4, $5, 1500, 0, 1500, 0, 'UNPAID', 'PAY_NOW', now())`,
      [id, tenantId, `INV-2026-${id.slice(0, 8)}`, orderId, customerId],
    );
    return id;
  }

  async function insertPromotion(
    row: PromotionRow,
    runner: Runner = dataSource,
  ): Promise<string> {
    const id = randomUUID();
    await runner.query(
      `INSERT INTO "promotion_entity" ("id", "tenantId", "name", "code", "discountType", "discountValue", "startsAt", "endsAt", "status", "minOrderAmountMinorUnits", "minWeightGrams", "serviceId", "usageLimit", "perCustomerLimit", "redemptionCount") VALUES ($1, $2, 'Welcome', $3, $4, $5, $6, $7, 'ACTIVE', $8, $9, $10, $11, $12, $13)`,
      [
        id,
        row.tenantId,
        row.code === undefined ? null : row.code,
        row.discountType ?? 'PERCENTAGE',
        row.discountValue ?? 1000,
        row.startsAt ?? new Date('2026-01-01T00:00:00Z'),
        row.endsAt === undefined ? null : row.endsAt,
        row.minOrderAmountMinorUnits ?? null,
        row.minWeightGrams ?? null,
        row.serviceId ?? null,
        row.usageLimit ?? null,
        row.perCustomerLimit ?? null,
        row.redemptionCount ?? 0,
      ],
    );
    return id;
  }

  async function insertApplied(
    row: AppliedRow,
    runner: Runner = dataSource,
  ): Promise<string> {
    const id = randomUUID();
    await runner.query(
      `INSERT INTO "applied_promotion_entity" ("id", "tenantId", "laundryOrderId", "customerId", "promotionId", "name", "code", "discountType", "discountValue", "discountBaseMinorUnits", "discountMinorUnits", "appliedAt", "appliedBy", "removedAt", "removedBy") VALUES ($1, $2, $3, $4, $5, 'Welcome', NULL, 'PERCENTAGE', 1000, $6, $7, now(), $8, $9, $10)`,
      [
        id,
        row.tenantId,
        row.orderId,
        row.customerId,
        row.promotionId === undefined ? randomUUID() : row.promotionId,
        row.discountBaseMinorUnits ?? 1500,
        row.discountMinorUnits ?? 150,
        row.appliedBy,
        row.removedAt ?? null,
        row.removedBy ?? null,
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

  async function invoiceColumns(): Promise<
    { column: string; length: number | null; nullable: string; type: string }[]
  > {
    return dataSource.query(
      `SELECT "column_name" AS "column", "data_type" AS "type", "character_maximum_length" AS "length", "is_nullable" AS "nullable" FROM information_schema.columns WHERE "table_name" = 'invoice_entity' AND "column_name" IN ('discountDescription', 'appliedPromotionId') ORDER BY "column_name"`,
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
      migrations: migrationsBefore('1791302400000'),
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
    customer = await seedCustomer(BOOTSTRAP_TENANT_ID);
    secondCustomer = await seedCustomer(secondTenant);
    service = await seedService(BOOTSTRAP_TENANT_ID);
    secondService = await seedService(secondTenant);
    order = await seedOrder(BOOTSTRAP_TENANT_ID, customer);
    secondOrder = await seedOrder(secondTenant, secondCustomer);
    // M3: an invoice in each tenant before `up`.
    existingInvoices = [
      await seedInvoice(order, customer, BOOTSTRAP_TENANT_ID),
      await seedInvoice(secondOrder, secondCustomer, secondTenant),
    ];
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

  it('M3. up() succeeds on a populated database; existing invoices keep discount 0 and both new columns null', async () => {
    await inTransaction((r) => migration.up(r));

    expect(await enumNames()).toEqual(NEW_ENUMS);
    const invoices: {
      appliedPromotionId: string | null;
      discountDescription: string | null;
      discountMinorUnits: number;
      id: string;
    }[] = await dataSource.query(
      `SELECT "id", "discountMinorUnits", "discountDescription", "appliedPromotionId" FROM "invoice_entity" WHERE "id" = ANY($1) ORDER BY "id"`,
      [existingInvoices],
    );
    expect(invoices).toEqual(
      [...existingInvoices].sort().map((id) => ({
        id,
        appliedPromotionId: null,
        discountDescription: null,
        discountMinorUnits: 0,
      })),
    );
    expect(await invoiceColumns()).toEqual([
      {
        column: 'appliedPromotionId',
        length: null,
        nullable: 'YES',
        type: 'uuid',
      },
      {
        column: 'discountDescription',
        length: 140,
        nullable: 'YES',
        type: 'character varying',
      },
    ]);
  });

  it('M1. creates every named constraint and index; every FK is ON DELETE RESTRICT', async () => {
    expect(await tableExists('promotion_entity')).toBe(true);
    expect(await tableExists('applied_promotion_entity')).toBe(true);
    expect(await constraintNames('promotion_entity')).toEqual(
      expect.arrayContaining(PROMOTION_CONSTRAINTS),
    );
    expect(await constraintNames('applied_promotion_entity')).toEqual(
      expect.arrayContaining(APPLIED_CONSTRAINTS),
    );
    for (const name of NEW_INDEXES) {
      expect({ name, def: await indexDef(name) }).toEqual({
        name,
        def: expect.any(String),
      });
    }

    const code = await indexDef('uq_promotion_tenant_code');
    expect(code).toContain('UNIQUE INDEX');
    expect(code).toContain('("tenantId", code)');
    expect(code).toContain('WHERE (code IS NOT NULL)');

    const byOrder = await indexDef('idx_applied_promotion_tenant_order');
    expect(byOrder).not.toContain('UNIQUE');
    expect(byOrder).toContain('("tenantId", "laundryOrderId")');

    const customerUse = await indexDef(
      'idx_applied_promotion_tenant_promotion_customer',
    );
    expect(customerUse).not.toContain('UNIQUE');
    expect(customerUse).toContain('("tenantId", "promotionId", "customerId")');
    expect(customerUse).toContain('WHERE ("removedAt" IS NULL)');

    const fks: { name: string; onDelete: string }[] = await dataSource.query(
      `SELECT "conname" AS "name", "confdeltype" AS "onDelete" FROM pg_constraint WHERE "contype" = 'f' AND "conrelid" IN ('promotion_entity'::regclass, 'applied_promotion_entity'::regclass) ORDER BY "conname"`,
    );
    expect(fks.map((f) => f.name)).toEqual(
      [...PROMOTION_CONSTRAINTS, ...APPLIED_CONSTRAINTS]
        .filter((n) => n.startsWith('fk_'))
        .sort(),
    );
    for (const fk of fks) {
      expect(fk).toEqual({ name: fk.name, onDelete: 'r' });
    }
  });

  it('M1. A2 and §4.2/§4.8: no unique constraint or index per order, and no FK on promotionId or appliedPromotionId', async () => {
    const uniques: { name: string }[] = await dataSource.query(
      `SELECT i.relname AS "name" FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid WHERE x.indrelid = 'applied_promotion_entity'::regclass AND x.indisunique AND NOT x.indisprimary`,
    );
    expect(uniques).toEqual([]);

    const fkColumns: { column: string; table: string }[] =
      await dataSource.query(
        `SELECT c.conrelid::regclass::text AS "table", a.attname AS "column" FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey) WHERE c.contype = 'f' AND c.conrelid IN ('applied_promotion_entity'::regclass, 'invoice_entity'::regclass) AND a.attname IN ('promotionId', 'appliedPromotionId')`,
      );
    expect(fkColumns).toEqual([]);

    // Two in-effect applied promotions on one order: the database allows
    // it; A2 is an application rule under the order lock.
    await insertApplied({
      customerId: customer,
      orderId: order,
      tenantId: BOOTSTRAP_TENANT_ID,
      appliedBy: staff,
    });
    await expect(
      insertApplied({
        customerId: customer,
        orderId: order,
        promotionId: null,
        tenantId: BOOTSTRAP_TENANT_ID,
        appliedBy: staff,
      }),
    ).resolves.toEqual(expect.any(String));
  });

  it('M1. promotion CHECKs: code, value per type, counts and limits, period', async () => {
    const t = BOOTSTRAP_TENANT_ID;
    for (const bad of ['welcome', 'WEL COME', 'WEL.COME', '']) {
      expect(
        await rejectedBy(insertPromotion({ code: bad, tenantId: t })),
      ).toBe('ck_promotion_code_upper');
    }
    await expect(
      insertPromotion({ code: 'WELCOME_10-A', tenantId: t }),
    ).resolves.toEqual(expect.any(String));

    for (const [discountType, discountValue, accepted] of [
      ['PERCENTAGE', 0, false],
      ['PERCENTAGE', 1, true],
      ['PERCENTAGE', 10000, true],
      ['PERCENTAGE', 10001, false],
      ['FIXED_AMOUNT', 0, false],
      ['FIXED_AMOUNT', 1, true],
      ['FIXED_AMOUNT', 2147483647, true],
    ] as const) {
      const insert = insertPromotion({
        discountType,
        discountValue,
        tenantId: t,
      });
      if (accepted) {
        await expect(insert).resolves.toEqual(expect.any(String));
      } else {
        expect({
          discountType,
          discountValue,
          rejectedBy: await rejectedBy(insert),
        }).toEqual({
          discountType,
          discountValue,
          rejectedBy: 'ck_promotion_discount_value',
        });
      }
    }

    for (const [field, value, constraint] of [
      ['redemptionCount', -1, 'ck_promotion_redemption_count'],
      ['usageLimit', 0, 'ck_promotion_usage_limit'],
      ['perCustomerLimit', 0, 'ck_promotion_per_customer_limit'],
      ['minOrderAmountMinorUnits', 0, 'ck_promotion_min_order_amount'],
      ['minWeightGrams', 0, 'ck_promotion_min_weight'],
    ] as const) {
      expect(
        await rejectedBy(insertPromotion({ [field]: value, tenantId: t })),
      ).toBe(constraint);
      await expect(
        insertPromotion({ [field]: value + 1, tenantId: t }),
      ).resolves.toEqual(expect.any(String));
    }

    const startsAt = new Date('2026-06-01T00:00:00Z');
    expect(
      await rejectedBy(
        insertPromotion({ endsAt: startsAt, startsAt, tenantId: t }),
      ),
    ).toBe('ck_promotion_period');
    expect(
      await rejectedBy(
        insertPromotion({
          endsAt: new Date(startsAt.getTime() - 1),
          startsAt,
          tenantId: t,
        }),
      ),
    ).toBe('ck_promotion_period');
    await expect(
      insertPromotion({
        endsAt: new Date(startsAt.getTime() + 1),
        startsAt,
        tenantId: t,
      }),
    ).resolves.toEqual(expect.any(String));
  });

  it('M1. uq_promotion_tenant_code: unique within a tenant, allowed across tenants, any number of code-less promotions', async () => {
    await insertPromotion({ code: 'SAMECODE', tenantId: BOOTSTRAP_TENANT_ID });
    expect(
      await rejectedBy(
        insertPromotion({ code: 'SAMECODE', tenantId: BOOTSTRAP_TENANT_ID }),
      ),
    ).toBe('uq_promotion_tenant_code');
    await expect(
      insertPromotion({ code: 'SAMECODE', tenantId: secondTenant }),
    ).resolves.toEqual(expect.any(String));
    await insertPromotion({ code: null, tenantId: BOOTSTRAP_TENANT_ID });
    await expect(
      insertPromotion({ code: null, tenantId: BOOTSTRAP_TENANT_ID }),
    ).resolves.toEqual(expect.any(String));
  });

  it('M1. composite tenant FKs reject another tenant’s service, order, customer and staff', async () => {
    expect(
      await rejectedBy(
        insertPromotion({
          serviceId: secondService,
          tenantId: BOOTSTRAP_TENANT_ID,
        }),
      ),
    ).toBe('fk_promotion_service_tenant');
    await expect(
      insertPromotion({ serviceId: service, tenantId: BOOTSTRAP_TENANT_ID }),
    ).resolves.toEqual(expect.any(String));

    const own = {
      customerId: customer,
      orderId: order,
      tenantId: BOOTSTRAP_TENANT_ID,
      appliedBy: staff,
    };
    expect(
      await rejectedBy(insertApplied({ ...own, orderId: secondOrder })),
    ).toBe('fk_applied_promotion_order_tenant');
    expect(
      await rejectedBy(insertApplied({ ...own, customerId: secondCustomer })),
    ).toBe('fk_applied_promotion_customer_tenant');
    expect(
      await rejectedBy(insertApplied({ ...own, appliedBy: secondStaff })),
    ).toBe('fk_applied_promotion_applied_by_tenant');
    expect(
      await rejectedBy(
        insertApplied({
          ...own,
          removedAt: new Date(),
          removedBy: secondStaff,
        }),
      ),
    ).toBe('fk_applied_promotion_removed_by_tenant');
    expect(
      await rejectedBy(insertApplied({ ...own, tenantId: randomUUID() })),
    ).toMatch(/^fk_applied_promotion_/);
  });

  it('M1. applied promotion CHECKs: 0 <= discount <= base (A3), removal fields both null or both set', async () => {
    const own = {
      customerId: customer,
      orderId: order,
      tenantId: BOOTSTRAP_TENANT_ID,
      appliedBy: staff,
    };
    for (const [base, discount, accepted] of [
      [1500, -1, false],
      [1500, 0, true],
      [1500, 1500, true],
      [1500, 1501, false],
      [0, 0, true],
    ] as const) {
      const insert = insertApplied({
        ...own,
        discountBaseMinorUnits: base,
        discountMinorUnits: discount,
      });
      if (accepted) {
        await expect(insert).resolves.toEqual(expect.any(String));
      } else {
        expect({
          base,
          discount,
          rejectedBy: await rejectedBy(insert),
        }).toEqual({
          base,
          discount,
          rejectedBy: 'ck_applied_promotion_discount',
        });
      }
    }

    expect(
      await rejectedBy(insertApplied({ ...own, removedAt: new Date() })),
    ).toBe('ck_applied_promotion_removed');
    expect(await rejectedBy(insertApplied({ ...own, removedBy: staff }))).toBe(
      'ck_applied_promotion_removed',
    );
    await expect(
      insertApplied({ ...own, removedAt: new Date(), removedBy: staff }),
    ).resolves.toEqual(expect.any(String));
  });

  // Each refusal is built in a transaction that is always rolled back.
  it.each([
    {
      condition: 'a promotion exists',
      message: /1 promotion\(s\) exist/,
      build: async (r: QueryRunner) => {
        await insertPromotion({ tenantId: secondTenant }, r);
      },
    },
    {
      condition: 'an applied promotion exists',
      message: /1 applied promotion\(s\) exist/,
      build: async (r: QueryRunner) => {
        await insertApplied(
          {
            customerId: secondCustomer,
            orderId: secondOrder,
            tenantId: secondTenant,
            appliedBy: secondStaff,
          },
          r,
        );
      },
    },
    {
      condition: 'an invoice has a non-zero discount',
      message: /1 invoice\(s\) have a non-zero discount/,
      build: async (r: QueryRunner) => {
        await r.query(
          `UPDATE "invoice_entity" SET "discountMinorUnits" = 100, "totalMinorUnits" = 1400, "discountDescription" = 'Welcome', "appliedPromotionId" = $2 WHERE "id" = $1`,
          [existingInvoices[1], randomUUID()],
        );
      },
    },
  ])(
    'M2. down() refuses, changing nothing, when $condition',
    async ({ build, message }) => {
      // Start from a database holding no promotion data.
      await dataSource.query(`DELETE FROM "applied_promotion_entity"`);
      await dataSource.query(`DELETE FROM "promotion_entity"`);

      await inRolledBackTransaction(async (r) => {
        await build(r);
        await expect(migration.down(r)).rejects.toThrow(message);
        await expect(migration.down(r)).rejects.toThrow(
          /^CreatePromotions down\(\) refused: /,
        );
        // Refused before any DDL: the tables and columns are intact.
        const [{ present }] = (await r.query(
          `SELECT (to_regclass('promotion_entity') IS NOT NULL AND to_regclass('applied_promotion_entity') IS NOT NULL) AS "present"`,
        )) as { present: boolean }[];
        expect(present).toBe(true);
        const [{ count }] = (await r.query(
          `SELECT count(*)::int AS "count" FROM information_schema.columns WHERE "table_name" = 'invoice_entity' AND "column_name" IN ('discountDescription', 'appliedPromotionId')`,
        )) as { count: number }[];
        expect(count).toBe(2);
      });
    },
  );

  it('M2. down() on an empty database drops every object up() created, and up() then recreates them', async () => {
    await inTransaction((r) => migration.down(r));

    expect(await tableExists('promotion_entity')).toBe(false);
    expect(await tableExists('applied_promotion_entity')).toBe(false);
    expect(await enumNames()).toEqual([]);
    expect(await invoiceColumns()).toEqual([]);
    for (const name of NEW_INDEXES) {
      expect(await indexDef(name)).toBeUndefined();
    }
    // The targets the new FKs used belong to earlier migrations and stay.
    expect(await constraintNames('service_entity')).toContain(
      'uq_service_id_tenant',
    );
    expect(await constraintNames('laundry_order_entity')).toContain(
      'uq_laundry_order_id_tenant',
    );
    expect(await constraintNames('customer_entity')).toContain(
      'uq_customer_id_tenant',
    );
    expect(await constraintNames('admin_user_entity')).toContain(
      'uq_admin_user_id_tenant',
    );

    await inTransaction((r) => migration.up(r));
    expect(await enumNames()).toEqual(NEW_ENUMS);
    expect(await constraintNames('promotion_entity')).toEqual(
      expect.arrayContaining(PROMOTION_CONSTRAINTS),
    );
    expect(await constraintNames('applied_promotion_entity')).toEqual(
      expect.arrayContaining(APPLIED_CONSTRAINTS),
    );
    for (const name of NEW_INDEXES) {
      expect(await indexDef(name)).toEqual(expect.any(String));
    }
    expect(await invoiceColumns()).toHaveLength(2);
  });
});
