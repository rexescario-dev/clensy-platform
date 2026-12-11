import type { LaundryLogisticsAddressSnapshot } from './laundry-logistics-address';
import type { LaundryLogisticsDirection } from './laundry-logistics-direction';
import type { LaundryLogisticsStatus } from './laundry-logistics-status';

// The leg (spec §4.2).
export interface LaundryLogistics extends LaundryLogisticsAddressSnapshot {
  id: string;
  tenantId: string;
  laundryOrderId: string;
  direction: LaundryLogisticsDirection;
  sourcePropertyId: string | null;
  feeMinorUnits: number;
  scheduledAt: Date | null;
  assignedStaffId: string | null;
  status: LaundryLogisticsStatus;
  completedAt: Date | null;
  lastFailureReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}
