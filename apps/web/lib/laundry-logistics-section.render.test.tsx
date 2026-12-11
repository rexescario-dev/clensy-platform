// @vitest-environment jsdom
import type { LaundryLogisticsLegFragment } from '@clensy/client';
import { ToastProvider } from '@clensy/ui';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LaundryLogisticsState } from './use-laundry-logistics';

// The Logistics section of the order page (#42 spec §4.13, plan Task 14):
// the leg cards, their actions and dialogs, the history and "Add return
// delivery". The hook is replaced by a plain state object; the real cards
// and dialogs run in jsdom.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const api = vi.hoisted(() => ({
  hasNextPage: false,
  properties: [] as Array<{ addressLine1: string; id: string; label: string }>,
  staff: [] as Array<{ email: string; id: string }>,
  staffOptions: [] as unknown[],
}));

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useAssignableLaundryLogisticsStaffQuery: (options: unknown) => {
    api.staffOptions.push(options);
    return { data: { assignableLaundryLogisticsStaff: api.staff }, error: undefined, loading: false };
  },
  useCustomerPropertiesQuery: () => ({
    data: { customerProperties: { nodes: api.properties, pageInfo: { hasNextPage: api.hasNextPage } } },
    error: undefined,
    loading: false,
  }),
}));

const { LaundryLogisticsSection } = await import('../components/laundry/laundry-logistics-section');

type Leg = LaundryLogisticsLegFragment;
type Event = Leg['events'][number];
const ORDER = '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01';
const COLLECTION = '00000000-0000-4000-8000-0000000000c1';
const RETURN = '00000000-0000-4000-8000-0000000000d1';
const ANA = { email: 'ana@shop.test', id: 's-ana', isActive: true };
const BEN = { email: 'ben@shop.test', id: 's-ben', isActive: false };

function event(sequence: number, type: Event['type'], extra: Partial<Event> = {}): Event {
  return {
    id: `e${sequence}`,
    actorStaff: ANA,
    assignedStaff: null,
    feeMinorUnits: 15000,
    occurredAt: '2026-12-11T01:00:00.000Z',
    reason: null,
    scheduledAt: null,
    sequence,
    status: 'UNSCHEDULED',
    type,
    ...extra,
  };
}

function leg(overrides: Partial<Leg> = {}): Leg {
  return {
    id: COLLECTION,
    laundryOrderId: ORDER,
    sourcePropertyId: null,
    address: {
      accessNotes: 'Ring twice',
      addressLabel: 'Home',
      addressLine1: '12 Mabini St',
      addressLine2: null,
      city: 'Makati',
      postalCode: '1200',
      region: 'Metro Manila',
    },
    assignedStaff: null,
    completedAt: null,
    createdAt: '2026-12-11T01:00:00.000Z',
    direction: 'COLLECTION',
    events: [event(1, 'CREATED')],
    feeMinorUnits: 15000,
    lastFailureReason: null,
    scheduledAt: null,
    status: 'UNSCHEDULED',
    updatedAt: '2026-12-11T01:00:00.000Z',
    ...overrides,
  };
}

interface Setup {
  error?: LaundryLogisticsState['error'];
  fulfillmentType?: 'DELIVERY' | 'PICKUP';
  hasActiveInvoice?: boolean;
  invoicesUnresolved?: boolean;
  legs?: Leg[] | undefined;
  loadFailed?: boolean;
  role?: string;
  status?: string;
}

let container: HTMLDivElement;
let root: Root;
let run: ReturnType<typeof vi.fn>;
let refetch: ReturnType<typeof vi.fn>;

function mount(setup: Setup = {}) {
  const logistics: LaundryLogisticsState = {
    clearError: vi.fn(),
    error: setup.error ?? null,
    legs: 'legs' in setup ? setup.legs : [leg()],
    loadFailed: setup.loadFailed ?? false,
    loading: false,
    pending: false,
    refetch: refetch as unknown as () => void,
    run: run as unknown as LaundryLogisticsState['run'],
  };
  act(() =>
    root.render(
      <ToastProvider>
        <LaundryLogisticsSection
          hasActiveInvoice={setup.hasActiveInvoice ?? false}
          invoicesUnresolved={setup.invoicesUnresolved}
          locked={false}
          logistics={logistics}
          order={{
            id: ORDER,
            customerId: 'c1',
            fulfillmentType: setup.fulfillmentType ?? 'PICKUP',
            status: (setup.status ?? 'AWAITING_COLLECTION') as never,
          }}
          role={(setup.role ?? 'OPS_MANAGER') as never}
        />
      </ToastProvider>,
    ),
  );
}

function card(direction: 'Collection' | 'Return delivery'): HTMLElement {
  const found = [...container.querySelectorAll<HTMLElement>('[data-leg-card]')].find(
    (element) => element.querySelector('h3')?.textContent === direction,
  );
  expect(found, direction).toBeDefined();
  return found!;
}

function buttons(scope: ParentNode): string[] {
  return [...scope.querySelectorAll('button')].map((button) => button.textContent ?? '');
}

function button(scope: ParentNode, label: string): HTMLButtonElement {
  const found = [...scope.querySelectorAll('button')].find((candidate) => candidate.textContent === label);
  expect(found, label).toBeDefined();
  return found!;
}

function dialog(): HTMLElement {
  const found = container.querySelector<HTMLElement>('[role="dialog"]');
  expect(found, 'dialog').not.toBeNull();
  return found!;
}

function click(element: HTMLElement) {
  act(() => element.click());
}

async function submit() {
  await act(async () => {
    dialog().querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

function setValue(element: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) {
  const proto =
    element instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : element instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(element, value);
    element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

function byId<T extends HTMLElement>(id: string): T {
  const found = container.querySelector<T>(`#${id}`);
  expect(found, id).not.toBeNull();
  return found!;
}

beforeEach(() => {
  api.properties = [];
  api.hasNextPage = false;
  api.staff = [
    { email: 'ana@shop.test', id: 's-ana' },
    { email: 'cora@shop.test', id: 's-cora' },
  ];
  api.staffOptions.length = 0;
  run = vi.fn(() => Promise.resolve(true));
  refetch = vi.fn();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('leg card details', () => {
  it('shows direction, status, address, fee, Manila time, staff, completed time and the latest failure', () => {
    mount({
      legs: [
        leg({
          assignedStaff: BEN,
          completedAt: '2026-12-13T02:05:00.000Z',
          lastFailureReason: 'Gate locked',
          scheduledAt: '2026-12-12T15:30:00.000Z',
          status: 'COMPLETED',
        }),
      ],
      status: 'RECEIVED',
    });
    const text = card('Collection').textContent ?? '';
    expect(text).toContain('Completed');
    expect(text).toContain('Home');
    expect(text).toContain('12 Mabini St');
    expect(text).toContain('Makati');
    expect(text).toContain('Metro Manila');
    expect(text).toContain('1200');
    expect(text).toContain('Ring twice');
    expect(text).toContain('₱150.00');
    // Review Focus 3: 15:30 UTC is 11:30 PM on 12 December in Manila.
    expect(text).toContain('Dec 12, 2026, 11:30 PM');
    expect(text).toContain('Dec 13, 2026, 10:05 AM');
    // Review Focus 4: a disabled account is marked.
    expect(text).toContain('ben@shop.test (disabled)');
    expect(text).toContain('Gate locked');
  });

  it('says when no time or staff is set', () => {
    mount();
    const text = card('Collection').textContent ?? '';
    expect(text).toContain('Not scheduled');
    expect(text).toContain('No staff assigned');
    expect(text).not.toContain('(disabled)');
  });

  it('lists the history oldest first, with what changed, the actor and the time, including reasons', () => {
    mount({
      legs: [
        leg({
          events: [
            event(4, 'FAILED', { reason: 'No one home', status: 'FAILED' }),
            event(2, 'SCHEDULED', { scheduledAt: '2026-12-12T15:30:00.000Z', status: 'SCHEDULED' }),
            event(1, 'CREATED', { actorStaff: BEN }),
            event(3, 'STAFF_ASSIGNED', { assignedStaff: ANA, status: 'SCHEDULED' }),
            event(5, 'FEE_CHANGED', { feeMinorUnits: 0, occurredAt: '2026-12-12T16:00:00.000Z', status: 'FAILED' }),
          ],
          status: 'FAILED',
        }),
      ],
    });
    const items = [...card('Collection').querySelectorAll('[data-history] li')].map((item) => item.textContent ?? '');
    expect(items).toHaveLength(5);
    expect(items[0]).toContain('Created');
    expect(items[0]).toContain('by ben@shop.test (disabled)');
    expect(items[1]).toContain('Scheduled');
    expect(items[1]).toContain('Scheduled for Dec 12, 2026, 11:30 PM');
    expect(items[2]).toContain('Assigned to ana@shop.test');
    expect(items[3]).toContain('Failed');
    expect(items[3]).toContain('No one home');
    expect(items[4]).toContain('Fee set to ₱0.00');
    expect(items[4]).toContain('by ana@shop.test');
    expect(items[4]).toContain('Dec 13, 2026, 12:00 AM');
  });
});

describe('leg actions', () => {
  it('offers the actions the shared rules return, in order', () => {
    mount({ legs: [leg({ status: 'SCHEDULED', scheduledAt: '2026-12-12T15:30:00.000Z' })] });
    expect(buttons(card('Collection'))).toEqual(['Reschedule', 'Assign staff', 'Start', 'Mark failed', 'Cancel leg', 'Change fee']);
  });

  it('shows an inactive leg of a closed order with no buttons and the inactive note', () => {
    mount({ legs: [leg({ status: 'SCHEDULED', scheduledAt: '2026-12-12T15:30:00.000Z' })], status: 'CANCELLED' });
    const scope = card('Collection');
    expect(buttons(scope)).toEqual([]);
    expect(scope.textContent).toContain('This leg is inactive because the order is closed.');
  });

  // Spec §4.13: "a leg of a closed order is shown as inactive", whatever
  // its own status (decision recorded in the Task 14 report).
  it('marks a final leg of a closed order inactive too', () => {
    mount({ legs: [leg({ completedAt: '2026-12-13T02:05:00.000Z', status: 'COMPLETED' })], role: 'SCHEDULER', status: 'CANCELLED' });
    expect(card('Collection').textContent).toContain('This leg is inactive because the order is closed.');
  });

  // Spec §4.7: a fee can still be corrected on a COMPLETED order; the shared
  // rules return only Change fee there, and the card renders what they return.
  it('offers only Change fee, with the completed-order note instead of the inactive note, on a COMPLETED order', () => {
    mount({
      fulfillmentType: 'DELIVERY',
      legs: [leg({ id: RETURN, completedAt: '2026-12-13T02:05:00.000Z', direction: 'RETURN_DELIVERY', status: 'COMPLETED' })],
      role: 'FINANCE',
      status: 'COMPLETED',
    });
    const scope = card('Return delivery');
    expect(buttons(scope)).toEqual(['Change fee']);
    expect(scope.textContent).toContain('This order is completed. Only the fee can still be corrected.');
    expect(scope.textContent).not.toContain('inactive');
  });

  it('keeps the inactive note and offers no Change fee on a CANCELLED order', () => {
    mount({ legs: [leg({ status: 'CANCELLED' })], role: 'FINANCE', status: 'CANCELLED' });
    const scope = card('Collection');
    expect(buttons(scope)).toEqual([]);
    expect(scope.textContent).toContain('This leg is inactive because the order is closed.');
    expect(scope.textContent).not.toContain('Only the fee can still be corrected');
  });

  it('does not mark a leg of an open order inactive', () => {
    mount({ legs: [leg({ status: 'CANCELLED' })], status: 'RECEIVED' });
    expect(card('Collection').textContent).not.toContain('inactive');
  });

  it('disables Change fee with the explanation while an active invoice exists', () => {
    mount({ hasActiveInvoice: true, legs: [leg({ status: 'CANCELLED' })], role: 'FINANCE', status: 'RECEIVED' });
    const fee = button(card('Collection'), 'Change fee');
    expect(fee.disabled).toBe(true);
    const hint = container.querySelector(`#${fee.getAttribute('aria-describedby')}`);
    expect(hint?.textContent).toBe('The fee cannot change while this order has an active invoice. Void the invoice first.');
  });

  it('disables Change fee with the status-unknown hint while the invoices are unresolved (loading or failed)', () => {
    mount({ invoicesUnresolved: true, legs: [leg({ status: 'CANCELLED' })], role: 'FINANCE', status: 'RECEIVED' });
    const fee = button(card('Collection'), 'Change fee');
    expect(fee.disabled).toBe(true);
    const hint = container.querySelector(`#${fee.getAttribute('aria-describedby')}`);
    expect(hint?.textContent).toBe('The fee can be changed once the invoice status has loaded.');
    expect(card('Collection').textContent).not.toContain('Void the invoice first');
  });

  it('keeps the active-invoice hint when the invoices are resolved and one is active', () => {
    mount({ hasActiveInvoice: true, invoicesUnresolved: false, legs: [leg({ status: 'CANCELLED' })], role: 'FINANCE', status: 'RECEIVED' });
    const fee = button(card('Collection'), 'Change fee');
    const hint = container.querySelector(`#${fee.getAttribute('aria-describedby')}`);
    expect(hint?.textContent).toBe('The fee cannot change while this order has an active invoice. Void the invoice first.');
  });

  it('enables Change fee, with no hint, when the invoices are resolved and none is active', () => {
    mount({ hasActiveInvoice: false, invoicesUnresolved: false, legs: [leg({ status: 'CANCELLED' })], role: 'FINANCE', status: 'RECEIVED' });
    const fee = button(card('Collection'), 'Change fee');
    expect(fee.disabled).toBe(false);
    expect(fee.getAttribute('aria-describedby')).toBeNull();
  });

  it('starts a leg with no dialog', () => {
    mount({ legs: [leg({ status: 'SCHEDULED', scheduledAt: '2026-12-12T15:30:00.000Z' })] });
    click(button(card('Collection'), 'Start'));
    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(run).toHaveBeenCalledWith('start', COLLECTION);
  });

  it('shows the run’s error for the leg', () => {
    mount({ error: { action: 'start', legId: COLLECTION, message: 'Server says no' } });
    expect(card('Collection').querySelector('[role="alert"]')?.textContent).toBe('Server says no');
  });

  it('schedules in Manila time', async () => {
    mount();
    click(button(card('Collection'), 'Schedule'));
    const input = dialog().querySelector<HTMLInputElement>('input[type="datetime-local"]')!;
    setValue(input, '2026-12-12T09:30');
    await submit();
    expect(run).toHaveBeenCalledWith('schedule', COLLECTION, { scheduledAt: '2026-12-12T09:30:00+08:00' });
  });

  it('assigns and unassigns staff', async () => {
    mount({ legs: [leg({ assignedStaff: ANA })] });
    click(button(card('Collection'), 'Assign staff'));
    const select = dialog().querySelector('select')!;
    expect(select.value).toBe('s-ana');
    setValue(select, '');
    await submit();
    expect(run).toHaveBeenCalledWith('assignStaff', COLLECTION, { assignedStaffId: null });
  });

  it('changes the fee, 0 allowed', async () => {
    mount({ legs: [leg({ status: 'CANCELLED' })], role: 'FINANCE', status: 'RECEIVED' });
    click(button(card('Collection'), 'Change fee'));
    setValue(dialog().querySelector<HTMLInputElement>('input')!, '0');
    await submit();
    expect(run).toHaveBeenCalledWith('changeFee', COLLECTION, { feeMinorUnits: 0 });
  });
});

describe('confirmations', () => {
  it('requires a reason to mark a leg failed', async () => {
    mount({ legs: [leg({ status: 'EN_ROUTE', scheduledAt: '2026-12-12T15:30:00.000Z' })] });
    click(button(card('Collection'), 'Mark failed'));
    expect(dialog().textContent).toContain('Mark this leg failed? It can be rescheduled afterward.');
    await submit();
    expect(dialog().textContent).toContain('Enter a reason.');
    expect(run).not.toHaveBeenCalled();
    setValue(dialog().querySelector('textarea')!, '  No one home  ');
    await submit();
    expect(run).toHaveBeenCalledWith('fail', COLLECTION, { reason: 'No one home' });
  });

  it('refuses a reason over 500 characters', async () => {
    mount({ legs: [leg({ status: 'EN_ROUTE', scheduledAt: '2026-12-12T15:30:00.000Z' })] });
    click(button(card('Collection'), 'Mark failed'));
    setValue(dialog().querySelector('textarea')!, 'x'.repeat(501));
    await submit();
    expect(dialog().textContent).toContain('Use 500 characters or fewer.');
    expect(run).not.toHaveBeenCalled();
  });

  it('says a cancelled collection marks the order received and keeps the fee, and requires a reason', async () => {
    mount();
    click(button(card('Collection'), 'Cancel leg'));
    const text = dialog().textContent ?? '';
    expect(text).toContain('The order will be marked received');
    expect(text).toContain('The leg’s fee is kept and still invoiced unless it is changed to zero.');
    await submit();
    expect(run).not.toHaveBeenCalled();
    setValue(dialog().querySelector('textarea')!, 'Customer dropped it off');
    await submit();
    expect(run).toHaveBeenCalledWith('cancel', COLLECTION, { reason: 'Customer dropped it off' });
  });

  it('says a cancelled return delivery keeps the fee, without marking the order received', () => {
    mount({
      fulfillmentType: 'DELIVERY',
      legs: [leg({ id: RETURN, direction: 'RETURN_DELIVERY' })],
      status: 'READY',
    });
    click(button(card('Return delivery'), 'Cancel leg'));
    const text = dialog().textContent ?? '';
    expect(text).toContain('The leg’s fee is kept and still invoiced unless it is changed to zero.');
    expect(text).not.toContain('marked received');
  });

  it('confirms Complete with the direction’s copy before running it', async () => {
    mount({
      fulfillmentType: 'DELIVERY',
      legs: [leg({ id: RETURN, direction: 'RETURN_DELIVERY', scheduledAt: '2026-12-12T15:30:00.000Z', status: 'EN_ROUTE' })],
      status: 'AWAITING_DELIVERY',
    });
    click(button(card('Return delivery'), 'Complete'));
    expect(dialog().textContent).toContain('Complete this delivery? The order will be marked completed.');
    expect(run).not.toHaveBeenCalled();
    await act(async () => {
      button(dialog(), 'Complete').click();
    });
    expect(run).toHaveBeenCalledWith('complete', RETURN);
  });
});

describe('Complete dialog server error', () => {
  const setup = {
    fulfillmentType: 'DELIVERY' as const,
    legs: [leg({ id: RETURN, direction: 'RETURN_DELIVERY' as const, scheduledAt: '2026-12-12T15:30:00.000Z', status: 'EN_ROUTE' as const })],
    status: 'AWAITING_DELIVERY',
  };

  it('announces a failed Complete in its own alert, outside the description, and stays open', () => {
    mount(setup);
    click(button(card('Return delivery'), 'Complete'));
    mount({ ...setup, error: { action: 'complete', legId: RETURN, message: 'Order moved on' } });
    const alert = dialog().querySelector('[role="alert"]');
    expect(alert?.textContent).toBe('Order moved on');
    const description = dialog().querySelector('[id$="description"], p:not([role="alert"])');
    expect(description?.textContent ?? '').not.toContain('Order moved on');
    expect(dialog().textContent).toContain('Complete this delivery?');
  });
});

describe('Add return delivery', () => {
  it.each(['TENANT_OWNER', 'OPS_MANAGER', 'SCHEDULER'])('is offered to %s on a DELIVERY order with no return leg', (role) => {
    mount({ fulfillmentType: 'DELIVERY', legs: [], role, status: 'READY' });
    expect(buttons(container)).toContain('Add return delivery');
  });

  it.each(['FINANCE', 'CUSTOMER_SUPPORT'])('is not offered to %s', (role) => {
    mount({ fulfillmentType: 'DELIVERY', legs: [], role, status: 'READY' });
    expect(buttons(container)).not.toContain('Add return delivery');
  });

  it.each(['COMPLETED', 'CANCELLED', 'LOST', 'REFUNDED'])('is not offered when the order is %s', (status) => {
    mount({ fulfillmentType: 'DELIVERY', legs: [], status });
    expect(buttons(container)).not.toContain('Add return delivery');
  });

  it('is not offered when a return leg exists, or for a PICKUP order', () => {
    mount({ fulfillmentType: 'DELIVERY', legs: [leg({ id: RETURN, direction: 'RETURN_DELIVERY', status: 'CANCELLED' })], status: 'READY' });
    expect(buttons(container)).not.toContain('Add return delivery');
    mount({ fulfillmentType: 'PICKUP', legs: [leg()], status: 'AWAITING_COLLECTION' });
    expect(buttons(container)).not.toContain('Add return delivery');
  });

  it('sends the address, fee, time and staff entered', async () => {
    mount({ fulfillmentType: 'DELIVERY', legs: [], status: 'READY' });
    click(button(container, 'Add return delivery'));
    // A required fee: nothing is sent without one.
    await submit();
    expect(run).not.toHaveBeenCalled();
    click(byId('laundry-return-delivery-source-typed'));
    setValue(byId('laundry-return-delivery-addressLabel'), 'Office');
    setValue(byId('laundry-return-delivery-addressLine1'), ' 1 Ayala Ave ');
    setValue(byId('laundry-return-delivery-city'), 'Makati');
    setValue(byId('laundry-return-delivery-region'), 'Metro Manila');
    setValue(byId('laundry-return-delivery-postalCode'), '1226');
    setValue(byId('laundry-return-delivery-fee'), '120.50');
    setValue(byId('laundry-return-delivery-scheduled-at'), '2026-12-14T10:00');
    setValue(byId<HTMLSelectElement>('laundry-return-delivery-staff'), 's-cora');
    await submit();
    expect(run).toHaveBeenCalledWith('addReturn', null, {
      assignedStaffId: 's-cora',
      address: { addressLabel: 'Office', addressLine1: '1 Ayala Ave', city: 'Makati', postalCode: '1226', region: 'Metro Manila' },
      feeMinorUnits: 12050,
      scheduledAt: '2026-12-14T10:00:00+08:00',
    });
  });

  it('sends a saved address as its property id', async () => {
    api.properties = [{ addressLine1: '12 Mabini St', id: 'p1', label: 'Home' }];
    mount({ fulfillmentType: 'DELIVERY', legs: [], status: 'READY' });
    click(button(container, 'Add return delivery'));
    setValue(byId<HTMLSelectElement>('laundry-return-delivery-property'), 'p1');
    setValue(byId('laundry-return-delivery-fee'), '0');
    await submit();
    expect(run).toHaveBeenCalledWith('addReturn', null, { feeMinorUnits: 0, propertyId: 'p1' });
  });

  it('tells the user only the first 100 saved addresses are listed, and describes the picker with it', () => {
    api.properties = [{ addressLine1: '12 Mabini St', id: 'p1', label: 'Home' }];
    api.hasNextPage = true;
    mount({ fulfillmentType: 'DELIVERY', legs: [], status: 'READY' });
    click(button(container, 'Add return delivery'));
    const notice = byId('laundry-return-delivery-property-truncated');
    expect(notice.textContent).toBe('Only the first 100 saved addresses are listed. To use another, choose “Enter an address” and type it in.');
    expect(byId('laundry-return-delivery-property').getAttribute('aria-describedby')?.split(' ')).toContain(notice.id);
  });

  it('shows no truncation notice when every saved address is listed', () => {
    api.properties = [{ addressLine1: '12 Mabini St', id: 'p1', label: 'Home' }];
    mount({ fulfillmentType: 'DELIVERY', legs: [], status: 'READY' });
    click(button(container, 'Add return delivery'));
    expect(container.ownerDocument.body.textContent).not.toContain('Only the first 100 saved addresses');
    expect(byId('laundry-return-delivery-property').getAttribute('aria-describedby')).not.toContain('truncated');
  });
});

describe('loading', () => {
  it('shows the load error, announced, with a Retry button', () => {
    mount({ legs: undefined, loadFailed: true });
    expect(container.textContent).toContain('Unable to load logistics.');
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('Unable to load logistics.');
    expect(buttons(container)).toEqual(['Retry']);
  });

  it('refetches the legs when Retry is clicked', () => {
    mount({ legs: undefined, loadFailed: true });
    expect(refetch).not.toHaveBeenCalled();
    click(button(container, 'Retry'));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('renders the legs once a refetch succeeds', () => {
    mount({ legs: undefined, loadFailed: true });
    mount({ legs: [leg()] });
    expect(container.textContent).not.toContain('Unable to load logistics.');
    expect(buttons(container)).not.toContain('Retry');
    expect(card('Collection')).toBeDefined();
  });
});
