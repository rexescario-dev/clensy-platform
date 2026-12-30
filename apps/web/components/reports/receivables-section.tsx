'use client';

import { useLaundryReceivablesReportQuery, type InvoicePaymentStatus } from '@clensy/client';
import { REPORT_INVOICE_PAYMENT_STATUS_LABEL_KEYS, useClensyTranslations, type ReportDateRange } from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { ReportFigures } from './report-figures';
import { ReportSection } from './report-section';
import { ReportTable } from './report-table';
import { reportView } from './report-view';

// How the invoices billed in the range stand now (#43 spec §4.5).
export function ReceivablesSection({ range }: { range: ReportDateRange }) {
  const t = useClensyTranslations('reports');
  const tLaundry = useClensyTranslations('laundry');
  const query = useLaundryReceivablesReportQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: range,
  });
  const view = reportView(
    query,
    (data) => data.laundryReceivablesReport,
    (report) => report.statuses.every((row) => row.invoiceCount === 0),
  );

  return (
    <ReportSection title={t('receivables.title')} note={t('receivables.note')} status={view.status} onRetry={query.refetch}>
      {view.status === 'ready' ? (
        <>
          <ReportFigures
            figures={[
              { label: t('receivables.outstanding'), value: formatMinorUnits(view.report.outstandingMinorUnits) },
              { label: t('receivables.credit'), value: formatMinorUnits(view.report.creditMinorUnits) },
            ]}
          />
          <ReportTable
            label={t('receivables.title')}
            rows={view.report.statuses}
            rowKey={(row) => row.paymentStatus}
            columns={[
              {
                header: t('columns.paymentStatus'),
                key: 'paymentStatus',
                render: (row) => tLaundry(paymentStatusLabelKey(row.paymentStatus)),
                text: true,
              },
              { header: t('columns.invoices'), key: 'invoices', render: (row) => row.invoiceCount },
              { header: t('columns.net'), key: 'net', render: (row) => formatMinorUnits(row.netMinorUnits) },
              { header: t('columns.paidToDate'), key: 'paidToDate', render: (row) => formatMinorUnits(row.amountPaidMinorUnits) },
            ]}
          />
        </>
      ) : null}
    </ReportSection>
  );
}

// The schema's type has `VOID`, which this report never returns (spec §4.5).
function paymentStatusLabelKey(status: InvoicePaymentStatus): string {
  return status === 'VOID' ? 'invoicePaymentStatus.VOID' : REPORT_INVOICE_PAYMENT_STATUS_LABEL_KEYS[status];
}
