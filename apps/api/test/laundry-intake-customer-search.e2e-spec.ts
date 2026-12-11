import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, In } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { Role } from '../src/platform/auth/domain/role';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import { withCapturedSql } from './helpers/capture-sql';
import {
  createTestTenant,
  removeTestTenants,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';

// Characterization (#160): pins the existing reads and writes the laundry
// intake modal relies on, as a SCHEDULER: the one intake role that cannot
// create customers (its createCustomer FORBIDDEN is pinned in
// customers-properties.e2e-spec.ts). No API code changes in #160. As in
// laundry-order-list-filters.e2e-spec.ts, rows stay in the shared bootstrap
// tenant and every name carries a per-run tag.
describe('laundry intake customer search (e2e)', () => {
  let app: INestApplication<App>;
  let ownerCookie: string;
  let schedulerCookie: string;
  let tag: string;
  let dataSource: DataSource;
  const tenantIds: string[] = [];
  const customerIds = { anaFirst: '', anaSecond: '' };

  const SEARCH = `query($f: CustomerFilter, $p: OffsetPaging, $s: [CustomerSort!]) {
    customers(filter: $f, paging: $p, sorting: $s) {
      totalCount
      nodes { id fullName email phone }
    }
  }`;

  function gql(cookie: string, query: string, variables?: object) {
    return request(app.getHttpServer())
      .post('/graphql')
      .set('Cookie', cookie)
      .send({ query, variables });
  }

  async function login(email: string, password: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: `mutation L($i: LoginInput!) { login(loginInput: $i) { success } }`,
        variables: { i: { email, password } },
      });
    return (res.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
  }

  async function customer(
    name: string,
    slug: string,
    phone: string,
  ): Promise<string> {
    const res = await gql(
      ownerCookie,
      `mutation($i: CreateCustomerInput!){ createCustomer(input:$i){ id } }`,
      {
        i: {
          email: `${slug}-${tag}@example.com`,
          fullName: `${name} ${tag}`,
          phone,
        },
      },
    );
    expect(res.body.errors).toBeUndefined();
    return res.body.data.createCustomer.id;
  }

  // The modal's variables (apps/web/lib/use-laundry-customer-search.ts).
  function searchVariables(text: string, limit = 20) {
    return {
      f: { fullName: { iLike: `%${text}%` } },
      p: { limit },
      s: [
        { direction: 'ASC', field: 'fullName' },
        { direction: 'ASC', field: 'id' },
      ],
    };
  }

  // §9.5.2 contains read: or over fullName, phone and email.
  function escapeLike(text: string): string {
    return text.replace(/[\\%_]/g, '\\$&');
  }

  function containsVariables(text: string) {
    const pattern = { iLike: `%${escapeLike(text)}%` };
    return {
      f: {
        or: [{ fullName: pattern }, { phone: pattern }, { email: pattern }],
      },
      p: { limit: 20 },
      s: [
        { direction: 'ASC', field: 'fullName' },
        { direction: 'ASC', field: 'id' },
      ],
    };
  }

  // §9.5.3 exact read: the escaped text with no wildcards, limit 1.
  function exactVariables(text: string) {
    return {
      f: { email: { iLike: escapeLike(text) } },
      p: { limit: 1 },
    };
  }

  async function containsIds(
    cookie: string,
    text: string,
  ): Promise<{ ids: string[]; totalCount: number }> {
    const res = await gql(cookie, SEARCH, containsVariables(text));
    expect(res.body.errors).toBeUndefined();
    const { nodes, totalCount } = res.body.data.customers as {
      nodes: { id: string }[];
      totalCount: number;
    };
    return { ids: nodes.map((node) => node.id), totalCount };
  }

  async function searchIds(text: string): Promise<string[]> {
    const res = await gql(schedulerCookie, SEARCH, searchVariables(text));
    expect(res.body.errors).toBeUndefined();
    return res.body.data.customers.nodes
      .map((node: { id: string }) => node.id)
      .sort();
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
    const owner = await seedTenantAdmin(
      dataSource,
      Role.TENANT_OWNER,
      BOOTSTRAP_TENANT_ID,
    );
    const scheduler = await seedTenantAdmin(
      dataSource,
      Role.SCHEDULER,
      BOOTSTRAP_TENANT_ID,
    );
    ownerCookie = await login(owner.email, owner.password);
    schedulerCookie = await login(scheduler.email, scheduler.password);
    tag = `${scheduler.id.slice(0, 8)}${Date.now()}`;

    customerIds.anaFirst = await customer(
      'Ana Reyes',
      'ana-first',
      `555-${tag}-01`,
    );
    customerIds.anaSecond = await customer(
      'Ana Reyes',
      'ana-second',
      `555-${tag}-02`,
    );
    await customer('Ben Cruz', 'ben', `555-${tag}-03`);
  });

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, tenantIds);
    } finally {
      await app.close();
    }
  });

  it('finds customers by name for a SCHEDULER, with phone and email to tell namesakes apart', async () => {
    const res = await gql(
      schedulerCookie,
      SEARCH,
      searchVariables(`ana reyes ${tag}`),
    );
    expect(res.body.errors).toBeUndefined();
    const { nodes, totalCount } = res.body.data.customers as {
      nodes: { id: string; email: string; phone: string }[];
      totalCount: number;
    };
    expect(totalCount).toBe(2);
    expect(nodes.map((node: { id: string }) => node.id).sort()).toEqual(
      [customerIds.anaFirst, customerIds.anaSecond].sort(),
    );
    expect(nodes.map((node: { phone: string }) => node.phone).sort()).toEqual([
      `555-${tag}-01`,
      `555-${tag}-02`,
    ]);
    expect(
      new Set(nodes.map((node: { email: string }) => node.email)).size,
    ).toBe(2);
  });

  it('matches a mixed-case fragment from inside the name', async () => {
    // "eYeS <TAG>" starts mid-word and flips the case of the stored name.
    expect(await searchIds(`eYeS ${tag.toUpperCase()}`)).toEqual(
      [customerIds.anaFirst, customerIds.anaSecond].sort(),
    );
  });

  it('applies the page limit on the server while totalCount still counts every match', async () => {
    const res = await gql(
      schedulerCookie,
      SEARCH,
      searchVariables(`ana reyes ${tag}`, 1),
    );
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.customers.nodes).toHaveLength(1);
    expect(res.body.data.customers.totalCount).toBe(2);
  });

  it('lets a SCHEDULER receive an order for a customer found by search', async () => {
    const received = await gql(
      schedulerCookie,
      `mutation($i: ReceiveLaundryOrderInput!){ receiveLaundryOrder(input:$i){ id } }`,
      {
        i: {
          customerId: customerIds.anaSecond,
          fulfillmentType: 'DELIVERY',
          // Amendment #42 §10: a `DELIVERY` intake books its return trip.
          returnDelivery: {
            address: {
              addressLabel: 'Home',
              addressLine1: '1 Laundry Lane',
              city: 'Makati',
              postalCode: '1200',
              region: 'Metro Manila',
            },
            feeMinorUnits: 0,
          },
        },
      },
    );
    expect(received.body.errors).toBeUndefined();
    const id = received.body.data.receiveLaundryOrder.id;
    const read = await gql(
      schedulerCookie,
      `query($id: ID!){ laundryOrder(id:$id){ id status fulfillmentType customer { id } } }`,
      { id },
    );
    expect(read.body.errors).toBeUndefined();
    expect(read.body.data.laundryOrder).toEqual({
      id,
      customer: { id: customerIds.anaSecond },
      fulfillmentType: 'DELIVERY',
      status: 'RECEIVED',
    });
  });

  // #182: email and phone are filterable on the root customers connection.
  it('matches a name, a stored phone and an email fragment, ignoring case', async () => {
    for (const text of [
      `ANA REYES ${tag}`.toUpperCase(),
      `${tag}-01`,
      `ANA-FIRST-${tag}`.toUpperCase(),
    ]) {
      const { ids } = await containsIds(schedulerCookie, text);
      expect(ids).toContain(customerIds.anaFirst);
    }
  });

  it('matches %, _ and \\ literally', async () => {
    const percent = await customer('50% Off', 'percent', `555-${tag}-04`);
    const backslash = await customer('A\\B', 'backslash', `555-${tag}-05`);
    expect((await containsIds(schedulerCookie, `50% Off ${tag}`)).ids).toEqual([
      percent,
    ]);
    expect((await containsIds(schedulerCookie, `A\\B ${tag}`)).ids).toEqual([
      backslash,
    ]);
    expect(await containsIds(schedulerCookie, `5_% Off ${tag}`)).toEqual({
      ids: [],
      totalCount: 0,
    });
    expect(await containsIds(schedulerCookie, `A%B ${tag}`)).toEqual({
      ids: [],
      totalCount: 0,
    });
  });

  it('exact email pins one customer past more than 20 contains matches', async () => {
    const repository = dataSource.getRepository(CustomerEntity);
    const row = (email: string) => ({
      tenantId: BOOTSTRAP_TENANT_ID,
      email,
      fullName: `Jo Lim ${tag}`,
      notes: null,
      phone: '555-1',
    });
    const namesakes = Array.from({ length: 21 }, (_, index) =>
      row(`a${index + 1}jo-${tag}@example.com`),
    );
    const rows = [...namesakes, row(`jo-${tag}@example.com`)];
    // The rows live in the shared bootstrap tenant: remove exactly these.
    try {
      await repository.insert(rows);
      const target = await repository.findOneByOrFail({
        email: `jo-${tag}@example.com`,
        tenantId: BOOTSTRAP_TENANT_ID,
      });

      const exact = await gql(
        schedulerCookie,
        SEARCH,
        exactVariables(`JO-${tag}@EXAMPLE.COM`),
      );
      expect(exact.body.errors).toBeUndefined();
      expect(
        exact.body.data.customers.nodes.map((n: { id: string }) => n.id),
      ).toEqual([target.id]);

      const contains = await containsIds(
        schedulerCookie,
        `jo-${tag}@example.com`,
      );
      expect(contains.ids).toHaveLength(20);
      expect(contains.totalCount).toBe(22);
    } finally {
      await repository.delete({
        email: In(rows.map((r) => r.email)),
        tenantId: BOOTSTRAP_TENANT_ID,
      });
    }
  });

  // One case per field, so a leak through one does not hide the other.
  it.each(['email', 'phone'] as const)(
    'an or filter on %s never reaches another tenant',
    async (field) => {
      const t2 = await createTestTenant(dataSource);
      tenantIds.push(t2);
      const values = {
        email: `t2-${tag}@example.com`,
        phone: `777-${tag}`,
      };
      await dataSource.getRepository(CustomerEntity).insert({
        tenantId: t2,
        email: values.email,
        fullName: `Other Tenant ${tag}`,
        notes: null,
        phone: values.phone,
      });
      expect(await containsIds(schedulerCookie, values[field])).toEqual({
        ids: [],
        totalCount: 0,
      });
    },
  );

  it('the count runs under the same tenant-scoped filter', async () => {
    const { queries, result } = await withCapturedSql(dataSource, () =>
      containsIds(schedulerCookie, `ana reyes ${tag}`),
    );
    // Two same-tenant customers match: the SQL below is for a non-empty read.
    expect(result.totalCount).toBe(2);
    const customerQueries = queries.filter((query) =>
      query.includes('customer_entity'),
    );
    const count = customerQueries.filter((query) => query.includes('COUNT('));
    const select = customerQueries.filter(
      (query) => !query.includes('COUNT(') && query.includes('SELECT'),
    );
    expect(count).toHaveLength(1);
    expect(select.length).toBeGreaterThanOrEqual(1);
    for (const sql of [count[0], select[0]]) {
      expect(sql).toContain('"tenantId" =');
      expect(sql.match(/ILIKE/g)).toHaveLength(3);
    }
  });

  it('CustomerFilter exposes exactly its allowlist', async () => {
    const res = await gql(
      schedulerCookie,
      `{ __type(name: "CustomerFilter") { inputFields { name } } }`,
    );
    expect(res.body.errors).toBeUndefined();
    expect(
      res.body.data.__type.inputFields
        .map((field: { name: string }) => field.name)
        .sort(),
    ).toEqual(['and', 'createdAt', 'email', 'fullName', 'id', 'or', 'phone']);
  });
});
