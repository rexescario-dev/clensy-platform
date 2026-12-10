'use client';
import type { InvoicePaymentStatus, Role } from '@clensy/client';
import { Button } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useId, useState } from 'react';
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
        <p id={hintId} className="text-sm text-slate-600">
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
