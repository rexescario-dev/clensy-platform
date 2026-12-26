import { describe, expect, it } from 'vitest';
import type { AdminRole } from '../roles/admin-roles';
import { canApplyPromotions, canManagePromotions, canViewPromotions } from './promotion-roles';

const ALL: AdminRole[] = ['ANALYST', 'CUSTOMER_SUPPORT', 'FINANCE', 'OPS_MANAGER', 'SCHEDULER', 'SUPER_ADMIN', 'TENANT_OWNER'];

function allowed(predicate: (role: string | undefined) => boolean): AdminRole[] {
  return ALL.filter((role) => predicate(role));
}

// W2: the §4.9 role table, exactly. Presentation only; the API decides.
describe('promotion role predicates', () => {
  it('lets the owner and the ops manager manage promotions', () => {
    expect(allowed(canManagePromotions)).toEqual(['OPS_MANAGER', 'TENANT_OWNER']);
  });

  it('adds the scheduler and finance to the apply roles', () => {
    expect(allowed(canApplyPromotions)).toEqual(['FINANCE', 'OPS_MANAGER', 'SCHEDULER', 'TENANT_OWNER']);
  });

  it('lets all six tenant roles view promotions', () => {
    expect(allowed(canViewPromotions)).toEqual([
      'ANALYST',
      'CUSTOMER_SUPPORT',
      'FINANCE',
      'OPS_MANAGER',
      'SCHEDULER',
      'TENANT_OWNER',
    ]);
  });

  it('allows nothing without a role or for an unknown one', () => {
    for (const predicate of [canManagePromotions, canApplyPromotions, canViewPromotions]) {
      expect(predicate(undefined)).toBe(false);
      expect(predicate('OWNER')).toBe(false);
    }
  });
});
