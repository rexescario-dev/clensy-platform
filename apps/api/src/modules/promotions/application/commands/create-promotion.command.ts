import { PromotionDiscountType } from '../../domain/promotion-discount-type';

// `createPromotion` (spec §4.3). Every §4.1 field except `status` (starts
// `ACTIVE`) and `redemptionCount` (starts 0, never a client input).
// `actorId` and `tenantId` come from the principal, never the client.
export interface CreatePromotionCommand {
  actorId: string;
  serviceId?: string | null;
  tenantId: string;
  code?: string | null;
  discountType: PromotionDiscountType;
  discountValue: number;
  endsAt?: Date | null;
  minOrderAmountMinorUnits?: number | null;
  minWeightGrams?: number | null;
  name: string;
  perCustomerLimit?: number | null;
  startsAt: Date;
  usageLimit?: number | null;
}
