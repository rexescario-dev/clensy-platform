import { Role } from '../../../../platform/auth/domain/role';
import {
  LOGISTICS_ASSIGN_ROLES,
  LOGISTICS_COMPLETE_ROLES,
  LOGISTICS_FEE_ROLES,
  LOGISTICS_OPERATE_ROLES,
  LOGISTICS_VIEW_ROLES,
} from '../../domain/logistics-roles';

describe('logistics roles (spec §4.9)', () => {
  it('operate', () => {
    expect([...LOGISTICS_OPERATE_ROLES].sort()).toEqual(
      [Role.TENANT_OWNER, Role.OPS_MANAGER, Role.SCHEDULER].sort(),
    );
  });
  it('assign equals operate', () => {
    expect(LOGISTICS_ASSIGN_ROLES).toEqual(LOGISTICS_OPERATE_ROLES);
  });
  it('complete adds CUSTOMER_SUPPORT', () => {
    expect([...LOGISTICS_COMPLETE_ROLES].sort()).toEqual(
      [
        Role.TENANT_OWNER,
        Role.OPS_MANAGER,
        Role.SCHEDULER,
        Role.CUSTOMER_SUPPORT,
      ].sort(),
    );
  });
  it('fee', () => {
    expect([...LOGISTICS_FEE_ROLES].sort()).toEqual(
      [Role.TENANT_OWNER, Role.OPS_MANAGER, Role.FINANCE].sort(),
    );
  });
  it('view is all six tenant roles', () => {
    expect([...LOGISTICS_VIEW_ROLES].sort()).toEqual(
      Object.values(Role)
        .filter((r) => r !== Role.SUPER_ADMIN)
        .sort(),
    );
    expect(LOGISTICS_VIEW_ROLES).toHaveLength(6);
  });
});
