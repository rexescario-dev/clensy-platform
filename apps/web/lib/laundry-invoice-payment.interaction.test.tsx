// @vitest-environment jsdom
import type { InvoiceForOrderQuery, PaymentRowFragment } from '@clensy/client';
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The laundry Invoice card in jsdom (#222 spec revision 4, §4.10 point 6;
// plan amendment 2, Task 16). The real void action, payments panel and
// history hook run; only the Apollo hooks are mocked. Each invoice's history
// query has its own rows and its own `refetch` spy, so a test can tell which
// invoice's history reloaded. The static file
// `laundry-invoice-payment.render.test.tsx` covers the card's markup.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Invoice = InvoiceForOrderQuery['invoices']['nodes'][number];

interface Deferred {
  reject: (error: unknown) => void;
  resolve: (value: unknown) => void;
}

const api = vi.hoisted(() => ({
  refetchById: {} as Record<string, ReturnType<typeof vi.fn>>,
  rowsById: {} as Record<string, unknown[]>,
  statusById: {} as Record<string, { paid: number; status: string; total: number }>,
  voids: [] as Deferred[],
}));

vi.mock('@apollo/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@apollo/client')>()),
  useApolloClient: () => ({ query: vi.fn() }),
}));

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useAdminsQuery: () => ({ data: undefined, loading: false }),
  useInvoicePaymentsQuery: ({ variables }: { variables: { id: string } }) => {
    const id = variables.id;
    const figures = api.statusById[id]!;
    return {
      data: {
        invoice: {
          id,
          amountDueMinorUnits: figures.total - figures.paid,
          amountPaidMinorUnits: figures.paid,
          payments: { nodes: api.rowsById[id] ?? [], pageInfo: { hasNextPage: false } },
          paymentStatus: figures.status,
          totalMinorUnits: figures.total,
        },
      },
      error: undefined,
      loading: false,
      refetch: api.refetchById[id]!,
    };
  },
  useRecordInvoicePaymentMutation: () => [vi.fn(), { loading: false }],
  useRefundInvoicePaymentMutation: () => [vi.fn(), { loading: false }],
  useVoidInvoiceMutation: () => [
    () =>
      new Promise((resolve, reject) => {
        api.voids.push({ reject, resolve });
      }),
    { loading: false },
  ],
}));

const { LaundryInvoiceCard } = await import('../components/laundry/laundry-invoice-payment');

const HELD = 'Invoice still holds ₱100.00 in payments. Refund every payment before voiding it';

function invoice(id: string, number: string, overrides: Partial<Invoice> = {}): Invoice {
  return {
    id,
    replacesInvoiceId: null,
    voidedByStaffId: null,
    amountDueMinorUnits: 45000,
    amountPaidMinorUnits: 0,
    invoiceNumber: number,
    issueDate: '2026-12-01T00:00:00Z',
    paymentStatus: 'UNPAID',
    paymentTerms: 'PAY_ON_DELIVERY',
    totalMinorUnits: 45000,
    voidedAt: null,
    voidReason: null,
    ...overrides,
  } as Invoice;
}

const A = invoice('a', 'INV-2026-000001');
const B = invoice('b', 'INV-2026-000002', { replacesInvoiceId: 'a' });
const OLD = invoice('old', 'INV-2026-000000', {
  voidedByStaffId: 'staff-1',
  paymentStatus: 'VOID',
  voidedAt: '2026-11-30T00:00:00Z',
  voidReason: 'Wrong terms',
});

// A payment recorded elsewhere while the dialog was open.
const OUT_OF_BAND: PaymentRowFragment = {
  id: 'p-elsewhere',
  invoiceId: 'a',
  recordedByStaffId: 'staff-2',
  refundedPaymentId: null,
  amountMinorUnits: 10000,
  createdAt: '2026-12-10T01:00:00.000Z',
  method: 'CASH',
  paidAt: '2026-12-10T01:00:00.000Z',
  reference: null,
  refundableMinorUnits: 10000,
  status: 'COMPLETED',
  type: 'PAYMENT',
} as PaymentRowFragment;

let container: HTMLDivElement;
let root: Root;
const onVoidSettled = vi.fn();

function render(active: Invoice, voided: Invoice[]) {
  act(() =>
    root.render(
      <ToastProvider>
        <LaundryInvoiceCard
          failed={false}
          generating={false}
          invoice={active}
          role="FINANCE"
          view="invoice"
          viewerId="staff-1"
          voidedInvoices={voided}
          onGenerate={() => undefined}
          onPaymentsChanged={() => Promise.resolve()}
          onVoidSettled={onVoidSettled}
        />
      </ToastProvider>,
    ),
  );
}

function button(label: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find((b) => b.textContent === label);
}

// Open the active invoice's void dialog, submit a reason, and refuse it.
async function refuseVoid() {
  act(() => button('Void invoice')!.click());
  const area = document.querySelector('textarea')!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, 'Wrong terms');
    area.dispatchEvent(new Event('input', { bubbles: true }));
  });
  act(() => {
    document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await act(async () => {
    api.voids.at(-1)!.resolve({ errors: [{ message: HELD }] });
  });
}

function refundButtons(): HTMLButtonElement[] {
  return [...document.querySelectorAll('button')].filter((b) =>
    (b.getAttribute('aria-label') ?? b.textContent ?? '').startsWith('Refund'),
  );
}

beforeEach(() => {
  api.voids.length = 0;
  for (const id of ['a', 'b', 'old']) {
    api.rowsById[id] = [];
    api.refetchById[id] = vi.fn().mockResolvedValue(undefined);
  }
  api.statusById.a = { paid: 0, status: 'UNPAID', total: 45000 };
  api.statusById.b = { paid: 0, status: 'UNPAID', total: 45000 };
  api.statusById.old = { paid: 0, status: 'VOID', total: 45000 };
  onVoidSettled.mockReset();
  onVoidSettled.mockResolvedValue(undefined);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('LaundryInvoiceCard, history after a void attempt (#222 spec revision 4)', () => {
  it("after a refused void whose refetch shows a payment recorded elsewhere, the active invoice's history shows that payment and its Refund action", async () => {
    // The reload's page 0 refetch returns the payment recorded elsewhere.
    api.refetchById.a!.mockImplementation(() => {
      api.rowsById.a = [OUT_OF_BAND];
      api.statusById.a = { paid: 10000, status: 'PARTIALLY_PAID', total: 45000 };
      return Promise.resolve(undefined);
    });
    render(A, [OLD]);
    expect(refundButtons()).toHaveLength(0);
    await refuseVoid();
    expect(onVoidSettled).toHaveBeenCalledTimes(1);
    expect(api.refetchById.a).toHaveBeenCalledTimes(1);
    expect(api.refetchById.a).toHaveBeenCalledWith({ id: 'a', offset: 0 });
    // The history row itself, not the figures (which also read ₱100.00):
    // one row, the payment recorded elsewhere, with its Refund action in it
    // (M7 round 4 finding 2).
    const rows = [...document.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(1);
    expect(rows[0]!.textContent).toContain('₱100.00');
    expect(rows[0]!.textContent).toContain('Staff member');
    expect(refundButtons()).toHaveLength(1);
    expect(rows[0]!.contains(refundButtons()[0]!)).toBe(true);
  });

  it("a void attempt reloads only the targeted invoice's history", async () => {
    render(A, [OLD]);
    await refuseVoid();
    expect(api.refetchById.a).toHaveBeenCalledTimes(1);
    expect(api.refetchById.old).not.toHaveBeenCalled();
  });

  it('a later void of another invoice does not reload an earlier one', async () => {
    render(A, [OLD]);
    await refuseVoid();
    expect(api.refetchById.a).toHaveBeenCalledTimes(1);
    // A refusal keeps the dialog open; close it before the page moves on.
    act(() => button('Cancel')!.click());
    expect(document.querySelector('[role="dialog"]')).toBeNull();

    // A moves to the void history, and its replacement B is active.
    api.statusById.a = { paid: 0, status: 'VOID', total: 45000 };
    render(B, [{ ...A, paymentStatus: 'VOID', voidedAt: '2026-12-10T02:00:00Z', voidReason: 'Wrong terms' }, OLD]);
    await refuseVoid();
    expect(api.refetchById.b).toHaveBeenCalledTimes(1);
    expect(api.refetchById.a).toHaveBeenCalledTimes(1);
    expect(api.refetchById.old).not.toHaveBeenCalled();
  });
});
