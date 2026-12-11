import type { LaundryLogisticsEventType } from './laundry-logistics-event-type';
import type { LaundryLogisticsStatus } from './laundry-logistics-status';

// One append-only history row (spec §4.6); state is the leg's AFTER the change.
export interface LaundryLogisticsEvent {
  id: string;
  tenantId: string;
  legId: string;
  sequence: number;
  type: LaundryLogisticsEventType;
  status: LaundryLogisticsStatus;
  scheduledAt: Date | null;
  assignedStaffId: string | null;
  feeMinorUnits: number;
  reason: string | null;
  actorStaffId: string;
  occurredAt: Date;
}
