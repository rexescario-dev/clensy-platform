'use client';

import { useLaundryServiceUsageReportQuery } from '@clensy/client';
import {
  REPORT_USAGE_KIND_LABEL_KEYS,
  formatWeightGrams,
  useClensyTranslations,
  type ReportDateRange,
  type ReportUsageKind,
} from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { REPORT_PAGE_SIZE, reportPageOffset } from '../../lib/use-reports-url-state';
import { ReportSection } from './report-section';
import { ReportTable } from './report-table';
import { reportView, useKnownTotalCount } from './report-view';

export interface ServiceUsageSectionProps {
  onPageChange: (page: number) => void;
  page: number;
  range: ReportDateRange;
}

// Services and add-ons on the orders priced in the range (#43 spec §4.6).
export function ServiceUsageSection({ onPageChange, page, range }: ServiceUsageSectionProps) {
  const t = useClensyTranslations('reports');
  const query = useLaundryServiceUsageReportQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: { ...range, paging: { limit: REPORT_PAGE_SIZE, offset: reportPageOffset(page) } },
  });
  const view = reportView(query, (data) => data.laundryServiceUsageReport, (list) => list.nodes.length === 0);
  const totalCount = useKnownTotalCount(range, 'report' in view ? view.report.totalCount : undefined);

  return (
    <ReportSection
      title={t('usage.title')}
      note={t('usage.note')}
      status={view.status}
      onRetry={query.refetch}
      pager={{ onPageChange, page, totalCount }}
    >
      {view.status === 'ready' ? (
        <ReportTable
          label={t('usage.title')}
          rows={view.report.nodes}
          rowKey={(row) => `${row.kind}:${row.itemId}`}
          columns={[
            { header: t('columns.item'), key: 'item', render: (row) => row.name, text: true },
            {
              header: t('columns.kind'),
              key: 'kind',
              render: (row) => t(isUsageKind(row.kind) ? REPORT_USAGE_KIND_LABEL_KEYS[row.kind] : 'usage.otherKind'),
              text: true,
            },
            { header: t('columns.orders'), key: 'orders', render: (row) => row.orderCount },
            { header: t('columns.weight'), key: 'weight', render: (row) => formatWeightGrams(row.weightGrams) },
            { header: t('columns.items'), key: 'items', render: (row) => row.itemCount },
            { header: t('columns.lineAmount'), key: 'lineAmount', render: (row) => formatMinorUnits(row.lineAmountMinorUnits) },
          ]}
        />
      ) : null}
    </ReportSection>
  );
}

// `kind` is a plain string in the schema. Own keys only, so "toString" is
// not a kind.
function isUsageKind(kind: string): kind is ReportUsageKind {
  return Object.hasOwn(REPORT_USAGE_KIND_LABEL_KEYS, kind);
}
