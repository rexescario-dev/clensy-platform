import { Role } from '../../../platform/auth/domain/role';

// Who may read the laundry reports: the four roles of owner decision D4, for
// every one of them (Laundry reporting spec §4.9; pinned independently by
// the release-gate `ROLE_MATRIX`).
export const REPORT_ROLES: readonly Role[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.FINANCE,
  Role.ANALYST,
];
