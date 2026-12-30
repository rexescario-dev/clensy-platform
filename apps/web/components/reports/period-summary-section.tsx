'use client';

import { useLaundryPeriodSummaryQuery, type LaundryPeriodSummaryQuery } from '@clensy/client';
import {
  REPORT_GRANULARITIES,
  REPORT_GRANULARITY_LABEL_KEYS,
  formatWeightGrams,
  useClensyTranslations,
  type ReportDateRange,
  type ReportGranularity,
} from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { formatReportDates } from './report-dates';
import { ReportFigures } from './report-figures';
import { ReportSection } from './report-section';
import { ReportSelect } from './report-select';
import { ReportTable } from './report-table';
import { reportView } from './report-view';

type PeriodSummary = NonNullable<LaundryPeriodSummaryQuery['laundryPeriodSummary']>;
type PeriodFigures = PeriodSummary['totals'];

export interface PeriodSummarySectionProps {
  granularity: ReportGranularity;
  onGranularityChange: (granularity: ReportGranularity) => void;
  range: ReportDateRange;
}

// Billed, received and volume (#43 spec §4.3), for the range and by period.
export function PeriodSummarySection({ granularity, onGranularityChange, range }: PeriodSummarySectionProps) {
  const t = useClensyTranslations('reports');
  const query = useLaundryPeriodSummaryQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: { ...range, granularity },
  });
  const view = reportView(query, (data) => data.laundryPeriodSummary, ({ totals }) => hasNoFigures(totals));

  const columns: { header: string; key: keyof PeriodFigures; format: (value: number) => string }[] = [
    { format: String, header: t('columns.invoices'), key: 'invoiceCount' },
    { format: formatMinorUnits, header: t('columns.gross'), key: 'grossMinorUnits' },
    { format: formatMinorUnits, header: t('columns.fees'), key: 'feesMinorUnits' },
    { format: formatMinorUnits, header: t('columns.subtotal'), key: 'subtotalMinorUnits' },
    { format: formatMinorUnits, header: t('columns.discount'), key: 'discountMinorUnits' },
    { format: formatMinorUnits, header: t('columns.net'), key: 'netMinorUnits' },
    { format: formatMinorUnits, header: t('columns.received'), key: 'receivedMinorUnits' },
    { format: formatMinorUnits, header: t('columns.refunded'), key: 'refundedMinorUnits' },
    { format: formatMinorUnits, header: t('columns.kept'), key: 'keptMinorUnits' },
    { format: String, header: t('columns.orders'), key: 'orderCount' },
    { format: formatWeightGrams, header: t('columns.weight'), key: 'weightGrams' },
  ];
  // The three groups of the same figures, in column order.
  const groups = [
    { columns: columns.slice(0, 6), title: t('summary.billed') },
    { columns: columns.slice(6, 9), title: t('summary.received') },
    { columns: columns.slice(9), title: t('summary.volume') },
  ];

  return (
    <ReportSection
      title={t('summary.title')}
      status={view.status}
      onRetry={query.refetch}
      controls={
        <ReportSelect
          label={t('summary.granularity')}
          value={granularity}
          onChange={onGranularityChange}
          options={REPORT_GRANULARITIES.map((value) => ({ label: t(REPORT_GRANULARITY_LABEL_KEYS[value]), value }))}
        />
      }
    >
      {view.status === 'ready' ? (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            {groups.map((group) => (
              <div key={group.title} className="flex flex-col gap-2 rounded-md border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">{group.title}</h3>
                <ReportFigures
                  figures={group.columns.map(({ format, header, key }) => ({
                    label: header,
                    value: format(view.report.totals[key]),
                  }))}
                />
              </div>
            ))}
          </div>
          <h3 className="text-sm font-semibold text-slate-900">{t('summary.byPeriod')}</h3>
          <ReportTable
            label={t('summary.byPeriod')}
            rows={view.report.buckets}
            rowKey={(bucket) => bucket.startDate}
            columns={[
              {
                header: t('columns.period'),
                key: 'period',
                render: (bucket) => formatReportDates(bucket, t('range.dates')),
                text: true,
              },
              ...columns.map(({ format, header, key }) => ({
                header,
                key,
                render: (bucket: PeriodSummary['buckets'][number]) => format(bucket[key]),
              })),
            ]}
          />
        </>
      ) : null}
    </ReportSection>
  );
}

// Every bucket is part of the totals, and only `kept` can be negative; it is
// 0 when nothing was received or refunded.
function hasNoFigures(totals: PeriodFigures): boolean {
  return (
    totals.invoiceCount === 0 &&
    totals.receivedMinorUnits === 0 &&
    totals.refundedMinorUnits === 0 &&
    totals.orderCount === 0
  );
}
