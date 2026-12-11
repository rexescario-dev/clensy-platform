import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AdminScope } from '../../../../platform/auth/domain/admin-scope';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { ROLES_KEY } from '../../../../platform/auth/decorators/roles.decorator';
import { Role } from '../../../../platform/auth/domain/role';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { LaundryLogisticsService } from '../../application/services/laundry-logistics.service';
import { LaundryLogisticsDirection } from '../../domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../../domain/laundry-logistics-event-type';
import { LaundryLogisticsStatus } from '../../domain/laundry-logistics-status';
import { LaundryLogisticsEventEntity } from '../../infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../../infrastructure/persistence/laundry-logistics.entity';
import { LogisticsResolver } from '../../presentation/graphql/logistics.resolver';

const O = Role.TENANT_OWNER;
const M = Role.OPS_MANAGER;
const S = Role.SCHEDULER;
const C = Role.CUSTOMER_SUPPORT;
const F = Role.FINANCE;
const A = Role.ANALYST;

// Laundry Logistics spec §4.9 roles table, transcribed here (not imported
// from `logistics-roles.ts`) so the spec, not the constants, is the oracle.
const RBAC: Record<string, Role[]> = {
  assignableLaundryLogisticsStaff: [O, M, S],
  assignLaundryLogisticsStaff: [O, M, S],
  cancelLaundryLogisticsLeg: [O, M, S],
  changeLaundryLogisticsFee: [O, M, F],
  completeLaundryLogisticsLeg: [O, M, S, C],
  createLaundryReturnDeliveryLeg: [O, M, S],
  failLaundryLogisticsLeg: [O, M, S],
  laundryLogistics: [O, M, S, C, F, A],
  scheduleLaundryLogisticsLeg: [O, M, S],
  startLaundryLogisticsLeg: [O, M, S],
};

const LEG_ID = 'leg-1';
const ORDER_ID = 'order-1';
const ACTOR_ID = 'actor-9';
const DRIVER_ID = 'driver-2';

function eventEntity(): LaundryLogisticsEventEntity {
  return {
    id: 'event-1',
    actorStaffId: ACTOR_ID,
    assignedStaffId: null,
    legId: LEG_ID,
    tenantId: 'tenant-9',
    feeMinorUnits: 5000,
    occurredAt: new Date('2026-12-11T01:00:00.000Z'),
    reason: null,
    scheduledAt: null,
    sequence: 1,
    status: LaundryLogisticsStatus.UNSCHEDULED,
    type: LaundryLogisticsEventType.CREATED,
  } as LaundryLogisticsEventEntity;
}

function legEntity(): LaundryLogisticsEntity {
  return {
    id: LEG_ID,
    assignedStaffId: DRIVER_ID,
    laundryOrderId: ORDER_ID,
    sourcePropertyId: null,
    tenantId: 'tenant-9',
    accessNotes: null,
    addressLabel: 'Home',
    addressLine1: '1 Main St',
    addressLine2: null,
    city: 'Makati',
    completedAt: null,
    createdAt: new Date('2026-12-11T01:00:00.000Z'),
    direction: LaundryLogisticsDirection.COLLECTION,
    feeMinorUnits: 5000,
    lastFailureReason: null,
    postalCode: '1200',
    region: 'NCR',
    scheduledAt: new Date('2026-12-12T01:30:00.000Z'),
    status: LaundryLogisticsStatus.SCHEDULED,
    updatedAt: new Date('2026-12-11T02:00:00.000Z'),
  } as LaundryLogisticsEntity;
}

function methodRef(name: string): (...args: unknown[]) => unknown {
  const descriptor = Object.getOwnPropertyDescriptor(
    LogisticsResolver.prototype,
    name,
  );
  if (!descriptor) {
    throw new Error(`LogisticsResolver has no method ${name}`);
  }
  return descriptor.value as (...args: unknown[]) => unknown;
}

describe('LogisticsResolver', () => {
  const reflector = new Reflector();

  it('declares exactly the spec §4.9 operations', () => {
    const methods = Object.getOwnPropertyNames(
      LogisticsResolver.prototype,
    ).filter(
      (name) =>
        name !== 'constructor' &&
        reflector.get<Role[]>(ROLES_KEY, methodRef(name)) !== undefined,
    );
    expect(methods.sort()).toEqual(Object.keys(RBAC).sort());
  });

  describe.each(Object.entries(RBAC))('%s', (method, expectedRoles) => {
    it(`is guarded by AuthGuard and @Roles(${expectedRoles.join(', ')})`, () => {
      const guards = (Reflect.getMetadata(GUARDS_METADATA, methodRef(method)) ??
        []) as unknown[];
      expect(guards).toContain(AuthGuard);
      expect(
        [...(reflector.get<Role[]>(ROLES_KEY, methodRef(method)) ?? [])].sort(),
      ).toEqual([...expectedRoles].sort());
    });
  });

  describe('behavior', () => {
    let service: jest.Mocked<
      Pick<
        LaundryLogisticsService,
        | 'assignStaff'
        | 'cancel'
        | 'changeFee'
        | 'complete'
        | 'createReturnDeliveryLeg'
        | 'fail'
        | 'findStaff'
        | 'listAssignableStaff'
        | 'listForOrder'
        | 'schedule'
        | 'start'
      >
    >;
    let resolver: LogisticsResolver;
    const user: AuthenticatedPrincipal = {
      id: ACTOR_ID,
      tenantId: 'tenant-9',
      role: Role.TENANT_OWNER,
      scope: AdminScope.TENANT,
    };
    const noTenant: AuthenticatedPrincipal = { ...user, tenantId: null };

    beforeEach(() => {
      const leg = legEntity();
      service = {
        assignStaff: jest.fn().mockResolvedValue(leg),
        cancel: jest.fn().mockResolvedValue(leg),
        changeFee: jest.fn().mockResolvedValue(leg),
        complete: jest.fn().mockResolvedValue(leg),
        createReturnDeliveryLeg: jest.fn().mockResolvedValue(leg),
        fail: jest.fn().mockResolvedValue(leg),
        findStaff: jest.fn().mockResolvedValue([
          { email: 'actor@example.com', id: ACTOR_ID, isActive: true },
          { email: 'driver@example.com', id: DRIVER_ID, isActive: false },
        ]),
        listAssignableStaff: jest
          .fn()
          .mockResolvedValue([{ email: 'driver@example.com', id: DRIVER_ID }]),
        listForOrder: jest
          .fn()
          .mockResolvedValue([{ events: [eventEntity()], leg }]),
        schedule: jest.fn().mockResolvedValue(leg),
        start: jest.fn().mockResolvedValue(leg),
      };
      resolver = new LogisticsResolver(service as never);
    });

    const scheduledAt = new Date('2026-12-12T01:30:00.000Z');
    const mutations: Array<
      [string, () => Promise<unknown>, () => unknown, Record<string, unknown>]
    > = [
      [
        'createLaundryReturnDeliveryLeg',
        () =>
          resolver.createLaundryReturnDeliveryLeg(
            { feeMinorUnits: 0, laundryOrderId: ORDER_ID, propertyId: 'p-1' },
            user,
          ),
        () => service.createReturnDeliveryLeg,
        { feeMinorUnits: 0, laundryOrderId: ORDER_ID, propertyId: 'p-1' },
      ],
      [
        'scheduleLaundryLogisticsLeg',
        () =>
          resolver.scheduleLaundryLogisticsLeg(
            { legId: LEG_ID, scheduledAt },
            user,
          ),
        () => service.schedule,
        { legId: LEG_ID, scheduledAt },
      ],
      [
        'assignLaundryLogisticsStaff',
        () =>
          resolver.assignLaundryLogisticsStaff(
            { assignedStaffId: DRIVER_ID, legId: LEG_ID },
            user,
          ),
        () => service.assignStaff,
        { assignedStaffId: DRIVER_ID, legId: LEG_ID },
      ],
      [
        'startLaundryLogisticsLeg',
        () => resolver.startLaundryLogisticsLeg({ legId: LEG_ID }, user),
        () => service.start,
        { legId: LEG_ID },
      ],
      [
        'completeLaundryLogisticsLeg',
        () => resolver.completeLaundryLogisticsLeg({ legId: LEG_ID }, user),
        () => service.complete,
        { legId: LEG_ID },
      ],
      [
        'failLaundryLogisticsLeg',
        () =>
          resolver.failLaundryLogisticsLeg(
            { legId: LEG_ID, reason: 'No one home' },
            user,
          ),
        () => service.fail,
        { legId: LEG_ID, reason: 'No one home' },
      ],
      [
        'cancelLaundryLogisticsLeg',
        () =>
          resolver.cancelLaundryLogisticsLeg(
            { legId: LEG_ID, reason: 'Customer walked in' },
            user,
          ),
        () => service.cancel,
        { legId: LEG_ID, reason: 'Customer walked in' },
      ],
      [
        'changeLaundryLogisticsFee',
        () =>
          resolver.changeLaundryLogisticsFee(
            { feeMinorUnits: 7500, legId: LEG_ID },
            user,
          ),
        () => service.changeFee,
        { feeMinorUnits: 7500, legId: LEG_ID },
      ],
    ];

    it('covers every mutation of the RBAC table', () => {
      expect(mutations.map(([name]) => name).sort()).toEqual(
        Object.keys(RBAC)
          .filter(
            (name) =>
              !['laundryLogistics', 'assignableLaundryLogisticsStaff'].includes(
                name,
              ),
          )
          .sort(),
      );
    });

    describe.each(mutations)('%s', (_name, call, target, fields) => {
      it('passes actorId = user.id and the principal tenant to the service', async () => {
        await call();
        expect(target()).toHaveBeenCalledTimes(1);
        expect(target()).toHaveBeenCalledWith({
          ...fields,
          actorId: ACTOR_ID,
          tenantId: 'tenant-9',
        });
      });

      it('returns the updated leg with its events and staff', async () => {
        const result = (await call()) as {
          assignedStaff: unknown;
          events: Array<{ actorStaff: unknown }>;
          id: string;
        };
        expect(service.listForOrder).toHaveBeenCalledWith(ORDER_ID, 'tenant-9');
        expect(result.id).toBe(LEG_ID);
        expect(result.assignedStaff).toEqual({
          email: 'driver@example.com',
          id: DRIVER_ID,
          isActive: false,
        });
        expect(result.events).toHaveLength(1);
        expect(result.events[0].actorStaff).toEqual({
          email: 'actor@example.com',
          id: ACTOR_ID,
          isActive: true,
        });
      });

      it('is Forbidden for a tenant-less principal before the service is called', async () => {
        const original = user.tenantId;
        (user as { tenantId: string | null }).tenantId = null;
        try {
          await expect(call()).rejects.toThrow(ForbiddenException);
          expect(target()).not.toHaveBeenCalled();
        } finally {
          (user as { tenantId: string | null }).tenantId = original;
        }
      });
    });

    it('assignLaundryLogisticsStaff passes a null assignedStaffId (unassign)', async () => {
      await resolver.assignLaundryLogisticsStaff(
        { assignedStaffId: null, legId: LEG_ID },
        user,
      );
      expect(service.assignStaff).toHaveBeenCalledWith({
        actorId: ACTOR_ID,
        assignedStaffId: null,
        legId: LEG_ID,
        tenantId: 'tenant-9',
      });
    });

    it('laundryLogistics returns [] for a null tenant without reading', async () => {
      await expect(
        resolver.laundryLogistics(ORDER_ID, noTenant),
      ).resolves.toEqual([]);
      expect(service.listForOrder).not.toHaveBeenCalled();
    });

    it('laundryLogistics returns [] for an order with no legs in the tenant', async () => {
      service.listForOrder.mockResolvedValue([]);
      await expect(
        resolver.laundryLogistics('other-order', user),
      ).resolves.toEqual([]);
      expect(service.listForOrder).toHaveBeenCalledWith(
        'other-order',
        'tenant-9',
      );
    });

    it('laundryLogistics maps the leg tree without tenantId', async () => {
      const [leg] = await resolver.laundryLogistics(ORDER_ID, user);
      expect(service.findStaff).toHaveBeenCalledWith('tenant-9', [
        DRIVER_ID,
        ACTOR_ID,
      ]);
      expect(leg).toEqual({
        id: LEG_ID,
        laundryOrderId: ORDER_ID,
        sourcePropertyId: null,
        address: {
          accessNotes: null,
          addressLabel: 'Home',
          addressLine1: '1 Main St',
          addressLine2: null,
          city: 'Makati',
          postalCode: '1200',
          region: 'NCR',
        },
        assignedStaff: {
          id: DRIVER_ID,
          email: 'driver@example.com',
          isActive: false,
        },
        completedAt: null,
        createdAt: new Date('2026-12-11T01:00:00.000Z'),
        direction: LaundryLogisticsDirection.COLLECTION,
        events: [
          {
            id: 'event-1',
            actorStaff: {
              id: ACTOR_ID,
              email: 'actor@example.com',
              isActive: true,
            },
            assignedStaff: null,
            feeMinorUnits: 5000,
            occurredAt: new Date('2026-12-11T01:00:00.000Z'),
            reason: null,
            scheduledAt: null,
            sequence: 1,
            status: LaundryLogisticsStatus.UNSCHEDULED,
            type: LaundryLogisticsEventType.CREATED,
          },
        ],
        feeMinorUnits: 5000,
        lastFailureReason: null,
        scheduledAt: new Date('2026-12-12T01:30:00.000Z'),
        status: LaundryLogisticsStatus.SCHEDULED,
        updatedAt: new Date('2026-12-11T02:00:00.000Z'),
      });
    });

    it('assignableLaundryLogisticsStaff lists the principal tenant staff', async () => {
      await expect(
        resolver.assignableLaundryLogisticsStaff(user),
      ).resolves.toEqual([{ email: 'driver@example.com', id: DRIVER_ID }]);
      expect(service.listAssignableStaff).toHaveBeenCalledWith('tenant-9');
    });

    it('assignableLaundryLogisticsStaff is Forbidden for a tenant-less principal', async () => {
      await expect(
        resolver.assignableLaundryLogisticsStaff(noTenant),
      ).rejects.toThrow(ForbiddenException);
      expect(service.listAssignableStaff).not.toHaveBeenCalled();
    });
  });
});
