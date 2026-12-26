import { INestApplication } from '@nestjs/common';
import { GraphQLSchemaHost } from '@nestjs/graphql';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import {
  GraphQLEnumType,
  GraphQLInputObjectType,
  GraphQLObjectType,
} from 'graphql';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AppliedPromotionEntity } from '../src/modules/promotions/infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../src/modules/promotions/infrastructure/persistence/promotion.entity';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import {
  APPLIED_PROMOTION,
  APPLY_PROMOTION,
  CREATE_PROMOTION,
  dataOf,
  DEACTIVATE_PROMOTION,
  errorOf,
  gql,
  LONG_AGO,
  pricedOrder,
  PROMOTION,
  PromotionTenant,
  PROMOTIONS,
  REACTIVATE_PROMOTION,
  REMOVE_PROMOTION,
  SELECTABLE_PROMOTIONS,
  setUpPromotionTenant,
  UPDATE_PROMOTION,
} from './helpers/promotion-tenant';
import { removeTestTenants } from './helpers/seed-tenant-admin';

// A2 (#40 plan Task 9; Laundry Promotions spec §4.6 notes, §4.9): another
// tenant's promotion or order behaves exactly as a missing one, and another
// tenant's applications never change a count. Plus the schema half of A4:
// no promotion type, filter, sort or input exposes `tenantId`.
//
// Two fresh test tenants, A (the victim, with a promotion applied to one of
// its orders) and B (the caller); `afterAll` removes both. Holds the laundry
// advisory lock: it writes laundry orders (no invoices).

interface PromotionNode {
  id: string;
  redemptionCount: number;
}

describe('Promotions tenant isolation (e2e; A2)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let laundryLock: LaundryDbTestLock;
  let a: PromotionTenant;
  let b: PromotionTenant;
  const run = randomUUID().slice(0, 8).toUpperCase();
  const sharedCode = `SHARED-${run}`;

  // A's rows.
  let codeless: PromotionNode;
  let coded: PromotionNode;
  let appliedOrderId: string;
  let appliedId: string;
  let freeOrderId: string;

  // B's rows.
  let bOrderId: string;
  let bCoded: PromotionNode;

  function asB(
    query: string,
    variables: Record<string, unknown> = {},
  ): Promise<request.Response> {
    return gql(app, b.cookies[Role.TENANT_OWNER], query, variables);
  }

  async function create(
    tenant: PromotionTenant,
    fields: Record<string, unknown> = {},
  ): Promise<PromotionNode> {
    return dataOf<{ createPromotion: PromotionNode }>(
      await gql(app, tenant.cookies[Role.TENANT_OWNER], CREATE_PROMOTION, {
        i: {
          discountType: 'PERCENTAGE',
          discountValue: 1000,
          name: `Isolation ${run}`,
          startsAt: LONG_AGO,
          ...fields,
        },
      }),
    ).createPromotion;
  }

  // Every promotion row, applied row and audit event of A.
  async function snapshotA(): Promise<string> {
    const promotions = await dataSource
      .getRepository(PromotionEntity)
      .find({ order: { id: 'ASC' }, where: { tenantId: a.tenantId } });
    const applied = await dataSource
      .getRepository(AppliedPromotionEntity)
      .find({ order: { id: 'ASC' }, where: { tenantId: a.tenantId } });
    const audit = await dataSource
      .getRepository(AuditEventEntity)
      .countBy({ tenantId: a.tenantId });
    return JSON.stringify({ applied, audit, promotions });
  }

  // `foreign` and a never-existed id give the same answer, and A is unchanged.
  async function sameAsMissing(
    callWith: (id: string) => Promise<request.Response>,
    foreign: string,
  ): Promise<{
    code?: string;
    data: unknown;
    reason?: string;
    status?: number;
  }> {
    const before = await snapshotA();
    const outcome = (response: request.Response) => {
      const errors = response.body.errors as
        | {
            extensions?: {
              code?: string;
              originalError?: { reason?: string };
              status?: number;
            };
            message: string;
          }[]
        | undefined;
      return errors
        ? {
            code: errors[0].extensions?.code,
            data: null,
            reason: errors[0].extensions?.originalError?.reason,
            status: errors[0].extensions?.status,
          }
        : { data: response.body.data as unknown };
    };
    const actual = outcome(await callWith(foreign));
    const control = outcome(await callWith(randomUUID()));
    expect(actual).toEqual(control);
    expect(await snapshotA()).toBe(before);
    return actual;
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
    a = await setUpPromotionTenant(app, dataSource, `${run}-A`);
    b = await setUpPromotionTenant(app, dataSource, `${run}-B`);

    codeless = await create(a);
    coded = await create(a, { code: sharedCode });
    appliedOrderId = await pricedOrder(app, a);
    appliedId = dataOf<{ applyPromotionToLaundryOrder: { id: string } }>(
      await gql(app, a.cookies[Role.TENANT_OWNER], APPLY_PROMOTION, {
        i: { code: sharedCode, laundryOrderId: appliedOrderId },
      }),
    ).applyPromotionToLaundryOrder.id;
    freeOrderId = await pricedOrder(app, a);

    bOrderId = await pricedOrder(app, b);
    bCoded = await create(b, { code: sharedCode });
  }, 120_000);

  afterAll(async () => {
    try {
      const tenants = [a?.tenantId, b?.tenantId].filter(
        (id): id is string => id !== undefined,
      );
      await removeTestTenants(dataSource, tenants);
    } finally {
      await laundryLock?.release();
      await app?.close();
    }
  });

  it("reads: another tenant's promotion or order reads as null, and lists exclude its rows", async () => {
    expect(
      await sameAsMissing((id) => asB(PROMOTION, { id }), coded.id),
    ).toEqual({ data: { promotion: null } });
    expect(
      await sameAsMissing(
        (id) => asB(APPLIED_PROMOTION, { id }),
        appliedOrderId,
      ),
    ).toEqual({ data: { laundryOrderAppliedPromotion: null } });
    expect(
      await sameAsMissing(
        (id) => asB(SELECTABLE_PROMOTIONS, { id }),
        freeOrderId,
      ),
    ).toEqual({ data: { selectablePromotionsForLaundryOrder: null } });

    const filtered = dataOf<{
      promotions: { nodes: { id: string }[]; totalCount: number };
    }>(
      await asB(PROMOTIONS, { f: { id: { in: [codeless.id, coded.id] } } }),
    ).promotions;
    expect(filtered).toEqual({ nodes: [], totalCount: 0 });
    const all = dataOf<{
      promotions: { nodes: { id: string }[]; totalCount: number };
    }>(await asB(PROMOTIONS, { p: { limit: 100 } })).promotions;
    expect(all.nodes.map((node) => node.id)).toEqual([bCoded.id]);
    expect(all.totalCount).toBe(1);

    // B's selection list for its own order never offers A's code-less
    // promotion.
    const selectable = dataOf<{
      selectablePromotionsForLaundryOrder: { id: string }[];
    }>(
      await asB(SELECTABLE_PROMOTIONS, { id: bOrderId }),
    ).selectablePromotionsForLaundryOrder;
    expect(selectable).toEqual([]);
  });

  it("management: another tenant's promotion is not found, and its service is PROMOTION_SERVICE_UNKNOWN", async () => {
    for (const [query, variables] of [
      [UPDATE_PROMOTION, (id: string) => ({ i: { name: 'Taken over' }, id })],
      [DEACTIVATE_PROMOTION, (id: string) => ({ id })],
      [REACTIVATE_PROMOTION, (id: string) => ({ id })],
    ] as const) {
      expect(
        await sameAsMissing((id) => asB(query, variables(id)), coded.id),
      ).toMatchObject({ status: 404 });
    }
    expect(
      await sameAsMissing(
        (serviceId) =>
          asB(CREATE_PROMOTION, {
            i: {
              serviceId,
              discountType: 'PERCENTAGE',
              discountValue: 1000,
              name: `Foreign service ${run}`,
              startsAt: LONG_AGO,
            },
          }),
        a.serviceId,
      ),
    ).toMatchObject({
      code: 'BAD_REQUEST',
      reason: 'PROMOTION_SERVICE_UNKNOWN',
    });
  });

  it("apply and remove: another tenant's order or selected promotion is not found; its code is unknown", async () => {
    expect(
      await sameAsMissing(
        (laundryOrderId) =>
          asB(APPLY_PROMOTION, {
            i: { laundryOrderId, promotionId: bCoded.id },
          }),
        freeOrderId,
      ),
    ).toMatchObject({ status: 404 });
    expect(
      await sameAsMissing(
        (promotionId) =>
          asB(APPLY_PROMOTION, {
            i: { laundryOrderId: bOrderId, promotionId },
          }),
        codeless.id,
      ),
    ).toMatchObject({ status: 404 });
    expect(
      await sameAsMissing(
        (laundryOrderId) => asB(REMOVE_PROMOTION, { id: laundryOrderId }),
        appliedOrderId,
      ),
    ).toMatchObject({ status: 404 });

    // A code that exists only in A (B's shared code is B's own promotion).
    const onlyInA = await create(a, { code: `ONLY-${run}` });
    const before = await snapshotA();
    const error = errorOf(
      await asB(APPLY_PROMOTION, {
        i: { code: `ONLY-${run}`, laundryOrderId: bOrderId },
      }),
    );
    expect(error.extensions?.originalError?.reason).toBe(
      'PROMOTION_CODE_UNKNOWN',
    );
    expect(await snapshotA()).toBe(before);
    expect(onlyInA.redemptionCount).toBe(0);
  });

  it("another tenant's applications never change a count: the same code applies B's own promotion", async () => {
    const before = await snapshotA();
    const applied = dataOf<{
      applyPromotionToLaundryOrder: { id: string; promotionId: string };
    }>(
      await asB(APPLY_PROMOTION, {
        i: { code: sharedCode.toLowerCase(), laundryOrderId: bOrderId },
      }),
    ).applyPromotionToLaundryOrder;
    expect(applied.promotionId).toBe(bCoded.id);
    dataOf(await asB(REMOVE_PROMOTION, { id: bOrderId }));
    expect(await snapshotA()).toBe(before);

    const inA = await dataSource
      .getRepository(PromotionEntity)
      .findOneByOrFail({ id: coded.id });
    expect(inA.redemptionCount).toBe(1);
    expect(
      await dataSource
        .getRepository(AppliedPromotionEntity)
        .findOneByOrFail({ id: appliedId }),
    ).toMatchObject({ removedAt: null, tenantId: a.tenantId });
  });

  // A4 (schema half): spec §4.9 "never expose tenantId in GraphQL".
  it('no promotion type, filter, sort or input exposes tenantId', () => {
    const schema = app.get(GraphQLSchemaHost).schema;
    const checked: string[] = [];
    for (const type of Object.values(schema.getTypeMap())) {
      if (!/Promotion/.test(type.name) || type.name.startsWith('__')) continue;
      checked.push(type.name);
      if (
        type instanceof GraphQLObjectType ||
        type instanceof GraphQLInputObjectType
      ) {
        expect({
          fields: Object.keys(type.getFields()).filter((f) =>
            /tenant/i.test(f),
          ),
          type: type.name,
        }).toEqual({ fields: [], type: type.name });
      }
      if (type instanceof GraphQLEnumType) {
        expect(type.getValues().map((v) => v.name)).not.toContain('tenantId');
      }
    }
    expect(checked).toEqual(
      expect.arrayContaining([
        'Promotion',
        'PromotionFilter',
        'PromotionSort',
        'PromotionSortFields',
        'AppliedPromotion',
        'CreatePromotionInput',
        'UpdatePromotionInput',
        'ApplyPromotionToLaundryOrderInput',
      ]),
    );
  });
});
