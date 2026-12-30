'use client';

import { useLaundryPromotionUsageReportQuery } from '@clensy/client';
import { useClensyTranslations, type ReportDateRange } from '@clensy/web';
import { formatMinorUnits } from '../../lib/format-price';
import { REPORT_PAGE_SIZE, reportPageOffset } from '../../lib/use-reports-url-state';
import { ReportSection } from './report-section';
import { ReportTable } from './report-table';
import { reportView, useKnownTotalCount } from './report-view';

export interface PromotionUsageSectionProps {
  onPageChange: (page: number) => void;
  page: number;
  range: ReportDateRange;
}

// Discounts on the invoices billed in the range, by promotion (#43 spec §4.7).
export function PromotionUsageSection({ onPageChange, page, range }: PromotionUsageSectionProps) {
  const t = useClensyTranslations('reports');
  const query = useLaundryPromotionUsageReportQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: { ...range, paging: { limit: REPORT_PAGE_SIZE, offset: reportPageOffset(page) } },
  });
  const view = reportView(query, (data) => data.laundryPromotionUsageReport, (list) => list.nodes.length === 0);
  const totalCount = useKnownTotalCount(range, 'report' in view ? view.report.totalCount : undefined);

  return (
    <ReportSection
      title={t('promotions.title')}
      note={t('promotions.note')}
      status={view.status}
      onRetry={query.refetch}
      pager={{ onPageChange, page, totalCount }}
    >
      {view.status === 'ready' ? (
        <ReportTable
          label={t('promotions.title')}
          rows={view.report.nodes}
          rowKey={(row) => row.promotionId}
          columns={[
            { header: t('columns.promotion'), key: 'promotion', render: (row) => row.name, text: true },
            { header: t('columns.code'), key: 'code', render: (row) => row.code ?? t('promotions.noCode'), text: true },
            { header: t('columns.invoices'), key: 'invoices', render: (row) => row.invoiceCount },
            { header: t('columns.customers'), key: 'customers', render: (row) => row.customerCount },
            { header: t('columns.discount'), key: 'discount', render: (row) => formatMinorUnits(row.discountMinorUnits) },
          ]}
        />
      ) : null}
    </ReportSection>
  );
}
