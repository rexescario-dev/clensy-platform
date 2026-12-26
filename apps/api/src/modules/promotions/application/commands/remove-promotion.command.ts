// `removePromotionFromLaundryOrder` (spec §4.7, §4.9): the order's in-effect
// applied promotion is removed.
export interface RemovePromotionCommand {
  actorId: string;
  laundryOrderId: string;
  tenantId: string;
}
