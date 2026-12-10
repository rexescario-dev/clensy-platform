// @vitest-environment jsdom
import type { InvoicePaymentStatus, Role } from '@clensy/client';
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The void action and dialog (#222 plan Task 9, decision g) in jsdom. The
// real hook runs; only the Apollo mutation is mocked.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Deferred {
  options: unknown;
  reject: (error: unknown) => void;
  resolve: (value: unknown) => void;
}

const api = vi.hoisted(() => ({
  settled: vi.fn(),
  voidInvoice: vi.fn(),
  voids: [] as Deferred[],
}));

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useVoidInvoiceMutation: () => [api.voidInvoice, { loading: false }],
}));

const { InvoiceVoidAction } = await import('../components/billing/invoice-void-action');

const INVOICE = 'i1';

let container: HTMLDivElement;
let root: Root;

function render(role: Role, paymentStatus: InvoicePaymentStatus, amountPaidMinorUnits: number) {
  act(() =>
    root.render(
      <ToastProvider>
        <InvoiceVoidAction
          invoice={{ id: INVOICE, amountPaidMinorUnits, paymentStatus }}
          role={role}
          onSettled={api.settled}
        />
      </ToastProvider>,
    ),
  );
}

// As both hosts do (#222): the laundry card and the billing drawer stop
// rendering the action once the invoice is VOID, so it unmounts.
function renderAsHost(role: Role, paymentStatus: InvoicePaymentStatus, amountPaidMinorUnits: number) {
  act(() =>
    root.render(
      <ToastProvider>
        {paymentStatus === 'VOID' ? null : (
          <InvoiceVoidAction
            invoice={{ id: INVOICE, amountPaidMinorUnits, paymentStatus }}
            role={role}
            onSettled={api.settled}
          />
        )}
      </ToastProvider>,
    ),
  );
}

function count(text: string): number {
  return (document.body.textContent ?? '').split(text).length - 1;
}

function button(label: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find((b) => b.textContent === label);
}

function dialog(): HTMLElement | null {
  return document.querySelector('[role="dialog"]');
}

function type(text: string) {
  const area = document.querySelector('textarea')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, text);
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function submit() {
  act(() => {
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

beforeEach(() => {
  api.voids.length = 0;
  api.voidInvoice.mockReset();
  api.voidInvoice.mockImplementation(
    (options: unknown) =>
      new Promise((resolve, reject) => {
        api.voids.push({ options, reject, resolve });
      }),
  );
  api.settled.mockReset();
  api.settled.mockResolvedValue(undefined);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('InvoiceVoidAction (#222 Task 9)', () => {
  it('FINANCE on an UNPAID invoice with nothing paid: opens the dialog with the warning, the count and a destructive submit', () => {
    render('FINANCE', 'UNPAID', 0);
    const action = button('Void invoice')!;
    expect(action.disabled).toBe(false);
    act(() => action.click());
    const open = dialog()!;
    expect(open.textContent).toContain(
      'Voiding is permanent. The invoice keeps its number and history, and cannot be used again.',
    );
    expect(open.textContent).toContain('0/500');
    const confirm = open.querySelector('button[type="submit"]')!;
    expect(confirm.getAttribute('data-variant')).toBe('destructive');
    expect(confirm.textContent).toBe('Void invoice');
    type('Wrong terms');
    expect(open.textContent).toContain('11/500');
  });

  it('a blank reason shows reasonRequired and sends nothing', () => {
    render('TENANT_OWNER', 'REFUNDED', 0);
    act(() => button('Void invoice')!.click());
    type('   ');
    submit();
    expect(dialog()!.textContent).toContain('Enter a reason.');
    expect(document.querySelector('textarea')!.getAttribute('aria-invalid')).toBe('true');
    expect(api.voidInvoice).not.toHaveBeenCalled();
  });

  it('501 code points shows reasonTooLong and sends nothing; 500 emoji are sent', () => {
    render('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('a'.repeat(501));
    submit();
    expect(dialog()!.textContent).toContain('Use 500 characters or fewer.');
    expect(api.voidInvoice).not.toHaveBeenCalled();
    type('😀'.repeat(500));
    submit();
    expect(api.voidInvoice).toHaveBeenCalledTimes(1);
  });

  it('sends the invoice id and the reason, and Escape and Cancel do not close it while submitting', async () => {
    render('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('  Wrong terms ');
    submit();
    expect(api.voids[0]!.options).toEqual({ variables: { input: { invoiceId: INVOICE, reason: 'Wrong terms' } } });
    expect(dialog()!.textContent).toContain('Voiding…');
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    });
    expect(dialog()).not.toBeNull();
    act(() => button('Cancel')!.click());
    expect(dialog()).not.toBeNull();
    await act(async () => {
      api.voids[0]!.resolve({ data: { voidInvoice: { id: INVOICE } } });
    });
    expect(api.settled).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
    expect(document.body.textContent).toContain('Invoice voided.');
  });

  it('keeps the dialog open with the server message after a failure, and still refetches', async () => {
    render('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('Wrong terms');
    submit();
    await act(async () => {
      api.voids[0]!.resolve({
        errors: [{ message: 'Invoice still holds ₱100.00 in payments. Refund every payment before voiding it' }],
      });
    });
    expect(api.settled).toHaveBeenCalledTimes(1);
    const alert = dialog()!.querySelector('[role="alert"]')!;
    expect(alert.textContent).toBe('Invoice still holds ₱100.00 in payments. Refund every payment before voiding it');
    // Shown once, inline: no toast while the dialog can show it (M7 observation 1).
    expect(count('Invoice still holds ₱100.00')).toBe(1);
    // Escape closes it once nothing is in flight.
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    });
    expect(dialog()).toBeNull();
  });

  it('FINANCE on a PAID invoice: the action is disabled with the refund-first hint', () => {
    render('FINANCE', 'PAID', 45000);
    const action = button('Void invoice')!;
    expect(action.disabled).toBe(true);
    const hint = document.getElementById(action.getAttribute('aria-describedby')!)!;
    expect(hint.textContent).toBe('Refund all payments before voiding this invoice.');
  });

  it.each(['ANALYST', 'OPS_MANAGER'] as Role[])('%s sees no action', (role) => {
    render(role, 'UNPAID', 0);
    expect(button('Void invoice')).toBeUndefined();
  });

  it('a VOID invoice shows no action', () => {
    render('TENANT_OWNER', 'VOID', 0);
    expect(button('Void invoice')).toBeUndefined();
  });

  // #222 M7 observation 1(a): a payment landed elsewhere, so the refetch shows
  // money held while the dialog is open.
  it('after a failure whose refetch shows money held, the open dialog refuses to submit and shows the refund-first hint', async () => {
    render('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('Wrong terms');
    submit();
    await act(async () => {
      api.voids[0]!.resolve({
        errors: [{ message: 'Invoice still holds ₱100.00 in payments. Refund every payment before voiding it' }],
      });
    });
    render('FINANCE', 'PARTIALLY_PAID', 10000);
    const open = dialog()!;
    expect(open.textContent).toContain('Refund all payments before voiding this invoice.');
    const confirm = open.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(confirm.disabled).toBe(true);
    submit();
    expect(api.voidInvoice).toHaveBeenCalledTimes(1);
    expect(button('Cancel')!.disabled).toBe(false);
  });

  // #222 M7 observation 1(b): "already void" makes the host drop the action,
  // which unmounts the dialog and its inline alert; the message is not lost.
  it('when the refetch makes the host drop the action after a failure, the server message is shown as an error toast', async () => {
    let settle: (() => void) | undefined;
    api.settled.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve;
        }),
    );
    renderAsHost('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('Wrong terms');
    submit();
    await act(async () => {
      api.voids[0]!.resolve({ errors: [{ message: 'Invoice is already void' }] });
    });
    // Apollo applies the refetched data before its promise settles.
    renderAsHost('FINANCE', 'VOID', 0);
    expect(dialog()).toBeNull();
    await act(async () => {
      settle!();
    });
    expect(count('Invoice is already void')).toBe(1);
  });

  it('a success that makes the host drop the action shows only the success toast', async () => {
    let settle: (() => void) | undefined;
    api.settled.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve;
        }),
    );
    renderAsHost('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('Wrong terms');
    submit();
    await act(async () => {
      api.voids[0]!.resolve({ data: { voidInvoice: { id: INVOICE } } });
    });
    renderAsHost('FINANCE', 'VOID', 0);
    await act(async () => {
      settle!();
    });
    expect(document.body.textContent).toContain('Invoice voided.');
    expect(document.body.textContent).not.toContain('Unable to void invoice.');
  });
});

