import type { Role } from '@clensy/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { formatManilaDateTime } from './manila-time';

// The void details (#222 plan Task 9; spec §4.10): "Voided by" follows #39's
// "recorded by" rule.
const details = vi.hoisted(() => ({ adminsOptions: [] as unknown[] }));

vi.mock('@clensy/client', () => ({
  useAdminsQuery: (options: { skip?: boolean }) => {
    details.adminsOptions.push(options);
    return options.skip
      ? { data: undefined }
      : { data: { admins: [{ id: 'staff-2', email: 'owner@example.test' }] } };
  },
}));

const { InvoiceVoidDetails } = await import('../components/billing/invoice-void-details');

const VOIDED_AT = '2026-12-05T03:04:00.000Z';

function render(role: Role, voidedByStaffId: string) {
  return renderToStaticMarkup(
    <InvoiceVoidDetails
      invoice={{ voidedAt: VOIDED_AT, voidedByStaffId, voidReason: 'Wrong terms' }}
      role={role}
      viewerId="staff-1"
    />,
  );
}

describe('InvoiceVoidDetails', () => {
  it('shows when and why it was voided', () => {
    const html = render('FINANCE', 'staff-2');
    expect(html).toContain(formatManilaDateTime(VOIDED_AT));
    expect(html).toContain('Wrong terms');
  });

  it('says "You" for the viewer', () => {
    expect(render('FINANCE', 'staff-1')).toContain('>You<');
  });

  it('shows the email to a TENANT_OWNER', () => {
    expect(render('TENANT_OWNER', 'staff-2')).toContain('>owner@example.test<');
  });

  it('says "Staff member" to other roles, without reading admins', () => {
    details.adminsOptions.length = 0;
    const html = render('FINANCE', 'staff-2');
    expect(html).toContain('>Staff member<');
    expect(html).not.toContain('owner@example.test');
    expect(details.adminsOptions).toEqual([{ skip: true }]);
  });
});
