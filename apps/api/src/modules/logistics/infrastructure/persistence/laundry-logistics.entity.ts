import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { TenantEntity } from '../../../admins/infrastructure/persistence/tenant.entity';
import { ADDRESS_LIMITS } from '../../domain/laundry-logistics-address';
import { LaundryLogistics } from '../../domain/laundry-logistics';
import { LaundryLogisticsDirection } from '../../domain/laundry-logistics-direction';
import { LaundryLogisticsStatus } from '../../domain/laundry-logistics-status';
import { REASON_MAX_LENGTH } from '../../domain/laundry-logistics-reason';

// One collection or return-delivery leg of a laundry order (Laundry
// Logistics spec §4.2, §4.3, §4.11). Owned by `modules/logistics`: no other
// module reads or writes this table except through logistics services.
//
// The address snapshot is stored as flat columns on the row (spec §4.2
// "embedded, flat columns"), sized by `ADDRESS_LIMITS` (§4.3). The database
// refuses an over-long value; nothing truncates.
//
// Entity metadata (modelled by `migration:generate`): the columns, the
// enums `laundry_logistics_direction_enum` / `laundry_logistics_status_enum`,
// `fk_laundry_logistics_tenant` and the UNIQUE constraint
// `uq_laundry_logistics_order_direction` (`("tenantId", "laundryOrderId",
// direction)`).
//
// Hand-written in `CreateLaundryLogistics` (TypeORM metadata cannot express
// them; `migration:generate` may propose dropping them — do not apply that):
//   - `uq_laundry_logistics_id_tenant` (`UNIQUE (id, "tenantId")`), the target
//     of `fk_laundry_logistics_event_leg_tenant`;
//   - `ck_laundry_logistics_fee` (`"feeMinorUnits" >= 0`);
//   - `ck_laundry_logistics_scheduled_at` (`scheduledAt` is null only while
//     `UNSCHEDULED` or `CANCELLED`);
//   - `ck_laundry_logistics_completed_at` (`completedAt` is non-null exactly
//     when `COMPLETED`);
//   - composite FKs, all `ON DELETE RESTRICT`:
//     `fk_laundry_logistics_order_tenant` (`("laundryOrderId", "tenantId")` →
//     `laundry_order_entity (id, "tenantId")`) and
//     `fk_laundry_logistics_assigned_staff_tenant` (`("assignedStaffId",
//     "tenantId")` → `admin_user_entity (id, "tenantId")`).
//
// `laundryOrderId`, `assignedStaffId` and `sourcePropertyId` are plain
// columns with NO relation decorator (the `Payment.recordedByStaffId`
// precedent): their real constraints are the composite FKs above, and
// `sourcePropertyId` deliberately has no FK at all (spec §4.2, §4.3
// independence). Do not "fix" that by adding a decorator.
@Entity()
@Unique('uq_laundry_logistics_order_direction', [
  'tenantId',
  'laundryOrderId',
  'direction',
])
export class LaundryLogisticsEntity implements LaundryLogistics {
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
    foreignKeyConstraintName: 'fk_laundry_logistics_tenant',
  })
  tenant!: TenantEntity;

  @Column({ type: 'uuid' })
  laundryOrderId!: string;

  @Column({
    type: 'enum',
    enum: LaundryLogisticsDirection,
    enumName: 'laundry_logistics_direction_enum',
  })
  direction!: LaundryLogisticsDirection;

  @Column({ type: 'varchar', length: ADDRESS_LIMITS.addressLabel })
  addressLabel!: string;

  @Column({ type: 'varchar', length: ADDRESS_LIMITS.addressLine1 })
  addressLine1!: string;

  @Column({
    type: 'varchar',
    length: ADDRESS_LIMITS.addressLine2,
    nullable: true,
  })
  addressLine2!: string | null;

  @Column({ type: 'varchar', length: ADDRESS_LIMITS.city })
  city!: string;

  @Column({ type: 'varchar', length: ADDRESS_LIMITS.region })
  region!: string;

  @Column({ type: 'varchar', length: ADDRESS_LIMITS.postalCode })
  postalCode!: string;

  @Column({
    type: 'varchar',
    length: ADDRESS_LIMITS.accessNotes,
    nullable: true,
  })
  accessNotes!: string | null;

  @Column({ type: 'uuid', nullable: true })
  sourcePropertyId!: string | null;

  @Column({ type: 'integer' })
  feeMinorUnits!: number;

  @Column({ type: 'timestamptz', nullable: true })
  scheduledAt!: Date | null;

  @Column({ type: 'uuid', nullable: true })
  assignedStaffId!: string | null;

  @Column({
    type: 'enum',
    enum: LaundryLogisticsStatus,
    enumName: 'laundry_logistics_status_enum',
  })
  status!: LaundryLogisticsStatus;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ type: 'varchar', length: REASON_MAX_LENGTH, nullable: true })
  lastFailureReason!: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
