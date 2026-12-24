// @vitest-environment jsdom
import { ApolloClient, ApolloLink, ApolloProvider, InMemoryCache, Observable } from '@apollo/client';
import { CustomerDocument } from '@clensy/client';
import { ToastProvider } from '@clensy/ui';
import { act, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The customer drawer's balance, loyalty and laundry history (#41; Customer
// History & Loyalty spec §4.7). The real `/app/customers` page, generated
// hooks and Apollo client run; only the network link and the router are
// fakes, so every assertion about a request is about one really sent.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Variables = Record<string, unknown>;
// Data for an operation, an error, or still in flight.
type Answer = Error | Variables | 'pending';

const nav = vi.hoisted(() => ({
  listeners: new Set<() => void>(),
  pushes: [] as string[],
  search: '',
  setSearch(search: string) {
    nav.search = search;
    for (const listener of nav.listeners) listener();
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/app/customers',
  useRouter: () => ({
    back: () => {
      nav.setSearch('');
      window.dispatchEvent(new PopStateEvent('popstate'));
    },
    push: (url: string) => nav.pushes.push(url),
    replace: (url: string) => nav.setSearch(url.split('?')[1] ?? ''),
  }),
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (listener) => {
          nav.listeners.add(listener);
          return () => nav.listeners.delete(listener);
        },
        () => nav.search,
      ),
    ),
}));

const { default: CustomersPage } = await import('../app/app/customers/page');

const ORDER_IDS = Array.from(
  { length: 12 },
  (_, index) => `${String(index + 1).padStart(8, '0')}-0b7d-4e55-9a10-6c2b8d4e7f01`,
);
const PROPERTY = {
  id: 'p1',
  __typename: 'Property',
  accessNotes: null,
  addressLine1: '1 Mabini St',
  addressLine2: null,
  city: 'Manila',
  label: 'Home',
  postalCode: '1000',
  region: 'NCR',
};

let requests: { name: string; variables: Variables }[];
let answers: Record<string, (variables: Variables) => Answer>;
let container: HTMLDivElement;
let root: Root;
let client: ApolloClient<unknown>;

const customer = (id: string) => ({
  id,
  __typename: 'Customer',
  email: `${id}@example.com`,
  fullName: id === 'c1' ? 'Ana Reyes' : 'Ben Cruz',
  phone: '555-0101',
});

const order = (id: string, status = 'COMPLETED', totalMinorUnits: number | null = 100000) => ({
  id,
  __typename: 'LaundryOrder',
  createdAt: '2026-12-01T09:00:00.000Z',
  status,
  totalMinorUnits,
});

const invoice = (laundryOrderId: string, paymentStatus: string, totalMinorUnits: number, amountDueMinorUnits: number) => ({
  id: `invoice-${laundryOrderId}`,
  laundryOrderId,
  __typename: 'Invoice',
  amountDueMinorUnits,
  paymentStatus,
  totalMinorUnits,
});

const orders = (nodes: unknown[], totalCount = nodes.length) => ({
  laundryOrders: { __typename: 'LaundryOrderConnection', nodes, totalCount },
});
const invoices = (nodes: unknown[]) => ({ invoices: { __typename: 'InvoiceConnection', nodes } });
const balance = (outstandingMinorUnits: number, creditMinorUnits: number) => ({
  customerBalance: { __typename: 'CustomerBalance', creditMinorUnits, outstandingMinorUnits },
});
const loyalty = (paidTransactionCount: number, lifetimeSpendMinorUnits: number) => ({
  customerLoyalty: { __typename: 'CustomerLoyalty', lifetimeSpendMinorUnits, paidTransactionCount },
});

beforeEach(() => {
  requests = [];
  nav.pushes = [];
  nav.search = '';
  answers = {
    ActiveInvoicesForOrders: () => invoices([invoice(ORDER_IDS[0]!, 'PARTIALLY_PAID', 105000, 65000)]),
    CreateCustomer: () => ({ createCustomer: { id: 'c3', __typename: 'Customer' } }),
    Customer: ({ id }) => ({
      customer: {
        ...customer(id as string),
        notes: null,
        properties: {
          __typename: 'CustomerPropertiesConnection',
          nodes: [PROPERTY],
          pageInfo: { __typename: 'OffsetPageInfo', hasNextPage: false },
        },
      },
    }),
    CustomerBalance: () => balance(125000, 0),
    CustomerLaundryOrders: () => orders([order(ORDER_IDS[0]!), order(ORDER_IDS[1]!, 'RECEIVED', null)]),
    CustomerLoyalty: () => loyalty(12, 1435000),
    Customers: () => ({
      customers: {
        __typename: 'CustomerConnection',
        nodes: [customer('c1'), customer('c2')],
        pageInfo: { __typename: 'OffsetPageInfo', hasNextPage: false, hasPreviousPage: false },
        totalCount: 2,
      },
    }),
    UpdateCustomer: () => ({ updateCustomer: { id: 'c1', __typename: 'Customer' } }),
    UpdateProperty: () => ({ updateProperty: { id: 'p1', __typename: 'Property' } }),
  };
  const pushState = window.history.pushState.bind(window.history);
  vi.spyOn(window.history, 'pushState').mockImplementation((state, unused, url) => {
    pushState(state, unused, url);
    nav.setSearch(String(url).split('?')[1] ?? '');
  });
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

async function render() {
  const link = new ApolloLink(
    ({ operationName, variables }) =>
      new Observable((observer) => {
        requests.push({ name: operationName, variables });
        const answer = answers[operationName]!(variables);
        if (answer === 'pending') return;
        if (answer instanceof Error) {
          observer.error(answer);
        } else {
          observer.next({ data: answer });
          observer.complete();
        }
      }),
  );
  client = new ApolloClient({ cache: new InMemoryCache(), link });
  act(() =>
    root.render(
      <ApolloProvider client={client}>
        <ToastProvider>
          <CustomersPage />
        </ToastProvider>
      </ApolloProvider>,
    ),
  );
  await settle();
}

async function openDrawer(id = 'c1') {
  await act(async () => nav.setSearch(`detail=${id}`));
  await settle();
  await settle();
}

async function renderDrawer() {
  await render();
  await openDrawer();
}

async function click(element: Element) {
  await act(async () => (element as HTMLElement).click());
  await settle();
}

const sent = (name: string) => requests.filter((entry) => entry.name === name).map((entry) => entry.variables);
const drawer = () => container.ownerDocument.querySelector('[role="dialog"]')!;
const section = (label: string) => drawer().querySelector(`section[aria-label="${label}"]`)!;
const text = (label: string) => section(label).textContent;
const bodyRows = () => [...section('Laundry history').querySelectorAll('tbody tr')];
const cells = (index: number) => [...bodyRows()[index]!.querySelectorAll('td')].map((cell) => cell.textContent);
const button = (scope: Element, label: string) =>
  [...scope.querySelectorAll('button')].find((candidate) => candidate.textContent?.trim() === label)!;

async function type(name: string, value: string) {
  const input = container.ownerDocument.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

const expectRestWorks = () => {
  expect(drawer().querySelector<HTMLInputElement>('input[name="fullName"]')!.value).toBe('Ana Reyes');
  expect(drawer().textContent).toContain('1 Mabini St');
};

describe('customer drawer sections', () => {
  // W1.
  it('shows the balance, the loyalty figures and the history above the properties', async () => {
    await renderDrawer();
    expect(text('Balance')).toBe('BalanceOutstanding₱1250.00');
    expect(text('Loyalty')).toBe('LoyaltyPaid transactions12Lifetime spend₱14350.00');
    const [first, second] = [cells(0), cells(1)];
    expect(first[0]).toContain(ORDER_IDS[0]!.slice(0, 8));
    expect(first.slice(2)).toEqual(['Completed', '₱1050.00', 'Partially paid', '₱650.00']);
    expect(second.slice(2)).toEqual(['Received', '—', 'Not invoiced', '—']);
    const headings = [...drawer().querySelectorAll('h3')].map((heading) => heading.textContent);
    expect(headings).toEqual(['Balance', 'Loyalty', 'Laundry history', 'Properties', 'Add property']);
    expect(sent('ActiveInvoicesForOrders')).toEqual([{ laundryOrderIds: [ORDER_IDS[0], ORDER_IDS[1]] }]);
  });

  it('shows credit only above 0, beside the outstanding amount and never netted', async () => {
    answers.CustomerBalance = () => balance(50000, 20000);
    await renderDrawer();
    expect(text('Balance')).toBe('BalanceOutstanding₱500.00Credit₱200.00');
  });

  it('shows zero figures as zero, and the history empty state, with no invoice request', async () => {
    answers.CustomerBalance = () => balance(0, 0);
    answers.CustomerLoyalty = () => loyalty(0, 0);
    answers.CustomerLaundryOrders = () => orders([]);
    await renderDrawer();
    expect(text('Balance')).toBe('BalanceOutstanding₱0.00');
    expect(text('Loyalty')).toBe('LoyaltyPaid transactions0Lifetime spend₱0.00');
    expect(text('Laundry history')).toContain('No laundry orders.');
    expect(sent('ActiveInvoicesForOrders')).toEqual([]);
  });

  it('shows overpaid and refunded invoices in the billing page’s words, with no due when refunded', async () => {
    answers.ActiveInvoicesForOrders = () =>
      invoices([invoice(ORDER_IDS[0]!, 'OVERPAID', 100000, -20000), invoice(ORDER_IDS[1]!, 'REFUNDED', 100000, 100000)]);
    await renderDrawer();
    expect(cells(0).slice(3)).toEqual(['₱1000.00', 'Overpaid', 'Overpaid by ₱200.00']);
    expect(cells(1).slice(3)).toEqual(['₱1000.00', 'Refunded', '—']);
  });

  it.each(['CustomerBalance', 'CustomerLoyalty', 'CustomerLaundryOrders'])(
    'shows %s loading on its own',
    async (operation) => {
      answers[operation] = () => 'pending';
      await renderDrawer();
      const labels = { CustomerBalance: 'Balance', CustomerLaundryOrders: 'Laundry history', CustomerLoyalty: 'Loyalty' };
      for (const [name, label] of Object.entries(labels)) {
        expect(section(label).querySelector('[role="status"]') !== null).toBe(name === operation);
      }
      expect(text(labels[operation as keyof typeof labels])).not.toContain('₱');
      expectRestWorks();
    },
  );

  // W2.
  it.each([
    ['CustomerBalance', 'Balance', 'Unable to load the balance.'],
    ['CustomerLoyalty', 'Loyalty', 'Unable to load loyalty figures.'],
    ['CustomerLaundryOrders', 'Laundry history', 'Unable to load laundry history.'],
  ])('keeps the rest of the drawer when only %s fails', async (operation, label, message) => {
    answers[operation] = () => new Error('down');
    await renderDrawer();
    expect(text(label)).toContain(message);
    expect(text(label)).not.toContain('₱');
    for (const other of ['Balance', 'Loyalty', 'Laundry history'].filter((name) => name !== label)) {
      expect(text(other)).toContain('₱');
      expect(text(other)).not.toContain('Unable to load');
    }
    expectRestWorks();
  });

  // W3.
  it.each([
    ['loading', 'pending' as const, 'Loading…'],
    ['unavailable', new Error('down'), 'Unavailable'],
  ])('shows the orders while their invoices are %s, with no invented figure', async (_name, answer, label) => {
    answers.ActiveInvoicesForOrders = () => answer;
    await renderDrawer();
    expect(bodyRows()).toHaveLength(2);
    expect(cells(0).slice(2)).toEqual(['Completed', label, label, label]);
    expect(cells(1).slice(2)).toEqual(['Received', label, label, label]);
    expect(text('Laundry history')).not.toMatch(/₱|Not invoiced|—/);
  });

  // W4.
  it('requests the next page of orders and their invoices, and starts at page 1 for another customer', async () => {
    answers.CustomerLaundryOrders = ({ limit, offset }) =>
      orders(
        ORDER_IDS.slice(offset as number, (offset as number) + (limit as number)).map((id) => order(id)),
        ORDER_IDS.length,
      );
    await renderDrawer();
    await click(button(section('Laundry history'), 'Next'));
    await settle();
    expect(sent('CustomerLaundryOrders')).toEqual([
      { customerId: 'c1', limit: 10, offset: 0 },
      { customerId: 'c1', limit: 10, offset: 10 },
    ]);
    expect(bodyRows()).toHaveLength(2);
    expect(sent('ActiveInvoicesForOrders').at(-1)).toEqual({ laundryOrderIds: ORDER_IDS.slice(10) });

    await openDrawer('c2');
    expect(sent('CustomerLaundryOrders').at(-1)).toEqual({ customerId: 'c2', limit: 10, offset: 0 });
  });

  // W4, without the drawer's loading state in between: that state unmounts
  // the history, so the test above passes even if the page drops its `key`.
  it('starts at page 1 when the drawer’s customer changes in place, with no loading state', async () => {
    answers.CustomerLaundryOrders = ({ limit, offset }) =>
      orders(
        ORDER_IDS.slice(offset as number, (offset as number) + (limit as number)).map((id) => order(id)),
        ORDER_IDS.length,
      );
    await renderDrawer();
    await click(button(section('Laundry history'), 'Next'));
    expect(sent('CustomerLaundryOrders').at(-1)).toEqual({ customerId: 'c1', limit: 10, offset: 10 });

    await act(async () => {
      client.writeQuery({
        data: answers.Customer!({ id: 'c2' }) as Variables,
        query: CustomerDocument,
        variables: { id: 'c1' },
      });
    });
    await settle();
    expect(sent('Customer')).toHaveLength(1);
    expect(sent('CustomerLaundryOrders').slice(2)).toEqual([{ customerId: 'c2', limit: 10, offset: 0 }]);
  });

  // W5.
  it('opens the order from its row, by click and by keyboard', async () => {
    await renderDrawer();
    await click(bodyRows()[1]!);
    await act(async () => {
      bodyRows()[0]!.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    });
    expect(nav.pushes).toEqual([`/app/laundry/${ORDER_IDS[1]}`, `/app/laundry/${ORDER_IDS[0]}`]);
  });

  // W6.
  it('fetches every figure again when the drawer is reopened', async () => {
    await renderDrawer();
    answers.CustomerBalance = () => balance(0, 0);
    answers.CustomerLoyalty = () => loyalty(13, 1560000);
    answers.ActiveInvoicesForOrders = () => invoices([invoice(ORDER_IDS[0]!, 'PAID', 105000, 0)]);
    await act(async () => nav.setSearch(''));
    expect(drawer()).toBeNull();
    await openDrawer();
    for (const operation of ['CustomerBalance', 'CustomerLoyalty', 'CustomerLaundryOrders', 'ActiveInvoicesForOrders']) {
      expect(sent(operation)).toHaveLength(2);
    }
    expect(text('Balance')).toBe('BalanceOutstanding₱0.00');
    expect(text('Loyalty')).toContain('₱15600.00');
    expect(cells(0).slice(3)).toEqual(['₱1050.00', 'Paid', '₱0.00']);
  });
});

// C1: behavior the new sections must not change.
describe('existing customer actions', () => {
  it('saves the edited customer from the drawer and refreshes the list', async () => {
    await renderDrawer();
    await type('fullName', 'Ana Santos');
    await click(button(drawer(), 'Save customer'));
    expect(sent('UpdateCustomer')).toEqual([
      { id: 'c1', input: { email: 'c1@example.com', fullName: 'Ana Santos', notes: null, phone: '555-0101' } },
    ]);
    expect(sent('Customers')).toHaveLength(2);
  });

  it('creates a customer and refreshes the list', async () => {
    await render();
    await click(button(container, '+ New Customer'));
    await type('newFullName', 'Cora Lim');
    await type('newEmail', 'cora@example.com');
    await type('newPhone', '555-0109');
    await click(button(drawer(), 'Add customer'));
    await settle();
    expect(sent('CreateCustomer')).toMatchObject([
      { input: { email: 'cora@example.com', fullName: 'Cora Lim', phone: '555-0109' } },
    ]);
    expect(sent('Customers')).toHaveLength(2);
  });

  it('saves an edited property from the drawer', async () => {
    await renderDrawer();
    await click(button(drawer(), 'Edit'));
    await type('edit-city', 'Quezon City');
    await click(button(drawer(), 'Save property'));
    expect(sent('UpdateProperty')).toMatchObject([
      { id: 'p1', input: { addressLine1: '1 Mabini St', city: 'Quezon City', label: 'Home' } },
    ]);
  });
});
