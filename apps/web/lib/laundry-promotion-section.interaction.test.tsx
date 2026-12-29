// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import {
  PROMOTION_REFUSAL_MESSAGE_KEYS,
  PROMOTION_REFUSAL_REASONS,
  useClensyTranslations,
  type LaundryOrderStatus,
  type PromotionRefusalReason,
} from '@clensy/web';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { useLaundryMutationLock, type LaundryMutationLock, type LaundryMutationOwner } from './use-laundry-mutation-lock';

// W5, W6 (#40 spec §4.12): the order page's Promotion section in jsdom. The
// real section and its dialog run; only the Apollo hooks are mocked.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ORDER = '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01';

const api = vi.hoisted(() => ({
  applied: null as unknown,
  appliedError: undefined as Error | undefined,
  appliedLoading: false,
  appliedOptions: [] as Array<{ skip?: boolean; variables?: unknown }>,
  appliedRefetch: vi.fn(),
  applies: [] as Array<{ reject: (error: unknown) => void; resolve: (value: unknown) => void; variables: unknown }>,
  removes: [] as Array<{ reject: (error: unknown) => void; resolve: (value: unknown) => void; variables: unknown }>,
  selectable: [] as unknown[] | null,
  selectableOptions: [] as Array<{ skip?: boolean; variables?: unknown }>,
  selectableRefetch: vi.fn(),
}));

vi.mock('@clensy/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@clensy/client')>()),
  useApplyPromotionToLaundryOrderMutation: () => [
    (options: { variables: unknown }) =>
      new Promise((resolve, reject) => api.applies.push({ reject, resolve, variables: options.variables })),
    { loading: false },
  ],
  useLaundryOrderAppliedPromotionQuery: (options: { skip?: boolean; variables?: unknown }) => {
    api.appliedOptions.push(options);
    return {
      data: api.appliedLoading || api.appliedError ? undefined : { laundryOrderAppliedPromotion: api.applied },
      error: api.appliedError,
      loading: api.appliedLoading,
      refetch: api.appliedRefetch,
    };
  },
  useRemovePromotionFromLaundryOrderMutation: () => [
    (options: { variables: unknown }) =>
      new Promise((resolve, reject) => api.removes.push({ reject, resolve, variables: options.variables })),
    { loading: false },
  ],
  useSelectablePromotionsForLaundryOrderQuery: (options: { skip?: boolean; variables?: unknown }) => {
    api.selectableOptions.push(options);
    return {
      data: options.skip ? undefined : { selectablePromotionsForLaundryOrder: api.selectable },
      error: undefined,
      loading: false,
      refetch: api.selectableRefetch,
    };
  },
}));

const { LaundryPromotionSection } = await import('../components/laundry/laundry-promotion-section');

const APPLIED = {
  id: 'ap-1',
  laundryOrderId: ORDER,
  promotionId: 'p1',
  appliedAt: '2026-12-20T01:00:00.000Z',
  code: 'WELCOME10',
  discountBaseMinorUnits: 45000,
  discountMinorUnits: 4500,
  discountType: 'PERCENTAGE',
  discountValue: 1000,
  name: 'Welcome',
  removedAt: null,
};

function selectable(id: string, name: string, discountType = 'FIXED_AMOUNT', discountValue = 5000) {
  return {
    id,
    serviceId: null,
    code: null,
    createdAt: '2026-12-01T00:00:00.000Z',
    derivedState: 'RUNNING',
    discountType,
    discountValue,
    endsAt: null,
    minOrderAmountMinorUnits: null,
    minWeightGrams: null,
    name,
    perCustomerLimit: null,
    redemptionCount: 0,
    startsAt: '2026-12-01T00:00:00.000Z',
    status: 'ACTIVE',
    updatedAt: '2026-12-01T00:00:00.000Z',
    usageLimit: null,
  };
}

// What Apollo's `refetch` of the applied promotion resolves to.
function appliedResult() {
  return { data: { laundryOrderAppliedPromotion: api.applied } };
}

function testLock(held = false): LaundryMutationLock & { owners: LaundryMutationOwner[] } {
  const owners: LaundryMutationOwner[] = [];
  return {
    held,
    isHeld: () => held,
    owners,
    release: () => undefined,
    tryAcquire: (owner) => {
      if (held) return null;
      owners.push(owner);
      return { owner };
    },
  };
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  api.applied = null;
  api.appliedError = undefined;
  api.appliedLoading = false;
  api.appliedOptions = [];
  api.appliedRefetch = vi.fn(async () => appliedResult());
  api.applies = [];
  api.removes = [];
  api.selectable = [selectable('p7', 'Rainy day'), selectable('p8', 'Senior', 'PERCENTAGE', 500)];
  api.selectableOptions = [];
  api.selectableRefetch = vi.fn().mockResolvedValue(undefined);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  document.body.innerHTML = '';
});

function mount(
  overrides: { activeInvoice?: boolean | undefined; lock?: LaundryMutationLock; role?: string; status?: string; total?: number } = {},
) {
  const props = {
    activeInvoice: 'activeInvoice' in overrides ? overrides.activeInvoice : false,
    lock: overrides.lock ?? testLock(),
    order: { id: ORDER, status: overrides.status ?? 'PRICED', totalMinorUnits: overrides.total ?? 45000 },
    refreshInvoices: () => Promise.resolve(false),
    role: overrides.role ?? 'SCHEDULER',
  };
  act(() =>
    root.render(
      <ToastProvider>
        <LaundryPromotionSection {...(props as Parameters<typeof LaundryPromotionSection>[0])} />
      </ToastProvider>,
    ),
  );
}

function button(label: string, scope: ParentNode = container): HTMLButtonElement | undefined {
  return [...scope.querySelectorAll('button')].find((node) => node.textContent === label) as HTMLButtonElement | undefined;
}

function codeField(): HTMLInputElement | null {
  return container.querySelector<HTMLInputElement>('input[name="promotion-code"]');
}

function type(value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(codeField(), value);
    codeField()!.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function applyCode(value: string) {
  type(value);
  await act(async () => {
    codeField()!.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
}

function definition(term: string): string | undefined {
  const found = [...container.querySelectorAll('dt')].find((node) => node.textContent === term);
  return found?.nextElementSibling?.textContent ?? undefined;
}

function refusal(reason: unknown) {
  return { graphQLErrors: [{ extensions: { code: 'BAD_REQUEST', originalError: { reason, statusCode: 400 } }, message: 'x' }] };
}

// The default `promotions` text for a key, read through the real hook.
function message(key: string): string {
  function Probe() {
    const t = useClensyTranslations('promotions');
    return <>{t(key)}</>;
  }
  return renderToStaticMarkup(<Probe />);
}

describe('LaundryPromotionSection, in effect', () => {
  it('shows the promotion, its discount and the order total after discount, before fees (W6)', () => {
    api.applied = APPLIED;
    mount();
    expect(api.appliedOptions[0]).toMatchObject({ variables: { laundryOrderId: ORDER } });
    expect(container.textContent).toContain('Welcome');
    expect(container.textContent).toContain('WELCOME10');
    expect(definition('Discount')).toBe('10% · ₱45.00');
    expect(definition('Order total after discount')).toBe('₱405.00');
    expect(container.textContent).toContain('Before delivery and other fees.');
    expect(codeField()).toBeNull();
  });

  // A fixed amount fully applied would read "₱50.00 off · ₱50.00".
  it('shows a fully applied fixed amount once', () => {
    api.applied = { ...APPLIED, discountMinorUnits: 5000, discountType: 'FIXED_AMOUNT', discountValue: 5000 };
    mount();
    expect(definition('Discount')).toBe('₱50.00 off');
  });

  it('shows a capped fixed amount with the amount applied', () => {
    api.applied = {
      ...APPLIED,
      discountBaseMinorUnits: 3000,
      discountMinorUnits: 3000,
      discountType: 'FIXED_AMOUNT',
      discountValue: 5000,
    };
    mount({ total: 3000 });
    expect(definition('Discount')).toBe('₱50.00 off · ₱30.00');
  });

  it('keeps a removal refusal off the code field once the promotion is gone', async () => {
    api.applied = APPLIED;
    mount();
    act(() => button('Remove')!.click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    await act(async () => button('Remove promotion', dialog)!.click());
    await act(async () => api.removes[0]!.reject(refusal('ORDER_HAS_NO_PROMOTION')));
    api.applied = null;
    mount();
    expect(codeField()).not.toBeNull();
    expect(container.querySelector('#promotion-code-error')).toBeNull();
    expect(codeField()!.getAttribute('aria-invalid')).not.toBe('true');
  });

  it('does not load the selectable list while a promotion is in effect', () => {
    api.applied = APPLIED;
    mount();
    expect(api.selectableOptions.every((options) => options.skip === true)).toBe(true);
  });

  it('removes the promotion only after confirmation, under the page lock', async () => {
    api.applied = APPLIED;
    const lock = testLock();
    mount({ lock });
    act(() => button('Remove')!.click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    expect(dialog.textContent).toContain('Remove promotion?');
    expect(dialog.textContent).toContain('Remove Welcome from this order? Its use is released.');
    expect(api.removes).toHaveLength(0);
    await act(async () => button('Remove promotion', dialog)!.click());
    expect(api.removes).toHaveLength(1);
    expect(api.removes[0]!.variables).toEqual({ laundryOrderId: ORDER });
    expect(lock.owners).toEqual(['promotion']);
    await act(async () => api.removes[0]!.resolve({ data: { removePromotionFromLaundryOrder: { ...APPLIED, removedAt: 'x' } } }));
    expect(api.appliedRefetch).toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('shows a removal refusal by its reason', async () => {
    api.applied = APPLIED;
    mount();
    act(() => button('Remove')!.click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    await act(async () => button('Remove promotion', dialog)!.click());
    await act(async () => api.removes[0]!.reject(refusal('ORDER_HAS_ACTIVE_INVOICE')));
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      'This order has an active invoice. Void it to change the promotion.',
    );
  });

  it('offers no Remove to a view-only role', () => {
    api.applied = APPLIED;
    mount({ role: 'ANALYST' });
    expect(button('Remove')).toBeUndefined();
  });
});

describe('LaundryPromotionSection, none and changeable', () => {
  it('offers the code field and the selectable promotions, sorted by the server', () => {
    mount();
    expect(codeField()).not.toBeNull();
    expect(container.querySelector('label[for="promotion-code"]')?.textContent).toBe('Promotion code');
    expect(api.selectableOptions.at(-1)).toMatchObject({ skip: false, variables: { laundryOrderId: ORDER } });
    const items = [...container.querySelectorAll('[data-selectable-promotion]')].map((node) => node.textContent);
    expect(items).toEqual(['Rainy day₱50.00 offApply', 'Senior5%Apply']);
  });

  it('applies by code, sending the trimmed code, in any case', async () => {
    const lock = testLock();
    mount({ lock });
    await applyCode(' welcome10 ');
    expect(api.applies[0]!.variables).toEqual({ input: { code: 'welcome10', laundryOrderId: ORDER } });
    expect(lock.owners).toEqual(['promotion']);
    await act(async () => api.applies[0]!.resolve({ data: { applyPromotionToLaundryOrder: APPLIED } }));
    expect(api.appliedRefetch).toHaveBeenCalled();
    expect(api.selectableRefetch).toHaveBeenCalled();
  });

  it('asks for a code before sending an empty one', async () => {
    mount();
    await applyCode('   ');
    expect(api.applies).toHaveLength(0);
    expect(container.querySelector('#promotion-code-error')?.textContent).toBe('Enter a promotion code.');
  });

  it('applies by selection, sending the promotion id', async () => {
    mount();
    const item = container.querySelectorAll('[data-selectable-promotion]')[1]!;
    await act(async () => button('Apply', item)!.click());
    expect(api.applies[0]!.variables).toEqual({ input: { laundryOrderId: ORDER, promotionId: 'p8' } });
  });

  it.each(PROMOTION_REFUSAL_REASONS.map((reason) => [reason] as [PromotionRefusalReason]))(
    'shows the message for %s next to the code field',
    async (reason) => {
      mount();
      await applyCode('X');
      await act(async () => api.applies[0]!.reject(refusal(reason)));
      expect(container.querySelector('#promotion-code-error')?.textContent).toBe(
        message(PROMOTION_REFUSAL_MESSAGE_KEYS[reason]),
      );
      expect(codeField()!.getAttribute('aria-invalid')).toBe('true');
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(message(PROMOTION_REFUSAL_MESSAGE_KEYS[reason]));
    },
  );

  it('shows the generic message for a reason it does not recognise', async () => {
    mount();
    await applyCode('X');
    await act(async () => api.applies[0]!.reject(refusal('SOMETHING_NEW')));
    expect(container.querySelector('#promotion-code-error')?.textContent).toBe(
      'The promotion could not be changed. Please try again.',
    );
  });

  it('shows a selection refusal beside the list, not the code field', async () => {
    mount();
    const item = container.querySelectorAll('[data-selectable-promotion]')[0]!;
    await act(async () => button('Apply', item)!.click());
    await act(async () => api.applies[0]!.reject(refusal('PROMOTION_USAGE_LIMIT_REACHED')));
    expect(container.querySelector('#promotion-code-error')).toBeNull();
    expect(container.querySelector('[data-selectable-error]')?.textContent).toBe('This promotion has reached its usage limit.');
  });

  it('says when no promotion without a code applies', () => {
    api.selectable = [];
    mount();
    expect(container.textContent).toContain('No promotions without a code apply to this order now.');
  });

  it('disables apply while another mutation holds the page lock', () => {
    mount({ lock: testLock(true) });
    expect(button('Apply')!.disabled).toBe(true);
  });
});

describe('LaundryPromotionSection, not changeable', () => {
  it('is read-only with the void hint when the order has an active invoice', () => {
    mount({ activeInvoice: true });
    expect(codeField()).toBeNull();
    expect(container.textContent).toContain('No promotion applied.');
    expect(container.textContent).toContain('This order has an invoice. Void the invoice to change its promotion.');
    expect(api.selectableOptions.every((options) => options.skip === true)).toBe(true);
  });

  it('keeps an applied promotion read-only with the hint under an active invoice', () => {
    api.applied = APPLIED;
    mount({ activeInvoice: true });
    expect(button('Remove')).toBeUndefined();
    expect(container.textContent).toContain('Void the invoice to change its promotion.');
  });

  it('is read-only without the hint for a cancelled order', () => {
    mount({ status: 'CANCELLED' });
    expect(codeField()).toBeNull();
    expect(container.textContent).not.toContain('Void the invoice');
  });

  it('offers nothing to a role that may only view', () => {
    mount({ role: 'CUSTOMER_SUPPORT' });
    expect(codeField()).toBeNull();
    expect(container.textContent).toContain('No promotion applied.');
  });

  it('shows the loading and error states of the applied promotion', () => {
    api.appliedLoading = true;
    mount();
    expect(container.textContent).toContain('Loading');
    api.appliedLoading = false;
    api.appliedError = new Error('boom');
    mount();
    expect(container.textContent).toContain('Unable to load the promotion.');
  });
});

// #292: an apply or a removal refused with ORDER_HAS_ACTIVE_INVOICE. `Page`
// stands in for the order page. It holds the real page lock, and its invoice
// state starts as not active and changes during an attempt only through
// `refreshInvoices`, so nothing here passes unless the section asks for it.
const INVOICE_MESSAGE = 'This order has an active invoice. Void it to change the promotion.';
const HINT = 'This order has an invoice. Void the invoice to change its promotion.';
const LOAD_ERROR = 'Unable to load the promotion.';
const TRIGGER = 'ORDER_HAS_ACTIVE_INVOICE';

type Action = 'code' | 'removal' | 'selection';
type AppliedResult = 'failed' | 'none' | 'promotion';
type RefreshResult = 'active' | 'failed' | 'notActive' | 'unresolved';
// Whether the page renders the new invoice state before or after the refresh
// promise resolves: Apollo may do either (plan P5).
type RenderOrder = 'renderedAfter' | 'renderedBefore';

// Which of the two reloads finishes first.
type SettleOrder = 'appliedFirst' | 'refreshFirst';
type Cell = readonly [AppliedResult, RefreshResult, SettleOrder];

const NONE_TEXT = 'No promotion applied.';

// Statuses that allow no promotion change (#40 spec §3 "Billable order").
const CLOSED_STATUSES: [LaundryOrderStatus][] = [
  ['AWAITING_COLLECTION'],
  ['CANCELLED'],
  ['DAMAGED'],
  ['LOST'],
  ['REFUNDED'],
  ['REJECTED'],
];

// Every settled cell of the #292 spec §5.2 table, in both settling orders.
const CELLS: Cell[] = (['none', 'promotion', 'failed'] as const).flatMap((applied) =>
  (['active', 'notActive', 'failed'] as const).flatMap((refresh) =>
    (['appliedFirst', 'refreshFirst'] as const).map((first): Cell => [applied, refresh, first]),
  ),
);

// The cells in which an apply's alert already lasted before Amendment A1.
function isC13([applied, refresh, first]: Cell): boolean {
  return refresh === 'notActive' && (applied === 'none' || (applied === 'promotion' && first === 'refreshFirst'));
}

interface Settleable {
  promise: Promise<unknown>;
  reject: (error: unknown) => void;
  resolve: (value?: unknown) => void;
}

function settleable(): Settleable {
  let resolve!: (value?: unknown) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, reject, resolve };
}

function queued(list: Settleable[]) {
  return () => {
    const next = settleable();
    list.push(next);
    return next.promise;
  };
}

describe('LaundryPromotionSection, refused by an active invoice (#292)', () => {
  let appliedReloads: Settleable[];
  let refreshes: Settleable[];
  let selectableReloads: Settleable[];
  let host: {
    lock: LaundryMutationLock;
    rerender: () => void;
    setInvoice: (active: boolean | undefined) => void;
    setStatus: (status: LaundryOrderStatus) => void;
  };

  const refreshInvoices = () => queued(refreshes)() as Promise<boolean | undefined>;

  function Page() {
    const lock = useLaundryMutationLock();
    const [activeInvoice, setInvoice] = useState<boolean | undefined>(false);
    const [status, setStatus] = useState<LaundryOrderStatus>('PRICED');
    const [, setRenders] = useState(0);
    host = { lock, rerender: () => setRenders((count) => count + 1), setInvoice, setStatus };
    return (
      <>
        <button type="button">Elsewhere</button>
        <LaundryPromotionSection
          activeInvoice={activeInvoice}
          lock={lock}
          order={{ id: ORDER, status, totalMinorUnits: 45000 }}
          refreshInvoices={refreshInvoices}
          role="SCHEDULER"
        />
      </>
    );
  }

  beforeEach(() => {
    appliedReloads = [];
    refreshes = [];
    selectableReloads = [];
    api.appliedRefetch = vi.fn(queued(appliedReloads));
    api.selectableRefetch = vi.fn(queued(selectableReloads));
  });

  function open(action: Action) {
    api.applied = action === 'removal' ? APPLIED : null;
    act(() =>
      root.render(
        <ToastProvider>
          <Page />
        </ToastProvider>,
      ),
    );
  }

  async function attempt(action: Action) {
    if (action === 'code') return applyCode('WELCOME10');
    if (action === 'selection') {
      const item = container.querySelector('[data-selectable-promotion]')!;
      return act(async () => button('Apply', item)!.click());
    }
    act(() => button('Remove')!.click());
    const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
    return act(async () => button('Remove promotion', dialog)!.click());
  }

  async function fail(action: Action, error: unknown) {
    const sent = action === 'removal' ? api.removes : api.applies;
    await act(async () => sent.at(-1)!.reject(error));
  }

  // Opens the section, makes the attempt and refuses it. Every reload is
  // left pending.
  async function refuse(action: Action, reason: string = TRIGGER) {
    open(action);
    await attempt(action);
    await fail(action, refusal(reason));
  }

  async function finishApplied(result: AppliedResult) {
    await act(async () => {
      api.applied = result === 'promotion' ? APPLIED : null;
      api.appliedError = result === 'failed' ? new Error('boom') : undefined;
      host.rerender();
      if (result === 'failed') appliedReloads.at(-1)!.reject(api.appliedError);
      else appliedReloads.at(-1)!.resolve(appliedResult());
    });
  }

  // Only an apply reloads the selectable list.
  async function finishSelectable() {
    await act(async () => selectableReloads.at(-1)?.resolve());
  }

  async function finishRefresh(result: RefreshResult, order: RenderOrder = 'renderedBefore') {
    expect(refreshes, 'the section asked for one refresh').toHaveLength(1);
    const state = result === 'active' ? true : result === 'notActive' ? false : undefined;
    const render = () => act(async () => host.setInvoice(state));
    const answer = () =>
      act(async () => (result === 'failed' ? refreshes[0]!.reject(new Error('down')) : refreshes[0]!.resolve(state)));
    if (order === 'renderedBefore') {
      await render();
      await answer();
    } else {
      await answer();
      await render();
    }
  }

  async function finishAll(applied: AppliedResult, refresh: RefreshResult, order?: RenderOrder) {
    await finishApplied(applied);
    await finishSelectable();
    await finishRefresh(refresh, order);
    expect(host.lock.isHeld()).toBe(false);
  }

  // How many times the message is visible: the code field's error has a
  // screen-reader copy, which does not count.
  function visibleMessages(): number {
    return [...container.querySelectorAll('p, span, div')].filter(
      (node) => node.children.length === 0 && node.textContent === INVOICE_MESSAGE && !node.classList.contains('sr-only'),
    ).length;
  }

  function expectNoApply() {
    expect(codeField()).toBeNull();
    expect(container.querySelector('[data-selectable-promotion]')).toBeNull();
  }

  // The alerts that announce the message now.
  function messageAlerts(): Element[] {
    return [...document.querySelectorAll('[role="alert"]')].filter((node) => node.textContent === INVOICE_MESSAGE);
  }

  // Counts every alert with the message that is added from now on, even one
  // that is gone again. A recreated alert is announced again, so it counts.
  function watchAlerts(): () => number {
    const added = new Set<Element>();
    const collect = (records: MutationRecord[]) => {
      for (const node of records.flatMap((record) => [...record.addedNodes])) {
        if (!(node instanceof Element)) continue;
        for (const element of [node, ...node.querySelectorAll('[role="alert"]')]) {
          if (element.getAttribute('role') === 'alert' && element.textContent === INVOICE_MESSAGE) added.add(element);
        }
      }
    };
    const observer = new MutationObserver(collect);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      collect(observer.takeRecords());
      return added.size;
    };
  }

  // Makes the refused attempt with focus on the control it uses.
  async function refuseFromControl(action: Action) {
    open(action);
    const control =
      action === 'code'
        ? codeField()
        : action === 'selection'
          ? button('Apply', container.querySelector('[data-selectable-promotion]')!)
          : button('Remove');
    act(() => control!.focus());
    await attempt(action);
    await fail(action, refusal(TRIGGER));
  }

  const ACTIONS: [Action][] = [['code'], ['selection'], ['removal']];
  const ORDERS: [RenderOrder][] = [['renderedBefore'], ['renderedAfter']];

  it.each(ACTIONS)('S1: a refused %s asks for exactly one refresh', async (action) => {
    await refuse(action);
    expect(refreshes).toHaveLength(1);
    await finishAll(action === 'removal' ? 'promotion' : 'none', 'active');
    expect(refreshes).toHaveLength(1);
  });

  describe('S2: the page lock is held until every reload has settled', () => {
    it.each([
      ['none', 'active'],
      ['none', 'failed'],
      ['failed', 'active'],
      ['failed', 'failed'],
    ] as const)('with the refresh last: applied reload %s, refresh %s', async (applied, refresh) => {
      await refuse('code');
      await finishApplied(applied);
      await finishSelectable();
      expect(refreshes).toHaveLength(1);
      expect(host.lock.isHeld()).toBe(true);
      if (applied === 'none') {
        expect(codeField()).not.toBeNull();
        expect([...container.querySelectorAll('form button, li button')].every((node) => (node as HTMLButtonElement).disabled)).toBe(true);
      }
      await finishRefresh(refresh);
      expect(host.lock.isHeld()).toBe(false);
    });

    it.each([['active'], ['failed']] as const)(
      'with the selectable reload last: applied reload failed, refresh %s',
      async (refresh) => {
        await refuse('code');
        await finishApplied('failed');
        await finishRefresh(refresh);
        expect(host.lock.isHeld()).toBe(true);
        await finishSelectable();
        expect(host.lock.isHeld()).toBe(false);
      },
    );

    it('after a refused removal, with the refresh last', async () => {
      await refuse('removal');
      await finishApplied('promotion');
      expect(refreshes).toHaveLength(1);
      expect(host.lock.isHeld()).toBe(true);
      expect(button('Remove')!.disabled).toBe(true);
      await finishRefresh('active');
      expect(host.lock.isHeld()).toBe(false);
    });
  });

  it.each([
    ['code', 'renderedBefore'],
    ['code', 'renderedAfter'],
    ['selection', 'renderedBefore'],
    ['selection', 'renderedAfter'],
  ] as const)('S3: an active invoice replaces the form and the message with the hint (%s, %s)', async (action, order) => {
    await refuse(action);
    await finishAll('none', 'active', order);
    expect(container.textContent).toContain(HINT);
    expectNoApply();
    expect(visibleMessages()).toBe(0);
  });

  describe.each(ORDERS)('S4: a failed refresh keeps the message (%s)', (order) => {
    it.each([
      ['code', 'failed'],
      ['code', 'unresolved'],
      ['selection', 'failed'],
      ['removal', 'failed'],
    ] as const)('after a refused %s, refresh %s', async (action, refresh) => {
      await refuse(action);
      await finishAll(action === 'removal' ? 'promotion' : 'none', refresh, order);
      expect(visibleMessages()).toBe(1);
      expect(container.querySelector('[role="alert"]')?.textContent).toBe(INVOICE_MESSAGE);
      expect(container.textContent).not.toContain(HINT);
      expectNoApply();
      expect(button('Remove')).toBeUndefined();
      if (action === 'removal') expect(container.textContent).toContain('Welcome');
    });
  });

  describe.each(ORDERS)('S5: a failed applied reload shows its error with the message (%s)', (order) => {
    it.each([
      ['code', 'active'],
      ['code', 'notActive'],
      ['code', 'failed'],
      ['removal', 'active'],
      ['removal', 'notActive'],
      ['removal', 'failed'],
    ] as const)('after a refused %s, refresh %s', async (action, refresh) => {
      await refuse(action);
      await finishAll('failed', refresh, order);
      expect(container.textContent).toContain(LOAD_ERROR);
      expect(visibleMessages()).toBe(1);
    });
  });

  describe.each(ORDERS)('S6: an active invoice with a failed applied reload (%s)', (order) => {
    it.each([['applied reload first'], ['refresh first']])('ends in the same view: %s', async (first) => {
      await refuse('code');
      if (first === 'refresh first') {
        await finishRefresh('active', order);
        // So far the applied promotion is unchanged, so the hint shows. The
        // message stays beside it until every reload has settled.
        expect(container.textContent).toContain(HINT);
        expect(visibleMessages()).toBe(1);
        await finishApplied('failed');
      } else {
        await finishApplied('failed');
        await finishRefresh('active', order);
      }
      await finishSelectable();
      expect(host.lock.isHeld()).toBe(false);
      expect(container.textContent).toContain(LOAD_ERROR);
      expect(visibleMessages()).toBe(1);
    });
  });

  describe.each(ORDERS)('S7: a refused apply finds a promotion now in effect (%s)', (order) => {
    it.each([
      ['active', 0],
      ['failed', 1],
      ['notActive', 0],
    ] as const)('refresh %s: message shown %i time(s) in the end', async (refresh, messages) => {
      await refuse('code');
      await finishApplied('promotion');
      expect(container.textContent).toContain('Welcome');
      expect(visibleMessages()).toBe(1);
      await finishSelectable();
      await finishRefresh(refresh, order);
      expect(container.textContent).toContain('Welcome');
      expect(visibleMessages()).toBe(messages);
      expect(button('Remove') !== undefined).toBe(refresh === 'notActive');
    });
  });

  it.each([
    ['code', 'none'],
    ['removal', 'promotion'],
  ] as const)('S8: voiding the invoice later brings the control back without the message (%s)', async (action, applied) => {
    await refuse(action);
    await finishAll(applied, 'active');
    act(() => host.setInvoice(false));
    if (action === 'code') expect(codeField()).not.toBeNull();
    else expect(button('Remove')!.disabled).toBe(false);
    expect(visibleMessages()).toBe(0);
  });

  describe.each(ORDERS)('S9: a later change of the invoice state ends the message for good (%s)', (order) => {
    it('from not active', async () => {
      await refuse('code');
      await finishAll('none', 'notActive', order);
      expect(visibleMessages()).toBe(1);
      act(() => host.setInvoice(true));
      expect(visibleMessages()).toBe(0);
      act(() => host.setInvoice(false));
      expect(codeField()).not.toBeNull();
      expect(visibleMessages()).toBe(0);
    });

    it('from unresolved', async () => {
      await refuse('removal');
      await finishAll('promotion', 'failed', order);
      expect(visibleMessages()).toBe(1);
      act(() => host.setInvoice(false));
      expect(button('Remove')).toBeDefined();
      expect(visibleMessages()).toBe(0);
      act(() => host.setInvoice(undefined));
      expect(visibleMessages()).toBe(0);
    });

    it('from active, with a failed applied reload', async () => {
      await refuse('code');
      await finishAll('failed', 'active', order);
      expect(visibleMessages()).toBe(1);
      act(() => host.setInvoice(false));
      expect(container.textContent).toContain(LOAD_ERROR);
      expect(visibleMessages()).toBe(0);
    });
  });

  it.each(ORDERS)('S10: a refused removal whose promotion is gone keeps its message off the code field (%s)', async (order) => {
    await refuse('removal');
    await finishApplied('none');
    expect(refreshes).toHaveLength(1);
    expect(codeField()).not.toBeNull();
    expect(button('Apply')!.disabled).toBe(true);
    expect(visibleMessages()).toBe(1);
    expect(container.querySelector('#promotion-code-error')).toBeNull();
    await finishRefresh('failed', order);
    expectNoApply();
    expect(visibleMessages()).toBe(1);
  });

  it.each(ACTIONS)('S11: the message stays beside the hint until settled (%s)', async (action) => {
    await refuse(action);
    await finishRefresh('active');
    expect(container.textContent).toContain(HINT);
    expect(visibleMessages()).toBe(1);
    await finishApplied(action === 'removal' ? 'promotion' : 'none');
    await finishSelectable();
    expect(host.lock.isHeld()).toBe(false);
    expect(container.textContent).toContain(HINT);
    expect(visibleMessages()).toBe(0);
  });

  describe.each(CLOSED_STATUSES)('S12: an order that becomes %s ends the message for good', (status) => {
    it.each([
      ['code', 'notActive'],
      ['code', 'failed'],
      ['removal', 'notActive'],
      ['removal', 'failed'],
    ] as const)('after a refused %s, refresh %s', async (action, refresh) => {
      await refuse(action);
      await finishAll(action === 'removal' ? 'promotion' : 'none', refresh);
      expect(visibleMessages()).toBe(1);
      act(() => host.setStatus(status));
      expect(visibleMessages()).toBe(0);
      expect(messageAlerts()).toHaveLength(0);
      act(() => host.setStatus('PRICED'));
      expect(visibleMessages()).toBe(0);
    });
  });

  // Settles in the given order, checking after every step.
  async function settleInOrder(applied: AppliedResult, refresh: RefreshResult, first: SettleOrder, check: () => void) {
    const steps = [() => finishApplied(applied), () => finishRefresh(refresh)];
    for (const step of first === 'appliedFirst' ? steps : steps.reverse()) {
      await step();
      check();
    }
    await finishSelectable();
    check();
    expect(host.lock.isHeld()).toBe(false);
  }

  async function expectOneLastingAlert(action: Action, applied: AppliedResult, refresh: RefreshResult, first: SettleOrder) {
    const announced = watchAlerts();
    await refuse(action);
    const [alert] = messageAlerts();
    expect(alert, 'announced before any reload finishes').toBeDefined();
    await settleInOrder(applied, refresh, first, () => {
      if (visibleMessages() > 0) expect(messageAlerts()).toEqual([alert]);
    });
    expect(messageAlerts()).toHaveLength(visibleMessages());
    expect(announced()).toBe(1);
  }

  describe.each([['code'], ['selection']] as const)('S13: a refused apply is announced once (%s)', (action) => {
    it.each(CELLS.filter((cell) => !isC13(cell)))(
      'applied reload %s, refresh %s, %s',
      async (applied, refresh, first) => expectOneLastingAlert(action, applied, refresh, first),
    );
  });

  it.each(
    CELLS.map(([applied, refresh, first]) => {
      const shown = applied === 'failed' || refresh === 'failed' || (refresh === 'notActive' && applied === 'promotion');
      return [applied, refresh, first, shown ? 1 : 0] as const;
    }),
  )(
    'S14: a refused removal is announced after its confirmation closes: applied reload %s, refresh %s, %s: %i time(s)',
    async (applied, refresh, first, times) => {
      const announced = watchAlerts();
      await refuse('removal');
      expect(document.querySelector('[role="dialog"]')).not.toBeNull();
      expect(visibleMessages()).toBe(1);
      expect(announced()).toBe(0);
      await settleInOrder(applied, refresh, first, () => {
        if (host.lock.isHeld()) {
          expect(visibleMessages()).toBe(1);
          expect(announced()).toBe(0);
        }
      });
      expect(document.querySelector('[role="dialog"]')).toBeNull();
      expect(visibleMessages()).toBe(times);
      expect(messageAlerts()).toHaveLength(times);
      expect(announced()).toBe(times);
    },
  );

  describe.each(ORDERS)('S15: focus moves to the explanation when the control is gone (%s)', (order) => {
    it.each([
      ...(['code', 'selection'] as const).flatMap((action) => [
        [action, 'none', 'active', HINT] as const,
        [action, 'none', 'failed', NONE_TEXT] as const,
        [action, 'promotion', 'active', HINT] as const,
        [action, 'promotion', 'failed', 'Welcome'] as const,
        [action, 'promotion', 'notActive', 'Welcome'] as const,
        [action, 'failed', 'active', LOAD_ERROR] as const,
        [action, 'failed', 'notActive', LOAD_ERROR] as const,
        [action, 'failed', 'failed', LOAD_ERROR] as const,
      ]),
      ['removal', 'promotion', 'active', HINT],
      ['removal', 'promotion', 'failed', 'Welcome'],
      ['removal', 'none', 'active', HINT],
      ['removal', 'none', 'failed', NONE_TEXT],
      ['removal', 'none', 'notActive', NONE_TEXT],
      ['removal', 'failed', 'active', LOAD_ERROR],
      ['removal', 'failed', 'notActive', LOAD_ERROR],
      ['removal', 'failed', 'failed', LOAD_ERROR],
    ] as const)('after a refused %s: applied reload %s, refresh %s: "%s"', async (action, applied, refresh, target) => {
      await refuseFromControl(action);
      await finishAll(applied, refresh, order);
      const focused = document.activeElement as HTMLElement;
      expect(focused.textContent).toBe(target);
      expect(focused.tabIndex).toBe(-1);
      expect(focused.className).toContain('focus-visible:ring-2');
    });
  });

  // Characterization tests: already-correct behavior, each proven able to
  // fail by the break its plan entry names.
  describe('characterization', () => {
    const OTHER_ERRORS: [string, unknown][] = [
      ...PROMOTION_REFUSAL_REASONS.filter((reason) => reason !== TRIGGER).map((reason): [string, unknown] => [
        reason,
        refusal(reason),
      ]),
      ['an unrecognized reason', refusal('SOMETHING_NEW')],
      ['a not-found failure', { graphQLErrors: [{ extensions: { status: 404 }, message: 'x' }] }],
      ['a network failure', new Error('Failed to fetch')],
    ];

    async function finishExisting(applied: AppliedResult) {
      await finishApplied(applied);
      await finishSelectable();
    }

    it.each(OTHER_ERRORS)('C1: %s does not refresh the invoices', async (_label, error) => {
      open('code');
      await attempt('code');
      await fail('code', error);
      await finishExisting('none');
      expect(codeField()!.getAttribute('aria-invalid')).toBe('true');
      expect(refreshes).toHaveLength(0);
    });

    it('C1: a successful apply does not refresh the invoices', async () => {
      open('code');
      await attempt('code');
      await act(async () => api.applies[0]!.resolve({ data: { applyPromotionToLaundryOrder: APPLIED } }));
      await finishExisting('promotion');
      expect(refreshes).toHaveLength(0);
    });

    it('C1: a successful removal does not refresh the invoices', async () => {
      open('removal');
      await attempt('removal');
      await act(async () => api.removes[0]!.resolve({ data: { removePromotionFromLaundryOrder: APPLIED } }));
      await finishExisting('none');
      expect(refreshes).toHaveLength(0);
    });

    it('C1: a removal refused for another reason does not refresh the invoices', async () => {
      await refuse('removal', 'ORDER_HAS_NO_PROMOTION');
      await finishExisting('none');
      expect(refreshes).toHaveLength(0);
    });

    it('C3: a refused removal leaves no message once neither the invoice nor the promotion is there', async () => {
      await refuse('removal');
      await finishApplied('none');
      await act(async () => refreshes[0]?.resolve(false));
      expect(codeField()).not.toBeNull();
      expect(container.querySelector('#promotion-code-error')).toBeNull();
      expect(visibleMessages()).toBe(0);
    });

    it('C4: after another refusal, a failed applied reload releases the lock at once', async () => {
      await refuse('code', 'PROMOTION_CODE_UNKNOWN');
      expect(host.lock.isHeld()).toBe(true);
      await finishApplied('failed');
      expect(selectableReloads).toHaveLength(1);
      expect(host.lock.isHeld()).toBe(false);
    });

    it('C5: a new attempt clears the message as it starts', async () => {
      await refuse('code');
      await finishApplied('none');
      await finishSelectable();
      await act(async () => refreshes[0]?.resolve(false));
      expect(visibleMessages()).toBe(1);
      await attempt('code');
      expect(api.applies).toHaveLength(2);
      expect(visibleMessages()).toBe(0);
    });

    it.each([['code'], ['removal']] as const)(
      'C6: after a failed refresh, a status that still allows a change keeps the message (%s)',
      async (action) => {
        await refuse(action);
        await finishAll(action === 'removal' ? 'promotion' : 'none', 'failed');
        act(() => host.setStatus('PROCESSING'));
        expect(visibleMessages()).toBe(1);
      },
    );

    const elsewhere = () => button('Elsewhere')!;

    it.each([['code'], ['selection']] as const)('C7: focus on another element is not taken (%s)', async (action) => {
      await refuseFromControl(action);
      act(() => elsewhere().focus());
      await finishAll('none', 'active');
      expectNoApply();
      expect(document.activeElement).toBe(elsewhere());
    });

    it.each([['code'], ['selection']] as const)('C8: focus is not moved while apply is still offered (%s)', async (action) => {
      await refuseFromControl(action);
      // Through another element: jsdom does not blur a disabled button.
      act(() => elsewhere().focus());
      act(() => elsewhere().blur());
      await finishAll('none', 'notActive');
      expect(codeField()).not.toBeNull();
      expect(document.activeElement).toBe(document.body);
    });

    it('C8: focus returns to Remove while it is still offered', async () => {
      await refuseFromControl('removal');
      await finishAll('promotion', 'notActive');
      expect(document.activeElement).toBe(button('Remove'));
    });

    it('C9: focus lost when the order is cancelled later is not moved', async () => {
      await refuseFromControl('code');
      await finishAll('none', 'notActive');
      act(() => codeField()!.focus());
      act(() => host.setStatus('CANCELLED'));
      expectNoApply();
      expect(document.activeElement).toBe(document.body);
    });

    it('C9: focus is not pulled back after a click on an empty area', async () => {
      await refuseFromControl('code');
      await finishAll('none', 'active');
      act(() => (document.activeElement as HTMLElement).blur());
      act(() => host.rerender());
      expect(document.activeElement).toBe(document.body);
    });

    it.each((['code', 'selection'] as const).flatMap((action) => CELLS.filter(isC13).map((cell) => [action, ...cell] as const)))(
      'C13: a refused %s is announced once: applied reload %s, refresh %s, %s',
      async (action, applied, refresh, first) => expectOneLastingAlert(action, applied, refresh, first),
    );
  });
});
