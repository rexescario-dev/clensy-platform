'use client';

import { useLaundryCustomerActivityQuery } from '@clensy/client';
import { useClensyTranslations, type ReportDateRange } from '@clensy/web';
import { ReportFigures } from './report-figures';
import { ReportSection } from './report-section';
import { reportView } from './report-view';

// How many customers ordered and paid in the range (#43 spec §4.8).
export function CustomerActivitySection({ range }: { range: ReportDateRange }) {
  const t = useClensyTranslations('reports');
  const query = useLaundryCustomerActivityQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: range,
  });
  const view = reportView(
    query,
    (data) => data.laundryCustomerActivity,
    (report) => report.createdOrderCount === 0 && report.customersWhoPaidCount === 0,
  );

  return (
    <ReportSection title={t('activity.title')} status={view.status} onRetry={query.refetch}>
      {view.status === 'ready' ? (
        <ReportFigures
          figures={[
            { label: t('activity.withOrders'), value: String(view.report.customersWithOrdersCount) },
            { label: t('activity.whoPaid'), value: String(view.report.customersWhoPaidCount) },
            { label: t('activity.createdOrders'), value: String(view.report.createdOrderCount) },
          ]}
        />
      ) : null}
    </ReportSection>
  );
}
