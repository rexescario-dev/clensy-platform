import { Role } from '../../../platform/auth/domain/role';

// Laundry Promotions spec §4.9 role sets (pinned independently by the
// release-gate `ROLE_MATRIX`). SUPER_ADMIN is in none of them.

// `promotions`, `promotion(id)` and `laundryOrderAppliedPromotion`: all six
// tenant roles.
export const PROMOTION_VIEW_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.CUSTOMER_SUPPORT,
  Role.FINANCE,
  Role.ANALYST,
];

// `createPromotion`, `updatePromotion`, `deactivatePromotion`,
// `reactivatePromotion`.
export const PROMOTION_MANAGE_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
];

// The apply roles: `applyPromotionToLaundryOrder`,
// `removePromotionFromLaundryOrder` and
// `selectablePromotionsForLaundryOrder`.
export const PROMOTION_APPLY_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.FINANCE,
];
