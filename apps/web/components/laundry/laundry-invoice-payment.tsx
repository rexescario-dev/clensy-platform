'use client';

import type { InvoiceForOrderQuery, InvoicePaymentTerms, Role } from '@clensy/client';
import { Button, LoadingState, StatusBadge } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import Link from 'next/link';
import { useId, useState, type ReactNode } from 'react';
import type { LaundryInvoiceView, LaundryPaymentVerb, LaundryPaymentView } from '../../lib/laundry-invoice-payment';
import { formatMinorUnits } from '../../lib/format-price';
import { INVOICE_PAYMENT_STATUS_TONE } from '../../lib/invoice-payment-status';
import type { LaundryMutationLock } from '../../lib/use-laundry-mutation-lock';
import { InvoicePaymentsPanel } from '../billing/invoice-payments-panel';
import { InvoiceVoidAction } from '../billing/invoice-void-action';
import { InvoiceVoidDetails } from '../billing/invoice-void-details';

type Invoice = InvoiceForOrderQuery['invoices']['nodes'][number];
type Translate = (key: string) => string;

// Terms are chosen once, at generation, and never edited (invoices spec
// §4.4). The default matches the drawer (#166).
const PAYMENT_TERMS: readonly InvoicePaymentTerms[] = ['PAY_NOW', 'PAY_ON_COMPLETION', 'PAY_ON_DELIVERY'];
const DEFAULT_TERMS: InvoicePaymentTerms = 'PAY_ON_COMPLETION';

export interface LaundryInvoiceCardProps {
  // Another mutation on the order page holds the page lock (#165): Generate
  // and the terms are disabled, without the "Generating…" label.
  disabled?: boolean;
  failed: boolean;
  // Why it failed; absent or 'generic' shows the generic copy.
  failure?: 'generic' | 'totalTooLarge' | null;
  generating: boolean;
  // `InvoiceForOrder` has a next page: only older void invoices can be past
  // it (#222 decision i).
  hasMoreInvoices?: boolean;
  // The active invoice, selected by status (#222). Set when `view` is `invoice`.
  invoice: Invoice | undefined;
  // Every loaded invoice's number by id, for the "Replaces" link text.
  invoiceNumbersById?: ReadonlyMap<string, string>;
  // The page's shared lock (#39 decision i): the payments panel's writes
  // take it, and its controls are disabled while another mutation holds it.
  lock?: LaundryMutationLock;
  onGenerate: (paymentTerms: InvoicePaymentTerms) => void;
  // Runs after a payment write, so the page refetches `InvoiceForOrder`.
  onPaymentsChanged?: () => Promise<unknown>;
  // Runs after every void attempt (#222 decision h): refetches `InvoiceForOrder`.
  onVoidSettled?: () => Promise<unknown>;
  // #42 decision aa: raised by the pay-on-delivery notice; passed to the
  // active invoice's payments panel, which opens its Record payment dialog.
  recordPaymentRequest?: number;
  // The viewer's role and `currentAdmin.id`, for the payments panel.
  role: Role | undefined;
  view: LaundryInvoiceView;
  viewerId: string | undefined;
  // The order's void invoices, newest first (#222, spec §4.10).
  voidedInvoices?: readonly Invoice[];
}

export interface LaundryOrderPaymentCardProps {
  // Already filtered by the page with `laundryPaymentFailureAlert`
  // (#166 decision k), so it is shown in every view.
  failure: LaundryPaymentVerb | null;
  onRun: (verb: LaundryPaymentVerb) => void;
  pending: boolean;
  view: LaundryPaymentView;
}

// The Invoice card (#166): generate with chosen terms, or the active
// invoice's facts, a link to the billing drawer, the void action (#222) and
// the invoice payments panel (#39), which shows the amounts and status. The
// order's void invoices are listed below (#222, spec §4.10).
export function LaundryInvoiceCard(props: LaundryInvoiceCardProps) {
  const t = useClensyTranslations('laundry');
  const voided = props.voidedInvoices ?? [];
  // #222 spec revision 4, §4.10 point 6: each void attempt raises the
  // targeted invoice's history version, so only that invoice's payments
  // panel reloads its history. Kept per invoice id, so a later void of
  // another invoice never changes this one's value.
  const [historyVersions, setHistoryVersions] = useState<Readonly<Record<string, number>>>({});
  const { invoice, onVoidSettled } = props;
  const settleVoid =
    onVoidSettled && invoice
      ? () => {
          const id = invoice.id;
          setHistoryVersions((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
          return onVoidSettled();
        }
      : undefined;
  return (
    <Card title={t('order.invoice.title')}>
      <InvoiceBody {...props} historyVersions={historyVersions} onVoidSettled={settleVoid} t={t} />
      {voided.length > 0 || props.hasMoreInvoices ? (
        <VoidHistory
          hasMore={props.hasMoreInvoices ?? false}
          historyVersions={historyVersions}
          invoices={voided}
          lock={props.lock}
          role={props.role}
          t={t}
          viewerId={props.viewerId}
          onPaymentsChanged={props.onPaymentsChanged}
        />
      ) : null}
    </Card>
  );
}

// The Order payment card (#166): the next order-level payment verb. Marking
// the order paid or awaiting payment changes its status only; it is not the
// invoice's payment status (lifecycle spec §8.4.4).
export function LaundryOrderPaymentCard({ failure, onRun, pending, view }: LaundryOrderPaymentCardProps) {
  const t = useClensyTranslations('laundry');
  return (
    <Card title={t('order.payment.title')}>
      <p className="mt-2 text-slate-600">{t('order.payment.explanation')}</p>
      {view === 'paid' ? <p className="mt-3">{t('order.payment.paid')}</p> : null}
      {view === 'choose' ? <p className="mt-3">{t('order.payment.choose')}</p> : null}
      {view === 'choose' || view === 'markPaid' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" disabled={pending} onClick={() => onRun('markPaid')}>
            {t('actions.markPaid')}
          </Button>
          {view === 'choose' ? (
            <Button type="button" variant="secondary" disabled={pending} onClick={() => onRun('markAwaitingPayment')}>
              {t('actions.markAwaitingPayment')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {failure ? (
        <p role="alert" className="mt-3 text-red-600">
          {t(`failure.${failure}`)}
        </p>
      ) : null}
    </Card>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-slate-200 p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {children}
    </div>
  );
}

function GenerateForm({
  disabled,
  failed,
  failure,
  generating,
  onGenerate,
  t,
}: {
  disabled: boolean;
  failed: boolean;
  failure?: 'generic' | 'totalTooLarge' | null;
  generating: boolean;
  onGenerate: (paymentTerms: InvoicePaymentTerms) => void;
  t: Translate;
}) {
  const [terms, setTerms] = useState<InvoicePaymentTerms>(DEFAULT_TERMS);
  // Per instance, so two mounted forms never share an id or a radio group.
  const prefix = useId();
  return (
    <div className="mt-3 flex flex-col gap-3">
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-slate-700">{t('order.invoice.terms')}</legend>
        {PAYMENT_TERMS.map((option) => {
          const id = `${prefix}-terms-${option}`;
          return (
            <div key={option} className="flex items-start gap-2">
              <input
                id={id}
                type="radio"
                name={`${prefix}-terms`}
                value={option}
                checked={terms === option}
                disabled={generating || disabled}
                aria-describedby={`${id}-help`}
                className="mt-1 focus:ring-2 focus:ring-slate-400"
                onChange={() => setTerms(option)}
              />
              <div>
                <label htmlFor={id} className="font-medium text-slate-900">
                  {t(`paymentTerms.${option}`)}
                </label>
                <p id={`${id}-help`} className="text-slate-600">
                  {t(`order.invoice.termsHelp.${option}`)}
                </p>
              </div>
            </div>
          );
        })}
      </fieldset>
      <div>
        <Button type="button" disabled={generating || disabled} onClick={() => onGenerate(terms)}>
          {t(generating ? 'order.invoice.generating' : 'actions.generateInvoice')}
        </Button>
      </div>
      {failed ? (
        <p role="alert" className="text-red-600">
          {t(failure === 'totalTooLarge' ? 'failure.generateInvoiceTotalTooLarge' : 'failure.generateInvoice')}
        </p>
      ) : null}
    </div>
  );
}

function InvoiceBody({
  disabled = false,
  failed,
  failure,
  generating,
  historyVersions,
  invoice,
  invoiceNumbersById,
  lock,
  onGenerate,
  onPaymentsChanged,
  onVoidSettled,
  recordPaymentRequest,
  role,
  t,
  view,
  viewerId,
}: LaundryInvoiceCardProps & { historyVersions: Readonly<Record<string, number>>; t: Translate }) {
  switch (view) {
    case 'error':
      return <p className="mt-3 text-red-600">{t('order.invoice.error')}</p>;
    case 'generate':
      return <GenerateForm disabled={disabled} failed={failed} failure={failure} generating={generating} t={t} onGenerate={onGenerate} />;
    case 'invoice':
      return invoice ? (
        <div className="mt-3 flex flex-col gap-4">
          <InvoiceFacts invoice={invoice} invoiceNumbersById={invoiceNumbersById} t={t} />
          {onVoidSettled ? <InvoiceVoidAction invoice={invoice} lock={lock} role={role} onSettled={onVoidSettled} /> : null}
          <InvoicePaymentsPanel
            historyVersion={historyVersions[invoice.id] ?? 0}
            invoiceId={invoice.id}
            lock={lock}
            recordPaymentRequest={recordPaymentRequest}
            role={role}
            viewerId={viewerId}
            onChanged={onPaymentsChanged}
          />
        </div>
      ) : null;
    case 'loading':
      return (
        <div className="mt-3">
          <LoadingState />
        </div>
      );
    case 'none':
      return <p className="mt-3">{t('order.invoice.none')}</p>;
    case 'unresolved':
      return null;
  }
}

// The invoice's number and terms, its discount when it has one (#40), and
// the billing link (#166). The total and
// status are shown by the payments panel below (#39 planning decision o). A
// replacement links to its predecessor (#222, spec §4.10).
function InvoiceFacts({
  invoice,
  invoiceNumbersById,
  t,
}: {
  invoice: Invoice;
  invoiceNumbersById: ReadonlyMap<string, string> | undefined;
  t: Translate;
}) {
  const predecessor = invoice.replacesInvoiceId;
  const predecessorNumber = predecessor ? invoiceNumbersById?.get(predecessor) : undefined;
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">{t('order.invoice.number')}</dt>
          <dd className="font-medium text-slate-900">{invoice.invoiceNumber}</dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('order.invoice.terms')}</dt>
          <dd className="font-medium text-slate-900">{t(`paymentTerms.${invoice.paymentTerms}`)}</dd>
        </div>
        {/* #40 spec §4.12: the applied promotion's discount, only above 0. */}
        {invoice.discountMinorUnits > 0 ? (
          <div className="sm:col-span-2">
            <dt className="text-slate-500">{t('order.invoice.discount')}</dt>
            <dd className="font-medium text-slate-900">
              <span data-discount-amount>{formatMinorUnits(invoice.discountMinorUnits)}</span>
              {invoice.discountDescription ? (
                <span data-discount-description className="block text-sm font-normal text-slate-600">
                  {invoice.discountDescription}
                </span>
              ) : null}
            </dd>
          </div>
        ) : null}
      </dl>
      {predecessor ? (
        <Link href={`/app/billing?detail=${encodeURIComponent(predecessor)}`} className="text-slate-900 underline">
          {predecessorNumber
            ? t('voiding.replaces').replace('{number}', predecessorNumber)
            : t('voiding.replacesUnknown')}
        </Link>
      ) : null}
      <Link href={`/app/billing?detail=${encodeURIComponent(invoice.id)}`} className="text-slate-900 underline">
        {t('order.invoice.open')}
      </Link>
    </div>
  );
}

// The order's void invoices, newest first, each with its void details and
// read-only payment history (#222, spec §4.10). The payments panel's own
// gating hides record and refund on a VOID invoice.
function VoidHistory({
  hasMore,
  historyVersions,
  invoices,
  lock,
  onPaymentsChanged,
  role,
  t,
  viewerId,
}: {
  hasMore: boolean;
  historyVersions: Readonly<Record<string, number>>;
  invoices: readonly Invoice[];
  lock: LaundryMutationLock | undefined;
  onPaymentsChanged: (() => Promise<unknown>) | undefined;
  role: Role | undefined;
  t: Translate;
  viewerId: string | undefined;
}) {
  return (
    <div className="mt-6 flex flex-col gap-4 border-t border-slate-200 pt-4">
      <h4 className="text-sm font-semibold text-slate-900">{t('voiding.history')}</h4>
      <ul className="flex flex-col gap-4">
        {invoices.map((invoice) => (
          <li key={invoice.id} className="flex flex-col gap-3 rounded-md border border-slate-200 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Link
                href={`/app/billing?detail=${encodeURIComponent(invoice.id)}`}
                className="font-medium text-slate-900 underline"
              >
                {invoice.invoiceNumber}
              </Link>
              <StatusBadge
                label={t(`invoicePaymentStatus.${invoice.paymentStatus}`)}
                tone={INVOICE_PAYMENT_STATUS_TONE[invoice.paymentStatus]}
              />
            </div>
            <InvoiceVoidDetails invoice={invoice} role={role} viewerId={viewerId} />
            <InvoicePaymentsPanel
              historyVersion={historyVersions[invoice.id] ?? 0}
              invoiceId={invoice.id}
              lock={lock}
              role={role}
              viewerId={viewerId}
              onChanged={onPaymentsChanged}
            />
          </li>
        ))}
      </ul>
      {hasMore ? <p className="text-sm text-slate-600">{t('voiding.moreHistory')}</p> : null}
    </div>
  );
}
