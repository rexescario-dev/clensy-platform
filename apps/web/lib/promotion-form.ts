import {
  basisPointsToPercentText,
  formatWeightGrams,
  percentTextToBasisPoints,
  type PromotionDiscountType,
} from '@clensy/web';
import { toEditableAmount } from './format-price';
import { MAX_MINOR_UNITS, parsePaymentAmount } from './invoice-payments';
import { parseWeightEntry } from './laundry-weight-entries';
import { manilaDateTimeLocalToIso, toManilaDateTimeLocal } from './manila-time';

// The promotion form (#40 spec §4.1, §4.3, §4.12). Every field is text, as
// typed. Dates are `datetime-local` values in Asia/Manila, whatever the
// browser's time zone, and are sent as `…+08:00` instants. The server
// re-validates everything; these checks only spare a round trip.

export interface PromotionFormValues {
  code: string;
  discountType: PromotionDiscountType;
  discountValue: string;
  endsAt: string;
  minOrderAmount: string;
  minWeight: string;
  name: string;
  perCustomerLimit: string;
  serviceId: string;
  startsAt: string;
  usageLimit: string;
}

export type PromotionFormField = keyof PromotionFormValues;

// Message keys in the `promotions` namespace, by field.
export type PromotionFormErrors = Partial<Record<PromotionFormField, string>>;

// The editable fields with their parsed values; the create input, and the
// source of an update's changed fields.
export interface PromotionInputFields {
  code: string | null;
  discountType: PromotionDiscountType;
  discountValue: number;
  endsAt: string | null;
  minOrderAmountMinorUnits: number | null;
  minWeightGrams: number | null;
  name: string;
  perCustomerLimit: number | null;
  serviceId: string | null;
  startsAt: string;
  usageLimit: number | null;
}

export type ParsedPromotionForm = { errors: PromotionFormErrors; ok: false } | { input: PromotionInputFields; ok: true };

// What the form reads from a stored promotion.
export interface PromotionFormSource {
  code: string | null;
  discountType: PromotionDiscountType;
  discountValue: number;
  endsAt: unknown;
  minOrderAmountMinorUnits: number | null;
  minWeightGrams: number | null;
  name: string;
  perCustomerLimit: number | null;
  serviceId: string | null;
  startsAt: unknown;
  usageLimit: number | null;
}

const NAME_MAX_LENGTH = 100;
const CODE = /^[A-Z0-9_-]{3,32}$/;
const WHOLE = /^\d+$/;
// More digits than the largest int4 has can never be in range.
const MAX_LIMIT_DIGITS = String(MAX_MINOR_UNITS).length;

const FIELDS: readonly (keyof PromotionInputFields)[] = [
  'code',
  'discountType',
  'discountValue',
  'endsAt',
  'minOrderAmountMinorUnits',
  'minWeightGrams',
  'name',
  'perCustomerLimit',
  'serviceId',
  'startsAt',
  'usageLimit',
];

// Only the fields whose value differs (spec §4.3: an update takes any
// subset). A cleared optional field is `null`, which removes the condition.
export function changedPromotionFields(
  before: PromotionInputFields,
  after: PromotionInputFields,
): Partial<PromotionInputFields> {
  const changed: Partial<Record<keyof PromotionInputFields, unknown>> = {};
  for (const field of FIELDS) {
    if (before[field] !== after[field]) changed[field] = after[field];
  }
  return changed as Partial<PromotionInputFields>;
}

export function emptyPromotionForm(): PromotionFormValues {
  return {
    serviceId: '',
    code: '',
    discountType: 'PERCENTAGE',
    discountValue: '',
    endsAt: '',
    minOrderAmount: '',
    minWeight: '',
    name: '',
    perCustomerLimit: '',
    startsAt: '',
    usageLimit: '',
  };
}

export function parsePromotionForm(values: PromotionFormValues): ParsedPromotionForm {
  const errors: PromotionFormErrors = {};
  const name = values.name.trim();
  const nameLength = [...name].length;
  if (nameLength < 1 || nameLength > NAME_MAX_LENGTH) errors.name = 'form.error.name';

  const codeText = values.code.trim().toUpperCase();
  if (codeText !== '' && !CODE.test(codeText)) errors.code = 'form.error.code';

  const discountValue = parseDiscountValue(values.discountType, values.discountValue);
  if (discountValue === null) {
    errors.discountValue =
      values.discountType === 'PERCENTAGE' ? 'form.error.discountValuePercent' : 'form.error.discountValueFixed';
  }

  const startsAt = manilaDateTimeLocalToIso(values.startsAt);
  if (startsAt === null) errors.startsAt = 'form.error.startsAt';
  const endsAt = values.endsAt === '' ? null : manilaDateTimeLocalToIso(values.endsAt);
  if (values.endsAt !== '' && endsAt === null) errors.endsAt = 'form.error.endsAtFormat';
  // Both are Manila wall-clock values of one fixed offset, so the text
  // order is the time order.
  else if (endsAt !== null && startsAt !== null && values.endsAt <= values.startsAt) errors.endsAt = 'form.error.endsAt';

  const minOrderAmount = optional(values.minOrderAmount, parseAmount);
  if (minOrderAmount === undefined) errors.minOrderAmount = 'form.error.minOrderAmount';
  const minWeight = optional(values.minWeight, parseWeight);
  if (minWeight === undefined) errors.minWeight = 'form.error.minWeight';
  const usageLimit = optional(values.usageLimit, parseLimit);
  if (usageLimit === undefined) errors.usageLimit = 'form.error.limit';
  const perCustomerLimit = optional(values.perCustomerLimit, parseLimit);
  if (perCustomerLimit === undefined) errors.perCustomerLimit = 'form.error.limit';

  if (
    Object.keys(errors).length > 0 ||
    discountValue === null ||
    startsAt === null ||
    minOrderAmount === undefined ||
    minWeight === undefined ||
    usageLimit === undefined ||
    perCustomerLimit === undefined
  ) {
    return { errors, ok: false };
  }
  return {
    input: {
      serviceId: values.serviceId === '' ? null : values.serviceId,
      code: codeText === '' ? null : codeText,
      discountType: values.discountType,
      discountValue,
      endsAt,
      minOrderAmountMinorUnits: minOrderAmount,
      minWeightGrams: minWeight,
      name,
      perCustomerLimit,
      startsAt,
      usageLimit,
    },
    ok: true,
  };
}

export function promotionFormFromPromotion(promotion: PromotionFormSource): PromotionFormValues {
  return {
    serviceId: promotion.serviceId ?? '',
    code: promotion.code ?? '',
    discountType: promotion.discountType,
    discountValue:
      promotion.discountType === 'PERCENTAGE'
        ? basisPointsToPercentText(promotion.discountValue)
        : toEditableAmount(promotion.discountValue),
    endsAt: promotion.endsAt ? toManilaDateTimeLocal(promotion.endsAt as string) : '',
    minOrderAmount: promotion.minOrderAmountMinorUnits === null ? '' : toEditableAmount(promotion.minOrderAmountMinorUnits),
    minWeight: promotion.minWeightGrams === null ? '' : formatWeightGrams(promotion.minWeightGrams).replace(' kg', ''),
    name: promotion.name,
    perCustomerLimit: promotion.perCustomerLimit === null ? '' : String(promotion.perCustomerLimit),
    startsAt: toManilaDateTimeLocal(promotion.startsAt as string),
    usageLimit: promotion.usageLimit === null ? '' : String(promotion.usageLimit),
  };
}

// Blank is `null` (no condition); invalid is `undefined`.
function optional(text: string, parse: (text: string) => number | null): number | null | undefined {
  if (text.trim() === '') return null;
  return parse(text) ?? undefined;
}

// `null` for an invalid amount; minor units 1–MAX_MINOR_UNITS.
function parseAmount(text: string): number | null {
  const parsed = parsePaymentAmount(text, MAX_MINOR_UNITS);
  return parsed.ok ? parsed.minorUnits : null;
}

function parseDiscountValue(type: PromotionDiscountType, text: string): number | null {
  return type === 'PERCENTAGE' ? percentTextToBasisPoints(text) : parseAmount(text);
}

// A whole number 1–2,147,483,647.
function parseLimit(text: string): number | null {
  const trimmed = text.trim();
  if (!WHOLE.test(trimmed)) return null;
  const digits = trimmed.replace(/^0+/, '');
  if (digits === '' || digits.length > MAX_LIMIT_DIGITS) return null;
  const value = Number.parseInt(digits, 10);
  return value <= MAX_MINOR_UNITS ? value : null;
}

function parseWeight(text: string): number | null {
  const parsed = parseWeightEntry(text.trim());
  return parsed.ok ? parsed.grams : null;
}
