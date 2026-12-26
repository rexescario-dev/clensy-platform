import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { ROLES_KEY } from '../../../../platform/auth/decorators/roles.decorator';
import { Role } from '../../../../platform/auth/domain/role';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { AppliedPromotion } from '../../domain/applied-promotion';
import { Promotion } from '../../domain/promotion';
import { PromotionDerivedState } from '../../domain/promotion-derived-state';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import { PROMOTION_APPLY_CODE_MAX_LENGTH } from '../../domain/promotion-fields';
import { PromotionStatus } from '../../domain/promotion-status';
import {
  toAppliedPromotionType,
  toPromotionType,
} from '../../presentation/graphql/mappers';
import { PromotionApplicationResolver } from '../../presentation/graphql/promotion-application.resolver';
import { PromotionReadResolver } from '../../presentation/graphql/promotion-read.resolver';
import { PromotionResolver } from '../../presentation/graphql/promotion.resolver';
import {
  ApplyPromotionToLaundryOrderInput,
  CreatePromotionInput,
  UpdatePromotionInput,
} from '../../presentation/graphql/promotion.inputs';

// Laundry Promotions spec §4.9 (roles) and plan P10 (inputs, mapping). The
// e2e suites prove the same over HTTP (A1, E2); these pin the metadata and
// the validation rules without a database.

const VIEW = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.CUSTOMER_SUPPORT,
  Role.FINANCE,
  Role.ANALYST,
];
const MANAGE = [Role.TENANT_OWNER, Role.OPS_MANAGER];
const APPLY = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.FINANCE,
];

const reflector = new Reflector();

async function errorsOf<T extends object>(
  cls: new () => T,
  plain: Record<string, unknown>,
): Promise<string[]> {
  const flatten = (errors: ValidationError[]): string[] =>
    errors.flatMap((error) =>
      Object.keys(error.constraints ?? {}).map((c) => `${error.property}.${c}`),
    );
  return flatten(await validate(plainToInstance(cls, plain)));
}

function method(
  ctor: { prototype: object },
  name: string,
): (...args: unknown[]) => unknown {
  let proto: object | null = ctor.prototype;
  while (proto) {
    const descriptor = Object.getOwnPropertyDescriptor(proto, name);
    if (descriptor?.value) {
      return descriptor.value as (...args: unknown[]) => unknown;
    }
    proto = Object.getPrototypeOf(proto) as object | null;
  }
  throw new Error(`${name} not found`);
}

const PROMOTION: Promotion = {
  id: 'p1',
  serviceId: null,
  tenantId: 'tenant-1',
  code: 'WELCOME10',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  discountType: PromotionDiscountType.PERCENTAGE,
  discountValue: 1000,
  endsAt: null,
  minOrderAmountMinorUnits: null,
  minWeightGrams: null,
  name: 'Welcome',
  perCustomerLimit: null,
  redemptionCount: 3,
  startsAt: new Date('2026-01-01T00:00:00Z'),
  status: PromotionStatus.ACTIVE,
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  usageLimit: 3,
};

describe('promotion resolvers: guards and roles (spec §4.9)', () => {
  it.each<[string, { prototype: object }, string, Role[]]>([
    ['promotions', PromotionReadResolver, 'queryMany', VIEW],
    ['promotion', PromotionResolver, 'promotion', VIEW],
    ['createPromotion', PromotionResolver, 'createPromotion', MANAGE],
    ['updatePromotion', PromotionResolver, 'updatePromotion', MANAGE],
    ['deactivatePromotion', PromotionResolver, 'deactivatePromotion', MANAGE],
    ['reactivatePromotion', PromotionResolver, 'reactivatePromotion', MANAGE],
    [
      'selectablePromotionsForLaundryOrder',
      PromotionApplicationResolver,
      'selectablePromotionsForLaundryOrder',
      APPLY,
    ],
    [
      'laundryOrderAppliedPromotion',
      PromotionApplicationResolver,
      'laundryOrderAppliedPromotion',
      VIEW,
    ],
    [
      'applyPromotionToLaundryOrder',
      PromotionApplicationResolver,
      'applyPromotionToLaundryOrder',
      APPLY,
    ],
    [
      'removePromotionFromLaundryOrder',
      PromotionApplicationResolver,
      'removePromotionFromLaundryOrder',
      APPLY,
    ],
  ])('%s: AuthGuard and exactly its roles', (_op, ctor, name, roles) => {
    const handler = method(ctor, name);
    const guards = Reflect.getMetadata(GUARDS_METADATA, handler) as
      unknown[] | undefined;
    expect(guards ?? []).toContain(AuthGuard);
    expect(
      [...(reflector.get<Role[] | undefined>(ROLES_KEY, handler) ?? [])].sort(),
    ).toEqual([...roles].sort());
  });
});

describe('PromotionResolver.derivedState', () => {
  it('derives the state on the server clock', () => {
    const resolver = new PromotionResolver({} as never);
    expect(resolver.derivedState(PROMOTION)).toBe(
      PromotionDerivedState.USED_UP,
    );
    expect(
      resolver.derivedState({ ...PROMOTION, status: PromotionStatus.INACTIVE }),
    ).toBe(PromotionDerivedState.INACTIVE);
  });
});

describe('PromotionApplicationResolver', () => {
  it('passes only the provided lookup, and the principal tenant and actor', async () => {
    const apply = jest.fn().mockResolvedValue({
      id: 'a1',
      customerId: 'c1',
      laundryOrderId: 'o1',
      promotionId: 'p1',
      tenantId: 'tenant-1',
      appliedAt: new Date(),
      appliedBy: 'u1',
      code: null,
      discountBaseMinorUnits: 1000,
      discountMinorUnits: 100,
      discountType: PromotionDiscountType.PERCENTAGE,
      discountValue: 1000,
      name: 'Welcome',
      removedAt: null,
      removedBy: null,
    } satisfies AppliedPromotion);
    const resolver = new PromotionApplicationResolver({
      applyPromotionToLaundryOrder: apply,
    } as never);
    await resolver.applyPromotionToLaundryOrder(
      { code: null, laundryOrderId: 'o1', promotionId: 'p1' },
      { id: 'u1', tenantId: 'tenant-1' } as never,
    );
    expect(apply).toHaveBeenCalledWith({
      actorId: 'u1',
      laundryOrderId: 'o1',
      promotionId: 'p1',
      tenantId: 'tenant-1',
    });
  });
});

describe('mappers never expose tenant or actor columns', () => {
  it('toPromotionType', () => {
    const type = toPromotionType(PROMOTION);
    expect(Object.keys(type)).not.toContain('tenantId');
    expect(type).toMatchObject({ code: 'WELCOME10', redemptionCount: 3 });
  });

  it('toAppliedPromotionType', () => {
    const type = toAppliedPromotionType({
      id: 'a1',
      customerId: 'c1',
      laundryOrderId: 'o1',
      promotionId: 'p1',
      tenantId: 'tenant-1',
      appliedAt: new Date(),
      appliedBy: 'u1',
      code: null,
      discountBaseMinorUnits: 1000,
      discountMinorUnits: 100,
      discountType: PromotionDiscountType.PERCENTAGE,
      discountValue: 1000,
      name: 'Welcome',
      removedAt: null,
      removedBy: null,
    });
    expect(Object.keys(type).sort()).toEqual(
      [
        'appliedAt',
        'code',
        'discountBaseMinorUnits',
        'discountMinorUnits',
        'discountType',
        'discountValue',
        'id',
        'laundryOrderId',
        'name',
        'promotionId',
        'removedAt',
      ].sort(),
    );
  });

  // Every field has a distinct value, so a swap of any two fields (or a
  // field read from the wrong source) changes the output.
  it('toPromotionType maps every field from its own source', () => {
    const type = toPromotionType({
      id: 'p-id',
      serviceId: 'p-service',
      tenantId: 'p-tenant',
      code: 'P-CODE',
      createdAt: new Date('2026-02-01T00:00:00Z'),
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 111,
      endsAt: new Date('2026-03-01T00:00:00Z'),
      minOrderAmountMinorUnits: 222,
      minWeightGrams: 333,
      name: 'P-NAME',
      perCustomerLimit: 444,
      redemptionCount: 555,
      startsAt: new Date('2026-01-15T00:00:00Z'),
      status: PromotionStatus.INACTIVE,
      updatedAt: new Date('2026-02-02T00:00:00Z'),
      usageLimit: 666,
    });
    expect(type).toEqual({
      id: 'p-id',
      serviceId: 'p-service',
      code: 'P-CODE',
      createdAt: new Date('2026-02-01T00:00:00Z'),
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 111,
      endsAt: new Date('2026-03-01T00:00:00Z'),
      minOrderAmountMinorUnits: 222,
      minWeightGrams: 333,
      name: 'P-NAME',
      perCustomerLimit: 444,
      redemptionCount: 555,
      startsAt: new Date('2026-01-15T00:00:00Z'),
      status: PromotionStatus.INACTIVE,
      updatedAt: new Date('2026-02-02T00:00:00Z'),
      usageLimit: 666,
    });
  });

  it('toAppliedPromotionType maps every field from its own source', () => {
    const type = toAppliedPromotionType({
      id: 'a-id',
      customerId: 'a-customer',
      laundryOrderId: 'a-order',
      promotionId: 'a-promotion',
      tenantId: 'a-tenant',
      appliedAt: new Date('2026-04-01T00:00:00Z'),
      appliedBy: 'a-actor',
      code: 'A-CODE',
      discountBaseMinorUnits: 1700,
      discountMinorUnits: 170,
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 777,
      name: 'A-NAME',
      removedAt: new Date('2026-04-02T00:00:00Z'),
      removedBy: 'a-remover',
    });
    expect(type).toEqual({
      id: 'a-id',
      laundryOrderId: 'a-order',
      promotionId: 'a-promotion',
      appliedAt: new Date('2026-04-01T00:00:00Z'),
      code: 'A-CODE',
      discountBaseMinorUnits: 1700,
      discountMinorUnits: 170,
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 777,
      name: 'A-NAME',
      removedAt: new Date('2026-04-02T00:00:00Z'),
    });
  });
});

describe('ApplyPromotionToLaundryOrderInput (plan P10)', () => {
  it('takes exactly one of code or promotionId', async () => {
    expect(
      await errorsOf(ApplyPromotionToLaundryOrderInput, {
        code: 'X',
        laundryOrderId: 'o1',
      }),
    ).toEqual([]);
    expect(
      await errorsOf(ApplyPromotionToLaundryOrderInput, {
        laundryOrderId: 'o1',
        promotionId: 'p1',
      }),
    ).toEqual([]);
    for (const plain of [
      { laundryOrderId: 'o1' },
      { code: 'X', laundryOrderId: 'o1', promotionId: 'p1' },
      { code: null, laundryOrderId: 'o1', promotionId: null },
    ]) {
      expect(await errorsOf(ApplyPromotionToLaundryOrderInput, plain)).toEqual([
        'laundryOrderId.exactlyOneOfCodeOrPromotionId',
      ]);
    }
  });

  it('a code is 1 to PROMOTION_APPLY_CODE_MAX_LENGTH characters after trimming, with no format check', async () => {
    const check = (code: string) =>
      errorsOf(ApplyPromotionToLaundryOrderInput, {
        code,
        laundryOrderId: 'o',
      });
    expect(await check('a b!')).toEqual([]);
    expect(
      await check(` ${'x'.repeat(PROMOTION_APPLY_CODE_MAX_LENGTH)} `),
    ).toEqual([]);
    expect(
      await check('x'.repeat(PROMOTION_APPLY_CODE_MAX_LENGTH + 1)),
    ).toEqual(['code.maxLength']);
    expect(await check('   ')).toEqual(['code.minLength']);
  });
});

describe('promotion management inputs (spec §4.1)', () => {
  const create = {
    discountType: PromotionDiscountType.FIXED_AMOUNT,
    discountValue: 100,
    name: 'Welcome',
    startsAt: new Date('2026-01-01T00:00:00Z'),
  };

  it('CreatePromotionInput enforces the field limits', async () => {
    expect(await errorsOf(CreatePromotionInput, create)).toEqual([]);
    expect(
      await errorsOf(CreatePromotionInput, {
        ...create,
        name: 'n'.repeat(101),
      }),
    ).toEqual(['name.maxLength']);
    expect(
      await errorsOf(CreatePromotionInput, { ...create, code: 'ab' }),
    ).toEqual(['code.minLength']);
    expect(
      await errorsOf(CreatePromotionInput, { ...create, code: 'a b c' }),
    ).toEqual(['code.matches']);
    expect(
      await errorsOf(CreatePromotionInput, { ...create, usageLimit: 0 }),
    ).toEqual(['usageLimit.min']);
  });

  it('UpdatePromotionInput accepts any subset, clears optional fields with null, and refuses null for a required one', async () => {
    expect(await errorsOf(UpdatePromotionInput, {})).toEqual([]);
    expect(
      await errorsOf(UpdatePromotionInput, {
        code: null,
        endsAt: null,
        usageLimit: null,
      }),
    ).toEqual([]);
    for (const field of ['name', 'discountType', 'discountValue', 'startsAt']) {
      const errors = await errorsOf(UpdatePromotionInput, { [field]: null });
      expect(errors.length).toBeGreaterThan(0);
      expect(errors.every((error) => error.startsWith(`${field}.`))).toBe(true);
    }
  });
});
