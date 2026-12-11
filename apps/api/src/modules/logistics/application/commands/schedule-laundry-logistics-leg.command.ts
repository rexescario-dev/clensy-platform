import { LaundryLogisticsLegCommand } from './laundry-logistics-leg.command';

// `scheduleLaundryLogisticsLeg` (spec §4.5): schedule or reschedule.
export interface ScheduleLaundryLogisticsLegCommand extends LaundryLogisticsLegCommand {
  scheduledAt: Date;
}
