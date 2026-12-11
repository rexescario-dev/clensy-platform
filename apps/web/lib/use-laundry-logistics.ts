'use client';
import {
  useAssignLaundryLogisticsStaffMutation,
  useCancelLaundryLogisticsLegMutation,
  useChangeLaundryLogisticsFeeMutation,
  useCompleteLaundryLogisticsLegMutation,
  useCreateLaundryReturnDeliveryLegMutation,
  useFailLaundryLogisticsLegMutation,
  useLaundryLogisticsQuery,
  useScheduleLaundryLogisticsLegMutation,
  useStartLaundryLogisticsLegMutation,
  type LaundryLogisticsLegFragment,
  type LaundryLogisticsLegInput,
} from '@clensy/client';
import { useToast } from '@clensy/ui';
import { useClensyTranslations, type LegAction } from '@clensy/web';
import { useRef, useState } from 'react';
import { graphQLErrorMessage } from './graphql-error-message';
import type { LaundryMutationLock } from './use-laundry-mutation-lock';

// A leg command, or adding the missing return-delivery leg (spec §4.5).
export type LaundryLogisticsAction = LegAction | 'addReturn';

// What each action sends besides the leg (or, for `addReturn`, the order).
export interface LaundryLogisticsPayloads {
  addReturn: LaundryLogisticsLegInput;
  assignStaff: { assignedStaffId: string | null };
  cancel: { reason: string };
  changeFee: { feeMinorUnits: number };
  complete: undefined;
  fail: { reason: string };
  reschedule: { scheduledAt: string };
  schedule: { scheduledAt: string };
  start: undefined;
}

export interface LaundryLogisticsError {
  action: LaundryLogisticsAction;
  // `null` for `addReturn`.
  legId: string | null;
  // The server's message, the action's failure copy, or the lock refusal.
  message: string;
}

export type LaundryLogisticsRun = <A extends LaundryLogisticsAction>(
  action: A,
  legId: string | null,
  ...payload: LaundryLogisticsPayloads[A] extends undefined ? [] : [LaundryLogisticsPayloads[A]]
) => Promise<boolean>;

export interface LaundryLogisticsState {
  // The order's legs, `COLLECTION` first, each with its events. `undefined`
  // until a finished, error-free read; never "no legs" while unresolved.
  legs: readonly LaundryLogisticsLegFragment[] | undefined;
  loading: boolean;
  loadFailed: boolean;
  // Resolves true when the command succeeded. A call while another is in
  // flight, or while another mutation holds the page lock, sends nothing
  // and resolves false.
  run: LaundryLogisticsRun;
  // True from a run's start until its refetches settle.
  pending: boolean;
  // The last run's failure; cleared when the next run starts.
  error: LaundryLogisticsError | null;
  clearError: () => void;
  // Reads the legs again, after a failed load.
  refetch: () => void;
}

export interface UseLaundryLogisticsOptions {
  orderId: string;
  // The order page's shared lock (#165), taken as owner `logistics`.
  lock: LaundryMutationLock;
  // Reloads the order: a leg's Complete or Cancel can move its status (§4.7).
  refetchOrder: () => Promise<unknown>;
  // The order has no logistics, or is not loaded yet: nothing is read.
  skip?: boolean;
}

const FIELD: Readonly<Record<LaundryLogisticsAction, string>> = {
  addReturn: 'createLaundryReturnDeliveryLeg',
  assignStaff: 'assignLaundryLogisticsStaff',
  cancel: 'cancelLaundryLogisticsLeg',
  changeFee: 'changeLaundryLogisticsFee',
  complete: 'completeLaundryLogisticsLeg',
  fail: 'failLaundryLogisticsLeg',
  reschedule: 'scheduleLaundryLogisticsLeg',
  schedule: 'scheduleLaundryLogisticsLeg',
  start: 'startLaundryLogisticsLeg',
};

// Spec §4.7: a leg's Complete or Cancel may transition the order.
const MOVES_ORDER: ReadonlySet<LaundryLogisticsAction> = new Set<LaundryLogisticsAction>(['cancel', 'complete']);

type Send = (options: { variables: { input: never } }) => Promise<{ data?: unknown; errors?: readonly unknown[] }>;

// The Logistics section's reads and writes (#42 plan Task 14). Every
// command takes the page lock before its first `await`, one at a time, and
// the legs are refetched after every outcome (Review Focus 1); the order is
// refetched too after a Complete or Cancel. The server decides every rule.
export function useLaundryLogistics({ lock, orderId, refetchOrder, skip = false }: UseLaundryLogisticsOptions): LaundryLogisticsState {
  const t = useClensyTranslations('laundry');
  const toast = useToast();
  const query = useLaundryLogisticsQuery({
    fetchPolicy: 'network-only',
    skip,
    variables: { laundryOrderId: orderId },
  });
  const [assignStaff] = useAssignLaundryLogisticsStaffMutation();
  const [cancel] = useCancelLaundryLogisticsLegMutation();
  const [changeFee] = useChangeLaundryLogisticsFeeMutation();
  const [complete] = useCompleteLaundryLogisticsLegMutation();
  const [createReturn] = useCreateLaundryReturnDeliveryLegMutation();
  const [fail] = useFailLaundryLogisticsLegMutation();
  const [schedule] = useScheduleLaundryLogisticsLegMutation();
  const [start] = useStartLaundryLogisticsLegMutation();
  // Taken synchronously, so a second call before React re-renders is dropped.
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<LaundryLogisticsError | null>(null);

  const send: Readonly<Record<LaundryLogisticsAction, Send>> = {
    addReturn: createReturn as unknown as Send,
    assignStaff: assignStaff as unknown as Send,
    cancel: cancel as unknown as Send,
    changeFee: changeFee as unknown as Send,
    complete: complete as unknown as Send,
    fail: fail as unknown as Send,
    reschedule: schedule as unknown as Send,
    schedule: schedule as unknown as Send,
    start: start as unknown as Send,
  };

  function failureCopy(action: LaundryLogisticsAction): string {
    return t(action === 'addReturn' ? 'logistics.addReturn.failure' : `logistics.failure.${action}`);
  }

  function successCopy(action: LaundryLogisticsAction): string {
    return t(action === 'addReturn' ? 'logistics.addReturn.success' : `logistics.success.${action}`);
  }

  const run: LaundryLogisticsRun = async (action, legId, ...rest) => {
    if (inFlight.current) return false;
    const lease = lock.tryAcquire('logistics');
    if (lease === null) {
      setError({ action, legId, message: t('logistics.error.locked') });
      return false;
    }
    inFlight.current = true;
    setPending(true);
    setError(null);
    const payload = rest[0] as object | undefined;
    const input = action === 'addReturn' ? { ...payload, laundryOrderId: orderId } : { ...payload, legId };
    try {
      let ok = false;
      let message: string | undefined;
      try {
        const result = await send[action]({ variables: { input: input as never } });
        const leg = (result.data as Record<string, unknown> | null | undefined)?.[FIELD[action]];
        ok = (result.errors?.length ?? 0) === 0 && Boolean(leg);
        if (!ok) message = graphQLErrorMessage({ graphQLErrors: result.errors });
      } catch (caught) {
        message = graphQLErrorMessage(caught);
      }
      if (ok) toast.success(successCopy(action));
      else setError({ action, legId, message: message ?? failureCopy(action) });
      // After every outcome: a failure is often a leg or order another user
      // changed first, so the section shows the state that refused it.
      const refetches: Promise<unknown>[] = [query.refetch()];
      if (MOVES_ORDER.has(action)) refetches.push(refetchOrder());
      await Promise.allSettled(refetches);
      return ok;
    } finally {
      inFlight.current = false;
      setPending(false);
      lock.release(lease);
    }
  };

  const resolved = !query.loading && !query.error ? query.data?.laundryLogistics : undefined;
  return {
    clearError: () => setError(null),
    error,
    legs: resolved,
    loadFailed: Boolean(query.error),
    loading: query.loading,
    pending,
    refetch: () => {
      // A failed retry rejects; the query's error state already drives the UI.
      query.refetch().catch(() => undefined);
    },
    run,
  };
}
