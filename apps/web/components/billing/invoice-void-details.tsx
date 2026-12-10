'use client';
import { useAdminsQuery, type Role } from '@clensy/client';
import { useClensyTranslations } from '@clensy/web';
import { recordedByLabel } from '../../lib/invoice-payments';
import { formatManilaDateTime } from '../../lib/manila-time';

export interface InvoiceVoidDetailsProps {
  invoice: { voidedAt: unknown; voidedByStaffId: string | null; voidReason: string | null };
  role: Role | undefined;
  viewerId: string | undefined;
}

// When, by whom and why an invoice was voided (spec §4.10). "Voided by"
// follows #39's "recorded by" rule: "You", an email for a TENANT_OWNER, else
// "Staff member".
export function InvoiceVoidDetails({ invoice, role, viewerId }: InvoiceVoidDetailsProps) {
  const t = useClensyTranslations('laundry');
  const admins = useAdminsQuery({ skip: role !== 'TENANT_OWNER' });
  const staffEmails = new Map((admins.data?.admins ?? []).map((admin) => [admin.id, admin.email]));
  const label = recordedByLabel({ recordedByStaffId: invoice.voidedByStaffId, viewerId, staffEmails, viewerRole: role });
  const voidedBy =
    label.kind === 'you' ? t('payments.recordedByYou') : label.kind === 'email' ? label.email : t('payments.recordedByStaff');
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      <dt className="text-slate-500">{t('voiding.voidedAt')}</dt>
      <dd className="text-slate-900">{invoice.voidedAt ? formatManilaDateTime(invoice.voidedAt as string) : '—'}</dd>
      <dt className="text-slate-500">{t('voiding.voidedBy')}</dt>
      <dd className="text-slate-900">{voidedBy}</dd>
      <dt className="text-slate-500">{t('voiding.voidReason')}</dt>
      <dd className="whitespace-pre-wrap break-words text-slate-900">{invoice.voidReason ?? '—'}</dd>
    </dl>
  );
}
