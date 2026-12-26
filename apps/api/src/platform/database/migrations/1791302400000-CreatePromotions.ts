import { MigrationInterface, QueryRunner } from 'typeorm';

// Laundry promotions and discounts (#40; Laundry Promotions spec §4.1, §4.2,
// §4.8; plan decision P9). One transaction (TypeORM's migration
// transaction), in this order:
//
//   1. The enums `promotion_discount_type_enum` (shared by both tables) and
//      `promotion_status_enum`.
//   2. `promotion_entity`, with `uq_promotion_id_tenant`, the §4.1 CHECKs,
//      the partial unique index `uq_promotion_tenant_code` on
//      `("tenantId", code) WHERE code IS NOT NULL` (codes are stored
//      upper-case, so this is unique ignoring case; two tenants may share a
//      code), `fk_promotion_tenant` and the composite
//      `fk_promotion_service_tenant` (target `uq_service_id_tenant`).
//   3. `applied_promotion_entity`, with A3 (`ck_applied_promotion_discount`),
//      `ck_applied_promotion_removed`, `fk_applied_promotion_tenant` and the
//      composite FKs to the order (`uq_laundry_order_id_tenant`), the
//      customer (`uq_customer_id_tenant`) and the applying and removing staff
//      (`uq_admin_user_id_tenant`); and two plain indexes. Deliberately NO
//      unique constraint or index per order (A2: one in-effect applied
//      promotion per order is an application rule under the order lock) and
//      NO foreign key on `promotionId` (§4.2: a soft pointer).
//   4. `invoice_entity."discountDescription"` (`varchar(140)`, fits a name of
//      100, a code of 32 and " ()") and `invoice_entity."appliedPromotionId"`
//      (`uuid`, a soft pointer with no FK, §4.8), both nullable with no
//      default: existing invoices keep discount 0 and both columns null.
//
// Every FK is `ON DELETE RESTRICT`.
//
// Entity metadata (what `migration:generate` models): on `PromotionEntity` /
// `AppliedPromotionEntity`, the columns, the enums, the PKs,
// `fk_promotion_tenant` and `fk_applied_promotion_tenant`; the two
// `InvoiceEntity` columns. Hand-written: `uq_promotion_id_tenant`,
// `uq_promotion_tenant_code`, `ck_promotion_code_upper`,
// `ck_promotion_discount_value`, `ck_promotion_redemption_count`,
// `ck_promotion_usage_limit`, `ck_promotion_per_customer_limit`,
// `ck_promotion_min_order_amount`, `ck_promotion_min_weight`,
// `ck_promotion_period`, `ck_applied_promotion_discount`,
// `ck_applied_promotion_removed`, the composite FKs
// `fk_promotion_service_tenant`, `fk_applied_promotion_order_tenant`,
// `fk_applied_promotion_customer_tenant`,
// `fk_applied_promotion_applied_by_tenant`,
// `fk_applied_promotion_removed_by_tenant`, and the indexes
// `idx_applied_promotion_tenant_order` and
// `idx_applied_promotion_tenant_promotion_customer`. `migration:generate`
// may propose dropping them, or creating the shared
// `promotion_discount_type_enum` twice — do not apply that.
//
// `down()` refuses, before any DDL and without rewriting data, while any
// promotion, any applied promotion, or any invoice with a non-zero discount
// exists. Otherwise it drops everything `up()` created.
//
// The class MUST stay this module's first export: `test/helpers/migration-db.ts`
// loads each migration as `Object.values(require(file))[0]`.
export class CreatePromotions1791302400000 implements MigrationInterface {
  name = 'CreatePromotions1791302400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."promotion_discount_type_enum" AS ENUM('PERCENTAGE', 'FIXED_AMOUNT')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."promotion_status_enum" AS ENUM('ACTIVE', 'INACTIVE')`,
    );

    await queryRunner.query(
      `CREATE TABLE "promotion_entity" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenantId" uuid NOT NULL, "name" character varying(100) NOT NULL, "code" character varying(32), "discountType" "public"."promotion_discount_type_enum" NOT NULL, "discountValue" integer NOT NULL, "startsAt" TIMESTAMP WITH TIME ZONE NOT NULL, "endsAt" TIMESTAMP WITH TIME ZONE, "status" "public"."promotion_status_enum" NOT NULL, "minOrderAmountMinorUnits" integer, "minWeightGrams" integer, "serviceId" uuid, "usageLimit" integer, "perCustomerLimit" integer, "redemptionCount" integer NOT NULL DEFAULT 0, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_promotion_id_tenant" UNIQUE ("id", "tenantId"), CONSTRAINT "ck_promotion_code_upper" CHECK ("code" IS NULL OR ("code" = upper("code") AND "code" ~ '^[A-Z0-9_-]+$')), CONSTRAINT "ck_promotion_discount_value" CHECK (("discountType" = 'PERCENTAGE' AND "discountValue" BETWEEN 1 AND 10000) OR ("discountType" = 'FIXED_AMOUNT' AND "discountValue" >= 1)), CONSTRAINT "ck_promotion_redemption_count" CHECK ("redemptionCount" >= 0), CONSTRAINT "ck_promotion_usage_limit" CHECK ("usageLimit" IS NULL OR "usageLimit" >= 1), CONSTRAINT "ck_promotion_per_customer_limit" CHECK ("perCustomerLimit" IS NULL OR "perCustomerLimit" >= 1), CONSTRAINT "ck_promotion_min_order_amount" CHECK ("minOrderAmountMinorUnits" IS NULL OR "minOrderAmountMinorUnits" >= 1), CONSTRAINT "ck_promotion_min_weight" CHECK ("minWeightGrams" IS NULL OR "minWeightGrams" >= 1), CONSTRAINT "ck_promotion_period" CHECK ("endsAt" IS NULL OR "endsAt" > "startsAt"), CONSTRAINT "PK_00dd9e22d3c42e89b98a238efc8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_promotion_tenant_code" ON "promotion_entity" ("tenantId", "code") WHERE "code" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "promotion_entity" ADD CONSTRAINT "fk_promotion_tenant" FOREIGN KEY ("tenantId") REFERENCES "tenant_entity"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "promotion_entity" ADD CONSTRAINT "fk_promotion_service_tenant" FOREIGN KEY ("serviceId", "tenantId") REFERENCES "service_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TABLE "applied_promotion_entity" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenantId" uuid NOT NULL, "laundryOrderId" uuid NOT NULL, "customerId" uuid NOT NULL, "promotionId" uuid, "name" character varying(100) NOT NULL, "code" character varying(32), "discountType" "public"."promotion_discount_type_enum" NOT NULL, "discountValue" integer NOT NULL, "discountBaseMinorUnits" integer NOT NULL, "discountMinorUnits" integer NOT NULL, "appliedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "appliedBy" uuid NOT NULL, "removedAt" TIMESTAMP WITH TIME ZONE, "removedBy" uuid, CONSTRAINT "ck_applied_promotion_discount" CHECK ("discountMinorUnits" >= 0 AND "discountMinorUnits" <= "discountBaseMinorUnits"), CONSTRAINT "ck_applied_promotion_removed" CHECK (("removedAt" IS NULL) = ("removedBy" IS NULL)), CONSTRAINT "PK_6b181329dc95554f3952a52e2c9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_applied_promotion_tenant_order" ON "applied_promotion_entity" ("tenantId", "laundryOrderId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_applied_promotion_tenant_promotion_customer" ON "applied_promotion_entity" ("tenantId", "promotionId", "customerId") WHERE "removedAt" IS NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "applied_promotion_entity" ADD CONSTRAINT "fk_applied_promotion_tenant" FOREIGN KEY ("tenantId") REFERENCES "tenant_entity"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "applied_promotion_entity" ADD CONSTRAINT "fk_applied_promotion_order_tenant" FOREIGN KEY ("laundryOrderId", "tenantId") REFERENCES "laundry_order_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "applied_promotion_entity" ADD CONSTRAINT "fk_applied_promotion_customer_tenant" FOREIGN KEY ("customerId", "tenantId") REFERENCES "customer_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "applied_promotion_entity" ADD CONSTRAINT "fk_applied_promotion_applied_by_tenant" FOREIGN KEY ("appliedBy", "tenantId") REFERENCES "admin_user_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "applied_promotion_entity" ADD CONSTRAINT "fk_applied_promotion_removed_by_tenant" FOREIGN KEY ("removedBy", "tenantId") REFERENCES "admin_user_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD "discountDescription" character varying(140)`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" ADD "appliedPromotionId" uuid`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "promotion_entity"`,
      (count) =>
        `${count} promotion(s) exist, which dropping promotion_entity would lose.`,
    );
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "applied_promotion_entity"`,
      (count) =>
        `${count} applied promotion(s) exist, which dropping applied_promotion_entity would lose.`,
    );
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "invoice_entity" WHERE "discountMinorUnits" <> 0`,
      (count) =>
        `${count} invoice(s) have a non-zero discount, whose description and applied promotion dropping the new invoice columns would lose.`,
    );

    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP COLUMN "appliedPromotionId"`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_entity" DROP COLUMN "discountDescription"`,
    );
    await queryRunner.query(`DROP TABLE "applied_promotion_entity"`);
    await queryRunner.query(`DROP TABLE "promotion_entity"`);
    await queryRunner.query(`DROP TYPE "public"."promotion_status_enum"`);
    await queryRunner.query(
      `DROP TYPE "public"."promotion_discount_type_enum"`,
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
        `CreatePromotions down() refused: ${describe(count)} No data is rewritten; change or remove those rows by hand first.`,
      );
    }
  }
}
