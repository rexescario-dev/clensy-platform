import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AdminsService } from '../src/modules/admins/application/services/admins.service';
import { AdminUserEntity } from '../src/modules/admins/infrastructure/persistence/admin-user.entity';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceLineEntity } from '../src/modules/billing/infrastructure/persistence/invoice-line.entity';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomersService } from '../src/modules/customers/application/services/customers.service';
import { PropertiesService } from '../src/modules/customers/application/services/properties.service';
import { PropertyEntity } from '../src/modules/customers/infrastructure/persistence/property.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import {
  LaundryLogisticsLegWriter,
  LegCreateInput,
} from '../src/modules/logistics/application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from '../src/modules/logistics/application/services/laundry-logistics-reader';
import { LaundryLogisticsService } from '../src/modules/logistics/application/services/laundry-logistics.service';
import { RawAddress } from '../src/modules/logistics/domain/laundry-logistics-address';
import { LaundryLogisticsDirection } from '../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../src/modules/logistics/domain/laundry-logistics-event-type';
import { LaundryLogisticsStatus } from '../src/modules/logistics/domain/laundry-logistics-status';
import { LogisticsOrderRef } from '../src/modules/logistics/domain/logistics-order-ref';
import { LaundryLogisticsEventEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics.entity';
import { runAuditInTransaction } from '../src/platform/audit/infrastructure/audit-logger.service';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedSuperAdmin,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Laundry Logistics (#42) core, against real Postgres: the leg writer
// (`createLeg`, spec §4.3, §4.5 create, §4.6, §4.12), the reader (§4.7
// guard read, §4.8 fees read) and the staff reads (plan decision k); then
// the leg commands of `LaundryLogisticsService` (Task 6: spec §4.4, §4.5,
// §4.7, §4.8 fee lock, §4.10, §4.12; plan decisions e, g, j).
//
// Boots `AppModule` (the core is reached through `LaundryModule`'s import,
// the commands through `LogisticsModule`, plan decision a) and calls the
// services directly, in fresh test tenants removed by `removeTestTenants`.
// The command cases write invoices (the fee lock), so the file holds the
// billing advisory lock, then the laundry one, for its whole run (plan
// decision u: billing first, then laundry). Orders are created through
// `LaundryOrdersService.receive` as `DROP_OFF`/`PICKUP`; legs through
// `createLeg` inside a test transaction wrapped in `runAuditInTransaction`,
// the way laundry's intake calls it (Task 9).
const D = LaundryLogisticsDirection;
const S = LaundryLogisticsStatus;
const E = LaundryLogisticsEventType;

const TYPED_ADDRESS: RawAddress = {
  accessNotes: '  Gate code 1234  ',
  addressLabel: '  Home  ',
  addressLine1: ' 12 Mabini St ',
  addressLine2: '   ',
  city: ' Makati ',
  postalCode: ' 1200 ',
  region: ' Metro Manila ',
};

describe('Laundry logistics core (real Postgres)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;
  let billingLock: BillingDbTestLock;
  let dbLock: LaundryDbTestLock;
  let writer: LaundryLogisticsLegWriter;
  let reader: LaundryLogisticsReader;
  let laundry: LaundryOrdersService;
  let properties: PropertiesService;
  let admins: AdminsService;
  let tenantA: string;
  let tenantB: string;
  let ownerA: SeededAdmin;
  let ownerB: SeededAdmin;
  let customerA: string;
  let otherCustomerA: string;
  let customerB: string;
  const extraTenants: string[] = [];
  const platformAdmins: string[] = [];

  async function createCustomer(tenantId: string, actorId: string) {
    const customer = await moduleRef.get(CustomersService).create({
      actorId,
      tenantId,
      email: uniqueEmail('logistics'),
      fullName: 'Logistics Customer',
      phone: '555-0142',
    });
    return customer.id;
  }

  async function newOrder(
    fulfillmentType = LaundryFulfillmentType.DELIVERY,
    tenantId = tenantA,
    customerId = customerA,
    actorId = ownerA.id,
  ): Promise<LogisticsOrderRef> {
    // A `DELIVERY` order with no leg yet: since Task 9 a `DELIVERY` intake
    // creates its return leg, so the order is received as `PICKUP` and its
    // fulfillment type is then set directly — the shape of a `DELIVERY`
    // order received before this slice. The cases add legs themselves.
    const order = await laundry.receive({
      actorId,
      customerId,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    if (fulfillmentType !== LaundryFulfillmentType.PICKUP) {
      await dataSource
        .getRepository(LaundryOrderEntity)
        .update({ id: order.id, tenantId }, { fulfillmentType });
    }
    return {
      customerId: order.customerId,
      id: order.id,
      tenantId: order.tenantId,
    };
  }

  function createLeg(
    order: LogisticsOrderRef,
    direction: LaundryLogisticsDirection,
    input: LegCreateInput,
    actorId = ownerA.id,
  ): Promise<LaundryLogisticsEntity> {
    return dataSource.transaction((manager) =>
      runAuditInTransaction(manager, () =>
        writer.createLeg(manager, order, direction, input, actorId),
      ),
    );
  }

  function eventsOf(legId: string) {
    return dataSource
      .getRepository(LaundryLogisticsEventEntity)
      .find({ order: { sequence: 'ASC' }, where: { legId } });
  }

  function legsOf(orderId: string) {
    return dataSource
      .getRepository(LaundryLogisticsEntity)
      .findBy({ laundryOrderId: orderId });
  }

  function auditsOf(legId: string) {
    return dataSource
      .getRepository(AuditEventEntity)
      .findBy({ entityId: legId, entityType: 'laundry_logistics' });
  }

  async function insertProperty(
    fields: Partial<PropertyEntity> & { customerId: string; tenantId: string },
  ): Promise<string> {
    const repository = dataSource.getRepository(PropertyEntity);
    const saved = await repository.save(
      repository.create({
        accessNotes: null,
        addressLine1: '1 Rizal Ave',
        addressLine2: null,
        city: 'Pasig',
        label: 'Office',
        postalCode: '1600',
        region: 'Metro Manila',
        ...fields,
      }),
    );
    return saved.id;
  }

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();
    dataSource = moduleRef.get(DataSource);
    billingLock = await acquireBillingDbTestLock(dataSource);
    dbLock = await acquireLaundryDbTestLock(dataSource);
    writer = moduleRef.get(LaundryLogisticsLegWriter);
    reader = moduleRef.get(LaundryLogisticsReader);
    laundry = moduleRef.get(LaundryOrdersService);
    properties = moduleRef.get(PropertiesService);
    admins = moduleRef.get(AdminsService);

    tenantA = await createTestTenant(dataSource);
    tenantB = await createTestTenant(dataSource);
    ownerA = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantA);
    ownerB = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantB);
    customerA = await createCustomer(tenantA, ownerA.id);
    otherCustomerA = await createCustomer(tenantA, ownerA.id);
    customerB = await createCustomer(tenantB, ownerB.id);
  }, 60_000);

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, [tenantA, tenantB, ...extraTenants]);
      if (platformAdmins.length > 0) {
        await dataSource.query(
          `DELETE FROM "admin_user_entity" WHERE "id" = ANY($1)`,
          [platformAdmins],
        );
      }
    } finally {
      await dbLock?.release();
      await billingLock?.release();
      await moduleRef.close();
    }
  });

  it('1. a typed address creates an UNSCHEDULED leg with events [CREATED], sequence [1], and one created audit row', async () => {
    const order = await newOrder();
    const leg = await createLeg(order, D.RETURN_DELIVERY, {
      address: TYPED_ADDRESS,
      feeMinorUnits: 5000,
    });

    const stored = await dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ id: leg.id });
    expect(stored).toMatchObject({
      assignedStaffId: null,
      laundryOrderId: order.id,
      sourcePropertyId: null,
      tenantId: tenantA,
      accessNotes: 'Gate code 1234',
      addressLabel: 'Home',
      addressLine1: '12 Mabini St',
      addressLine2: null,
      city: 'Makati',
      completedAt: null,
      direction: D.RETURN_DELIVERY,
      feeMinorUnits: 5000,
      lastFailureReason: null,
      postalCode: '1200',
      region: 'Metro Manila',
      scheduledAt: null,
      status: S.UNSCHEDULED,
    });

    const events = await eventsOf(leg.id);
    expect(events.map((e) => e.type)).toEqual([E.CREATED]);
    expect(events.map((e) => e.sequence)).toEqual([1]);
    expect(events[0]).toMatchObject({
      actorStaffId: ownerA.id,
      assignedStaffId: null,
      tenantId: tenantA,
      feeMinorUnits: 5000,
      reason: null,
      scheduledAt: null,
      status: S.UNSCHEDULED,
    });

    const audits = await auditsOf(leg.id);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actorId: ownerA.id,
      tenantId: tenantA,
      action: 'laundry_logistics.created',
      metadata: {
        assignedStaffId: null,
        laundryOrderId: order.id,
        sourcePropertyId: null,
        direction: D.RETURN_DELIVERY,
        feeMinorUnits: 5000,
        scheduledAt: null,
      },
    });
  });

  it('2. scheduledAt + assignedStaffId create a SCHEDULED leg with CREATED, SCHEDULED, STAFF_ASSIGNED at sequences 1, 2, 3', async () => {
    const order = await newOrder();
    const driver = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantA);
    const t = new Date('2026-12-12T01:30:00.000Z');

    const leg = await createLeg(order, D.RETURN_DELIVERY, {
      assignedStaffId: driver.id,
      address: TYPED_ADDRESS,
      feeMinorUnits: 0,
      scheduledAt: t,
    });

    const stored = await dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ id: leg.id });
    expect(stored.status).toBe(S.SCHEDULED);
    expect(stored.scheduledAt).toEqual(t);
    expect(stored.assignedStaffId).toBe(driver.id);

    const events = await eventsOf(leg.id);
    expect(
      events.map((e) => ({
        assignedStaffId: e.assignedStaffId,
        scheduledAt: e.scheduledAt,
        sequence: e.sequence,
        status: e.status,
        type: e.type,
      })),
    ).toEqual([
      {
        assignedStaffId: null,
        scheduledAt: null,
        sequence: 1,
        status: S.UNSCHEDULED,
        type: E.CREATED,
      },
      {
        assignedStaffId: null,
        scheduledAt: t,
        sequence: 2,
        status: S.SCHEDULED,
        type: E.SCHEDULED,
      },
      {
        assignedStaffId: driver.id,
        scheduledAt: t,
        sequence: 3,
        status: S.SCHEDULED,
        type: E.STAFF_ASSIGNED,
      },
    ]);
    // The actor is the caller, never the assignment (spec §4.6).
    expect(events.every((e) => e.actorStaffId === ownerA.id)).toBe(true);

    const audits = await auditsOf(leg.id);
    expect(audits).toHaveLength(1);
    expect(audits[0].metadata).toMatchObject({
      assignedStaffId: driver.id,
      scheduledAt: t.toISOString(),
    });
  });

  it('3. a propertyId copies and trims the property and sets sourcePropertyId; a later property update leaves the leg unchanged (spec §7)', async () => {
    const order = await newOrder();
    const property = await properties.create({
      actorId: ownerA.id,
      customerId: customerA,
      tenantId: tenantA,
      accessNotes: '  Ring twice  ',
      addressLine1: '  45 Ayala Ave  ',
      addressLine2: '  Unit 7  ',
      city: '  Makati  ',
      label: '  Condo  ',
      postalCode: '  1226  ',
      region: '  Metro Manila  ',
    });

    const leg = await createLeg(order, D.COLLECTION, {
      feeMinorUnits: 3000,
      propertyId: property.id,
    });
    const expected = {
      sourcePropertyId: property.id,
      accessNotes: 'Ring twice',
      addressLabel: 'Condo',
      addressLine1: '45 Ayala Ave',
      addressLine2: 'Unit 7',
      city: 'Makati',
      postalCode: '1226',
      region: 'Metro Manila',
    };
    expect(leg).toMatchObject(expected);

    await properties.update(property.id, {
      actorId: ownerA.id,
      tenantId: tenantA,
      addressLine1: '99 Changed Rd',
      city: 'Taguig',
      label: 'Moved',
    });

    const reread = await dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ id: leg.id });
    expect(reread).toMatchObject(expected);
    expect(reread.updatedAt).toEqual(leg.updatedAt);
  });

  it('4. a saved address that breaks a rule is refused with the field named, and nothing is inserted', async () => {
    const order = await newOrder();
    const blankCity = await insertProperty({
      city: ' ',
      customerId: customerA,
      tenantId: tenantA,
    });
    const longLine = await insertProperty({
      addressLine1: 'x'.repeat(201),
      customerId: customerA,
      tenantId: tenantA,
    });

    await expect(
      createLeg(order, D.RETURN_DELIVERY, {
        feeMinorUnits: 0,
        propertyId: blankCity,
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'Saved address field city is not valid for delivery: required',
      ),
    );
    await expect(
      createLeg(order, D.RETURN_DELIVERY, {
        feeMinorUnits: 0,
        propertyId: longLine,
      }),
    ).rejects.toThrow(
      new BadRequestException(
        'Saved address field addressLine1 is not valid for delivery: too long',
      ),
    );
    expect(await legsOf(order.id)).toEqual([]);
  });

  it('5. a property of another customer, of another tenant, or missing is NotFound', async () => {
    const order = await newOrder();
    const otherCustomers = await insertProperty({
      customerId: otherCustomerA,
      tenantId: tenantA,
    });
    const otherTenants = await insertProperty({
      customerId: customerB,
      tenantId: tenantB,
    });

    for (const propertyId of [otherCustomers, otherTenants, randomUUID()]) {
      await expect(
        createLeg(order, D.RETURN_DELIVERY, { feeMinorUnits: 0, propertyId }),
      ).rejects.toThrow(NotFoundException);
    }
    expect(await legsOf(order.id)).toEqual([]);
  });

  it('6. both propertyId and address, or neither, is a BadRequest', async () => {
    const order = await newOrder();
    const propertyId = await insertProperty({
      customerId: customerA,
      tenantId: tenantA,
    });

    await expect(
      createLeg(order, D.RETURN_DELIVERY, {
        address: TYPED_ADDRESS,
        feeMinorUnits: 0,
        propertyId,
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      createLeg(order, D.RETURN_DELIVERY, { feeMinorUnits: 0 }),
    ).rejects.toThrow(BadRequestException);
    expect(await legsOf(order.id)).toEqual([]);
  });

  it('7. a disabled account, another tenant’s staff, or a platform admin cannot be assigned', async () => {
    const order = await newOrder();
    const disabled = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantA);
    await dataSource
      .getRepository(AdminUserEntity)
      .update({ id: disabled.id }, { isActive: false });
    const superAdmin = await seedSuperAdmin(dataSource);
    platformAdmins.push(superAdmin.id);

    for (const staffId of [disabled.id, ownerB.id, superAdmin.id]) {
      await expect(
        createLeg(order, D.RETURN_DELIVERY, {
          assignedStaffId: staffId,
          address: TYPED_ADDRESS,
          feeMinorUnits: 0,
        }),
      ).rejects.toThrow(
        new BadRequestException(`Staff member ${staffId} cannot be assigned`),
      );
    }
    expect(await legsOf(order.id)).toEqual([]);
  });

  it('8. hasOpenReturnLeg is true for UNSCHEDULED/SCHEDULED/EN_ROUTE/FAILED return legs and false for COMPLETED, CANCELLED, a collection leg or none', async () => {
    const t = new Date('2026-12-12T02:00:00.000Z');
    const withReturnLeg = async (status: LaundryLogisticsStatus) => {
      const order = await newOrder();
      const leg = await createLeg(order, D.RETURN_DELIVERY, {
        address: TYPED_ADDRESS,
        feeMinorUnits: 0,
        scheduledAt: t,
      });
      await dataSource.getRepository(LaundryLogisticsEntity).update(
        { id: leg.id },
        {
          completedAt: status === S.COMPLETED ? new Date() : null,
          scheduledAt: status === S.UNSCHEDULED ? null : t,
          status,
        },
      );
      return order;
    };
    const open = (order: LogisticsOrderRef) =>
      dataSource.transaction((manager) =>
        reader.hasOpenReturnLeg(manager, order.id, order.tenantId),
      );

    for (const status of [S.UNSCHEDULED, S.SCHEDULED, S.EN_ROUTE, S.FAILED]) {
      await expect(open(await withReturnLeg(status))).resolves.toBe(true);
    }
    for (const status of [S.COMPLETED, S.CANCELLED]) {
      await expect(open(await withReturnLeg(status))).resolves.toBe(false);
    }

    const collectionOnly = await newOrder(LaundryFulfillmentType.PICKUP);
    await createLeg(collectionOnly, D.COLLECTION, {
      address: TYPED_ADDRESS,
      feeMinorUnits: 0,
    });
    await expect(open(collectionOnly)).resolves.toBe(false);
    await expect(open(await newOrder())).resolves.toBe(false);

    // Another tenant's id does not see tenant A's open leg.
    const openLeg = await withReturnLeg(S.SCHEDULED);
    await expect(
      dataSource.transaction((manager) =>
        reader.hasOpenReturnLeg(manager, openLeg.id, tenantB),
      ),
    ).resolves.toBe(false);
  });

  it('9. listFeesForInvoicing returns both legs, collection first, including zero fees; another tenant’s id returns []', async () => {
    const order = await newOrder();
    const returnLeg = await createLeg(order, D.RETURN_DELIVERY, {
      address: TYPED_ADDRESS,
      feeMinorUnits: 5000,
    });
    const collectionLeg = await createLeg(order, D.COLLECTION, {
      address: TYPED_ADDRESS,
      feeMinorUnits: 0,
    });

    await expect(
      dataSource.transaction((manager) =>
        reader.listFeesForInvoicing(manager, order.id, tenantA),
      ),
    ).resolves.toEqual([
      {
        direction: D.COLLECTION,
        feeMinorUnits: 0,
        legId: collectionLeg.id,
      },
      {
        direction: D.RETURN_DELIVERY,
        feeMinorUnits: 5000,
        legId: returnLeg.id,
      },
    ]);
    await expect(
      dataSource.transaction((manager) =>
        reader.listFeesForInvoicing(manager, order.id, tenantB),
      ),
    ).resolves.toEqual([]);
  });

  it('11. listLegsWithEvents returns the legs collection first, each with its events by sequence; another tenant’s id returns []', async () => {
    const order = await newOrder();
    const t = new Date('2026-12-12T03:00:00.000Z');
    const returnLeg = await createLeg(order, D.RETURN_DELIVERY, {
      address: TYPED_ADDRESS,
      feeMinorUnits: 100,
      scheduledAt: t,
    });
    const collectionLeg = await createLeg(order, D.COLLECTION, {
      address: TYPED_ADDRESS,
      feeMinorUnits: 0,
    });

    const result = await reader.listLegsWithEvents(order.id, tenantA);
    expect(result.map((entry) => entry.leg.id)).toEqual([
      collectionLeg.id,
      returnLeg.id,
    ]);
    expect(result[0].events.map((e) => [e.sequence, e.type])).toEqual([
      [1, E.CREATED],
    ]);
    expect(result[1].events.map((e) => [e.sequence, e.type])).toEqual([
      [1, E.CREATED],
      [2, E.SCHEDULED],
    ]);
    await expect(reader.listLegsWithEvents(order.id, tenantB)).resolves.toEqual(
      [],
    );
  });

  it('10. listAssignableStaff lists the tenant’s active tenant-scoped accounts by email; findStaffByIds still returns a disabled account', async () => {
    const tenantC = await createTestTenant(dataSource);
    extraTenants.push(tenantC);
    // Email prefixes come from the role ('tenant-owner-…', 'scheduler-…',
    // 'ops-manager-…'), so the email order is fixed: scheduler, then owner.
    const owner = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantC);
    const scheduler = await seedTenantAdmin(
      dataSource,
      Role.SCHEDULER,
      tenantC,
    );
    const disabled = await seedTenantAdmin(
      dataSource,
      Role.OPS_MANAGER,
      tenantC,
    );
    await dataSource
      .getRepository(AdminUserEntity)
      .update({ id: disabled.id }, { isActive: false });
    const superAdmin = await seedSuperAdmin(dataSource);
    platformAdmins.push(superAdmin.id);

    await expect(admins.listAssignableStaff(tenantC)).resolves.toEqual([
      { email: scheduler.email, id: scheduler.id },
      { email: owner.email, id: owner.id },
    ]);

    await expect(
      admins.findStaffByIds(tenantC, [
        disabled.id,
        owner.id,
        ownerB.id,
        superAdmin.id,
      ]),
    ).resolves.toEqual(
      expect.arrayContaining([
        { email: disabled.email, id: disabled.id, isActive: false },
        { email: owner.email, id: owner.id, isActive: true },
      ]),
    );
    expect(
      await admins.findStaffByIds(tenantC, [ownerB.id, superAdmin.id]),
    ).toEqual([]);
  });

  // ---- Task 6: leg commands (LaundryLogisticsService) --------------------
  //
  // Orders reach a status through `receive` plus a direct status update
  // (the `laundry.service.e2e` style); legs come from `createLeg`. Actors
  // are two staff accounts, A and B.
  describe('leg commands (LaundryLogisticsService)', () => {
    const O = LaundryOrderStatus;
    const T1 = new Date('2026-12-13T01:00:00.000Z');
    const T2 = new Date('2026-12-14T06:30:00.000Z');
    const FINAL_CANCELLED =
      'Laundry order is CANCELLED; its logistics legs can no longer change';
    const FEE_LOCK =
      'This order has an active invoice; void it before changing a logistics fee';
    let logistics: LaundryLogisticsService;
    let staffA: SeededAdmin;
    let staffB: SeededAdmin;

    beforeAll(async () => {
      logistics = moduleRef.get(LaundryLogisticsService);
      staffA = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantA);
      staffB = await seedTenantAdmin(dataSource, Role.OPS_MANAGER, tenantA);
    });

    const as = (staff: SeededAdmin = staffA) => ({
      actorId: staff.id,
      tenantId: tenantA,
    });

    async function setOrderStatus(orderId: string, status: LaundryOrderStatus) {
      await dataSource
        .getRepository(LaundryOrderEntity)
        .update({ id: orderId }, { status });
    }

    async function orderStatus(orderId: string): Promise<LaundryOrderStatus> {
      return (
        await dataSource
          .getRepository(LaundryOrderEntity)
          .findOneByOrFail({ id: orderId })
      ).status;
    }

    function legRow(legId: string) {
      return dataSource
        .getRepository(LaundryLogisticsEntity)
        .findOneByOrFail({ id: legId });
    }

    function orderAudits(orderId: string, action: string) {
      return dataSource
        .getRepository(AuditEventEntity)
        .findBy({ action, entityId: orderId, entityType: 'laundry_order' });
    }

    async function auditActions(legId: string): Promise<string[]> {
      return (await auditsOf(legId)).map((a) => a.action).sort();
    }

    // A collection leg on an `AWAITING_COLLECTION` order.
    async function collectionLeg(
      input: Partial<LegCreateInput> = {},
      fulfillmentType = LaundryFulfillmentType.PICKUP,
    ) {
      const order = await newOrder(fulfillmentType);
      await setOrderStatus(order.id, O.AWAITING_COLLECTION);
      const leg = await createLeg(order, D.COLLECTION, {
        address: TYPED_ADDRESS,
        feeMinorUnits: 3000,
        ...input,
      });
      return { leg, order };
    }

    // A return-delivery leg on a `DELIVERY` order in `status`.
    async function returnLeg(
      status: LaundryOrderStatus = O.AWAITING_DELIVERY,
      input: Partial<LegCreateInput> = {},
    ) {
      const order = await newOrder(LaundryFulfillmentType.DELIVERY);
      const leg = await createLeg(order, D.RETURN_DELIVERY, {
        address: TYPED_ADDRESS,
        feeMinorUnits: 5000,
        scheduledAt: T1,
        ...input,
      });
      if (status !== O.RECEIVED) {
        await setOrderStatus(order.id, status);
      }
      return { leg, order };
    }

    // An active (UNPAID) invoice with one line, inserted directly (the
    // release-gate `Fixtures.invoice` shape).
    async function insertActiveInvoice(order: LogisticsOrderRef) {
      const invoices = dataSource.getRepository(InvoiceEntity);
      const invoice = await invoices.save(
        invoices.create({
          customerId: order.customerId,
          laundryOrderId: order.id,
          tenantId: order.tenantId,
          amountPaidMinorUnits: 0,
          discountMinorUnits: 0,
          dueDate: null,
          invoiceNumber: `LOG42-${randomUUID()}`,
          issueDate: new Date(),
          paymentStatus: InvoicePaymentStatus.UNPAID,
          paymentTerms: InvoicePaymentTerms.PAY_NOW,
          subtotalMinorUnits: 2000,
          totalMinorUnits: 2000,
        }),
      );
      const lines = dataSource.getRepository(InvoiceLineEntity);
      await lines.save(
        lines.create({
          invoiceId: invoice.id,
          amountMinorUnits: 2000,
          description: 'Wash & Fold',
          quantity: 2,
          rateMinorUnits: 1000,
          unit: PricingUnit.PER_KG,
        }),
      );
      return invoice.id;
    }

    async function invoiceSnapshot(invoiceId: string) {
      const invoice = await dataSource
        .getRepository(InvoiceEntity)
        .findOneByOrFail({ id: invoiceId });
      const lines = await dataSource
        .getRepository(InvoiceLineEntity)
        .find({ order: { id: 'ASC' }, where: { invoiceId } });
      return {
        lines: lines.map((l) => ({
          id: l.id,
          amountMinorUnits: l.amountMinorUnits,
          description: l.description,
          kind: l.kind,
        })),
        subtotalMinorUnits: invoice.subtotalMinorUnits,
        totalMinorUnits: invoice.totalMinorUnits,
        updatedAt: invoice.updatedAt,
      };
    }

    it('C1. schedule UNSCHEDULED → SCHEDULED (event SCHEDULED), reschedule → RESCHEDULED with the new time, the same time is refused', async () => {
      const { leg } = await collectionLeg();

      const scheduled = await logistics.schedule({
        ...as(),
        legId: leg.id,
        scheduledAt: T1,
      });
      expect(scheduled).toMatchObject({
        id: leg.id,
        scheduledAt: T1,
        status: S.SCHEDULED,
      });
      const rescheduled = await logistics.schedule({
        ...as(),
        legId: leg.id,
        scheduledAt: T2,
      });
      expect(rescheduled).toMatchObject({
        scheduledAt: T2,
        status: S.SCHEDULED,
      });
      await expect(
        logistics.schedule({
          ...as(),
          legId: leg.id,
          scheduledAt: new Date(T2.getTime()),
        }),
      ).rejects.toThrow(
        new BadRequestException('The leg is already scheduled for that time'),
      );

      const events = await eventsOf(leg.id);
      expect(
        events.map((e) => [e.sequence, e.type, e.status, e.scheduledAt]),
      ).toEqual([
        [1, E.CREATED, S.UNSCHEDULED, null],
        [2, E.SCHEDULED, S.SCHEDULED, T1],
        [3, E.RESCHEDULED, S.SCHEDULED, T2],
      ]);
      expect(events[2].actorStaffId).toBe(staffA.id);

      const audits = await auditsOf(leg.id);
      expect(audits.map((a) => a.action).sort()).toEqual([
        'laundry_logistics.created',
        'laundry_logistics.rescheduled',
        'laundry_logistics.scheduled',
      ]);
      expect(
        audits.find((a) => a.action === 'laundry_logistics.scheduled'),
      ).toMatchObject({
        actorId: staffA.id,
        tenantId: tenantA,
        metadata: {
          laundryOrderId: leg.laundryOrderId,
          direction: D.COLLECTION,
          scheduledAt: T1.toISOString(),
        },
      });
      expect(
        audits.find((a) => a.action === 'laundry_logistics.rescheduled')
          ?.metadata,
      ).toEqual({
        laundryOrderId: leg.laundryOrderId,
        direction: D.COLLECTION,
        previousScheduledAt: T1.toISOString(),
        scheduledAt: T2.toISOString(),
      });
    });

    it('C2. start needs the direction’s order status (decision g) and a SCHEDULED leg', async () => {
      const processing = await returnLeg(O.PROCESSING);
      await expect(
        logistics.start({ ...as(), legId: processing.leg.id }),
      ).rejects.toThrow(
        new BadRequestException(
          'A return delivery leg can start only while the order is AWAITING_DELIVERY',
        ),
      );

      const collection = await collectionLeg({ scheduledAt: T1 });
      await setOrderStatus(collection.order.id, O.RECEIVED);
      await expect(
        logistics.start({ ...as(), legId: collection.leg.id }),
      ).rejects.toThrow(
        new BadRequestException(
          'A collection leg can start only while the order is AWAITING_COLLECTION',
        ),
      );

      const unscheduled = await collectionLeg();
      await expect(
        logistics.start({ ...as(), legId: unscheduled.leg.id }),
      ).rejects.toThrow(
        new BadRequestException(
          'Laundry logistics leg cannot start from UNSCHEDULED',
        ),
      );
      for (const leg of [processing.leg, collection.leg, unscheduled.leg]) {
        expect((await eventsOf(leg.id)).map((e) => e.type)).not.toContain(
          E.EN_ROUTE,
        );
      }
    });

    it('C3. completing a collection leg completes the leg and moves the order AWAITING_COLLECTION → RECEIVED (audit laundry_order.collected)', async () => {
      const { leg, order } = await collectionLeg({ scheduledAt: T1 });
      await logistics.start({ ...as(), legId: leg.id });
      const before = Date.now();
      const completed = await logistics.complete({ ...as(), legId: leg.id });

      expect(completed.status).toBe(S.COMPLETED);
      expect(completed.completedAt).toBeInstanceOf(Date);
      expect(completed.completedAt!.getTime()).toBeGreaterThanOrEqual(
        before - 5_000,
      );
      expect(await orderStatus(order.id)).toBe(O.RECEIVED);

      const collected = await orderAudits(order.id, 'laundry_order.collected');
      expect(collected).toHaveLength(1);
      expect(collected[0]).toMatchObject({
        actorId: staffA.id,
        tenantId: tenantA,
      });
      expect((await eventsOf(leg.id)).map((e) => e.type)).toEqual([
        E.CREATED,
        E.SCHEDULED,
        E.EN_ROUTE,
        E.COMPLETED,
      ]);
      const legAudits = await auditsOf(leg.id);
      expect(
        legAudits.find((a) => a.action === 'laundry_logistics.completed')
          ?.metadata,
      ).toEqual({
        laundryOrderId: order.id,
        completedAt: completed.completedAt!.toISOString(),
        direction: D.COLLECTION,
      });
      expect(
        legAudits.find((a) => a.action === 'laundry_logistics.en_route')
          ?.metadata,
      ).toEqual({ laundryOrderId: order.id, direction: D.COLLECTION });
    });

    it('C4. completing a return leg moves the order AWAITING_DELIVERY → COMPLETED (audit laundry_order.completed { via, legId })', async () => {
      const { leg, order } = await returnLeg();
      await logistics.start({ ...as(), legId: leg.id });
      await logistics.complete({ ...as(), legId: leg.id });

      expect(await orderStatus(order.id)).toBe(O.COMPLETED);
      const completed = await orderAudits(order.id, 'laundry_order.completed');
      expect(completed).toHaveLength(1);
      expect(completed[0]).toMatchObject({
        actorId: staffA.id,
        metadata: { via: 'return_delivery', legId: leg.id },
      });
    });

    it('C5. fail → reschedule → start → complete stays on one row with a gap-free history, the failure reason kept and the fee unchanged', async () => {
      const { leg, order } = await returnLeg();
      await logistics.start({ ...as(), legId: leg.id });
      const failed = await logistics.fail({
        ...as(),
        legId: leg.id,
        reason: '  Customer not home  ',
      });
      expect(failed).toMatchObject({
        lastFailureReason: 'Customer not home',
        status: S.FAILED,
      });
      await logistics.schedule({ ...as(), legId: leg.id, scheduledAt: T2 });
      await logistics.start({ ...as(), legId: leg.id });
      await logistics.complete({ ...as(), legId: leg.id });

      const events = await eventsOf(leg.id);
      expect(events.map((e) => e.type)).toEqual([
        E.CREATED,
        E.SCHEDULED,
        E.EN_ROUTE,
        E.FAILED,
        E.RESCHEDULED,
        E.EN_ROUTE,
        E.COMPLETED,
      ]);
      expect(events.map((e) => e.sequence)).toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(events[3]).toMatchObject({
        reason: 'Customer not home',
        scheduledAt: T1,
        status: S.FAILED,
      });
      expect(events[4]).toMatchObject({
        reason: null,
        scheduledAt: T2,
        status: S.SCHEDULED,
      });
      expect(events.every((e) => e.feeMinorUnits === 5000)).toBe(true);

      const stored = await legRow(leg.id);
      expect(stored).toMatchObject({
        feeMinorUnits: 5000,
        lastFailureReason: 'Customer not home',
        scheduledAt: T2,
        status: S.COMPLETED,
      });
      expect(await legsOf(order.id)).toHaveLength(1);
      expect(
        (await auditsOf(leg.id)).find(
          (a) => a.action === 'laundry_logistics.failed',
        )?.metadata,
      ).toEqual({
        laundryOrderId: order.id,
        direction: D.RETURN_DELIVERY,
        reason: 'Customer not home',
      });
    });

    it('C6. a blank or 501-character reason is refused and nothing is written', async () => {
      const { leg } = await returnLeg();
      const before = await legRow(leg.id);

      await expect(
        logistics.fail({ ...as(), legId: leg.id, reason: '   ' }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        logistics.fail({ ...as(), legId: leg.id, reason: 'x'.repeat(501) }),
      ).rejects.toThrow(BadRequestException);
      await expect(
        logistics.cancel({ ...as(), legId: leg.id, reason: '   ' }),
      ).rejects.toThrow(BadRequestException);

      expect(await legRow(leg.id)).toEqual(before);
      expect(await eventsOf(leg.id)).toHaveLength(2);
      expect(await auditActions(leg.id)).toEqual(['laundry_logistics.created']);

      // 500 characters is the limit, not past it.
      await expect(
        logistics.fail({ ...as(), legId: leg.id, reason: 'y'.repeat(500) }),
      ).resolves.toMatchObject({ status: S.FAILED });
    });

    it('C7. assignStaff: set → STAFF_ASSIGNED, null → STAFF_UNASSIGNED, the same value is refused, a disabled account is refused, an assigned account disabled later stays on the leg', async () => {
      const { leg, order } = await collectionLeg();

      const assigned = await logistics.assignStaff({
        ...as(),
        assignedStaffId: staffA.id,
        legId: leg.id,
      });
      expect(assigned.assignedStaffId).toBe(staffA.id);
      await expect(
        logistics.assignStaff({
          ...as(),
          assignedStaffId: staffA.id,
          legId: leg.id,
        }),
      ).rejects.toThrow(
        new BadRequestException('That staff member is already assigned'),
      );

      const unassigned = await logistics.assignStaff({
        ...as(),
        assignedStaffId: null,
        legId: leg.id,
      });
      expect(unassigned.assignedStaffId).toBeNull();
      await expect(
        logistics.assignStaff({
          ...as(),
          assignedStaffId: null,
          legId: leg.id,
        }),
      ).rejects.toThrow(new BadRequestException('No staff member is assigned'));

      const disabled = await seedTenantAdmin(
        dataSource,
        Role.SCHEDULER,
        tenantA,
      );
      await dataSource
        .getRepository(AdminUserEntity)
        .update({ id: disabled.id }, { isActive: false });
      await expect(
        logistics.assignStaff({
          ...as(),
          assignedStaffId: disabled.id,
          legId: leg.id,
        }),
      ).rejects.toThrow(
        new BadRequestException(
          `Staff member ${disabled.id} cannot be assigned`,
        ),
      );
      await expect(
        logistics.assignStaff({
          ...as(),
          assignedStaffId: ownerB.id,
          legId: leg.id,
        }),
      ).rejects.toThrow(
        new BadRequestException(`Staff member ${ownerB.id} cannot be assigned`),
      );

      // Assigned while active, disabled afterwards: the leg keeps it, and
      // later commands still work on the leg.
      const driver = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantA);
      await logistics.assignStaff({
        ...as(),
        assignedStaffId: driver.id,
        legId: leg.id,
      });
      await dataSource
        .getRepository(AdminUserEntity)
        .update({ id: driver.id }, { isActive: false });
      const later = await logistics.schedule({
        ...as(),
        legId: leg.id,
        scheduledAt: T1,
      });
      expect(later.assignedStaffId).toBe(driver.id);

      const events = await eventsOf(leg.id);
      expect(
        events.map((e) => [e.sequence, e.type, e.assignedStaffId]),
      ).toEqual([
        [1, E.CREATED, null],
        [2, E.STAFF_ASSIGNED, staffA.id],
        [3, E.STAFF_UNASSIGNED, null],
        [4, E.STAFF_ASSIGNED, driver.id],
        [5, E.SCHEDULED, driver.id],
      ]);
      const audits = await auditsOf(leg.id);
      expect(
        audits
          .filter((a) => a.action === 'laundry_logistics.staff_assigned')
          .map((a) => a.metadata),
      ).toEqual(
        expect.arrayContaining([
          {
            assignedStaffId: staffA.id,
            laundryOrderId: order.id,
            previousAssignedStaffId: null,
            direction: D.COLLECTION,
          },
          {
            assignedStaffId: driver.id,
            laundryOrderId: order.id,
            previousAssignedStaffId: null,
            direction: D.COLLECTION,
          },
        ]),
      );
      expect(
        audits.find((a) => a.action === 'laundry_logistics.staff_unassigned')
          ?.metadata,
      ).toEqual({
        laundryOrderId: order.id,
        direction: D.COLLECTION,
        previousAssignedStaffId: staffA.id,
      });
    });

    it('C8. the history actor is the caller, never the assignment (owner clarification 1)', async () => {
      const { leg } = await returnLeg(O.AWAITING_DELIVERY, {
        assignedStaffId: staffA.id,
      });
      await logistics.start({ ...as(staffB), legId: leg.id });
      await logistics.complete({ ...as(staffB), legId: leg.id });
      const events = await eventsOf(leg.id);
      expect(
        events
          .filter((e) => e.type === E.EN_ROUTE || e.type === E.COMPLETED)
          .map((e) => [e.type, e.actorStaffId, e.assignedStaffId]),
      ).toEqual([
        [E.EN_ROUTE, staffB.id, staffA.id],
        [E.COMPLETED, staffB.id, staffA.id],
      ]);

      const unassigned = await returnLeg();
      await logistics.start({ ...as(staffB), legId: unassigned.leg.id });
      const started = (await eventsOf(unassigned.leg.id)).find(
        (e) => e.type === E.EN_ROUTE,
      );
      expect(started).toMatchObject({
        actorStaffId: staffB.id,
        assignedStaffId: null,
      });
    });

    it('C9. a retry after a successful complete is refused; one COMPLETED event and one collected audit (Review Focus 1)', async () => {
      const { leg, order } = await collectionLeg({ scheduledAt: T1 });
      await logistics.start({ ...as(), legId: leg.id });
      await logistics.complete({ ...as(), legId: leg.id });
      await expect(
        logistics.complete({ ...as(), legId: leg.id }),
      ).rejects.toThrow(
        new BadRequestException(
          'Laundry logistics leg cannot complete from COMPLETED',
        ),
      );

      const events = await eventsOf(leg.id);
      expect(events.filter((e) => e.type === E.COMPLETED)).toHaveLength(1);
      expect(
        await orderAudits(order.id, 'laundry_order.collected'),
      ).toHaveLength(1);
      expect(
        (await auditActions(leg.id)).filter(
          (a) => a === 'laundry_logistics.completed',
        ),
      ).toHaveLength(1);
      expect(await orderStatus(order.id)).toBe(O.RECEIVED);
    });

    it('C10. cancelling a collection leg moves the order to RECEIVED (audit received_without_collection { legId, reason }); an UNSCHEDULED leg keeps scheduledAt null', async () => {
      const { leg, order } = await collectionLeg({ scheduledAt: T1 });
      const cancelled = await logistics.cancel({
        ...as(),
        legId: leg.id,
        reason: '  Customer dropped it off  ',
      });
      expect(cancelled).toMatchObject({
        feeMinorUnits: 3000,
        scheduledAt: T1,
        status: S.CANCELLED,
      });
      expect(await orderStatus(order.id)).toBe(O.RECEIVED);
      const audits = await orderAudits(
        order.id,
        'laundry_order.received_without_collection',
      );
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({
        actorId: staffA.id,
        metadata: { legId: leg.id, reason: 'Customer dropped it off' },
      });
      const events = await eventsOf(leg.id);
      expect(events[events.length - 1]).toMatchObject({
        feeMinorUnits: 3000,
        reason: 'Customer dropped it off',
        scheduledAt: T1,
        sequence: 3,
        status: S.CANCELLED,
        type: E.CANCELLED,
      });
      expect(
        (await auditsOf(leg.id)).find(
          (a) => a.action === 'laundry_logistics.cancelled',
        )?.metadata,
      ).toEqual({
        laundryOrderId: order.id,
        direction: D.COLLECTION,
        reason: 'Customer dropped it off',
      });

      const unscheduled = await collectionLeg();
      const cancelledUnscheduled = await logistics.cancel({
        ...as(),
        legId: unscheduled.leg.id,
        reason: 'Not needed',
      });
      expect(cancelledUnscheduled).toMatchObject({
        scheduledAt: null,
        status: S.CANCELLED,
      });
      expect(
        (await eventsOf(unscheduled.leg.id)).map((e) => [
          e.type,
          e.scheduledAt,
        ]),
      ).toEqual([
        [E.CREATED, null],
        [E.CANCELLED, null],
      ]);
    });

    it('C11. cancelling a return leg leaves the order AWAITING_DELIVERY; the cancelled leg refuses further commands; the order can then be completed', async () => {
      const { leg, order } = await returnLeg();
      await logistics.cancel({
        ...as(),
        legId: leg.id,
        reason: 'Customer will collect',
      });
      expect(await orderStatus(order.id)).toBe(O.AWAITING_DELIVERY);
      expect(
        await orderAudits(
          order.id,
          'laundry_order.received_without_collection',
        ),
      ).toHaveLength(0);

      await expect(
        logistics.complete({ ...as(), legId: leg.id }),
      ).rejects.toThrow(
        new BadRequestException(
          'Laundry logistics leg cannot complete from CANCELLED',
        ),
      );
      await expect(
        logistics.schedule({ ...as(), legId: leg.id, scheduledAt: T2 }),
      ).rejects.toThrow(
        new BadRequestException(
          'Laundry logistics leg cannot schedule from CANCELLED',
        ),
      );
      await expect(
        logistics.cancel({ ...as(), legId: leg.id, reason: 'again' }),
      ).rejects.toThrow(
        new BadRequestException(
          'Laundry logistics leg cannot cancel from CANCELLED',
        ),
      );

      await laundry.complete({
        actorId: staffA.id,
        orderId: order.id,
        tenantId: tenantA,
      });
      expect(await orderStatus(order.id)).toBe(O.COMPLETED);
    });

    it('C12. an order cancelled while its collection leg is EN_ROUTE leaves the leg as it was, and every leg command is refused (Review Focus 5)', async () => {
      const { leg, order } = await collectionLeg({ scheduledAt: T1 });
      await logistics.start({ ...as(), legId: leg.id });
      await laundry.cancel({
        actorId: staffA.id,
        orderId: order.id,
        tenantId: tenantA,
      });
      const before = await legRow(leg.id);
      expect(before.status).toBe(S.EN_ROUTE);
      const eventCount = (await eventsOf(leg.id)).length;

      const legId = leg.id;
      const attempts: Array<() => Promise<unknown>> = [
        () => logistics.schedule({ ...as(), legId, scheduledAt: T2 }),
        () =>
          logistics.assignStaff({ ...as(), assignedStaffId: staffB.id, legId }),
        () => logistics.start({ ...as(), legId }),
        () => logistics.complete({ ...as(), legId }),
        () => logistics.fail({ ...as(), legId, reason: 'x' }),
        () => logistics.cancel({ ...as(), legId, reason: 'x' }),
        () => logistics.changeFee({ ...as(), feeMinorUnits: 1, legId }),
      ];
      for (const attempt of attempts) {
        await expect(attempt()).rejects.toThrow(
          new BadRequestException(FINAL_CANCELLED),
        );
      }

      expect(await legRow(leg.id)).toEqual(before);
      expect(await eventsOf(leg.id)).toHaveLength(eventCount);
      expect(await orderStatus(order.id)).toBe(O.CANCELLED);
    });

    it('C13. changeFee: FEE_CHANGED with the previous value; the same fee is refused; allowed on a CANCELLED leg and on a COMPLETED order with no active invoice; an active invoice is a ConflictException', async () => {
      const { leg, order } = await returnLeg();

      const changed = await logistics.changeFee({
        ...as(),
        feeMinorUnits: 7000,
        legId: leg.id,
      });
      expect(changed.feeMinorUnits).toBe(7000);
      await expect(
        logistics.changeFee({ ...as(), feeMinorUnits: 7000, legId: leg.id }),
      ).rejects.toThrow(new BadRequestException('The fee is already ₱70.00'));
      expect(
        (await auditsOf(leg.id)).find(
          (a) => a.action === 'laundry_logistics.fee_changed',
        )?.metadata,
      ).toEqual({
        laundryOrderId: order.id,
        direction: D.RETURN_DELIVERY,
        feeMinorUnits: 7000,
        previousFeeMinorUnits: 5000,
      });

      await logistics.cancel({ ...as(), legId: leg.id, reason: 'Not needed' });
      const waived = await logistics.changeFee({
        ...as(),
        feeMinorUnits: 0,
        legId: leg.id,
      });
      expect(waived).toMatchObject({ feeMinorUnits: 0, status: S.CANCELLED });

      await setOrderStatus(order.id, O.COMPLETED);
      await expect(
        logistics.changeFee({ ...as(), feeMinorUnits: 100, legId: leg.id }),
      ).resolves.toMatchObject({ feeMinorUnits: 100 });

      await insertActiveInvoice(order);
      await expect(
        logistics.changeFee({ ...as(), feeMinorUnits: 200, legId: leg.id }),
      ).rejects.toThrow(new ConflictException(FEE_LOCK));
      expect((await legRow(leg.id)).feeMinorUnits).toBe(100);

      const events = await eventsOf(leg.id);
      expect(
        events
          .filter((e) => e.type === E.FEE_CHANGED)
          .map((e) => [e.feeMinorUnits, e.status]),
      ).toEqual([
        [7000, S.SCHEDULED],
        [0, S.CANCELLED],
        [100, S.CANCELLED],
      ]);
      // The cancel event kept the fee of its time.
      expect(events.find((e) => e.type === E.CANCELLED)?.feeMinorUnits).toBe(
        7000,
      );

      await expect(
        logistics.changeFee({ ...as(), feeMinorUnits: -1, legId: leg.id }),
      ).rejects.toThrow(BadRequestException);
    });

    it('C14. createReturnDeliveryLeg: refused for PICKUP, final and COMPLETED orders and a second leg; fee lock for a non-zero fee; a zero fee with an active invoice leaves the invoice unchanged (owner clarification 2)', async () => {
      const input = { address: TYPED_ADDRESS, feeMinorUnits: 4500 };

      const pickup = await newOrder(LaundryFulfillmentType.PICKUP);
      await expect(
        logistics.createReturnDeliveryLeg({
          ...as(),
          ...input,
          laundryOrderId: pickup.id,
        }),
      ).rejects.toThrow(BadRequestException);

      for (const status of [O.COMPLETED, O.CANCELLED, O.LOST]) {
        const order = await newOrder(LaundryFulfillmentType.DELIVERY);
        await setOrderStatus(order.id, status);
        await expect(
          logistics.createReturnDeliveryLeg({
            ...as(),
            ...input,
            laundryOrderId: order.id,
          }),
        ).rejects.toThrow(
          new BadRequestException(
            `Laundry order is ${status}; its logistics legs can no longer change`,
          ),
        );
        expect(await legsOf(order.id)).toEqual([]);
      }

      const order = await newOrder(LaundryFulfillmentType.DELIVERY);
      await setOrderStatus(order.id, O.READY);
      const created = await logistics.createReturnDeliveryLeg({
        ...as(),
        ...input,
        laundryOrderId: order.id,
        scheduledAt: T1,
      });
      expect(created).toMatchObject({
        laundryOrderId: order.id,
        tenantId: tenantA,
        addressLabel: 'Home',
        direction: D.RETURN_DELIVERY,
        feeMinorUnits: 4500,
        scheduledAt: T1,
        status: S.SCHEDULED,
      });
      expect((await eventsOf(created.id)).map((e) => e.type)).toEqual([
        E.CREATED,
        E.SCHEDULED,
      ]);
      expect(await auditActions(created.id)).toEqual([
        'laundry_logistics.created',
      ]);
      await expect(
        logistics.createReturnDeliveryLeg({
          ...as(),
          ...input,
          laundryOrderId: order.id,
        }),
      ).rejects.toThrow(
        new ConflictException('This order already has a return delivery'),
      );
      expect(await legsOf(order.id)).toHaveLength(1);

      const invoiced = await newOrder(LaundryFulfillmentType.DELIVERY);
      await setOrderStatus(invoiced.id, O.AWAITING_DELIVERY);
      const invoiceId = await insertActiveInvoice(invoiced);
      const invoiceBefore = await invoiceSnapshot(invoiceId);
      await expect(
        logistics.createReturnDeliveryLeg({
          ...as(),
          ...input,
          laundryOrderId: invoiced.id,
        }),
      ).rejects.toThrow(new ConflictException(FEE_LOCK));
      expect(await legsOf(invoiced.id)).toEqual([]);

      const free = await logistics.createReturnDeliveryLeg({
        ...as(),
        address: TYPED_ADDRESS,
        feeMinorUnits: 0,
        laundryOrderId: invoiced.id,
      });
      expect(free).toMatchObject({ feeMinorUnits: 0, status: S.UNSCHEDULED });
      expect(await invoiceSnapshot(invoiceId)).toEqual(invoiceBefore);
    });

    it('C15. another tenant’s leg or order is NotFound for every command', async () => {
      const { leg, order } = await returnLeg();
      const before = await legRow(leg.id);
      const asB = { actorId: ownerB.id, tenantId: tenantB };
      const legId = leg.id;
      const notFound = new NotFoundException(
        `Laundry logistics leg ${leg.id} not found`,
      );
      const attempts: Array<() => Promise<unknown>> = [
        () => logistics.schedule({ ...asB, legId, scheduledAt: T2 }),
        () => logistics.assignStaff({ ...asB, assignedStaffId: null, legId }),
        () => logistics.start({ ...asB, legId }),
        () => logistics.complete({ ...asB, legId }),
        () => logistics.fail({ ...asB, legId, reason: 'x' }),
        () => logistics.cancel({ ...asB, legId, reason: 'x' }),
        () => logistics.changeFee({ ...asB, feeMinorUnits: 1, legId }),
      ];
      for (const attempt of attempts) {
        await expect(attempt()).rejects.toThrow(notFound);
      }
      await expect(
        logistics.start({ ...as(), legId: randomUUID() }),
      ).rejects.toThrow(NotFoundException);

      const other = await newOrder(LaundryFulfillmentType.DELIVERY);
      await expect(
        logistics.createReturnDeliveryLeg({
          ...asB,
          address: TYPED_ADDRESS,
          feeMinorUnits: 0,
          laundryOrderId: other.id,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(await legsOf(other.id)).toEqual([]);

      expect(await legRow(leg.id)).toEqual(before);
      expect(await eventsOf(leg.id)).toHaveLength(2);
      await expect(logistics.listForOrder(order.id, tenantB)).resolves.toEqual(
        [],
      );
    });

    it('C16. listForOrder returns the order’s legs with events; listAssignableStaff lists the tenant’s active staff', async () => {
      const { leg, order } = await returnLeg();
      const listed = await logistics.listForOrder(order.id, tenantA);
      expect(listed.map((entry) => entry.leg.id)).toEqual([leg.id]);
      expect(listed[0].events.map((e) => e.type)).toEqual([
        E.CREATED,
        E.SCHEDULED,
      ]);
      const staff = await logistics.listAssignableStaff(tenantA);
      expect(staff.map((s) => s.id)).toEqual(
        expect.arrayContaining([staffA.id, staffB.id, ownerA.id]),
      );
      expect(staff.map((s) => s.id)).not.toContain(ownerB.id);
    });
  });
});
