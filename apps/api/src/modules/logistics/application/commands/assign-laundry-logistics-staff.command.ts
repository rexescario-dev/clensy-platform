import { LaundryLogisticsLegCommand } from './laundry-logistics-leg.command';

// `assignLaundryLogisticsStaff` (spec §4.5): `null` unassigns.
export interface AssignLaundryLogisticsStaffCommand extends LaundryLogisticsLegCommand {
  assignedStaffId: string | null;
}
