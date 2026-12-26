import { Promotion } from './promotion';
import { calculatePromotionDiscount } from './promotion-discount';
import { PromotionStatus } from './promotion-status';
import { PromotionRefusalReason } from './promotion-refusal-reasons';

// Spec §4.6. Pure: the service gathers the context under locks (P5).
export interface EligibilityOrder {
  customerId: string;
  orderBillable: boolean;
  hasActiveInvoice: boolean;
  hasInEffectPromotion: boolean;
  // The discount base: order lines only (D1).
  totalMinorUnits: number;
  weightGrams: number;
  baseServiceId: string;
}

export interface EligibilityContext {
  mode: 'CODE' | 'SELECTION';
  // Null when the order is missing or another tenant's.
  order: EligibilityOrder | null;
  // Null when not found.
  promotion: Promotion | null;
  // The customer's use count of this promotion.
  customerUseCount: number;
  applyTime: Date;
}

export type EligibilityOutcome = PromotionRefusalReason | 'NOT_FOUND';

export type EligibilityResult =
  | { ok: false; outcome: EligibilityOutcome }
  | { ok: true; discountMinorUnits: number };

// A rule returns an outcome to refuse, or null to pass. Rules 1-2 guarantee
// the order and promotion exist for every later rule.
type Rule = (c: EligibilityContext) => EligibilityOutcome | null;
type Found = EligibilityContext & {
  order: EligibilityOrder;
  promotion: Promotion;
};

const R = PromotionRefusalReason;
const found = (c: EligibilityContext) => c as Found;

export const ELIGIBILITY_RULES: readonly Rule[] = [
  // 1 Order found
  (c) => (c.order ? null : 'NOT_FOUND'),
  // 2 Promotion found
  (c) =>
    c.promotion
      ? null
      : c.mode === 'CODE'
        ? R.PROMOTION_CODE_UNKNOWN
        : 'NOT_FOUND',
  // 3 Selectable
  (c) =>
    c.mode === 'SELECTION' && found(c).promotion.code !== null
      ? R.PROMOTION_CODE_REQUIRED
      : null,
  // 4 Order changeable: status
  (c) => (found(c).order.orderBillable ? null : R.ORDER_NOT_BILLABLE),
  // 5 Order changeable: invoice
  (c) => (found(c).order.hasActiveInvoice ? R.ORDER_HAS_ACTIVE_INVOICE : null),
  // 6 One per order
  (c) => (found(c).order.hasInEffectPromotion ? R.ORDER_HAS_PROMOTION : null),
  // 7 Active
  (c) =>
    found(c).promotion.status === PromotionStatus.INACTIVE
      ? R.PROMOTION_INACTIVE
      : null,
  // 8 Started (inclusive at startsAt)
  (c) =>
    c.applyTime.getTime() < found(c).promotion.startsAt.getTime()
      ? R.PROMOTION_NOT_STARTED
      : null,
  // 9 Not ended (exclusive at endsAt)
  (c) => {
    const { endsAt } = found(c).promotion;
    return endsAt !== null && c.applyTime.getTime() >= endsAt.getTime()
      ? R.PROMOTION_ENDED
      : null;
  },
  // 10 Minimum amount (inclusive)
  (c) => {
    const min = found(c).promotion.minOrderAmountMinorUnits;
    return min !== null && found(c).order.totalMinorUnits < min
      ? R.PROMOTION_MINIMUM_NOT_MET
      : null;
  },
  // 11 Minimum weight (inclusive)
  (c) => {
    const min = found(c).promotion.minWeightGrams;
    return min !== null && found(c).order.weightGrams < min
      ? R.PROMOTION_MINIMUM_WEIGHT_NOT_MET
      : null;
  },
  // 12 Service: the base-service line only
  (c) => {
    const id = found(c).promotion.serviceId;
    return id !== null && id !== found(c).order.baseServiceId
      ? R.PROMOTION_SERVICE_MISMATCH
      : null;
  },
  // 13 Non-zero discount
  (c) =>
    calculatePromotionDiscount(
      found(c).promotion,
      found(c).order.totalMinorUnits,
    ) === 0
      ? R.PROMOTION_NO_DISCOUNT
      : null,
  // 14 Total limit
  (c) => {
    const { usageLimit, redemptionCount } = found(c).promotion;
    return usageLimit !== null && redemptionCount >= usageLimit
      ? R.PROMOTION_USAGE_LIMIT_REACHED
      : null;
  },
  // 15 Customer limit
  (c) => {
    const limit = found(c).promotion.perCustomerLimit;
    return limit !== null && c.customerUseCount >= limit
      ? R.PROMOTION_CUSTOMER_LIMIT_REACHED
      : null;
  },
];

export function checkPromotionEligibility(
  context: EligibilityContext,
): EligibilityResult {
  for (const rule of ELIGIBILITY_RULES) {
    const outcome = rule(context);
    if (outcome !== null) return { ok: false, outcome };
  }
  const { promotion, order } = found(context);
  return {
    ok: true,
    discountMinorUnits: calculatePromotionDiscount(
      promotion,
      order.totalMinorUnits,
    ),
  };
}
