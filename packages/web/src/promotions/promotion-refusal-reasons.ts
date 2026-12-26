// The API's promotion refusal reasons (#40 spec §4.6, §4.7, §4.10; plan
// P11). A commented copy of PromotionRefusalReason in
// apps/api/src/modules/promotions/domain/promotion-refusal-reasons.ts, the
// #272 R4 precedent (INVOICE_TOTAL_TOO_LARGE_REASON). Reasons are
// append-only: never renamed, never reused. The web recognises a refusal
// by its reason at `extensions.originalError.reason`, never by its message.
export const PROMOTION_REFUSAL_REASONS = [
  'ORDER_HAS_ACTIVE_INVOICE',
  'ORDER_HAS_NO_PROMOTION',
  'ORDER_HAS_PROMOTION',
  'ORDER_NOT_BILLABLE',
  'PROMOTION_CODE_REQUIRED',
  // A 409 on create and update, not a 400.
  'PROMOTION_CODE_TAKEN',
  'PROMOTION_CODE_UNKNOWN',
  'PROMOTION_CUSTOMER_LIMIT_REACHED',
  'PROMOTION_ENDED',
  'PROMOTION_INACTIVE',
  'PROMOTION_MINIMUM_NOT_MET',
  'PROMOTION_MINIMUM_WEIGHT_NOT_MET',
  'PROMOTION_NO_DISCOUNT',
  'PROMOTION_NOT_STARTED',
  'PROMOTION_SERVICE_MISMATCH',
  'PROMOTION_SERVICE_UNKNOWN',
  'PROMOTION_USAGE_LIMIT_REACHED',
] as const;

export type PromotionRefusalReason = (typeof PROMOTION_REFUSAL_REASONS)[number];

export const PROMOTION_REFUSAL_GENERIC_KEY = 'refusal.generic';

// Keys in the `promotions` namespace.
export const PROMOTION_REFUSAL_MESSAGE_KEYS: Readonly<Record<PromotionRefusalReason, string>> = {
  ORDER_HAS_ACTIVE_INVOICE: 'refusal.orderHasActiveInvoice',
  ORDER_HAS_NO_PROMOTION: 'refusal.orderHasNoPromotion',
  ORDER_HAS_PROMOTION: 'refusal.orderHasPromotion',
  ORDER_NOT_BILLABLE: 'refusal.orderNotBillable',
  PROMOTION_CODE_REQUIRED: 'refusal.promotionCodeRequired',
  PROMOTION_CODE_TAKEN: 'refusal.promotionCodeTaken',
  PROMOTION_CODE_UNKNOWN: 'refusal.promotionCodeUnknown',
  PROMOTION_CUSTOMER_LIMIT_REACHED: 'refusal.promotionCustomerLimitReached',
  PROMOTION_ENDED: 'refusal.promotionEnded',
  PROMOTION_INACTIVE: 'refusal.promotionInactive',
  PROMOTION_MINIMUM_NOT_MET: 'refusal.promotionMinimumNotMet',
  PROMOTION_MINIMUM_WEIGHT_NOT_MET: 'refusal.promotionMinimumWeightNotMet',
  PROMOTION_NO_DISCOUNT: 'refusal.promotionNoDiscount',
  PROMOTION_NOT_STARTED: 'refusal.promotionNotStarted',
  PROMOTION_SERVICE_MISMATCH: 'refusal.promotionServiceMismatch',
  PROMOTION_SERVICE_UNKNOWN: 'refusal.promotionServiceUnknown',
  PROMOTION_USAGE_LIMIT_REACHED: 'refusal.promotionUsageLimitReached',
};

export function isPromotionRefusalReason(reason: unknown): reason is PromotionRefusalReason {
  return typeof reason === 'string' && (PROMOTION_REFUSAL_REASONS as readonly string[]).includes(reason);
}

// The message key for a refusal reason; the generic one for a reason the
// web does not recognise, or none (spec §4.12).
export function promotionRefusalMessageKey(reason: unknown): string {
  return isPromotionRefusalReason(reason) ? PROMOTION_REFUSAL_MESSAGE_KEYS[reason] : PROMOTION_REFUSAL_GENERIC_KEY;
}
