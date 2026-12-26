import { PromotionDiscountType } from '../../domain/promotion-discount-type';

// `updatePromotion` (spec §4.3): any subset of the editable fields. An
// absent (`undefined`) field keeps its value; `null` clears an optional
// field, removing that condition. Never `status` (deactivate / reactivate)
// and never `redemptionCount` (P1).
export interface UpdatePromotionCommand {
  id: string;
  actorId: string;
  serviceId?: string | null;
  tenantId: string;
  code?: string | null;
  discountType?: PromotionDiscountType;
  discountValue?: number;
  endsAt?: Date | null;
  minOrderAmountMinorUnits?: number | null;
  minWeightGrams?: number | null;
  name?: string;
  perCustomerLimit?: number | null;
  startsAt?: Date;
  usageLimit?: number | null;
}
