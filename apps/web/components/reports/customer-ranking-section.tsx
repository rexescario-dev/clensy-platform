'use client';

import { useLaundryCustomerRankingQuery } from '@clensy/client';
import {
  REPORT_RANKING_ORDERS,
  REPORT_RANKING_ORDER_LABEL_KEYS,
  useClensyTranslations,
  type ReportDateRange,
  type ReportRankingOrder,
} from '@clensy/web';
import Link from 'next/link';
import { formatMinorUnits } from '../../lib/format-price';
import { REPORT_PAGE_SIZE, reportPageOffset } from '../../lib/use-reports-url-state';
import { ReportSection } from './report-section';
import { ReportSelect } from './report-select';
import { ReportTable } from './report-table';
import { reportView, useKnownTotalCount } from './report-view';

export interface CustomerRankingSectionProps {
  // Whether the viewer may open a customer; otherwise names are plain text.
  linkCustomers: boolean;
  onOrderChange: (order: ReportRankingOrder) => void;
  onPageChange: (page: number) => void;
  order: ReportRankingOrder;
  page: number;
  range: ReportDateRange;
}

// Customers by money kept or by orders in the range (#43 spec §4.8).
export function CustomerRankingSection({
  linkCustomers,
  onOrderChange,
  onPageChange,
  order,
  page,
  range,
}: CustomerRankingSectionProps) {
  const t = useClensyTranslations('reports');
  const query = useLaundryCustomerRankingQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: { ...range, order, paging: { limit: REPORT_PAGE_SIZE, offset: reportPageOffset(page) } },
  });
  const view = reportView(query, (data) => data.laundryCustomerRanking, (list) => list.nodes.length === 0);
  const totalCount = useKnownTotalCount(range, 'report' in view ? view.report.totalCount : undefined);

  return (
    <ReportSection
      title={t('ranking.title')}
      status={view.status}
      onRetry={query.refetch}
      pager={{ onPageChange, page, totalCount }}
      controls={
        <ReportSelect
          label={t('ranking.order')}
          value={order}
          onChange={onOrderChange}
          options={REPORT_RANKING_ORDERS.map((value) => ({ label: t(REPORT_RANKING_ORDER_LABEL_KEYS[value]), value }))}
        />
      }
    >
      {view.status === 'ready' ? (
        <ReportTable
          label={t('ranking.title')}
          rows={view.report.nodes}
          rowKey={(row) => row.customerId}
          columns={[
            {
              header: t('columns.customer'),
              key: 'customer',
              render: (row) =>
                linkCustomers ? (
                  <Link className="text-primary underline underline-offset-4" href={customerHref(row.customerId)}>
                    {row.customerName}
                  </Link>
                ) : (
                  row.customerName
                ),
              text: true,
            },
            { header: t('columns.received'), key: 'received', render: (row) => formatMinorUnits(row.receivedMinorUnits) },
            { header: t('columns.refunded'), key: 'refunded', render: (row) => formatMinorUnits(row.refundedMinorUnits) },
            { header: t('columns.kept'), key: 'kept', render: (row) => formatMinorUnits(row.keptMinorUnits) },
            { header: t('columns.createdOrders'), key: 'orders', render: (row) => row.orderCount },
          ]}
        />
      ) : null}
    </ReportSection>
  );
}

// The customers page opens the customer named by `detail`.
function customerHref(customerId: string): string {
  return `/app/customers?detail=${encodeURIComponent(customerId)}`;
}
