'use client';

import { useLaundryPaymentReportQuery } from '@clensy/client';
import { REPORT_PAYMENT_METHOD_LABEL_KEYS, useClensyTranslations, type ReportDateRange } from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { ReportFigures } from './report-figures';
import { ReportSection } from './report-section';
import { ReportTable } from './report-table';
import { reportView } from './report-view';

// Money that moved in the range, by payment method (#43 spec §4.4).
export function PaymentMethodsSection({ range }: { range: ReportDateRange }) {
  const t = useClensyTranslations('reports');
  const tLaundry = useClensyTranslations('laundry');
  const query = useLaundryPaymentReportQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: range,
  });
  const view = reportView(
    query,
    (data) => data.laundryPaymentReport,
    (report) => report.receivedMinorUnits === 0 && report.refundedMinorUnits === 0,
  );

  return (
    <ReportSection title={t('payments.title')} note={t('payments.note')} status={view.status} onRetry={query.refetch}>
      {view.status === 'ready' ? (
        <>
          <ReportFigures
            figures={[
              { label: t('columns.received'), value: formatMinorUnits(view.report.receivedMinorUnits) },
              { label: t('columns.refunded'), value: formatMinorUnits(view.report.refundedMinorUnits) },
              { label: t('columns.kept'), value: formatMinorUnits(view.report.keptMinorUnits) },
            ]}
          />
          <ReportTable
            label={t('payments.title')}
            rows={view.report.methods}
            rowKey={(row) => row.method}
            columns={[
              {
                header: t('columns.method'),
                key: 'method',
                render: (row) => tLaundry(REPORT_PAYMENT_METHOD_LABEL_KEYS[row.method]),
                text: true,
              },
              { header: t('columns.received'), key: 'received', render: (row) => formatMinorUnits(row.receivedMinorUnits) },
              { header: t('columns.refunded'), key: 'refunded', render: (row) => formatMinorUnits(row.refundedMinorUnits) },
              { header: t('columns.kept'), key: 'kept', render: (row) => formatMinorUnits(row.keptMinorUnits) },
            ]}
          />
        </>
      ) : null}
    </ReportSection>
  );
}
