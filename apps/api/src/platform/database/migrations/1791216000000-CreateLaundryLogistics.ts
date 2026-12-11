import { MigrationInterface, QueryRunner } from 'typeorm';

// Laundry collection and return-delivery logistics (#42; Laundry Logistics
// spec §4.2, §4.3, §4.6, §4.11; Amendment #42 to #37, lifecycle §10.1 item
// 12, and to #38, invoices §11.1 item 1; planning decisions s, t). One
// transaction (TypeORM's migration transaction), in this order:
//
//   1. `AWAITING_COLLECTION` on `laundry_order_status_enum`, placed
//      `BEFORE 'RECEIVED'` so a status sort lists it first (decision s).
//      `ADD VALUE` inside a transaction is allowed on PostgreSQL 12+ as long
//      as nothing uses the new value in that same transaction. Nothing here
//      names it: no CHECK, index, default or backfill. A later migration
//      MUST NOT use it in the same `migration:run` transaction as this one.
//   2. The logistics enums and `laundry_logistics_entity` /
//      `laundry_logistics_event_entity`, with their CHECKs (which name only
//      the new logistics enum values), the composite tenant FKs (targets
//      `uq_laundry_order_id_tenant` from `AddLaundryBillingTenant` and
//      `uq_admin_user_id_tenant` from `CreatePayments`) and
//      `uq_laundry_logistics_id_tenant`, the target of the event's leg FK.
//      Every FK is `ON DELETE RESTRICT`.
//   3. `laundry_order_entity."intakeMethod"` (`laundry_intake_method_enum`,
//      `NOT NULL DEFAULT 'DROP_OFF'`): every existing order was a drop-off.
//   4. `invoice_line_entity.kind` (`invoice_line_kind_enum`, `NOT NULL
//      DEFAULT 'ORDER_LINE'`) and the partial unique index
//      `uq_invoice_line_fee_kind` on `("invoiceId", kind) WHERE kind <>
//      'ORDER_LINE'`: at most one line of each fee kind per invoice.
//
// Entity metadata (what `migration:generate` models): on
// `LaundryLogisticsEntity` / `LaundryLogisticsEventEntity`, the columns, the
// enums, the PKs, `fk_laundry_logistics_tenant`,
// `fk_laundry_logistics_event_tenant`,
// `uq_laundry_logistics_order_direction` and
// `uq_laundry_logistics_event_leg_sequence`; `LaundryOrderEntity.intakeMethod`;
// `InvoiceLineEntity.kind`. Hand-written: `uq_laundry_logistics_id_tenant`,
// `ck_laundry_logistics_fee`, `ck_laundry_logistics_scheduled_at`,
// `ck_laundry_logistics_completed_at`, `ck_laundry_logistics_event_sequence`,
// the composite FKs `fk_laundry_logistics_order_tenant`,
// `fk_laundry_logistics_assigned_staff_tenant`,
// `fk_laundry_logistics_event_leg_tenant`,
// `fk_laundry_logistics_event_assigned_staff_tenant`,
// `fk_laundry_logistics_event_actor_tenant`, the index
// `uq_invoice_line_fee_kind`, and step 1's `BEFORE 'RECEIVED'` position.
// `migration:generate` may propose dropping them — do not apply that.
//
// `down()` refuses, before any DDL and without rewriting data, while any
// leg exists, any order has `intakeMethod = 'COLLECTION'` or `status =
// 'AWAITING_COLLECTION'`, or any invoice line has a kind other than
// `ORDER_LINE`. Otherwise it drops everything `up()` created except the
// `AWAITING_COLLECTION` enum value: PostgreSQL cannot drop an enum value
// without rebuilding the type, and after the refusal check no row uses it.
//
// The class MUST stay this module's first export: `test/helpers/migration-db.ts`
// loads each migration as `Object.values(require(file))[0]`.
export class CreateLaundryLogistics1791216000000 implements MigrationInterface {
  name = 'CreateLaundryLogistics1791216000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "public"."laundry_order_status_enum" ADD VALUE IF NOT EXISTS 'AWAITING_COLLECTION' BEFORE 'RECEIVED'`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."laundry_logistics_direction_enum" AS ENUM('COLLECTION', 'RETURN_DELIVERY')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."laundry_logistics_status_enum" AS ENUM('UNSCHEDULED', 'SCHEDULED', 'EN_ROUTE', 'COMPLETED', 'FAILED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."laundry_logistics_event_type_enum" AS ENUM('CREATED', 'SCHEDULED', 'RESCHEDULED', 'STAFF_ASSIGNED', 'STAFF_UNASSIGNED', 'EN_ROUTE', 'COMPLETED', 'FAILED', 'CANCELLED', 'FEE_CHANGED')`,
    );

    await queryRunner.query(
      `CREATE TABLE "laundry_logistics_entity" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenantId" uuid NOT NULL, "laundryOrderId" uuid NOT NULL, "direction" "public"."laundry_logistics_direction_enum" NOT NULL, "addressLabel" character varying(100) NOT NULL, "addressLine1" character varying(200) NOT NULL, "addressLine2" character varying(200), "city" character varying(100) NOT NULL, "region" character varying(100) NOT NULL, "postalCode" character varying(20) NOT NULL, "accessNotes" character varying(1000), "sourcePropertyId" uuid, "feeMinorUnits" integer NOT NULL, "scheduledAt" TIMESTAMP WITH TIME ZONE, "assignedStaffId" uuid, "status" "public"."laundry_logistics_status_enum" NOT NULL, "completedAt" TIMESTAMP WITH TIME ZONE, "lastFailureReason" character varying(500), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_laundry_logistics_order_direction" UNIQUE ("tenantId", "laundryOrderId", "direction"), CONSTRAINT "uq_laundry_logistics_id_tenant" UNIQUE ("id", "tenantId"), CONSTRAINT "ck_laundry_logistics_fee" CHECK ("feeMinorUnits" >= 0), CONSTRAINT "ck_laundry_logistics_scheduled_at" CHECK ("scheduledAt" IS NOT NULL OR "status" IN ('UNSCHEDULED', 'CANCELLED')), CONSTRAINT "ck_laundry_logistics_completed_at" CHECK (("status" = 'COMPLETED') = ("completedAt" IS NOT NULL)), CONSTRAINT "PK_ab43fed3cafd8ef7d2ab812dfc5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_logistics_entity" ADD CONSTRAINT "fk_laundry_logistics_tenant" FOREIGN KEY ("tenantId") REFERENCES "tenant_entity"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_logistics_entity" ADD CONSTRAINT "fk_laundry_logistics_order_tenant" FOREIGN KEY ("laundryOrderId", "tenantId") REFERENCES "laundry_order_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_logistics_entity" ADD CONSTRAINT "fk_laundry_logistics_assigned_staff_tenant" FOREIGN KEY ("assignedStaffId", "tenantId") REFERENCES "admin_user_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TABLE "laundry_logistics_event_entity" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenantId" uuid NOT NULL, "legId" uuid NOT NULL, "sequence" integer NOT NULL, "type" "public"."laundry_logistics_event_type_enum" NOT NULL, "status" "public"."laundry_logistics_status_enum" NOT NULL, "scheduledAt" TIMESTAMP WITH TIME ZONE, "assignedStaffId" uuid, "feeMinorUnits" integer NOT NULL, "reason" character varying(500), "actorStaffId" uuid NOT NULL, "occurredAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "uq_laundry_logistics_event_leg_sequence" UNIQUE ("legId", "sequence"), CONSTRAINT "ck_laundry_logistics_event_sequence" CHECK ("sequence" >= 1), CONSTRAINT "PK_141c79b4a672713cc9e62249c06" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_logistics_event_entity" ADD CONSTRAINT "fk_laundry_logistics_event_tenant" FOREIGN KEY ("tenantId") REFERENCES "tenant_entity"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_logistics_event_entity" ADD CONSTRAINT "fk_laundry_logistics_event_leg_tenant" FOREIGN KEY ("legId", "tenantId") REFERENCES "laundry_logistics_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_logistics_event_entity" ADD CONSTRAINT "fk_laundry_logistics_event_assigned_staff_tenant" FOREIGN KEY ("assignedStaffId", "tenantId") REFERENCES "admin_user_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_logistics_event_entity" ADD CONSTRAINT "fk_laundry_logistics_event_actor_tenant" FOREIGN KEY ("actorStaffId", "tenantId") REFERENCES "admin_user_entity"("id", "tenantId") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."laundry_intake_method_enum" AS ENUM('DROP_OFF', 'COLLECTION')`,
    );
    await queryRunner.query(
      `ALTER TABLE "laundry_order_entity" ADD "intakeMethod" "public"."laundry_intake_method_enum" NOT NULL DEFAULT 'DROP_OFF'`,
    );

    await queryRunner.query(
      `CREATE TYPE "public"."invoice_line_kind_enum" AS ENUM('ORDER_LINE', 'COLLECTION_FEE', 'RETURN_DELIVERY_FEE')`,
    );
    await queryRunner.query(
      `ALTER TABLE "invoice_line_entity" ADD "kind" "public"."invoice_line_kind_enum" NOT NULL DEFAULT 'ORDER_LINE'`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_invoice_line_fee_kind" ON "invoice_line_entity" ("invoiceId", "kind") WHERE "kind" <> 'ORDER_LINE'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "laundry_logistics_entity"`,
      (count) =>
        `${count} laundry logistics leg(s) exist, which dropping laundry_logistics_entity and its history would lose.`,
    );
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "laundry_order_entity" WHERE "intakeMethod" = 'COLLECTION' OR "status"::text = 'AWAITING_COLLECTION'`,
      (count) =>
        `${count} laundry order(s) have intakeMethod COLLECTION or status AWAITING_COLLECTION, which the previous schema cannot represent.`,
    );
    await this.refuseIf(
      queryRunner,
      `SELECT COUNT(*)::int AS "count" FROM "invoice_line_entity" WHERE "kind" <> 'ORDER_LINE'`,
      (count) =>
        `${count} invoice line(s) have a kind other than ORDER_LINE, which dropping the kind column would lose.`,
    );

    await queryRunner.query(`DROP INDEX "public"."uq_invoice_line_fee_kind"`);
    await queryRunner.query(
      `ALTER TABLE "invoice_line_entity" DROP COLUMN "kind"`,
    );
    await queryRunner.query(`DROP TYPE "public"."invoice_line_kind_enum"`);
    await queryRunner.query(
      `ALTER TABLE "laundry_order_entity" DROP COLUMN "intakeMethod"`,
    );
    await queryRunner.query(`DROP TYPE "public"."laundry_intake_method_enum"`);
    await queryRunner.query(`DROP TABLE "laundry_logistics_event_entity"`);
    await queryRunner.query(`DROP TABLE "laundry_logistics_entity"`);
    await queryRunner.query(
      `DROP TYPE "public"."laundry_logistics_event_type_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."laundry_logistics_status_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE "public"."laundry_logistics_direction_enum"`,
    );
    // `AWAITING_COLLECTION` stays on `laundry_order_status_enum` (see the
    // header): no row uses it once the refusal check above has passed.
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
        `CreateLaundryLogistics down() refused: ${describe(count)} No data is rewritten; change or remove those rows by hand first.`,
      );
    }
  }
}
