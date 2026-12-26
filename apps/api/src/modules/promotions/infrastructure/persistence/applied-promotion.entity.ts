import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TenantEntity } from '../../../admins/infrastructure/persistence/tenant.entity';
import { AppliedPromotion } from '../../domain/applied-promotion';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import {
  PROMOTION_CODE_MAX_LENGTH,
  PROMOTION_NAME_MAX_LENGTH,
} from '../../domain/promotion-fields';

// A promotion applied to a laundry order (Laundry Promotions spec §4.2; plan
// P9). Owned by `modules/promotions`. The snapshot fields (`name`, `code`,
// `discountType`, `discountValue`, `discountBaseMinorUnits`,
// `discountMinorUnits`) never change after insertion (invariant A1);
// removal only fills `removedAt` / `removedBy`. Removed rows are kept.
//
// Entity metadata (modelled by `migration:generate`): the columns, the
// shared enum `promotion_discount_type_enum` and `fk_applied_promotion_tenant`.
//
// Hand-written in `CreatePromotions` (TypeORM metadata cannot express them;
// `migration:generate` may propose dropping them — do not apply that):
//   - `ck_applied_promotion_discount` (A3: `0 <= discountMinorUnits <=
//     discountBaseMinorUnits`) and `ck_applied_promotion_removed`
//     (`removedAt` and `removedBy` both null or both set);
//   - composite FKs, all `ON DELETE RESTRICT`:
//     `fk_applied_promotion_order_tenant` (→ `laundry_order_entity`),
//     `fk_applied_promotion_customer_tenant` (→ `customer_entity`),
//     `fk_applied_promotion_applied_by_tenant` and
//     `fk_applied_promotion_removed_by_tenant` (→ `admin_user_entity`);
//   - the plain indexes `idx_applied_promotion_tenant_order` and
//     `idx_applied_promotion_tenant_promotion_customer` (partial, `WHERE
//     "removedAt" IS NULL`).
//
// Deliberately absent: a unique constraint or index per order (A2 is an
// application rule under the order lock, so stacking can later be allowed by
// changing the rule alone) and any FK on `promotionId` (a soft pointer,
// §4.2). `laundryOrderId`, `customerId`, `appliedBy` and `removedBy` are
// plain columns with NO relation decorator: their real constraints are the
// composite FKs above. Do not "fix" either by adding a decorator.
@Entity()
export class AppliedPromotionEntity implements AppliedPromotion {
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
    foreignKeyConstraintName: 'fk_applied_promotion_tenant',
  })
  tenant!: TenantEntity;

  @Column({ type: 'uuid' })
  laundryOrderId!: string;

  @Column({ type: 'uuid' })
  customerId!: string;

  @Column({ type: 'uuid', nullable: true })
  promotionId!: string | null;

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

  @Column({ type: 'integer' })
  discountBaseMinorUnits!: number;

  @Column({ type: 'integer' })
  discountMinorUnits!: number;

  @Column({ type: 'timestamptz' })
  appliedAt!: Date;

  @Column({ type: 'uuid' })
  appliedBy!: string;

  @Column({ type: 'timestamptz', nullable: true })
  removedAt!: Date | null;

  @Column({ type: 'uuid', nullable: true })
  removedBy!: string | null;
}
