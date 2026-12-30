'use client';

import { useLaundryDeliveryReportQuery } from '@clensy/client';
import { REPORT_LOGISTICS_DIRECTION_LABEL_KEYS, useClensyTranslations, type ReportDateRange } from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { ReportSection } from './report-section';
import { ReportTable } from './report-table';
import { reportView } from './report-view';

// Trips and the fees billed for them, by direction (#43 spec §4.9).
export function DeliveriesSection({ range }: { range: ReportDateRange }) {
  const t = useClensyTranslations('reports');
  const tLaundry = useClensyTranslations('laundry');
  const query = useLaundryDeliveryReportQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: range,
  });
  const view = reportView(
    query,
    (data) => data.laundryDeliveryReport,
    (report) =>
      report.directions.every(
        (row) =>
          row.requestedCount === 0 &&
          row.completedCount === 0 &&
          row.failedCount === 0 &&
          row.cancelledCount === 0 &&
          row.feesBilledMinorUnits === 0,
      ),
  );

  return (
    <ReportSection title={t('deliveries.title')} note={t('deliveries.note')} status={view.status} onRetry={query.refetch}>
      {view.status === 'ready' ? (
        <ReportTable
          label={t('deliveries.title')}
          rows={view.report.directions}
          rowKey={(row) => row.direction}
          columns={[
            {
              header: t('columns.direction'),
              key: 'direction',
              render: (row) => tLaundry(REPORT_LOGISTICS_DIRECTION_LABEL_KEYS[row.direction]),
              text: true,
            },
            { header: t('columns.requested'), key: 'requested', render: (row) => row.requestedCount },
            { header: t('columns.completed'), key: 'completed', render: (row) => row.completedCount },
            { header: t('columns.failed'), key: 'failed', render: (row) => row.failedCount },
            { header: t('columns.cancelled'), key: 'cancelled', render: (row) => row.cancelledCount },
            { header: t('columns.feesBilled'), key: 'feesBilled', render: (row) => formatMinorUnits(row.feesBilledMinorUnits) },
          ]}
        />
      ) : null}
    </ReportSection>
  );
}
