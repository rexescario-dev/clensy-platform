'use client';
import { useVoidInvoiceMutation } from '@clensy/client';
import { useToast } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useRef, useState } from 'react';
import { graphQLErrorMessage } from './graphql-error-message';
import type { LaundryMutationLock } from './use-laundry-mutation-lock';

export interface VoidInvoiceState {
  // Resolves true when the invoice was voided.
  voidInvoice: (reason: string) => Promise<boolean>;
  // True through the mutation and the refetch that follows it.
  pending: boolean;
  // The server message, the fallback copy, or the lock-refusal reason;
  // replaced when the next void starts or is refused.
  error: string | null;
  reset: () => void;
}

export interface UseVoidInvoiceOptions {
  invoiceId: string;
  // Runs after every outcome (#222 decision h): after a failure it shows a
  // void or a payment that landed elsewhere.
  refetch: () => Promise<unknown>;
  // The laundry page's shared lock (decision j). Without it, the hook's own
  // guard is the only one (billing drawer).
  lock?: LaundryMutationLock;
}

// `voidInvoice`, once per submit (Invoice Voiding spec §4.10). The server
// trims and checks the reason and decides eligibility under the invoice lock.
export function useVoidInvoice({ invoiceId, lock, refetch }: UseVoidInvoiceOptions): VoidInvoiceState {
  const t = useClensyTranslations('laundry');
  const toast = useToast();
  const [voidMutation] = useVoidInvoiceMutation();
  // Taken synchronously, so a second submit before React re-renders is dropped.
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function voidInvoice(reason: string): Promise<boolean> {
    if (inFlight.current) return false;
    const lease = lock ? lock.tryAcquire('voidInvoice') : undefined;
    if (lease === null) {
      setError(t('voiding.error.locked'));
      return false;
    }
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      let ok = false;
      let message: string | undefined;
      try {
        const result = await voidMutation({ variables: { input: { invoiceId, reason } } });
        ok = (result.errors?.length ?? 0) === 0 && Boolean(result.data?.voidInvoice);
        if (!ok) message = graphQLErrorMessage({ graphQLErrors: result.errors });
      } catch (caught) {
        message = graphQLErrorMessage(caught);
      }
      if (ok) toast.success(t('voiding.success'));
      else setError(message ?? t('voiding.error.voidInvoice'));
      try {
        await refetch();
      } catch {
        // The invoice queries report their own errors.
      }
      return ok;
    } finally {
      inFlight.current = false;
      setPending(false);
      if (lease) lock?.release(lease);
    }
  }

  function reset() {
    setError(null);
  }

  return { error, pending, reset, voidInvoice };
}
