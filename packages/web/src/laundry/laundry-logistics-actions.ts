import type { AdminRole } from '../roles/admin-roles';
import type { LaundryOrderStatus } from './laundry-order-status';

// Stable logistics identifiers, declared locally (the `AdminRole` precedent);
// apps/web pins them to the generated client types.
export type LaundryLogisticsDirection = 'COLLECTION' | 'RETURN_DELIVERY';
export type LaundryLogisticsStatus = 'CANCELLED' | 'COMPLETED' | 'EN_ROUTE' | 'FAILED' | 'SCHEDULED' | 'UNSCHEDULED';

export type LegAction = 'assignStaff' | 'cancel' | 'changeFee' | 'complete' | 'fail' | 'reschedule' | 'schedule' | 'start';

export interface LegActionView {
  action: LegAction;
  disabledReason?: 'activeInvoice';
}

export interface LogisticsLegLike {
  direction: LaundryLogisticsDirection;
  status: LaundryLogisticsStatus;
  assignedStaffId: string | null;
}

// Presentation order, as the leg card lists them.
const LEG_ACTIONS: readonly LegAction[] = [
  'schedule',
  'reschedule',
  'assignStaff',
  'start',
  'complete',
  'fail',
  'cancel',
  'changeFee',
];

// Spec §4.9 role sets, as `LOGISTICS_*_ROLES` in the API.
const OPERATE: readonly AdminRole[] = ['TENANT_OWNER', 'OPS_MANAGER', 'SCHEDULER'];
const COMPLETE: readonly AdminRole[] = [...OPERATE, 'CUSTOMER_SUPPORT'];
const FEE: readonly AdminRole[] = ['TENANT_OWNER', 'OPS_MANAGER', 'FINANCE'];

// Spec §4.4: the leg statuses each command accepts.
const FROM: Readonly<Record<Exclude<LegAction, 'changeFee'>, readonly LaundryLogisticsStatus[]>> = {
  assignStaff: ['UNSCHEDULED', 'SCHEDULED', 'EN_ROUTE', 'FAILED'],
  cancel: ['UNSCHEDULED', 'SCHEDULED', 'EN_ROUTE', 'FAILED'],
  complete: ['EN_ROUTE'],
  fail: ['SCHEDULED', 'EN_ROUTE'],
  reschedule: ['SCHEDULED', 'FAILED'],
  schedule: ['UNSCHEDULED'],
  start: ['SCHEDULED'],
};

// Spec §4.7: the order status a trip needs.
const TRIP_ORDER_STATUS: Readonly<Record<LaundryLogisticsDirection, LaundryOrderStatus>> = {
  COLLECTION: 'AWAITING_COLLECTION',
  RETURN_DELIVERY: 'AWAITING_DELIVERY',
};

const FINAL_ORDER_STATUSES: ReadonlySet<LaundryOrderStatus> = new Set<LaundryOrderStatus>([
  'CANCELLED',
  'COMPLETED',
  'DAMAGED',
  'LOST',
  'REFUNDED',
  'REJECTED',
]);

// Whether a role may pick staff for a leg, including at intake (spec §4.9:
// a CUSTOMER_SUPPORT intake with `assignedStaffId` is refused). The intake
// dialog shows its staff picker, and reads the staff list, only when true.
export function canAssignLaundryLogisticsStaff(role: AdminRole | null | undefined): boolean {
  return role != null && OPERATE.includes(role);
}

// A return-delivery leg that is neither COMPLETED nor CANCELLED.
export function hasOpenReturnLeg(legs: readonly Pick<LogisticsLegLike, 'direction' | 'status'>[]): boolean {
  return legs.some(
    (leg) => leg.direction === 'RETURN_DELIVERY' && leg.status !== 'COMPLETED' && leg.status !== 'CANCELLED',
  );
}

// A leg of a closed order is shown inactive, with no actions (spec §4.7).
export function isLegInactive(_leg: Pick<LogisticsLegLike, 'direction' | 'status'>, orderStatus: LaundryOrderStatus): boolean {
  return FINAL_ORDER_STATUSES.has(orderStatus);
}

// The actions a leg card may offer: leg status x direction x order status x
// role. Presentation only: the server re-checks every command. A fee change
// is also offered on a COMPLETED order and on a CANCELLED leg, and carries
// `disabledReason` while an active invoice locks the fee.
export function laundryLogisticsLegActions(
  leg: LogisticsLegLike,
  order: { status: LaundryOrderStatus },
  role: AdminRole | undefined,
  hasActiveInvoice: boolean,
): LegActionView[] {
  if (role === undefined) return [];
  const final = isLegInactive(leg, order.status);
  const views: LegActionView[] = [];
  for (const action of LEG_ACTIONS) {
    if (action === 'changeFee') {
      if (!FEE.includes(role) || (final && order.status !== 'COMPLETED')) continue;
      views.push(hasActiveInvoice ? { action, disabledReason: 'activeInvoice' } : { action });
      continue;
    }
    const roles = action === 'complete' ? COMPLETE : OPERATE;
    if (final || !roles.includes(role) || !FROM[action].includes(leg.status)) continue;
    if ((action === 'start' || action === 'complete') && order.status !== TRIP_ORDER_STATUS[leg.direction]) continue;
    if (action === 'cancel' && leg.direction === 'COLLECTION' && order.status !== 'AWAITING_COLLECTION') continue;
    views.push({ action });
  }
  return views;
}
