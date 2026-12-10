import { MigrationInterface, QueryRunner } from 'typeorm';

// Invoice voiding and replacement (#222; Invoice Voiding spec §4.2, §4.8;
// Amendment #222 §10.1 items 1, 4). One transaction (TypeORM's migration
// transaction), in this order:
//
//   1. The four nullable columns `voidedAt`, `voidedByStaffId`, `voidReason`,
//      `replacesInvoiceId`. No backfill: every existing invoice is active,
//      with four null fields, which satisfies every constraint below.
//   2. `uq_invoice_laundry_order` (`UNIQUE ("laundryOrderId")`) is replaced
//      by the partial unique index `uq_invoice_active_laundry_order` on
//      `("tenantId", "laundryOrderId") WHERE "paymentStatus" <> 'VOID'`: one
//      active invoice per order. No invoice is VOID today and each order has
//      at most one invoice, so existing rows satisfy it.
//   3. `ck_invoice_void_fields`: VOID exactly when `voidedAt` is set, and the
//      three void fields are all null or all non-null.
//   4. `fk_invoice_voided_by_staff_tenant` → `admin_user_entity (id,
//      "tenantId")` (target `uq_admin_user_id_tenant`, from `CreatePayments`).
//   5. `uq_invoice_id_order_tenant` (`UNIQUE (id, "laundryOrderId",
//      "tenantId")`), the target of `fk_invoice_replaces_invoice`, so a
//      replacement can only name an invoice of its own order and tenant;
//      `uq_invoice_replaces_invoice` (one replacement per void invoice); and
//      `ck_invoice_replaces_not_self`.
//
// Entity metadata on `InvoiceEntity` (what `migration:generate` models): the
// four columns. Hand-written: everything in steps 2–5. `migration:generate`
// may propose dropping them, or re-adding `uq_invoice_laundry_order` — do not
// apply that.
//
// `down()` refuses, before any DDL and without rewriting data, while any
// invoice is VOID, any of the four columns is non-null, or any order has more
// than one invoice. Otherwise it restores `uq_invoice_laundry_order` exactly
// as it was: a UNIQUE constraint (not an index) on `("laundryOrderId")`.
//
// The class MUST stay this module's first export: `test/helpers/migration-db.ts`
// loads each migration as `Object.values(require(file))[0]`.
export class AddInvoiceVoiding1791129600000 implements MigrationInterface {
  name = 'AddInvoiceVoiding1791129600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD "voidedAt" TIMESTAMP WITH TIME ZONE, ADD "voidedByStaffId" uuid, ADD "voidReason" character varying(500), ADD "replacesInvoiceId" uuid`,
    );

    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP CONSTRAINT "uq_invoice_laundry_order"`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_invoice_active_laundry_order" ON "invoice_entity" ("tenantId", "laundryOrderId") WHERE "paymentStatus" <> 'VOID'`,
    );

    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD CONSTRAINT "ck_invoice_void_fields" CHECK ((("paymentStatus" = 'VOID') = ("voidedAt" IS NOT NULL)) AND num_nonnulls("voidedAt", "voidedByStaffId", "voidReason") IN (0, 3))`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD CONSTRAINT "fk_invoice_voided_by_staff_tenant" FOREIGN KEY ("voidedByStaffId", "tenantId") REFERENCES "admin_user_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD CONSTRAINT "uq_invoice_id_order_tenant" UNIQUE ("id", "laundryOrderId", "tenantId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD CONSTRAINT "fk_invoice_replaces_invoice" FOREIGN KEY ("replacesInvoiceId", "laundryOrderId", "tenantId") REFERENCES "invoice_entity"("id", "laundryOrderId", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_invoice_replaces_invoice" ON "invoice_entity" ("replacesInvoiceId") WHERE "replacesInvoiceId" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD CONSTRAINT "ck_invoice_replaces_not_self" CHECK ("replacesInvoiceId" IS NULL OR "replacesInvoiceId" <> "id")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "invoice_entity" WHERE "paymentStatus" = 'VOID'`,
      (count) =>
        `${count} invoice(s) hold paymentStatus VOID, which the previous schema allows only one of per order and cannot link.`,
    );
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "invoice_entity" WHERE num_nonnulls("voidedAt", "voidedByStaffId", "voidReason", "replacesInvoiceId") > 0`,
      (count) =>
        `${count} invoice(s) have a non-null voidedAt, voidedByStaffId, voidReason or replacesInvoiceId, which dropping the columns would lose.`,
    );
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM (SELECT "laundryOrderId" FROM "invoice_entity" GROUP BY "laundryOrderId" HAVING COUNT(*) > 1) AS "orders"`,
      (count) =>
        `${count} laundry order(s) have more than one invoice, which uq_invoice_laundry_order cannot hold.`,
    );

    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP CONSTRAINT "ck_invoice_replaces_not_self"`,
    );
    await queryRunner.query(`DROP INDEX "uq_invoice_replaces_invoice"`);
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP CONSTRAINT "fk_invoice_replaces_invoice"`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP CONSTRAINT "uq_invoice_id_order_tenant"`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP CONSTRAINT "fk_invoice_voided_by_staff_tenant"`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP CONSTRAINT "ck_invoice_void_fields"`,
    );
    await queryRunner.query(`DROP INDEX "uq_invoice_active_laundry_order"`);
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD CONSTRAINT "uq_invoice_laundry_order" UNIQUE ("laundryOrderId")`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP COLUMN "replacesInvoiceId", DROP COLUMN "voidReason", DROP COLUMN "voidedByStaffId", DROP COLUMN "voidedAt"`,
    );
  }

  private async refuseIf(
    queryRunner: QueryRunner,
    countSql: string,
    describe: (count: number) => string,
  ): Promise<void> {
    const [{ count }] = (await queryRunner.query(countSql)) as {
      count: number;
    }[];
    if (count > 0) {
      throw new Error(
        `AddInvoiceVoiding down() refused: ${describe(count)} No data is rewritten; change those invoices by hand first.`,
      );
    }
  }
}
