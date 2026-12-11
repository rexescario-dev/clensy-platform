import { LaundryLogisticsLegCommand } from './laundry-logistics-leg.command';

// `changeLaundryLogisticsFee` (spec §4.5, §4.8 fee lock).
export interface ChangeLaundryLogisticsFeeCommand extends LaundryLogisticsLegCommand {
  feeMinorUnits: number;
}
