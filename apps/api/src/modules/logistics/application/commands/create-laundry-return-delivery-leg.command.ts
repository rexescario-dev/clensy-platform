import { LegCreateInput } from '../services/laundry-logistics-leg-writer';

// `createLaundryReturnDeliveryLeg` (spec §4.5): the create fields of a leg
// for an existing `DELIVERY` order. `actorId` / `tenantId` as in
// `LaundryLogisticsLegCommand`; the order is locked by `{ id, tenantId }`.
export interface CreateLaundryReturnDeliveryLegCommand extends LegCreateInput {
  actorId: string;
  laundryOrderId: string;
  tenantId: string;
}
