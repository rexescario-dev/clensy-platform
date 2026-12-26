import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AdminUserEntity } from '../../src/modules/admins/infrastructure/persistence/admin-user.entity';
import { InvoicePaymentStatus } from '../../src/modules/billing/domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceLineEntity } from '../../src/modules/billing/infrastructure/persistence/invoice-line.entity';
import { InvoiceEntity } from '../../src/modules/billing/infrastructure/persistence/invoice.entity';
import { BookingStatus } from '../../src/modules/bookings/domain/booking-status';
import { BookingEntity } from '../../src/modules/bookings/infrastructure/persistence/booking.entity';
import { PricingUnit } from '../../src/modules/catalog/domain/pricing-unit';
import { AddOnEntity } from '../../src/modules/catalog/infrastructure/persistence/add-on.entity';
import { PricingRuleEntity } from '../../src/modules/catalog/infrastructure/persistence/pricing-rule.entity';
import { ServiceEntity } from '../../src/modules/catalog/infrastructure/persistence/service.entity';
import { CleanerEntity } from '../../src/modules/cleaners/infrastructure/persistence/cleaner.entity';
import { TeamEntity } from '../../src/modules/cleaners/infrastructure/persistence/team.entity';
import { CustomerEntity } from '../../src/modules/customers/infrastructure/persistence/customer.entity';
import { PropertyEntity } from '../../src/modules/customers/infrastructure/persistence/property.entity';
import { JobStatus } from '../../src/modules/jobs/domain/job-status';
import { ChecklistItemEntity } from '../../src/modules/jobs/infrastructure/persistence/checklist-item.entity';
import { ChecklistEntity } from '../../src/modules/jobs/infrastructure/persistence/checklist.entity';
import { CleaningJobEntity } from '../../src/modules/jobs/infrastructure/persistence/cleaning-job.entity';
import { LaundryFulfillmentType } from '../../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderLineEntity } from '../../src/modules/laundry/infrastructure/persistence/laundry-order-line.entity';
import { LaundryOrderEntity } from '../../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { LaundryLogisticsDirection } from '../../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../../src/modules/logistics/domain/laundry-logistics-event-type';
import { LaundryLogisticsStatus } from '../../src/modules/logistics/domain/laundry-logistics-status';
import { LaundryLogisticsEventEntity } from '../../src/modules/logistics/infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../../src/modules/logistics/infrastructure/persistence/laundry-logistics.entity';
import { deriveInvoicePayment } from '../../src/modules/payments/domain/derive-invoice-payment';
import { PaymentMethod } from '../../src/modules/payments/domain/payment-method';
import { PaymentRecordStatus } from '../../src/modules/payments/domain/payment-record-status';
import { PaymentType } from '../../src/modules/payments/domain/payment-type';
import { PaymentEntity } from '../../src/modules/payments/infrastructure/persistence/payment.entity';
import { calculatePromotionDiscount } from '../../src/modules/promotions/domain/promotion-discount';
import { PromotionDiscountType } from '../../src/modules/promotions/domain/promotion-discount-type';
import { PromotionStatus } from '../../src/modules/promotions/domain/promotion-status';
import { Role } from '../../src/platform/auth/domain/role';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedSuperAdmin,
  seedTenantAdmin,
} from '../helpers/seed-tenant-admin';
import type { GateClient } from './client';
import { TENANT_ROLES } from './role-matrix';

// #92 two-tenant world (decision 7). Every row is inserted with TypeORM
// repositories — never through the GraphQL/REST surface under test — so the
// gate's setup cannot depend on the code it checks. `Fixtures` is also what
// probes' `prepare` hooks use to create fresh, disposable targets.
const PAST = new Date('2020-01-01T00:00:00.000Z');
const UNPRICED = new Set([
  LaundryOrderStatus.AWAITING_COLLECTION,
  LaundryOrderStatus.RECEIVED,
  LaundryOrderStatus.WEIGHED,
]);

export interface TenantWorld {
  addOnId: string;
  adminIds: string[];
  bookingId: string;
  cleanerId: string;
  cookies: Readonly<Record<Role, string>>;
  customerId: string;
  invoiceId: string;
  jobId: string;
  jobItemIds: string[];
  laundryOrderId: string;
  // #42: the world order's `COMPLETED` collection leg.
  logisticsLegId: string;
  name: 'A' | 'B';
  paymentId: string;
  pricingRuleId: string;
  // #40: the world promotion (`redemptionCount` 1, invariant P1) and its one
  // in-effect applied promotion, on `promotionOrderId`: a PRICED order with
  // no invoice, so the applied row's base is a real `totalMinorUnits` (A3).
  // `laundryOrderId` is unpriced (#42), so it cannot carry one.
  appliedPromotionId: string;
  promotionId: string;
  promotionOrderId: string;
  principals: Readonly<Record<Role, SeededAdmin>>;
  propertyId: string;
  serviceId: string;
  teamId: string;
  tenantId: string;
}

export interface GateWorld {
  a: TenantWorld;
  b: TenantWorld;
  fixtures: Fixtures;
  run: string;
  superAdmin: SeededAdmin;
  superAdminCookie: string;
}

export class Fixtures {
  private sequence = 0;

  constructor(
    private readonly dataSource: DataSource,
    private readonly run: string,
  ) {}

  private label(): string {
    this.sequence += 1;
    return `${this.run}-${this.sequence}`;
  }

  private future(): Date {
    return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  }

  async customer(tenantId: string): Promise<string> {
    const repository = this.dataSource.getRepository(CustomerEntity);
    const label = this.label();
    const row = await repository.save(
      repository.create({
        tenantId,
        email: `gate-${label}@example.com`,
        fullName: `Gate Customer ${label}`,
        notes: null,
        phone: '555-0100',
      }),
    );
    return row.id;
  }

  async property(tenantId: string, customerId: string): Promise<string> {
    const repository = this.dataSource.getRepository(PropertyEntity);
    const row = await repository.save(
      repository.create({
        customerId,
        tenantId,
        accessNotes: null,
        addressLine1: '1 Gate Street',
        addressLine2: null,
        city: 'Gate City',
        label: `Gate Property ${this.label()}`,
        postalCode: '00000',
        region: 'GC',
      }),
    );
    return row.id;
  }

  async service(
    tenantId: string,
    options: { priced?: boolean } = {},
  ): Promise<{ pricingRuleId: string | null; serviceId: string }> {
    const services = this.dataSource.getRepository(ServiceEntity);
    const service = await services.save(
      services.create({
        tenantId,
        active: true,
        description: null,
        durationMinutes: 60,
        name: `Gate Service ${this.label()}`,
      }),
    );
    if (options.priced === false)
      return { pricingRuleId: null, serviceId: service.id };
    const rules = this.dataSource.getRepository(PricingRuleEntity);
    const rule = await rules.save(
      rules.create({
        addOnId: null,
        serviceId: service.id,
        tenantId,
        active: true,
        effectiveFrom: PAST,
        effectiveTo: null,
        minimumChargeMinorUnits: null,
        priceMinorUnits: 1000,
        unit: PricingUnit.PER_KG,
      }),
    );
    return { pricingRuleId: rule.id, serviceId: service.id };
  }

  async addOn(
    tenantId: string,
    options: { priced?: boolean } = {},
  ): Promise<string> {
    const addOns = this.dataSource.getRepository(AddOnEntity);
    const addOn = await addOns.save(
      addOns.create({
        tenantId,
        active: true,
        description: null,
        name: `Gate Add-on ${this.label()}`,
        priceMinorUnits: 300,
      }),
    );
    if (options.priced !== false) {
      const rules = this.dataSource.getRepository(PricingRuleEntity);
      await rules.save(
        rules.create({
          addOnId: addOn.id,
          serviceId: null,
          tenantId,
          active: true,
          effectiveFrom: PAST,
          effectiveTo: null,
          minimumChargeMinorUnits: null,
          priceMinorUnits: 300,
          unit: PricingUnit.FLAT,
        }),
      );
    }
    return addOn.id;
  }

  async team(tenantId: string): Promise<string> {
    const repository = this.dataSource.getRepository(TeamEntity);
    return (
      await repository.save(
        repository.create({ name: `Gate Team ${this.label()}`, tenantId }),
      )
    ).id;
  }

  async cleaner(tenantId: string, teamId: string): Promise<string> {
    const repository = this.dataSource.getRepository(CleanerEntity);
    const label = this.label();
    const row = await repository.save(
      repository.create({
        teamId,
        tenantId,
        email: `gate-cleaner-${label}@example.com`,
        fullName: `Gate Cleaner ${label}`,
        notes: null,
        phone: '555-0101',
      }),
    );
    return row.id;
  }

  async booking(world: TenantWorld): Promise<string> {
    const repository = this.dataSource.getRepository(BookingEntity);
    const row = await repository.save(
      repository.create({
        customerId: world.customerId,
        propertyId: world.propertyId,
        serviceId: world.serviceId,
        teamId: world.teamId,
        tenantId: world.tenantId,
        pricingSnapshot: { priceMinorUnits: 1000 },
        scheduledAt: this.future(),
        status: BookingStatus.PENDING,
      }),
    );
    return row.id;
  }

  async job(
    world: TenantWorld,
    options: { itemsCompleted: boolean; status?: JobStatus },
  ): Promise<{ itemIds: string[]; jobId: string }> {
    const bookingId = await this.booking(world);
    const jobs = this.dataSource.getRepository(CleaningJobEntity);
    const job = await jobs.save(
      jobs.create({
        bookingId,
        teamId: world.teamId,
        tenantId: world.tenantId,
        scheduledAt: this.future(),
        status: options.status ?? JobStatus.PENDING,
      }),
    );
    const checklists = this.dataSource.getRepository(ChecklistEntity);
    const checklist = await checklists.save(
      checklists.create({ jobId: job.id, tenantId: world.tenantId }),
    );
    const items = this.dataSource.getRepository(ChecklistItemEntity);
    const itemIds: string[] = [];
    for (const position of [1, 2, 3]) {
      const item = await items.save(
        items.create({
          checklistId: checklist.id,
          completed: options.itemsCompleted,
          completedAt: options.itemsCompleted ? new Date() : null,
          label: `Gate item ${position}`,
          position,
        }),
      );
      itemIds.push(item.id);
    }
    return { itemIds, jobId: job.id };
  }

  async laundryOrder(
    world: TenantWorld,
    status: LaundryOrderStatus,
    fulfillmentType: LaundryFulfillmentType = LaundryFulfillmentType.PICKUP,
    intakeMethod: LaundryIntakeMethod = LaundryIntakeMethod.DROP_OFF,
  ): Promise<string> {
    const priced = !UNPRICED.has(status);
    const orders = this.dataSource.getRepository(LaundryOrderEntity);
    const order = await orders.save(
      orders.create({
        customerId: world.customerId,
        tenantId: world.tenantId,
        fulfillmentType,
        intakeMethod,
        status,
        totalMinorUnits: priced ? 2000 : null,
        weightGrams:
          status === LaundryOrderStatus.RECEIVED ||
          status === LaundryOrderStatus.AWAITING_COLLECTION
            ? null
            : 2000,
      }),
    );
    if (priced) {
      const lines = this.dataSource.getRepository(LaundryOrderLineEntity);
      await lines.save(
        lines.create({
          addOnId: null,
          laundryOrderId: order.id,
          serviceId: world.serviceId,
          tenantId: world.tenantId,
          pricingSnapshot: {
            pricingRuleId: world.pricingRuleId,
            amountMinorUnits: 2000,
            description: 'Gate service',
            minimumChargeApplied: false,
            minimumChargeMinorUnits: null,
            quantity: 2,
            rateMinorUnits: 1000,
            unit: PricingUnit.PER_KG,
          },
        }),
      );
    }
    return order.id;
  }

  // #42 (decision v): one logistics leg on the world's order (or `orderId`)
  // with a typed address, plus its `CREATED` event (state after creation:
  // `UNSCHEDULED`, no time, no staff), acted by the world's `TENANT_OWNER`.
  // `scheduledAt` / `completedAt` follow the leg CHECKs for `status`.
  async logisticsLeg(
    world: TenantWorld,
    options: {
      direction: LaundryLogisticsDirection;
      orderId?: string;
      status: LaundryLogisticsStatus;
    },
  ): Promise<string> {
    const feeMinorUnits = 5000;
    const legs = this.dataSource.getRepository(LaundryLogisticsEntity);
    const leg = await legs.save(
      legs.create({
        assignedStaffId: null,
        laundryOrderId: options.orderId ?? world.laundryOrderId,
        sourcePropertyId: null,
        tenantId: world.tenantId,
        accessNotes: null,
        addressLabel: `Gate Address ${this.label()}`,
        addressLine1: '1 Gate Street',
        addressLine2: null,
        city: 'Gate City',
        completedAt:
          options.status === LaundryLogisticsStatus.COMPLETED
            ? new Date()
            : null,
        direction: options.direction,
        feeMinorUnits,
        lastFailureReason: null,
        postalCode: '00000',
        region: 'GC',
        scheduledAt:
          options.status === LaundryLogisticsStatus.UNSCHEDULED ||
          options.status === LaundryLogisticsStatus.CANCELLED
            ? null
            : this.future(),
        status: options.status,
      }),
    );
    const events = this.dataSource.getRepository(LaundryLogisticsEventEntity);
    await events.save(
      events.create({
        actorStaffId: world.principals[Role.TENANT_OWNER].id,
        assignedStaffId: null,
        legId: leg.id,
        tenantId: world.tenantId,
        feeMinorUnits,
        reason: null,
        scheduledAt: null,
        sequence: 1,
        status: LaundryLogisticsStatus.UNSCHEDULED,
        type: LaundryLogisticsEventType.CREATED,
      }),
    );
    return leg.id;
  }

  // #40 (plan Task 4): one promotion, inserted with raw SQL because the
  // promotion entities have no Nest metadata in Task 4. A fresh upper-case
  // code keeps `uq_promotion_tenant_code` satisfied across calls. Task 9's
  // probes pass `code: null` for a promotion applied by selection (rule 3),
  // or their own code, and `INACTIVE` for `reactivatePromotion`.
  async promotion(
    world: TenantWorld,
    options: {
      code?: string | null;
      redemptionCount?: number;
      status?: PromotionStatus;
    } = {},
  ): Promise<string> {
    const id = randomUUID();
    await this.dataSource.query(
      `INSERT INTO "promotion_entity" ("id", "tenantId", "name", "code", "discountType", "discountValue", "startsAt", "endsAt", "status", "minOrderAmountMinorUnits", "minWeightGrams", "serviceId", "usageLimit", "perCustomerLimit", "redemptionCount") VALUES ($1, $2, $3, $4, $5, 1000, $6, NULL, $7, NULL, NULL, NULL, NULL, NULL, $8)`,
      [
        id,
        world.tenantId,
        `Gate Promotion ${this.label()}`,
        options.code === undefined
          ? `GATE-${randomUUID().slice(0, 8).toUpperCase()}`
          : options.code,
        PromotionDiscountType.PERCENTAGE,
        PAST,
        options.status ?? PromotionStatus.ACTIVE,
        options.redemptionCount ?? 0,
      ],
    );
    return id;
  }

  // #40 (plan Task 4): one in-effect applied promotion of `promotionId` on
  // `orderId`, applied by the world's `TENANT_OWNER`, snapshotting the
  // promotion. The base is the order's `totalMinorUnits` and the discount is
  // the §4.4 amount on it (A3), so the order must be priced. Raw SQL, as in
  // `promotion`. It also increments the promotion's `redemptionCount`, so the
  // count equals the number of in-effect rows (P1) whatever the caller does.
  async appliedPromotion(
    world: TenantWorld,
    promotionId: string,
    orderId: string,
  ): Promise<string> {
    const [order] = await this.dataSource.query<
      { customerId: string; totalMinorUnits: number | null }[]
    >(
      `SELECT "customerId", "totalMinorUnits" FROM "laundry_order_entity" WHERE "id" = $1 AND "tenantId" = $2`,
      [orderId, world.tenantId],
    );
    if (!order || order.totalMinorUnits === null) {
      throw new Error(`appliedPromotion: order ${orderId} is not priced`);
    }
    const [promotion] = await this.dataSource.query<
      {
        code: string | null;
        discountType: PromotionDiscountType;
        discountValue: number;
        name: string;
      }[]
    >(
      `SELECT "name", "code", "discountType", "discountValue" FROM "promotion_entity" WHERE "id" = $1 AND "tenantId" = $2`,
      [promotionId, world.tenantId],
    );
    if (!promotion) {
      throw new Error(`appliedPromotion: promotion ${promotionId} not found`);
    }
    const id = randomUUID();
    await this.dataSource.query(
      `INSERT INTO "applied_promotion_entity" ("id", "tenantId", "laundryOrderId", "customerId", "promotionId", "name", "code", "discountType", "discountValue", "discountBaseMinorUnits", "discountMinorUnits", "appliedAt", "appliedBy", "removedAt", "removedBy") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, now(), $12, NULL, NULL)`,
      [
        id,
        world.tenantId,
        orderId,
        order.customerId,
        promotionId,
        promotion.name,
        promotion.code,
        promotion.discountType,
        promotion.discountValue,
        order.totalMinorUnits,
        calculatePromotionDiscount(promotion, order.totalMinorUnits),
        world.principals[Role.TENANT_OWNER].id,
      ],
    );
    await this.dataSource.query(
      `UPDATE "promotion_entity" SET "redemptionCount" = "redemptionCount" + 1 WHERE "id" = $1 AND "tenantId" = $2`,
      [promotionId, world.tenantId],
    );
    return id;
  }

  async invoice(world: TenantWorld): Promise<string> {
    const laundryOrderId = await this.laundryOrder(
      world,
      LaundryOrderStatus.PRICED,
    );
    const invoices = this.dataSource.getRepository(InvoiceEntity);
    const invoice = await invoices.save(
      invoices.create({
        customerId: world.customerId,
        laundryOrderId,
        tenantId: world.tenantId,
        amountPaidMinorUnits: 0,
        discountMinorUnits: 0,
        dueDate: null,
        invoiceNumber: `GATE-${this.label()}`,
        issueDate: new Date(),
        paymentStatus: InvoicePaymentStatus.UNPAID,
        paymentTerms: InvoicePaymentTerms.PAY_NOW,
        subtotalMinorUnits: 2000,
        totalMinorUnits: 2000,
      }),
    );
    const lines = this.dataSource.getRepository(InvoiceLineEntity);
    await lines.save(
      lines.create({
        invoiceId: invoice.id,
        amountMinorUnits: 2000,
        description: 'Gate line',
        quantity: 2,
        rateMinorUnits: 1000,
        unit: PricingUnit.PER_KG,
      }),
    );
    return invoice.id;
  }

  // #39 (decision s): one `COMPLETED` `PAYMENT` against an invoice (the
  // world invoice by default), recorded by the world's `TENANT_OWNER`, with a
  // fresh idempotency key.
  async payment(
    world: TenantWorld,
    invoiceId: string = world.invoiceId,
    amountMinorUnits = 500,
  ): Promise<string> {
    const payments = this.dataSource.getRepository(PaymentEntity);
    const payment = await payments.save(
      payments.create({
        invoiceId,
        recordedByStaffId: world.principals[Role.TENANT_OWNER].id,
        refundedPaymentId: null,
        tenantId: world.tenantId,
        amountMinorUnits,
        idempotencyKey: randomUUID(),
        method: PaymentMethod.CASH,
        paidAt: new Date(),
        reference: null,
        status: PaymentRecordStatus.COMPLETED,
        type: PaymentType.PAYMENT,
      }),
    );
    // Spec §4.4: the invoice's derived pair always equals its net paid,
    // re-derived from every row of the invoice (the world invoice: 500 of
    // 2000 → PARTIALLY_PAID).
    const invoices = this.dataSource.getRepository(InvoiceEntity);
    const invoice = await invoices.findOneByOrFail({
      id: invoiceId,
      tenantId: world.tenantId,
    });
    const derived = deriveInvoicePayment({
      currentStatus: invoice.paymentStatus,
      rows: await payments.findBy({ invoiceId, tenantId: world.tenantId }),
      totalMinorUnits: invoice.totalMinorUnits,
    });
    await invoices.update({ id: invoiceId, tenantId: world.tenantId }, derived);
    return payment.id;
  }

  // #39 refund probe: a fresh invoice with one `COMPLETED` `PAYMENT` of 1000.
  async invoiceWithPayment(
    world: TenantWorld,
  ): Promise<{ invoiceId: string; paymentId: string }> {
    const invoiceId = await this.invoice(world);
    const paymentId = await this.payment(world, invoiceId, 1000);
    return { invoiceId, paymentId };
  }

  async staffAdmin(tenantId: string): Promise<string> {
    return (await seedTenantAdmin(this.dataSource, Role.SCHEDULER, tenantId))
      .id;
  }
}

// What a build has created so far, recorded as it happens, so a build that
// fails partway can still remove it (M7 finding: no leaked tenants or
// SUPER_ADMIN in the shared e2e database).
interface Created {
  actorIds: string[];
  superAdminId: string | null;
  tenantIds: string[];
}

async function buildTenantWorld(
  name: 'A' | 'B',
  dataSource: DataSource,
  fixtures: Fixtures,
  client: GateClient,
  created: Created,
): Promise<TenantWorld> {
  const tenantId = await createTestTenant(dataSource);
  created.tenantIds.push(tenantId);
  const principals = {} as Record<Role, SeededAdmin>;
  const cookies = {} as Record<Role, string>;
  for (const role of TENANT_ROLES) {
    principals[role] = await seedTenantAdmin(
      dataSource,
      role as Exclude<Role, Role.SUPER_ADMIN>,
      tenantId,
    );
    created.actorIds.push(principals[role].id);
    cookies[role] = await client.login(
      principals[role].email,
      principals[role].password,
    );
  }
  const customerId = await fixtures.customer(tenantId);
  const propertyId = await fixtures.property(tenantId, customerId);
  const { pricingRuleId, serviceId } = await fixtures.service(tenantId);
  const addOnId = await fixtures.addOn(tenantId);
  const teamId = await fixtures.team(tenantId);
  const cleanerId = await fixtures.cleaner(tenantId, teamId);
  const partial = {
    addOnId,
    appliedPromotionId: '',
    bookingId: '',
    cleanerId,
    customerId,
    invoiceId: '',
    jobId: '',
    laundryOrderId: '',
    logisticsLegId: '',
    paymentId: '',
    pricingRuleId: pricingRuleId as string,
    promotionId: '',
    promotionOrderId: '',
    propertyId,
    serviceId,
    teamId,
    tenantId,
    adminIds: Object.values(principals).map((p) => p.id),
    cookies,
    jobItemIds: [] as string[],
    name,
    principals,
  };
  partial.bookingId = await fixtures.booking(partial);
  const job = await fixtures.job(partial, { itemsCompleted: false });
  partial.jobId = job.jobId;
  partial.jobItemIds = job.itemIds;
  // #42 (decision v): a collected order, so both logistics tables hold a
  // row of each tenant.
  partial.laundryOrderId = await fixtures.laundryOrder(
    partial,
    LaundryOrderStatus.RECEIVED,
    LaundryFulfillmentType.PICKUP,
    LaundryIntakeMethod.COLLECTION,
  );
  partial.logisticsLegId = await fixtures.logisticsLeg(partial, {
    direction: LaundryLogisticsDirection.COLLECTION,
    status: LaundryLogisticsStatus.COMPLETED,
  });
  partial.invoiceId = await fixtures.invoice(partial);
  partial.paymentId = await fixtures.payment(partial);
  // #40: a promotion used once (P1: `appliedPromotion` counts it), applied to a priced order with no
  // invoice, so both promotion tables hold a row of each tenant.
  partial.promotionId = await fixtures.promotion(partial);
  partial.promotionOrderId = await fixtures.laundryOrder(
    partial,
    LaundryOrderStatus.PRICED,
  );
  partial.appliedPromotionId = await fixtures.appliedPromotion(
    partial,
    partial.promotionId,
    partial.promotionOrderId,
  );
  return partial;
}

export async function buildGateWorld(
  dataSource: DataSource,
  client: GateClient,
): Promise<GateWorld> {
  const run = randomUUID();
  const fixtures = new Fixtures(dataSource, run);
  const created: Created = { actorIds: [], superAdminId: null, tenantIds: [] };
  try {
    const a = await buildTenantWorld(
      'A',
      dataSource,
      fixtures,
      client,
      created,
    );
    const b = await buildTenantWorld(
      'B',
      dataSource,
      fixtures,
      client,
      created,
    );
    const superAdmin = await seedSuperAdmin(dataSource);
    created.superAdminId = superAdmin.id;
    const superAdminCookie = await client.login(
      superAdmin.email,
      superAdmin.password,
    );
    return { a, b, fixtures, run, superAdmin, superAdminCookie };
  } catch (error) {
    await removeCreated(dataSource, created);
    throw error;
  }
}

async function removeCreated(
  dataSource: DataSource,
  created: Created,
): Promise<void> {
  const actorIds = [
    ...created.actorIds,
    ...(created.superAdminId ? [created.superAdminId] : []),
  ];
  await dataSource.query(
    `DELETE FROM "audit_event_entity" WHERE "actorId" = ANY($1) OR "tenantId" = ANY($2)`,
    [actorIds, created.tenantIds],
  );
  await removeTestTenants(dataSource, created.tenantIds);
  if (created.superAdminId) {
    await dataSource
      .getRepository(AdminUserEntity)
      .delete({ id: created.superAdminId });
  }
}

// Audit rows of every seeded principal (logins, role-phase writes), then
// both tenants (removeTestTenants deletes admins created by createAdmin
// probes with them), then the Super Admin.
export async function destroyGateWorld(
  dataSource: DataSource,
  world: GateWorld | undefined,
): Promise<void> {
  if (!world) return;
  await removeCreated(dataSource, {
    actorIds: [...world.a.adminIds, ...world.b.adminIds],
    superAdminId: world.superAdmin.id,
    tenantIds: [world.a.tenantId, world.b.tenantId],
  });
}
