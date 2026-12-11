import { BadRequestException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { AddOnEntity } from '../src/modules/catalog/infrastructure/persistence/add-on.entity';
import { PricingRuleEntity } from '../src/modules/catalog/infrastructure/persistence/pricing-rule.entity';
import { ServiceEntity } from '../src/modules/catalog/infrastructure/persistence/service.entity';
import { CustomersService } from '../src/modules/customers/application/services/customers.service';
import { PropertiesService } from '../src/modules/customers/application/services/properties.service';
import { AdminsService } from '../src/modules/admins/application/services/admins.service';
import { LaundryLogisticsLegWriter } from '../src/modules/logistics/application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from '../src/modules/logistics/application/services/laundry-logistics-reader';
import { LaundryLogisticsEventEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics.entity';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { PropertyEntity } from '../src/modules/customers/infrastructure/persistence/property.entity';
import { BookingEntity } from '../src/modules/bookings/infrastructure/persistence/booking.entity';
import { TeamEntity } from '../src/modules/cleaners/infrastructure/persistence/team.entity';
import { CleanerEntity } from '../src/modules/cleaners/infrastructure/persistence/cleaner.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { Role } from '../src/platform/auth/domain/role';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderStatusTransitionPolicy } from '../src/modules/laundry/domain/laundry-order-status-transition-policy';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { LaundryOrderLineEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order-line.entity';
import { TenantEntity } from '../src/modules/admins/infrastructure/persistence/tenant.entity';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import { uniqueEmail } from './helpers/unique-email';
import { e2eConnectionOptions } from './support/e2e-connection';

// This whole file runs under `acquireLaundryDbTestLock` and truncates
// `customer_entity` (among others) in its own `beforeEach` — no other spec
// file's rows can be present, so every fixture here is safely attached to
// the bootstrap tenant (the one tenant row every migrated database is
// guaranteed to have) without colliding across runs or files.
const TENANT_ID = BOOTSTRAP_TENANT_ID;

// The customer/property -> booking -> team -> cleaner inverse chain must be
// registered together for TypeORM metadata to resolve (the
// `jobs.service.e2e-spec.ts` precedent) even though this suite only writes
// laundry + catalog + customer rows.
const ENTITIES = [
  LaundryOrderEntity,
  LaundryOrderLineEntity,
  CustomerEntity,
  PropertyEntity,
  BookingEntity,
  ServiceEntity,
  AddOnEntity,
  PricingRuleEntity,
  TeamEntity,
  CleanerEntity,
  AuditEventEntity,
  TenantEntity, // CustomerEntity#tenant / PropertyEntity#tenant (#82)
  // The service's logistics core collaborators (#42 Task 9): intake creates
  // legs, `complete` reads open return legs.
  LaundryLogisticsEntity,
  LaundryLogisticsEventEntity,
];

const makeDataSource = () =>
  new DataSource({
    ...e2eConnectionOptions(),
    entities: ENTITIES,
  });

const TRUNCATE =
  'TRUNCATE TABLE "laundry_logistics_event_entity", "laundry_logistics_entity", "laundry_order_line_entity", "laundry_order_entity", "booking_entity", "pricing_rule_entity", "add_on_entity", "service_entity", "customer_entity", "property_entity", "team_entity", "audit_event_entity" CASCADE';

interface AuditLoggerMock {
  log: jest.Mock;
}

// `LaundryOrdersService`'s two logistics core dependencies (#42 Task 9;
// plan decisions q, r), built from the test `DataSource`.
function buildLogisticsCore(
  ds: DataSource,
  auditLogger: AuditLoggerMock,
): [LaundryLogisticsLegWriter, LaundryLogisticsReader] {
  return [
    new LaundryLogisticsLegWriter(
      new PropertiesService(
        ds,
        ds.getRepository(PropertyEntity),
        ds.getRepository(CustomerEntity),
        auditLogger,
      ),
      new AdminsService(ds, auditLogger),
      auditLogger,
    ),
    new LaundryLogisticsReader(
      ds.getRepository(LaundryLogisticsEntity),
      ds.getRepository(LaundryLogisticsEventEntity),
    ),
  ];
}

function buildLaundryService(
  ds: DataSource,
  auditLogger: AuditLoggerMock,
): {
  laundry: LaundryOrdersService;
  customers: CustomersService;
  services: ServicesService;
  addOns: AddOnsService;
  pricing: PricingRulesService;
} {
  const customers = new CustomersService(
    ds,
    ds.getRepository(CustomerEntity),
    auditLogger,
  );
  const services = new ServicesService(
    ds,
    ds.getRepository(ServiceEntity),
    auditLogger,
  );
  const addOns = new AddOnsService(
    ds,
    ds.getRepository(AddOnEntity),
    auditLogger,
  );
  const pricing = new PricingRulesService(
    ds,
    ds.getRepository(PricingRuleEntity),
    ds.getRepository(ServiceEntity),
    auditLogger,
  );
  const laundry = new LaundryOrdersService(
    ds,
    ds.getRepository(LaundryOrderEntity),
    new LaundryOrderStatusTransitionPolicy(),
    customers,
    pricing,
    services,
    addOns,
    auditLogger,
    ...buildLogisticsCore(ds, auditLogger),
  );
  return { addOns, customers, laundry, pricing, services };
}

describe('LaundryOrdersService (real Postgres)', () => {
  let dsA: DataSource;
  let dsB: DataSource;
  let dbLock: LaundryDbTestLock;
  let auditA: AuditLoggerMock;
  let svc: ReturnType<typeof buildLaundryService>;

  beforeAll(async () => {
    dsA = makeDataSource();
    dsB = makeDataSource();
    await dsA.initialize();
    await dsB.initialize();
    dbLock = await acquireLaundryDbTestLock(dsA);
  });

  afterAll(async () => {
    await dbLock.release();
    await dsA.destroy();
    await dsB.destroy();
  });

  beforeEach(async () => {
    await dsA.query(TRUNCATE);
    auditA = { log: jest.fn().mockResolvedValue(undefined) };
    svc = buildLaundryService(dsA, auditA);
  });

  async function fixture(opts?: {
    servicePrice?: number;
    serviceUnit?: PricingUnit;
    serviceMinCharge?: number;
    addOnPrice?: number;
  }) {
    const customer = await svc.customers.create({
      actorId: 'actor-1',
      tenantId: TENANT_ID,
      email: uniqueEmail('jane'),
      fullName: 'Jane Doe',
      phone: '555-0100',
    });
    const service = await svc.services.createService({
      actorId: 'actor-1',
      tenantId: TENANT_ID,
      durationMinutes: 1,
      name: `Wash & Fold ${Date.now()}-${Math.random()}`,
    });
    await svc.pricing.createPricingRule({
      actorId: 'actor-1',
      serviceId: service.id,
      tenantId: TENANT_ID,
      minimumChargeMinorUnits: opts?.serviceMinCharge,
      priceMinorUnits: opts?.servicePrice ?? 1500,
      unit: opts?.serviceUnit ?? PricingUnit.PER_KG,
    });
    const addOn = await svc.addOns.createAddOn({
      actorId: 'actor-1',
      tenantId: TENANT_ID,
      name: `Same-Day ${Date.now()}-${Math.random()}`,
      priceMinorUnits: 800,
    });
    await svc.pricing.createPricingRule({
      actorId: 'actor-1',
      addOnId: addOn.id,
      tenantId: TENANT_ID,
      priceMinorUnits: opts?.addOnPrice ?? 800,
      unit: PricingUnit.FLAT,
    });
    return { addOn, customer, service };
  }

  // The audit mock is shared with the catalog/customer fixture services, so
  // filter to this module's events.
  const actions = () =>
    (auditA.log.mock.calls as Array<[{ action: string }]>)
      .map((c) => c[0].action)
      .filter((a) => a.startsWith('laundry_order.'));

  it('runs the full intake -> completed golden path with correct line pricing and audit trail', async () => {
    const { customer, service, addOn } = await fixture({
      addOnPrice: 800,
      serviceMinCharge: 500,
      servicePrice: 1500,
      serviceUnit: PricingUnit.PER_KG,
    });

    let order = await svc.laundry.receive({
      actorId: 'actor-1',
      customerId: customer.id,
      tenantId: TENANT_ID,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    expect(order.status).toBe(LaundryOrderStatus.RECEIVED);

    order = await svc.laundry.weigh({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
      weightGrams: 2350,
    });
    expect(order.status).toBe(LaundryOrderStatus.WEIGHED);
    expect(order.weightGrams).toBe(2350);

    order = await svc.laundry.price({
      actorId: 'actor-1',
      baseServiceId: service.id,
      orderId: order.id,
      tenantId: TENANT_ID,
      addOns: [{ addOnId: addOn.id }],
    });
    expect(order.status).toBe(LaundryOrderStatus.PRICED);
    // 2350 g * 1500 / 1000 = 3525 (floor 500 not applied) ; + FLAT 800
    expect(order.totalMinorUnits).toBe(4325);

    const lines = await dsA.getRepository(LaundryOrderLineEntity).find({
      order: { createdAt: 'ASC' },
      where: { laundryOrderId: order.id },
    });
    expect(lines).toHaveLength(2);
    const base = lines.find((l) => l.serviceId === service.id)!;
    expect(base.pricingSnapshot).toEqual(
      expect.objectContaining({
        amountMinorUnits: 3525,
        description: service.name,
        minimumChargeApplied: false,
        minimumChargeMinorUnits: 500,
        quantity: 2350,
        rateMinorUnits: 1500,
        unit: PricingUnit.PER_KG,
      }),
    );
    expect(base.pricingSnapshot.pricingRuleId).toBeTruthy();
    const addOnLine = lines.find((l) => l.addOnId === addOn.id)!;
    expect(addOnLine.pricingSnapshot).toEqual(
      expect.objectContaining({
        amountMinorUnits: 800,
        description: `${addOn.name} (add-on)`,
        minimumChargeMinorUnits: null,
        unit: PricingUnit.FLAT,
      }),
    );

    order = await svc.laundry.markPaid({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
    });
    expect(order.status).toBe(LaundryOrderStatus.PAID);
    order = await svc.laundry.startProcessing({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
    });
    order = await svc.laundry.markReady({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
    });
    order = await svc.laundry.markAwaitingPickup({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
    });
    expect(order.status).toBe(LaundryOrderStatus.AWAITING_PICKUP);
    order = await svc.laundry.complete({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
    });
    expect(order.status).toBe(LaundryOrderStatus.COMPLETED);

    expect(actions()).toEqual([
      'laundry_order.received',
      'laundry_order.weighed',
      'laundry_order.priced',
      'laundry_order.paid',
      'laundry_order.processing_started',
      'laundry_order.ready',
      'laundry_order.awaiting_pickup',
      'laundry_order.completed',
    ]);
  });

  it('keeps the frozen description after a catalog rename (Amendment #164 §8.4.2)', async () => {
    const { customer, service } = await fixture({ servicePrice: 1000 });
    let order = await svc.laundry.receive({
      actorId: 'actor-1',
      customerId: customer.id,
      tenantId: TENANT_ID,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    order = await svc.laundry.weigh({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
      weightGrams: 1000,
    });
    await svc.laundry.price({
      actorId: 'actor-1',
      baseServiceId: service.id,
      orderId: order.id,
      tenantId: TENANT_ID,
      addOns: [],
    });

    await svc.services.updateService(service.id, {
      actorId: 'actor-1',
      tenantId: TENANT_ID,
      name: `Renamed ${Date.now()}`,
    });

    const [line] = await dsA.getRepository(LaundryOrderLineEntity).find({
      where: { laundryOrderId: order.id },
    });
    expect(line.pricingSnapshot.description).toBe(service.name);
  });

  it('freezes each line snapshot against a later pricing-rule change', async () => {
    const { customer, service, addOn } = await fixture({ servicePrice: 1000 });
    let order = await svc.laundry.receive({
      actorId: 'actor-1',
      customerId: customer.id,
      tenantId: TENANT_ID,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    order = await svc.laundry.weigh({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
      weightGrams: 1000,
    });
    order = await svc.laundry.price({
      actorId: 'actor-1',
      baseServiceId: service.id,
      orderId: order.id,
      tenantId: TENANT_ID,
      addOns: [{ addOnId: addOn.id }],
    });
    const originalTotal = order.totalMinorUnits;

    // A new effective price for the same service, well after pricing.
    await svc.pricing.createPricingRule({
      actorId: 'actor-1',
      serviceId: service.id,
      tenantId: TENANT_ID,
      effectiveFrom: new Date(Date.now() + 1000),
      priceMinorUnits: 9999,
      unit: PricingUnit.PER_KG,
    });
    expect(
      (await svc.pricing.resolveEffectivePricing(
        { serviceId: service.id },
        new Date(Date.now() + 5000),
        TENANT_ID,
      ))!.priceMinorUnits,
    ).toBe(9999);

    const reFetched = await svc.laundry.getOrder(order.id, TENANT_ID);
    expect(reFetched!.totalMinorUnits).toBe(originalTotal);
    const lines = await dsA
      .getRepository(LaundryOrderLineEntity)
      .find({ where: { laundryOrderId: order.id } });
    const base = lines.find((l) => l.serviceId === service.id)!;
    expect(base.pricingSnapshot.rateMinorUnits).toBe(1000);
  });

  it('rejects a second price call on an already-PRICED order and leaves the snapshot byte-for-byte unchanged', async () => {
    const { customer, service, addOn } = await fixture();
    // `PICKUP` (was `DELIVERY`; #42 Task 9): a `DELIVERY` intake now
    // creates a return-delivery leg, whose event needs a real staff actor;
    // the fulfillment type is irrelevant to the double-price refusal.
    let order = await svc.laundry.receive({
      actorId: 'actor-1',
      customerId: customer.id,
      tenantId: TENANT_ID,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    order = await svc.laundry.weigh({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
      weightGrams: 3000,
    });
    order = await svc.laundry.price({
      actorId: 'actor-1',
      baseServiceId: service.id,
      orderId: order.id,
      tenantId: TENANT_ID,
      addOns: [{ addOnId: addOn.id }],
    });

    const before = await dsA
      .getRepository(LaundryOrderLineEntity)
      .find({ order: { id: 'ASC' }, where: { laundryOrderId: order.id } });
    const beforeTotal = (await svc.laundry.getOrder(order.id, TENANT_ID))!
      .totalMinorUnits;

    await expect(
      svc.laundry.price({
        actorId: 'actor-1',
        baseServiceId: service.id,
        orderId: order.id,
        tenantId: TENANT_ID,
        addOns: [{ addOnId: addOn.id }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const after = await dsA
      .getRepository(LaundryOrderLineEntity)
      .find({ order: { id: 'ASC' }, where: { laundryOrderId: order.id } });
    expect(after).toHaveLength(before.length);
    expect(after).toEqual(before);
    expect(
      (await svc.laundry.getOrder(order.id, TENANT_ID))!.totalMinorUnits,
    ).toBe(beforeTotal);
  });

  it('rejects an illegal transition (startProcessing on a PRICED order) without changing status', async () => {
    const { customer, service, addOn } = await fixture();
    let order = await svc.laundry.receive({
      actorId: 'actor-1',
      customerId: customer.id,
      tenantId: TENANT_ID,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    order = await svc.laundry.weigh({
      actorId: 'actor-1',
      orderId: order.id,
      tenantId: TENANT_ID,
      weightGrams: 2000,
    });
    order = await svc.laundry.price({
      actorId: 'actor-1',
      baseServiceId: service.id,
      orderId: order.id,
      tenantId: TENANT_ID,
      addOns: [{ addOnId: addOn.id }],
    });

    await expect(
      svc.laundry.startProcessing({
        actorId: 'actor-1',
        orderId: order.id,
        tenantId: TENANT_ID,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect((await svc.laundry.getOrder(order.id, TENANT_ID))!.status).toBe(
      LaundryOrderStatus.PRICED,
    );
  });

  describe('concurrent status-transition race (two real connections)', () => {
    // Get an order to a state from which the two racing verbs both lead to
    // DIFFERENT terminal states — so whichever transaction the row lock lets
    // through first, the other's target is unreachable from the committed
    // state and its own `assertTransition` rejects it. `markPaid` (-> PAID)
    // vs `cancel` (-> CANCELLED) from AWAITING_PAYMENT directly exercises
    // the "no order is ever both paid and cancelled" invariant (spec §4.3).
    async function awaitingPaymentOrder(): Promise<string> {
      const { customer, service, addOn } = await fixture();
      let order = await svc.laundry.receive({
        actorId: 'actor-1',
        customerId: customer.id,
        tenantId: TENANT_ID,
        actorRole: Role.TENANT_OWNER,
        fulfillmentType: LaundryFulfillmentType.PICKUP,
        intakeMethod: LaundryIntakeMethod.DROP_OFF,
      });
      order = await svc.laundry.weigh({
        actorId: 'actor-1',
        orderId: order.id,
        tenantId: TENANT_ID,
        weightGrams: 2000,
      });
      order = await svc.laundry.price({
        actorId: 'actor-1',
        baseServiceId: service.id,
        orderId: order.id,
        tenantId: TENANT_ID,
        addOns: [{ addOnId: addOn.id }],
      });
      order = await svc.laundry.markAwaitingPayment({
        actorId: 'actor-1',
        orderId: order.id,
        tenantId: TENANT_ID,
      });
      return order.id;
    }

    async function paidOrder(): Promise<string> {
      const orderId = await awaitingPaymentOrder();
      await svc.laundry.markPaid({
        actorId: 'actor-1',
        orderId,
        tenantId: TENANT_ID,
      });
      return orderId;
    }

    it('competing valid targets: exactly one of markPaid / cancel commits, the loser is rejected by the state machine and writes no audit', async () => {
      const orderId = await awaitingPaymentOrder();
      const auditB: AuditLoggerMock = {
        log: jest.fn().mockResolvedValue(undefined),
      };
      const svcB = buildLaundryService(dsB, auditB);
      auditA.log.mockClear();

      const [rPaid, rCancel] = await Promise.allSettled([
        svc.laundry.markPaid({ actorId: 'a', orderId, tenantId: TENANT_ID }),
        svcB.laundry.cancel({ actorId: 'b', orderId, tenantId: TENANT_ID }),
      ]);

      const fulfilled = [rPaid, rCancel].filter(
        (r) => r.status === 'fulfilled',
      );
      const rejected = [rPaid, rCancel].filter((r) => r.status === 'rejected');
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason).toBeInstanceOf(BadRequestException);

      const finalStatus = (await svc.laundry.getOrder(orderId, TENANT_ID))!
        .status;
      const paidWon = rPaid.status === 'fulfilled';
      expect(finalStatus).toBe(
        paidWon ? LaundryOrderStatus.PAID : LaundryOrderStatus.CANCELLED,
      );

      const winnerAction = paidWon
        ? 'laundry_order.paid'
        : 'laundry_order.cancelled';
      const winnerLog = paidWon ? auditA.log : auditB.log;
      const loserLog = paidWon ? auditB.log : auditA.log;
      expect(winnerLog).toHaveBeenCalledTimes(1);
      expect(winnerLog).toHaveBeenCalledWith(
        expect.objectContaining({ action: winnerAction }),
      );
      expect(loserLog).not.toHaveBeenCalled();
    });

    it('same target: both attempt startProcessing, one commits, the loser is rejected against the committed PROCESSING status', async () => {
      const orderId = await paidOrder();
      const auditB: AuditLoggerMock = {
        log: jest.fn().mockResolvedValue(undefined),
      };
      const svcB = buildLaundryService(dsB, auditB);
      auditA.log.mockClear();

      const results = await Promise.allSettled([
        svc.laundry.startProcessing({
          actorId: 'a',
          orderId,
          tenantId: TENANT_ID,
        }),
        svcB.laundry.startProcessing({
          actorId: 'b',
          orderId,
          tenantId: TENANT_ID,
        }),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const loser = results.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(loser.reason).toBeInstanceOf(BadRequestException);

      expect((await svc.laundry.getOrder(orderId, TENANT_ID))!.status).toBe(
        LaundryOrderStatus.PROCESSING,
      );
      const totalAuditCalls =
        auditA.log.mock.calls.length + auditB.log.mock.calls.length;
      expect(totalAuditCalls).toBe(1);
    });
  });
});
