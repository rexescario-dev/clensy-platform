'use client';

import {
  useApplyPromotionToLaundryOrderMutation,
  useLaundryOrderAppliedPromotionQuery,
  useRemovePromotionFromLaundryOrderMutation,
  useSelectablePromotionsForLaundryOrderQuery,
  type AppliedPromotionDetailFragment,
  type PromotionRowFragment,
} from '@clensy/client';
import { Button, ConfirmDialog, FormField, LoadingState, useToast } from '@clensy/ui';
import {
  orderTotalAfterDiscount,
  promotionDiscountLabel,
  useClensyTranslations,
  type LaundryOrderStatus,
  type PromotionRefusalReason,
} from '@clensy/web';
import { useEffect, useRef, useState, type FormEvent, type ReactNode, type Ref } from 'react';
import { formatMinorUnits } from '../../lib/format-price';
import { graphQLErrorReason } from '../../lib/graphql-error-message';
import {
  isBillableLaundryOrder,
  laundryInvoiceState,
  laundryPromotionView,
  promotionInvoiceRefusalShown,
  type LaundryInvoiceState,
} from '../../lib/laundry-promotion';
import { promotionFailureKey } from '../../lib/promotion-errors';
import type { LaundryMutationLock } from '../../lib/use-laundry-mutation-lock';

type Translate = (key: string) => string;

export interface LaundryPromotionSectionProps {
  // The order has an active (non-void) invoice; `undefined` while the
  // invoices are unresolved, which offers nothing (the server decides).
  activeInvoice: boolean | undefined;
  // The order page's one mutation lock (#165): apply and remove take it.
  lock: LaundryMutationLock;
  order: { id: string; status: LaundryOrderStatus; totalMinorUnits: number | null };
  // Reloads the order page's invoice query and resolves to the resulting
  // `activeInvoice` (#292). Called only after an active-invoice refusal.
  refreshInvoices: () => Promise<boolean | undefined>;
  role: string | undefined;
}

// Where the last refusal is shown: beside the code field, the list, or the
// in-effect promotion. Each view shows only its own, so a stale removal
// refusal never lands under the code field once the promotion is gone.
type FailureSource = 'code' | 'removal' | 'selection';

// The refusal that proves the page's invoice state is stale (#292).
const ACTIVE_INVOICE_REASON: PromotionRefusalReason = 'ORDER_HAS_ACTIVE_INVOICE';

// What the reloads after that refusal returned, taken from their promises:
// Apollo may render a result just after its promise resolves.
interface ReloadResults {
  appliedFailed: boolean;
  // The promotion now in effect, if any.
  appliedId: string | null;
  refresh: LaundryInvoiceState;
}

// An active-invoice refusal (#292 spec §5.2). It decides whether the message
// is shown and announced, and moves focus once. The view itself always
// follows the page's `activeInvoice`.
interface InvoiceRefusal {
  // The page has shown the results once, and focus is dealt with.
  checked: boolean;
  // The message is over, and never returns.
  ended: boolean;
  // Set once every reload has settled.
  results?: ReloadResults;
}

interface Failure {
  key: string;
  // Set only for an active-invoice refusal.
  refusal?: InvoiceRefusal;
  source: FailureSource;
}

// Focusable by script only: focus lands here when the control the user had is
// gone (#292 spec §5.2 item 7).
const EXPLANATION_CLASS =
  'rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400';

// The order page's Promotion section (#40 spec §4.12): the in-effect
// promotion with its discount and the order total after discount (before
// fees), with Remove (confirmed) for the apply roles while the order is
// changeable; otherwise a code field and the selectable promotions; and,
// when the order is not changeable, a read-only view with a hint when an
// active invoice is the reason. A refusal shows the message for its reason,
// or a generic one. A refusal because of an active invoice also refreshes the
// page's invoices, and its message can show in any view (#292 spec §5.2). That
// message is announced by one alert outside the views, so a change of view
// does not announce it again.
export function LaundryPromotionSection({
  activeInvoice,
  lock,
  order,
  refreshInvoices,
  role,
}: LaundryPromotionSectionProps) {
  const t = useClensyTranslations('promotions');
  const toast = useToast();
  const appliedQuery = useLaundryOrderAppliedPromotionQuery({
    fetchPolicy: 'network-only',
    variables: { laundryOrderId: order.id },
  });
  const applied = appliedQuery.data?.laundryOrderAppliedPromotion;
  const view = laundryPromotionView({
    activeInvoice,
    applied,
    appliedError: Boolean(appliedQuery.error),
    appliedLoading: appliedQuery.loading,
    role,
    status: order.status,
    totalMinorUnits: order.totalMinorUnits,
  });
  const selectableQuery = useSelectablePromotionsForLaundryOrderQuery({
    fetchPolicy: 'network-only',
    skip: view.kind !== 'apply',
    variables: { laundryOrderId: order.id },
  });
  const [applyPromotion] = useApplyPromotionToLaundryOrderMutation();
  const [removePromotion] = useRemovePromotionFromLaundryOrderMutation();
  // Taken synchronously, so a second click before React re-renders is dropped.
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const busy = pending || lock.held;

  const invoiceState = laundryInvoiceState(activeInvoice);
  const refusal = failure?.refusal;
  const results = refusal?.results;
  // Until every reload has settled, the message stays. Then it ends when the
  // table says so, when the order allows no promotion change, or when the
  // invoice state changes after the page has shown the results.
  const messageEnded =
    refusal !== undefined &&
    (refusal.ended ||
      (results !== undefined &&
        (!promotionInvoiceRefusalShown({
          action: failure?.source === 'removal' ? 'remove' : 'apply',
          applied: results.appliedFailed || appliedQuery.error ? 'failed' : applied ? 'promotion' : 'none',
          refresh: results.refresh,
        }) ||
          !isBillableLaundryOrder(order.status, order.totalMinorUnits) ||
          (refusal.checked && invoiceState !== results.refresh))));
  // Remembered, so that no later view can bring it back.
  if (messageEnded && !refusal.ended) updateRefusal({ ended: true });

  const explanationRef = useRef<HTMLParagraphElement & HTMLSpanElement>(null);
  const resultsShown =
    results !== undefined &&
    invoiceState === results.refresh &&
    (results.appliedFailed ? Boolean(appliedQuery.error) : (applied?.id ?? null) === results.appliedId);
  const checkDue = refusal !== undefined && !refusal.checked && resultsShown && !confirmingRemove;
  const actionOffered =
    failure?.source === 'removal' ? view.kind === 'applied' && view.canRemove : view.kind === 'apply';

  // Once per refusal. A closing confirmation returns focus to Remove before
  // this runs, so only lost focus is moved. A removal's alert follows, in the
  // next render.
  useEffect(() => {
    if (!checkDue) return;
    const active = document.activeElement;
    if (!actionOffered && (active === null || active === document.body)) explanationRef.current?.focus();
    updateRefusal({ checked: true });
  }, [actionOffered, checkDue]);

  async function run(mutation: () => Promise<unknown>, source: FailureSource, successKey: string): Promise<boolean> {
    if (inFlight.current) return false;
    const lease = lock.tryAcquire('promotion');
    if (lease === null) return false;
    inFlight.current = true;
    setPending(true);
    setFailure(null);
    let ok = false;
    let invoiceRefusal = false;
    try {
      await mutation();
      ok = true;
      toast.success(t(successKey));
    } catch (error) {
      invoiceRefusal = graphQLErrorReason(error) === ACTIVE_INVOICE_REASON;
      setFailure({
        key: promotionFailureKey(error),
        refusal: invoiceRefusal ? { checked: false, ended: false } : undefined,
        source,
      });
    } finally {
      const reloadPromotions = () =>
        [appliedQuery.refetch(), view.kind === 'apply' ? selectableQuery.refetch() : undefined] as const;
      if (invoiceRefusal) {
        // Waits for every reload, even when one fails early (#292 spec §5.1).
        const [appliedReload, , refresh] = await Promise.allSettled([...reloadPromotions(), refreshInvoices()]);
        updateRefusal({
          results: {
            appliedFailed: appliedReload.status === 'rejected',
            appliedId:
              appliedReload.status === 'fulfilled'
                ? (appliedReload.value.data?.laundryOrderAppliedPromotion?.id ?? null)
                : null,
            // After a failed refresh, the Invoice section shows the load error.
            refresh: refresh.status === 'fulfilled' ? laundryInvoiceState(refresh.value) : 'unresolved',
          },
        });
      } else {
        try {
          await Promise.all(reloadPromotions());
        } catch {
          // The applied query shows its own error state.
        }
      }
      inFlight.current = false;
      setPending(false);
      lock.release(lease);
    }
    return ok;
  }

  function updateRefusal(changes: Partial<InvoiceRefusal>) {
    setFailure((current) =>
      current?.refusal ? { ...current, refusal: { ...current.refusal, ...changes } } : current,
    );
  }

  function applyByCode(code: string) {
    return run(
      () => applyPromotion({ variables: { input: { code, laundryOrderId: order.id } } }),
      'code',
      'success.applied',
    );
  }

  function applyBySelection(promotionId: string) {
    return run(
      () => applyPromotion({ variables: { input: { laundryOrderId: order.id, promotionId } } }),
      'selection',
      'success.applied',
    );
  }

  async function remove() {
    // A removal refusal shows below the in-effect promotion.
    await run(() => removePromotion({ variables: { laundryOrderId: order.id } }), 'removal', 'success.removed');
    setConfirmingRemove(false);
  }

  // Beside the control that was used when the view still has it; otherwise
  // only an active-invoice refusal is shown, on its own.
  const shown = failure !== null && !messageEnded ? { ...failure, message: t(failure.key) } : null;
  const shownRefusal = shown?.refusal;
  const refusalMessage = shown && shownRefusal ? <p className="mt-3 text-red-600">{shown.message}</p> : null;
  // Raised at once for an apply. A removal's confirmation is in front of the
  // section until it settles, so its alert waits for the check.
  const announced = shownRefusal !== undefined && (shown?.source !== 'removal' || shownRefusal.checked);
  const explanation = { className: EXPLANATION_CLASS, ref: explanationRef, tabIndex: -1 };

  return (
    <>
      {announced ? (
        <p role="alert" className="sr-only">
          {shown?.message}
        </p>
      ) : null}
      {renderView()}
    </>
  );

  function renderView(): ReactNode {
    switch (view.kind) {
      case 'loading':
        return <LoadingState />;
      case 'error':
        return (
          <>
            <p {...explanation} className={`text-red-600 ${EXPLANATION_CLASS}`}>
              {t('order.error')}
            </p>
            {refusalMessage}
          </>
        );
      case 'applied':
        return applied ? (
          <Card>
            <AppliedPromotion
              applied={applied}
              nameRef={view.invoiceHint ? undefined : explanationRef}
              t={t}
              totalMinorUnits={order.totalMinorUnits ?? 0}
            />
            {view.invoiceHint ? <InvoiceHint hintRef={explanationRef} t={t} /> : null}
            {view.canRemove ? (
              <div className="mt-3">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => {
                    if (!lock.isHeld()) setConfirmingRemove(true);
                  }}
                >
                  {t('order.remove')}
                </Button>
              </div>
            ) : null}
            {shown?.source === 'removal' && !shownRefusal ? (
              <p role="alert" className="mt-3 text-red-600">
                {shown.message}
              </p>
            ) : (
              refusalMessage
            )}
            <ConfirmDialog
              open={confirmingRemove}
              title={t('order.removeTitle')}
              description={t('order.removeDescription').replace('{name}', () => applied.name)}
              confirmLabel={pending ? t('order.removing') : t('order.removeConfirm')}
              confirming={pending}
              onClose={() => setConfirmingRemove(false)}
              onConfirm={remove}
            />
          </Card>
        ) : null;
      case 'apply':
        return (
          <Card>
            <p {...explanation}>{t('order.none')}</p>
            <CodeForm
              announceFailure={!shownRefusal}
              disabled={busy}
              failure={shown?.source === 'code' ? shown.message : undefined}
              t={t}
              onApply={applyByCode}
            />
            <SelectableList
              announceFailure={!shownRefusal}
              disabled={busy}
              failure={shown?.source === 'selection' ? shown.message : undefined}
              loading={selectableQuery.loading}
              loadError={Boolean(selectableQuery.error)}
              promotions={selectableQuery.data?.selectablePromotionsForLaundryOrder ?? []}
              t={t}
              onApply={applyBySelection}
            />
            {shown?.source === 'removal' ? refusalMessage : null}
          </Card>
        );
      case 'none':
        return (
          <Card>
            <p {...(view.invoiceHint ? {} : explanation)}>{t('order.none')}</p>
            {view.invoiceHint ? <InvoiceHint hintRef={explanationRef} t={t} /> : null}
            {refusalMessage}
          </Card>
        );
    }
  }
}

function InvoiceHint({ hintRef, t }: { hintRef: Ref<HTMLParagraphElement>; t: Translate }) {
  return (
    <p ref={hintRef} tabIndex={-1} className={`mt-3 text-slate-600 ${EXPLANATION_CLASS}`}>
      {t('order.invoiceHint')}
    </p>
  );
}

function AppliedPromotion({
  applied,
  nameRef,
  t,
  totalMinorUnits,
}: {
  applied: AppliedPromotionDetailFragment;
  // Set when the name is what explains the view, so it can take focus.
  nameRef: Ref<HTMLSpanElement> | undefined;
  t: Translate;
  totalMinorUnits: number;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span
          ref={nameRef}
          tabIndex={nameRef ? -1 : undefined}
          className={`font-medium text-slate-900 ${EXPLANATION_CLASS}`}
        >
          {applied.name}
        </span>
        {applied.code ? (
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">{applied.code}</span>
        ) : null}
      </div>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <dt className="text-slate-500">{t('order.discount')}</dt>
          <dd className="font-medium text-slate-900">
            {appliedDiscountText(applied, t)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">{t('order.totalAfterDiscount')}</dt>
          <dd className="font-medium text-slate-900">
            {formatMinorUnits(orderTotalAfterDiscount(totalMinorUnits, applied.discountMinorUnits))}
          </dd>
        </div>
      </dl>
      <p className="text-slate-600">{t('order.totalAfterDiscountHelp')}</p>
    </div>
  );
}

// "10% · ₱45.00", or "₱50.00 off · ₱30.00" when a fixed amount was capped
// at the base. A fixed amount applied in full reads "₱50.00 off" alone.
function appliedDiscountText(applied: AppliedPromotionDetailFragment, t: Translate): string {
  const label = promotionDiscountLabel(applied, t, formatMinorUnits);
  if (applied.discountType === 'FIXED_AMOUNT' && applied.discountValue === applied.discountMinorUnits) return label;
  return `${label} · ${formatMinorUnits(applied.discountMinorUnits)}`;
}

function Card({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4 rounded-md border border-slate-200 p-4">{children}</div>;
}

// The code, trimmed: the server matches it ignoring case (spec §4.5).
// Only an empty field is refused here; any other shape goes to the server.
function CodeForm({
  announceFailure,
  disabled,
  failure,
  onApply,
  t,
}: {
  // False when the section announces the failure itself (#292).
  announceFailure: boolean;
  disabled: boolean;
  failure: string | undefined;
  onApply: (code: string) => Promise<boolean>;
  t: Translate;
}) {
  const [code, setCode] = useState('');
  const [missing, setMissing] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.trim() === '') {
      setMissing(true);
      return;
    }
    setMissing(false);
    if (await onApply(code.trim())) setCode('');
  }

  return (
    <form className="flex flex-col gap-2 sm:flex-row sm:items-start" onSubmit={(event) => void submit(event)}>
      <div className="min-w-0 flex-1 sm:max-w-xs">
        <FormField
          label={t('order.code')}
          name="promotion-code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          error={missing ? t('order.codeRequired') : failure}
          onChange={(event) => setCode(event.target.value)}
        />
      </div>
      <Button type="submit" className="sm:mt-6" disabled={disabled}>
        {t('order.apply')}
      </Button>
      {/* `FormField` shows the refusal but does not announce it. */}
      {failure && announceFailure ? (
        <p role="alert" className="sr-only">
          {failure}
        </p>
      ) : null}
    </form>
  );
}

function SelectableList({
  announceFailure,
  disabled,
  failure,
  loadError,
  loading,
  onApply,
  promotions,
  t,
}: {
  // False when the section announces the failure itself (#292).
  announceFailure: boolean;
  disabled: boolean;
  failure: string | undefined;
  loadError: boolean;
  loading: boolean;
  onApply: (promotionId: string) => Promise<boolean>;
  promotions: readonly PromotionRowFragment[];
  t: Translate;
}) {
  let body: ReactNode;
  if (loading) body = <LoadingState />;
  else if (loadError) body = <p className="text-red-600">{t('order.selectableError')}</p>;
  else if (promotions.length === 0) body = <p className="text-slate-600">{t('order.noSelectable')}</p>;
  else {
    body = (
      <ul className="flex flex-col gap-2">
        {promotions.map((promotion) => (
          <li
            key={promotion.id}
            data-selectable-promotion
            className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2"
          >
            <span className="font-medium text-slate-900">{promotion.name}</span>
            <span className="text-slate-600">{promotionDiscountLabel(promotion, t, formatMinorUnits)}</span>
            <Button type="button" variant="secondary" disabled={disabled} onClick={() => void onApply(promotion.id)}>
              {t('order.apply')}
            </Button>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-medium text-slate-700">{t('order.selectable')}</h3>
      {body}
      {failure ? (
        <p role={announceFailure ? 'alert' : undefined} data-selectable-error className="text-red-600">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
