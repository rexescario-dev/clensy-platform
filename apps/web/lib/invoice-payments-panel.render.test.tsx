// @vitest-environment jsdom
import type { InvoicePaymentStatus, PaymentRowFragment, Role } from '@clensy/client';
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { formatManilaDateTime } from './manila-time';

// The invoice payments panel (#39 Task 8) in jsdom. The real history and
// write hooks run; only the Apollo hooks are mocked.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Deferred {
  options: { variables: { input: Record<string, unknown> } };
  reject: (error: unknown) => void;
  resolve: (value: unknown) => void;
}

const panel = vi.hoisted(() => ({
  admins: vi.fn(),
  clientQuery: vi.fn(),
  invoice: null as unknown,
  record: vi.fn(),
  records: [] as Deferred[],
  refetch: vi.fn(),
  refund: vi.fn(),
  refunds: [] as Deferred[],
}));

vi.mock('@apollo/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@apollo/client')>()),
  useApolloClient: () => ({ query: panel.clientQuery }),
}));

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useAdminsQuery: (options: unknown) => panel.admins(options),
  useInvoicePaymentsQuery: () => ({
    data: { invoice: panel.invoice },
    error: undefined,
    loading: false,
    refetch: panel.refetch,
  }),
  useRecordInvoicePaymentMutation: () => [panel.record, { loading: false }],
  useRefundInvoicePaymentMutation: () => [panel.refund, { loading: false }],
}));

const { InvoicePaymentsPanel } = await import('../components/billing/invoice-payments-panel');
const { useLaundryMutationLock } = await import('./use-laundry-mutation-lock');
type Lock = ReturnType<typeof useLaundryMutationLock>;

const INVOICE = 'i1';
const VIEWER = 'staff-1';
// 11:04 in Manila.
const NOW = new Date('2026-11-02T03:04:30.000Z');

function payment(overrides: Partial<PaymentRowFragment> & Pick<PaymentRowFragment, 'id'>): PaymentRowFragment {
  return {
    invoiceId: INVOICE,
    recordedByStaffId: VIEWER,
    refundedPaymentId: null,
    amountMinorUnits: 30000,
    createdAt: '2026-11-01T00:00:00.000Z',
    method: 'CASH',
    paidAt: '2026-11-01T01:00:00.000Z',
    reference: null,
    refundableMinorUnits: 30000,
    status: 'COMPLETED',
    type: 'PAYMENT',
    ...overrides,
  };
}

function setInvoice(
  status: InvoicePaymentStatus,
  amounts: { due: number; paid: number; total: number },
  nodes: PaymentRowFragment[],
) {
  panel.invoice = {
    id: INVOICE,
    amountDueMinorUnits: amounts.due,
    amountPaidMinorUnits: amounts.paid,
    payments: { nodes, pageInfo: { hasNextPage: false } },
    paymentStatus: status,
    totalMinorUnits: amounts.total,
  };
}

const P1 = payment({ id: 'p1', refundableMinorUnits: 20000 });
const R1 = payment({
  id: 'r1',
  refundedPaymentId: 'p1',
  amountMinorUnits: 10000,
  paidAt: '2026-11-01T02:00:00.000Z',
  refundableMinorUnits: null,
  type: 'REFUND',
});
const P2 = payment({ id: 'p2', amountMinorUnits: 5000, paidAt: '2026-11-01T03:00:00.000Z', refundableMinorUnits: 5000 });
const G1 = payment({ id: 'g1', amountMinorUnits: 12500, method: 'GCASH', paidAt: '2026-11-01T06:15:00.000Z', refundableMinorUnits: 12500 });

let container: HTMLDivElement;
let root: Root;
const onChanged = vi.fn();
let pageLock: Lock;

// The laundry order page's host: the panel shares the page lock.
function LockedHost({ role }: { role: Role | undefined }) {
  pageLock = useLaundryMutationLock();
  return <InvoicePaymentsPanel invoiceId={INVOICE} lock={pageLock} role={role} viewerId={VIEWER} onChanged={onChanged} />;
}

function render(role: Role | undefined, options: { withLock?: boolean } = {}) {
  act(() =>
    root.render(
      <ToastProvider>
        {options.withLock ? (
          <LockedHost role={role} />
        ) : (
          <InvoicePaymentsPanel invoiceId={INVOICE} role={role} viewerId={VIEWER} onChanged={onChanged} />
        )}
      </ToastProvider>,
    ),
  );
}

function deferred(list: Deferred[]) {
  return (options: Deferred['options']) =>
    new Promise((resolve, reject) => {
      list.push({ options, reject, resolve });
    });
}

function buttons(text: string): HTMLButtonElement[] {
  return [...document.body.querySelectorAll('button')].filter((button) => button.textContent?.trim() === text);
}

// Every payment Refund button, by its visible label or its accessible name
// (#232, spec §3). Meaningful only while no dialog is open: the dialog's
// submit button is also "Refund payment".
function refundButtons(): HTMLButtonElement[] {
  return [...document.body.querySelectorAll('button')].filter((button) => {
    const text = button.textContent?.trim();
    return text === 'Refund' || text === 'Refund payment' || (button.getAttribute('aria-label') ?? '').startsWith('Refund ');
  });
}

function click(element: HTMLElement) {
  act(() => {
    element.click();
  });
}

function dialog(): HTMLElement {
  const found = document.body.querySelector<HTMLElement>('[role="dialog"]');
  if (!found) throw new Error('no dialog open');
  return found;
}

function field<T extends HTMLElement>(selector: string): T {
  const found = dialog().querySelector<T>(selector);
  if (!found) throw new Error(`no field ${selector}`);
  return found;
}

function type(selector: string, value: string) {
  const input = field<HTMLInputElement>(selector);
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

function choose(method: string) {
  const select = field<HTMLSelectElement>('select[name="payment-method"]');
  const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(select, method);
    select.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

function submit() {
  act(() => {
    field<HTMLFormElement>('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

function rows(): HTMLTableRowElement[] {
  return [...document.body.querySelectorAll<HTMLTableRowElement>('tbody tr')];
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  panel.records.length = 0;
  panel.refunds.length = 0;
  panel.record.mockReset();
  panel.record.mockImplementation(deferred(panel.records));
  panel.refund.mockReset();
  panel.refund.mockImplementation(deferred(panel.refunds));
  panel.refetch.mockReset();
  panel.refetch.mockResolvedValue(undefined);
  panel.clientQuery.mockReset();
  panel.admins.mockReset();
  panel.admins.mockReturnValue({ data: undefined, loading: false });
  onChanged.mockReset();
  onChanged.mockResolvedValue(undefined);
  setInvoice('PARTIALLY_PAID', { due: 25000, paid: 25000, total: 50000 }, [P1, R1, P2]);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

describe('InvoicePaymentsPanel amounts and history', () => {
  it('an OVERPAID invoice shows "Overpaid by ₱2.00" and no ₱-', () => {
    setInvoice('OVERPAID', { due: -200, paid: 50200, total: 50000 }, [payment({ id: 'p1', amountMinorUnits: 50200 })]);
    render('FINANCE');
    expect(container.textContent).toContain('Overpaid by ₱2.00');
    expect(container.textContent).toContain('Overpaid');
    expect(container.textContent).not.toContain('₱-');
  });

  it('renders a mixed history in server order, the refund as money out naming its original', () => {
    render('FINANCE');
    const list = rows();
    expect(list).toHaveLength(3);
    expect(list[0]!.textContent).toContain('₱300.00');
    expect(list[0]!.textContent).toContain('Payment');
    expect(list[1]!.textContent).toContain('Refund');
    expect(list[1]!.textContent).toContain('−₱100.00');
    expect(list[1]!.textContent).toContain(`Refund of ${formatManilaDateTime(P1.paidAt as string)} · ₱300.00`);
    expect(list[2]!.textContent).toContain('₱50.00');
    expect(list[0]!.textContent).toContain(formatManilaDateTime(P1.paidAt as string));
    expect(list[0]!.textContent).toContain('Cash');
    expect(list[0]!.textContent).toContain('You');
  });

  it('a REFUNDED invoice shows the badge, amount due equal to the total, and no Refund action', () => {
    setInvoice('REFUNDED', { due: 50000, paid: 0, total: 50000 }, [
      payment({ id: 'p1', amountMinorUnits: 50000, refundableMinorUnits: 0 }),
      payment({ id: 'r1', refundedPaymentId: 'p1', amountMinorUnits: 50000, refundableMinorUnits: null, type: 'REFUND' }),
    ]);
    render('FINANCE');
    expect(container.textContent).toContain('Refunded');
    const due = container.querySelector('[data-testid="payments-amount-due"]');
    expect(due?.textContent).toContain('₱500.00');
    expect(refundButtons()).toHaveLength(0);
  });

  // #222 (Invoice Voiding spec §4.10, decision m): a void invoice owes nothing.
  it('a VOID invoice shows the Void badge and no amount due, keeping its history', () => {
    setInvoice('VOID', { due: 50000, paid: 0, total: 50000 }, [
      payment({ id: 'p1', amountMinorUnits: 50000, refundableMinorUnits: 0 }),
      payment({ id: 'r1', refundedPaymentId: 'p1', amountMinorUnits: 50000, refundableMinorUnits: null, type: 'REFUND' }),
    ]);
    render('FINANCE');
    expect(container.textContent).toContain('Void');
    expect(container.querySelector('[data-testid="payments-amount-due"]')?.textContent).toBe('—');
    expect(rows()).toHaveLength(2);
  });

  it('empty history shows "No payments yet."', () => {
    setInvoice('UNPAID', { due: 50000, paid: 0, total: 50000 }, []);
    render('FINANCE');
    expect(container.textContent).toContain('No payments yet.');
  });

  it('a staff email is shown to TENANT_OWNER, "Staff member" otherwise', () => {
    setInvoice('PARTIALLY_PAID', { due: 20000, paid: 30000, total: 50000 }, [payment({ id: 'p1', recordedByStaffId: 'staff-2' })]);
    panel.admins.mockReturnValue({ data: { admins: [{ id: 'staff-2', email: 'two@example.com' }] }, loading: false });
    render('TENANT_OWNER');
    expect(rows()[0]!.textContent).toContain('two@example.com');
    render('FINANCE');
    expect(rows()[0]!.textContent).toContain('Staff member');
  });
});

describe('InvoicePaymentsPanel role gating', () => {
  it.each([
    ['FINANCE', true, true],
    ['CUSTOMER_SUPPORT', true, false],
    ['ANALYST', false, false],
  ] as const)('%s: record %s, refund %s', (role, record, refund) => {
    render(role);
    expect(buttons('Record payment').length > 0).toBe(record);
    expect(refundButtons().length > 0).toBe(refund);
  });

  it('VOID hides Record and Refund', () => {
    setInvoice('VOID', { due: 25000, paid: 25000, total: 50000 }, [P1]);
    render('TENANT_OWNER');
    expect(buttons('Record payment')).toHaveLength(0);
    expect(refundButtons()).toHaveLength(0);
  });

  it('runs the admins query only for TENANT_OWNER', () => {
    render('FINANCE');
    expect(panel.admins).toHaveBeenLastCalledWith(expect.objectContaining({ skip: true }));
    render('TENANT_OWNER');
    expect(panel.admins).toHaveBeenLastCalledWith(expect.objectContaining({ skip: false }));
  });
});

describe('InvoicePaymentsPanel record dialog', () => {
  function openRecord() {
    click(buttons('Record payment')[0]!);
  }

  it('pre-fills the amount due and paid-at now in Manila, with max now', () => {
    render('FINANCE');
    openRecord();
    expect(field<HTMLInputElement>('input[name="payment-amount"]').value).toBe('250.00');
    const paidAt = field<HTMLInputElement>('input[name="payment-paid-at"]');
    expect(paidAt.type).toBe('datetime-local');
    expect(paidAt.value).toBe('2026-11-02T11:04');
    expect(paidAt.max).toBe('2026-11-02T11:04');
    expect(field<HTMLSelectElement>('select[name="payment-method"]').required).toBe(true);
  });

  it.each([
    ['abc', 'Enter an amount such as 150.00.'],
    ['0', 'Enter an amount greater than zero.'],
    ['99999999999999999999', 'That amount is too large.'],
    ['21474836.48', 'That amount is too large.'],
  ])('%s shows the inline error and makes no call', (amount, message) => {
    render('FINANCE');
    openRecord();
    type('input[name="payment-amount"]', amount);
    submit();
    expect(dialog().textContent).toContain(message);
    expect(panel.record).not.toHaveBeenCalled();
  });

  it('starts with no method: an empty, disabled "Choose a method" option is selected', () => {
    render('FINANCE');
    openRecord();
    const select = field<HTMLSelectElement>('select[name="payment-method"]');
    expect(select.value).toBe('');
    expect(select.options[0]!.value).toBe('');
    expect(select.options[0]!.disabled).toBe(true);
    expect(select.options[0]!.textContent).toBe('Choose a method');
  });

  it('an untouched method shows the inline error and makes no call', () => {
    render('FINANCE');
    openRecord();
    submit();
    expect(dialog().textContent).toContain('Choose how the money moved.');
    expect(field<HTMLSelectElement>('select[name="payment-method"]').getAttribute('aria-invalid')).toBe('true');
    expect(panel.record).not.toHaveBeenCalled();
  });

  it('sends the chosen method', () => {
    render('FINANCE');
    openRecord();
    choose('GCASH');
    submit();
    expect(panel.records[0]!.options.variables.input).toMatchObject({ method: 'GCASH' });
  });

  it('an untouched paid-at sends no paidAt; the caller key is a UUID', () => {
    render('FINANCE');
    openRecord();
    choose('CASH');
    submit();
    const input = panel.records[0]!.options.variables.input;
    expect(input).not.toHaveProperty('paidAt');
    expect(input).toMatchObject({ amountMinorUnits: 25000, invoiceId: INVOICE, method: 'CASH' });
    expect(input.idempotencyKey).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
  });

  it('an edited paid-at is sent as Manila time', () => {
    render('FINANCE');
    openRecord();
    choose('CASH');
    type('input[name="payment-paid-at"]', '2026-11-01T09:30');
    submit();
    expect(panel.records[0]!.options.variables.input.paidAt).toBe('2026-11-01T09:30:00+08:00');
  });

  it('an edited paid-at that is not a real instant blocks the submit', () => {
    render('FINANCE');
    openRecord();
    type('input[name="payment-paid-at"]', '2026-02-31T09:30');
    submit();
    expect(panel.record).not.toHaveBeenCalled();
    expect(field<HTMLInputElement>('input[name="payment-paid-at"]').getAttribute('aria-invalid')).toBe('true');
  });

  it('an edited paid-at in the future shows an error message and sends nothing', () => {
    render('FINANCE');
    openRecord();
    type('input[name="payment-paid-at"]', '2026-11-03T09:30');
    submit();
    expect(panel.record).not.toHaveBeenCalled();
    expect(dialog().textContent).toContain('Enter a time that is not in the future.');
    expect(field<HTMLInputElement>('input[name="payment-paid-at"]').getAttribute('aria-invalid')).toBe('true');
  });

  it('a retry keeps the key; after success a reopened dialog has a new key', async () => {
    render('FINANCE');
    openRecord();
    choose('CASH');
    submit();
    await act(async () => {
      panel.records[0]!.reject({ graphQLErrors: [{ extensions: { originalError: { message: 'Server says no.' } } }] });
    });
    expect(dialog().querySelector('[role="alert"]')?.textContent).toBe('Server says no.');
    submit();
    expect(panel.record).toHaveBeenCalledTimes(2);
    const first = panel.records[0]!.options.variables.input.idempotencyKey;
    expect(panel.records[1]!.options.variables.input.idempotencyKey).toBe(first);
    await act(async () => {
      panel.records[1]!.resolve({ data: { recordInvoicePayment: { id: 'p9' } } });
    });
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.textContent).toContain('Payment recorded.');
    expect(panel.refetch).toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledTimes(1);
    openRecord();
    choose('CASH');
    submit();
    expect(panel.records[2]!.options.variables.input.idempotencyKey).not.toBe(first);
  });

  it('closing discards the key', async () => {
    render('FINANCE');
    openRecord();
    choose('CASH');
    submit();
    const first = panel.records[0]!.options.variables.input.idempotencyKey;
    await act(async () => {
      panel.records[0]!.reject(new Error('network down'));
    });
    expect(dialog().querySelector('[role="alert"]')?.textContent).toBe('Unable to record payment.');
    click(buttons('Cancel')[0]!);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    openRecord();
    expect(dialog().querySelector('[role="alert"]')).toBeNull();
    choose('CASH');
    submit();
    expect(panel.records[1]!.options.variables.input.idempotencyKey).not.toBe(first);
  });
});

describe('InvoicePaymentsPanel Refund button names (#232)', () => {
  const P1_NAME = 'Refund ₱300.00 Cash payment of Nov 1, 2026, 9:00 AM';
  const G1_NAME = 'Refund ₱125.00 GCash payment of Nov 1, 2026, 2:15 PM';

  beforeEach(() => {
    setInvoice('PARTIALLY_PAID', { due: 7500, paid: 42500, total: 50000 }, [P1, G1]);
  });

  it('names each Refund button after its own payment, with literal English', () => {
    render('FINANCE');
    expect(refundButtons().map((button) => button.getAttribute('aria-label'))).toEqual([P1_NAME, G1_NAME]);
  });

  it('shows "Refund" and starts the name with it', () => {
    render('FINANCE');
    for (const button of refundButtons()) {
      expect(button.textContent?.trim()).toBe('Refund');
      expect(button.getAttribute('aria-label')?.startsWith('Refund ')).toBe(true);
    }
  });

  it("a row's button is named with that row's displayed values: the payment amount, not the refundable remainder", () => {
    render('FINANCE');
    const row = rows()[0]!;
    for (const part of ['₱300.00', 'Cash', 'Nov 1, 2026, 9:00 AM']) expect(row.textContent).toContain(part);
    const name = row.querySelector('button')!.getAttribute('aria-label');
    expect(name).toBe(P1_NAME);
    expect(name).not.toContain('₱200.00');
  });

  it('the button found by its name refunds that payment', () => {
    render('FINANCE');
    click(refundButtons().find((button) => button.getAttribute('aria-label') === G1_NAME)!);
    choose('CASH');
    submit();
    expect(panel.refunds[0]!.options.variables.input).toMatchObject({ paymentId: 'g1', amountMinorUnits: 12500 });
  });
});

describe('InvoicePaymentsPanel refund dialog', () => {
  function openRefund() {
    click(refundButtons()[0]!);
  }

  it('shows the permanent-action notice and pre-fills the refundable amount', () => {
    render('FINANCE');
    openRefund();
    expect(dialog().textContent).toContain('Refunds are recorded permanently. They cannot be edited or deleted.');
    expect(field<HTMLInputElement>('input[name="payment-amount"]').value).toBe('200.00');
  });

  it('a refund above the refundable amount shows the cap and makes no call', () => {
    render('FINANCE');
    openRefund();
    type('input[name="payment-amount"]', '200.01');
    submit();
    expect(dialog().textContent).toContain('A refund cannot exceed ₱200.00.');
    expect(panel.refund).not.toHaveBeenCalled();
  });

  it('sends the original payment id', () => {
    render('FINANCE');
    openRefund();
    choose('CASH');
    submit();
    expect(panel.refunds[0]!.options.variables.input).toMatchObject({ amountMinorUnits: 20000, method: 'CASH', paymentId: 'p1' });
    expect(panel.refunds[0]!.options.variables.input).not.toHaveProperty('paidAt');
  });
});

describe('InvoicePaymentsPanel refund method', () => {
  it('an untouched method shows the inline error and makes no call', () => {
    render('FINANCE');
    click(refundButtons()[0]!);
    expect(field<HTMLSelectElement>('select[name="payment-method"]').value).toBe('');
    submit();
    expect(dialog().textContent).toContain('Choose how the money moved.');
    expect(field<HTMLSelectElement>('select[name="payment-method"]').getAttribute('aria-invalid')).toBe('true');
    expect(panel.refund).not.toHaveBeenCalled();
  });

  it('a refund carries its own method, not the original payment method', () => {
    setInvoice('PAID', { due: 0, paid: 50000, total: 50000 }, [
      payment({ id: 'g1', amountMinorUnits: 50000, method: 'GCASH', refundableMinorUnits: 50000 }),
    ]);
    render('FINANCE');
    click(refundButtons()[0]!);
    expect(field<HTMLSelectElement>('select[name="payment-method"]').value).toBe('');
    choose('CASH');
    submit();
    expect(panel.refunds[0]!.options.variables.input).toMatchObject({ method: 'CASH', paymentId: 'g1' });
  });
});

describe('InvoicePaymentsPanel with the page lock', () => {
  it('a submit refused by the lock shows the lock reason, not a stale error, and sends nothing', async () => {
    render('FINANCE', { withLock: true });
    click(buttons('Record payment')[0]!);
    choose('CASH');
    submit();
    await act(async () => {
      panel.records[0]!.reject({ graphQLErrors: [{ extensions: { originalError: { message: 'Server says no.' } } }] });
    });
    expect(dialog().querySelector('[role="alert"]')?.textContent).toBe('Server says no.');
    let lease: ReturnType<Lock['tryAcquire']> = null;
    act(() => {
      lease = pageLock.tryAcquire('transition');
    });
    submit();
    await act(async () => {});
    expect(panel.record).toHaveBeenCalledTimes(1);
    const alert = dialog().querySelector('[role="alert"]')?.textContent;
    expect(alert).toBe('Another change to this order is in progress. Try again when it finishes.');
    act(() => pageLock.release(lease!));
    submit();
    expect(panel.record).toHaveBeenCalledTimes(2);
    expect(panel.records[1]!.options.variables.input.idempotencyKey).toBe(panel.records[0]!.options.variables.input.idempotencyKey);
  });
});

describe('InvoicePaymentsPanel load more', () => {
  it('shows Load more while there is a next page; a failure keeps the rows', async () => {
    setInvoice('PARTIALLY_PAID', { due: 25000, paid: 25000, total: 50000 }, [P1]);
    (panel.invoice as { payments: { pageInfo: { hasNextPage: boolean } } }).payments.pageInfo.hasNextPage = true;
    panel.clientQuery.mockRejectedValue(new Error('network down'));
    render('FINANCE');
    await act(async () => {
      buttons('Load more')[0]!.click();
    });
    expect(panel.clientQuery).toHaveBeenCalledWith(expect.objectContaining({ variables: { id: INVOICE, offset: 1 } }));
    expect(container.textContent).toContain('Unable to load more payments.');
    expect(rows()).toHaveLength(1);
  });
});

// #222 spec revision 4, §4.10 point 6 (M7 round 3 observation 6; plan
// amendment 2, Task 16): a void attempt on the same surface reloads this
// history. The host signals it by raising `historyVersion`.
describe('InvoicePaymentsPanel historyVersion (#222 spec revision 4)', () => {
  function renderVersion(historyVersion: number, invoiceId = INVOICE) {
    act(() =>
      root.render(
        <ToastProvider>
          <InvoicePaymentsPanel
            historyVersion={historyVersion}
            invoiceId={invoiceId}
            role="FINANCE"
            viewerId={VIEWER}
            onChanged={onChanged}
          />
        </ToastProvider>,
      ),
    );
  }

  it('a new, higher historyVersion reloads the history from the first page and drops "Load more" pages; mounting, or an unchanged or lower value, does not', async () => {
    setInvoice('PARTIALLY_PAID', { due: 25000, paid: 25000, total: 50000 }, [P1]);
    (panel.invoice as { payments: { pageInfo: { hasNextPage: boolean } } }).payments.pageInfo.hasNextPage = true;
    panel.clientQuery.mockResolvedValue({
      data: { invoice: { id: INVOICE, payments: { nodes: [G1], pageInfo: { hasNextPage: false } } } },
    });
    renderVersion(1);
    expect(panel.refetch).not.toHaveBeenCalled();
    await act(async () => {
      buttons('Load more')[0]!.click();
    });
    expect(rows()).toHaveLength(2);

    await act(async () => renderVersion(2));
    expect(panel.refetch).toHaveBeenCalledTimes(1);
    expect(panel.refetch).toHaveBeenCalledWith({ id: INVOICE, offset: 0 });
    expect(rows()).toHaveLength(1);

    await act(async () => renderVersion(2));
    await act(async () => renderVersion(1));
    expect(panel.refetch).toHaveBeenCalledTimes(1);
  });

  // Found at M6 (plan amendment 2, deviation D7): the laundry card keeps its
  // active panel mounted when a replacement becomes active.
  it('when the invoice changes, the new invoice starts from its current version: only a later increase reloads it', async () => {
    renderVersion(1);
    await act(async () => renderVersion(2));
    expect(panel.refetch).toHaveBeenCalledTimes(1);
    await act(async () => renderVersion(0, 'i2'));
    expect(panel.refetch).toHaveBeenCalledTimes(1);
    await act(async () => renderVersion(1, 'i2'));
    expect(panel.refetch).toHaveBeenCalledTimes(2);
    expect(panel.refetch).toHaveBeenLastCalledWith({ id: 'i2', offset: 0 });
  });
});

describe('InvoicePaymentsPanel stale submit error (#231)', () => {
  const REFUND_ERROR = "This refund is more than the payment's refundable amount of ₱0.00.";
  const RECORD_ERROR = 'Server says no.';
  const LOCKED = 'Another change to this order is in progress. Try again when it finishes.';

  function openRecord() {
    click(buttons('Record payment')[0]!);
  }

  function openRefund() {
    click(refundButtons()[0]!);
  }

  function alertText(): string | null {
    return dialog().querySelector('[role="alert"]')?.textContent ?? null;
  }

  // A write-stage failure with a server message; the setup check.
  async function failWith(write: Deferred, message: string) {
    await act(async () => {
      write.reject({ graphQLErrors: [{ extensions: { originalError: { message } } }] });
    });
    expect(alertText()).toBe(message);
  }

  it.each<[string, () => void]>([
    ['method', () => choose('GCASH')],
    ['amount', () => type('input[name="payment-amount"]', '150.00')],
    ['reference', () => type('input[name="payment-reference"]', 'R-1')],
    ['paid-at', () => type('input[name="payment-paid-at"]', '2026-11-01T09:30')],
  ])('refund: editing %s hides the server error', async (_label, edit) => {
    render('FINANCE');
    openRefund();
    choose('CASH');
    submit();
    await failWith(panel.refunds[0]!, REFUND_ERROR);
    edit();
    expect(alertText()).toBeNull();
    expect(panel.refund).toHaveBeenCalledTimes(1);
  });

  it('refund: a resubmit that fails validation shows only the inline error', async () => {
    render('FINANCE');
    openRefund();
    choose('CASH');
    submit();
    await failWith(panel.refunds[0]!, REFUND_ERROR);
    type('input[name="payment-amount"]', '200.01');
    submit();
    expect(dialog().textContent).toContain('A refund cannot exceed ₱200.00.');
    expect(alertText()).toBeNull();
    expect(panel.refund).toHaveBeenCalledTimes(1);
  });

  it('record: editing a field hides the server error', async () => {
    render('FINANCE');
    openRecord();
    choose('CASH');
    submit();
    await failWith(panel.records[0]!, RECORD_ERROR);
    type('input[name="payment-reference"]', 'R-1');
    expect(alertText()).toBeNull();
    expect(panel.record).toHaveBeenCalledTimes(1);
  });

  it('record: a resubmit that fails validation shows only the inline error', async () => {
    render('FINANCE');
    openRecord();
    choose('CASH');
    submit();
    await failWith(panel.records[0]!, RECORD_ERROR);
    type('input[name="payment-amount"]', '0');
    submit();
    expect(dialog().textContent).toContain('Enter an amount greater than zero.');
    expect(alertText()).toBeNull();
    expect(panel.record).toHaveBeenCalledTimes(1);
  });

  it('record: a resubmit that fails validation without an edit (clock moved back) shows only the inline error', async () => {
    render('FINANCE');
    openRecord();
    choose('CASH');
    type('input[name="payment-paid-at"]', '2026-11-02T10:00');
    submit();
    expect(panel.records[0]!.options.variables.input.paidAt).toBe('2026-11-02T10:00:00+08:00');
    await failWith(panel.records[0]!, RECORD_ERROR);
    // 09:30 in Manila, before the edited 10:00.
    vi.setSystemTime(new Date('2026-11-02T01:30:00.000Z'));
    submit();
    expect(dialog().textContent).toContain('Enter a time that is not in the future.');
    expect(alertText()).toBeNull();
    expect(panel.record).toHaveBeenCalledTimes(1);
  });

  // M7 R1-1: an edit hides a lock-refusal reason too (spec §4.4, §7.2).
  it('record: editing a field hides a lock-refusal reason; the next submit rechecks the lock', async () => {
    render('FINANCE', { withLock: true });
    openRecord();
    choose('CASH');
    let lease: ReturnType<Lock['tryAcquire']> = null;
    act(() => {
      lease = pageLock.tryAcquire('transition');
    });
    submit();
    await act(async () => {});
    expect(alertText()).toBe(LOCKED);
    type('input[name="payment-reference"]', 'R-1');
    expect(alertText()).toBeNull();
    submit();
    await act(async () => {});
    expect(alertText()).toBe(LOCKED);
    expect(panel.record).not.toHaveBeenCalled();
    act(() => pageLock.release(lease!));
    submit();
    expect(panel.record).toHaveBeenCalledTimes(1);
  });
});

// #42 decision aa: the host asks the panel to open its own Record payment
// dialog by raising `recordPaymentRequest`.
describe('recordPaymentRequest (#42)', () => {
  function host(role: Role | undefined, request: number) {
    act(() =>
      root.render(
        <ToastProvider>
          <InvoicePaymentsPanel invoiceId={INVOICE} recordPaymentRequest={request} role={role} viewerId={VIEWER} onChanged={onChanged} />
        </ToastProvider>,
      ),
    );
  }

  function openDialog(): HTMLElement | null {
    return document.body.querySelector<HTMLElement>('[role="dialog"]');
  }

  it('opens the Record payment dialog when the request rises, and records nothing by itself', () => {
    setInvoice('UNPAID', { due: 5000, paid: 0, total: 5000 }, []);
    host('FINANCE', 0);
    expect(openDialog()).toBeNull();
    host('FINANCE', 1);
    expect(openDialog()?.querySelector('h2')?.textContent).toBe('Record payment');
    expect(panel.record).not.toHaveBeenCalled();
  });

  it('does not open on mount with a non-zero request, or for an unchanged one', () => {
    setInvoice('UNPAID', { due: 5000, paid: 0, total: 5000 }, []);
    host('FINANCE', 3);
    expect(openDialog()).toBeNull();
    host('FINANCE', 3);
    expect(openDialog()).toBeNull();
  });

  it('does not open for a role that cannot record payments', () => {
    setInvoice('UNPAID', { due: 5000, paid: 0, total: 5000 }, []);
    host('SCHEDULER', 0);
    host('SCHEDULER', 1);
    expect(openDialog()).toBeNull();
  });
});
