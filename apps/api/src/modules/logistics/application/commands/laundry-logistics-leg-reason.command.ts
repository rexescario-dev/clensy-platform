import { LaundryLogisticsLegCommand } from './laundry-logistics-leg.command';

// `failLaundryLogisticsLeg` / `cancelLaundryLogisticsLeg` (spec §4.5).
// `reason` is the raw input; the service trims and checks it (1–500 code
// points, `normalizeLegReason`).
export interface LaundryLogisticsLegReasonCommand extends LaundryLogisticsLegCommand {
  reason: string;
}
