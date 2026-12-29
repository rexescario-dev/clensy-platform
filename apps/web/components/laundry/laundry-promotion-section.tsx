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
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { formatMinorUnits } from '../../lib/format-price';
import { graphQLErrorReason } from '../../lib/graphql-error-message';
import {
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

// What the reloads after that refusal have returned. It decides only whether
// the refusal's message is shown and when it ends (#292 spec §5.2). The view
// itself always follows the page's `activeInvoice`.
interface RefusalReloads {
  appliedFailed: boolean;
  // The page has rendered the refresh's result, so a different invoice state
  // is a later change. Apollo may render it after the promise resolves.
  followed: boolean;
  refresh: LaundryInvoiceState | 'pending';
  // Every reload has finished.
  settled: boolean;
}

interface Failure {
  key: string;
  // Set only for an active-invoice refusal.
  reloads?: RefusalReloads;
  source: FailureSource;
}

// The order page's Promotion section (#40 spec §4.12): the in-effect
// promotion with its discount and the order total after discount (before
// fees), with Remove (confirmed) for the apply roles while the order is
// changeable; otherwise a code field and the selectable promotions; and,
// when the order is not changeable, a read-only view with a hint when an
// active invoice is the reason. A refusal shows the message for its reason,
// or a generic one. A refusal because of an active invoice also refreshes the
// page's invoices, and its message can show in any view (#292 spec §5.2).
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
  const reloads = failure?.reloads;
  const failureShown =
    reloads === undefined ||
    promotionInvoiceRefusalShown({
      action: failure?.source === 'removal' ? 'remove' : 'apply',
      applied: reloads.appliedFailed || appliedQuery.error ? 'failed' : applied ? 'promotion' : 'none',
      refresh: reloads.refresh,
    });
  // Once settled, the message is cleared when it is no longer shown, or when
  // the invoice state changes again, so no later view can bring it back
  // (#292 spec §5.2 items 4 and 5).
  if (failure && reloads?.settled) {
    if (!failureShown || (reloads.followed && invoiceState !== reloads.refresh)) setFailure(null);
    else if (!reloads.followed && invoiceState === reloads.refresh) {
      setFailure({ ...failure, reloads: { ...reloads, followed: true } });
    }
  }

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
        reloads: invoiceRefusal
          ? { appliedFailed: false, followed: false, refresh: 'pending', settled: false }
          : undefined,
        source,
      });
    } finally {
      const reloadPromotions = () =>
        [appliedQuery.refetch(), view.kind === 'apply' ? selectableQuery.refetch() : undefined] as const;
      if (invoiceRefusal) {
        // Waits for every reload, even when one fails early (#292 spec §5.1).
        const [appliedReload] = await Promise.allSettled([...reloadPromotions(), refreshAfterRefusal()]);
        updateReloads({ appliedFailed: appliedReload.status === 'rejected', settled: true });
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

  function updateReloads(changes: Partial<RefusalReloads>) {
    setFailure((current) =>
      current?.reloads ? { ...current, reloads: { ...current.reloads, ...changes } } : current,
    );
  }

  async function refreshAfterRefusal() {
    let refresh: LaundryInvoiceState = 'unresolved';
    try {
      refresh = laundryInvoiceState(await refreshInvoices());
    } catch {
      // The Invoice section shows the load error; the state is unresolved.
    }
    updateReloads({ refresh });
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
  const shown = failure !== null && failureShown ? { ...failure, message: t(failure.key) } : null;
  const refusalAlert = shown?.reloads ? (
    <p role="alert" className="mt-3 text-red-600">
      {shown.message}
    </p>
  ) : null;

  switch (view.kind) {
    case 'loading':
      return <LoadingState />;
    case 'error':
      return (
        <>
          <p className="text-red-600">{t('order.error')}</p>
          {refusalAlert}
        </>
      );
    case 'applied':
      return applied ? (
        <Card>
          <AppliedPromotion applied={applied} t={t} totalMinorUnits={order.totalMinorUnits ?? 0} />
          {view.invoiceHint ? <p className="mt-3 text-slate-600">{t('order.invoiceHint')}</p> : null}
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
          {shown?.source === 'removal' ? (
            <p role="alert" className="mt-3 text-red-600">
              {shown.message}
            </p>
          ) : (
            refusalAlert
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
          <p>{t('order.none')}</p>
          <CodeForm
            disabled={busy}
            failure={shown?.source === 'code' ? shown.message : undefined}
            t={t}
            onApply={applyByCode}
          />
          <SelectableList
            disabled={busy}
            failure={shown?.source === 'selection' ? shown.message : undefined}
            loading={selectableQuery.loading}
            loadError={Boolean(selectableQuery.error)}
            promotions={selectableQuery.data?.selectablePromotionsForLaundryOrder ?? []}
            t={t}
            onApply={applyBySelection}
          />
          {shown?.source === 'removal' ? refusalAlert : null}
        </Card>
      );
    case 'none':
      return (
        <Card>
          <p>{t('order.none')}</p>
          {view.invoiceHint ? <p className="mt-3 text-slate-600">{t('order.invoiceHint')}</p> : null}
          {refusalAlert}
        </Card>
      );
  }
}

function AppliedPromotion({
  applied,
  t,
  totalMinorUnits,
}: {
  applied: AppliedPromotionDetailFragment;
  t: Translate;
  totalMinorUnits: number;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-900">{applied.name}</span>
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
  disabled,
  failure,
  onApply,
  t,
}: {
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
      {failure ? (
        <p role="alert" className="sr-only">
          {failure}
        </p>
      ) : null}
    </form>
  );
}

function SelectableList({
  disabled,
  failure,
  loadError,
  loading,
  onApply,
  promotions,
  t,
}: {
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
        <p role="alert" data-selectable-error className="text-red-600">
          {failure}
        </p>
      ) : null}
    </div>
  );
}
