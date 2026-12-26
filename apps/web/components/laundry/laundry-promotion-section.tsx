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
} from '@clensy/web';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { formatMinorUnits } from '../../lib/format-price';
import { laundryPromotionView } from '../../lib/laundry-promotion';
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
  role: string | undefined;
}

// Where the last refusal is shown: beside the code field, the list, or the
// in-effect promotion. Each view shows only its own, so a stale removal
// refusal never lands under the code field once the promotion is gone.
type FailureSource = 'code' | 'removal' | 'selection';

// The order page's Promotion section (#40 spec §4.12): the in-effect
// promotion with its discount and the order total after discount (before
// fees), with Remove (confirmed) for the apply roles while the order is
// changeable; otherwise a code field and the selectable promotions; and,
// when the order is not changeable, a read-only view with a hint when an
// active invoice is the reason. A refusal shows the message for its reason,
// or a generic one.
export function LaundryPromotionSection({ activeInvoice, lock, order, role }: LaundryPromotionSectionProps) {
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
  const [failure, setFailure] = useState<{ key: string; source: FailureSource } | null>(null);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const busy = pending || lock.held;

  async function run(mutation: () => Promise<unknown>, source: FailureSource, successKey: string): Promise<boolean> {
    if (inFlight.current) return false;
    const lease = lock.tryAcquire('promotion');
    if (lease === null) return false;
    inFlight.current = true;
    setPending(true);
    setFailure(null);
    let ok = false;
    try {
      await mutation();
      ok = true;
      toast.success(t(successKey));
    } catch (error) {
      setFailure({ key: promotionFailureKey(error), source });
    } finally {
      try {
        await Promise.all([appliedQuery.refetch(), view.kind === 'apply' ? selectableQuery.refetch() : undefined]);
      } catch {
        // The applied query shows its own error state.
      }
      inFlight.current = false;
      setPending(false);
      lock.release(lease);
    }
    return ok;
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

  switch (view.kind) {
    case 'loading':
      return <LoadingState />;
    case 'error':
      return <p className="text-red-600">{t('order.error')}</p>;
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
          {failure?.source === 'removal' ? (
            <p role="alert" className="mt-3 text-red-600">
              {t(failure.key)}
            </p>
          ) : null}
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
            failure={failure?.source === 'code' ? t(failure.key) : undefined}
            t={t}
            onApply={applyByCode}
          />
          <SelectableList
            disabled={busy}
            failure={failure?.source === 'selection' ? t(failure.key) : undefined}
            loading={selectableQuery.loading}
            loadError={Boolean(selectableQuery.error)}
            promotions={selectableQuery.data?.selectablePromotionsForLaundryOrder ?? []}
            t={t}
            onApply={applyBySelection}
          />
        </Card>
      );
    case 'none':
      return (
        <Card>
          <p>{t('order.none')}</p>
          {view.invoiceHint ? <p className="mt-3 text-slate-600">{t('order.invoiceHint')}</p> : null}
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
