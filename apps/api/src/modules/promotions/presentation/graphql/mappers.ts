import { AppliedPromotion } from '../../domain/applied-promotion';
import { Promotion } from '../../domain/promotion';
import { AppliedPromotionType } from './applied-promotion.type';
import { PromotionType } from './promotion.type';

// Never expose the domain interfaces or the TypeORM entities as GraphQL
// values: every service result is mapped here first, so `tenantId` and the
// applied row's `customerId` / `appliedBy` / `removedBy` never leave the
// resolver.

export function toAppliedPromotionType(
  applied: AppliedPromotion,
): AppliedPromotionType {
  return {
    id: applied.id,
    laundryOrderId: applied.laundryOrderId,
    promotionId: applied.promotionId,
    appliedAt: applied.appliedAt,
    code: applied.code,
    discountBaseMinorUnits: applied.discountBaseMinorUnits,
    discountMinorUnits: applied.discountMinorUnits,
    discountType: applied.discountType,
    discountValue: applied.discountValue,
    name: applied.name,
    removedAt: applied.removedAt,
  };
}

// No `derivedState`: Apollo calls `PromotionResolver.derivedState()`'s
// `@ResolveField()` for that key, on the server clock at read time.
export function toPromotionType(promotion: Promotion): PromotionType {
  return {
    id: promotion.id,
    serviceId: promotion.serviceId,
    code: promotion.code,
    createdAt: promotion.createdAt,
    discountType: promotion.discountType,
    discountValue: promotion.discountValue,
    endsAt: promotion.endsAt,
    minOrderAmountMinorUnits: promotion.minOrderAmountMinorUnits,
    minWeightGrams: promotion.minWeightGrams,
    name: promotion.name,
    perCustomerLimit: promotion.perCustomerLimit,
    redemptionCount: promotion.redemptionCount,
    startsAt: promotion.startsAt,
    status: promotion.status,
    updatedAt: promotion.updatedAt,
    usageLimit: promotion.usageLimit,
  };
}
