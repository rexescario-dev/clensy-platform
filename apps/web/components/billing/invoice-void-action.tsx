'use client';
import type { InvoicePaymentStatus, Role } from '@clensy/client';
import { Button } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useEffect, useId, useRef, useState } from 'react';
import { voidActionState } from '../../lib/invoice-voiding';
import type { LaundryMutationLock } from '../../lib/use-laundry-mutation-lock';
import { useVoidInvoice } from '../../lib/use-void-invoice';
import { InvoiceVoidDialog } from './invoice-void-dialog';

export interface InvoiceVoidActionProps {
  invoice: { id: string; amountPaidMinorUnits: number; paymentStatus: InvoicePaymentStatus };
  role: Role | undefined;
  // The laundry page's shared lock (#222 decision j); the billing drawer has none.
  lock?: LaundryMutationLock;
  // The hook's refetch: runs after success and after failure (decision h).
  onSettled: () => Promise<unknown>;
}

// "Void invoice" (spec §4.10, owner D8): hidden for other roles and on a
// VOID invoice, disabled with the refund-first hint while money is held.
export function InvoiceVoidAction({ invoice, lock, onSettled, role }: InvoiceVoidActionProps) {
  const t = useClensyTranslations('laundry');
  const hintId = useId();
  const voiding = useVoidInvoice({ invoiceId: invoice.id, lock, refetch: onSettled });
  // A new session remounts the dialog, so an earlier reason never returns.
  const [session, setSession] = useState<number | null>(null);
  const state = voidActionState(role, invoice);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const wasOpen = useRef(false);

  // Spec revision 4, §4.10 point 7: the Modal returns focus to this trigger on
  // close. When the trigger is now disabled with the refund-first hint, that
  // restore does nothing and focus falls to the page body, so it moves to the
  // hint, which says why. React runs the Modal's unmount cleanup before this
  // effect, so focus anywhere but the body (an enabled trigger) is left alone.
  useEffect(() => {
    const isOpen = session !== null;
    if (wasOpen.current && !isOpen && state === 'disabled') {
      const active = document.activeElement;
      if (active === null || active === document.body) hintRef.current?.focus();
    }
    wasOpen.current = isOpen;
  }, [session, state]);

  if (state === 'hidden') return null;

  const disabled = state === 'disabled' || voiding.pending || Boolean(lock?.held);

  function open() {
    voiding.reset();
    setSession((previous) => (previous ?? 0) + 1);
  }

  async function submit(reason: string) {
    if (await voiding.voidInvoice(reason)) setSession(null);
  }

  return (
    <div className="flex flex-col gap-1">
      <div>
        <Button
          type="button"
          variant="destructive"
          disabled={disabled}
          aria-describedby={state === 'disabled' ? hintId : undefined}
          onClick={open}
        >
          {t('voiding.action')}
        </Button>
      </div>
      {state === 'disabled' ? (
        <p
          ref={hintRef}
          id={hintId}
          tabIndex={-1}
          className="rounded-sm text-sm text-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
        >
          {t('voiding.disabledHint')}
        </p>
      ) : null}
      {session === null ? null : (
        <InvoiceVoidDialog
          key={session}
          open
          blockedReason={state === 'disabled' ? t('voiding.disabledHint') : null}
          error={voiding.error}
          submitting={voiding.pending}
          onClose={() => setSession(null)}
          onSubmit={submit}
        />
      )}
    </div>
  );
}
