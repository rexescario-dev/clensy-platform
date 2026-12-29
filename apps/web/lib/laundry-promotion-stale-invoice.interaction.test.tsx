// @vitest-environment jsdom
import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable, type FetchResult } from '@apollo/client';
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// #292: the order page learns of an invoice generated elsewhere when a
// promotion change is refused because of it. The real `/app/laundry/[id]`
// page, generated hooks and Apollo client run; only the network link and the
// router are fakes, so Apollo itself decides when a refetch's data renders.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ORDER = '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01';
const INVOICE_MESSAGE = 'This order has an active invoice. Void it to change the promotion.';
const HINT = 'This order has an invoice. Void the invoice to change its promotion.';

type Variables = Record<string, unknown>;
// Data for an operation, an error, or a refusal with a reason.
type Answer = Error | Variables | { refusal: string };

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: ORDER }),
  usePathname: () => `/app/laundry/${ORDER}`,
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
}));

const { default: LaundryOrderPage } = await import('../app/app/laundry/[id]/page');

const PROMOTION = {
  id: 'p7',
  serviceId: null,
  __typename: 'Promotion',
  code: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  derivedState: 'RUNNING',
  discountType: 'FIXED_AMOUNT',
  discountValue: 5000,
  endsAt: null,
  minOrderAmountMinorUnits: null,
  minWeightGrams: null,
  name: 'Rainy day',
  perCustomerLimit: null,
  redemptionCount: 0,
  startsAt: '2026-12-01T00:00:00.000Z',
  status: 'ACTIVE',
  updatedAt: '2026-12-01T00:00:00.000Z',
  usageLimit: null,
};
const APPLIED = {
  id: 'ap-1',
  laundryOrderId: ORDER,
  promotionId: 'p1',
  __typename: 'AppliedPromotion',
  appliedAt: '2026-12-20T01:00:00.000Z',
  code: 'WELCOME10',
  discountBaseMinorUnits: 45000,
  discountMinorUnits: 4500,
  discountType: 'PERCENTAGE',
  discountValue: 1000,
  name: 'Welcome',
  removedAt: null,
};
const INVOICE = {
  id: 'inv-1',
  replacesInvoiceId: null,
  voidedByStaffId: null,
  __typename: 'Invoice',
  amountDueMinorUnits: 45000,
  amountPaidMinorUnits: 0,
  discountDescription: null,
  discountMinorUnits: 0,
  invoiceNumber: 'INV-0042',
  issueDate: '2026-12-29',
  paymentStatus: 'UNPAID',
  paymentTerms: 'PAY_ON_COMPLETION',
  totalMinorUnits: 45000,
  voidedAt: null,
  voidReason: null,
};
const PAGE_INFO = { __typename: 'OffsetPageInfo', hasNextPage: false, hasPreviousPage: false };

const invoices = (nodes: unknown[]) => ({ invoices: { __typename: 'InvoiceConnection', nodes, pageInfo: PAGE_INFO } });

let answers: Record<string, (variables: Variables) => Answer>;
// Answer delays by operation, in ms. The default is the next task.
let delays: Record<string, number>;
let inFlight: number;
let requests: string[];
let unanswered: string[];
let container: HTMLDivElement;
let root: Root;

const ORDER_ROW = {
  id: ORDER,
  customerId: 'c1',
  __typename: 'LaundryOrder',
  createdAt: '2026-12-28T01:00:00.000Z',
  customer: { id: 'c1', __typename: 'Customer', email: 'ana@example.com', fullName: 'Ana Reyes', phone: '555-0101' },
  fulfillmentType: 'PICKUP',
  intakeMethod: 'WALK_IN',
  lines: { __typename: 'LaundryOrderLinesConnection', nodes: [], pageInfo: PAGE_INFO },
  status: 'PRICED',
  totalMinorUnits: 45000,
  updatedAt: '2026-12-28T02:00:00.000Z',
  weightGrams: 5000,
};

beforeEach(() => {
  delays = {};
  inFlight = 0;
  requests = [];
  unanswered = [];
  answers = {
    // The payments panel names who recorded a payment.
    Admins: () => ({ admins: [] }),
    ApplyPromotionToLaundryOrder: () => ({ refusal: 'ORDER_HAS_ACTIVE_INVOICE' }),
    CurrentAdmin: () => ({
      currentAdmin: {
        id: 'a1',
        tenantId: 't1',
        __typename: 'CurrentAdmin',
        role: 'TENANT_OWNER',
        scope: 'TENANT',
        tenantLabelOverrides: null,
      },
    }),
    InvoiceForOrder: () => invoices([]),
    InvoicePayments: () => ({
      invoice: { ...INVOICE, payments: { __typename: 'InvoicePaymentsConnection', nodes: [], pageInfo: PAGE_INFO } },
    }),
    LaundryOrder: () => ({ laundryOrder: ORDER_ROW }),
    LaundryOrderAppliedPromotion: () => ({ laundryOrderAppliedPromotion: null }),
    RemovePromotionFromLaundryOrder: () => ({ refusal: 'ORDER_HAS_ACTIVE_INVOICE' }),
    SelectablePromotionsForLaundryOrder: () => ({ selectablePromotionsForLaundryOrder: [PROMOTION] }),
  };
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
  // A query this file does not answer fails the test by name.
  expect(unanswered).toEqual([]);
});

// Waits until every request is answered and none follows for a few tasks,
// however slow the machine is. A page that never goes idle fails the test.
async function settle() {
  for (let idle = 0, ticks = 0; idle < 3; ticks += 1) {
    expect(ticks, 'the page never went idle').toBeLessThan(500);
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    idle = inFlight === 0 ? idle + 1 : 0;
  }
}

function respond(operationName: string, variables: Variables): Answer {
  const answer = answers[operationName];
  if (answer) return answer(variables);
  unanswered.push(operationName);
  return new Error(`No answer for ${operationName}`);
}

async function openPage() {
  const link = new ApolloLink(
    ({ operationName, variables }) =>
      new Observable((observer) => {
        requests.push(operationName);
        inFlight += 1;
        const answer = respond(operationName, variables);
        setTimeout(() => {
          inFlight -= 1;
          if (answer instanceof Error) {
            observer.error(answer);
            return;
          }
          if (typeof answer.refusal === 'string') {
            const extensions = { code: 'BAD_REQUEST', originalError: { reason: answer.refusal, statusCode: 400 } };
            observer.next({ data: null, errors: [{ extensions, message: 'Refused' }] } as unknown as FetchResult);
          } else {
            observer.next({ data: answer });
          }
          observer.complete();
        }, delays[operationName] ?? 0);
      }),
  );
  const client = new ApolloClient({ cache: new InMemoryCache(), link });
  act(() =>
    root.render(
      <ApolloProvider client={client}>
        <ToastProvider>
          <LaundryOrderPage />
        </ToastProvider>
      </ApolloProvider>,
    ),
  );
  await settle();
  expect(requests.filter((name) => name === 'InvoiceForOrder')).toHaveLength(1);
}

function section(name: string): HTMLElement {
  return container.querySelector<HTMLElement>(`#laundry-order-${name}`)!;
}

function button(label: string, scope: ParentNode): HTMLButtonElement | undefined {
  return [...scope.querySelectorAll('button')].find((node) => node.textContent === label) as HTMLButtonElement | undefined;
}

function codeField(): HTMLInputElement | null {
  return container.querySelector<HTMLInputElement>('input[name="promotion-code"]');
}

async function applyCode() {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(codeField(), 'WELCOME10');
    codeField()!.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => {
    codeField()!.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await settle();
}

async function removePromotion() {
  act(() => button('Remove', section('promotion'))!.click());
  await act(async () => button('Remove promotion', document.querySelector('[role="dialog"]')!)!.click());
  await settle();
}

const refreshes = () => requests.filter((name) => name === 'InvoiceForOrder').length - 1;

// Which reload answers first after the refusal.
const TIMINGS: [string, Record<string, number>][] = [
  ['the invoices first', { LaundryOrderAppliedPromotion: 10, SelectablePromotionsForLaundryOrder: 15 }],
  ['the invoices last', { InvoiceForOrder: 20 }],
];

describe.each(TIMINGS)('an invoice generated in another tab, answering %s', (_label, timing) => {
  beforeEach(() => {
    delays = timing;
  });

  it('R1: a refused apply shows the invoice, and the hint in place of the form', async () => {
    await openPage();
    expect(codeField()).not.toBeNull();
    expect(button('Generate invoice', section('invoice'))).toBeDefined();
    answers.InvoiceForOrder = () => invoices([INVOICE]);
    await applyCode();
    expect(refreshes()).toBe(1);
    expect(section('promotion').textContent).toContain(HINT);
    expect(section('promotion').textContent).not.toContain(INVOICE_MESSAGE);
    expect(codeField()).toBeNull();
    expect(section('promotion').querySelector('[data-selectable-promotion]')).toBeNull();
    expect(section('invoice').textContent).toContain('INV-0042');
    expect(button('Generate invoice', section('invoice'))).toBeUndefined();
  });

  it('R2: a refused removal shows the promotion read-only, with the hint', async () => {
    answers.LaundryOrderAppliedPromotion = () => ({ laundryOrderAppliedPromotion: APPLIED });
    await openPage();
    answers.InvoiceForOrder = () => invoices([INVOICE]);
    await removePromotion();
    expect(refreshes()).toBe(1);
    expect(section('promotion').textContent).toContain('WELCOME10');
    expect(section('promotion').textContent).toContain(HINT);
    expect(section('promotion').textContent).not.toContain(INVOICE_MESSAGE);
    expect(button('Remove', section('promotion'))).toBeUndefined();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(section('invoice').textContent).toContain('INV-0042');
  });

  it('R3: a failed refresh after a refused apply keeps the message, without the form', async () => {
    await openPage();
    answers.InvoiceForOrder = () => new Error('down');
    await applyCode();
    expect(refreshes()).toBe(1);
    expect(codeField()).toBeNull();
    expect(section('promotion').querySelector('[role="alert"]')?.textContent).toBe(INVOICE_MESSAGE);
    expect(section('invoice').textContent).toContain('Unable to load invoice.');
  });

  it('R4: when the invoice is gone again, the form is back with the message', async () => {
    await openPage();
    await applyCode();
    expect(refreshes()).toBe(1);
    expect(button('Apply', codeField()!.form!)!.disabled).toBe(false);
    expect(container.querySelector('#promotion-code-error')?.textContent).toBe(INVOICE_MESSAGE);
  });

  it('R5: a failed refresh after a refused removal keeps the message with the promotion', async () => {
    answers.LaundryOrderAppliedPromotion = () => ({ laundryOrderAppliedPromotion: APPLIED });
    await openPage();
    answers.InvoiceForOrder = () => new Error('down');
    await removePromotion();
    expect(refreshes()).toBe(1);
    expect(section('promotion').textContent).toContain('WELCOME10');
    expect(button('Remove', section('promotion'))).toBeUndefined();
    expect(section('promotion').querySelector('[role="alert"]')?.textContent).toBe(INVOICE_MESSAGE);
  });

  it.each([
    ['active', HINT],
    ['failed', 'No promotion applied.'],
  ])('R6: a refused apply, refresh %s, leaves focus on "%s"', async (refresh, target) => {
    await openPage();
    answers.InvoiceForOrder = () => (refresh === 'failed' ? new Error('down') : invoices([INVOICE]));
    act(() => codeField()!.focus());
    await applyCode();
    expect(document.activeElement?.textContent).toBe(target);
  });

  it.each([
    ['active', HINT],
    ['failed', 'Welcome'],
  ])('R6: a refused removal, refresh %s, leaves focus on "%s"', async (refresh, target) => {
    answers.LaundryOrderAppliedPromotion = () => ({ laundryOrderAppliedPromotion: APPLIED });
    await openPage();
    answers.InvoiceForOrder = () => (refresh === 'failed' ? new Error('down') : invoices([INVOICE]));
    act(() => button('Remove', section('promotion'))!.focus());
    await removePromotion();
    expect(document.activeElement?.textContent).toBe(target);
  });

  it('R7: cancelling the order on the page ends the message', async () => {
    await openPage();
    await applyCode();
    expect(section('promotion').textContent).toContain(INVOICE_MESSAGE);
    const cancelled = { ...ORDER_ROW, status: 'CANCELLED' };
    answers.CancelLaundryOrder = () => ({ cancelLaundryOrder: cancelled });
    answers.LaundryOrder = () => ({ laundryOrder: cancelled });
    act(() => button('Cancel order', container)!.click());
    await act(async () => button('Cancel order', document.querySelector('[role="dialog"]')!)!.click());
    await settle();
    expect(requests).toContain('CancelLaundryOrder');
    expect(codeField()).toBeNull();
    expect(section('promotion').textContent).toContain('No promotion applied.');
    expect(section('promotion').textContent).not.toContain(INVOICE_MESSAGE);
  });

  // Characterization tests: each proven able to fail by the break its plan
  // entry names.
  it('C2: an unknown code does not refresh the invoices', async () => {
    answers.ApplyPromotionToLaundryOrder = () => ({ refusal: 'PROMOTION_CODE_UNKNOWN' });
    await openPage();
    await applyCode();
    expect(refreshes()).toBe(0);
    expect(container.querySelector('#promotion-code-error')?.textContent).toBe('No promotion has this code.');
  });

  it('C10: a refresh answered with a server error keeps the message after a refused apply', async () => {
    await openPage();
    answers.InvoiceForOrder = () => ({ refusal: 'INTERNAL' });
    await applyCode();
    expect(refreshes()).toBe(1);
    expect(codeField()).toBeNull();
    expect(section('promotion').textContent).toContain(INVOICE_MESSAGE);
    expect(section('invoice').textContent).toContain('Unable to load invoice.');
  });

  it('C10: a refresh answered with a server error keeps the message after a refused removal', async () => {
    answers.LaundryOrderAppliedPromotion = () => ({ laundryOrderAppliedPromotion: APPLIED });
    await openPage();
    answers.InvoiceForOrder = () => ({ refusal: 'INTERNAL' });
    await removePromotion();
    expect(refreshes()).toBe(1);
    expect(section('promotion').textContent).toContain('WELCOME10');
    expect(button('Remove', section('promotion'))).toBeUndefined();
    expect(section('promotion').textContent).toContain(INVOICE_MESSAGE);
  });

  it('C11: an active invoice with a failed applied reload shows the load error and the message', async () => {
    await openPage();
    answers.InvoiceForOrder = () => invoices([INVOICE]);
    answers.LaundryOrderAppliedPromotion = () => new Error('down');
    await applyCode();
    expect(section('promotion').textContent).toContain('Unable to load the promotion.');
    expect(section('promotion').textContent).toContain(INVOICE_MESSAGE);
    expect(section('invoice').textContent).toContain('INV-0042');
  });

  it('C12: a refused apply that finds a promotion in effect ends read-only with the hint', async () => {
    await openPage();
    answers.InvoiceForOrder = () => invoices([INVOICE]);
    answers.LaundryOrderAppliedPromotion = () => ({ laundryOrderAppliedPromotion: APPLIED });
    await applyCode();
    expect(section('promotion').textContent).toContain('WELCOME10');
    expect(section('promotion').textContent).toContain(HINT);
    expect(section('promotion').textContent).not.toContain(INVOICE_MESSAGE);
    expect(button('Remove', section('promotion'))).toBeUndefined();
  });

  it('C12: a refused removal whose promotion is gone ends read-only with the hint', async () => {
    answers.LaundryOrderAppliedPromotion = () => ({ laundryOrderAppliedPromotion: APPLIED });
    await openPage();
    answers.InvoiceForOrder = () => invoices([INVOICE]);
    answers.LaundryOrderAppliedPromotion = () => ({ laundryOrderAppliedPromotion: null });
    await removePromotion();
    expect(section('promotion').textContent).toContain('No promotion applied.');
    expect(section('promotion').textContent).toContain(HINT);
    expect(section('promotion').textContent).not.toContain(INVOICE_MESSAGE);
    expect(codeField()).toBeNull();
  });
});
