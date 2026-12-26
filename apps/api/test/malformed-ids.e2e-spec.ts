import { INestApplication, Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, Repository } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { PropertyEntity } from '../src/modules/customers/infrastructure/persistence/property.entity';
import { BookingEntity } from '../src/modules/bookings/infrastructure/persistence/booking.entity';
import { BookingPricingSnapshotEmbeddable } from '../src/modules/bookings/infrastructure/persistence/booking-pricing-snapshot.embeddable';
import { BookingStatus } from '../src/modules/bookings/domain/booking-status';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { AppliedPromotionEntity } from '../src/modules/promotions/infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../src/modules/promotions/infrastructure/persistence/promotion.entity';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import {
  createTestTenant,
  removeTestTenants,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';

// #272 spec §4 and §7.1: a malformed ID (Postgres SQLSTATE 22P02) is
// answered with one fixed 400 malformed-value error on every surface:
// GraphQL mutation arguments, input-object fields, nestjs-query filters at
// the root and on relation fields, and REST. The controls pin today's
// answers that the mapping must leave alone (§4.3 invariants 1, 2 and 5,
// §4.2 item 5).
//
// Self-contained against the bootstrap tenant: every row is run-unique, so
// repeated runs against the shared, non-truncated e2e database never collide.

const BAD = 'not-a-uuid';
const MALFORMED_MESSAGE = 'Invalid ID or value format.';
const MALFORMED_BODY = {
  error: 'Bad Request',
  message: MALFORMED_MESSAGE,
  statusCode: 400,
};

interface GraphQLErrorShape {
  extensions?: { code?: string; originalError?: unknown };
  message: string;
}

function expectMalformed(errors: GraphQLErrorShape[] | undefined): void {
  expect(errors).toBeDefined();
  expect(errors!.length).toBeGreaterThan(0);
  for (const error of errors!) {
    expect(error.extensions?.code).toBe('BAD_REQUEST');
    expect(error.extensions?.originalError).toEqual(MALFORMED_BODY);
    expect(error.message).toBe(MALFORMED_MESSAGE);
  }
  // §4.2 item 2 and §7.1 item 4: no reflection of the value or of
  // Postgres's text.
  const serialized = JSON.stringify(errors);
  expect(serialized).not.toContain(BAD);
  expect(serialized).not.toContain('invalid input syntax');
}

describe('Malformed IDs (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let auditEventRepository: Repository<AuditEventEntity>;
  let customerRepository: Repository<CustomerEntity>;
  let propertyRepository: Repository<PropertyEntity>;
  let bookingRepository: Repository<BookingEntity>;
  let cookie: string;

  let customer1: CustomerEntity;
  let customer2: CustomerEntity;
  let property1: PropertyEntity;
  let service: { id: string };
  let runId: string;

  async function gql(
    query: string,
    variables: Record<string, unknown> = {},
  ): Promise<request.Response> {
    return request(app.getHttpServer())
      .post('/graphql')
      .set('Cookie', cookie)
      .send({ query, variables });
  }

  async function auditCount(): Promise<number> {
    return auditEventRepository.count({
      where: { tenantId: BOOTSTRAP_TENANT_ID },
    });
  }

  async function saveCustomer(label: string): Promise<CustomerEntity> {
    return customerRepository.save(
      customerRepository.create({
        tenantId: BOOTSTRAP_TENANT_ID,
        email: `malformed-${label}-${runId}@example.com`,
        fullName: `Malformed ${label} ${runId}`,
        notes: null,
        phone: '555-0100',
      }),
    );
  }

  async function saveProperty(owner: CustomerEntity): Promise<PropertyEntity> {
    return propertyRepository.save(
      propertyRepository.create({
        customerId: owner.id,
        tenantId: BOOTSTRAP_TENANT_ID,
        accessNotes: null,
        addressLine1: `${runId} Main St`,
        addressLine2: null,
        city: 'City',
        label: 'Home',
        postalCode: '00000',
        region: 'Region',
      }),
    );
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
    auditEventRepository = moduleFixture.get(
      getRepositoryToken(AuditEventEntity),
    );
    customerRepository = moduleFixture.get(getRepositoryToken(CustomerEntity));
    propertyRepository = moduleFixture.get(getRepositoryToken(PropertyEntity));
    bookingRepository = moduleFixture.get(getRepositoryToken(BookingEntity));
    const servicesService = moduleFixture.get(ServicesService);
    const pricingRulesService = moduleFixture.get(PricingRulesService);

    runId = randomUUID();
    customer1 = await saveCustomer('one');
    customer2 = await saveCustomer('two');
    property1 = await saveProperty(customer1);
    await saveProperty(customer2);
    service = await servicesService.createService({
      actorId: 'e2e',
      tenantId: BOOTSTRAP_TENANT_ID,
      durationMinutes: 60,
      name: `Malformed IDs service ${runId}`,
    });
    await pricingRulesService.createPricingRule({
      actorId: 'e2e',
      serviceId: service.id,
      tenantId: BOOTSTRAP_TENANT_ID,
      priceMinorUnits: 5000,
    });
    const booking = bookingRepository.create({
      customerId: customer1.id,
      propertyId: property1.id,
      serviceId: service.id,
      teamId: null,
      tenantId: BOOTSTRAP_TENANT_ID,
      scheduledAt: new Date('2026-09-01T09:00:00.000Z'),
      status: BookingStatus.PENDING,
    });
    booking.pricingSnapshot = Object.assign(
      new BookingPricingSnapshotEmbeddable(),
      { priceMinorUnits: 5000 },
    );
    await bookingRepository.save(booking);

    const owner = await seedTenantAdmin(
      dataSource,
      Role.TENANT_OWNER,
      BOOTSTRAP_TENANT_ID,
    );
    const login = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation Login($input: LoginInput!) {
          login(loginInput: $input) { success }
        }`,
        variables: {
          input: { email: owner.email, password: owner.password },
        },
      });
    const setCookie = login.headers['set-cookie'] as unknown as
      string[] | undefined;
    if (!setCookie || setCookie.length === 0) {
      throw new Error('Expected a Set-Cookie header on the login response');
    }
    cookie = setCookie[0].split(';')[0];
  });

  afterAll(async () => {
    await app.close();
  });

  // §7.1 item 2.1: a GraphQL mutation ID argument.
  it('answers createProperty with a malformed customerId with the malformed-value error and writes nothing', async () => {
    const propertiesBefore = await propertyRepository.count({
      where: { tenantId: BOOTSTRAP_TENANT_ID },
    });
    const auditBefore = await auditCount();

    const response = await gql(
      `mutation($c: ID!, $i: CreatePropertyInput!) {
        createProperty(customerId: $c, input: $i) { id }
      }`,
      {
        c: BAD,
        i: {
          addressLine1: '1 Malformed St',
          city: 'City',
          label: 'Home',
          postalCode: '00000',
          region: 'Region',
        },
      },
    );

    expectMalformed(response.body.errors as GraphQLErrorShape[] | undefined);
    expect(
      await propertyRepository.count({
        where: { tenantId: BOOTSTRAP_TENANT_ID },
      }),
    ).toBe(propertiesBefore);
    expect(await auditCount()).toBe(auditBefore);
  });

  // #41 plan A3: the two customer figures queries.
  it.each([
    ['customerBalance', 'outstandingMinorUnits'],
    ['customerLoyalty', 'lifetimeSpendMinorUnits'],
  ])(
    'answers %s with a malformed customerId with the malformed-value error',
    async (field, selection) => {
      const response = await gql(
        `query($c: ID!) { ${field}(customerId: $c) { ${selection} } }`,
        { c: BAD },
      );

      expectMalformed(response.body.errors as GraphQLErrorShape[] | undefined);
      expect(response.body.data).toEqual({ [field]: null });
    },
  );

  // §7.1 item 2.2: a GraphQL input-object ID field.
  it('answers createBooking with a malformed customerId field with the malformed-value error and writes nothing', async () => {
    const bookingsBefore = await bookingRepository.count({
      where: { tenantId: BOOTSTRAP_TENANT_ID },
    });
    const auditBefore = await auditCount();

    const response = await gql(
      `mutation($input: CreateBookingInput!) {
        createBooking(createBookingInput: $input) { id }
      }`,
      {
        input: {
          customerId: BAD,
          propertyId: property1.id,
          serviceId: service.id,
          scheduledAt: '2026-09-01T09:00:00.000Z',
        },
      },
    );

    expectMalformed(response.body.errors as GraphQLErrorShape[] | undefined);
    expect(
      await bookingRepository.count({
        where: { tenantId: BOOTSTRAP_TENANT_ID },
      }),
    ).toBe(bookingsBefore);
    expect(await auditCount()).toBe(auditBefore);
  });

  // §7.1 item 2.3: a nestjs-query root filter on id, with eq and with in.
  it('answers a customers filter with id eq a malformed value with the malformed-value error', async () => {
    const response = await gql(
      `query($f: CustomerFilter) { customers(filter: $f) { nodes { id } } }`,
      { f: { id: { eq: BAD } } },
    );

    expectMalformed(response.body.errors as GraphQLErrorShape[] | undefined);
    expect(response.body.data).toBeNull();
  });

  it('answers a customers filter with id in one valid and one malformed value with the malformed-value error, not a partial list', async () => {
    const response = await gql(
      `query($f: CustomerFilter) { customers(filter: $f) { nodes { id } } }`,
      { f: { id: { in: [customer1.id, BAD] } } },
    );

    expectMalformed(response.body.errors as GraphQLErrorShape[] | undefined);
    expect(response.body.data).toBeNull();
  });

  // §7.1 item 2.3 (revision 6) and §4.2 item 3: every other comparison
  // that raises 22P02. Characterization: the mapping already answers them;
  // breaks b1 and b5 pin them.
  it.each([
    ['neq', () => ({ neq: BAD })],
    ['notIn', () => ({ notIn: [customer1.id, BAD] })],
    ['gt', () => ({ gt: BAD })],
    ['gte', () => ({ gte: BAD })],
    ['lt', () => ({ lt: BAD })],
    ['lte', () => ({ lte: BAD })],
  ])(
    'answers a customers filter with id %s a malformed value with the malformed-value error',
    async (_comparison, comparison) => {
      const response = await gql(
        `query($f: CustomerFilter) { customers(filter: $f) { nodes { id } } }`,
        { f: { id: comparison() } },
      );

      expectMalformed(response.body.errors as GraphQLErrorShape[] | undefined);
      expect(response.body.data).toBeNull();
    },
  );

  // §7.1 item 2.4: a relation connection's filter, through two parents.
  it('answers a malformed properties filter under two customer parents with only malformed-value errors', async () => {
    const response = await gql(
      `query($f: CustomerFilter, $pf: PropertyFilter) {
        customers(filter: $f) {
          nodes { id properties(filter: $pf) { nodes { id } } }
        }
      }`,
      {
        f: { id: { in: [customer1.id, customer2.id] } },
        pf: { id: { eq: BAD } },
      },
    );

    const errors = response.body.errors as GraphQLErrorShape[] | undefined;
    expectMalformed(errors);
    for (const error of errors!) {
      expect(error.extensions?.code).not.toBe('INTERNAL_SERVER_ERROR');
    }
    expect(response.body.data).toBeNull();
  });

  // §7.1 item 2.5: REST path parameter and REST body ID field.
  it('answers GET /bookings/:id with a malformed id with 400 and the fixed body', async () => {
    const response = await request(app.getHttpServer())
      .get(`/bookings/${BAD}`)
      .set('Cookie', cookie);

    expect(response.status).toBe(400);
    expect(response.body).toEqual(MALFORMED_BODY);
  });

  it('answers POST /bookings with a malformed customerId with 400 and the fixed body, and writes nothing', async () => {
    const bookingsBefore = await bookingRepository.count({
      where: { tenantId: BOOTSTRAP_TENANT_ID },
    });

    const response = await request(app.getHttpServer())
      .post('/bookings')
      .set('Cookie', cookie)
      .send({
        customerId: BAD,
        propertyId: property1.id,
        serviceId: service.id,
        scheduledAt: '2026-09-01T09:00:00.000Z',
      });

    expect(response.status).toBe(400);
    expect(response.body).toEqual(MALFORMED_BODY);
    expect(
      await bookingRepository.count({
        where: { tenantId: BOOTSTRAP_TENANT_ID },
      }),
    ).toBe(bookingsBefore);
  });

  // §7.1 item 5 and §4.3 invariant 8 (revision 6): one server-side warning
  // per failed statement, naming the request kind and the handler, never
  // the submitted value or Postgres's text.
  describe('server-side diagnostics (§4.3 invariant 8)', () => {
    let warn: jest.SpyInstance;

    // The interceptor's warnings: they name the SQLSTATE.
    function diagnostics(): string[] {
      return warn.mock.calls
        .map(([message]) => String(message))
        .filter((message) => message.includes('22P02'));
    }

    function expectValueFree(logged: string[]): void {
      for (const message of logged) {
        expect(message).toContain('string_to_uuid');
        expect(message).not.toContain(BAD);
        expect(message).not.toContain('invalid input syntax');
      }
    }

    beforeEach(() => {
      warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
    });

    afterEach(() => warn.mockRestore());

    it('writes one warning for a REST request, naming http and the controller method', async () => {
      await request(app.getHttpServer())
        .get(`/bookings/${BAD}`)
        .set('Cookie', cookie)
        .expect(400);

      const logged = diagnostics();
      expect(logged).toHaveLength(1);
      expect(logged[0]).toContain(' in http BookingController.findOne;');
      expectValueFree(logged);
    });

    it('writes one warning for a root GraphQL filter, naming graphql and the resolver method', async () => {
      await gql(
        `query($f: CustomerFilter) { customers(filter: $f) { nodes { id } } }`,
        { f: { id: { eq: BAD } } },
      );

      const logged = diagnostics();
      expect(logged).toHaveLength(1);
      expect(logged[0]).toContain(
        ' in graphql CustomerReadResolver.queryMany;',
      );
      expectValueFree(logged);
    });

    it('writes one warning for a relation filter under two parents (one failed statement)', async () => {
      await gql(
        `query($f: CustomerFilter, $pf: PropertyFilter) {
          customers(filter: $f) {
            nodes { id properties(filter: $pf) { nodes { id } } }
          }
        }`,
        {
          f: { id: { in: [customer1.id, customer2.id] } },
          pf: { id: { eq: BAD } },
        },
      );

      const logged = diagnostics();
      expect(logged).toHaveLength(1);
      expect(logged[0]).toContain(
        ' in graphql CustomerReadResolver.queryProperties;',
      );
      expectValueFree(logged);
    });
  });

  // #40 plan A3 (Laundry Promotions spec §4.9 "A malformed id follows #272
  // §4"): every id argument and input id of the ten promotion operations
  // answers with the fixed malformed-value error and writes nothing. Its own
  // test tenant (removed in afterAll), so the bootstrap tenant gains no
  // laundry or promotion rows. Holds the laundry advisory lock: it writes a
  // laundry order.
  describe('promotions (#40 A3)', () => {
    let laundryLock: LaundryDbTestLock;
    let tenantId: string;
    let ownerCookie: string;
    let orderId: string;
    let promotionId: string;

    function asOwner(
      query: string,
      variables: Record<string, unknown> = {},
    ): Promise<request.Response> {
      return request(app.getHttpServer())
        .post('/graphql')
        .set('Cookie', ownerCookie)
        .send({ query, variables });
    }

    async function promotionWrites(): Promise<{
      applied: number;
      audit: number;
      promotions: number;
      updatedAt: number;
    }> {
      const promotion = await dataSource
        .getRepository(PromotionEntity)
        .findOneByOrFail({ id: promotionId, tenantId });
      return {
        applied: await dataSource
          .getRepository(AppliedPromotionEntity)
          .countBy({ tenantId }),
        audit: await auditEventRepository.countBy({ tenantId }),
        promotions: await dataSource
          .getRepository(PromotionEntity)
          .countBy({ tenantId }),
        updatedAt: promotion.updatedAt.getTime(),
      };
    }

    beforeAll(async () => {
      laundryLock = await acquireLaundryDbTestLock(dataSource);
      tenantId = await createTestTenant(dataSource);
      const owner = await seedTenantAdmin(
        dataSource,
        Role.TENANT_OWNER,
        tenantId,
      );
      const login = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: `mutation L($i: LoginInput!) { login(loginInput: $i) { success } }`,
          variables: { i: { email: owner.email, password: owner.password } },
        });
      const setCookie = login.headers['set-cookie'] as unknown as
        string[] | undefined;
      if (!setCookie?.length) {
        throw new Error('Expected a Set-Cookie header on the login response');
      }
      ownerCookie = setCookie[0].split(';')[0];

      const customer = await customerRepository.save(
        customerRepository.create({
          tenantId,
          email: `malformed-promo-${runId}@example.com`,
          fullName: `Malformed Promo ${runId}`,
          notes: null,
          phone: '555-0100',
        }),
      );
      // A real order, so apply reaches the promotion lookup (the order is
      // locked first, §4.7).
      const orders = dataSource.getRepository(LaundryOrderEntity);
      orderId = (
        await orders.save(
          orders.create({
            customerId: customer.id,
            tenantId,
            fulfillmentType: LaundryFulfillmentType.PICKUP,
            intakeMethod: LaundryIntakeMethod.DROP_OFF,
            status: LaundryOrderStatus.RECEIVED,
            totalMinorUnits: null,
            weightGrams: null,
          }),
        )
      ).id;
      const created = await asOwner(
        `mutation($i: CreatePromotionInput!) { createPromotion(input: $i) { id } }`,
        {
          i: {
            discountType: 'PERCENTAGE',
            discountValue: 1000,
            name: `Malformed promo ${runId}`,
            startsAt: '2020-01-01T00:00:00.000Z',
          },
        },
      );
      expect(created.body.errors).toBeUndefined();
      promotionId = created.body.data.createPromotion.id as string;
    }, 30_000);

    afterAll(async () => {
      try {
        await removeTestTenants(dataSource, [tenantId]);
      } finally {
        await laundryLock?.release();
      }
    });

    it.each<[string, string, () => Record<string, unknown>]>([
      [
        'promotion(id)',
        `query($id: ID!) { promotion(id: $id) { id } }`,
        () => ({ id: BAD }),
      ],
      [
        'promotions(filter: { id: { eq } })',
        `query($f: PromotionFilter) { promotions(filter: $f) { nodes { id } } }`,
        () => ({ f: { id: { eq: BAD } } }),
      ],
      [
        'laundryOrderAppliedPromotion(laundryOrderId)',
        `query($id: ID!) { laundryOrderAppliedPromotion(laundryOrderId: $id) { id } }`,
        () => ({ id: BAD }),
      ],
      [
        'selectablePromotionsForLaundryOrder(laundryOrderId)',
        `query($id: ID!) { selectablePromotionsForLaundryOrder(laundryOrderId: $id) { id } }`,
        () => ({ id: BAD }),
      ],
    ])(
      'answers %s with a malformed id with the malformed-value error',
      async (_name, query, variables) => {
        const response = await asOwner(query, variables());
        expectMalformed(
          response.body.errors as GraphQLErrorShape[] | undefined,
        );
      },
    );

    it.each<[string, string, () => Record<string, unknown>]>([
      [
        'createPromotion(input.serviceId)',
        `mutation($i: CreatePromotionInput!) { createPromotion(input: $i) { id } }`,
        () => ({
          i: {
            serviceId: BAD,
            discountType: 'PERCENTAGE',
            discountValue: 1000,
            name: `Malformed service ${runId}`,
            startsAt: '2020-01-01T00:00:00.000Z',
          },
        }),
      ],
      [
        'updatePromotion(id)',
        `mutation($id: ID!, $i: UpdatePromotionInput!) { updatePromotion(id: $id, input: $i) { id } }`,
        () => ({ i: { name: 'Renamed' }, id: BAD }),
      ],
      [
        'updatePromotion(input.serviceId)',
        `mutation($id: ID!, $i: UpdatePromotionInput!) { updatePromotion(id: $id, input: $i) { id } }`,
        () => ({ i: { serviceId: BAD }, id: promotionId }),
      ],
      [
        'deactivatePromotion(id)',
        `mutation($id: ID!) { deactivatePromotion(id: $id) { id } }`,
        () => ({ id: BAD }),
      ],
      [
        'reactivatePromotion(id)',
        `mutation($id: ID!) { reactivatePromotion(id: $id) { id } }`,
        () => ({ id: BAD }),
      ],
      [
        'applyPromotionToLaundryOrder(input.laundryOrderId)',
        `mutation($i: ApplyPromotionToLaundryOrderInput!) { applyPromotionToLaundryOrder(input: $i) { id } }`,
        () => ({ i: { code: 'ANY-CODE', laundryOrderId: BAD } }),
      ],
      [
        'applyPromotionToLaundryOrder(input.promotionId)',
        `mutation($i: ApplyPromotionToLaundryOrderInput!) { applyPromotionToLaundryOrder(input: $i) { id } }`,
        () => ({ i: { laundryOrderId: orderId, promotionId: BAD } }),
      ],
      [
        'removePromotionFromLaundryOrder(laundryOrderId)',
        `mutation($id: ID!) { removePromotionFromLaundryOrder(laundryOrderId: $id) { id } }`,
        () => ({ id: BAD }),
      ],
    ])(
      'answers %s with a malformed id with the malformed-value error and writes nothing',
      async (_name, query, variables) => {
        const before = await promotionWrites();
        const response = await asOwner(query, variables());
        expectMalformed(
          response.body.errors as GraphQLErrorShape[] | undefined,
        );
        expect(await promotionWrites()).toEqual(before);
      },
    );
  });

  // Controls (§7.1 item 3), characterization: today's answers, unchanged.
  describe('controls', () => {
    it('answers a well-formed UUID that matches no customer with null and no errors', async () => {
      const response = await gql(
        `query($id: ID!) { customer(id: $id) { id } }`,
        {
          id: randomUUID(),
        },
      );

      expect(response.body.errors).toBeUndefined();
      expect(response.body.data.customer).toBeNull();
    });

    it('answers GET /bookings/:id with a well-formed UUID that matches no booking with 404', async () => {
      await request(app.getHttpServer())
        .get(`/bookings/${randomUUID()}`)
        .set('Cookie', cookie)
        .expect(404);
    });

    it('keeps the duplicate-email mapping (23505) as Email is already in use', async () => {
      const mutation = `mutation($i: CreateCustomerInput!) {
        createCustomer(input: $i) { id }
      }`;
      const input = {
        email: `malformed-duplicate-${runId}@example.com`,
        fullName: 'Duplicate Email',
        phone: '555-0101',
      };

      const first = await gql(mutation, { i: input });
      expect(first.body.errors).toBeUndefined();

      const second = await gql(mutation, { i: input });
      expect(second.body.errors).toHaveLength(1);
      expect(second.body.errors[0].message).toBe('Email is already in use');
    });

    it('keeps today’s INTERNAL_SERVER_ERROR for a like comparison on id (§4.2 item 5)', async () => {
      const response = await gql(
        `query($f: CustomerFilter) { customers(filter: $f) { nodes { id } } }`,
        { f: { id: { like: '%a%' } } },
      );

      expect(response.body.errors).toBeDefined();
      expect(response.body.errors[0].extensions.code).toBe(
        'INTERNAL_SERVER_ERROR',
      );
    });
  });
});
