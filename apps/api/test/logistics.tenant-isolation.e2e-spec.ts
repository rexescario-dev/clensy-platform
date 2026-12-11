import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { PropertyEntity } from '../src/modules/customers/infrastructure/persistence/property.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { LaundryLogisticsService } from '../src/modules/logistics/application/services/laundry-logistics.service';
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

// Laundry Logistics (#42 Task 10) two-tenant isolation over real HTTP
// GraphQL (spec §4.5 "a leg in another tenant fails as missing", §4.9 "an
// order outside the caller's tenant returns an empty list", §7
// authorization; plan "Characterization tests").
//
// Tenant A's principal uses tenant B's ids. Every negative case is paired
// with B's positive control on the same row, so no case passes merely
// because the operation fails for everyone. B's rows are seeded through the
// application services in tenant B.
//
// Two fresh test tenants, removed by `removeTestTenants`. Writes laundry and
// logistics rows (no invoices), so it holds the laundry advisory lock (plan
// decision u).
const ADDRESS = {
  addressLabel: 'Home',
  addressLine1: '12 Mabini St',
  city: 'Makati',
  postalCode: '1200',
  region: 'Metro Manila',
};

const T1 = '2026-12-13T01:00:00.000Z';
const T2 = '2026-12-14T06:30:00.000Z';

const STAFF = `{ id email isActive }`;
const FULL_LEG = `id laundryOrderId direction sourcePropertyId feeMinorUnits scheduledAt status completedAt lastFailureReason createdAt updatedAt
  address { addressLabel addressLine1 addressLine2 city region postalCode accessNotes }
  assignedStaff ${STAFF}
  events { id sequence type status scheduledAt feeMinorUnits reason occurredAt assignedStaff ${STAFF} actorStaff ${STAFF} }`;
const LEGS = `query($id: ID!){ laundryLogistics(laundryOrderId:$id){ ${FULL_LEG} } }`;
const RECEIVE = `mutation($i: ReceiveLaundryOrderInput!){ receiveLaundryOrder(input:$i){ id } }`;

interface GqlError {
  message: string;
  extensions?: {
    code?: string;
    status?: number;
    originalError?: { statusCode?: number };
  };
}

type LegState = 'EN_ROUTE' | 'SCHEDULED';

interface MutationCase {
  input: (legId: string) => Record<string, unknown>;
  inputType: string;
  name: string;
  state: LegState;
}

// Every leg-id mutation (spec §4.9), each on a fresh B leg in a status from
// which it would succeed, so a missing tenant predicate would write.
const LEG_MUTATIONS: MutationCase[] = [
  {
    input: (legId) => ({ legId, scheduledAt: T2 }),
    inputType: 'ScheduleLaundryLogisticsLegInput',
    name: 'scheduleLaundryLogisticsLeg',
    state: 'SCHEDULED',
  },
  {
    input: (legId) => ({ assignedStaffId: null, legId }),
    inputType: 'AssignLaundryLogisticsStaffInput',
    name: 'assignLaundryLogisticsStaff',
    state: 'SCHEDULED',
  },
  {
    input: (legId) => ({ legId }),
    inputType: 'LaundryLogisticsLegRefInput',
    name: 'startLaundryLogisticsLeg',
    state: 'SCHEDULED',
  },
  {
    input: (legId) => ({ legId }),
    inputType: 'LaundryLogisticsLegRefInput',
    name: 'completeLaundryLogisticsLeg',
    state: 'EN_ROUTE',
  },
  {
    input: (legId) => ({ legId, reason: 'Gate locked' }),
    inputType: 'LaundryLogisticsReasonInput',
    name: 'failLaundryLogisticsLeg',
    state: 'SCHEDULED',
  },
  {
    input: (legId) => ({ legId, reason: 'No longer needed' }),
    inputType: 'LaundryLogisticsReasonInput',
    name: 'cancelLaundryLogisticsLeg',
    state: 'SCHEDULED',
  },
  {
    input: (legId) => ({ feeMinorUnits: 6000, legId }),
    inputType: 'ChangeLaundryLogisticsFeeInput',
    name: 'changeLaundryLogisticsFee',
    state: 'SCHEDULED',
  },
];

describe('Laundry logistics tenant isolation (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let laundryLock: LaundryDbTestLock;
  let laundry: LaundryOrdersService;
  let logistics: LaundryLogisticsService;

  let tenantA: string;
  let tenantB: string;
  let ownerA: SeededAdmin;
  let ownerB: SeededAdmin;
  let staffA: SeededAdmin;
  let staffB: SeededAdmin;
  let cookieA: string;
  let cookieB: string;
  let customerA: string;
  let customerB: string;
  let propertyA: string;
  let propertyB: string;

  async function loginAs(admin: SeededAdmin): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation($i: LoginInput!){ login(loginInput:$i){ success } }`,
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
    cookie: string,
    query: string,
    variables: Record<string, unknown> = {},
  ): Promise<request.Response> {
    return request(app.getHttpServer())
      .post('/graphql')
      .set('Cookie', cookie)
      .send({ query, variables });
  }

  function firstError(response: request.Response): GqlError | undefined {
    return (response.body as { errors?: GqlError[] }).errors?.[0];
  }

  function errorStatus(response: request.Response): number | undefined {
    const error = firstError(response);
    return (
      error?.extensions?.status ?? error?.extensions?.originalError?.statusCode
    );
  }

  function expectOk(response: request.Response): request.Response {
    expect(response.body.errors).toBeUndefined();
    return response;
  }

  async function createCustomer(tenantId: string): Promise<string> {
    const customers = dataSource.getRepository(CustomerEntity);
    return (
      await customers.save(
        customers.create({
          tenantId,
          email: uniqueEmail('logistics-isolation'),
          fullName: 'Isolation Customer',
          notes: null,
          phone: '555-0442',
        }),
      )
    ).id;
  }

  async function createProperty(
    tenantId: string,
    customerId: string,
  ): Promise<string> {
    const properties = dataSource.getRepository(PropertyEntity);
    return (
      await properties.save(
        properties.create({
          customerId,
          tenantId,
          accessNotes: null,
          addressLine1: '1 Rizal Ave',
          addressLine2: null,
          city: 'Pasig',
          label: 'Office',
          postalCode: '1600',
          region: 'Metro Manila',
        }),
      )
    ).id;
  }

  // A B `DELIVERY` order at `AWAITING_DELIVERY` with a return leg assigned
  // to B's staff and scheduled at T1, then started when `state` is
  // `EN_ROUTE`.
  async function bLeg(
    state: LegState,
  ): Promise<{ legId: string; orderId: string }> {
    const order = await laundry.receive({
      actorId: ownerB.id,
      customerId: customerB,
      tenantId: tenantB,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.DELIVERY,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
      returnDelivery: {
        assignedStaffId: staffB.id,
        address: ADDRESS,
        feeMinorUnits: 5000,
        scheduledAt: new Date(T1),
      },
    });
    await dataSource
      .getRepository(LaundryOrderEntity)
      .update(
        { id: order.id, tenantId: tenantB },
        { status: LaundryOrderStatus.AWAITING_DELIVERY },
      );
    const leg = await dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ laundryOrderId: order.id });
    if (state === 'EN_ROUTE') {
      await logistics.start({
        actorId: ownerB.id,
        legId: leg.id,
        tenantId: tenantB,
      });
    }
    return { legId: leg.id, orderId: order.id };
  }

  // Everything a leg mutation could write: the leg row, its events, its
  // audit rows, the order row and the order's audit rows.
  async function snapshot(legId: string, orderId: string) {
    const leg = await dataSource
      .getRepository(LaundryLogisticsEntity)
      .findOneByOrFail({ id: legId });
    const events = await dataSource
      .getRepository(LaundryLogisticsEventEntity)
      .find({ order: { sequence: 'ASC' }, where: { legId } });
    const audits = await dataSource
      .getRepository(AuditEventEntity)
      .findBy([{ entityId: legId }, { entityId: orderId }]);
    const order = await dataSource
      .getRepository(LaundryOrderEntity)
      .findOneByOrFail({ id: orderId });
    return {
      audits: audits.map((a) => a.id).sort(),
      events: events.map((e) => e.id),
      leg,
      order,
    };
  }

  function countsOf(tenantId: string) {
    return Promise.all([
      dataSource.getRepository(LaundryOrderEntity).countBy({ tenantId }),
      dataSource.getRepository(LaundryLogisticsEntity).countBy({ tenantId }),
      dataSource
        .getRepository(LaundryLogisticsEventEntity)
        .countBy({ tenantId }),
    ]);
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
    laundry = moduleFixture.get(LaundryOrdersService);
    logistics = moduleFixture.get(LaundryLogisticsService);

    tenantA = await createTestTenant(dataSource);
    tenantB = await createTestTenant(dataSource);
    ownerA = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantA);
    ownerB = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantB);
    staffA = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantA);
    staffB = await seedTenantAdmin(dataSource, Role.SCHEDULER, tenantB);
    cookieA = await loginAs(ownerA);
    cookieB = await loginAs(ownerB);
    customerA = await createCustomer(tenantA);
    customerB = await createCustomer(tenantB);
    propertyA = await createProperty(tenantA, customerA);
    propertyB = await createProperty(tenantB, customerB);
  }, 60_000);

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, [tenantA, tenantB]);
    } finally {
      await laundryLock?.release();
      await app.close();
    }
  });

  describe('cross-tenant leg mutations are a missing leg', () => {
    it('covers every leg-id mutation', () => {
      expect(LEG_MUTATIONS.map((m) => m.name).sort()).toEqual([
        'assignLaundryLogisticsStaff',
        'cancelLaundryLogisticsLeg',
        'changeLaundryLogisticsFee',
        'completeLaundryLogisticsLeg',
        'failLaundryLogisticsLeg',
        'scheduleLaundryLogisticsLeg',
        'startLaundryLogisticsLeg',
      ]);
    });

    it.each(LEG_MUTATIONS)(
      '$name with B’s leg id is 404 for A and writes nothing; B can run it',
      async ({ name, inputType, state, input }) => {
        const { legId, orderId } = await bLeg(state);
        const query = `mutation($i: ${inputType}!){ ${name}(input:$i){ id status } }`;
        const before = await snapshot(legId, orderId);

        const res = await gql(cookieA, query, { i: input(legId) });

        // One assertion, so a failure shows the response and the write.
        expect({
          data: res.body.data as unknown,
          message: firstError(res)?.message,
          rows: await snapshot(legId, orderId),
          status: errorStatus(res),
        }).toEqual({
          data: null,
          message: `Laundry logistics leg ${legId} not found`,
          rows: before,
          status: 404,
        });

        // Positive control: B's own principal can run it on this leg.
        const asB = expectOk(await gql(cookieB, query, { i: input(legId) }));
        expect(asB.body.data[name].id).toBe(legId);
      },
    );

    it('createLaundryReturnDeliveryLeg on B’s order is 404 for A and creates nothing; B can run it', async () => {
      // A B `DELIVERY` order with no return leg.
      const order = await laundry.receive({
        actorId: ownerB.id,
        customerId: customerB,
        tenantId: tenantB,
        actorRole: Role.TENANT_OWNER,
        fulfillmentType: LaundryFulfillmentType.PICKUP,
        intakeMethod: LaundryIntakeMethod.DROP_OFF,
      });
      await dataSource
        .getRepository(LaundryOrderEntity)
        .update(
          { id: order.id, tenantId: tenantB },
          { fulfillmentType: LaundryFulfillmentType.DELIVERY },
        );
      const query = `mutation($i: CreateLaundryReturnDeliveryLegInput!){ createLaundryReturnDeliveryLeg(input:$i){ id status } }`;
      const input = {
        address: ADDRESS,
        feeMinorUnits: 0,
        laundryOrderId: order.id,
      };
      const countsBefore = await Promise.all([
        countsOf(tenantA),
        countsOf(tenantB),
      ]);

      const res = await gql(cookieA, query, { i: input });

      expect({
        counts: await Promise.all([countsOf(tenantA), countsOf(tenantB)]),
        message: firstError(res)?.message,
        status: errorStatus(res),
      }).toEqual({
        counts: countsBefore,
        message: `Laundry order ${order.id} not found`,
        status: 404,
      });

      const asB = expectOk(await gql(cookieB, query, { i: input }));
      expect(asB.body.data.createLaundryReturnDeliveryLeg.status).toBe(
        'UNSCHEDULED',
      );
    });
  });

  it('laundryLogistics(B’s order) is [] for A; B reads its leg', async () => {
    const { legId, orderId } = await bLeg('SCHEDULED');

    // The read under the resolver, in A's tenant: no B leg reaches the
    // mapper (whose tenant-scoped staff map would otherwise fail loudly).
    expect(
      (await logistics.listForOrder(orderId, tenantA)).map((l) => l.leg.id),
    ).toEqual([]);
    const asA = expectOk(await gql(cookieA, LEGS, { id: orderId }));
    expect(asA.body.data.laundryLogistics).toEqual([]);

    const asB = expectOk(await gql(cookieB, LEGS, { id: orderId }));
    expect(
      (asB.body.data.laundryLogistics as Array<{ id: string }>).map(
        (l) => l.id,
      ),
    ).toEqual([legId]);
  });

  describe('B’s property or staff in A’s intake', () => {
    it('B’s property id as A’s return-delivery address is 404 and creates nothing; A’s own property works', async () => {
      const intake = (propertyId: string) => ({
        i: {
          customerId: customerA,
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          returnDelivery: { feeMinorUnits: 0, propertyId },
        },
      });
      const before = await countsOf(tenantA);

      const res = await gql(cookieA, RECEIVE, intake(propertyB));

      expect(errorStatus(res)).toBe(404);
      expect(firstError(res)?.message).toBe(`Property ${propertyB} not found`);
      expect(await countsOf(tenantA)).toEqual(before);

      expectOk(await gql(cookieA, RECEIVE, intake(propertyA)));
    });

    it('B’s property id as A’s collection address is 404 and creates nothing', async () => {
      const before = await countsOf(tenantA);

      const res = await gql(cookieA, RECEIVE, {
        i: {
          customerId: customerA,
          collection: { feeMinorUnits: 0, propertyId: propertyB },
          fulfillmentType: LaundryFulfillmentType.PICKUP,
          intakeMethod: LaundryIntakeMethod.COLLECTION,
        },
      });

      expect(errorStatus(res)).toBe(404);
      expect(firstError(res)?.message).toBe(`Property ${propertyB} not found`);
      expect(await countsOf(tenantA)).toEqual(before);
    });

    it('B’s staff id as A’s assignment is 400 and creates nothing; A’s own staff works', async () => {
      const intake = (assignedStaffId: string) => ({
        i: {
          customerId: customerA,
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          returnDelivery: {
            assignedStaffId,
            address: ADDRESS,
            feeMinorUnits: 0,
          },
        },
      });
      const before = await countsOf(tenantA);

      const res = await gql(cookieA, RECEIVE, intake(staffB.id));

      expect(errorStatus(res)).toBe(400);
      expect(firstError(res)?.message).toBe(
        `Staff member ${staffB.id} cannot be assigned`,
      );
      expect(await countsOf(tenantA)).toEqual(before);

      expectOk(await gql(cookieA, RECEIVE, intake(staffA.id)));
    });
  });

  describe('a leg payload never contains tenantId', () => {
    function keysOf(value: unknown, keys = new Set<string>()): Set<string> {
      if (Array.isArray(value)) {
        value.forEach((item) => keysOf(item, keys));
      } else if (value !== null && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) {
          keys.add(key);
          keysOf(child, keys);
        }
      }
      return keys;
    }

    it('the full leg read and a mutation payload carry no tenantId key or value', async () => {
      const { legId, orderId } = await bLeg('SCHEDULED');

      const read = expectOk(await gql(cookieB, LEGS, { id: orderId }));
      const mutated = expectOk(
        await gql(
          cookieB,
          `mutation($i: ScheduleLaundryLogisticsLegInput!){ scheduleLaundryLogisticsLeg(input:$i){ ${FULL_LEG} } }`,
          { i: { legId, scheduledAt: T2 } },
        ),
      );

      for (const payload of [
        read.body.data.laundryLogistics,
        mutated.body.data.scheduleLaundryLogisticsLeg,
      ]) {
        expect(JSON.stringify(payload)).toContain(legId);
        expect([...keysOf(payload)]).not.toContain('tenantId');
        expect(JSON.stringify(payload)).not.toContain(tenantB);
      }
    });

    it('asking for tenantId on a leg or an event is a schema error', async () => {
      const { orderId } = await bLeg('SCHEDULED');
      for (const query of [
        `query($id: ID!){ laundryLogistics(laundryOrderId:$id){ id tenantId } }`,
        `query($id: ID!){ laundryLogistics(laundryOrderId:$id){ events { id tenantId } } }`,
      ]) {
        const res = await gql(cookieB, query, { id: orderId });
        expect(firstError(res)?.extensions?.code).toBe(
          'GRAPHQL_VALIDATION_FAILED',
        );
        expect(firstError(res)?.message).toContain('tenantId');
      }
    });
  });
});
