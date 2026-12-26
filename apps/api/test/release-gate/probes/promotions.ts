import { randomUUID } from 'crypto';
import { LaundryOrderStatus } from '../../../src/modules/laundry/domain/laundry-order-status';
import { PromotionStatus } from '../../../src/modules/promotions/domain/promotion-status';
import { gqlCall, Prepared, Probe } from '../probe';
import type { Fixtures, TenantWorld } from '../two-tenant-world';
import { connectionProbe, getByIdProbe } from './shapes';

// Laundry Promotions §4.9 (#40): one probe per promotions root.
//
// - The world's applied promotion is on `promotionOrderId` (a priced order
//   with no invoice), so the read probe and the cross-tenant remove read it
//   there. A cross-tenant call never changes it (Phase 6).
// - Apply and the selection list prepare their own priced order with no
//   promotion, and a code-less promotion (rule 3), because the world order
//   already has one. Remove prepares an order carrying an applied promotion,
//   so every allowed role removes its own.
// - Management writes prepare a fresh promotion per call; reactivate an
//   INACTIVE one, so the call is a real change.
// - A foreign order or selected promotion is a missing one (404), and a
//   foreign `serviceId` is `PROMOTION_SERVICE_UNKNOWN` (400), exactly as for
//   a never-existed id. Another tenant's code is `PROMOTION_CODE_UNKNOWN`
//   (400), exactly as for a code that never existed (§4.6 rule 2).

const PAST = '2020-01-01T00:00:00.000Z';

const CREATE = `mutation Gate($input: CreatePromotionInput!) { createPromotion(input: $input) { id } }`;
const UPDATE = `mutation Gate($id: ID!, $input: UpdatePromotionInput!) { updatePromotion(id: $id, input: $input) { id } }`;
const APPLY = `mutation Gate($input: ApplyPromotionToLaundryOrderInput!) { applyPromotionToLaundryOrder(input: $input) { id } }`;
const REMOVE = `mutation Gate($laundryOrderId: ID!) { removePromotionFromLaundryOrder(laundryOrderId: $laundryOrderId) { id } }`;
const APPLIED = `query Gate($laundryOrderId: ID!) { laundryOrderAppliedPromotion(laundryOrderId: $laundryOrderId) { id } }`;
const SELECTABLE = `query Gate($laundryOrderId: ID!) { selectablePromotionsForLaundryOrder(laundryOrderId: $laundryOrderId) { id } }`;

const statusMutation = (field: string): string =>
  `mutation Gate($id: ID!) { ${field}(id: $id) { id } }`;

function gateCode(): string {
  return `GATE-${randomUUID().slice(0, 8).toUpperCase()}`;
}

function createInput(
  unique: string,
  serviceId?: string,
): Record<string, unknown> {
  return {
    discountType: 'PERCENTAGE',
    discountValue: 1000,
    name: `Gate promotion ${unique}`,
    startsAt: PAST,
    ...(serviceId === undefined ? {} : { serviceId }),
  };
}

// A priced order with no promotion, a code-less promotion that passes every
// §4.6 rule on it, and a coded promotion (its code in `code`).
async function prepareApplicable(
  fixtures: Fixtures,
  tenant: TenantWorld,
): Promise<Prepared> {
  const code = gateCode();
  return {
    codedPromotionId: await fixtures.promotion(tenant, { code }),
    orderId: await fixtures.laundryOrder(tenant, LaundryOrderStatus.PRICED),
    promotionId: await fixtures.promotion(tenant, { code: null }),
    code,
  };
}

// A priced order carrying one in-effect applied promotion (P1: the
// promotion's count is 1).
async function prepareApplied(
  fixtures: Fixtures,
  tenant: TenantWorld,
): Promise<Prepared> {
  const promotionId = await fixtures.promotion(tenant, { redemptionCount: 1 });
  const orderId = await fixtures.laundryOrder(
    tenant,
    LaundryOrderStatus.PRICED,
  );
  return {
    appliedId: await fixtures.appliedPromotion(tenant, promotionId, orderId),
    orderId,
    promotionId,
  };
}

function statusProbe(
  field: 'deactivatePromotion' | 'reactivatePromotion',
  status: PromotionStatus,
): Probe {
  const document = statusMutation(field);
  return {
    crossTenant: [
      {
        call: ({ foreign }) => gqlCall(field, document, { id: foreign[0] }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.promotionId],
        missing: { kind: 'error', status: 404 },
        name: 'target promotion belongs to the other tenant',
      },
    ],
    key: `Mutation.${field}`,
    ok: { id: ({ prepared }) => prepared.promotionId, kind: 'returnsId' },
    prepare: async (fixtures, tenant) => ({
      promotionId: await fixtures.promotion(tenant, { status }),
    }),
    sameTenant: ({ prepared }) =>
      gqlCall(field, document, { id: prepared.promotionId }),
  };
}

export const PROMOTION_PROBES: readonly Probe[] = [
  connectionProbe({
    id: (t) => t.promotionId,
    field: 'promotions',
    filterType: 'PromotionFilter',
    key: 'Query.promotions',
    table: 'promotion_entity',
  }),
  getByIdProbe({
    id: (t) => t.promotionId,
    field: 'promotion',
    key: 'Query.promotion',
    missing: { kind: 'null' },
  }),
  {
    crossTenant: [
      {
        call: ({ foreign }) =>
          gqlCall('laundryOrderAppliedPromotion', APPLIED, {
            laundryOrderId: foreign[0],
          }),
        foreignIds: (victim) => [victim.promotionOrderId],
        missing: { kind: 'null' },
        name: 'laundryOrderId belongs to the other tenant',
      },
    ],
    key: 'Query.laundryOrderAppliedPromotion',
    ok: { id: ({ own }) => own.appliedPromotionId, kind: 'returnsId' },
    sameTenant: ({ own }) =>
      gqlCall('laundryOrderAppliedPromotion', APPLIED, {
        laundryOrderId: own.promotionOrderId,
      }),
  },
  {
    crossTenant: [
      {
        call: ({ foreign }) =>
          gqlCall('selectablePromotionsForLaundryOrder', SELECTABLE, {
            laundryOrderId: foreign[0],
          }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.orderId],
        missing: { kind: 'null' },
        name: 'laundryOrderId belongs to the other tenant',
      },
    ],
    key: 'Query.selectablePromotionsForLaundryOrder',
    ok: { id: ({ prepared }) => prepared.promotionId, kind: 'listIncludes' },
    prepare: prepareApplicable,
    sameTenant: ({ prepared }) =>
      gqlCall('selectablePromotionsForLaundryOrder', SELECTABLE, {
        laundryOrderId: prepared.orderId,
      }),
  },
  {
    crossTenant: [
      {
        call: ({ foreign, unique }) =>
          gqlCall('createPromotion', CREATE, {
            input: createInput(unique, foreign[0]),
          }),
        foreignIds: (victim) => [victim.serviceId],
        missing: { kind: 'error', status: 400 },
        name: 'reference serviceId belongs to the other tenant',
      },
    ],
    key: 'Mutation.createPromotion',
    ok: { kind: 'createdInOwnTenant', table: 'promotion_entity' },
    sameTenant: ({ unique }) =>
      gqlCall('createPromotion', CREATE, { input: createInput(unique) }),
  },
  {
    crossTenant: [
      {
        call: ({ foreign, unique }) =>
          gqlCall('updatePromotion', UPDATE, {
            id: foreign[0],
            input: { name: `Gate update ${unique}` },
          }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.promotionId],
        missing: { kind: 'error', status: 404 },
        name: 'target promotion belongs to the other tenant',
      },
      {
        call: ({ foreign, prepared }) =>
          gqlCall('updatePromotion', UPDATE, {
            id: prepared.promotionId,
            input: { serviceId: foreign[0] },
          }),
        foreignIds: (victim) => [victim.serviceId],
        missing: { kind: 'error', status: 400 },
        name: 'reference serviceId belongs to the other tenant',
      },
    ],
    key: 'Mutation.updatePromotion',
    ok: { id: ({ prepared }) => prepared.promotionId, kind: 'returnsId' },
    prepare: async (fixtures, tenant) => ({
      promotionId: await fixtures.promotion(tenant),
    }),
    sameTenant: ({ prepared, unique }) =>
      gqlCall('updatePromotion', UPDATE, {
        id: prepared.promotionId,
        input: { name: `Gate update ${unique}` },
      }),
  },
  statusProbe('deactivatePromotion', PromotionStatus.ACTIVE),
  statusProbe('reactivatePromotion', PromotionStatus.INACTIVE),
  {
    crossTenant: [
      {
        call: ({ foreign, prepared }) =>
          gqlCall('applyPromotionToLaundryOrder', APPLY, {
            input: {
              laundryOrderId: foreign[0],
              promotionId: prepared.promotionId,
            },
          }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.orderId],
        missing: { kind: 'error', status: 404 },
        name: 'reference laundryOrderId belongs to the other tenant',
      },
      {
        call: ({ foreign, prepared }) =>
          gqlCall('applyPromotionToLaundryOrder', APPLY, {
            input: {
              laundryOrderId: prepared.orderId,
              promotionId: foreign[0],
            },
          }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.promotionId],
        missing: { kind: 'error', status: 404 },
        name: 'reference promotionId belongs to the other tenant',
      },
      {
        call: ({ foreign, prepared }) =>
          gqlCall('applyPromotionToLaundryOrder', APPLY, {
            input: { code: foreign[0], laundryOrderId: prepared.orderId },
          }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.code],
        missing: { kind: 'error', status: 400 },
        name: 'code belongs to a promotion of the other tenant',
      },
    ],
    key: 'Mutation.applyPromotionToLaundryOrder',
    ok: { kind: 'createdInOwnTenant', table: 'applied_promotion_entity' },
    prepare: prepareApplicable,
    sameTenant: ({ prepared }) =>
      gqlCall('applyPromotionToLaundryOrder', APPLY, {
        input: {
          laundryOrderId: prepared.orderId,
          promotionId: prepared.promotionId,
        },
      }),
  },
  {
    crossTenant: [
      {
        call: ({ foreign }) =>
          gqlCall('removePromotionFromLaundryOrder', REMOVE, {
            laundryOrderId: foreign[0],
          }),
        foreignIds: (victim) => [victim.promotionOrderId],
        missing: { kind: 'error', status: 404 },
        name: 'laundryOrderId belongs to the other tenant',
      },
    ],
    key: 'Mutation.removePromotionFromLaundryOrder',
    ok: { id: ({ prepared }) => prepared.appliedId, kind: 'returnsId' },
    prepare: prepareApplied,
    sameTenant: ({ prepared }) =>
      gqlCall('removePromotionFromLaundryOrder', REMOVE, {
        laundryOrderId: prepared.orderId,
      }),
  },
];
