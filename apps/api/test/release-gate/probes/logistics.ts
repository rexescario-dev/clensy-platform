import { LaundryFulfillmentType } from '../../../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../../../src/modules/laundry/domain/laundry-order-status';
import { LaundryLogisticsDirection } from '../../../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsStatus } from '../../../src/modules/logistics/domain/laundry-logistics-status';
import { Role } from '../../../src/platform/auth/domain/role';
import {
  CrossTenantVariant,
  gqlCall,
  Prepared,
  Probe,
  ProbeArgs,
} from '../probe';
import type { Fixtures, TenantWorld } from '../two-tenant-world';

// Laundry Logistics §4.9 (#42): one probe per logistics root. Every leg
// mutation prepares its own order and leg (a fresh pair per call), in the
// status its verb needs; a leg of the other tenant is a missing leg (404),
// like a never-existed id.

const LIST = `query Gate($laundryOrderId: ID!) { laundryLogistics(laundryOrderId: $laundryOrderId) { id } }`;
const STAFF = `query Gate { assignableLaundryLogisticsStaff { id } }`;

const ADDRESS = {
  addressLabel: 'Gate Home',
  addressLine1: '2 Gate Street',
  city: 'Gate City',
  postalCode: '00000',
  region: 'GC',
};

const { COLLECTION, RETURN_DELIVERY } = LaundryLogisticsDirection;
const { EN_ROUTE, SCHEDULED, UNSCHEDULED } = LaundryLogisticsStatus;

// A fresh order and one leg on it.
function prepareLeg(options: {
  direction: LaundryLogisticsDirection;
  orderStatus: LaundryOrderStatus;
  status: LaundryLogisticsStatus;
}): (fixtures: Fixtures, tenant: TenantWorld) => Promise<Prepared> {
  return async (fixtures, tenant) => {
    const collection = options.direction === COLLECTION;
    const orderId = await fixtures.laundryOrder(
      tenant,
      options.orderStatus,
      collection
        ? LaundryFulfillmentType.PICKUP
        : LaundryFulfillmentType.DELIVERY,
      collection
        ? LaundryIntakeMethod.COLLECTION
        : LaundryIntakeMethod.DROP_OFF,
    );
    const legId = await fixtures.logisticsLeg(tenant, {
      direction: options.direction,
      orderId,
      status: options.status,
    });
    return { legId, orderId };
  };
}

// A return-delivery leg on a `RECEIVED` `DELIVERY` order: schedule, assign,
// fail, cancel and fee change need no particular order status.
const returnLeg = (status: LaundryLogisticsStatus) =>
  prepareLeg({
    direction: RETURN_DELIVERY,
    orderStatus: LaundryOrderStatus.RECEIVED,
    status,
  });

// A collection leg on an `AWAITING_COLLECTION` order: start and complete
// need it (spec §4.4).
const collectionLeg = (status: LaundryLogisticsStatus) =>
  prepareLeg({
    direction: COLLECTION,
    orderStatus: LaundryOrderStatus.AWAITING_COLLECTION,
    status,
  });

function legProbe(options: {
  field: string;
  input: (legId: string, args: ProbeArgs) => Record<string, unknown>;
  inputType: string;
  prepare: (fixtures: Fixtures, tenant: TenantWorld) => Promise<Prepared>;
  references?: readonly CrossTenantVariant[];
}): Probe {
  const { field, input, inputType } = options;
  const document = `mutation Gate($input: ${inputType}!) { ${field}(input: $input) { id } }`;
  return {
    crossTenant: [
      {
        call: (args) =>
          gqlCall(field, document, { input: input(args.foreign[0], args) }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.legId],
        missing: { kind: 'error', status: 404 },
        name: 'target leg belongs to the other tenant',
      },
      ...(options.references ?? []),
    ],
    key: `Mutation.${field}`,
    ok: { id: ({ prepared }) => prepared.legId, kind: 'returnsId' },
    prepare: options.prepare,
    sameTenant: (args) =>
      gqlCall(field, document, { input: input(args.prepared.legId, args) }),
  };
}

const CREATE = `mutation Gate($input: CreateLaundryReturnDeliveryLegInput!) { createLaundryReturnDeliveryLeg(input: $input) { id } }`;

export const LOGISTICS_PROBES: readonly Probe[] = [
  {
    crossTenant: [
      {
        call: ({ foreign }) =>
          gqlCall('laundryLogistics', LIST, { laundryOrderId: foreign[0] }),
        foreignIds: (victim) => [victim.laundryOrderId],
        missing: { kind: 'emptyList' },
        name: 'target order belongs to the other tenant',
      },
    ],
    key: 'Query.laundryLogistics',
    ok: { id: ({ own }) => own.logisticsLegId, kind: 'listIncludes' },
    sameTenant: ({ own }) =>
      gqlCall('laundryLogistics', LIST, { laundryOrderId: own.laundryOrderId }),
  },
  {
    crossTenant: [],
    key: 'Query.assignableLaundryLogisticsStaff',
    noCrossTenantInput: 'no id input; scoped by the principal tenant',
    ok: {
      id: ({ own }) => own.principals[Role.TENANT_OWNER].id,
      kind: 'listIncludes',
    },
    sameTenant: () => gqlCall('assignableLaundryLogisticsStaff', STAFF, {}),
  },
  {
    crossTenant: [
      {
        call: ({ foreign }) =>
          gqlCall('createLaundryReturnDeliveryLeg', CREATE, {
            input: {
              address: ADDRESS,
              feeMinorUnits: 0,
              laundryOrderId: foreign[0],
            },
          }),
        foreignIds: (_victim, preparedVictim) => [preparedVictim.orderId],
        missing: { kind: 'error', status: 404 },
        name: 'reference laundryOrderId belongs to the other tenant',
      },
      {
        call: ({ foreign, prepared }) =>
          gqlCall('createLaundryReturnDeliveryLeg', CREATE, {
            input: {
              feeMinorUnits: 0,
              laundryOrderId: prepared.orderId,
              propertyId: foreign[0],
            },
          }),
        foreignIds: (victim) => [victim.propertyId],
        missing: { kind: 'error', status: 404 },
        name: 'reference propertyId belongs to the other tenant',
      },
      {
        call: ({ foreign, prepared }) =>
          gqlCall('createLaundryReturnDeliveryLeg', CREATE, {
            input: {
              assignedStaffId: foreign[0],
              laundryOrderId: prepared.orderId,
              address: ADDRESS,
              feeMinorUnits: 0,
            },
          }),
        foreignIds: (victim) => [victim.principals[Role.TENANT_OWNER].id],
        missing: { kind: 'error', status: 400 },
        name: 'reference assignedStaffId belongs to the other tenant',
      },
    ],
    key: 'Mutation.createLaundryReturnDeliveryLeg',
    ok: { kind: 'createdInOwnTenant', table: 'laundry_logistics_entity' },
    prepare: async (fixtures, tenant) => ({
      orderId: await fixtures.laundryOrder(
        tenant,
        LaundryOrderStatus.RECEIVED,
        LaundryFulfillmentType.DELIVERY,
      ),
    }),
    sameTenant: ({ prepared }) =>
      gqlCall('createLaundryReturnDeliveryLeg', CREATE, {
        input: {
          address: ADDRESS,
          feeMinorUnits: 0,
          laundryOrderId: prepared.orderId,
        },
      }),
  },
  legProbe({
    field: 'scheduleLaundryLogisticsLeg',
    input: (legId) => ({ legId, scheduledAt: '2030-01-01T09:00:00.000Z' }),
    inputType: 'ScheduleLaundryLogisticsLegInput',
    prepare: returnLeg(UNSCHEDULED),
  }),
  legProbe({
    field: 'assignLaundryLogisticsStaff',
    input: (legId, { own }) => ({
      assignedStaffId: own.principals[Role.TENANT_OWNER].id,
      legId,
    }),
    inputType: 'AssignLaundryLogisticsStaffInput',
    prepare: returnLeg(UNSCHEDULED),
    references: [
      {
        call: ({ foreign, prepared }) =>
          gqlCall(
            'assignLaundryLogisticsStaff',
            `mutation Gate($input: AssignLaundryLogisticsStaffInput!) { assignLaundryLogisticsStaff(input: $input) { id } }`,
            { input: { assignedStaffId: foreign[0], legId: prepared.legId } },
          ),
        foreignIds: (victim) => [victim.principals[Role.TENANT_OWNER].id],
        missing: { kind: 'error', status: 400 },
        name: 'reference assignedStaffId belongs to the other tenant',
      },
    ],
  }),
  legProbe({
    field: 'startLaundryLogisticsLeg',
    input: (legId) => ({ legId }),
    inputType: 'LaundryLogisticsLegRefInput',
    prepare: collectionLeg(SCHEDULED),
  }),
  legProbe({
    field: 'completeLaundryLogisticsLeg',
    input: (legId) => ({ legId }),
    inputType: 'LaundryLogisticsLegRefInput',
    prepare: collectionLeg(EN_ROUTE),
  }),
  legProbe({
    field: 'failLaundryLogisticsLeg',
    input: (legId) => ({ legId, reason: 'Gate failure' }),
    inputType: 'LaundryLogisticsReasonInput',
    prepare: returnLeg(SCHEDULED),
  }),
  legProbe({
    field: 'cancelLaundryLogisticsLeg',
    input: (legId) => ({ legId, reason: 'Gate cancel' }),
    inputType: 'LaundryLogisticsReasonInput',
    prepare: returnLeg(UNSCHEDULED),
  }),
  legProbe({
    field: 'changeLaundryLogisticsFee',
    input: (legId) => ({ feeMinorUnits: 7500, legId }),
    inputType: 'ChangeLaundryLogisticsFeeInput',
    prepare: returnLeg(UNSCHEDULED),
  }),
];
