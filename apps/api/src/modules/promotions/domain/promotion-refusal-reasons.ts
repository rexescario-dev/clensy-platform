// Refusal reasons (spec §4.6, §4.7, §4.10). Each has one fixed English
// message (P11). The web keeps a commented copy of the strings.
export const PromotionRefusalReason = {
  ORDER_HAS_ACTIVE_INVOICE: 'ORDER_HAS_ACTIVE_INVOICE',
  ORDER_HAS_NO_PROMOTION: 'ORDER_HAS_NO_PROMOTION',
  ORDER_HAS_PROMOTION: 'ORDER_HAS_PROMOTION',
  ORDER_NOT_BILLABLE: 'ORDER_NOT_BILLABLE',
  PROMOTION_CODE_REQUIRED: 'PROMOTION_CODE_REQUIRED',
  PROMOTION_CODE_TAKEN: 'PROMOTION_CODE_TAKEN',
  PROMOTION_CODE_UNKNOWN: 'PROMOTION_CODE_UNKNOWN',
  PROMOTION_CUSTOMER_LIMIT_REACHED: 'PROMOTION_CUSTOMER_LIMIT_REACHED',
  PROMOTION_ENDED: 'PROMOTION_ENDED',
  PROMOTION_INACTIVE: 'PROMOTION_INACTIVE',
  PROMOTION_MINIMUM_NOT_MET: 'PROMOTION_MINIMUM_NOT_MET',
  PROMOTION_MINIMUM_WEIGHT_NOT_MET: 'PROMOTION_MINIMUM_WEIGHT_NOT_MET',
  PROMOTION_NO_DISCOUNT: 'PROMOTION_NO_DISCOUNT',
  PROMOTION_NOT_STARTED: 'PROMOTION_NOT_STARTED',
  PROMOTION_SERVICE_MISMATCH: 'PROMOTION_SERVICE_MISMATCH',
  PROMOTION_SERVICE_UNKNOWN: 'PROMOTION_SERVICE_UNKNOWN',
  PROMOTION_USAGE_LIMIT_REACHED: 'PROMOTION_USAGE_LIMIT_REACHED',
} as const;

export type PromotionRefusalReason =
  (typeof PromotionRefusalReason)[keyof typeof PromotionRefusalReason];

export const PROMOTION_REFUSAL_MESSAGES: Record<
  PromotionRefusalReason,
  string
> = {
  ORDER_HAS_ACTIVE_INVOICE:
    'This order has an active invoice, so its promotion cannot change',
  ORDER_HAS_NO_PROMOTION: 'This order has no promotion to remove',
  ORDER_HAS_PROMOTION: 'This order already has a promotion',
  ORDER_NOT_BILLABLE:
    'This order cannot take a promotion in its current status',
  PROMOTION_CODE_REQUIRED: 'This promotion can only be applied by its code',
  PROMOTION_CODE_TAKEN: 'This promotion code is already in use',
  PROMOTION_CODE_UNKNOWN: 'This promotion code does not exist',
  PROMOTION_CUSTOMER_LIMIT_REACHED:
    'This customer has reached the limit for this promotion',
  PROMOTION_ENDED: 'This promotion has ended',
  PROMOTION_INACTIVE: 'This promotion is inactive',
  PROMOTION_MINIMUM_NOT_MET:
    'The order does not reach the minimum amount for this promotion',
  PROMOTION_MINIMUM_WEIGHT_NOT_MET:
    'The order does not reach the minimum weight for this promotion',
  PROMOTION_NO_DISCOUNT: 'This promotion would give no discount on this order',
  PROMOTION_NOT_STARTED: 'This promotion has not started',
  PROMOTION_SERVICE_MISMATCH:
    'This promotion does not apply to the order’s service',
  PROMOTION_SERVICE_UNKNOWN: 'The selected service does not exist',
  PROMOTION_USAGE_LIMIT_REACHED: 'This promotion has reached its usage limit',
};
