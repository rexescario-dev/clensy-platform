import type { PricingUnit } from '@clensy/client';
import {
  formatWeightGrams,
  type LaundryFulfillmentType,
  type LaundryIntakeMethod,
  type LaundryOrderStatus,
  type LaundryOrderVerb,
} from '@clensy/web';
import { isUuid } from './laundry-order-list-query';

// The order page's sections, in page and nav order (#156). Later issues
// fill Weighing (#155), Services (#158), Price (#162), Invoice (#166) and
// Actions (#165). Activity is last (#165 U3). Logistics follows Overview
// (#42 decision ad) and is shown only for an order with logistics.
// Promotion follows Price (#40 plan P13) and is shown once the order is
// priced.
export const LAUNDRY_ORDER_SECTIONS = [
  'overview',
  'logistics',
  'weighing',
  'services',
  'price',
  'promotion',
  'invoice',
  'actions',
  'activity',
] as const;

export type LaundryOrderSection = (typeof LAUNDRY_ORDER_SECTIONS)[number];

export function laundryOrderSectionId(section: LaundryOrderSection): string {
  return `laundry-order-${section}`;
}

// #42 spec §4.13: the Logistics section shows when the order has a leg, or
// is a DELIVERY order with no return leg (it then offers "Add return
// delivery"). A collection leg exists exactly for a COLLECTION intake and a
// return leg only for DELIVERY, so the order alone decides, before the legs
// load. An order read without `intakeMethod` counts as a drop-off.
export function laundryOrderShowsLogistics(order: {
  fulfillmentType: LaundryFulfillmentType;
  intakeMethod?: LaundryIntakeMethod | null;
}): boolean {
  return order.fulfillmentType === 'DELIVERY' || order.intakeMethod === 'COLLECTION';
}

// The sections the page renders, and its nav links to, in page order.
export function visibleLaundryOrderSections(showLogistics: boolean, showPromotion: boolean): LaundryOrderSection[] {
  return LAUNDRY_ORDER_SECTIONS.filter(
    (section) => (showLogistics || section !== 'logistics') && (showPromotion || section !== 'promotion'),
  );
}

// The order's created and updated times, rendered as the list's Created
// column renders them (`formatCreatedAt`, laundry order data table): the
// locale date and time, or the raw value when it does not parse. No date
// library.
export function formatLaundryOrderTime(value: unknown): string {
  const date = new Date(value as string);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
}

export function laundryOrderHref(id: string): string {
  return `/app/laundry/${encodeURIComponent(id)}`;
}

// Where `/app/laundry?<search>` should go (lifecycle spec §8.4.4): `null`
// with no `detail` param; the order page for a UUID-shaped `detail`; and
// otherwise the list without `detail`, keeping every other list param and
// `hash`, as the list's own URL writes do. The order page is another page,
// so the list's hash does not follow it. The laundry list route redirects
// with this (#161).
export function laundryDetailRedirectHref(search: URLSearchParams | string, hash = ''): string | null {
  const params = new URLSearchParams(search);
  if (!params.has('detail')) return null;
  const id = params.get('detail') ?? '';
  if (isUuid(id)) return laundryOrderHref(id);
  params.delete('detail');
  const rest = params.toString();
  return `${rest === '' ? '/app/laundry' : `/app/laundry?${rest}`}${hash}`;
}

// A query's data only once it has finished without an error. Apollo can
// keep earlier `data` while a query reloads or after it fails; that data is
// never the answer (M5 review 1), so the nav and the section it describes
// read the same value.
export function resolvedQueryData<T>(query: { data?: T; error?: unknown; loading: boolean }): T | undefined {
  return query.loading || query.error ? undefined : query.data;
}

// The invoice query's nodes, only from a finished, error-free result that
// carries the `invoices` connection with a `nodes` array. Anything else,
// including a result with no data or no connection, is unresolved
// (`undefined`), never "no invoice" (M5 review 3). The parameter type is
// looser than the generated result on purpose, so the checks below are
// real runtime checks and not flagged as unnecessary.
export function resolvedInvoiceNodes<T>(query: {
  data?: { invoices?: { nodes?: readonly T[] | null } | null } | null;
  error?: unknown;
  loading: boolean;
}): readonly T[] | undefined {
  const nodes = resolvedQueryData(query)?.invoices?.nodes;
  return Array.isArray(nodes) ? nodes : undefined;
}

// Verbs that the Weighing, Services and Invoice and payment sections own
// (#166 moves the two payment verbs there). The Actions section names the
// rest.
const SECTION_VERBS: ReadonlySet<LaundryOrderVerb> = new Set<LaundryOrderVerb>([
  'weigh',
  'price',
  'generateInvoice',
  'markAwaitingPayment',
  'markPaid',
]);

export function laundryLifecycleVerbs(verbs: readonly LaundryOrderVerb[]): LaundryOrderVerb[] {
  return verbs.filter((verb) => !SECTION_VERBS.has(verb));
}

export interface CurrentLaundryOrderSectionInput {
  // `undefined` unless `resolvedInvoiceNodes` returned a node list:
  // while loading (even with retained data), after an error, and for a
  // finished result without the invoice connection.
  invoiceExists: boolean | undefined;
  status: LaundryOrderStatus;
  // `laundryOrderActions(status, fulfillmentType, role)`.
  verbs: readonly LaundryOrderVerb[];
}

// The section the nav marks current: the next step forward the actor may
// take (owner decision, #156 M4). Re-weighing a WEIGHED order is a
// correction, so Weighing is current only while RECEIVED. Pricing starts
// with choosing services, so `price` marks Services. Generating an invoice
// and the two payment verbs live in Invoice and payment (#166). Overview
// and Price are never current. `null` when the actor has nothing to do.
export function currentLaundryOrderSection({
  invoiceExists,
  status,
  verbs,
}: CurrentLaundryOrderSectionInput): LaundryOrderSection | null {
  if (status === 'RECEIVED' && verbs.includes('weigh')) return 'weighing';
  if (verbs.includes('price')) return 'services';
  if (invoiceExists === false && verbs.includes('generateInvoice')) return 'invoice';
  if (verbs.includes('markPaid') || verbs.includes('markAwaitingPayment')) return 'invoice';
  if (laundryLifecycleVerbs(verbs).length > 0) return 'actions';
  return null;
}

// Statuses only a priced order can have: each lies downstream of
// WEIGHED → PRICED in the lifecycle matrix (spec §4.3), and the weight is
// then immutable (§4.5). CANCELLED is left out because RECEIVED and
// WEIGHED orders can be cancelled too, so the status alone does not prove
// pricing; REJECTED is only reachable before pricing (owner decision 1,
// #155 M4).
export const LAUNDRY_PRICED_STATUSES: ReadonlySet<LaundryOrderStatus> = new Set<LaundryOrderStatus>([
  'AWAITING_DELIVERY',
  'AWAITING_PAYMENT',
  'AWAITING_PICKUP',
  'COMPLETED',
  'DAMAGED',
  'LOST',
  'PAID',
  'PRICED',
  'PROCESSING',
  'READY',
  'REFUNDED',
]);

export type LaundryWeighingView = 'editor' | 'locked' | 'readOnly';

// What the Weighing section shows (#155): the editor when the actor may
// weigh (`laundryOrderActions` already intersects RECEIVED/WEIGHED with
// the operational roles, spec §4.4); the locked sentence for a priced
// order; otherwise the recorded weight or "Not weighed yet.".
export function laundryWeighingView(
  status: LaundryOrderStatus,
  verbs: readonly LaundryOrderVerb[],
): LaundryWeighingView {
  if (verbs.includes('weigh')) return 'editor';
  if (LAUNDRY_PRICED_STATUSES.has(status)) return 'locked';
  return 'readOnly';
}

// #211: whether the current admin's role is available. A role that is
// present wins, even beside an error (retained or later data); an error
// with no role is a failed lookup, even while a refetch is loading (the
// page-visibility gate's precedence); otherwise it is still loading.
export type LaundryRoleLookup = 'failed' | 'loading' | 'resolved';

export function laundryRoleLookup({ error, role }: { error: unknown; role: string | undefined }): LaundryRoleLookup {
  if (role !== undefined) return 'resolved';
  return error === undefined || error === null ? 'loading' : 'failed';
}

export type LaundryLineQuantity = { kind: 'items' | 'weight'; value: string } | null;

// Lifecycle spec §8.4.4: a PER_KG line shows weight, a PER_ITEM line an
// item count, FLAT and PER_SERVICE no quantity. A PER_KG snapshot stores
// grams (§3).
export function laundryLineQuantity(unit: PricingUnit, quantity: number): LaundryLineQuantity {
  if (unit === 'PER_KG') return { kind: 'weight', value: formatWeightGrams(quantity) };
  if (unit === 'PER_ITEM') return { kind: 'items', value: String(quantity) };
  return null;
}
