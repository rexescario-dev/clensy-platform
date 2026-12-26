import type { AdminRole } from '../roles/admin-roles';

// The #40 spec §4.9 role table, for presentation only: the API decides.
// apps/api/src/modules/promotions/presentation/graphql PROMOTION_*_ROLES.
export const PROMOTION_VIEW_ROLES: readonly AdminRole[] = [
  'TENANT_OWNER',
  'OPS_MANAGER',
  'SCHEDULER',
  'CUSTOMER_SUPPORT',
  'FINANCE',
  'ANALYST',
];
export const PROMOTION_MANAGE_ROLES: readonly AdminRole[] = ['TENANT_OWNER', 'OPS_MANAGER'];
export const PROMOTION_APPLY_ROLES: readonly AdminRole[] = ['TENANT_OWNER', 'OPS_MANAGER', 'SCHEDULER', 'FINANCE'];

// Apply and remove a promotion on a laundry order, and list the selectable ones.
export function canApplyPromotions(role: string | undefined): boolean {
  return includesRole(PROMOTION_APPLY_ROLES, role);
}

// Create, edit, deactivate and reactivate.
export function canManagePromotions(role: string | undefined): boolean {
  return includesRole(PROMOTION_MANAGE_ROLES, role);
}

export function canViewPromotions(role: string | undefined): boolean {
  return includesRole(PROMOTION_VIEW_ROLES, role);
}

function includesRole(roles: readonly AdminRole[], role: string | undefined): boolean {
  return role !== undefined && (roles as readonly string[]).includes(role);
}
