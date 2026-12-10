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


// #222 spec revision 3, §4.10 "Blocked void dialog" (M7 round 2 observation 6;
// plan amendment 1, Task 11). Money lands while the dialog is open: the server
// refuses the void, the refetch shows money held, and the dialog stays open.
describe('InvoiceVoidDialog, blocked (#222 spec revision 3)', () => {
  const HINT = 'Refund all payments before voiding this invoice.';
  const HELD = 'Invoice still holds ₱100.00 in payments. Refund every payment before voiding it';

  function region(): HTMLElement {
    const found = dialog()!.querySelectorAll<HTMLElement>('[role="status"]');
    expect(found).toHaveLength(1);
    return found[0]!;
  }

  function confirm(): HTMLButtonElement {
    return dialog()!.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  }

  function cancel(): HTMLButtonElement {
    return button('Cancel')!;
  }

  function open() {
    render('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('Wrong terms');
  }

  async function failHeld() {
    submit();
    await act(async () => {
      api.voids[0]!.resolve({ errors: [{ message: HELD }] });
    });
  }

  function holdMoney() {
    render('FINANCE', 'PARTIALLY_PAID', 10000);
  }

  it('opening the dialog renders an empty status region, and the submit has no description from it', () => {
    open();
    const status = region();
    expect(status.textContent).toBe('');
    expect(status.id).not.toBe('');
    expect(confirm().getAttribute('aria-describedby')).toBeNull();
    expect(cancel().getAttribute('aria-describedby')).toBeNull();
  });

  it('after a failure whose refetch shows money held, the status region announces the hint and describes the disabled submit and Cancel', async () => {
    open();
    const atOpen = region();
    await failHeld();
    holdMoney();
    const status = region();
    expect(status).toBe(atOpen);
    expect(status.textContent).toBe(HINT);
    expect(confirm().disabled).toBe(true);
    expect(confirm().getAttribute('aria-describedby')).toBe(status.id);
    expect(cancel().disabled).toBe(false);
    expect(cancel().getAttribute('aria-describedby')).toBe(status.id);
    expect(dialog()!.querySelectorAll('[role="alert"]')).toHaveLength(1);
  });

  it('when the dialog becomes blocked with focus on the submit, focus moves to Cancel', async () => {
    open();
    act(() => confirm().focus());
    await failHeld();
    expect(document.activeElement).toBe(confirm());
    holdMoney();
    expect(document.activeElement).toBe(cancel());
  });

  it('when the dialog becomes blocked with focus on the page body, focus moves to Cancel', async () => {
    open();
    act(() => confirm().focus());
    await failHeld();
    act(() => confirm().blur());
    expect(document.activeElement).toBe(document.body);
    holdMoney();
    expect(document.activeElement).toBe(cancel());
  });

  // Characterization: pinned by break (d).
  it('when the dialog becomes blocked with focus in the reason field, focus stays there', async () => {
    open();
    // jsdom has no layout, so the Modal focuses its container on open.
    const area = document.querySelector('textarea')!;
    act(() => area.focus());
    await failHeld();
    holdMoney();
    expect(document.activeElement).toBe(area);
  });

  // Characterization: pinned by break (g). jsdom has no layout, so the focus
  // trap's focusable list is empty and Tab pins focus to the dialog; the real
  // Tab order is checked in the browser.
  it('a blocked dialog: Tab from Cancel keeps focus inside the dialog, Escape closes it, and Cancel closes it', async () => {
    open();
    await failHeld();
    holdMoney();
    act(() => cancel().focus());
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Tab' }));
    });
    expect(dialog()!.contains(document.activeElement)).toBe(true);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    });
    expect(dialog()).toBeNull();

    act(() => button('Void invoice')!.click());
    expect(dialog()).toBeNull();
    render('FINANCE', 'UNPAID', 0);
    act(() => button('Void invoice')!.click());
    type('Wrong terms again');
    submit();
    await act(async () => {
      api.voids[1]!.resolve({ errors: [{ message: HELD }] });
    });
    holdMoney();
    act(() => cancel().click());
    expect(dialog()).toBeNull();
  });

  // Characterization of the correct implementation: pinned by break (e).
  it('the focus move happens once', async () => {
    open();
    act(() => confirm().focus());
    await failHeld();
    holdMoney();
    expect(document.activeElement).toBe(cancel());
    act(() => cancel().blur());
    type('Wrong terms, still');
    holdMoney();
    expect(document.activeElement).toBe(document.body);
  });

  it('the empty status region is not inside the gap container and is not hidden', () => {
    open();
    const status = region();
    expect(status.closest('.gap-4')).toBeNull();
    expect(status.hasAttribute('hidden')).toBe(false);
    expect(status.hasAttribute('aria-hidden')).toBe(false);
    // Spec revision 4, §7 (M7 round 3 observation 1): no class that hides it,
    // with or without a variant (`hidden`, `invisible`, `empty:hidden`, …).
    expect(status.className.split(/\s+/).filter((c) => /(^|:)(hidden|invisible)$/.test(c))).toEqual([]);
    expect(status.className.split(/\s+/)).toContain('empty:mt-0');
  });

  it('when the refetch shows money held while the void is still in flight, focus moves to Cancel only after it settles', async () => {
    let settle: (() => void) | undefined;
    api.settled.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          settle = resolve;
        }),
    );
    open();
    act(() => confirm().focus());
    await failHeld();
    // Apollo applies the refetched data before its promise settles.
    holdMoney();
    expect(cancel().disabled).toBe(true);
    expect(document.activeElement).toBe(confirm());
    await act(async () => {
      settle!();
    });
    expect(cancel().disabled).toBe(false);
    expect(document.activeElement).toBe(cancel());
  });

  it('a blocked dialog unblocks when a refetch shows nothing paid', async () => {
    open();
    await failHeld();
    holdMoney();
    render('FINANCE', 'REFUNDED', 0);
    const status = region();
    expect(status.textContent).toBe('');
    expect(confirm().disabled).toBe(false);
    expect(confirm().getAttribute('aria-describedby')).toBeNull();
    expect(cancel().getAttribute('aria-describedby')).toBeNull();
    submit();
    expect(api.voidInvoice).toHaveBeenCalledTimes(2);
    expect(api.voids[1]!.options).toEqual({ variables: { input: { invoiceId: INVOICE, reason: 'Wrong terms' } } });
  });
});

// #222 spec revision 4, §4.10 point 7 (M7 round 3 observation 5; plan
// amendment 2, Task 15). The Modal returns focus to the Void trigger on close;
// when that trigger is disabled with the refund-first hint, focus would fall
// to the page body, so it moves to the hint instead. jsdom's `click()` does
// not focus, and the Modal records the focused element as its trigger, so
// each case focuses the trigger before clicking it.
describe('InvoiceVoidAction, focus on close (#222 spec revision 4)', () => {
  const HELD = 'Invoice still holds ₱100.00 in payments. Refund every payment before voiding it';

  function trigger(): HTMLButtonElement {
    return [...document.querySelectorAll('button')].find(
      (b) => b.textContent === 'Void invoice' && !dialog()?.contains(b),
    )!;
  }

  function hint(): HTMLElement | null {
    const id = trigger().getAttribute('aria-describedby');
    return id ? document.getElementById(id) : null;
  }

  function openFromTrigger() {
    act(() => trigger().focus());
    act(() => trigger().click());
  }

  async function openBlocked() {
    render('FINANCE', 'UNPAID', 0);
    openFromTrigger();
    type('Wrong terms');
    submit();
    await act(async () => {
      api.voids[0]!.resolve({ errors: [{ message: HELD }] });
    });
    render('FINANCE', 'PARTIALLY_PAID', 10000);
    expect(dialog()).not.toBeNull();
  }

  it('closing a blocked dialog with Cancel moves focus to the refund-first hint, which is not in the tab order', async () => {
    await openBlocked();
    act(() => button('Cancel')!.click());
    expect(dialog()).toBeNull();
    expect(trigger().disabled).toBe(true);
    expect(hint()).not.toBeNull();
    expect(document.activeElement).toBe(hint());
    expect(hint()!.getAttribute('tabindex')).toBe('-1');
  });

  it('closing a blocked dialog with Escape, or by the backdrop, moves focus to the hint', async () => {
    await openBlocked();
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' }));
    });
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(hint());

    act(() => root.unmount());
    root = createRoot(container);
    api.voids.length = 0;
    await openBlocked();
    act(() => dialog()!.parentElement!.click());
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(hint());
  });

  it('the hint has a keyboard focus indicator', () => {
    render('FINANCE', 'PAID', 45000);
    expect(hint()!.className.split(/\s+/).some((c) => c.startsWith('focus-visible:ring'))).toBe(true);
  });

  // Characterization: ordinary Modal behavior, pinned by break (l).
  it('closing an unblocked dialog with Cancel returns focus to the enabled trigger', () => {
    render('FINANCE', 'UNPAID', 0);
    openFromTrigger();
    expect(dialog()).not.toBeNull();
    act(() => button('Cancel')!.click());
    expect(dialog()).toBeNull();
    expect(trigger().disabled).toBe(false);
    expect(document.activeElement).toBe(trigger());
  });

  // Characterization: pinned by break (k).
  it('with the trigger disabled only by the page lock, closing moves focus to no hint', () => {
    const lock = {
      held: false,
      isHeld: () => lock.held,
      release: () => undefined,
      tryAcquire: () => null,
    };
    function renderLocked() {
      act(() =>
        root.render(
          <ToastProvider>
            <InvoiceVoidAction
              invoice={{ id: INVOICE, amountPaidMinorUnits: 0, paymentStatus: 'UNPAID' }}
              lock={lock as never}
              role="FINANCE"
              onSettled={api.settled}
            />
          </ToastProvider>,
        ),
      );
    }
    renderLocked();
    openFromTrigger();
    lock.held = true;
    renderLocked();
    act(() => button('Cancel')!.click());
    expect(dialog()).toBeNull();
    expect(trigger().disabled).toBe(true);
    expect(hint()).toBeNull();
    // No refund-first hint anywhere (a locked trigger is not a held-money one),
    // nothing made programmatically focusable, and focus on no paragraph.
    expect(container.textContent).not.toContain('Refund all payments before voiding this invoice.');
    expect(container.querySelectorAll('[tabindex="-1"]')).toHaveLength(0);
    expect(document.activeElement?.tagName).not.toBe('P');
  });

  // Characterization: pinned by break (k2).
  it('while the trigger is enabled, no hint is rendered and nothing outside the dialog has tabindex -1', () => {
    render('FINANCE', 'UNPAID', 0);
    expect(trigger().disabled).toBe(false);
    expect(hint()).toBeNull();
    expect(container.querySelectorAll('[tabindex="-1"]')).toHaveLength(0);
  });
});
