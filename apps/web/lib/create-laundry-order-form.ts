import type { LaundryLogisticsAddressInput, LaundryLogisticsLegInput, ReceiveLaundryOrderInput } from '@clensy/client';
import type { LaundryFulfillmentType, LaundryIntakeMethod } from '@clensy/web';
import { parsePesosToMinorUnits } from './format-price';
import { manilaDateTimeLocalToIso, toManilaDateTimeLocal } from './manila-time';

// The laundry intake form's values, rules and mapper (#42 spec §4.13, §4.9
// intake input). Pure: the dialog renders, this decides what is valid and
// what is sent. The server re-checks everything.

export type LogisticsAddressSource = 'saved' | 'typed';
export type LogisticsLegBlock = 'collection' | 'returnDelivery';

export interface LogisticsAddressFormValues {
  accessNotes: string;
  addressLabel: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  postalCode: string;
  region: string;
}

export type LogisticsAddressField = keyof LogisticsAddressFormValues;

export interface LogisticsLegFormValues {
  address: LogisticsAddressFormValues;
  addressSource: LogisticsAddressSource;
  // '' for none.
  assignedStaffId: string;
  // Pesos as typed, e.g. "150.50".
  fee: string;
  // '' for none.
  propertyId: string;
  // A `datetime-local` value in Manila time, or ''.
  scheduledAt: string;
}

export interface CreateLaundryOrderFormValues {
  collection: LogisticsLegFormValues;
  customerId: string;
  fulfillmentType: LaundryFulfillmentType;
  intakeMethod: LaundryIntakeMethod;
  returnDelivery: LogisticsLegFormValues;
  // Only meaningful for COLLECTION + DELIVERY.
  returnSameAsCollection: boolean;
}

// Spec §4.3 maxima, the same numbers as the API's `ADDRESS_LIMITS`
// (apps/api/src/modules/logistics/domain/laundry-logistics-address.ts).
export const LOGISTICS_ADDRESS_LIMITS: Readonly<Record<LogisticsAddressField, number>> = {
  accessNotes: 1000,
  addressLabel: 100,
  addressLine1: 200,
  addressLine2: 200,
  city: 100,
  postalCode: 20,
  region: 100,
};

// Spec §4.3 table order, which is also the form's field order.
export const LOGISTICS_ADDRESS_FIELDS: readonly { field: LogisticsAddressField; required: boolean }[] = [
  { field: 'addressLabel', required: true },
  { field: 'addressLine1', required: true },
  { field: 'addressLine2', required: false },
  { field: 'city', required: true },
  { field: 'region', required: true },
  { field: 'postalCode', required: true },
  { field: 'accessNotes', required: false },
];

// The fee is a GraphQL `Int` (spec Global Constraints: 0 ≤ fee ≤ 2_147_483_647).
export const MAX_LOGISTICS_FEE_MINOR_UNITS = 2_147_483_647;

function emptyLeg(): LogisticsLegFormValues {
  return {
    assignedStaffId: '',
    propertyId: '',
    address: { accessNotes: '', addressLabel: '', addressLine1: '', addressLine2: '', city: '', postalCode: '', region: '' },
    addressSource: 'saved',
    fee: '',
    scheduledAt: '',
  };
}

// Fresh objects each call, so one opening never shares a leg with another.
export function createLaundryOrderDefaults(): CreateLaundryOrderFormValues {
  return {
    customerId: '',
    collection: emptyLeg(),
    fulfillmentType: 'PICKUP',
    intakeMethod: 'DROP_OFF',
    returnDelivery: emptyLeg(),
    returnSameAsCollection: false,
  };
}

// The leg blocks the chosen intake method and fulfillment call for (spec §4.9:
// `collection` iff COLLECTION, `returnDelivery` iff DELIVERY).
export function activeLegBlocks(values: Pick<CreateLaundryOrderFormValues, 'fulfillmentType' | 'intakeMethod'>): LogisticsLegBlock[] {
  const blocks: LogisticsLegBlock[] = [];
  if (values.intakeMethod === 'COLLECTION') blocks.push('collection');
  if (values.fulfillmentType === 'DELIVERY') blocks.push('returnDelivery');
  return blocks;
}

// "Same address as collection" applies only when both legs are asked for.
export function returnUsesCollectionAddress(
  values: Pick<CreateLaundryOrderFormValues, 'fulfillmentType' | 'intakeMethod' | 'returnSameAsCollection'>,
): boolean {
  return values.returnSameAsCollection && values.intakeMethod === 'COLLECTION' && values.fulfillmentType === 'DELIVERY';
}

// A message key under the `laundry` namespace, with the limit for `addressTooLong`.
export interface LogisticsFieldIssue {
  key: string;
  max?: number;
}

// Plan decision p: lengths in Unicode code points, after trimming.
function codePointLength(text: string): number {
  return [...text].length;
}

export type LogisticsFeeResult = { ok: false; issue: LogisticsFieldIssue } | { ok: true; minorUnits: number };

// Also used by the order page's Change fee dialog (#42 Task 14).
export function parseLogisticsFee(text: string): LogisticsFeeResult {
  if (text.trim() === '') return { issue: { key: 'logistics.error.feeRequired' }, ok: false };
  let minorUnits: number;
  try {
    minorUnits = parsePesosToMinorUnits(text);
  } catch {
    return { issue: { key: 'logistics.error.feeInvalid' }, ok: false };
  }
  if (minorUnits > MAX_LOGISTICS_FEE_MINOR_UNITS) return { issue: { key: 'logistics.error.feeTooLarge' }, ok: false };
  return { minorUnits, ok: true };
}

// The Manila instant for a `datetime-local` value, or null when it is not a
// real wall-clock time (for example 31 February). Also used by the order
// page's Schedule and Reschedule dialogs (#42 Task 14).
export function manilaInstant(value: string): string | null {
  const iso = manilaDateTimeLocalToIso(value);
  if (iso === null) return null;
  const time = Date.parse(iso);
  if (Number.isNaN(time) || toManilaDateTimeLocal(new Date(time)) !== value) return null;
  return iso;
}

// Spec §4.3 for a typed address, field by field, so each error shows on its field.
function addressIssues(address: LogisticsAddressFormValues): Partial<Record<LogisticsAddressField, LogisticsFieldIssue>> {
  const issues: Partial<Record<LogisticsAddressField, LogisticsFieldIssue>> = {};
  for (const { field, required } of LOGISTICS_ADDRESS_FIELDS) {
    const length = codePointLength(address[field].trim());
    if (required && length === 0) {
      issues[field] = { key: `logistics.error.addressRequired.${field}` };
    } else if (length > LOGISTICS_ADDRESS_LIMITS[field]) {
      issues[field] = { key: 'logistics.error.addressTooLong', max: LOGISTICS_ADDRESS_LIMITS[field] };
    }
  }
  return issues;
}

// The leg blocks' client rules, keyed by form path (for example
// `collection.address.city`). Only the blocks in use are checked; a return
// that uses the collection address checks no address of its own.
// Customer and the two choices are checked by the dialog's own rules.
export function validateLaundryLogisticsFields(values: CreateLaundryOrderFormValues): Record<string, LogisticsFieldIssue> {
  const issues: Record<string, LogisticsFieldIssue> = {};
  const sharedAddress = returnUsesCollectionAddress(values);
  for (const block of activeLegBlocks(values)) {
    const leg = values[block];
    if (!(block === 'returnDelivery' && sharedAddress)) {
      if (leg.addressSource === 'saved') {
        if (leg.propertyId === '') issues[`${block}.propertyId`] = { key: 'logistics.error.propertyRequired' };
      } else {
        for (const [field, issue] of Object.entries(addressIssues(leg.address))) {
          issues[`${block}.address.${field}`] = issue;
        }
      }
    }
    const fee = parseLogisticsFee(leg.fee);
    if (!fee.ok) issues[`${block}.fee`] = fee.issue;
    if (leg.scheduledAt !== '' && manilaInstant(leg.scheduledAt) === null) {
      issues[`${block}.scheduledAt`] = { key: 'logistics.error.timeInvalid' };
    }
  }
  return issues;
}

function addressInput(address: LogisticsAddressFormValues): LaundryLogisticsAddressInput {
  const input: LaundryLogisticsAddressInput = {
    addressLabel: address.addressLabel.trim(),
    addressLine1: address.addressLine1.trim(),
    city: address.city.trim(),
    postalCode: address.postalCode.trim(),
    region: address.region.trim(),
  };
  const addressLine2 = address.addressLine2.trim();
  if (addressLine2 !== '') input.addressLine2 = addressLine2;
  const accessNotes = address.accessNotes.trim();
  if (accessNotes !== '') input.accessNotes = accessNotes;
  return input;
}

function legInput(leg: LogisticsLegFormValues, addressFrom: LogisticsLegFormValues, canAssignStaff: boolean): LaundryLogisticsLegInput {
  const fee = parseLogisticsFee(leg.fee);
  if (!fee.ok) throw new Error(`Invalid logistics fee: ${leg.fee}`);
  const input: LaundryLogisticsLegInput = { feeMinorUnits: fee.minorUnits };
  // Spec §4.13: a saved address is sent as `propertyId`, so the server copies it.
  if (addressFrom.addressSource === 'saved') {
    input.propertyId = addressFrom.propertyId;
  } else {
    input.address = addressInput(addressFrom.address);
  }
  // Review Focus 3: Manila wall time, sent as an instant with +08:00.
  const scheduledAt = leg.scheduledAt === '' ? null : manilaInstant(leg.scheduledAt);
  if (scheduledAt !== null) input.scheduledAt = scheduledAt;
  if (canAssignStaff && leg.assignedStaffId !== '') input.assignedStaffId = leg.assignedStaffId;
  return input;
}

// The `receiveLaundryOrder` input for valid form values: exactly the legs the
// intake method and fulfillment require, and nothing from a hidden block.
// `canAssignStaff: false` (a CUSTOMER_SUPPORT intake, whose staff picker is
// hidden) never sends staff, which the server would refuse (spec §4.9).
export function buildReceiveLaundryOrderInput(
  values: CreateLaundryOrderFormValues,
  options: { canAssignStaff?: boolean } = {},
): ReceiveLaundryOrderInput {
  const canAssignStaff = options.canAssignStaff ?? true;
  const input: ReceiveLaundryOrderInput = {
    customerId: values.customerId,
    fulfillmentType: values.fulfillmentType,
    intakeMethod: values.intakeMethod,
  };
  const blocks = activeLegBlocks(values);
  if (blocks.includes('collection')) {
    input.collection = legInput(values.collection, values.collection, canAssignStaff);
  }
  if (blocks.includes('returnDelivery')) {
    const addressFrom = returnUsesCollectionAddress(values) ? values.collection : values.returnDelivery;
    input.returnDelivery = legInput(values.returnDelivery, addressFrom, canAssignStaff);
  }
  return input;
}

const LEG_FIELD_TO_FORM: Readonly<Record<string, string>> = {
  assignedStaffId: 'assignedStaffId',
  propertyId: 'propertyId',
  feeMinorUnits: 'fee',
  scheduledAt: 'scheduledAt',
  ...Object.fromEntries(LOGISTICS_ADDRESS_FIELDS.map(({ field }) => [`address.${field}`, `address.${field}`])),
};

const TOP_LEVEL_FIELDS: readonly string[] = ['customerId', 'intakeMethod', 'fulfillmentType'];

function legFields(block: LogisticsLegBlock, fee: string): string[] {
  return [
    `${block}.propertyId`,
    ...LOGISTICS_ADDRESS_FIELDS.map(({ field }) => `${block}.address.${field}`),
    `${block}.${fee}`,
    `${block}.scheduledAt`,
    `${block}.assignedStaffId`,
  ];
}

// Every field a ValidationPipe message can name on `receiveLaundryOrder`.
// Nest prefixes a nested property with its parents' path
// (`collection.address.city must be …`).
export const RECEIVE_LAUNDRY_ORDER_SERVER_FIELDS: readonly string[] = [
  ...TOP_LEVEL_FIELDS,
  ...legFields('collection', 'feeMinorUnits'),
  ...legFields('returnDelivery', 'feeMinorUnits'),
];

// The form's fields in the order the dialog shows them, so a server error
// focuses the first one on screen.
export const CREATE_LAUNDRY_ORDER_FORM_FIELDS: readonly string[] = [
  'customerId',
  'intakeMethod',
  ...legFields('collection', 'fee'),
  'fulfillmentType',
  ...legFields('returnDelivery', 'fee'),
];

// The form field that shows a server error naming `field`, or undefined when
// the form has none. A return that uses the collection address shows its
// address errors on the collection's address fields, where it was entered.
export function formFieldForServerField(field: string, values: CreateLaundryOrderFormValues): string | undefined {
  if (TOP_LEVEL_FIELDS.includes(field)) return field;
  const dot = field.indexOf('.');
  if (dot === -1) return undefined;
  const block = field.slice(0, dot);
  const rest = field.slice(dot + 1);
  if (block !== 'collection' && block !== 'returnDelivery') return undefined;
  const formRest = LEG_FIELD_TO_FORM[rest];
  if (formRest === undefined) return undefined;
  const addressField = rest === 'propertyId' || rest.startsWith('address.');
  const target = block === 'returnDelivery' && addressField && returnUsesCollectionAddress(values) ? 'collection' : block;
  return `${target}.${formRest}`;
}
