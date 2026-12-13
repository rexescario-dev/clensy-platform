'use client';
import { useGenerateInvoiceFromOrderMutation, type InvoicePaymentTerms } from '@clensy/client';
import { useToast } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useRef, useState } from 'react';
import type { LaundryMutationLock } from './use-laundry-mutation-lock';

// The API's reason for refusing an invoice whose total would exceed int4
// (#272 spec §5). A copy of INVOICE_TOTAL_TOO_LARGE in
// apps/api/src/modules/billing/domain/invoice-refusal-reasons.ts. Reasons
// are append-only: never renamed, never reused.
export const INVOICE_TOTAL_TOO_LARGE_REASON = 'INVOICE_TOTAL_TOO_LARGE';

export type GenerateLaundryInvoiceFailure = 'generic' | 'totalTooLarge';

interface ReasonCarrier {
  graphQLErrors?: readonly unknown[];
  errors?: readonly unknown[];
}

function reasonOf(error: unknown): unknown {
  if (typeof error !== 'object' || error === null) return undefined;
  const { extensions } = error as { extensions?: unknown };
  if (typeof extensions !== 'object' || extensions === null) return undefined;
  const { originalError } = extensions as { originalError?: unknown };
  if (typeof originalError !== 'object' || originalError === null) return undefined;
  return (originalError as { reason?: unknown }).reason;
}

// Classifies by `extensions.originalError.reason` only, never by the message
// (#272 spec §5.2 item 5, §5.3 invariant 2).
function carriesTotalTooLarge(source: unknown): boolean {
  if (typeof source !== 'object' || source === null) return false;
  const { errors, graphQLErrors } = source as ReasonCarrier;
  return [...(errors ?? []), ...(graphQLErrors ?? [])].some((error) => reasonOf(error) === INVOICE_TOTAL_TOO_LARGE_REASON);
}

export interface GenerateLaundryInvoiceState {
  generate: (paymentTerms: InvoicePaymentTerms) => Promise<void>;
  // True through the mutation and the invoice refetch that follows it.
  generating: boolean;
  // The last generate failed; cleared when the next one starts.
  failed: boolean;
  // Why the last generate failed; null when it has not failed.
  failure: GenerateLaundryInvoiceFailure | null;
}

export interface UseGenerateLaundryInvoiceOptions {
  orderId: string;
  // Reloads `InvoiceForOrder`. After a failure it shows an invoice another
  // user generated first (#166 F4).
  refetch: () => Promise<unknown>;
  // The order page's shared mutation lock (#165). Without it, the hook's
  // own guard is the only one, as before.
  lock?: LaundryMutationLock;
}

// `generateInvoiceFromOrder`, once per click (#166). The input is the order
// and the chosen terms only: generating never marks the order paid and
// always creates an UNPAID invoice (invoices spec §4.4).
export function useGenerateLaundryInvoice({
  lock,
  orderId,
  refetch,
}: UseGenerateLaundryInvoiceOptions): GenerateLaundryInvoiceState {
  const t = useClensyTranslations('laundry');
  const toast = useToast();
  const [generateInvoice] = useGenerateInvoiceFromOrderMutation();
  // Taken synchronously, so a second click that lands before React
  // re-renders (and disables the button) is dropped.
  const inFlight = useRef(false);
  const [generating, setGenerating] = useState(false);
  const [failure, setFailure] = useState<GenerateLaundryInvoiceFailure | null>(null);

  async function generate(paymentTerms: InvoicePaymentTerms) {
    if (inFlight.current) return;
    // The page lock (#165 Rules item 2): refused before any state changes.
    const lease = lock ? lock.tryAcquire('generateInvoice') : undefined;
    if (lease === null) return;
    inFlight.current = true;
    setGenerating(true);
    setFailure(null);
    try {
      // As in `useConfirmLaundryPrice`: a rejection, a result with errors
      // and a result without the invoice are all failures.
      let ok = false;
      let tooLarge = false;
      try {
        const result = await generateInvoice({ variables: { input: { laundryOrderId: orderId, paymentTerms } } });
        ok = (result.errors?.length ?? 0) === 0 && Boolean(result.data?.generateInvoiceFromOrder);
        tooLarge = carriesTotalTooLarge(result);
      } catch (error) {
        ok = false;
        tooLarge = carriesTotalTooLarge(error);
      }
      if (ok) toast.success(t('success.generateInvoice'));
      else setFailure(tooLarge ? 'totalTooLarge' : 'generic');
      try {
        await refetch();
      } catch {
        // Apollo leaves the invoice query in error, and the card shows
        // "Unable to load invoice." (#166 F5).
      }
    } finally {
      inFlight.current = false;
      setGenerating(false);
      if (lease) lock?.release(lease);
    }
  }

  return { failed: failure !== null, failure, generate, generating };
}
