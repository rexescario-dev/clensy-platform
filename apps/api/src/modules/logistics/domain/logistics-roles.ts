import { Role } from '../../../platform/auth/domain/role';

// Spec §4.9 role sets.
export const LOGISTICS_OPERATE_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
];

export const LOGISTICS_COMPLETE_ROLES: readonly Role[] = [
  ...LOGISTICS_OPERATE_ROLES,
  Role.CUSTOMER_SUPPORT,
];

export const LOGISTICS_FEE_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.FINANCE,
];

export const LOGISTICS_ASSIGN_ROLES: readonly Role[] = LOGISTICS_OPERATE_ROLES;

export const LOGISTICS_VIEW_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.CUSTOMER_SUPPORT,
  Role.FINANCE,
  Role.ANALYST,
];
