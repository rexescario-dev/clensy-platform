import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TenantEntity } from '../../../admins/infrastructure/persistence/tenant.entity';
import { Promotion } from '../../domain/promotion';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import {
  PROMOTION_CODE_MAX_LENGTH,
  PROMOTION_NAME_MAX_LENGTH,
} from '../../domain/promotion-fields';
import { PromotionStatus } from '../../domain/promotion-status';

// Tenant-owned promotion master data (Laundry Promotions spec §4.1; plan
// P9). Owned by `modules/promotions`.
//
// Entity metadata (modelled by `migration:generate`): the columns, the
// enums `promotion_discount_type_enum` / `promotion_status_enum` and
// `fk_promotion_tenant`.
//
// Hand-written in `CreatePromotions` (TypeORM metadata cannot express them;
// `migration:generate` may propose dropping them — do not apply that):
//   - `uq_promotion_id_tenant` (`UNIQUE (id, "tenantId")`);
//   - the partial unique index `uq_promotion_tenant_code` on
//     `("tenantId", code) WHERE code IS NOT NULL` (codes are stored
//     upper-case, so unique within a tenant ignoring case);
//   - the CHECKs `ck_promotion_code_upper`, `ck_promotion_discount_value`,
//     `ck_promotion_redemption_count`, `ck_promotion_usage_limit`,
//     `ck_promotion_per_customer_limit`, `ck_promotion_min_order_amount`,
//     `ck_promotion_min_weight` and `ck_promotion_period`;
//   - the composite FK `fk_promotion_service_tenant` (`("serviceId",
//     "tenantId")` → `service_entity (id, "tenantId")`, `ON DELETE RESTRICT`).
//
// `serviceId` is a plain column with NO relation decorator: its real
// constraint is the composite FK above. Do not "fix" that by adding one.
// `redemptionCount` is maintained only by apply and remove (invariant P1).
@Entity()
export class PromotionEntity implements Promotion {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  tenantId!: string;

  @ManyToOne(() => TenantEntity, {
    nullable: false,
    eager: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'tenantId',
    foreignKeyConstraintName: 'fk_promotion_tenant',
  })
  tenant!: TenantEntity;

  @Column({ type: 'varchar', length: PROMOTION_NAME_MAX_LENGTH })
  name!: string;

  @Column({
    type: 'varchar',
    length: PROMOTION_CODE_MAX_LENGTH,
    nullable: true,
  })
  code!: string | null;

  @Column({
    type: 'enum',
    enum: PromotionDiscountType,
    enumName: 'promotion_discount_type_enum',
  })
  discountType!: PromotionDiscountType;

  @Column({ type: 'integer' })
  discountValue!: number;

  @Column({ type: 'timestamptz' })
  startsAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  endsAt!: Date | null;

  @Column({
    type: 'enum',
    enum: PromotionStatus,
    enumName: 'promotion_status_enum',
  })
  status!: PromotionStatus;

  @Column({ type: 'integer', nullable: true })
  minOrderAmountMinorUnits!: number | null;

  @Column({ type: 'integer', nullable: true })
  minWeightGrams!: number | null;

  @Column({ type: 'uuid', nullable: true })
  serviceId!: string | null;

  @Column({ type: 'integer', nullable: true })
  usageLimit!: number | null;

  @Column({ type: 'integer', nullable: true })
  perCustomerLimit!: number | null;

  @Column({ type: 'integer', default: 0 })
  redemptionCount!: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
