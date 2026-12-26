import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@clensy/ui';
import { formatLaundryOrderTime } from './laundry-order-page';

// The `/app/laundry/[id]` order page (#156), rendered statically.
const ID = '3f2a9c1e-0b7d-4e55-9a10-6c2b8d4e7f01';

type Line = {
  addOnId: string | null;
  createdAt: string;
  id: string;
  pricingSnapshot: {
    amountMinorUnits: number;
    description: string;
    minimumChargeApplied: boolean;
    minimumChargeMinorUnits: number | null;
    pricingRuleId: string | null;
    quantity: number;
    rateMinorUnits: number;
    unit: 'FLAT' | 'PER_ITEM' | 'PER_KG' | 'PER_SERVICE';
  };
  serviceId: string | null;
};

function line(id: string, unit: Line['pricingSnapshot']['unit'], quantity: number, amount: number, extra: Partial<Line> = {}): Line {
  return {
    id,
    addOnId: null,
    serviceId: 's1',
    createdAt: '2026-10-01T09:00:00.000Z',
    pricingSnapshot: {
      pricingRuleId: null,
      amountMinorUnits: amount,
      description: 'Wash & fold',
      minimumChargeApplied: false,
      minimumChargeMinorUnits: null,
      quantity,
      rateMinorUnits: 0,
      unit,
    },
    ...extra,
  };
}

function order(overrides: Record<string, unknown> = {}) {
  return {
    id: ID,
    createdAt: '2026-10-01T09:00:00.000Z',
    customer: { fullName: 'Ana Reyes', id: 'c1' },
    fulfillmentType: 'DELIVERY',
    lines: { nodes: [] as Line[], pageInfo: { hasNextPage: false } },
    status: 'AWAITING_PAYMENT',
    totalMinorUnits: 45000,
    updatedAt: '2026-10-02T14:30:00.000Z',
    weightGrams: 2505,
    ...overrides,
  };
}

const page = vi.hoisted(() => ({
  id: '',
  // #39: `currentAdmin.id`, the payments panel's viewer.
  viewerId: 'staff-1',
  // Every call of the catalog pickers and of the pricing mutation.
  addOnsCalls: [] as unknown[],
  invoiceError: undefined as Error | undefined,
  // #222: `InvoiceForOrder`'s `pageInfo.hasNextPage` (decision i).
  invoiceHasNextPage: false,
  invoiceLoading: false,
  invoiceNodes: [] as unknown[],
  invoiceOptions: [] as Array<{ skip?: boolean; variables?: unknown }>,
  // Apollo keeps earlier data while a query reloads or after it fails.
  invoiceRetained: false,
  // A finished result that lacks data or the invoice connection (M5 review 3).
  invoiceShape: 'nodes' as 'noConnection' | 'noData' | 'nodes',
  // #42: the order's logistics legs and every `LaundryLogistics` call.
  legs: [] as unknown[],
  legsOptions: [] as Array<{ skip?: boolean; variables?: unknown }>,
  order: undefined as unknown,
  orderError: undefined as Error | undefined,
  orderLoading: false,
  orderOptions: [] as Array<{ fetchPolicy?: string; skip?: boolean; variables?: unknown }>,
  // Apollo keeps an earlier order's data while the query reloads or after it fails.
  orderRetained: false,
  // #39: the payments panel's history rows for `invoiceNodes[0]`.
  paymentNodes: [] as unknown[],
  // The preview request of `useLaundryServiceSelection`; a static render sends none.
  previewQuery: vi.fn(),
  priceMutationCalls: [] as unknown[],
  role: 'TENANT_OWNER' as string | undefined,
  // #211: the currentAdmin query's error and loading flag.
  roleError: undefined as Error | undefined,
  roleLoading: false,
  servicesCalls: [] as unknown[],
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: page.id }),
  usePathname: () => `/app/laundry/${page.id}`,
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(''),
}));

vi.mock('@apollo/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@apollo/client')>()),
  useApolloClient: () => ({ query: page.previewQuery }),
}));

vi.mock('@clensy/client', () => ({
  // #39 Task 9: the Invoice card mounts the real payments panel; its client
  // hooks read `invoiceNodes[0]`. Never written by a static render.
  InvoicePaymentsDocument: {},
  PreviewLaundryOrderPriceDocument: {},
  useAddOnsQuery: (options: unknown) => {
    page.addOnsCalls.push(options);
    return { data: undefined, error: undefined, loading: false };
  },
  useAdminsQuery: () => ({ data: undefined }),
  // #40: the Promotion section; no promotion is applied or selectable.
  useApplyPromotionToLaundryOrderMutation: () => [vi.fn(), { loading: false }],
  // #42 Task 14: the Logistics section; a static render sends no mutation.
  useAssignableLaundryLogisticsStaffQuery: () => ({ data: undefined, error: undefined, loading: false }),
  useAssignLaundryLogisticsStaffMutation: () => [vi.fn(), { loading: false }],
  useCancelLaundryLogisticsLegMutation: () => [vi.fn(), { loading: false }],
  useCancelLaundryOrderMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useChangeLaundryLogisticsFeeMutation: () => [vi.fn(), { loading: false }],
  useCompleteLaundryLogisticsLegMutation: () => [vi.fn(), { loading: false }],
  useCompleteLaundryOrderMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useCreateLaundryReturnDeliveryLegMutation: () => [vi.fn(), { loading: false }],
  useCurrentAdminQuery: () => ({
    data: page.role === undefined ? undefined : { currentAdmin: { id: page.viewerId, role: page.role } },
    error: page.roleError,
    loading: page.roleLoading,
  }),
  useCustomerPropertiesQuery: () => ({ data: undefined, error: undefined, loading: false }),
  useFailLaundryLogisticsLegMutation: () => [vi.fn(), { loading: false }],
  // The Invoice and payment section's mutations (#166); never called by a
  // static render.
  useGenerateInvoiceFromOrderMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useInvoiceForOrderQuery: (options: { skip?: boolean; variables?: unknown }) => {
    page.invoiceOptions.push(options);
    const refetch = () => Promise.resolve();
    if (page.invoiceShape !== 'nodes') {
      return { data: page.invoiceShape === 'noData' ? undefined : {}, error: undefined, loading: false, refetch };
    }
    return {
      data:
        page.invoiceRetained || (!page.invoiceLoading && !page.invoiceError)
          ? { invoices: { nodes: page.invoiceNodes, pageInfo: { hasNextPage: page.invoiceHasNextPage } } }
          : undefined,
      error: page.invoiceError,
      loading: page.invoiceLoading,
      refetch,
    };
  },
  useInvoicePaymentsQuery: () => {
    const node = page.invoiceNodes[0] as
      { amountDueMinorUnits?: number; amountPaidMinorUnits?: number; id: string; paymentStatus: string; totalMinorUnits: number } | undefined;
    return {
      data: node
        ? {
            invoice: {
              id: node.id,
              amountDueMinorUnits: node.amountDueMinorUnits ?? node.totalMinorUnits,
              amountPaidMinorUnits: node.amountPaidMinorUnits ?? 0,
              payments: { nodes: page.paymentNodes, pageInfo: { hasNextPage: false } },
              paymentStatus: node.paymentStatus,
              totalMinorUnits: node.totalMinorUnits,
            },
          }
        : undefined,
      error: undefined,
      loading: false,
      refetch: () => Promise.resolve(),
    };
  },
  useLaundryLogisticsQuery: (options: { skip?: boolean; variables?: unknown }) => {
    page.legsOptions.push(options);
    return {
      data: options.skip ? undefined : { laundryLogistics: page.legs },
      error: undefined,
      loading: false,
      refetch: () => Promise.resolve(),
    };
  },
  useLaundryOrderAppliedPromotionQuery: () => ({
    data: { laundryOrderAppliedPromotion: null },
    error: undefined,
    loading: false,
    refetch: () => Promise.resolve(),
  }),
  useLaundryOrderQuery: (options: { fetchPolicy?: string; skip?: boolean; variables?: unknown }) => {
    page.orderOptions.push(options);
    if (options.skip) return { data: undefined, error: undefined, loading: false, refetch: () => Promise.resolve() };
    return {
      data:
        page.orderRetained || (!page.orderLoading && !page.orderError) ? { laundryOrder: page.order } : undefined,
      error: page.orderError,
      loading: page.orderLoading,
      refetch: () => Promise.resolve(),
    };
  },
  useMarkLaundryOrderAwaitingDeliveryMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useMarkLaundryOrderAwaitingPaymentMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useMarkLaundryOrderAwaitingPickupMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useMarkLaundryOrderDamagedMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useMarkLaundryOrderLostMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useMarkLaundryOrderPaidMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useMarkLaundryOrderReadyMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  usePriceLaundryOrderMutation: () => [
    (...args: unknown[]) => {
      page.priceMutationCalls.push(args);
      return Promise.resolve({ data: {} });
    },
    { loading: false },
  ],
  useRecordInvoicePaymentMutation: () => [vi.fn(), { loading: false }],
  useRefundInvoicePaymentMutation: () => [vi.fn(), { loading: false }],
  useRefundLaundryOrderMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useRejectLaundryOrderMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  useRemovePromotionFromLaundryOrderMutation: () => [vi.fn(), { loading: false }],
  useScheduleLaundryLogisticsLegMutation: () => [vi.fn(), { loading: false }],
  useSelectablePromotionsForLaundryOrderQuery: () => ({
    data: { selectablePromotionsForLaundryOrder: [] },
    error: undefined,
    loading: false,
    refetch: () => Promise.resolve(),
  }),
  useServicesQuery: (options: unknown) => {
    page.servicesCalls.push(options);
    return { data: undefined, error: undefined, loading: false };
  },
  useStartLaundryLogisticsLegMutation: () => [vi.fn(), { loading: false }],
  // The weighing editor's mutation; never called by a static render.
  useStartLaundryProcessingMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
  // #222: the void action's mutation; never called by a static render.
  useVoidInvoiceMutation: () => [vi.fn(), { loading: false }],
  useWeighLaundryOrderMutation: () => [() => Promise.resolve({ data: {} }), { loading: false }],
}));

// The app layout provides `ToastProvider`; the weighing editor needs it.
async function renderPage(): Promise<string> {
  const { default: LaundryOrderPage } = await import('../app/app/laundry/[id]/page');
  return renderToStaticMarkup(
    <ToastProvider>
      <LaundryOrderPage />
    </ToastProvider>,
  );
}

function count(html: string, needle: string): number {
  return html.split(needle).length - 1;
}

// The markup of one section, from its opening tag to the next order
// section. The payments panel is a nested `<section>` (#39), so only an
// order section ends one.
function section(html: string, name: string): string {
  const start = html.indexOf(`id="laundry-order-${name}"`);
  expect(start).toBeGreaterThan(-1);
  const end = html.indexOf('<section id="laundry-order-', start);
  return html.slice(start, end === -1 ? undefined : end);
}

const BACK_LINK = 'href="/app/laundry"';

// #211: the one page-level alert for a failed role lookup, between the
// summary and the section links.
const ACCOUNT_ALERT = '<p role="alert" class="text-sm text-red-600">Unable to load your account.</p>';
const ACCOUNT_TEXT = 'Unable to load your account.';
const SUMMARY_END_TO_NAV = `</dl>${ACCOUNT_ALERT}<nav aria-label="Order sections">`;
// The body of a section that renders nothing: only its heading.
const EMPTY_BODY = /<\/h2><div[^>]*><\/div><\/section>$/;

beforeEach(() => {
  page.id = ID;
  page.invoiceError = undefined;
  page.legs = [];
  page.legsOptions.length = 0;
  page.invoiceHasNextPage = false;
  page.invoiceLoading = false;
  page.invoiceNodes = [];
  page.invoiceOptions.length = 0;
  page.invoiceRetained = false;
  page.invoiceShape = 'nodes';
  page.order = order();
  page.orderError = undefined;
  page.orderLoading = false;
  page.orderOptions.length = 0;
  page.orderRetained = false;
  page.paymentNodes = [];
  page.viewerId = 'staff-1';
  page.previewQuery.mockReset();
  page.addOnsCalls.length = 0;
  page.servicesCalls.length = 0;
  page.priceMutationCalls.length = 0;
  page.role = 'TENANT_OWNER';
  page.roleError = undefined;
  page.roleLoading = false;
});

describe('laundry order page', () => {
  it('loads the order from the URL id, network-only, and its invoice', async () => {
    await renderPage();
    expect(page.orderOptions[0]).toMatchObject({ fetchPolicy: 'network-only', skip: false, variables: { id: ID } });
    expect(page.invoiceOptions[0]).toMatchObject({ skip: false, variables: { laundryOrderId: ID } });
  });

  it('renders the header, back link, no list or drawer, and no controls in the read-only sections', async () => {
    const html = await renderPage();
    expect(count(html, '<h1')).toBe(1);
    expect(html).toMatch(/<h1[^>]*>Ana Reyes<\/h1>/);
    expect(html).toContain(ID);
    expect(html).toContain('Awaiting payment');
    expect(html).not.toContain('>AWAITING_PAYMENT<');
    expect(html).toContain('Delivery');
    expect(html).toMatch(/<a[^>]*class="text-sm text-slate-600 underline"[^>]*href="\/app\/laundry"|<a[^>]*href="\/app\/laundry"[^>]*class="text-sm text-slate-600 underline"/);
    expect(html).toContain('Back to laundry orders');
    expect(html).not.toContain('role="dialog"');
    expect(html).not.toContain('<table');
    // Weighing, Services, Price, Invoice and payment and Actions may hold
    // controls (#155, #158, #162, #166, #165). Everything before the first
    // section, and Overview and Activity, stay read-only.
    const header = html.slice(0, html.indexOf('<section'));
    for (const part of [header, section(html, 'overview'), section(html, 'activity')]) {
      expect(part).not.toContain('<button');
      expect(part).not.toContain('<form');
      expect(part).not.toContain('<input');
    }
  });

  it('renders the summary as a responsive definition list', async () => {
    const html = await renderPage();
    expect(html).toContain('<dl class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">');
    expect(count(html, 'class="rounded-md border border-slate-200 p-3"')).toBeGreaterThanOrEqual(4);
    for (const term of ['Customer', 'Fulfillment', 'Weight', 'Total']) {
      expect(html).toContain(`>${term}</dt>`);
    }
    expect(html).toContain('2.505 kg');
    expect(html).toContain('₱450.00');
  });

  // #40 plan P13: Promotion follows Price once the order is priced.
  it('renders the section nav and nine sections in order, Logistics after Overview for a priced DELIVERY order', async () => {
    const html = await renderPage();
    expect(html).toContain('<nav aria-label="Order sections">');
    expect(html).toContain('<ul class="flex gap-3 overflow-x-auto">');
    const names = ['overview', 'logistics', 'weighing', 'services', 'price', 'promotion', 'invoice', 'actions', 'activity'];
    const positions = names.map((name) => html.indexOf(`href="#laundry-order-${name}"`));
    expect(positions.every((position) => position > -1)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    expect(count(html, '<h2')).toBe(9);
    for (const heading of ['Overview', 'Logistics', 'Weighing', 'Services', 'Price', 'Promotion', 'Invoice and payment', 'Actions', 'Activity']) {
      expect(html).toContain(`<h2 class="text-base font-semibold text-slate-900">${heading}</h2>`);
    }
    expect(count(html, 'class="scroll-mt-6"')).toBe(9);
    expect(page.legsOptions[0]).toMatchObject({ skip: false, variables: { laundryOrderId: ID } });
  });

  it('renders eight sections, with no Logistics link or request, for a priced drop-off PICKUP order', async () => {
    page.order = order({ fulfillmentType: 'PICKUP', intakeMethod: 'DROP_OFF' });
    const html = await renderPage();
    expect(html).not.toContain('href="#laundry-order-logistics"');
    expect(html).not.toContain('id="laundry-order-logistics"');
    expect(count(html, '<h2')).toBe(8);
    expect(page.legsOptions.every((options) => options.skip === true)).toBe(true);
  });

  it('renders Logistics for a COLLECTION PICKUP order', async () => {
    page.order = order({ fulfillmentType: 'PICKUP', intakeMethod: 'COLLECTION', status: 'AWAITING_COLLECTION', totalMinorUnits: null, weightGrams: null });
    const html = await renderPage();
    expect(html).toContain('id="laundry-order-logistics"');
  });

  // Task 12 review (1): the page passes `intakeMethod` to the progress.
  it('shows Awaiting collection as the first, done progress step for a COLLECTION order', async () => {
    page.order = order({ fulfillmentType: 'PICKUP', intakeMethod: 'COLLECTION', status: 'RECEIVED', totalMinorUnits: null, weightGrams: null });
    const html = await renderPage();
    const progress = html.slice(html.indexOf('aria-label="Order progress"'));
    expect(progress.slice(0, progress.indexOf('</ol>'))).toContain('Awaiting collection');
    page.order = order({ fulfillmentType: 'PICKUP', intakeMethod: 'DROP_OFF', status: 'RECEIVED', totalMinorUnits: null, weightGrams: null });
    const dropOff = await renderPage();
    const steps = dropOff.slice(dropOff.indexOf('aria-label="Order progress"'));
    expect(steps.slice(0, steps.indexOf('</ol>'))).not.toContain('Awaiting collection');
  });

  it('shows em dashes and no line list for a received order', async () => {
    page.order = order({ status: 'RECEIVED', totalMinorUnits: null, weightGrams: null });
    const html = await renderPage();
    expect(count(html, '>—</dd>')).toBe(2);
    expect(html).not.toContain('₱0.00');
    expect(section(html, 'overview')).toContain('No lines yet. Lines are added when the order is priced.');
    expect(section(html, 'overview')).not.toContain('<li');
    // TENANT_OWNER may weigh, so the editor replaces "Not weighed yet." (#155);
    // an unweighed order has no recorded line.
    expect(section(html, 'weighing')).not.toContain('Recorded weight');
    expect(section(html, 'services')).toContain('Weigh the order before choosing services.');
    expect(section(html, 'services')).not.toContain('No services selected yet.');
    expect(section(html, 'price')).toContain('Price is available after the order is weighed and services are chosen.');
    expect(section(html, 'price')).not.toContain('<button');
    // #40 spec §4.12: no Promotion section or link before pricing.
    expect(html).not.toContain('href="#laundry-order-promotion"');
    expect(html).not.toContain('id="laundry-order-promotion"');
  });

  it('shows the recorded weight, and the Final price breakdown in Price only, once priced', async () => {
    const priced = (id: string, unit: Line['pricingSnapshot']['unit'], quantity: number, amount: number, rate: number, description: string, extra: Partial<Line> = {}, minimum: number | null = null) => {
      const base = line(id, unit, quantity, amount, extra);
      return {
        ...base,
        pricingSnapshot: {
          ...base.pricingSnapshot,
          description,
          minimumChargeApplied: minimum !== null,
          minimumChargeMinorUnits: minimum,
          rateMinorUnits: rate,
        },
      };
    };
    page.order = order({
      lines: {
        nodes: [
          priced('l1', 'PER_KG', 2505, 30000, 5000, 'Wash & fold', {}, 30000),
          priced('l2', 'PER_ITEM', 3, 9000, 3000, 'Ironing (add-on)', { addOnId: 'a1', serviceId: null }),
          priced('l3', 'FLAT', 1, 6000, 6000, 'Softener (add-on)', { addOnId: 'a2', serviceId: null }),
        ],
        pageInfo: { hasNextPage: false },
      },
      status: 'PRICED',
    });
    const html = await renderPage();
    const overview = section(html, 'overview');
    expect(overview).toContain('3 services priced.');
    expect(overview).toMatch(/<a[^>]*href="#laundry-order-price"[^>]*>See Price<\/a>/);
    expect(overview).not.toContain('#laundry-order-services');
    expect(overview).not.toContain('<li');
    const services = section(html, 'services');
    expect(services).toContain('Services are locked because this order has been priced.');
    expect(services).not.toContain('<li');
    expect(services).not.toContain('Wash &amp; fold');
    expect(services).not.toContain('₱');
    const price = section(html, 'price');
    expect(price).toContain('Final price');
    expect(price).not.toContain('Estimate');
    expect(price).not.toContain('Confirm price');
    expect(price).not.toContain('<button');
    expect(count(price, '<li')).toBe(3);
    for (const text of ['Wash &amp; fold', 'Ironing (add-on)', 'Softener (add-on)', '2.505 kg', '3 items', '₱50.00 per kg', '₱30.00 per item', '₱60.00 flat', '₱300.00', '₱90.00', 'Order total', '₱450.00']) {
      expect(price).toContain(text);
    }
    expect(count(price, 'Minimum charge applied')).toBe(1);
    expect(price).toContain('Minimum charge applied (₱300.00).');
    expect(price).not.toContain('More lines are not loaded.');
    expect(section(html, 'weighing')).toContain('Recorded weight');
    expect(section(html, 'weighing')).toContain('2.505 kg');
  });

  it('points to Price with a singular count for one saved line', async () => {
    page.order = order({ lines: { nodes: [line('l1', 'FLAT', 1, 100)], pageInfo: { hasNextPage: false } }, status: 'PRICED' });
    const overview = section(await renderPage(), 'overview');
    expect(overview).toContain('1 service priced.');
    expect(overview).not.toContain('1 services priced.');
    expect(overview).toContain('href="#laundry-order-price"');
  });

  describe('Services editor and views (#158)', () => {
    const OPERATIONAL = ['TENANT_OWNER', 'OPS_MANAGER', 'SCHEDULER', 'CUSTOMER_SUPPORT', 'FINANCE', 'ANALYST', 'SUPER_ADMIN'];

    it('offers the editor and the Estimate card to OPS_MANAGER on a weighed order, with controls only in Weighing, Services, Price and Actions', async () => {
      page.order = order({ status: 'WEIGHED', totalMinorUnits: null });
      page.role = 'OPS_MANAGER';
      const html = await renderPage();
      const services = section(html, 'services');
      expect(services).toMatch(/role="combobox"[^>]*/);
      expect(services).toMatch(/aria-label="Base service"|>Base service<\/label>/);
      expect(services).toContain('Add add-on');
      expect(services).not.toContain('Weigh the order');
      expect(services).not.toContain('No services selected yet.');
      expect(services).not.toContain('locked');
      const price = section(html, 'price');
      expect(price).toContain('>Estimate<');
      expect(price).not.toContain('Final price');
      expect(price).toContain('Select a base service to see an estimate.');
      expect(price).toMatch(/<button[^>]*disabled=""[^>]*>Confirm price<\/button>/);
      const outside = html
        .replace(section(html, 'weighing'), '')
        .replace(services, '')
        .replace(price, '')
        .replace(section(html, 'actions'), '')
        // #42: a DELIVERY order's Logistics section offers "Add return delivery".
        .replace(section(html, 'logistics'), '');
      expect(outside).not.toContain('<button');
      expect(outside).not.toContain('<form');
      expect(outside).not.toContain('<input');
      // A static render runs no effects, so the first render sends no request.
      expect(page.previewQuery).not.toHaveBeenCalled();
      expect(page.priceMutationCalls).toEqual([]);
    });

    it('renders empty Services and Price bodies while the role loads on a weighed order with no total', async () => {
      page.order = order({ status: 'WEIGHED', totalMinorUnits: null });
      page.role = undefined;
      const html = await renderPage();
      const services = section(html, 'services');
      expect(services).toContain('<h2');
      expect(services).not.toContain('No services selected yet.');
      expect(services).not.toContain('<input');
      expect(services).not.toContain('Weigh the order');
      expect(services).toMatch(/<\/h2><div[^>]*><\/div><\/section>$/);
      expect(page.previewQuery).not.toHaveBeenCalled();
      const price = section(html, 'price');
      // The body is empty: only the heading renders.
      expect(price).toMatch(/<\/h2><div[^>]*><\/div><\/section>$/);
      for (const absent of ['Estimate', 'Confirm price', '<button', 'Price is available after', 'This order was not priced.', 'Final price']) {
        expect(price).not.toContain(absent);
      }
    });

    it.each(['CUSTOMER_SUPPORT', 'FINANCE', 'ANALYST', 'SUPER_ADMIN'])('shows %s no editor and no Confirm on a weighed order', async (role) => {
      page.order = order({ status: 'WEIGHED', totalMinorUnits: null });
      page.role = role;
      const html = await renderPage();
      const services = section(html, 'services');
      expect(services).toContain('No services selected yet.');
      expect(services).not.toContain('<input');
      expect(services).not.toContain('role="combobox"');
      expect(services).not.toContain('<button');
      expect(services).not.toContain('Base service');
      expect(page.previewQuery).not.toHaveBeenCalled();
      const price = section(html, 'price');
      expect(price).toContain('Price is available after the order is weighed and services are chosen.');
      expect(price).not.toContain('Confirm price');
      expect(price).not.toContain('<button');
      expect(price).not.toContain('Estimate');
    });

    it.each(OPERATIONAL)('asks %s to weigh a received order before choosing services', async (role) => {
      page.order = order({ status: 'RECEIVED', totalMinorUnits: null, weightGrams: null });
      page.role = role;
      const services = section(await renderPage(), 'services');
      expect(services).toContain('Weigh the order before choosing services.');
      expect(services).not.toContain('role="combobox"');
    });

    it('locks Services and shows the Final price to CUSTOMER_SUPPORT on a priced order', async () => {
      page.order = order({ lines: { nodes: [line('l1', 'FLAT', 1, 100)], pageInfo: { hasNextPage: false } }, status: 'PRICED' });
      page.role = 'CUSTOMER_SUPPORT';
      const html = await renderPage();
      const services = section(html, 'services');
      expect(services).toContain('Services are locked because this order has been priced.');
      expect(services).not.toContain('Wash &amp; fold');
      expect(services).not.toContain('<input');
      const price = section(html, 'price');
      expect(price).toContain('Final price');
      expect(price).toContain('Wash &amp; fold');
      expect(price).not.toContain('Confirm price');
    });

    it.each(['CANCELLED', 'REJECTED'])('never calls a %s order without a total priced, even with lines in the payload', async (status) => {
      page.order = order({ lines: { nodes: [line('l1', 'FLAT', 1, 100)], pageInfo: { hasNextPage: false } }, status, totalMinorUnits: null });
      const html = await renderPage();
      const services = section(html, 'services');
      expect(services).toContain('No services selected yet.');
      expect(services).not.toContain('has been priced');
      expect(services).not.toContain('Wash &amp; fold');
      expect(services).not.toContain('<input');
      const price = section(html, 'price');
      expect(price).toContain('This order was not priced.');
      expect(price).not.toContain('Estimate');
      expect(price).not.toContain('Final price');
    });

    it.each(['CANCELLED', 'REJECTED'])('says no services were selected on a %s order without lines', async (status) => {
      page.order = order({ status, totalMinorUnits: null });
      const services = section(await renderPage(), 'services');
      expect(services).toContain('No services selected yet.');
      expect(services).not.toContain('Services are locked');
      expect(section(await renderPage(), 'price')).toContain('This order was not priced.');
    });

    it('shows the Final price for an order cancelled after pricing (§4.3 note 5)', async () => {
      page.order = order({ lines: { nodes: [line('l1', 'FLAT', 1, 45000)], pageInfo: { hasNextPage: false } }, status: 'CANCELLED', totalMinorUnits: 45000 });
      page.role = 'TENANT_OWNER';
      const price = section(await renderPage(), 'price');
      expect(price).toContain('Final price');
      expect(price).toContain('₱450.00');
      expect(price).not.toContain('Confirm price');
    });

    it('shows the Final price while the role loads on a priced order', async () => {
      page.order = order({ status: 'PRICED' });
      page.role = undefined;
      expect(section(await renderPage(), 'price')).toContain('Final price');
    });

    // M5 round 1: inconsistent status/total pairs (owner decision 5).
    it('shows PRICED with no total as not priced, with no editor, Estimate or Confirm', async () => {
      page.order = order({ lines: { nodes: [], pageInfo: { hasNextPage: false } }, status: 'PRICED', totalMinorUnits: null });
      page.role = 'OPS_MANAGER';
      const html = await renderPage();
      const price = section(html, 'price');
      expect(price).toContain('This order was not priced.');
      expect(price).not.toContain('Estimate');
      expect(price).not.toContain('<button');
      const services = section(html, 'services');
      expect(services).toContain('No services selected yet.');
      expect(services).not.toContain('has been priced');
      expect(services).not.toContain('<input');
    });

    it('shows the Final price for a later status with a total, to a role that cannot price', async () => {
      page.order = order({ lines: { nodes: [line('l1', 'FLAT', 1, 45000)], pageInfo: { hasNextPage: false } }, status: 'PROCESSING', totalMinorUnits: 45000 });
      page.role = 'CUSTOMER_SUPPORT';
      const html = await renderPage();
      const price = section(html, 'price');
      expect(price).toContain('Final price');
      expect(price).toContain('₱450.00');
      expect(price).not.toContain('<button');
      expect(section(html, 'services')).toContain('Services are locked because this order has been priced.');
    });
  });

  // #155: controls appear only inside Weighing; every other section stays read-only.
  it('offers the weighing editor to an operational role on a received order, with controls only there and in Actions', async () => {
    page.order = order({ status: 'RECEIVED', totalMinorUnits: null, weightGrams: null });
    page.role = 'OPS_MANAGER';
    const html = await renderPage();
    const weighing = section(html, 'weighing');
    expect(weighing).toContain('<form');
    expect(weighing).toContain('Add each bag, basket, or batch. The order weight is the total.');
    expect(weighing).toContain('>Bag 1</label>');
    expect(weighing).toMatch(/inputmode="decimal"/i);
    expect(weighing).toContain('Remove bag 1');
    expect(weighing).toContain('Add bag');
    expect(weighing).toContain('Combined weight');
    // The live total, by semantics, not by class string or attribute order.
    const totalTag = /<p\b[^>]*>0\.00 kg<\/p>/.exec(weighing)?.[0];
    expect(totalTag).toBeDefined();
    expect(totalTag).toContain('role="status"');
    expect(totalTag).toContain('aria-live="polite"');
    expect(weighing).toContain('Record weight');
    expect(weighing).not.toContain('Recorded weight');
    expect(weighing).not.toContain('Weight is locked');
    // Actions holds Reject and Cancel order (#165); a DELIVERY order's
    // Logistics section offers "Add return delivery" (#42).
    const outside = html
      .replace(weighing, '')
      .replace(section(html, 'actions'), '')
      .replace(section(html, 'logistics'), '');
    expect(outside).not.toContain('<button');
    expect(outside).not.toContain('<form');
    expect(outside).not.toContain('<input');
  });

  it('shows the recorded weight above an editor prefilled with it for a re-weigh', async () => {
    page.order = order({ status: 'WEIGHED', totalMinorUnits: null, weightGrams: 2500 });
    page.role = 'SCHEDULER';
    const html = await renderPage();
    const weighing = section(html, 'weighing');
    expect(weighing.indexOf('Recorded weight')).toBeGreaterThan(-1);
    expect(weighing.indexOf('Recorded weight')).toBeLessThan(weighing.indexOf('<form'));
    expect(weighing).toContain('2.50 kg');
    expect(weighing).toContain('value="2.50"');
  });

  it.each([
    ['CUSTOMER_SUPPORT', 'RECEIVED', null, 'Not weighed yet.'],
    ['ANALYST', 'WEIGHED', 2505, '2.505 kg'],
    [undefined, 'RECEIVED', null, 'Not weighed yet.'],
    [undefined, 'WEIGHED', 2505, '2.505 kg'],
  ])('gives %s no editor on %s', async (role, status, weightGrams, shown) => {
    page.order = order({ status, totalMinorUnits: null, weightGrams });
    page.role = role;
    const weighing = section(await renderPage(), 'weighing');
    expect(weighing).toContain(shown);
    expect(weighing).not.toContain('<form');
    expect(weighing).not.toContain('<input');
    expect(weighing).not.toContain('Record weight');
    expect(weighing).not.toContain('Add bag');
    expect(weighing).not.toContain('Weight is locked');
  });

  it.each(['TENANT_OWNER', 'ANALYST'])('locks the weight of a priced order for %s', async (role) => {
    page.order = order({ status: 'PRICED' });
    page.role = role;
    const weighing = section(await renderPage(), 'weighing');
    expect(weighing).toContain('Weight is locked because this order has been priced.');
    expect(weighing).toContain('Recorded weight');
    expect(weighing).toContain('2.505 kg');
    expect(weighing).not.toContain('<form');
    expect(weighing).not.toContain('<input');
  });

  // #155 §Submit: after a recorded weight, a failed refetch leaves the
  // order query in error (Apollo keeps the old data and sets `error`). The
  // page then shows its order error state: the weight is not reported as
  // a weighing failure, and no stale editor stays on screen.
  // Characterization test: this is the #156 error branch, unchanged.
  it('shows the order error state, not a weighing failure, when the post-save reload fails', async () => {
    page.order = order({ status: 'WEIGHED', totalMinorUnits: null, weightGrams: 2500 });
    page.role = 'OPS_MANAGER';
    page.orderRetained = true;
    page.orderError = new Error('network');
    const html = await renderPage();
    expect(html).toContain('Unable to load laundry order.');
    expect(html).toContain(BACK_LINK);
    expect(html).not.toContain('Unable to record weight.');
    expect(html).not.toContain('<form');
  });

  it.each([
    ['CANCELLED', 2505, '2.505 kg'],
    ['CANCELLED', null, 'Not weighed yet.'],
    ['REJECTED', 2505, '2.505 kg'],
    ['REJECTED', null, 'Not weighed yet.'],
  ])('never calls a %s order priced (weight %s)', async (status, weightGrams, shown) => {
    page.order = order({ status, totalMinorUnits: null, weightGrams });
    page.role = 'TENANT_OWNER';
    const weighing = section(await renderPage(), 'weighing');
    expect(weighing).toContain(shown);
    expect(weighing).not.toContain('Weight is locked');
    expect(weighing).not.toContain('<form');
  });

  it('warns when more lines exist than were loaded', async () => {
    page.order = order({ lines: { nodes: [line('l1', 'FLAT', 1, 100)], pageInfo: { hasNextPage: true } } });
    const html = await renderPage();
    expect(section(html, 'price')).toContain('More lines are not loaded.');
    expect(section(html, 'services')).not.toContain('More lines are not loaded.');
    const overview = section(html, 'overview');
    expect(overview).toContain('Services are priced.');
    expect(overview).toContain('href="#laundry-order-price"');
    expect(overview).not.toMatch(/\d+ services? priced/);
  });

  it.each([
    ['RECEIVED', 'OPS_MANAGER', 'weighing'],
    ['WEIGHED', 'OPS_MANAGER', 'services'],
    ['PRICED', 'TENANT_OWNER', 'invoice'],
    ['PAID', 'SCHEDULER', 'actions'],
  ])('marks the next step forward as current: %s as %s → %s', async (status, role, current) => {
    page.order = order({ status });
    page.role = role;
    const html = await renderPage();
    expect(count(html, 'aria-current="true"')).toBe(1);
    expect(html).toMatch(new RegExp(`<a[^>]*href="#laundry-order-${current}"[^>]*aria-current="true"|<a[^>]*aria-current="true"[^>]*href="#laundry-order-${current}"`));
    expect(html).toMatch(new RegExp(`<a[^>]*href="#laundry-order-${current}"[^>]*class="[^"]*font-medium text-slate-900|<a[^>]*class="[^"]*font-medium text-slate-900[^"]*"[^>]*href="#laundry-order-${current}"`));
    // Nine nav links for this priced DELIVERY order (#165 adds Activity,
    // #42 Logistics, #40 Promotion), one of them current.
    expect(count(html, 'text-slate-600 whitespace-nowrap') + count(html, 'whitespace-nowrap text-slate-600')).toBe(8);
  });

  it('marks no section and names no action for ANALYST', async () => {
    page.role = 'ANALYST';
    const html = await renderPage();
    expect(html).not.toContain('aria-current="true"');
    expect(section(html, 'actions')).toContain('No further actions for this order.');
    expect(html).not.toContain('<button');
  });

  it('offers the role-allowed lifecycle actions as buttons in Actions', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'TENANT_OWNER';
    page.invoiceNodes = [{ id: 'i1', invoiceNumber: 'INV-0001', paymentStatus: 'UNPAID', totalMinorUnits: 45000 }];
    const html = await renderPage();
    const actions = section(html, 'actions');
    expect(actions).not.toContain('Available to your role:');
    // #166: the payment verbs are buttons in Invoice and payment.
    expect(actions).not.toContain('Mark awaiting payment');
    expect(actions).not.toContain('Mark paid');
    expect(actions).not.toContain('Generate invoice');
    expect(actions).not.toContain('Record weight');
    // #165: the remaining verbs are buttons.
    expect(actions).toMatch(/<button[^>]*>Cancel order<\/button>/);
  });

  it('names nothing in Actions while the role loads', async () => {
    page.role = undefined;
    const html = await renderPage();
    const actions = section(html, 'actions');
    expect(actions).not.toContain('Available to your role:');
    expect(actions).not.toContain('No further actions for this order.');
    expect(html).not.toContain('aria-current="true"');
  });

  // PROCESSING: TENANT_OWNER may generate an invoice there but has no
  // payment verb, so only the invoice decides between Invoice and Actions
  // (#166 moved the payment verbs to Invoice and payment).
  it('shows the invoice and marks Actions once an invoice exists', async () => {
    page.order = order({ status: 'PROCESSING' });
    page.invoiceNodes = [{ id: 'i1', invoiceNumber: 'INV-0001', paymentStatus: 'UNPAID', totalMinorUnits: 45000 }];
    const html = await renderPage();
    const invoice = section(html, 'invoice');
    expect(invoice).toContain('INV-0001');
    expect(invoice).toContain('₱450.00');
    expect(invoice).toContain('Unpaid');
    expect(invoice).not.toContain('>UNPAID<');
    expect(html).toMatch(/<a[^>]*href="#laundry-order-actions"[^>]*aria-current="true"|<a[^>]*aria-current="true"[^>]*href="#laundry-order-actions"/);
  });

  // #166: an actor who may generate sees the terms form instead, so this
  // uses OPS_MANAGER, who may not.
  it('says when there is no invoice yet', async () => {
    page.role = 'OPS_MANAGER';
    const html = await renderPage();
    expect(section(html, 'invoice')).toContain('No invoice yet.');
  });

  it('says when the invoice cannot be loaded', async () => {
    page.invoiceError = new Error('network down');
    const html = await renderPage();
    expect(section(html, 'invoice')).toContain('Unable to load invoice.');
    expect(section(html, 'invoice')).not.toContain('No invoice yet.');
  });

  // M5 review 1: retained "no invoice" data would mark Invoice and say
  // "No invoice yet." if it were read. It is not: the nav falls through to
  // Actions (TENANT_OWNER may mark a PROCESSING order ready) and the
  // section shows the error.
  it('ignores retained invoice data while the invoice query has failed', async () => {
    page.order = order({ status: 'PROCESSING' });
    page.invoiceNodes = [];
    page.invoiceRetained = true;
    page.invoiceError = new Error('network down');
    const html = await renderPage();
    expect(html).not.toMatch(/<a[^>]*href="#laundry-order-invoice"[^>]*aria-current="true"/);
    expect(html).toMatch(/<a[^>]*href="#laundry-order-actions"[^>]*aria-current="true"/);
    expect(section(html, 'invoice')).toContain('Unable to load invoice.');
    expect(section(html, 'invoice')).not.toContain('No invoice yet.');
  });

  it('ignores retained invoice data while the invoice query reloads', async () => {
    page.order = order({ status: 'PROCESSING' });
    page.invoiceNodes = [];
    page.invoiceRetained = true;
    page.invoiceLoading = true;
    const html = await renderPage();
    expect(html).not.toMatch(/<a[^>]*href="#laundry-order-invoice"[^>]*aria-current="true"/);
    expect(html).toMatch(/<a[^>]*href="#laundry-order-actions"[^>]*aria-current="true"/);
    expect(section(html, 'invoice')).not.toContain('No invoice yet.');
    expect(section(html, 'invoice')).not.toContain('Unable to load invoice.');
    // The invoice card alone shows LoadingState (#166).
    expect(section(html, 'invoice')).toContain('role="status"');
  });

  // M5 review 3: only a confirmed node list says whether an invoice exists.
  it.each([
    ['with no data', 'noData'],
    ['without the invoice connection', 'noConnection'],
  ] as const)('treats a finished invoice result %s as unresolved', async (_label, shape) => {
    page.order = order({ status: 'PROCESSING' });
    page.invoiceShape = shape;
    const html = await renderPage();
    expect(html).not.toMatch(/<a[^>]*href="#laundry-order-invoice"[^>]*aria-current="true"/);
    expect(html).toMatch(/<a[^>]*href="#laundry-order-actions"[^>]*aria-current="true"/);
    expect(section(html, 'invoice')).not.toContain('No invoice yet.');
    expect(section(html, 'invoice')).not.toContain('Unable to load invoice.');
  });

  it('renders the shared progress with the payment branch current', async () => {
    const html = await renderPage();
    expect(html).toContain('aria-label="Order progress"');
    expect(html).toMatch(/<li aria-current="step"[^>]*>.*?Awaiting payment/);
  });

  it('renders the shared progress terminal sentence for a cancelled order', async () => {
    page.order = order({ status: 'CANCELLED', totalMinorUnits: null });
    const html = await renderPage();
    expect(html).toContain('This order was cancelled before payment.');
    expect(html).not.toContain('aria-label="Order progress"');
  });

  it('shows the loading state under the back link', async () => {
    page.orderLoading = true;
    const html = await renderPage();
    expect(html).toContain(BACK_LINK);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('<h1');
  });

  // M5 review 2: an earlier order retained by Apollo is never shown while
  // the order query loads.
  it('shows the loading state, not a retained order, while the order query loads', async () => {
    page.orderRetained = true;
    page.orderLoading = true;
    const html = await renderPage();
    expect(html).toContain(BACK_LINK);
    expect(html).toContain('role="status"');
    expect(html).not.toContain('<h1');
    expect(html).not.toContain('Ana Reyes');
    expect(html).not.toContain('<nav');
    expect(html).not.toContain('<section');
    expect(html).not.toContain('<dl');
  });

  it('shows the error state, not a retained order, when the order query fails', async () => {
    page.orderRetained = true;
    page.orderError = new Error('boom');
    const html = await renderPage();
    expect(html).toContain('Unable to load laundry order.');
    expect(html).toContain(BACK_LINK);
    expect(html).not.toContain('<h1');
    expect(html).not.toContain('Ana Reyes');
    expect(html).not.toContain('<section');
  });

  it.each([
    ['a missing order', () => { page.order = null; }],
    ['a query error', () => { page.orderError = new Error('boom'); }],
  ])('shows the error state and the back link for %s', async (_label, arrange) => {
    arrange();
    const html = await renderPage();
    expect(html).toContain('Unable to load laundry order.');
    expect(html).toContain(BACK_LINK);
    expect(html).not.toContain('<h1');
  });

  it('shows the error state and sends no request for an id that is not a UUID', async () => {
    page.id = 'not-an-id';
    const html = await renderPage();
    expect(html).toContain('Unable to load laundry order.');
    expect(html).toContain(BACK_LINK);
    expect(page.orderOptions[0]).toMatchObject({ skip: true });
    expect(page.invoiceOptions[0]).toMatchObject({ skip: true });
  });
});

// #166: the Invoice and payment section. Generate and the two payment
// verbs are gated by `laundryOrderActions` only.
describe('order page invoice and payment (#166)', () => {
  // The text of each button in the markup.
  function buttonLabels(html: string): string[] {
    return [...html.matchAll(/<button\b[^>]*>(.*?)<\/button>/g)].map((match) => match[1]!);
  }

  // Every payment Refund button's accessible name (its aria-label, else its
  // text), by visible label or name (#232, spec §3). It reads the opening
  // tag's attributes, which `buttonLabels` cannot see.
  function refundButtonNames(html: string): string[] {
    return [...html.matchAll(/<button\b([^>]*)>(.*?)<\/button>/g)].flatMap(([, attributes, text]) => {
      const label = /\baria-label="([^"]*)"/.exec(attributes!)?.[1];
      const isRefund = text === 'Refund' || text === 'Refund payment' || (label ?? '').startsWith('Refund ');
      return isRefund ? [label ?? text!] : [];
    });
  }

  function paymentRow(overrides: { id: string; recordedByStaffId: string }) {
    return {
      invoiceId: 'i1',
      refundedPaymentId: null,
      amountMinorUnits: 10000,
      createdAt: '2026-11-01T00:00:00.000Z',
      method: 'CASH',
      paidAt: '2026-11-01T01:00:00.000Z',
      reference: null,
      refundableMinorUnits: 10000,
      status: 'COMPLETED',
      type: 'PAYMENT',
      ...overrides,
    };
  }

  const INVOICE = {
    id: 'i1',
    amountDueMinorUnits: 45000,
    invoiceNumber: 'INV-0001',
    paymentStatus: 'UNPAID',
    paymentTerms: 'PAY_NOW',
    totalMinorUnits: 45000,
  };

  it('case 1: FINANCE sees Generate invoice on PRICED', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'FINANCE';
    const invoice = section(await renderPage(), 'invoice');
    expect(buttonLabels(invoice)).toContain('Generate invoice');
    expect(invoice).toContain('Pay on completion');
  });

  it('case 2: SCHEDULER sees neither Generate nor payment buttons on PRICED', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'SCHEDULER';
    const invoice = section(await renderPage(), 'invoice');
    expect(buttonLabels(invoice)).toEqual([]);
    expect(invoice).toContain('No invoice yet.');
  });

  it('case 3: OPS_MANAGER sees Mark paid and not Generate on PRICED', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'OPS_MANAGER';
    const invoice = section(await renderPage(), 'invoice');
    expect(buttonLabels(invoice)).toEqual(['Mark paid', 'Mark awaiting payment']);
    expect(invoice).not.toContain('Generate invoice');
  });

  it('case 4: RECEIVED offers neither generate nor mark paid', async () => {
    page.order = order({ status: 'RECEIVED', totalMinorUnits: null, weightGrams: null });
    page.role = 'TENANT_OWNER';
    expect(section(await renderPage(), 'invoice')).not.toContain('<button');
  });

  it('case 5: an existing invoice shows number, formatted amount, terms and the billing href', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'TENANT_OWNER';
    page.invoiceNodes = [INVOICE];
    const invoice = section(await renderPage(), 'invoice');
    expect(invoice).toContain('INV-0001');
    expect(invoice).toContain('₱450.00');
    expect(invoice).toContain('>Unpaid<');
    expect(invoice).toContain('Pay now');
    expect(invoice).toContain('href="/app/billing?detail=i1"');
    expect(invoice).not.toContain('Generate invoice');
  });

  // #39 Task 9: `InvoicePaymentBody` forwards the role and `currentAdmin.id`
  // to the card's payments panel.
  it('forwards the role and viewer id to the payments panel', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'FINANCE';
    page.viewerId = 'staff-1';
    page.invoiceNodes = [INVOICE];
    page.paymentNodes = [
      paymentRow({ id: 'p1', recordedByStaffId: 'staff-1' }),
      paymentRow({ id: 'p2', recordedByStaffId: 'staff-2' }),
    ];
    const invoice = section(await renderPage(), 'invoice');
    expect(invoice).toMatch(/<h4[^>]*>Payments<\/h4>/);
    expect(buttonLabels(invoice)).toContain('Record payment');
    // FINANCE may refund each payment.
    expect(refundButtonNames(invoice)).toHaveLength(2);
    expect(refundButtonNames(invoice)).toEqual([
      'Refund ₱100.00 Cash payment of Nov 1, 2026, 9:00 AM',
      'Refund ₱100.00 Cash payment of Nov 1, 2026, 9:00 AM',
    ]);
    expect(invoice).toContain('>You<');
    expect(invoice).toContain('>Staff member<');

    page.role = 'ANALYST';
    const readOnly = section(await renderPage(), 'invoice');
    expect(readOnly).toMatch(/<h4[^>]*>Payments<\/h4>/);
    expect(buttonLabels(readOnly)).not.toContain('Record payment');
    expect(refundButtonNames(readOnly)).toEqual([]);
  });

  it('case 6: AWAITING_PAYMENT offers Mark paid only', async () => {
    page.order = order({ status: 'AWAITING_PAYMENT' });
    page.role = 'CUSTOMER_SUPPORT';
    expect(buttonLabels(section(await renderPage(), 'invoice'))).toEqual(['Mark paid']);
  });

  it('case 7: PAID says processing can start, with no payment button', async () => {
    page.order = order({ status: 'PAID' });
    page.role = 'OPS_MANAGER';
    const invoice = section(await renderPage(), 'invoice');
    expect(invoice).toContain('Paid. Processing can start.');
    expect(buttonLabels(invoice)).not.toContain('Mark paid');
    expect(buttonLabels(invoice)).not.toContain('Mark awaiting payment');
  });

  it('case 8: the role loading offers no buttons in the Invoice section', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = undefined;
    expect(section(await renderPage(), 'invoice')).not.toContain('<button');
  });

  it('case 9: the estimate is not on the invoice card', async () => {
    page.order = order({ status: 'PRICED' });
    expect(section(await renderPage(), 'invoice')).not.toContain('Estimate');
  });

  it('case 10: Actions keeps only the remaining lifecycle verbs, as buttons (#165)', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'FINANCE';
    let html = await renderPage();
    expect(section(html, 'actions')).toContain('No further actions for this order.');
    expect(section(html, 'actions')).not.toContain('<button');
    expect(buttonLabels(section(html, 'invoice'))).toEqual(['Generate invoice', 'Mark paid', 'Mark awaiting payment']);

    page.order = order({ status: 'PAID' });
    page.role = 'OPS_MANAGER';
    html = await renderPage();
    expect(buttonLabels(section(html, 'actions'))).toEqual(['Start processing', 'Refund order']);
  });
});

// #165: lifecycle actions and Activity, through the real helper and page.
// #222 plan Task 9 (Invoice Voiding spec §4.10): the page selects the
// active invoice by status, lists void invoices, and offers Generate again
// when every invoice is void and the order allows it.
describe('order page invoice voiding (#222)', () => {
  function buttonLabels(html: string): string[] {
    return [...html.matchAll(/<button\b[^>]*>(.*?)<\/button>/g)].map((match) => match[1]!);
  }

  function currentSection(html: string): string | undefined {
    return /<a[^>]*href="#laundry-order-([a-z]+)"[^>]*aria-current="true"|<a[^>]*aria-current="true"[^>]*href="#laundry-order-([a-z]+)"/
      .exec(html)
      ?.slice(1)
      .find(Boolean);
  }

  const VOIDED = {
    id: 'v1',
    replacesInvoiceId: null,
    voidedByStaffId: 'staff-1',
    amountDueMinorUnits: 45000,
    amountPaidMinorUnits: 0,
    invoiceNumber: 'INV-0001',
    issueDate: '2026-12-01T00:00:00.000Z',
    paymentStatus: 'VOID',
    paymentTerms: 'PAY_NOW',
    totalMinorUnits: 45000,
    voidedAt: '2026-12-02T01:00:00.000Z',
    voidReason: 'Wrong terms',
  };

  const REPLACEMENT = {
    id: 'i2',
    replacesInvoiceId: 'v1',
    voidedByStaffId: null,
    amountDueMinorUnits: 45000,
    amountPaidMinorUnits: 0,
    invoiceNumber: 'INV-0002',
    issueDate: '2026-12-03T00:00:00.000Z',
    paymentStatus: 'UNPAID',
    paymentTerms: 'PAY_ON_DELIVERY',
    totalMinorUnits: 45000,
    voidedAt: null,
    voidReason: null,
  };

  it('case 1: shows the active invoice whatever the order, with a Replaces link and the void list', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'FINANCE';
    page.invoiceNodes = [VOIDED, REPLACEMENT];
    const html = await renderPage();
    const invoice = section(html, 'invoice');
    const history = invoice.indexOf('Void invoices');
    expect(history).toBeGreaterThan(-1);
    const active = invoice.slice(0, history);
    expect(active).toContain('INV-0002');
    expect(active).toContain('Pay on delivery');
    expect(active).toMatch(/<a[^>]*href="\/app\/billing\?detail=v1"[^>]*>Replaces INV-0001<\/a>/);
    expect(buttonLabels(active)).toContain('Void invoice');
    const voided = invoice.slice(history);
    expect(voided).toContain('INV-0001');
    expect(voided).toContain('>Void<');
    expect(voided).toContain('Wrong terms');
    expect(voided).toContain('>You<');
    expect(voided).toMatch(/<h4[^>]*>Payments<\/h4>/);
    expect(buttonLabels(voided)).not.toContain('Void invoice');
    expect(buttonLabels(invoice)).not.toContain('Generate invoice');
  });

  it('case 2: only void invoices on PRICED offers Generate invoice again, with the void list', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'FINANCE';
    page.invoiceNodes = [VOIDED];
    const html = await renderPage();
    const invoice = section(html, 'invoice');
    expect(buttonLabels(invoice)).toContain('Generate invoice');
    expect(invoice).toContain('Void invoices');
    expect(invoice).toContain('INV-0001');
    expect(currentSection(html)).toBe('invoice');
  });

  it('case 3: only void invoices on CANCELLED offers no Generate, and keeps the void list (Review Focus 5)', async () => {
    page.order = order({ status: 'CANCELLED' });
    page.role = 'TENANT_OWNER';
    page.invoiceNodes = [VOIDED];
    const invoice = section(await renderPage(), 'invoice');
    expect(invoice).not.toContain('Generate invoice');
    expect(invoice).toContain('No invoice yet.');
    expect(invoice).toContain('Void invoices');
    expect(invoice).toContain('Wrong terms');
  });

  it('case 4: says older void invoices are not shown when there is a next page', async () => {
    page.order = order({ status: 'PRICED' });
    page.invoiceNodes = [REPLACEMENT, VOIDED];
    page.invoiceHasNextPage = true;
    expect(section(await renderPage(), 'invoice')).toContain('Older void invoices are not shown.');
    page.invoiceHasNextPage = false;
    expect(section(await renderPage(), 'invoice')).not.toContain('Older void invoices are not shown.');
  });

  it('case 5: the Replaces link falls back when the predecessor is not loaded', async () => {
    page.order = order({ status: 'PRICED' });
    page.invoiceNodes = [REPLACEMENT];
    const invoice = section(await renderPage(), 'invoice');
    expect(invoice).toMatch(/<a[^>]*href="\/app\/billing\?detail=v1"[^>]*>Replaces an earlier invoice<\/a>/);
    expect(invoice).not.toContain('Void invoices');
  });

  // PROCESSING: TENANT_OWNER may generate but has no payment verb, so only
  // an active invoice decides between Invoice and Actions (as #166's test).
  it('case 7: only an active invoice moves the current section past Invoice', async () => {
    page.order = order({ status: 'PROCESSING' });
    page.role = 'TENANT_OWNER';
    page.invoiceNodes = [VOIDED];
    expect(currentSection(await renderPage())).toBe('invoice');
    page.invoiceNodes = [VOIDED, REPLACEMENT];
    expect(currentSection(await renderPage())).toBe('actions');
  });

  it('case 6: ANALYST sees no void action', async () => {
    page.order = order({ status: 'PRICED' });
    page.role = 'ANALYST';
    page.invoiceNodes = [REPLACEMENT];
    expect(buttonLabels(section(await renderPage(), 'invoice'))).not.toContain('Void invoice');
  });
});

describe('order page lifecycle actions (#165)', () => {
  function actionLabels(html: string): string[] {
    return [...section(html, 'actions').matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map((match) => match[1]!);
  }

  async function renderAs(status: string, role: string, overrides: Record<string, unknown> = {}) {
    page.order = order({ status, ...overrides });
    page.role = role;
    return renderPage();
  }

  const STATUSES = [
    'AWAITING_COLLECTION',
    'RECEIVED',
    'WEIGHED',
    'PRICED',
    'AWAITING_PAYMENT',
    'PAID',
    'PROCESSING',
    'READY',
    'AWAITING_PICKUP',
    'AWAITING_DELIVERY',
    'COMPLETED',
    'CANCELLED',
    'REJECTED',
    'LOST',
    'DAMAGED',
    'REFUNDED',
  ];

  it('case 1: gives ANALYST no button in Actions on any status', async () => {
    for (const status of STATUSES) {
      expect(actionLabels(await renderAs(status, 'ANALYST'))).toEqual([]);
    }
  });

  it('case 2: offers CUSTOMER_SUPPORT Cancel, not Reject or Record weight, on RECEIVED', async () => {
    const html = await renderAs('RECEIVED', 'CUSTOMER_SUPPORT', { totalMinorUnits: null, weightGrams: null });
    expect(actionLabels(html)).toEqual(['Cancel order']);
    expect(html).not.toContain('Record weight');
    expect(section(html, 'weighing')).not.toContain('<form');
  });

  it('case 3: offers OPS_MANAGER Cancel and Reject, with no separator, on RECEIVED', async () => {
    const html = await renderAs('RECEIVED', 'OPS_MANAGER', { totalMinorUnits: null, weightGrams: null });
    expect(actionLabels(html)).toEqual(['Cancel order', 'Reject order']);
    expect(section(html, 'actions')).not.toContain('data-slot="separator"');
  });

  it('case 4: offers SCHEDULER Start processing, not Refund, on PAID', async () => {
    expect(actionLabels(await renderAs('PAID', 'SCHEDULER'))).toEqual(['Start processing']);
  });

  it('case 5: offers FINANCE Refund, not Start processing, on PAID', async () => {
    expect(actionLabels(await renderAs('PAID', 'FINANCE'))).toEqual(['Refund order']);
  });

  it.each([
    ['DELIVERY', 'Mark awaiting delivery', 'Mark awaiting pickup'],
    ['PICKUP', 'Mark awaiting pickup', 'Mark awaiting delivery'],
  ])('case 6: on READY + %s, offers OPS_MANAGER %s and not %s, before the separator', async (fulfillmentType, shown, hidden) => {
    const html = await renderAs('READY', 'OPS_MANAGER', { fulfillmentType });
    expect(actionLabels(html)).toEqual([shown, 'Mark lost', 'Mark damaged', 'Refund order']);
    expect(section(html, 'actions')).not.toContain(hidden);
    const actions = section(html, 'actions');
    const separator = actions.indexOf('data-slot="separator"');
    expect(separator).toBeGreaterThan(actions.indexOf(shown));
    expect(separator).toBeLessThan(actions.indexOf('Mark lost'));
  });

  it.each(['REFUNDED', 'CANCELLED', 'REJECTED'])('case 7: offers TENANT_OWNER nothing on %s', async (status) => {
    const html = await renderAs(status, 'TENANT_OWNER');
    expect(actionLabels(html)).toEqual([]);
    expect(section(html, 'actions')).toContain('No further actions for this order.');
  });

  it('case 8: keeps Mark paid out of Actions, once on the page, on PRICED', async () => {
    const html = await renderAs('PRICED', 'OPS_MANAGER');
    expect(actionLabels(html)).toEqual(['Cancel order']);
    expect(count(html, '>Mark paid</button>')).toBe(1);
    expect(section(html, 'invoice')).toContain('>Mark paid</button>');
  });

  it('case 9: shows nothing in Actions while the role loads', async () => {
    page.role = undefined;
    page.order = order({ status: 'PAID' });
    const html = await renderPage();
    expect(actionLabels(html)).toEqual([]);
    expect(section(html, 'actions')).not.toContain('No further actions for this order.');
  });

  it('case 10: renders no confirmation dialog on first render', async () => {
    for (const [status, role] of [
      ['RECEIVED', 'OPS_MANAGER'],
      ['PAID', 'TENANT_OWNER'],
      ['READY', 'OPS_MANAGER'],
      ['PRICED', 'OPS_MANAGER'],
    ]) {
      expect(await renderAs(status!, role!)).not.toContain('role="dialog"');
    }
  });

  it('case 11: lists Activity last in the nav and on the page, and never says History', async () => {
    const html = await renderAs('PAID', 'TENANT_OWNER');
    const nav = html.slice(html.indexOf('<nav'), html.indexOf('</nav>'));
    expect(nav.lastIndexOf('href="#laundry-order-activity"')).toBeGreaterThan(nav.indexOf('href="#laundry-order-actions"'));
    expect(html.indexOf('id="laundry-order-activity"')).toBeGreaterThan(html.indexOf('id="laundry-order-actions"'));
    expect(html).not.toContain('History');
  });

  it('case 12: shows created, updated and status in Activity, and no audit list', async () => {
    const html = await renderAs('PAID', 'TENANT_OWNER');
    const activity = section(html, 'activity');
    expect(activity).toContain('>Created</dt>');
    expect(activity).toContain('>Updated</dt>');
    expect(activity).toContain('>Status</dt>');
    expect(activity).toContain(formatLaundryOrderTime('2026-10-01T09:00:00.000Z'));
    expect(activity).toContain(formatLaundryOrderTime('2026-10-02T14:30:00.000Z'));
    expect(activity).toContain('>Paid<');
    for (const tag of ['<ul', '<ol', '<li']) expect(activity).not.toContain(tag);
    for (const action of ['laundry_order.received', 'laundry_order.weighed', 'laundry_order.priced', 'laundry_order.cancelled']) {
      expect(activity).not.toContain(action);
    }
  });
});

describe('order page role-lookup failure (#211)', () => {
  // Failed: the lookup errored and no role is available. Loading: no role
  // and no error. `beforeEach` sets TENANT_OWNER, so both clear the role.
  const failed = () => {
    page.role = undefined;
    page.roleError = new Error('network');
  };
  const loading = () => {
    page.role = undefined;
    page.roleError = undefined;
  };
  const scoped = ['actions', 'services', 'price'] as const;

  it('case 1: failed WEIGHED shows one alert before the section links', async () => {
    failed();
    page.order = order({ status: 'WEIGHED', totalMinorUnits: null });
    const html = await renderPage();
    expect(count(html, ACCOUNT_TEXT)).toBe(1);
    expect(html).toContain(SUMMARY_END_TO_NAV);
    for (const name of scoped) expect(section(html, name)).not.toContain(ACCOUNT_TEXT);
    expect(section(html, 'services')).toMatch(EMPTY_BODY);
    expect(section(html, 'price')).toMatch(EMPTY_BODY);
    const actions = section(html, 'actions');
    expect(actions).not.toContain('<button');
    expect(actions).not.toContain('No further actions for this order.');
    expect(html).not.toContain('aria-current="true"');
    expect(page.previewQuery).not.toHaveBeenCalled();
  });

  it('case 2: failed RECEIVED shows one alert and keeps Weighing and Services', async () => {
    failed();
    page.order = order({ status: 'RECEIVED', totalMinorUnits: null, weightGrams: null });
    const html = await renderPage();
    expect(count(html, ACCOUNT_TEXT)).toBe(1);
    expect(html).toContain(SUMMARY_END_TO_NAV);
    expect(section(html, 'services')).toContain('Weigh the order before choosing services.');
    expect(section(html, 'price')).toMatch(EMPTY_BODY);
    const weighing = section(html, 'weighing');
    expect(weighing).toContain('Not weighed yet.');
    expect(weighing).not.toContain('<input');
    for (const name of [...scoped, 'weighing']) expect(section(html, name)).not.toContain(ACCOUNT_TEXT);
  });

  it('case 3: failed PRICED with a total shows one alert and the final price', async () => {
    failed();
    page.order = order({
      lines: { nodes: [line('l1', 'PER_KG', 2505, 45000)], pageInfo: { hasNextPage: false } },
      status: 'PRICED',
      totalMinorUnits: 45000,
    });
    const html = await renderPage();
    expect(count(html, ACCOUNT_TEXT)).toBe(1);
    expect(html).toContain(SUMMARY_END_TO_NAV);
    expect(section(html, 'services')).toContain('Services are locked because this order has been priced.');
    expect(section(html, 'price')).toContain('Final price');
    expect(section(html, 'invoice')).not.toContain('<button');
    for (const name of [...scoped, 'invoice']) expect(section(html, name)).not.toContain(ACCOUNT_TEXT);
  });

  it('case 4: failed CANCELLED without a total shows one alert', async () => {
    failed();
    page.order = order({ status: 'CANCELLED', totalMinorUnits: null });
    const html = await renderPage();
    expect(count(html, ACCOUNT_TEXT)).toBe(1);
    expect(html).toContain(SUMMARY_END_TO_NAV);
    expect(section(html, 'price')).toContain('This order was not priced.');
    expect(section(html, 'actions')).not.toContain('<button');
  });

  it('case 5: failed WEIGHED roleLoading=true shows one alert', async () => {
    failed();
    page.roleLoading = true;
    page.order = order({ status: 'WEIGHED', totalMinorUnits: null });
    const html = await renderPage();
    expect(count(html, ACCOUNT_TEXT)).toBe(1);
    expect(html).toContain(SUMMARY_END_TO_NAV);
  });

  // Characterization. The fields are set because both helpers check the
  // total before the role, so a default total would hide Services and Price.
  it.each([
    ['RECEIVED', { status: 'RECEIVED', totalMinorUnits: null, weightGrams: null }],
    ['WEIGHED', { status: 'WEIGHED', totalMinorUnits: null }],
    ['PAID', { status: 'PAID' }],
  ] as const)('case 6: %s sections match loading', async (_status, fields) => {
    page.order = order(fields);
    loading();
    const whileLoading = await renderPage();
    failed();
    const whenFailed = await renderPage();
    for (const name of ['weighing', 'invoice', 'actions', 'services', 'price']) {
      expect(section(whenFailed, name)).toBe(section(whileLoading, name));
    }
  });

  it('case 7a: order error wins over a failed role lookup', async () => {
    failed();
    page.orderError = new Error('boom');
    const html = await renderPage();
    expect(html).toContain('Unable to load laundry order.');
    expect(html).not.toContain('<section');
    expect(html).not.toContain(ACCOUNT_TEXT);
  });

  it('case 7b: order loading wins over a failed role lookup', async () => {
    failed();
    page.orderLoading = true;
    const html = await renderPage();
    expect(html).toContain('role="status"');
    expect(html).not.toContain('<section');
    expect(html).not.toContain(ACCOUNT_TEXT);
  });

  // Characterization. Rows are [status, roleLoading] tuples.
  it.each([
    ['WEIGHED', true],
    ['WEIGHED', false],
    ['RECEIVED', true],
    ['RECEIVED', false],
    ['PAID', true],
    ['PAID', false],
  ] as const)('case 8: %s roleLoading=%s shows no alert', async (status, roleLoading) => {
    loading();
    page.roleLoading = roleLoading;
    page.order =
      status === 'WEIGHED'
        ? order({ status, totalMinorUnits: null })
        : status === 'RECEIVED'
          ? order({ status, totalMinorUnits: null, weightGrams: null })
          : order({ status });
    const html = await renderPage();
    expect(html).not.toContain(ACCOUNT_TEXT);
    const actions = section(html, 'actions');
    expect(actions).not.toContain('<button');
    expect(actions).not.toContain('No further actions for this order.');
    if (status === 'WEIGHED') {
      expect(section(html, 'services')).toMatch(EMPTY_BODY);
      expect(section(html, 'price')).toMatch(EMPTY_BODY);
    } else if (status === 'RECEIVED') {
      expect(section(html, 'services')).toContain('Weigh the order before choosing services.');
      expect(section(html, 'price')).toMatch(EMPTY_BODY);
    } else {
      expect(section(html, 'services')).toContain('Services are locked because this order has been priced.');
      expect(section(html, 'price')).toContain('Final price');
    }
  });

  it('case 9: ANALYST on PAID shows no alert', async () => {
    page.role = 'ANALYST';
    page.order = order({ status: 'PAID' });
    const html = await renderPage();
    expect(html).not.toContain(ACCOUNT_TEXT);
    expect(section(html, 'actions')).toContain('No further actions for this order.');
  });

  it.each(['CUSTOMER_SUPPORT', 'FINANCE', 'ANALYST', 'SUPER_ADMIN'])('case 9: %s on WEIGHED shows no alert', async (role) => {
    page.role = role;
    page.order = order({ status: 'WEIGHED', totalMinorUnits: null });
    const html = await renderPage();
    expect(html).not.toContain(ACCOUNT_TEXT);
    expect(section(html, 'services')).toContain('No services selected yet.');
    expect(section(html, 'price')).toContain('Price is available after the order is weighed and services are chosen.');
  });

  it('case 10a: TENANT_OWNER on PAID shows its buttons and no alert', async () => {
    page.order = order({ status: 'PAID' });
    const html = await renderPage();
    expect(html).not.toContain(ACCOUNT_TEXT);
    const actions = section(html, 'actions');
    expect(actions).toMatch(/<button[^>]*>Start processing<\/button>/);
    expect(actions).toMatch(/<button[^>]*>Refund order<\/button>/);
  });

  it('case 10b: TENANT_OWNER with a retained role and an error shows no alert', async () => {
    page.roleError = new Error('network');
    page.order = order({ status: 'PAID' });
    const html = await renderPage();
    expect(html).not.toContain(ACCOUNT_TEXT);
    const actions = section(html, 'actions');
    expect(actions).toMatch(/<button[^>]*>Start processing<\/button>/);
    expect(actions).toMatch(/<button[^>]*>Refund order<\/button>/);
  });
});
