import { describe, expect, it } from 'vitest';
import { ADMIN_ROLES, type AdminRole } from '../roles/admin-roles';
import { LAUNDRY_ORDER_STATUSES, type LaundryOrderStatus } from './laundry-order-status';
import {
  canAssignLaundryLogisticsStaff,
  hasOpenReturnLeg,
  isLegInactive,
  laundryLogisticsLegActions,
  type LaundryLogisticsDirection,
  type LaundryLogisticsStatus,
  type LegAction,
} from './laundry-logistics-actions';

// Independent oracle from spec §4.4 (leg x order preconditions) and §4.9
// (roles), written as tables rather than the helper's own predicates.
const LEG_STATUSES: readonly LaundryLogisticsStatus[] = [
  'UNSCHEDULED',
  'SCHEDULED',
  'EN_ROUTE',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
];
const DIRECTIONS: readonly LaundryLogisticsDirection[] = ['COLLECTION', 'RETURN_DELIVERY'];
const FINAL_ORDER: readonly LaundryOrderStatus[] = ['CANCELLED', 'REJECTED', 'REFUNDED', 'LOST', 'DAMAGED', 'COMPLETED'];

// Leg status each command accepts (spec §4.4 table).
const FROM: Record<Exclude<LegAction, 'changeFee'>, readonly LaundryLogisticsStatus[]> = {
  assignStaff: ['UNSCHEDULED', 'SCHEDULED', 'EN_ROUTE', 'FAILED'],
  cancel: ['UNSCHEDULED', 'SCHEDULED', 'EN_ROUTE', 'FAILED'],
  complete: ['EN_ROUTE'],
  fail: ['SCHEDULED', 'EN_ROUTE'],
  reschedule: ['SCHEDULED', 'FAILED'],
  schedule: ['UNSCHEDULED'],
  start: ['SCHEDULED'],
};
const OPERATE: AdminRole[] = ['TENANT_OWNER', 'OPS_MANAGER', 'SCHEDULER'];
const COMPLETERS: AdminRole[] = [...OPERATE, 'CUSTOMER_SUPPORT'];
const FEE: AdminRole[] = ['TENANT_OWNER', 'OPS_MANAGER', 'FINANCE'];
const ROLES_FOR: Record<LegAction, AdminRole[]> = {
  assignStaff: OPERATE,
  cancel: OPERATE,
  changeFee: FEE,
  complete: COMPLETERS,
  fail: OPERATE,
  reschedule: OPERATE,
  schedule: OPERATE,
  start: OPERATE,
};
const ORDER_FOR_TRIP: Record<LaundryLogisticsDirection, LaundryOrderStatus> = {
  COLLECTION: 'AWAITING_COLLECTION',
  RETURN_DELIVERY: 'AWAITING_DELIVERY',
};
const ORDER_OF_ACTIONS: LegAction[] = [
  'schedule',
  'reschedule',
  'assignStaff',
  'start',
  'complete',
  'fail',
  'cancel',
  'changeFee',
];

function oracle(
  direction: LaundryLogisticsDirection,
  status: LaundryLogisticsStatus,
  orderStatus: LaundryOrderStatus,
  role: AdminRole,
): LegAction[] {
  const final = FINAL_ORDER.includes(orderStatus);
  return ORDER_OF_ACTIONS.filter((action) => {
    if (!ROLES_FOR[action].includes(role)) return false;
    if (action === 'changeFee') return !final || orderStatus === 'COMPLETED';
    if (final || !FROM[action].includes(status)) return false;
    if (action === 'start' || action === 'complete') return orderStatus === ORDER_FOR_TRIP[direction];
    if (action === 'cancel' && direction === 'COLLECTION') return orderStatus === 'AWAITING_COLLECTION';
    return true;
  });
}

const names = (views: { action: LegAction }[]) => views.map((v) => v.action);

describe('laundryLogisticsLegActions', () => {
  const combos = DIRECTIONS.flatMap((d) =>
    LEG_STATUSES.flatMap((s) =>
      LAUNDRY_ORDER_STATUSES.flatMap((o) => [...ADMIN_ROLES].map((r) => [d, s, o, r] as const)),
    ),
  );

  it.each(combos)('%s %s leg, order %s, %s matches the oracle', (direction, status, orderStatus, role) => {
    const views = laundryLogisticsLegActions({ direction, status, assignedStaffId: null }, { status: orderStatus }, role, false);
    expect(names(views)).toEqual(oracle(direction, status, orderStatus, role));
  });

  it('gives CUSTOMER_SUPPORT complete only, FINANCE changeFee only, ANALYST and a missing role nothing', () => {
    for (const direction of DIRECTIONS) {
      for (const status of LEG_STATUSES) {
        for (const orderStatus of LAUNDRY_ORDER_STATUSES) {
          const leg = { direction, status, assignedStaffId: null };
          const order = { status: orderStatus };
          expect(names(laundryLogisticsLegActions(leg, order, 'CUSTOMER_SUPPORT', false)).filter((a) => a !== 'complete')).toEqual([]);
          expect(names(laundryLogisticsLegActions(leg, order, 'FINANCE', false)).filter((a) => a !== 'changeFee')).toEqual([]);
          expect(laundryLogisticsLegActions(leg, order, 'ANALYST', false)).toEqual([]);
          expect(laundryLogisticsLegActions(leg, order, undefined, false)).toEqual([]);
        }
      }
    }
  });

  it('offers schedule from UNSCHEDULED and reschedule from SCHEDULED or FAILED, never both', () => {
    const order = { status: 'AWAITING_COLLECTION' as const };
    const at = (status: LaundryLogisticsStatus) =>
      names(laundryLogisticsLegActions({ direction: 'COLLECTION', status, assignedStaffId: null }, order, 'SCHEDULER', false));
    expect(at('UNSCHEDULED')).toContain('schedule');
    expect(at('UNSCHEDULED')).not.toContain('reschedule');
    expect(at('SCHEDULED')).toContain('reschedule');
    expect(at('FAILED')).toContain('reschedule');
    expect(at('EN_ROUTE')).not.toContain('reschedule');
  });

  it('marks changeFee disabled for an active invoice and leaves every other action enabled', () => {
    const leg = { direction: 'RETURN_DELIVERY' as const, status: 'SCHEDULED' as const, assignedStaffId: null };
    const views = laundryLogisticsLegActions(leg, { status: 'AWAITING_DELIVERY' }, 'TENANT_OWNER', true);
    expect(views.find((v) => v.action === 'changeFee')).toEqual({ action: 'changeFee', disabledReason: 'activeInvoice' });
    for (const view of views.filter((v) => v.action !== 'changeFee')) expect(view.disabledReason).toBeUndefined();
    const free = laundryLogisticsLegActions(leg, { status: 'AWAITING_DELIVERY' }, 'TENANT_OWNER', false);
    expect(free.find((v) => v.action === 'changeFee')).toEqual({ action: 'changeFee' });
  });

  it('offers a fee change on a COMPLETED order and a CANCELLED leg, and nothing else on a final order', () => {
    const leg = { direction: 'RETURN_DELIVERY' as const, status: 'COMPLETED' as const, assignedStaffId: null };
    expect(names(laundryLogisticsLegActions(leg, { status: 'COMPLETED' }, 'OPS_MANAGER', false))).toEqual(['changeFee']);
    expect(laundryLogisticsLegActions(leg, { status: 'CANCELLED' }, 'OPS_MANAGER', false)).toEqual([]);
    const cancelled = { direction: 'COLLECTION' as const, status: 'CANCELLED' as const, assignedStaffId: null };
    expect(names(laundryLogisticsLegActions(cancelled, { status: 'RECEIVED' }, 'FINANCE', false))).toEqual(['changeFee']);
  });
});

describe('isLegInactive', () => {
  it.each(LAUNDRY_ORDER_STATUSES)('order %s', (orderStatus) => {
    const leg = { direction: 'COLLECTION' as const, status: 'EN_ROUTE' as const, assignedStaffId: null };
    expect(isLegInactive(leg, orderStatus)).toBe(FINAL_ORDER.includes(orderStatus));
  });
});

describe('hasOpenReturnLeg', () => {
  it.each(LEG_STATUSES)('a return leg that is %s', (status) => {
    expect(hasOpenReturnLeg([{ direction: 'RETURN_DELIVERY', status }])).toBe(status !== 'COMPLETED' && status !== 'CANCELLED');
  });

  it('ignores a collection leg and an empty list', () => {
    expect(hasOpenReturnLeg([])).toBe(false);
    expect(hasOpenReturnLeg([{ direction: 'COLLECTION', status: 'SCHEDULED' }])).toBe(false);
  });
});

// #42 Task 13: the intake dialog shows the staff picker only to a role that
// may assign (spec §4.9; a CUSTOMER_SUPPORT intake with staff is refused).
describe('canAssignLaundryLogisticsStaff', () => {
  const ASSIGN: readonly AdminRole[] = ['TENANT_OWNER', 'OPS_MANAGER', 'SCHEDULER'];
  it.each(ADMIN_ROLES)('%s', (role) => {
    expect(canAssignLaundryLogisticsStaff(role)).toBe(ASSIGN.includes(role));
  });

  it('is false while the role is unknown', () => {
    expect(canAssignLaundryLogisticsStaff(undefined)).toBe(false);
  });
});
