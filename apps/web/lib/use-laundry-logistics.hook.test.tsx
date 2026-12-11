// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `useLaundryLogistics` (#42 plan Task 14): the legs query, the eight leg
// mutations behind the page lock (owner `logistics`), one call at a time,
// and the refetches after every outcome (Review Focus 1).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Deferred {
  options: unknown;
  reject: (error: unknown) => void;
  resolve: (value: unknown) => void;
}

const FIELDS = [
  'assignLaundryLogisticsStaff',
  'cancelLaundryLogisticsLeg',
  'changeLaundryLogisticsFee',
  'completeLaundryLogisticsLeg',
  'createLaundryReturnDeliveryLeg',
  'failLaundryLogisticsLeg',
  'scheduleLaundryLogisticsLeg',
  'startLaundryLogisticsLeg',
] as const;

const api = vi.hoisted(() => ({
  legs: [] as unknown[],
  legsOptions: [] as unknown[],
  legsRefetch: vi.fn(),
  mutations: {} as Record<string, { fn: ReturnType<typeof vi.fn>; list: Deferred[] }>,
  orderRefetch: vi.fn(),
}));

for (const field of FIELDS) api.mutations[field] = { fn: vi.fn(), list: [] };

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useAssignLaundryLogisticsStaffMutation: () => [api.mutations.assignLaundryLogisticsStaff!.fn, { loading: false }],
  useCancelLaundryLogisticsLegMutation: () => [api.mutations.cancelLaundryLogisticsLeg!.fn, { loading: false }],
  useChangeLaundryLogisticsFeeMutation: () => [api.mutations.changeLaundryLogisticsFee!.fn, { loading: false }],
  useCompleteLaundryLogisticsLegMutation: () => [api.mutations.completeLaundryLogisticsLeg!.fn, { loading: false }],
  useCreateLaundryReturnDeliveryLegMutation: () => [api.mutations.createLaundryReturnDeliveryLeg!.fn, { loading: false }],
  useFailLaundryLogisticsLegMutation: () => [api.mutations.failLaundryLogisticsLeg!.fn, { loading: false }],
  useLaundryLogisticsQuery: (options: unknown) => {
    api.legsOptions.push(options);
    return { data: { laundryLogistics: api.legs }, error: undefined, loading: false, refetch: api.legsRefetch };
  },
  useScheduleLaundryLogisticsLegMutation: () => [api.mutations.scheduleLaundryLogisticsLeg!.fn, { loading: false }],
  useStartLaundryLogisticsLegMutation: () => [api.mutations.startLaundryLogisticsLeg!.fn, { loading: false }],
}));

const { useLaundryLogistics } = await import('./use-laundry-logistics');
const { useLaundryMutationLock } = await import('./use-laundry-mutation-lock');
type Hook = ReturnType<typeof useLaundryLogistics>;
type Lock = ReturnType<typeof useLaundryMutationLock>;

const ORDER = '00000000-0000-4000-8000-000000000001';
const LEG = '00000000-0000-4000-8000-0000000000aa';
const SERVER_MESSAGE = 'A collection leg can start only while the order is AWAITING_COLLECTION';

let container: HTMLDivElement;
let root: Root;
let latest: Hook;
let lock: Lock;

function Probe() {
  lock = useLaundryMutationLock();
  latest = useLaundryLogistics({ lock, orderId: ORDER, refetchOrder: api.orderRefetch });
  return null;
}

function deferred(list: Deferred[]) {
  return (options?: unknown) =>
    new Promise((resolve, reject) => {
      list.push({ options, reject, resolve });
    });
}

function mutation(field: (typeof FIELDS)[number]) {
  return api.mutations[field]!;
}

beforeEach(() => {
  api.legs = [];
  api.legsOptions.length = 0;
  api.legsRefetch.mockReset();
  api.legsRefetch.mockResolvedValue({});
  api.orderRefetch.mockReset();
  api.orderRefetch.mockResolvedValue({});
  for (const field of FIELDS) {
    const entry = mutation(field);
    entry.list.length = 0;
    entry.fn.mockReset();
    entry.fn.mockImplementation(deferred(entry.list));
  }
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  act(() =>
    root.render(
      <ToastProvider>
        <Probe />
      </ToastProvider>,
    ),
  );
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('useLaundryLogistics', () => {
  it('reads the order’s legs, network-only', () => {
    expect(api.legsOptions[0]).toMatchObject({ fetchPolicy: 'network-only', variables: { laundryOrderId: ORDER } });
    expect(latest.legs).toEqual([]);
  });

  it('exposes a refetch that reads the legs again', () => {
    api.legsRefetch.mockClear();
    act(() => latest.refetch());
    expect(api.legsRefetch).toHaveBeenCalledTimes(1);
  });

  it('handles a rejected refetch: a catch handler is attached and the hook still renders', async () => {
    // A thenable whose `catch` records the handler, because the test double
    // (`vi.fn`) observes returned promises itself and so hides an unhandled one.
    const failure = new Error('still down');
    let handled = false;
    const rejecting = {
      catch(handler: (error: unknown) => unknown) {
        handled = true;
        return Promise.resolve(handler(failure));
      },
      then(_onFulfilled: unknown, onRejected?: (error: unknown) => unknown) {
        return Promise.reject(failure).then(undefined, onRejected);
      },
    };
    api.legsRefetch.mockClear();
    api.legsRefetch.mockReturnValue(rejecting);
    act(() => latest.refetch());
    await Promise.resolve();
    expect(api.legsRefetch).toHaveBeenCalledTimes(1);
    expect(handled).toBe(true);
    expect(latest.legs).toEqual([]);
    expect(latest.loadFailed).toBe(false);
  });

  it('takes the page lock as `logistics` and drops a second run while one is in flight', async () => {
    let first: Promise<boolean> | undefined;
    act(() => {
      first = latest.run('start', LEG);
    });
    expect(lock.held).toBe(true);
    expect(latest.pending).toBe(true);
    let second: boolean | undefined;
    await act(async () => {
      second = await latest.run('start', LEG);
    });
    expect(second).toBe(false);
    expect(mutation('startLaundryLogisticsLeg').fn).toHaveBeenCalledTimes(1);
    await act(async () => {
      mutation('startLaundryLogisticsLeg').list[0]!.resolve({ data: { startLaundryLogisticsLeg: { id: LEG } } });
      await first;
    });
    expect(await first).toBe(true);
    expect(lock.held).toBe(false);
    expect(latest.pending).toBe(false);
  });

  it('is refused, with the locked message, while another owner holds the page lock', async () => {
    act(() => {
      lock.tryAcquire('payment');
    });
    let result: boolean | undefined;
    await act(async () => {
      result = await latest.run('start', LEG);
    });
    expect(result).toBe(false);
    expect(mutation('startLaundryLogisticsLeg').fn).not.toHaveBeenCalled();
    expect(latest.error?.message).toBe('Another change to this order is in progress. Try again when it finishes.');
  });

  it('shows the server message on a failure and refetches the legs, not the order (Review Focus 1)', async () => {
    let run: Promise<boolean> | undefined;
    act(() => {
      run = latest.run('start', LEG);
    });
    await act(async () => {
      mutation('startLaundryLogisticsLeg').list[0]!.reject({
        graphQLErrors: [{ extensions: { originalError: { message: SERVER_MESSAGE } }, message: 'Bad Request' }],
      });
      await run;
    });
    expect(await run).toBe(false);
    expect(latest.error).toEqual({ action: 'start', legId: LEG, message: SERVER_MESSAGE });
    expect(api.legsRefetch).toHaveBeenCalledTimes(1);
    expect(api.orderRefetch).not.toHaveBeenCalled();
    expect(lock.held).toBe(false);
  });

  it('falls back to the action’s failure copy when the server gives no message', async () => {
    let run: Promise<boolean> | undefined;
    act(() => {
      run = latest.run('fail', LEG, { reason: 'No one home' });
    });
    await act(async () => {
      mutation('failLaundryLogisticsLeg').list[0]!.resolve({ data: { failLaundryLogisticsLeg: null } });
      await run;
    });
    expect(latest.error?.message).toBe('Unable to mark the leg failed.');
    expect(api.legsRefetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['complete', 'completeLaundryLogisticsLeg'],
    ['cancel', 'cancelLaundryLogisticsLeg'],
  ] as const)('refetches the legs and the order after %s', async (action, field) => {
    let run: Promise<boolean> | undefined;
    act(() => {
      run = latest.run(action, LEG, action === 'cancel' ? { reason: 'Customer brought it in' } : undefined);
    });
    await act(async () => {
      mutation(field).list[0]!.resolve({ data: { [field]: { id: LEG } } });
      await run;
    });
    expect(await run).toBe(true);
    expect(api.legsRefetch).toHaveBeenCalledTimes(1);
    expect(api.orderRefetch).toHaveBeenCalledTimes(1);
    expect(latest.error).toBeNull();
  });

  it('sends each action’s input', async () => {
    const cases: Array<[Parameters<Hook['run']>, (typeof FIELDS)[number], unknown]> = [
      [['schedule', LEG, { scheduledAt: '2026-12-12T09:30:00+08:00' }], 'scheduleLaundryLogisticsLeg', { legId: LEG, scheduledAt: '2026-12-12T09:30:00+08:00' }],
      [['reschedule', LEG, { scheduledAt: '2026-12-13T09:30:00+08:00' }], 'scheduleLaundryLogisticsLeg', { legId: LEG, scheduledAt: '2026-12-13T09:30:00+08:00' }],
      [['assignStaff', LEG, { assignedStaffId: null }], 'assignLaundryLogisticsStaff', { assignedStaffId: null, legId: LEG }],
      [['fail', LEG, { reason: 'No one home' }], 'failLaundryLogisticsLeg', { legId: LEG, reason: 'No one home' }],
      [['changeFee', LEG, { feeMinorUnits: 0 }], 'changeLaundryLogisticsFee', { feeMinorUnits: 0, legId: LEG }],
      [
        ['addReturn', null, { feeMinorUnits: 15000, propertyId: 'p1' }],
        'createLaundryReturnDeliveryLeg',
        { feeMinorUnits: 15000, laundryOrderId: ORDER, propertyId: 'p1' },
      ],
    ];
    for (const [args, field, input] of cases) {
      let run: Promise<boolean> | undefined;
      act(() => {
        run = latest.run(...args);
      });
      const entry = mutation(field);
      expect(entry.list.at(-1)!.options).toEqual({ variables: { input } });
      await act(async () => {
        entry.list.at(-1)!.resolve({ data: { [field]: { id: LEG } } });
        await run;
      });
    }
    expect(api.orderRefetch).not.toHaveBeenCalled();
  });
});
