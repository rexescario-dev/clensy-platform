'use client';

import { useActiveInvoicesForOrdersQuery, useCustomerLaundryOrdersQuery } from '@clensy/client';
import { DataTable, StatusBadge } from '@clensy/ui';
import type { DataTableColumn } from '@clensy/ui';
import { LAUNDRY_STATUS_TONE, useClensyTranslations, type LaundryOrderStatus } from '@clensy/web';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  laundryHistoryRow,
  type HistoryInvoices,
  type HistoryRowView,
} from '../../lib/customer-laundry-history';
import { formatMinorUnits } from '../../lib/format-price';
import { INVOICE_PAYMENT_STATUS_TONE } from '../../lib/invoice-payment-status';
import {
  formatLaundryOrderTime,
  laundryOrderHref,
  resolvedInvoiceNodes,
  resolvedQueryData,
} from '../../lib/laundry-order-page';

const PAGE_SIZE = 10;

type HistoryTableRow = {
  id: string;
  createdAt: unknown;
  status: LaundryOrderStatus;
  view: HistoryRowView;
  [key: string]: unknown;
};

// The customer drawer's laundry history (#41; Customer History & Loyalty
// spec §4.7): one page of the customer's orders, then the active invoices of
// that page's orders. Rows show as soon as the orders load; the invoice
// cells say they are loading or unavailable until the invoices do. Render it
// with `key={customerId}`, so another customer starts on page 1.
export function CustomerLaundryHistory({ customerId }: { customerId: string }) {
  const t = useClensyTranslations('customers');
  const tLaundry = useClensyTranslations('laundry');
  const router = useRouter();
  const [page, setPage] = useState(1);

  const ordersQuery = useCustomerLaundryOrdersQuery({
    fetchPolicy: 'network-only',
    variables: { customerId, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE },
  });
  const orders = resolvedQueryData(ordersQuery)?.laundryOrders.nodes ?? [];
  const orderIds = orders.map((order) => order.id);
  const invoicesQuery = useActiveInvoicesForOrdersQuery({
    fetchPolicy: 'network-only',
    skip: orderIds.length === 0,
    variables: { laundryOrderIds: orderIds },
  });
  const invoices = historyInvoices(invoicesQuery);
  // The last known count keeps the pager in place while a page loads.
  const totalCount = (ordersQuery.data ?? ordersQuery.previousData)?.laundryOrders.totalCount ?? 0;

  const rows: HistoryTableRow[] = orders.map((order) => ({
    id: order.id,
    createdAt: order.createdAt,
    status: order.status,
    view: laundryHistoryRow({ id: order.id, totalMinorUnits: order.totalMinorUnits ?? null }, invoices),
  }));

  // Each invoice-derived cell: its value once the invoices are known, and
  // until then only that they are loading or unavailable.
  function invoiceCell(view: HistoryRowView, known: (view: KnownRowView) => ReactNode): ReactNode {
    if (view.kind === 'loading') return <span className="text-slate-500">{t('history.invoicesLoading')}</span>;
    if (view.kind === 'unavailable') return <span className="text-slate-500">{t('history.invoicesUnavailable')}</span>;
    return known(view);
  }

  const statusCell = (row: HistoryTableRow) => (
    <StatusBadge label={tLaundry(`status.${row.status}`)} tone={LAUNDRY_STATUS_TONE[row.status]} />
  );

  const paymentCell = (row: HistoryTableRow) =>
    invoiceCell(row.view, (view) =>
      view.kind === 'invoiced' ? (
        <StatusBadge
          label={tLaundry(`invoicePaymentStatus.${view.paymentStatus}`)}
          tone={INVOICE_PAYMENT_STATUS_TONE[view.paymentStatus]}
        />
      ) : (
        t('history.notInvoiced')
      ),
    );

  const totalCell = (row: HistoryTableRow) =>
    invoiceCell(row.view, (view) => (view.totalMinorUnits === null ? '—' : formatMinorUnits(view.totalMinorUnits)));

  const dueCell = (row: HistoryTableRow) =>
    invoiceCell(row.view, (view) => {
      if (view.kind !== 'invoiced' || view.due.kind === 'none') return '—';
      return view.due.kind === 'overpaid'
        ? tLaundry('payments.overpaidBy').replace('{amount}', formatMinorUnits(view.due.minorUnits))
        : formatMinorUnits(view.due.minorUnits);
    });

  const columns: DataTableColumn<HistoryTableRow>[] = [
    { header: t('history.columns.order'), key: 'order', render: (row) => <OrderId id={row.id} /> },
    { header: t('history.columns.created'), key: 'created', render: (row) => formatLaundryOrderTime(row.createdAt) },
    { header: t('history.columns.status'), key: 'status', render: statusCell },
    { header: t('history.columns.total'), key: 'total', render: totalCell },
    { header: t('history.columns.payment'), key: 'payment', render: paymentCell },
    { header: t('history.columns.due'), key: 'due', render: dueCell },
  ];

  // Content only: `DataTable` makes the whole card the hit target.
  function renderMobileRow(row: HistoryTableRow) {
    return (
      <div className="flex min-w-0 flex-col gap-1 rounded-md border border-slate-200 p-3 text-sm text-slate-600">
        <div className="flex items-start justify-between gap-2">
          <span className="font-medium text-slate-900">
            <OrderId id={row.id} />
          </span>
          {statusCell(row)}
        </div>
        <span>{formatLaundryOrderTime(row.createdAt)}</span>
        <span>
          {t('history.columns.total')}: {totalCell(row)}
        </span>
        <span>
          {t('history.columns.payment')}: {paymentCell(row)}
        </span>
        <span>
          {t('history.columns.due')}: {dueCell(row)}
        </span>
      </div>
    );
  }

  return (
    <section aria-label={t('history.title')}>
      <h3 className="mb-4 text-sm font-semibold text-slate-900">{t('history.title')}</h3>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        emptyMessage={t('history.empty')}
        loading={ordersQuery.loading}
        error={ordersQuery.error ? t('history.error') : undefined}
        onRowClick={(row) => router.push(laundryOrderHref(row.id))}
        mobileRow={renderMobileRow}
        pagination={{ onPageChange: setPage, page, pageSize: PAGE_SIZE, totalCount }}
      />
    </section>
  );
}

type KnownRowView = Extract<HistoryRowView, { kind: 'invoiced' | 'notInvoiced' }>;

function historyInvoices(query: ReturnType<typeof useActiveInvoicesForOrdersQuery>): HistoryInvoices {
  const invoices = resolvedInvoiceNodes(query);
  if (invoices !== undefined) return { invoices, kind: 'ready' };
  return { kind: query.loading ? 'loading' : 'unavailable' };
}

// A short label; the full id stays in `title` and for screen readers, as in
// the laundry list.
function OrderId({ id }: { id: string }) {
  return (
    <span className="font-mono text-xs" title={id}>
      <span aria-hidden="true">{id.slice(0, 8)}</span>
      <span className="sr-only">{id}</span>
    </span>
  );
}
