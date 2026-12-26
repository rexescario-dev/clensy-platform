import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type { AuditLogger } from '../../../../platform/audit/application/audit-logger.port';
import { AdminScope } from '../../../../platform/auth/domain/admin-scope';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { PromotionsService } from '../../application/services/promotions.service';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import { PromotionStatus } from '../../domain/promotion-status';
import { PromotionEntity } from '../../infrastructure/persistence/promotion.entity';

// Promotion management (spec §4.3, §4.10, §4.11; plan P8). Unit tests
// S1–S4 over a stubbed transaction manager that keeps one promotion row.
// Real Postgres (the partial unique index, the row lock, the CHECKs) is
// covered by the e2e suites (E5, E6, K8–K10).

const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const ACTOR = 'actor-1';
const PROMOTION_ID = 'promotion-1';
const SERVICE_ID = 'service-1';
const INACTIVE_SERVICE_ID = 'service-inactive';
const FOREIGN_SERVICE_ID = 'service-of-tenant-2';
const STARTS_AT = new Date('2027-01-01T00:00:00.000Z');
const ENDS_AT = new Date('2027-02-01T00:00:00.000Z');

const CODE_TAKEN = { code: '23505', constraint: 'uq_promotion_tenant_code' };

function existingRow(
  overrides: Partial<PromotionEntity> = {},
): PromotionEntity {
  return {
    id: PROMOTION_ID,
    serviceId: null,
    tenantId: TENANT,
    code: 'SUMMER10',
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    discountType: PromotionDiscountType.PERCENTAGE,
    discountValue: 1000,
    endsAt: ENDS_AT,
    minOrderAmountMinorUnits: null,
    minWeightGrams: null,
    name: 'Summer',
    perCustomerLimit: null,
    redemptionCount: 0,
    startsAt: STARTS_AT,
    status: PromotionStatus.ACTIVE,
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    usageLimit: null,
    ...overrides,
  } as PromotionEntity;
}

function expectReason(error: unknown, status: number, reason: string): void {
  expect(error).toBeInstanceOf(
    status === 409 ? ConflictException : BadRequestException,
  );
  const response = (
    error as BadRequestException | ConflictException
  ).getResponse() as Record<string, unknown>;
  expect(response).toEqual(
    expect.objectContaining({ reason, statusCode: status }),
  );
  expect((error as ConflictException).getStatus()).toBe(status);
}

interface Harness {
  audit: jest.Mock;
  auditInTransaction: boolean[];
  getServicesByIds: jest.Mock;
  manager: {
    create: jest.Mock;
    findOne: jest.Mock;
    findOneBy: jest.Mock;
    findOneByOrFail: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
  };
  row: () => PromotionEntity | null;
  service: PromotionsService;
}

function harness(initial: PromotionEntity | null = null): Harness {
  let stored: PromotionEntity | null = initial ? { ...initial } : null;
  let inTransaction = false;
  const auditInTransaction: boolean[] = [];

  const matches = (where: { id?: string; tenantId?: string }) =>
    stored !== null &&
    where.id === stored.id &&
    where.tenantId === stored.tenantId;

  const manager = {
    create: jest.fn((_cls: unknown, values: Partial<PromotionEntity>) => ({
      ...values,
    })),
    findOne: jest.fn(
      (_cls: unknown, options: { where: { id: string; tenantId: string } }) =>
        Promise.resolve(matches(options.where) ? { ...stored! } : null),
    ),
    findOneBy: jest.fn(
      (_cls: unknown, where: { id: string; tenantId: string }) =>
        Promise.resolve(matches(where) ? { ...stored! } : null),
    ),
    findOneByOrFail: jest.fn(
      (_cls: unknown, where: { id: string; tenantId: string }) =>
        matches(where)
          ? Promise.resolve({ ...stored! })
          : Promise.reject(new Error('EntityNotFound')),
    ),
    save: jest.fn((entity: Partial<PromotionEntity>) => {
      stored = {
        ...existingRow(),
        ...entity,
        id: PROMOTION_ID,
        redemptionCount: 0,
      };
      return Promise.resolve({ ...stored });
    }),
    update: jest.fn(
      (
        _cls: unknown,
        where: { id: string; tenantId: string },
        values: Partial<PromotionEntity>,
      ) => {
        if (!matches(where)) throw new Error('update missed the row');
        stored = { ...stored!, ...values };
        return Promise.resolve({ affected: 1 });
      },
    ),
  };

  const dataSource = {
    manager,
    transaction: jest.fn(
      async (run: (m: EntityManager) => Promise<unknown>): Promise<unknown> => {
        inTransaction = true;
        try {
          return await run(manager as unknown as EntityManager);
        } finally {
          inTransaction = false;
        }
      },
    ),
  } as unknown as DataSource;

  const services: Record<string, { active: boolean; tenantId: string }> = {
    [SERVICE_ID]: { active: true, tenantId: TENANT },
    [INACTIVE_SERVICE_ID]: { active: false, tenantId: TENANT },
    [FOREIGN_SERVICE_ID]: { active: true, tenantId: OTHER_TENANT },
  };
  const getServicesByIds = jest.fn((ids: string[], tenantId: string | null) =>
    Promise.resolve(
      ids
        .filter((id) => services[id]?.tenantId === tenantId)
        .map((id) => ({ id, ...services[id] })),
    ),
  );

  const audit = jest.fn(() => {
    auditInTransaction.push(inTransaction);
    return Promise.resolve();
  });
  const auditLogger: AuditLogger = { log: audit };

  const service = new PromotionsService(
    dataSource,
    { getServicesByIds } as unknown as ServicesService,
    auditLogger,
  );
  return {
    audit,
    auditInTransaction,
    getServicesByIds,
    manager,
    row: () => stored,
    service,
  };
}

const CREATE = {
  actorId: ACTOR,
  tenantId: TENANT,
  code: 'summer10',
  discountType: PromotionDiscountType.PERCENTAGE,
  discountValue: 1000,
  endsAt: ENDS_AT,
  name: '  Summer  ',
  startsAt: STARTS_AT,
};

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('expected a rejection');
    },
    (error: unknown) => error,
  );
}

describe('PromotionsService — S1 create and update', () => {
  it('creates an ACTIVE promotion with the code trimmed and upper-cased and the name trimmed', async () => {
    const h = harness();

    const created = await h.service.createPromotion({
      ...CREATE,
      code: '  summer-10 ',
    });

    expect(created).toEqual(
      expect.objectContaining({
        id: PROMOTION_ID,
        code: 'SUMMER-10',
        name: 'Summer',
        redemptionCount: 0,
        status: PromotionStatus.ACTIVE,
      }),
    );
    const saved = (h.manager.save.mock.calls as unknown[][])[0][0] as Record<
      string,
      unknown
    >;
    expect(saved).toEqual(
      expect.objectContaining({
        tenantId: TENANT,
        status: PromotionStatus.ACTIVE,
      }),
    );
    expect(saved).not.toHaveProperty('redemptionCount');
  });

  it('create: a code taken in the tenant is a 409 with PROMOTION_CODE_TAKEN, and audits nothing', async () => {
    const h = harness();
    h.manager.save.mockRejectedValueOnce(CODE_TAKEN);

    const error = await rejection(h.service.createPromotion(CREATE));

    expectReason(error, 409, 'PROMOTION_CODE_TAKEN');
    expect(h.audit).not.toHaveBeenCalled();
  });

  it('update: a code taken in the tenant is a 409 with PROMOTION_CODE_TAKEN, and audits nothing', async () => {
    const h = harness(existingRow());
    h.manager.update.mockRejectedValueOnce(CODE_TAKEN);

    const error = await rejection(
      h.service.updatePromotion({
        id: PROMOTION_ID,
        actorId: ACTOR,
        tenantId: TENANT,
        code: 'WINTER',
      }),
    );

    expectReason(error, 409, 'PROMOTION_CODE_TAKEN');
    expect(h.audit).not.toHaveBeenCalled();
  });

  it('rethrows a unique violation of any other constraint unchanged', async () => {
    const h = harness();
    const other = { code: '23505', constraint: 'uq_promotion_id_tenant' };
    h.manager.save.mockRejectedValueOnce(other);

    expect(await rejection(h.service.createPromotion(CREATE))).toBe(other);
  });

  it.each([
    ['missing', 'service-missing'],
    ['another tenant’s', FOREIGN_SERVICE_ID],
  ])(
    'create: a %s serviceId is a 400 with PROMOTION_SERVICE_UNKNOWN, and writes nothing',
    async (_label, serviceId) => {
      const h = harness();

      const error = await rejection(
        h.service.createPromotion({ ...CREATE, serviceId }),
      );

      expectReason(error, 400, 'PROMOTION_SERVICE_UNKNOWN');
      expect(h.getServicesByIds).toHaveBeenCalledWith(
        [serviceId],
        TENANT,
        h.manager,
      );
      expect(h.manager.save).not.toHaveBeenCalled();
      expect(h.audit).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['missing', 'service-missing'],
    ['another tenant’s', FOREIGN_SERVICE_ID],
  ])(
    'update: a %s serviceId is a 400 with PROMOTION_SERVICE_UNKNOWN, and writes nothing',
    async (_label, serviceId) => {
      const h = harness(existingRow());

      const error = await rejection(
        h.service.updatePromotion({
          id: PROMOTION_ID,
          actorId: ACTOR,
          serviceId,
          tenantId: TENANT,
        }),
      );

      expectReason(error, 400, 'PROMOTION_SERVICE_UNKNOWN');
      expect(h.manager.update).not.toHaveBeenCalled();
      expect(h.audit).not.toHaveBeenCalled();
    },
  );

  it('accepts an inactive service of the tenant, on create and on update', async () => {
    const created = harness();
    await expect(
      created.service.createPromotion({
        ...CREATE,
        serviceId: INACTIVE_SERVICE_ID,
      }),
    ).resolves.toEqual(
      expect.objectContaining({ serviceId: INACTIVE_SERVICE_ID }),
    );

    const updated = harness(existingRow());
    await expect(
      updated.service.updatePromotion({
        id: PROMOTION_ID,
        actorId: ACTOR,
        serviceId: INACTIVE_SERVICE_ID,
        tenantId: TENANT,
      }),
    ).resolves.toEqual(
      expect.objectContaining({ serviceId: INACTIVE_SERVICE_ID }),
    );
  });

  it('allows usageLimit and perCustomerLimit below the current redemption count', async () => {
    const h = harness(existingRow({ redemptionCount: 5 }));

    const updated = await h.service.updatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
      perCustomerLimit: 1,
      usageLimit: 2,
    });

    expect(updated).toEqual(
      expect.objectContaining({
        perCustomerLimit: 1,
        redemptionCount: 5,
        usageLimit: 2,
      }),
    );
  });

  it('clears an optional field when the update gives null', async () => {
    const h = harness(existingRow({ usageLimit: 10 }));

    const updated = await h.service.updatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
      code: null,
      endsAt: null,
      usageLimit: null,
    });

    expect(updated).toEqual(
      expect.objectContaining({ code: null, endsAt: null, usageLimit: null }),
    );
  });

  it('create: a field violation is the plain validation 400 (no reason), and nothing is written', async () => {
    const h = harness();

    const error = await rejection(
      h.service.createPromotion({ ...CREATE, code: 'AB', discountValue: 0 }),
    );

    expect(error).toBeInstanceOf(BadRequestException);
    const response = (error as BadRequestException).getResponse() as Record<
      string,
      unknown
    >;
    expect(response).not.toHaveProperty('reason');
    expect(response.message).toEqual([
      'code must be 3-32 characters from A-Z, 0-9, - and _',
      'discountValue must be an integer from 1 to 10000',
    ]);
    expect(h.manager.save).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it('update: validates the merged row, so a startsAt moved past the stored endsAt is refused', async () => {
    const h = harness(existingRow());

    const error = await rejection(
      h.service.updatePromotion({
        id: PROMOTION_ID,
        actorId: ACTOR,
        tenantId: TENANT,
        startsAt: new Date('2027-03-01T00:00:00.000Z'),
      }),
    );

    expect(error).toBeInstanceOf(BadRequestException);
    expect(
      (error as BadRequestException).getResponse() as Record<string, unknown>,
    ).toEqual(
      expect.objectContaining({
        message: ['endsAt must be later than startsAt'],
      }),
    );
    expect(h.manager.update).not.toHaveBeenCalled();
  });

  it('update: validates a value against the stored discount type', async () => {
    const h = harness(existingRow());

    const error = await rejection(
      h.service.updatePromotion({
        id: PROMOTION_ID,
        actorId: ACTOR,
        tenantId: TENANT,
        discountValue: 10_001,
      }),
    );

    expect(error).toBeInstanceOf(BadRequestException);
    expect(h.manager.update).not.toHaveBeenCalled();
  });

  it.each([
    [
      'update',
      (s: PromotionsService, tenantId: string) =>
        s.updatePromotion({
          id: PROMOTION_ID,
          actorId: ACTOR,
          tenantId,
          name: 'X',
        }),
    ],
    [
      'deactivate',
      (s: PromotionsService, tenantId: string) =>
        s.deactivatePromotion({ id: PROMOTION_ID, actorId: ACTOR, tenantId }),
    ],
    [
      'reactivate',
      (s: PromotionsService, tenantId: string) =>
        s.reactivatePromotion({ id: PROMOTION_ID, actorId: ACTOR, tenantId }),
    ],
  ])(
    '%s: another tenant’s promotion is not found, read under the row lock',
    async (_label, run) => {
      const h = harness(existingRow());

      const error = await rejection(run(h.service, OTHER_TENANT));

      expect(error).toBeInstanceOf(NotFoundException);
      expect(h.manager.findOne).toHaveBeenCalledWith(PromotionEntity, {
        lock: { mode: 'pessimistic_write' },
        where: { id: PROMOTION_ID, tenantId: OTHER_TENANT },
      });
      expect(h.manager.update).not.toHaveBeenCalled();
      expect(h.audit).not.toHaveBeenCalled();
    },
  );
});

describe('PromotionsService — S2 management never writes redemptionCount', () => {
  it('update writes only the changed columns and updatedAt, never redemptionCount', async () => {
    const h = harness(existingRow({ redemptionCount: 3 }));

    await h.service.updatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
      discountValue: 1500,
      name: 'Summer',
    });

    expect(h.manager.update).toHaveBeenCalledTimes(1);
    const [, where, values] = h.manager.update.mock.calls[0] as [
      unknown,
      Record<string, unknown>,
      Record<string, unknown>,
    ];
    expect(where).toEqual({ id: PROMOTION_ID, tenantId: TENANT });
    expect(Object.keys(values).sort()).toEqual(['discountValue', 'updatedAt']);
    expect(values).not.toHaveProperty('redemptionCount');
    expect(h.row()?.redemptionCount).toBe(3);
  });

  it.each([
    ['deactivate', PromotionStatus.ACTIVE, PromotionStatus.INACTIVE],
    ['reactivate', PromotionStatus.INACTIVE, PromotionStatus.ACTIVE],
  ] as const)(
    '%s writes only status and updatedAt, never redemptionCount',
    async (verb, from, to) => {
      const h = harness(existingRow({ redemptionCount: 3, status: from }));
      const command = { id: PROMOTION_ID, actorId: ACTOR, tenantId: TENANT };

      await (verb === 'deactivate'
        ? h.service.deactivatePromotion(command)
        : h.service.reactivatePromotion(command));

      const [, , values] = h.manager.update.mock.calls[0] as [
        unknown,
        unknown,
        Record<string, unknown>,
      ];
      expect(Object.keys(values).sort()).toEqual(['status', 'updatedAt']);
      expect(values.status).toBe(to);
    },
  );
});

describe('PromotionsService — S3 audit', () => {
  it('create writes one promotion.created event with the fields after creation, in the transaction', async () => {
    const h = harness();

    await h.service.createPromotion({
      ...CREATE,
      minOrderAmountMinorUnits: 50_000,
      serviceId: SERVICE_ID,
      usageLimit: 100,
    });

    expect(h.audit).toHaveBeenCalledTimes(1);
    expect(h.audit).toHaveBeenCalledWith({
      actorId: ACTOR,
      entityId: PROMOTION_ID,
      tenantId: TENANT,
      action: 'promotion.created',
      entityType: 'promotion',
      metadata: {
        serviceId: SERVICE_ID,
        code: 'SUMMER10',
        discountType: 'PERCENTAGE',
        discountValue: 1000,
        endsAt: ENDS_AT.toISOString(),
        minOrderAmountMinorUnits: 50_000,
        minWeightGrams: null,
        name: 'Summer',
        perCustomerLimit: null,
        redemptionCount: 0,
        startsAt: STARTS_AT.toISOString(),
        status: 'ACTIVE',
        usageLimit: 100,
      },
      scope: AdminScope.TENANT,
    });
    expect(h.auditInTransaction).toEqual([true]);
  });

  it('update writes one promotion.updated event with each changed field before and after', async () => {
    const h = harness(existingRow());
    const newStart = new Date('2027-01-05T00:00:00.000Z');

    await h.service.updatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
      code: 'summer10',
      endsAt: null,
      name: 'Summer sale',
      startsAt: newStart,
      usageLimit: 50,
    });

    expect(h.audit).toHaveBeenCalledTimes(1);
    expect(h.audit).toHaveBeenCalledWith({
      actorId: ACTOR,
      entityId: PROMOTION_ID,
      tenantId: TENANT,
      action: 'promotion.updated',
      entityType: 'promotion',
      metadata: {
        endsAt: { after: null, before: ENDS_AT.toISOString() },
        name: { after: 'Summer sale', before: 'Summer' },
        startsAt: {
          after: newStart.toISOString(),
          before: STARTS_AT.toISOString(),
        },
        usageLimit: { after: 50, before: null },
      },
      scope: AdminScope.TENANT,
    });
    expect(h.auditInTransaction).toEqual([true]);
  });

  it.each([
    ['deactivate', PromotionStatus.ACTIVE, 'promotion.deactivated'],
    ['reactivate', PromotionStatus.INACTIVE, 'promotion.reactivated'],
  ] as const)(
    '%s writes one %s-style event with no metadata',
    async (verb, from, action) => {
      const h = harness(existingRow({ status: from }));
      const command = { id: PROMOTION_ID, actorId: ACTOR, tenantId: TENANT };

      await (verb === 'deactivate'
        ? h.service.deactivatePromotion(command)
        : h.service.reactivatePromotion(command));

      expect(h.audit).toHaveBeenCalledTimes(1);
      expect(h.audit).toHaveBeenCalledWith({
        actorId: ACTOR,
        entityId: PROMOTION_ID,
        tenantId: TENANT,
        action,
        entityType: 'promotion',
        scope: AdminScope.TENANT,
      });
      expect(h.auditInTransaction).toEqual([true]);
    },
  );

  it('an update that changes nothing returns the row and writes no event and no UPDATE', async () => {
    const h = harness(existingRow());

    const result = await h.service.updatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
      code: ' summer10 ',
      endsAt: new Date(ENDS_AT.getTime()),
      name: ' Summer ',
      usageLimit: null,
    });

    expect(result).toEqual(existingRow());
    expect(h.manager.update).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });
});

describe('PromotionsService — S4 deactivate and reactivate are idempotent', () => {
  it('deactivates an active promotion', async () => {
    const h = harness(existingRow());

    const result = await h.service.deactivatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
    });

    expect(result.status).toBe(PromotionStatus.INACTIVE);
  });

  it('deactivating an inactive promotion succeeds and changes nothing', async () => {
    const row = existingRow({ status: PromotionStatus.INACTIVE });
    const h = harness(row);

    const result = await h.service.deactivatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
    });

    expect(result).toEqual(row);
    expect(h.manager.update).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });

  it('reactivating an active promotion succeeds and changes nothing', async () => {
    const row = existingRow();
    const h = harness(row);

    const result = await h.service.reactivatePromotion({
      id: PROMOTION_ID,
      actorId: ACTOR,
      tenantId: TENANT,
    });

    expect(result).toEqual(row);
    expect(h.manager.update).not.toHaveBeenCalled();
    expect(h.audit).not.toHaveBeenCalled();
  });
});

describe('PromotionsService — getPromotion', () => {
  it('reads by id and the caller’s tenant', async () => {
    const h = harness(existingRow());

    await expect(h.service.getPromotion(PROMOTION_ID, TENANT)).resolves.toEqual(
      existingRow(),
    );
    await expect(
      h.service.getPromotion(PROMOTION_ID, OTHER_TENANT),
    ).resolves.toBeNull();
    expect(h.manager.findOneBy).toHaveBeenCalledWith(PromotionEntity, {
      id: PROMOTION_ID,
      tenantId: OTHER_TENANT,
    });
  });

  it('fails closed without a query when there is no tenant', async () => {
    const h = harness(existingRow());

    await expect(
      h.service.getPromotion(PROMOTION_ID, null),
    ).resolves.toBeNull();
    expect(h.manager.findOneBy).not.toHaveBeenCalled();
  });
});
