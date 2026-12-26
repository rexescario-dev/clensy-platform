// @vitest-environment jsdom
import { ToastProvider } from '@clensy/ui';
import {
  PROMOTION_REFUSAL_MESSAGE_KEYS,
  PROMOTION_REFUSAL_REASONS,
  useClensyTranslations,
  type PromotionRefusalReason,
} from '@clensy/web';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { LaundryMutationLock, LaundryMutationOwner } from './use-laundry-mutation-lock';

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
  api.appliedRefetch = vi.fn().mockResolvedValue(undefined);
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
