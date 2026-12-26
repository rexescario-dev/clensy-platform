import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { TenantEntity } from '../../../admins/infrastructure/persistence/tenant.entity';
import { CustomerEntity } from '../../../customers/infrastructure/persistence/customer.entity';
import { LaundryOrderEntity } from '../../../laundry/infrastructure/persistence/laundry-order.entity';
import { PaymentEntity } from '../../../payments/infrastructure/persistence/payment.entity';
import { Invoice } from '../../domain/invoice';
import { InvoicePaymentStatus } from '../../domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../../domain/invoice-payment-terms';
import { InvoiceLineEntity } from './invoice-line.entity';

// The billing aggregate (spec §4.2). Generated once from a priced
// `LaundryOrder`; the commercial snapshot is immutable, and
// `amountPaidMinorUnits` / `paymentStatus` are the designated #39 mutation
// surface (#38 writes `0` / `UNPAID` once).
//
// `@Unique('uq_invoice_tenant_number', …)` emits a real PostgreSQL UNIQUE
// constraint (visible in `pg_constraint`, driver-reported name = the given
// name) — NOT `@Index(..., { unique: true })`.
//
// Voiding (#222; Invoice Voiding spec §4.8): one ACTIVE invoice per order.
// The hand-written partial unique index `uq_invoice_active_laundry_order`
// (`("tenantId", "laundryOrderId") WHERE "paymentStatus" <> 'VOID'`), added
// by `AddInvoiceVoiding`, replaced `uq_invoice_laundry_order` and is the
// correctness mechanism for it; the application pre-check is only a clean
// error for the common case. `AddInvoiceVoiding` also hand-writes
// `ck_invoice_void_fields`, `fk_invoice_voided_by_staff_tenant`
// (`("voidedByStaffId", "tenantId")` → `admin_user_entity (id, "tenantId")`),
// `uq_invoice_id_order_tenant` (`UNIQUE (id, "laundryOrderId", "tenantId")`),
// `fk_invoice_replaces_invoice` (`("replacesInvoiceId", "laundryOrderId",
// "tenantId")` → that target), `uq_invoice_replaces_invoice` (partial, on
// `"replacesInvoiceId"`) and `ck_invoice_replaces_not_self`.
// `voidedByStaffId` / `replacesInvoiceId` are plain columns with NO relation
// decorator: one would emit an id-only FK. `migration:generate` may propose
// dropping the hand-written objects or re-adding `uq_invoice_laundry_order` —
// do not apply that.
//
// The `laundryOrder` / `customer` `@ManyToOne` relations are persistence
// metadata only — `BillingModule` MUST NOT register `LaundryOrderEntity` /
// `CustomerEntity` on any `forFeature` (spec §4.1). There is no relation to
// any `Promotion` / logistics aggregate.
//
// Payments (#39 spec §4.1, §4.9; planning decision l): `payments` is the
// inverse of `PaymentEntity.invoice`, relation metadata only — the payment
// rows' real FK is the hand-written composite `fk_payment_invoice_tenant`
// (`("invoiceId", "tenantId")` → `(id, "tenantId")`), whose target, the
// hand-written `uq_invoice_id_tenant` (`UNIQUE (id, "tenantId")`), is added
// on this table by `CreatePayments`. `BillingModule` does not register
// `PaymentEntity`; `PaymentsModule` does. Only `amountPaidMinorUnits` /
// `paymentStatus` are written after generation, by `InvoicePaymentWriter`.
//
// Tenant ownership (#87): `tenantId` (the originating order's) +
// `fk_invoice_tenant` are expressed here; invoice numbers are unique per
// tenant (`uq_invoice_tenant_number`) and allocated per tenant from the
// hand-written `invoice_number_counter` table (#87 slice decision 9), which
// has no entity. `laundryOrder` / `customer` keep their relations but set
// `createForeignKeyConstraints: false`; the composite
// `fk_invoice_laundry_order_tenant` / `fk_invoice_customer_tenant` FKs and
// `idx_invoice_tenant_issue` are hand-written in `AddLaundryBillingTenant`.
// `migration:generate` may propose dropping them or re-adding id-only FKs —
// do not apply that.
//
// `amountDueMinorUnits` is deliberately NOT a column — it is
// `totalMinorUnits - amountPaidMinorUnits`, resolved on read.
@Entity()
@Unique('uq_invoice_tenant_number', ['tenantId', 'invoiceNumber'])
export class InvoiceEntity implements Invoice {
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
    foreignKeyConstraintName: 'fk_invoice_tenant',
  })
  tenant!: TenantEntity;

  @Column({ type: 'varchar' })
  invoiceNumber!: string;

  @Column({ type: 'uuid' })
  laundryOrderId!: string;

  @ManyToOne(() => LaundryOrderEntity, {
    nullable: false,
    eager: false,
    createForeignKeyConstraints: false,
  })
  @JoinColumn({ name: 'laundryOrderId' })
  laundryOrder!: LaundryOrderEntity;

  @Column({ type: 'uuid' })
  @Index('IDX_invoice_customer_id')
  customerId!: string;

  @ManyToOne(() => CustomerEntity, {
    nullable: false,
    eager: false,
    createForeignKeyConstraints: false,
  })
  @JoinColumn({ name: 'customerId' })
  customer!: CustomerEntity;

  @Column({ type: 'integer' })
  subtotalMinorUnits!: number;

  @Column({ type: 'integer' })
  discountMinorUnits!: number;

  @Column({ type: 'integer' })
  totalMinorUnits!: number;

  @Column({ type: 'integer' })
  amountPaidMinorUnits!: number;

  @Column({
    type: 'enum',
    enum: InvoicePaymentStatus,
    enumName: 'invoice_payment_status_enum',
  })
  @Index('IDX_invoice_payment_status')
  paymentStatus!: InvoicePaymentStatus;

  @Column({
    type: 'enum',
    enum: InvoicePaymentTerms,
    enumName: 'invoice_payment_terms_enum',
  })
  paymentTerms!: InvoicePaymentTerms;

  @Column({ type: 'timestamptz' })
  issueDate!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  dueDate!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  voidedAt!: Date | null;

  @Column({ type: 'uuid', nullable: true })
  voidedByStaffId!: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  voidReason!: string | null;

  @Column({ type: 'uuid', nullable: true })
  replacesInvoiceId!: string | null;

  // Promotions (#40; Laundry Promotions spec §4.8, plan P9): part of the
  // immutable commercial snapshot, written once at generation. Null when
  // there is no discount, and on every invoice generated before #40.
  // `appliedPromotionId` is a soft pointer to the applied promotion with NO
  // FK and no relation decorator: do not add one.
  @Column({ type: 'varchar', length: 140, nullable: true })
  discountDescription!: string | null;

  @Column({ type: 'uuid', nullable: true })
  appliedPromotionId!: string | null;

  @OneToMany(() => InvoiceLineEntity, (line) => line.invoice)
  lines!: InvoiceLineEntity[];

  @OneToMany(() => PaymentEntity, (p) => p.invoice)
  payments!: PaymentEntity[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
