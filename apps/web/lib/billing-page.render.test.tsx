// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The `/app/billing` list and invoice drawer (#39 Task 9, spec §4.10): the
// translated payment status labels, an overpaid due as "Overpaid by ₱x",
// and the invoice payments panel below the drawer's amount block. The real
// page and panel run; only the Apollo hooks and the router are mocked.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Deferred {
  options: unknown;
  reject: (error: unknown) => void;
  resolve: (value: unknown) => void;
}

interface DetailInvoice {
  id: string;
  appliedPromotionId?: string | null;
  replacesInvoiceId?: string | null;
  voidedByStaffId?: string | null;
  amountDueMinorUnits: number;
  amountPaidMinorUnits: number;
  discountDescription?: string | null;
  discountMinorUnits?: number;
  invoiceNumber?: string;
  paymentStatus: string;
  subtotalMinorUnits?: number;
  totalMinorUnits: number;
  voidReason?: string | null;
  voidedAt?: string | null;
}

const billing = vi.hoisted(() => ({
  detail: null as DetailInvoice | null,
  invoiceRefetch: vi.fn(),
  invoicesRefetch: vi.fn(),
  // #42: the drawer's invoice lines.
  lines: [] as unknown[],
  // #222 decision l: the drawer's `InvoiceForOrder` nodes and every call's options.
  orderInvoiceOptions: [] as Array<{ fetchPolicy?: string; skip?: boolean; variables?: unknown }>,
  orderInvoices: [] as unknown[],
  orderInvoicesError: undefined as Error | undefined,
  // #222 spec revision 4, §4.10 point 6: the drawer panel's history rows
  // and its page 0 `refetch`, so a test can see the history reload.
  paymentRows: [] as unknown[],
  paymentsRefetch: vi.fn(),
  record: vi.fn(),
  records: [] as Deferred[],
  role: 'FINANCE',
  rows: [] as unknown[],
  search: '',
  voidInvoice: vi.fn(),
  voids: [] as Deferred[],
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/billing',
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(billing.search),
}));

vi.mock('@apollo/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@apollo/client')>()),
  useApolloClient: () => ({ query: vi.fn() }),
}));

vi.mock('@clensy/client', () => ({
  InvoicePaymentsDocument: {},
  useAdminsQuery: () => ({ data: undefined }),
  useCurrentAdminQuery: () => ({ data: { currentAdmin: { id: 'staff-1', role: billing.role } } }),
  useInvoiceForOrderQuery: (options: { fetchPolicy?: string; skip?: boolean; variables?: unknown }) => {
    billing.orderInvoiceOptions.push(options);
    return {
      data:
        options.skip || billing.orderInvoicesError
          ? undefined
          : { invoices: { nodes: billing.orderInvoices, pageInfo: { hasNextPage: false } } },
      error: options.skip ? undefined : billing.orderInvoicesError,
      loading: false,
      refetch: () => Promise.resolve(),
    };
  },
  useInvoicePaymentsQuery: () => {
    const invoice = billing.detail;
    return {
      data: invoice
        ? { invoice: { ...invoice, payments: { nodes: billing.paymentRows, pageInfo: { hasNextPage: false } } } }
        : undefined,
      error: undefined,
      loading: false,
      refetch: billing.paymentsRefetch,
    };
  },
  useInvoiceQuery: () => {
    const invoice = billing.detail;
    return {
      data: invoice
        ? {
            invoice: {
              appliedPromotionId: null,
              replacesInvoiceId: null,
              voidedByStaffId: null,
              discountDescription: null,
              discountMinorUnits: 0,
              invoiceNumber: 'INV-2026-000001',
              subtotalMinorUnits: invoice.totalMinorUnits,
              voidedAt: null,
              voidReason: null,
              ...invoice,
              laundryOrderId: '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01',
              customer: { id: 'c1', fullName: 'Ana Reyes' },
              dueDate: null,
              issueDate: '2026-11-01T00:00:00.000Z',
              lines: { nodes: billing.lines },
              paymentTerms: 'PAY_NOW',
            },
          }
        : undefined,
      error: undefined,
      loading: false,
      refetch: billing.invoiceRefetch,
    };
  },
  useInvoicesQuery: () => ({
    data: { invoices: { nodes: billing.rows, totalCount: billing.rows.length } },
    error: undefined,
    loading: false,
    refetch: billing.invoicesRefetch,
  }),
  useRecordInvoicePaymentMutation: () => [billing.record, { loading: false }],
  useRefundInvoicePaymentMutation: () => [vi.fn(), { loading: false }],
  useVoidInvoiceMutation: () => [billing.voidInvoice, { loading: false }],
}));

const { default: BillingPage } = await import('../app/app/billing/page');

function row(id: string, paymentStatus: string, total: number, due: number) {
  return {
    id,
    amountDueMinorUnits: due,
    customer: { id: 'c1', fullName: 'Ana Reyes' },
    invoiceNumber: `INV-${id}`,
    issueDate: '2026-11-01T00:00:00.000Z',
    paymentStatus,
    totalMinorUnits: total,
  };
}

// Paid 10200 against a total of 10000: due is −200.
const OVERPAID: DetailInvoice = {
  id: 'i1',
  amountDueMinorUnits: -200,
  amountPaidMinorUnits: 10200,
  paymentStatus: 'OVERPAID',
  totalMinorUnits: 10000,
};

const PARTIAL: DetailInvoice = {
  id: 'i2',
  amountDueMinorUnits: 4000,
  amountPaidMinorUnits: 6000,
  paymentStatus: 'PARTIALLY_PAID',
  totalMinorUnits: 10000,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  billing.detail = null;
  billing.lines = [];
  billing.role = 'FINANCE';
  billing.rows = [row('i1', 'OVERPAID', 10000, -200), row('i2', 'PARTIALLY_PAID', 10000, 4000)];
  billing.search = '';
  billing.records.length = 0;
  billing.record.mockReset();
  billing.record.mockImplementation(
    (options: unknown) =>
      new Promise((resolve, reject) => {
        billing.records.push({ options, reject, resolve });
      }),
  );
  billing.orderInvoiceOptions.length = 0;
  billing.orderInvoices = [];
  billing.orderInvoicesError = undefined;
  billing.voids.length = 0;
  billing.voidInvoice.mockReset();
  billing.voidInvoice.mockImplementation(
    (options: unknown) =>
      new Promise((resolve, reject) => {
        billing.voids.push({ options, reject, resolve });
      }),
  );
  billing.invoiceRefetch.mockReset();
  billing.invoiceRefetch.mockResolvedValue({});
  billing.paymentRows = [];
  billing.paymentsRefetch.mockReset();
  billing.paymentsRefetch.mockResolvedValue(undefined);
  billing.invoicesRefetch.mockReset();
  billing.invoicesRefetch.mockResolvedValue({});
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function mount() {
  act(() =>
    root.render(
      <ToastProvider>
        <BillingPage />
      </ToastProvider>,
    ),
  );
}

function openDrawer(invoice: DetailInvoice) {
  billing.detail = invoice;
  billing.search = `detail=${invoice.id}`;
  mount();
}

function drawer(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[role="dialog"]');
  expect(found, 'drawer').not.toBeNull();
  return found!;
}

// The drawer's own amount block: the `dl` whose terms include Subtotal.
function amountBlock(): HTMLElement {
  const found = [...drawer().querySelectorAll<HTMLElement>('dl')].find((list) =>
    [...list.querySelectorAll('dt')].some((term) => term.textContent === 'Subtotal'),
  );
  expect(found, 'amount block').toBeDefined();
  return found!;
}

function definition(list: HTMLElement, term: string): string | undefined {
  const found = [...list.querySelectorAll('dt')].find((candidate) => candidate.textContent === term);
  return found?.nextElementSibling?.textContent ?? undefined;
}

function listCell(invoiceNumber: string, header: string): string | undefined {
  const table = container.querySelector('table');
  expect(table, 'list table').not.toBeNull();
  const headers = [...table!.querySelectorAll('thead th')].map((cell) => cell.textContent);
  const index = headers.indexOf(header);
  expect(index, header).toBeGreaterThan(-1);
  const found = [...table!.querySelectorAll('tbody tr')].find((candidate) => candidate.textContent?.includes(invoiceNumber));
  return found?.querySelectorAll('td')[index]?.textContent ?? undefined;
}

describe('/app/billing list', () => {
  it('labels the payment status badge in words, not the raw enum', () => {
    mount();
    expect(listCell('INV-i2', 'Payment')).toBe('Partially paid');
    expect(listCell('INV-i1', 'Payment')).toBe('Overpaid');
    expect(container.textContent).not.toContain('PARTIALLY_PAID');
    expect(container.textContent).not.toContain('OVERPAID');
  });

  it('shows an overpaid row’s amount due as "Overpaid by ₱2.00"', () => {
    mount();
    expect(listCell('INV-i1', 'Amount due')).toBe('Overpaid by ₱2.00');
    expect(listCell('INV-i2', 'Amount due')).toBe('₱40.00');
    expect(container.textContent).not.toContain('₱-');
  });
});

describe('/app/billing invoice drawer', () => {
  // #42 decision ae: a fee line is labelled from `kind`, an order line from
  // its frozen description.
  it('labels a RETURN_DELIVERY_FEE line "Return delivery" and an order line by its description', () => {
    const line = (id: string, kind: string, description: string) => ({
      id,
      amountMinorUnits: 5000,
      description,
      kind,
      quantity: 1,
      rateMinorUnits: 5000,
      unit: 'FLAT',
    });
    billing.lines = [
      line('l1', 'ORDER_LINE', 'Wash & fold'),
      line('l2', 'COLLECTION_FEE', 'frozen-collection'),
      line('l3', 'RETURN_DELIVERY_FEE', 'frozen-return'),
    ];
    openDrawer(PARTIAL);
    const labels = [...drawer().querySelectorAll('[data-invoice-line] [data-line-label]')].map((node) => node.textContent);
    expect(labels).toEqual(['Wash & fold', 'Collection', 'Return delivery']);
  });

  // #40 W7 (spec §4.12): the discount row shows only above 0.
  it('keeps the amount block, with an overpaid due as "Overpaid by ₱2.00" and no "₱-"', () => {
    openDrawer(OVERPAID);
    const block = amountBlock();
    expect(definition(block, 'Subtotal')).toBe('₱100.00');
    expect(definition(block, 'Discount')).toBeUndefined();
    expect(block.textContent).not.toContain('Discount');
    expect(definition(block, 'Total')).toBe('₱100.00');
    expect(definition(block, 'Amount paid')).toBe('₱102.00');
    expect(definition(block, 'Amount due')).toBe('Overpaid by ₱2.00');
    expect(drawer().textContent).not.toContain('₱-');
  });

  // #40 W7 (spec §4.8, §4.12): an applied promotion's discount, with its
  // description, between the subtotal and the total.
  it('shows the discount row with its description above 0', () => {
    openDrawer({
      ...OVERPAID,
      appliedPromotionId: 'ap-1',
      discountDescription: 'Welcome 10% (WELCOME10)',
      discountMinorUnits: 1000,
      subtotalMinorUnits: 11000,
      totalMinorUnits: 10000,
    });
    const block = amountBlock();
    const terms = [...block.querySelectorAll('dt')].map((term) => term.textContent);
    expect(terms.indexOf('Discount')).toBe(terms.indexOf('Subtotal') + 1);
    const discount = [...block.querySelectorAll('dt')].find((term) => term.textContent === 'Discount')!.nextElementSibling!;
    expect(discount.querySelector('[data-discount-amount]')?.textContent).toBe('₱10.00');
    expect(discount.querySelector('[data-discount-description]')?.textContent).toBe('Welcome 10% (WELCOME10)');
    expect(definition(block, 'Subtotal')).toBe('₱110.00');
    expect(definition(block, 'Total')).toBe('₱100.00');
  });

  it('labels the drawer payment status row in words', () => {
    openDrawer(PARTIAL);
    const status = [...drawer().querySelectorAll('dt')].find((term) => term.textContent === 'Payment status');
    expect(status, 'status row').toBeDefined();
    expect(status!.nextElementSibling?.textContent).toBe('Partially paid');
    expect(drawer().textContent).not.toContain('PARTIALLY_PAID');
  });

  it('labels the drawer payment terms row in words (#233)', () => {
    openDrawer(PARTIAL);
    const terms = [...drawer().querySelectorAll('dt')].find((term) => term.textContent === 'Payment terms');
    expect(terms, 'terms row').toBeDefined();
    expect(terms!.nextElementSibling?.textContent).toBe('Pay now');
    expect(drawer().textContent).not.toContain('PAY_NOW');
  });

  it('renders the payments panel below the amount block', () => {
    openDrawer(PARTIAL);
    const panel = drawer().querySelector<HTMLElement>('section[aria-label="Payments"]');
    expect(panel, 'payments panel').not.toBeNull();
    expect(amountBlock().compareDocumentPosition(panel!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel!.querySelector('[data-testid="payments-amount-due"]')?.textContent).toBe('₱40.00');
  });

  it('refetches both Invoice and Invoices after a successful payment', async () => {
    openDrawer(PARTIAL);
    const record = [...drawer().querySelectorAll('button')].find((button) => button.textContent === 'Record payment');
    expect(record, 'Record payment').toBeDefined();
    act(() => record!.click());
    const dialogs = document.body.querySelectorAll('[role="dialog"]');
    const form = dialogs[dialogs.length - 1]?.querySelector('form');
    expect(form, 'record form').not.toBeNull();
    // The method has no default (spec §4.10); choose one.
    act(() => {
      const method = form!.querySelector<HTMLSelectElement>('select[name="payment-method"]')!;
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(method, 'CASH');
      method.dispatchEvent(new Event('change', { bubbles: true }));
    });
    act(() => {
      form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(billing.record).toHaveBeenCalledTimes(1);
    expect(billing.invoiceRefetch).not.toHaveBeenCalled();
    expect(billing.invoicesRefetch).not.toHaveBeenCalled();
    await act(async () => {
      billing.records[0]!.resolve({ data: { recordInvoicePayment: { id: 'p1' } } });
    });
    expect(document.body.textContent).toContain('Payment recorded.');
    expect(billing.invoiceRefetch).toHaveBeenCalledTimes(1);
    expect(billing.invoicesRefetch).toHaveBeenCalledTimes(1);
  });
});

// #222 plan Task 9 (Invoice Voiding spec §4.10, decision l).
describe('/app/billing voiding (#222)', () => {
  const ORDER = '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01';

  const VOIDED: DetailInvoice = {
    id: 'v1',
    voidedByStaffId: 'staff-1',
    amountDueMinorUnits: 10000,
    amountPaidMinorUnits: 0,
    invoiceNumber: 'INV-0001',
    paymentStatus: 'VOID',
    totalMinorUnits: 10000,
    voidedAt: '2026-12-02T01:00:00.000Z',
    voidReason: 'Wrong terms',
  };

  const REPLACEMENT: DetailInvoice = {
    id: 'i2',
    replacesInvoiceId: 'v1',
    amountDueMinorUnits: 10000,
    amountPaidMinorUnits: 0,
    invoiceNumber: 'INV-0002',
    paymentStatus: 'UNPAID',
    totalMinorUnits: 10000,
  };

  function link(text: string): HTMLAnchorElement | undefined {
    return [...drawer().querySelectorAll('a')].find((anchor) => anchor.textContent === text);
  }

  function button(label: string): HTMLButtonElement | undefined {
    return [...document.body.querySelectorAll('button')].find((candidate) => candidate.textContent === label);
  }

  it('shows no amount due for a VOID row', () => {
    billing.rows = [row('v1', 'VOID', 10000, 10000), row('i2', 'UNPAID', 10000, 10000)];
    mount();
    expect(listCell('INV-v1', 'Amount due')).toBe('—');
    expect(listCell('INV-v1', 'Payment')).toBe('Void');
    expect(listCell('INV-i2', 'Amount due')).toBe('₱100.00');
  });

  it('the drawer for a void invoice shows the void details and Replaced by, and no void action', () => {
    billing.orderInvoices = [REPLACEMENT, VOIDED];
    openDrawer(VOIDED);
    expect(billing.orderInvoiceOptions.at(-1)).toEqual({
      fetchPolicy: 'network-only',
      skip: false,
      variables: { laundryOrderId: ORDER },
    });
    expect(drawer().textContent).toContain('Wrong terms');
    expect(drawer().textContent).toContain('Voided by');
    expect(link('Replaced by INV-0002')?.getAttribute('href')).toBe('/app/billing?detail=i2');
    expect(definition(amountBlock(), 'Amount due')).toBe('—');
    expect(button('Void invoice')).toBeUndefined();
  });

  it('the drawer for a replacement shows Replaces', () => {
    billing.orderInvoices = [REPLACEMENT, VOIDED];
    openDrawer(REPLACEMENT);
    expect(link('Replaces INV-0001')?.getAttribute('href')).toBe('/app/billing?detail=v1');
    expect(drawer().textContent).not.toContain('Replaced by');
    expect(drawer().textContent).not.toContain('Voided by');
  });

  it('FINANCE voids an active invoice from the drawer, then the drawer and the list refetch', async () => {
    billing.orderInvoices = [REPLACEMENT, VOIDED];
    openDrawer(REPLACEMENT);
    act(() => button('Void invoice')!.click());
    const dialogs = document.body.querySelectorAll('[role="dialog"]');
    const form = dialogs[dialogs.length - 1]!.querySelector('form')!;
    act(() => {
      const area = form.querySelector('textarea')!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, 'Wrong terms');
      area.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(billing.voids[0]!.options).toEqual({ variables: { input: { invoiceId: 'i2', reason: 'Wrong terms' } } });
    await act(async () => {
      billing.voids[0]!.resolve({ data: { voidInvoice: { id: 'i2' } } });
    });
    expect(document.body.textContent).toContain('Invoice voided.');
    expect(billing.invoiceRefetch).toHaveBeenCalledTimes(1);
    expect(billing.invoicesRefetch).toHaveBeenCalledTimes(1);
  });

  // #222 M7 observation 3: a failed lookup says so instead of degrading silently.
  it('says when the related invoices cannot be loaded, keeping the Replaces link', () => {
    billing.orderInvoicesError = new Error('network down');
    openDrawer(REPLACEMENT);
    const alert = [...drawer().querySelectorAll('[role="alert"]')].find(
      (node) => node.textContent === 'Unable to load related invoices.',
    );
    expect(alert, 'related-invoices alert').toBeDefined();
    expect(link('Replaces an earlier invoice')?.getAttribute('href')).toBe('/app/billing?detail=v1');
  });

  it('shows no related-invoices alert when the lookup succeeds', () => {
    billing.orderInvoices = [REPLACEMENT, VOIDED];
    openDrawer(REPLACEMENT);
    expect(drawer().textContent).not.toContain('Unable to load related invoices.');
  });

  // #222 spec revision 4, §4.10 point 6 (M7 round 3 observation 6; plan
  // amendment 2, Task 16): every void attempt reloads the drawer's payment
  // history from the first page, whatever its outcome.
  function voidFromDrawer() {
    act(() => button('Void invoice')!.click());
    const dialogs = document.body.querySelectorAll('[role="dialog"]');
    const form = dialogs[dialogs.length - 1]!.querySelector('form')!;
    act(() => {
      const area = form.querySelector('textarea')!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, 'Wrong terms');
      area.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
  }

  function historyRow(overrides: Record<string, unknown>) {
    return {
      id: 'p-elsewhere',
      invoiceId: 'i2',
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
      ...overrides,
    };
  }

  function drawerRefundButtons(): HTMLButtonElement[] {
    return [...drawer().querySelectorAll('button')].filter((candidate) =>
      (candidate.getAttribute('aria-label') ?? candidate.textContent ?? '').startsWith('Refund'),
    );
  }

  it("after a refused void whose refetch shows a payment recorded elsewhere, the drawer's history shows that payment and its Refund action", async () => {
    billing.orderInvoices = [REPLACEMENT, VOIDED];
    openDrawer(REPLACEMENT);
    billing.paymentsRefetch.mockImplementation(() => {
      billing.paymentRows = [historyRow({})];
      billing.detail = { ...REPLACEMENT, amountDueMinorUnits: 0, amountPaidMinorUnits: 10000, paymentStatus: 'PAID' };
      return Promise.resolve(undefined);
    });
    expect(drawerRefundButtons()).toHaveLength(0);
    voidFromDrawer();
    await act(async () => {
      billing.voids[0]!.resolve({
        errors: [{ message: 'Invoice still holds ₱100.00 in payments. Refund every payment before voiding it' }],
      });
    });
    expect(billing.paymentsRefetch).toHaveBeenCalledTimes(1);
    expect(billing.paymentsRefetch).toHaveBeenCalledWith({ id: 'i2', offset: 0 });
    expect(drawer().querySelectorAll('tbody tr')).toHaveLength(1);
    expect(drawerRefundButtons()).toHaveLength(1);
  });

  it("after a successful void, the drawer's history reflects a refund recorded elsewhere", async () => {
    // The drawer shows the invoice unpaid with no history; meanwhile a payment
    // was recorded and refunded elsewhere, so the void succeeds.
    billing.orderInvoices = [REPLACEMENT, VOIDED];
    openDrawer(REPLACEMENT);
    expect(drawer().querySelectorAll('tbody tr')).toHaveLength(0);
    billing.paymentsRefetch.mockImplementation(() => {
      billing.paymentRows = [
        historyRow({ refundableMinorUnits: 0 }),
        historyRow({
          id: 'r-elsewhere',
          refundedPaymentId: 'p-elsewhere',
          paidAt: '2026-12-10T02:00:00.000Z',
          refundableMinorUnits: null,
          type: 'REFUND',
        }),
      ];
      billing.detail = { ...REPLACEMENT, paymentStatus: 'VOID' };
      return Promise.resolve(undefined);
    });
    voidFromDrawer();
    await act(async () => {
      billing.voids[0]!.resolve({ data: { voidInvoice: { id: 'i2' } } });
    });
    expect(billing.paymentsRefetch).toHaveBeenCalledTimes(1);
    expect(billing.paymentsRefetch).toHaveBeenCalledWith({ id: 'i2', offset: 0 });
    expect(drawer().querySelectorAll('tbody tr')).toHaveLength(2);
    expect(drawer().textContent).toContain('Refund of');
    // The drawer's invoice and the list still refetch (decision h).
    expect(billing.invoiceRefetch).toHaveBeenCalledTimes(1);
    expect(billing.invoicesRefetch).toHaveBeenCalledTimes(1);
  });

  it('ANALYST sees no void action in the drawer', () => {
    billing.role = 'ANALYST';
    openDrawer(REPLACEMENT);
    expect(button('Void invoice')).toBeUndefined();
  });
});
