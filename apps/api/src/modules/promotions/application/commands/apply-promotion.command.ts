// `applyPromotionToLaundryOrder` (spec §4.5, §4.9): the order and exactly one
// of `code` (by code) or `promotionId` (by selection). The code is not
// format-checked (plan P6, P10): any non-empty code within
// `PROMOTION_APPLY_CODE_MAX_LENGTH` is a lookup.
export interface ApplyPromotionCommand {
  actorId: string;
  laundryOrderId: string;
  promotionId?: string;
  tenantId: string;
  code?: string;
}
