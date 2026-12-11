import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { PropertyEntity } from '../src/modules/customers/infrastructure/persistence/property.entity';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { LaundryLogisticsEventEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics.entity';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Laundry intake with logistics legs over real HTTP GraphQL (#42 Task 9;
// Laundry Logistics spec §4.7, §4.9 intake, §4.10; lifecycle spec §10.1
// items 3, 7, 8, 10; plan decisions q, r).
//
// One fresh test tenant; `afterAll`'s `removeTestTenants` deletes every row
// this suite wrote. It writes laundry and logistics rows (no invoices), so
// it holds the laundry advisory lock (plan decision u). Orders that must
// start at `AWAITING_DELIVERY` are moved there by a direct status update
// (test setup only); the laundry verbs that get there are covered by
// `laundry.e2e-spec.ts`.
const ADDRESS = {
  addressLabel: 'Home',
  addressLine1: '12 Mabini St',
  city: 'Makati',
  postalCode: '1200',
  region: 'Metro Manila',
};

const GUARD = 'Complete or cancel the return delivery to complete this order';

const LEG_FIELDS = `id direction status scheduledAt feeMinorUnits lastFailureReason updatedAt
  assignedStaff { id }
  events { sequence type status }`;

const RECEIVE = `mutation($i: ReceiveLaundryOrderInput!){ receiveLaundryOrder(input:$i){ id status intakeMethod fulfillmentType } }`;
const LEGS = `query($id: ID!){ laundryLogistics(laundryOrderId:$id){ ${LEG_FIELDS} } }`;
const ORDER = `query($id: ID!){ laundryOrder(id:$id){ id status intakeMethod } }`;
const ref = (name: string) =>
  `mutation($i: LaundryOrderRefInput!){ ${name}(input:$i){ status } }`;
const legRef = (name: string) =>
  `mutation($i: LaundryLogisticsLegRefInput!){ ${name}(input:$i){ status } }`;
const SCHEDULE = `mutation($i: ScheduleLaundryLogisticsLegInput!){ scheduleLaundryLogisticsLeg(input:$i){ status } }`;
const ASSIGN = `mutation($i: AssignLaundryLogisticsStaffInput!){ assignLaundryLogisticsStaff(input:$i){ status } }`;
const FAIL = `mutation($i: LaundryLogisticsReasonInput!){ failLaundryLogisticsLeg(input:$i){ status } }`;
const CANCEL = `mutation($i: LaundryLogisticsReasonInput!){ cancelLaundryLogisticsLeg(input:$i){ status } }`;
const FEE = `mutation($i: ChangeLaundryLogisticsFeeInput!){ changeLaundryLogisticsFee(input:$i){ feeMinorUnits } }`;

interface GqlError {
  message: string;
  extensions?: { code?: string };
}

interface LegNode {
  id: string;
  direction: string;
  status: string;
  scheduledAt: string | null;
  feeMinorUnits: number;
  lastFailureReason: string | null;
  updatedAt: string;
  assignedStaff: { id: string } | null;
  events: Array<{ sequence: number; type: string; status: string }>;
}

describe('Laundry intake with logistics legs (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let laundryLock: LaundryDbTestLock;
  let tenantId: string;
  let owner: SeededAdmin;
  let scheduler: SeededAdmin;
  let support: SeededAdmin;
  let finance: SeededAdmin;
  const cookies: Partial<Record<Role, string>> = {};
  let customerId: string;

  async function loginAs(admin: SeededAdmin): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation L($i: LoginInput!) { login(loginInput: $i) { success } }`,
        variables: { i: { email: admin.email, password: admin.password } },
      });
    const header = response.headers['set-cookie'] as unknown as
      string[] | undefined;
    if (!header?.length) {
      throw new Error('Expected a Set-Cookie header on the login response');
    }
    return header[0].split(';')[0];
  }

  function gql(
    query: string,
    variables: Record<string, unknown> = {},
    role: Role = Role.TENANT_OWNER,
  ): Promise<request.Response> {
    return request(app.getHttpServer())
      .post('/graphql')
      .set('Cookie', cookies[role]!)
      .send({ query, variables });
  }

  async function ok<T = Record<string, unknown>>(
    pending: Promise<request.Response>,
  ): Promise<T> {
    const response = await pending;
    expect(response.body.errors).toBeUndefined();
    return response.body.data as T;
  }

  async function refused(
    pending: Promise<request.Response>,
  ): Promise<GqlError> {
    const response = await pending;
    const errors = response.body.errors as GqlError[] | undefined;
    expect(errors).toBeDefined();
    return errors![0];
  }

  async function receive(
    input: Record<string, unknown>,
    role: Role = Role.TENANT_OWNER,
  ): Promise<{ id: string; status: string; intakeMethod: string }> {
    const data = await ok<{
      receiveLaundryOrder: { id: string; status: string; intakeMethod: string };
    }>(gql(RECEIVE, { i: { customerId, ...input } }, role));
    return data.receiveLaundryOrder;
  }

  async function legsOf(orderId: string): Promise<LegNode[]> {
    const data = await ok<{ laundryLogistics: LegNode[] }>(
      gql(LEGS, { id: orderId }),
    );
    return data.laundryLogistics;
  }

  function legRow(id: string) {
    return dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ id });
  }

  function eventRows(legId: string) {
    return dataSource
      .getRepository(LaundryLogisticsEventEntity)
      .find({ order: { sequence: 'ASC' }, where: { legId } });
  }

  function setOrderStatus(orderId: string, status: LaundryOrderStatus) {
    return dataSource
      .getRepository(LaundryOrderEntity)
      .update({ id: orderId, tenantId }, { status });
  }

  function orderCount(): Promise<number> {
    return dataSource
      .getRepository(LaundryOrderEntity)
      .countBy({ customerId, tenantId });
  }

  function legCount(): Promise<number> {
    return dataSource
      .getRepository(LaundryLogisticsEntity)
      .countBy({ tenantId });
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    applyPlatformPipes(app);
    await app.init();
    dataSource = moduleFixture.get(DataSource);
    laundryLock = await acquireLaundryDbTestLock(dataSource);

    tenantId = await createTestTenant(dataSource);
    owner = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantId);
    scheduler = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantId);
    support = await seedTenantAdmin(
      dataSource,
      Role.CUSTOMER_SUPPORT,
      tenantId,
    );
    finance = await seedTenantAdmin(dataSource, Role.FINANCE, tenantId);
    cookies[Role.TENANT_OWNER] = await loginAs(owner);
    cookies[Role.SCHEDULER] = await loginAs(scheduler);
    cookies[Role.CUSTOMER_SUPPORT] = await loginAs(support);
    cookies[Role.FINANCE] = await loginAs(finance);

    const customers = dataSource.getRepository(CustomerEntity);
    customerId = (
      await customers.save(
        customers.create({
          tenantId,
          email: uniqueEmail('logistics-intake'),
          fullName: 'Intake Customer',
          notes: null,
          phone: '555-0942',
        }),
      )
    ).id;
  }, 60_000);

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, [tenantId]);
    } finally {
      await laundryLock?.release();
      await app.close();
    }
  });

  it('1. COLLECTION + PICKUP creates the order at AWAITING_COLLECTION with one collection leg and audits the intake method', async () => {
    const order = await receive({
      collection: { address: ADDRESS, feeMinorUnits: 5000 },
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.COLLECTION,
    });

    expect(order).toMatchObject({
      intakeMethod: 'COLLECTION',
      status: 'AWAITING_COLLECTION',
    });
    expect(
      (await ok<{ laundryOrder: unknown }>(gql(ORDER, { id: order.id })))
        .laundryOrder,
    ).toEqual({
      id: order.id,
      intakeMethod: 'COLLECTION',
      status: 'AWAITING_COLLECTION',
    });
    const legs = await legsOf(order.id);
    expect(legs).toHaveLength(1);
    expect(legs[0]).toMatchObject({
      direction: 'COLLECTION',
      feeMinorUnits: 5000,
      status: 'UNSCHEDULED',
    });
    expect(legs[0].events.map((e) => e.type)).toEqual(['CREATED']);

    const received = await dataSource.getRepository(AuditEventEntity).findBy({
      action: 'laundry_order.received',
      entityId: order.id,
    });
    expect(received).toHaveLength(1);
    expect(received[0].metadata).toEqual({ intakeMethod: 'COLLECTION' });
    expect(
      await dataSource.getRepository(AuditEventEntity).countBy({
        action: 'laundry_logistics.created',
        entityId: legs[0].id,
      }),
    ).toBe(1);
  });

  // Characterization test (plan "Characterization tests"): the matrix has
  // no `AWAITING_COLLECTION -> WEIGHED` edge, so weighing waits for the
  // collection.
  it('2. weighLaundryOrder on an AWAITING_COLLECTION order is refused and changes nothing', async () => {
    const order = await receive({
      collection: { address: ADDRESS, feeMinorUnits: 0 },
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.COLLECTION,
    });

    const error = await refused(
      gql(
        `mutation($i: WeighLaundryOrderInput!){ weighLaundryOrder(input:$i){ status } }`,
        { i: { orderId: order.id, weightGrams: 1200 } },
      ),
    );

    expect(error.message).toBe(
      'Cannot weigh a laundry order in status AWAITING_COLLECTION',
    );
    const row = await dataSource
      .getRepository(LaundryOrderEntity)
      .findOneByOrFail({ id: order.id });
    expect(row).toMatchObject({
      status: LaundryOrderStatus.AWAITING_COLLECTION,
      weightGrams: null,
    });
  });

  it('3. COLLECTION + DELIVERY creates two independent legs: schedule, assign and fail the collection leg; the return leg is untouched', async () => {
    const order = await receive({
      collection: { address: ADDRESS, feeMinorUnits: 3000 },
      fulfillmentType: LaundryFulfillmentType.DELIVERY,
      intakeMethod: LaundryIntakeMethod.COLLECTION,
      returnDelivery: { address: ADDRESS, feeMinorUnits: 4000 },
    });
    const legs = await legsOf(order.id);
    expect(legs.map((l) => l.direction)).toEqual([
      'COLLECTION',
      'RETURN_DELIVERY',
    ]);
    const [collection, returnLeg] = legs;
    const returnBefore = await legRow(returnLeg.id);
    const returnEventsBefore = await eventRows(returnLeg.id);

    await ok(
      gql(SCHEDULE, {
        i: { legId: collection.id, scheduledAt: '2026-12-12T09:30:00+08:00' },
      }),
    );
    await ok(
      gql(ASSIGN, {
        i: { assignedStaffId: scheduler.id, legId: collection.id },
      }),
    );
    await ok(gql(FAIL, { i: { legId: collection.id, reason: 'Nobody home' } }));

    const [collectionAfter] = await legsOf(order.id);
    expect(collectionAfter).toMatchObject({
      assignedStaff: { id: scheduler.id },
      lastFailureReason: 'Nobody home',
      status: 'FAILED',
    });
    expect(collectionAfter.events.map((e) => e.type)).toEqual([
      'CREATED',
      'SCHEDULED',
      'STAFF_ASSIGNED',
      'FAILED',
    ]);
    expect(await legRow(returnLeg.id)).toEqual(returnBefore);
    expect(await eventRows(returnLeg.id)).toEqual(returnEventsBefore);
  });

  it('4. DROP_OFF + DELIVERY creates RECEIVED with one return leg; DROP_OFF + PICKUP creates no leg', async () => {
    const delivery = await receive({
      fulfillmentType: LaundryFulfillmentType.DELIVERY,
      returnDelivery: { address: ADDRESS, feeMinorUnits: 4000 },
    });
    expect(delivery).toMatchObject({
      intakeMethod: 'DROP_OFF',
      status: 'RECEIVED',
    });
    const legs = await legsOf(delivery.id);
    expect(legs.map((l) => [l.direction, l.status])).toEqual([
      ['RETURN_DELIVERY', 'UNSCHEDULED'],
    ]);

    const pickup = await receive({
      fulfillmentType: LaundryFulfillmentType.PICKUP,
    });
    expect(pickup).toMatchObject({
      intakeMethod: 'DROP_OFF',
      status: 'RECEIVED',
    });
    expect(await legsOf(pickup.id)).toEqual([]);
  });

  it('5. completeLaundryOrder from AWAITING_DELIVERY with an open return leg is refused; after the leg is cancelled it succeeds', async () => {
    const order = await receive({
      fulfillmentType: LaundryFulfillmentType.DELIVERY,
      returnDelivery: { address: ADDRESS, feeMinorUnits: 4000 },
    });
    const [leg] = await legsOf(order.id);
    await setOrderStatus(order.id, LaundryOrderStatus.AWAITING_DELIVERY);

    const error = await refused(
      gql(ref('completeLaundryOrder'), { i: { orderId: order.id } }),
    );
    expect(error.message).toBe(GUARD);
    expect(error.extensions?.code).toBe('BAD_REQUEST');
    expect(
      (
        await dataSource
          .getRepository(LaundryOrderEntity)
          .findOneByOrFail({ id: order.id })
      ).status,
    ).toBe(LaundryOrderStatus.AWAITING_DELIVERY);
    expect(
      await dataSource.getRepository(AuditEventEntity).countBy({
        action: 'laundry_order.completed',
        entityId: order.id,
      }),
    ).toBe(0);

    await ok(
      gql(CANCEL, { i: { legId: leg.id, reason: 'Customer will collect' } }),
    );
    const done = await ok<{ completeLaundryOrder: { status: string } }>(
      gql(ref('completeLaundryOrder'), { i: { orderId: order.id } }),
    );
    expect(done.completeLaundryOrder.status).toBe('COMPLETED');
  });

  it('6. a saved address with a blank city at intake creates nothing and names the field', async () => {
    const properties = dataSource.getRepository(PropertyEntity);
    const property = await properties.save(
      properties.create({
        customerId,
        tenantId,
        accessNotes: null,
        addressLine1: '1 Rizal Ave',
        addressLine2: null,
        city: '   ',
        label: 'Office',
        postalCode: '1600',
        region: 'Metro Manila',
      }),
    );
    const ordersBefore = await orderCount();
    const legsBefore = await legCount();

    const error = await refused(
      gql(RECEIVE, {
        i: {
          customerId,
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          returnDelivery: { feeMinorUnits: 4000, propertyId: property.id },
        },
      }),
    );

    expect(error.message).toBe(
      'Saved address field city is not valid for delivery: required',
    );
    expect(error.extensions?.code).toBe('BAD_REQUEST');
    expect(await orderCount()).toBe(ordersBefore);
    expect(await legCount()).toBe(legsBefore);
  });

  // Characterization test: a `DELIVERY` order received before this slice
  // has no return leg, and completes as before.
  it('7. a legacy DELIVERY order with no leg completes through completeLaundryOrder', async () => {
    const orders = dataSource.getRepository(LaundryOrderEntity);
    const legacy = await orders.save(
      orders.create({
        customerId,
        tenantId,
        fulfillmentType: LaundryFulfillmentType.DELIVERY,
        intakeMethod: LaundryIntakeMethod.DROP_OFF,
        status: LaundryOrderStatus.AWAITING_DELIVERY,
        totalMinorUnits: null,
        weightGrams: null,
      }),
    );
    expect(await legsOf(legacy.id)).toEqual([]);

    const done = await ok<{ completeLaundryOrder: { status: string } }>(
      gql(ref('completeLaundryOrder'), { i: { orderId: legacy.id } }),
    );
    expect(done.completeLaundryOrder.status).toBe('COMPLETED');
  });

  // Characterization test (spec §4.7 "Lost, damaged, refunded"): losing an
  // order does not touch its return leg.
  it('8. markLaundryOrderLost from AWAITING_DELIVERY with an open return leg succeeds and leaves the leg unchanged', async () => {
    const order = await receive({
      fulfillmentType: LaundryFulfillmentType.DELIVERY,
      returnDelivery: { address: ADDRESS, feeMinorUnits: 4000 },
    });
    const [leg] = await legsOf(order.id);
    await setOrderStatus(order.id, LaundryOrderStatus.AWAITING_DELIVERY);
    const legBefore = await legRow(leg.id);
    const eventsBefore = await eventRows(leg.id);

    const lost = await ok<{ markLaundryOrderLost: { status: string } }>(
      gql(ref('markLaundryOrderLost'), { i: { orderId: order.id } }),
    );

    expect(lost.markLaundryOrderLost.status).toBe('LOST');
    expect(await legRow(leg.id)).toEqual(legBefore);
    expect(await eventRows(leg.id)).toEqual(eventsBefore);
  });

  describe('9. roles', () => {
    it('CUSTOMER_SUPPORT cannot assign staff at intake (403) and nothing is created', async () => {
      const ordersBefore = await orderCount();
      const error = await refused(
        gql(
          RECEIVE,
          {
            i: {
              customerId,
              fulfillmentType: LaundryFulfillmentType.DELIVERY,
              returnDelivery: {
                address: ADDRESS,
                assignedStaffId: scheduler.id,
                feeMinorUnits: 0,
              },
            },
          },
          Role.CUSTOMER_SUPPORT,
        ),
      );
      expect(error.message).toBe('Your role cannot assign staff');
      expect(error.extensions?.code).toBe('FORBIDDEN');
      expect(await orderCount()).toBe(ordersBefore);
    });

    it('CUSTOMER_SUPPORT can book a time at intake', async () => {
      const order = await receive(
        {
          collection: {
            address: ADDRESS,
            feeMinorUnits: 0,
            scheduledAt: '2026-12-12T09:30:00+08:00',
          },
          fulfillmentType: LaundryFulfillmentType.PICKUP,
          intakeMethod: LaundryIntakeMethod.COLLECTION,
        },
        Role.CUSTOMER_SUPPORT,
      );
      const [leg] = await legsOf(order.id);
      expect(leg).toMatchObject({
        assignedStaff: null,
        scheduledAt: '2026-12-12T01:30:00.000Z',
        status: 'SCHEDULED',
      });
      expect(leg.events.map((e) => e.type)).toEqual(['CREATED', 'SCHEDULED']);
    });

    it('CUSTOMER_SUPPORT cannot start a leg (403) but can complete one; SCHEDULER cannot change a fee (403) but FINANCE can', async () => {
      const order = await receive({
        collection: {
          address: ADDRESS,
          feeMinorUnits: 3000,
          scheduledAt: '2026-12-12T09:30:00+08:00',
        },
        fulfillmentType: LaundryFulfillmentType.PICKUP,
        intakeMethod: LaundryIntakeMethod.COLLECTION,
      });
      const [leg] = await legsOf(order.id);

      const startError = await refused(
        gql(
          legRef('startLaundryLogisticsLeg'),
          { i: { legId: leg.id } },
          Role.CUSTOMER_SUPPORT,
        ),
      );
      expect(startError.extensions?.code).toBe('FORBIDDEN');
      expect((await legRow(leg.id)).status).toBe('SCHEDULED');

      await ok(
        gql(legRef('startLaundryLogisticsLeg'), { i: { legId: leg.id } }),
      );
      const completed = await ok<{
        completeLaundryLogisticsLeg: { status: string };
      }>(
        gql(
          legRef('completeLaundryLogisticsLeg'),
          { i: { legId: leg.id } },
          Role.CUSTOMER_SUPPORT,
        ),
      );
      expect(completed.completeLaundryLogisticsLeg.status).toBe('COMPLETED');
      expect(
        (
          await dataSource
            .getRepository(LaundryOrderEntity)
            .findOneByOrFail({ id: order.id })
        ).status,
      ).toBe(LaundryOrderStatus.RECEIVED);

      const feeError = await refused(
        gql(FEE, { i: { feeMinorUnits: 3500, legId: leg.id } }, Role.SCHEDULER),
      );
      expect(feeError.extensions?.code).toBe('FORBIDDEN');
      expect((await legRow(leg.id)).feeMinorUnits).toBe(3000);

      const changed = await ok<{
        changeLaundryLogisticsFee: { feeMinorUnits: number };
      }>(gql(FEE, { i: { feeMinorUnits: 3500, legId: leg.id } }, Role.FINANCE));
      expect(changed.changeLaundryLogisticsFee.feeMinorUnits).toBe(3500);
    });
  });
});
