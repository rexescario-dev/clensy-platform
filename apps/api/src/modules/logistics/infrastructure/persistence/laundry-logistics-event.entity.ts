import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { TenantEntity } from '../../../admins/infrastructure/persistence/tenant.entity';
import { LaundryLogisticsEvent } from '../../domain/laundry-logistics-event';
import { LaundryLogisticsEventType } from '../../domain/laundry-logistics-event-type';
import { LaundryLogisticsStatus } from '../../domain/laundry-logistics-status';
import { REASON_MAX_LENGTH } from '../../domain/laundry-logistics-reason';

// One append-only history row of a leg (Laundry Logistics spec §4.6,
// §4.11). Each row records the leg's state AFTER the change. No
// `UpdateDateColumn`, and no code path updates or deletes a row (no database
// trigger; plan decision i). `occurredAt` is `now()`, the write
// transaction's time, so the history is ordered by `sequence`.
//
// Entity metadata (modelled by `migration:generate`): the columns, the enum
// `laundry_logistics_event_type_enum` (and `status` on the shared
// `laundry_logistics_status_enum`), `fk_laundry_logistics_event_tenant` and
// the UNIQUE constraint `uq_laundry_logistics_event_leg_sequence`
// (`("legId", sequence)`).
//
// Hand-written in `CreateLaundryLogistics` (`migration:generate` may propose
// dropping them — do not apply that):
//   - `ck_laundry_logistics_event_sequence` (`sequence >= 1`);
//   - composite FKs, all `ON DELETE RESTRICT`:
//     `fk_laundry_logistics_event_leg_tenant` (`("legId", "tenantId")` →
//     `laundry_logistics_entity (id, "tenantId")`),
//     `fk_laundry_logistics_event_assigned_staff_tenant` and
//     `fk_laundry_logistics_event_actor_tenant` (`("assignedStaffId",
//     "tenantId")` / `("actorStaffId", "tenantId")` → `admin_user_entity (id,
//     "tenantId")`).
//
// `legId`, `assignedStaffId` and `actorStaffId` are plain columns with NO
// relation decorator (the `Payment.recordedByStaffId` precedent). Do not
// "fix" that by adding a decorator.
@Entity()
@Unique('uq_laundry_logistics_event_leg_sequence', ['legId', 'sequence'])
@Index('idx_laundry_logistics_event_tenant_occurred', [
  'tenantId',
  'occurredAt',
])
export class LaundryLogisticsEventEntity implements LaundryLogisticsEvent {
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
    foreignKeyConstraintName: 'fk_laundry_logistics_event_tenant',
  })
  tenant!: TenantEntity;

  @Column({ type: 'uuid' })
  legId!: string;

  @Column({ type: 'integer' })
  sequence!: number;

  @Column({
    type: 'enum',
    enum: LaundryLogisticsEventType,
    enumName: 'laundry_logistics_event_type_enum',
  })
  type!: LaundryLogisticsEventType;

  @Column({
    type: 'enum',
    enum: LaundryLogisticsStatus,
    enumName: 'laundry_logistics_status_enum',
  })
  status!: LaundryLogisticsStatus;

  @Column({ type: 'timestamptz', nullable: true })
  scheduledAt!: Date | null;

  @Column({ type: 'uuid', nullable: true })
  assignedStaffId!: string | null;

  @Column({ type: 'integer' })
  feeMinorUnits!: number;

  @Column({ type: 'varchar', length: REASON_MAX_LENGTH, nullable: true })
  reason!: string | null;

  @Column({ type: 'uuid' })
  actorStaffId!: string;

  @CreateDateColumn({ type: 'timestamptz' })
  occurredAt!: Date;
}
