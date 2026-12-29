import { MigrationInterface, QueryRunner } from 'typeorm';

// Laundry reporting (#43; Laundry Reporting spec §4.10; plan decision P7).
// Three plain indexes, so that every report's tenant-and-range filter has one:
//
//   - `idx_laundry_order_line_tenant_created`: lines by pricing time;
//   - `idx_payment_tenant_paid`: payments and refunds by `paidAt`;
//   - `idx_laundry_logistics_event_tenant_occurred`: events by `occurredAt`.
//
// No other schema change. All three are entity metadata (`@Index`), so
// `migration:generate` models them.
//
// The class MUST stay this module's first export: `test/helpers/migration-db.ts`
// loads each migration as `Object.values(require(file))[0]`.
export class AddLaundryReportingIndexes1791388800000 implements MigrationInterface {
  name = 'AddLaundryReportingIndexes1791388800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "idx_laundry_order_line_tenant_created" ON "laundry_order_line_entity" ("tenantId", "createdAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_payment_tenant_paid" ON "payment_entity" ("tenantId", "paidAt")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_laundry_logistics_event_tenant_occurred" ON "laundry_logistics_event_entity" ("tenantId", "occurredAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."idx_laundry_logistics_event_tenant_occurred"`,
    );
    await queryRunner.query(`DROP INDEX "public"."idx_payment_tenant_paid"`);
    await queryRunner.query(
      `DROP INDEX "public"."idx_laundry_order_line_tenant_created"`,
    );
  }
}
