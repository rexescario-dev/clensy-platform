// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import { act, StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Deferred {
  options: unknown;
  reject: (error: unknown) => void;
  resolve: (value: unknown) => void;
}

const api = vi.hoisted(() => ({
  refetch: vi.fn(),
  refetches: [] as Deferred[],
  voidInvoice: vi.fn(),
  voids: [] as Deferred[],
}));

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useVoidInvoiceMutation: () => [api.voidInvoice, { loading: false }],
}));

const { useVoidInvoice } = await import('./use-void-invoice');
const { useLaundryMutationLock } = await import('./use-laundry-mutation-lock');
type Hook = ReturnType<typeof useVoidInvoice>;

const INVOICE = '00000000-0000-4000-8000-000000000222';
const VOIDED = { data: { voidInvoice: { id: INVOICE } } };

let container: HTMLDivElement;
let root: Root;
let latest: Hook;
let lock: ReturnType<typeof useLaundryMutationLock> | undefined;

function Probe({ withLock }: { withLock: boolean }) {
  const pageLock = useLaundryMutationLock();
  lock = withLock ? pageLock : undefined;
  latest = useVoidInvoice({ invoiceId: INVOICE, lock, refetch: api.refetch });
  return null;
}

function deferred(list: Deferred[]) {
  return (options?: unknown) =>
    new Promise((resolve, reject) => {
      list.push({ options, reject, resolve });
    });
}

async function settle(list: Deferred[], index: number, how: 'reject' | 'resolve', value: unknown) {
  await act(async () => {
    list[index]![how](value);
  });
}

function render(withLock = false) {
  act(() =>
    root.render(
      <ToastProvider>
        <Probe withLock={withLock} />
      </ToastProvider>,
    ),
  );
}

beforeEach(() => {
  api.voids.length = 0;
  api.refetches.length = 0;
  api.voidInvoice.mockReset();
  api.voidInvoice.mockImplementation(deferred(api.voids));
  api.refetch.mockReset();
  api.refetch.mockImplementation(deferred(api.refetches));
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  render();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('useVoidInvoice (#222 plan Task 8, decision h)', () => {
  it('sends the invoice id and the reason, then toasts and refetches on success', async () => {
    let result: Promise<boolean> | undefined;
    act(() => {
      result = latest.voidInvoice('Wrong terms');
    });
    expect(latest.pending).toBe(true);
    expect(api.voids[0]!.options).toEqual({ variables: { input: { invoiceId: INVOICE, reason: 'Wrong terms' } } });
    await settle(api.voids, 0, 'resolve', VOIDED);
    expect(document.body.textContent).toContain('Invoice voided.');
    expect(api.refetch).toHaveBeenCalledTimes(1);
    await settle(api.refetches, 0, 'resolve', undefined);
    await expect(result).resolves.toBe(true);
    expect(latest.pending).toBe(false);
    expect(latest.error).toBeNull();
  });

  it('shows the server message and still refetches after a failure (already void)', async () => {
    let result: Promise<boolean> | undefined;
    act(() => {
      result = latest.voidInvoice('Wrong terms');
    });
    await settle(api.voids, 0, 'resolve', { errors: [{ message: 'Invoice is already void' }] });
    expect(api.refetch).toHaveBeenCalledTimes(1);
    await settle(api.refetches, 0, 'resolve', undefined);
    await expect(result).resolves.toBe(false);
    expect(latest.error).toBe('Invoice is already void');
    expect(document.body.textContent).not.toContain('Invoice voided.');
  });

  it('falls back to the generic message when a rejection carries none', async () => {
    act(() => {
      void latest.voidInvoice('Wrong terms');
    });
    await settle(api.voids, 0, 'reject', new Error(''));
    await settle(api.refetches, 0, 'resolve', undefined);
    expect(latest.error).toBe('Unable to void invoice.');
  });

  it('drops a second void while one is in flight (Review Focus 1)', () => {
    act(() => {
      void latest.voidInvoice('Wrong terms');
      void latest.voidInvoice('Wrong terms');
    });
    expect(api.voidInvoice).toHaveBeenCalledTimes(1);
  });

  it('refuses with the locked message, and no mutation, while the page lock is held', async () => {
    render(true);
    let lease: ReturnType<NonNullable<typeof lock>['tryAcquire']> = null;
    act(() => {
      lease = lock!.tryAcquire('payment');
    });
    expect(lease).not.toBeNull();
    let result: Promise<boolean> | undefined;
    act(() => {
      result = latest.voidInvoice('Wrong terms');
    });
    await expect(result).resolves.toBe(false);
    expect(api.voidInvoice).not.toHaveBeenCalled();
    expect(latest.error).toBe('Another action is in progress. Try again when it finishes.');
  });

  it('reset clears the error', async () => {
    act(() => {
      void latest.voidInvoice('Wrong terms');
    });
    await settle(api.voids, 0, 'resolve', { errors: [{ message: 'Invoice is already void' }] });
    await settle(api.refetches, 0, 'resolve', undefined);
    act(() => latest.reset());
    expect(latest.error).toBeNull();
  });
});

// #222 spec revision 3, §7 (M7 round 2 observation 1; plan amendment 1,
// Task 12). StrictMode mounts, unmounts and remounts effects in development,
// so the hook's mounted flag must be set again on the remount: otherwise a
// failure while mounted is toasted as well as shown inline. Probe renders
// nothing, so any message text in the page is a toast.
describe('useVoidInvoice under StrictMode (#222 spec revision 3)', () => {
  function count(text: string): number {
    return (document.body.textContent ?? '').split(text).length - 1;
  }

  function renderStrict(withProbe = true) {
    act(() =>
      root.render(
        <StrictMode>
          <ToastProvider>{withProbe ? <Probe withLock={false} /> : null}</ToastProvider>
        </StrictMode>,
      ),
    );
  }

  beforeEach(() => {
    act(() => root.unmount());
    root = createRoot(container);
    renderStrict();
  });

  it('under StrictMode, a failed void while mounted sends one request, refetches once, and shows its message inline only', async () => {
    let result: Promise<boolean> | undefined;
    act(() => {
      result = latest.voidInvoice('Wrong terms');
    });
    await settle(api.voids, 0, 'resolve', { errors: [{ message: 'Invoice is already void' }] });
    await settle(api.refetches, 0, 'resolve', undefined);
    await expect(result).resolves.toBe(false);
    expect(api.voidInvoice).toHaveBeenCalledTimes(1);
    expect(api.refetch).toHaveBeenCalledTimes(1);
    expect(latest.error).toBe('Invoice is already void');
    expect(count('Invoice is already void')).toBe(0);
  });

  it('under StrictMode, a successful void sends one request, refetches once, and shows one success toast', async () => {
    act(() => {
      void latest.voidInvoice('Wrong terms');
    });
    await settle(api.voids, 0, 'resolve', VOIDED);
    await settle(api.refetches, 0, 'resolve', undefined);
    expect(api.voidInvoice).toHaveBeenCalledTimes(1);
    expect(api.refetch).toHaveBeenCalledTimes(1);
    expect(count('Invoice voided.')).toBe(1);
    expect(latest.error).toBeNull();
  });

  it('under StrictMode, a failure whose refetch unmounts the hook shows exactly one error toast', async () => {
    act(() => {
      void latest.voidInvoice('Wrong terms');
    });
    await settle(api.voids, 0, 'resolve', { errors: [{ message: 'Invoice is already void' }] });
    // The refetched data drops the host before the refetch promise settles.
    renderStrict(false);
    await settle(api.refetches, 0, 'resolve', undefined);
    expect(api.voidInvoice).toHaveBeenCalledTimes(1);
    expect(api.refetch).toHaveBeenCalledTimes(1);
    expect(count('Invoice is already void')).toBe(1);
  });
});
