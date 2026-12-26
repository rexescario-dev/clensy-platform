// `deactivatePromotion` / `reactivatePromotion` (spec §4.3).
export interface PromotionStatusCommand {
  id: string;
  actorId: string;
  tenantId: string;
}
