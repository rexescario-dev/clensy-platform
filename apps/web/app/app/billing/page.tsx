'use client';

import { useCurrentAdminQuery, useInvoiceForOrderQuery, useInvoiceQuery, useInvoicesQuery } from '@clensy/client';
import type { InvoicePaymentStatus } from '@clensy/client';
import {
  DataTable,
  DetailDrawer,
  ErrorState,
  LoadingState,
  PageHeader,
  StatusBadge,
} from '@clensy/ui';
import type { DataTableColumn } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { InvoicePaymentsPanel } from '../../../components/billing/invoice-payments-panel';
import { InvoiceVoidAction } from '../../../components/billing/invoice-void-action';
import { InvoiceVoidDetails } from '../../../components/billing/invoice-void-details';
import { formatMinorUnits } from '../../../lib/format-price';
import { amountDueView } from '../../../lib/invoice-payments';
import { INVOICE_PAYMENT_STATUS_TONE } from '../../../lib/invoice-payment-status';
import { useDetailDrawer } from '../../../lib/use-detail-drawer';

type Translate = (key: string) => string;

type InvoiceRow = {
  id: string;
  invoiceNumber: string;
  totalMinorUnits: number;
  amountDueMinorUnits: number;
  paymentStatus: InvoicePaymentStatus;
  issueDate: unknown;
  customer: { id: string; fullName: string };
  [key: string]: unknown;
};

function formatDate(value: unknown): string {
  const d = new Date(value as string);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
}

// An overpaid invoice's due is negative (#39 spec §4.10): it reads
// "Overpaid by ₱x", never a bare negative amount. A void invoice shows no
// amount due (#222; Invoice Voiding spec §4.10).
function formatAmountDue(amountDueMinorUnits: number, paymentStatus: InvoicePaymentStatus, t: Translate): string {
  const due = amountDueView(amountDueMinorUnits, paymentStatus);
  if (due.kind === 'none') return '—';
  return due.kind === 'overpaid'
    ? t('payments.overpaidBy').replace('{amount}', formatMinorUnits(due.minorUnits))
    : formatMinorUnits(due.minorUnits);
}

export default function BillingPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <BillingPageContent />
    </Suspense>
  );
}

function BillingPageContent() {
  const t = useClensyTranslations('laundry');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const invoicesQuery = useInvoicesQuery({
    fetchPolicy: 'network-only',
    variables: { paging: { limit: pageSize, offset: (page - 1) * pageSize } },
  });
  const { activeId, open: openDetail, close: closeDetail } = useDetailDrawer();

  const columns: DataTableColumn<InvoiceRow>[] = [
    { header: 'Invoice', key: 'number', render: (r) => r.invoiceNumber },
    { header: 'Customer', key: 'customer', render: (r) => r.customer.fullName },
    {
      header: 'Total',
      key: 'total',
      render: (r) => formatMinorUnits(r.totalMinorUnits),
    },
    {
      header: 'Amount due',
      key: 'due',
      render: (r) => formatAmountDue(r.amountDueMinorUnits, r.paymentStatus, t),
    },
    {
      header: 'Payment',
      key: 'status',
      render: (r) => (
        <StatusBadge
          label={t(`invoicePaymentStatus.${r.paymentStatus}`)}
          tone={INVOICE_PAYMENT_STATUS_TONE[r.paymentStatus]}
        />
      ),
    },
    { header: 'Issued', key: 'issued', render: (r) => formatDate(r.issueDate) },
  ];

  const rows = (invoicesQuery.data?.invoices.nodes ?? []) as InvoiceRow[];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Invoices" />

      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        emptyMessage="No invoices."
        loading={invoicesQuery.loading}
        error={invoicesQuery.error ? 'Unable to load invoices.' : undefined}
        onRowClick={(r) => openDetail(r.id)}
        pagination={{
          onPageChange: setPage,
          page,
          pageSize,
          totalCount: invoicesQuery.data?.invoices.totalCount ?? 0,
        }}
      />

      {activeId ? (
        <InvoiceDetailDrawer
          id={activeId}
          onClose={closeDetail}
          onPaymentsChanged={() => invoicesQuery.refetch()}
        />
      ) : null}
    </div>
  );
}

function InvoiceDetailDrawer({
  id,
  onClose,
  onPaymentsChanged,
}: {
  id: string;
  onClose: () => void;
  // Refetches the list, so its status and amount due follow a payment.
  onPaymentsChanged: () => Promise<unknown>;
}) {
  const t = useClensyTranslations('laundry');
  const { data, loading, error, refetch } = useInvoiceQuery({
    fetchPolicy: 'network-only',
    variables: { id },
  });
  const { data: adminData } = useCurrentAdminQuery();
  const invoice = data?.invoice;
  // #222 decision l: the order's invoices, for "Replaced by" and the
  // predecessor's number. Network-only, so a replacement generated
  // elsewhere is never stale.
  const orderInvoices = useInvoiceForOrderQuery({
    fetchPolicy: 'network-only',
    skip: !invoice,
    variables: { laundryOrderId: invoice?.laundryOrderId ?? '' },
  });
  const siblings = orderInvoices.data?.invoices.nodes ?? [];

  // After a payment write or a void attempt: the drawer's invoice and the
  // list (#39; #222 decision h).
  function refetchInvoices() {
    return Promise.all([refetch(), onPaymentsChanged()]);
  }

  // #222 spec revision 4, §4.10 point 6: every void attempt also reloads the
  // payments panel's history, which stays mounted when the invoice is voided.
  const [historyVersion, setHistoryVersion] = useState(0);
  function settleVoid() {
    setHistoryVersion((current) => current + 1);
    return refetchInvoices();
  }

  if (loading) {
    return (
      <DetailDrawer open onClose={onClose} title="Invoice">
        <LoadingState />
      </DetailDrawer>
    );
  }
  if (error || !invoice) {
    return (
      <DetailDrawer open onClose={onClose} title="Invoice">
        <ErrorState message="Unable to load invoice." />
      </DetailDrawer>
    );
  }

  const role = adminData?.currentAdmin.role;
  const viewerId = adminData?.currentAdmin.id;
  const successor = siblings.find((node) => node.replacesInvoiceId === invoice.id);
  const predecessorNumber = invoice.replacesInvoiceId
    ? siblings.find((node) => node.id === invoice.replacesInvoiceId)?.invoiceNumber
    : undefined;

  return (
    <DetailDrawer open onClose={onClose} title={invoice.invoiceNumber}>
      <div className="flex flex-col gap-6">
        {invoice.replacesInvoiceId || successor || orderInvoices.error ? (
          <div className="flex flex-col gap-1 text-sm">
            {/* #222 M7 observation 3: a failed lookup says so. */}
            {orderInvoices.error ? (
              <p role="alert" className="text-red-600">
                {t('voiding.relatedError')}
              </p>
            ) : null}
            {invoice.replacesInvoiceId ? (
              <Link
                className="text-slate-900 underline"
                href={`/app/billing?detail=${encodeURIComponent(invoice.replacesInvoiceId)}`}
              >
                {predecessorNumber
                  ? t('voiding.replaces').replace('{number}', predecessorNumber)
                  : t('voiding.replacesUnknown')}
              </Link>
            ) : null}
            {successor ? (
              <Link
                className="text-slate-900 underline"
                href={`/app/billing?detail=${encodeURIComponent(successor.id)}`}
              >
                {t('voiding.replacedBy').replace('{number}', successor.invoiceNumber)}
              </Link>
            ) : null}
          </div>
        ) : null}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-500">Customer</dt>
          <dd className="text-slate-900">{invoice.customer.fullName}</dd>
          <dt className="text-slate-500">Laundry order</dt>
          <dd className="text-slate-900">
            <Link
              className="text-slate-900 underline"
              href={`/app/laundry?detail=${invoice.laundryOrderId}`}
            >
              {invoice.laundryOrderId.slice(0, 8)}
            </Link>
          </dd>
          <dt className="text-slate-500">Payment terms</dt>
          <dd className="text-slate-900">{t(`paymentTerms.${invoice.paymentTerms}`)}</dd>
          <dt className="text-slate-500">Issued</dt>
          <dd className="text-slate-900">{formatDate(invoice.issueDate)}</dd>
          <dt className="text-slate-500">Due</dt>
          <dd className="text-slate-900">
            {invoice.dueDate ? formatDate(invoice.dueDate) : '—'}
          </dd>
          <dt className="text-slate-500">Payment status</dt>
          <dd>
            <StatusBadge
              label={t(`invoicePaymentStatus.${invoice.paymentStatus}`)}
              tone={INVOICE_PAYMENT_STATUS_TONE[invoice.paymentStatus]}
            />
          </dd>
        </dl>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <dt className="text-slate-500">Subtotal</dt>
          <dd className="text-slate-900">
            {formatMinorUnits(invoice.subtotalMinorUnits)}
          </dd>
          {/* #40 spec §4.12: the applied promotion's discount, only above 0. */}
          {invoice.discountMinorUnits > 0 ? (
            <>
              <dt className="text-slate-500">{t('order.invoice.discount')}</dt>
              <dd className="text-slate-900">
                <span data-discount-amount>{formatMinorUnits(invoice.discountMinorUnits)}</span>
                {invoice.discountDescription ? (
                  <span data-discount-description className="block text-xs text-slate-500">
                    {invoice.discountDescription}
                  </span>
                ) : null}
              </dd>
            </>
          ) : null}
          <dt className="text-slate-500">Total</dt>
          <dd className="text-slate-900">
            {formatMinorUnits(invoice.totalMinorUnits)}
          </dd>
          <dt className="text-slate-500">Amount paid</dt>
          <dd className="text-slate-900">
            {formatMinorUnits(invoice.amountPaidMinorUnits)}
          </dd>
          <dt className="text-slate-500">Amount due</dt>
          <dd className="text-slate-900">
            {formatAmountDue(invoice.amountDueMinorUnits, invoice.paymentStatus, t)}
          </dd>
        </dl>

        {/* #222 (spec §4.10): void details, or the void action with no page lock (decision j). */}
        {invoice.paymentStatus === 'VOID' ? (
          <InvoiceVoidDetails invoice={invoice} role={role} viewerId={viewerId} />
        ) : (
          <InvoiceVoidAction invoice={invoice} role={role} onSettled={settleVoid} />
        )}

        {/* Below the amount block (#39 spec §4.10, planning decision o). */}
        <InvoicePaymentsPanel
          historyVersion={historyVersion}
          invoiceId={invoice.id}
          role={role}
          viewerId={viewerId}
          onChanged={refetchInvoices}
        />

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Lines</h3>
          <ul className="flex flex-col gap-2 text-sm">
            {invoice.lines.nodes.map((line) => (
              <li
                key={line.id}
                data-invoice-line
                className="rounded-md border border-slate-200 p-2"
              >
                {/* #42 decision ae: a logistics fee line is labelled from its
                    `kind`; an order line keeps its frozen description. */}
                <div data-line-label className="text-slate-900">
                  {line.kind === 'ORDER_LINE' ? line.description : t(`logistics.invoiceLine.${line.kind}`)}
                </div>
                <div className="text-slate-600">
                  {line.unit} · qty {line.quantity} ·{' '}
                  {formatMinorUnits(line.rateMinorUnits)} ·{' '}
                  {formatMinorUnits(line.amountMinorUnits)}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </DetailDrawer>
  );
}
