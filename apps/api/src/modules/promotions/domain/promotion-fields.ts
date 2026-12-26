import { Promotion } from './promotion';
import { PromotionDiscountType } from './promotion-discount-type';
import { BASIS_POINTS } from './promotion-discount';

// Field rules of spec §4.1. Pure: the service maps violations to a 400.
export const PROMOTION_NAME_MAX_LENGTH = 100;
export const PROMOTION_CODE_MIN_LENGTH = 3;
export const PROMOTION_CODE_MAX_LENGTH = 32;
// The apply-by-code input (plan P10): 1-64 characters after trimming, with
// no format check, so an unknown code of any shape is a lookup miss.
export const PROMOTION_APPLY_CODE_MAX_LENGTH = 64;
// Largest int4: the column type and the GraphQL Int.
export const MAX_INT32 = 2_147_483_647;
export const MAX_MINOR_UNITS = MAX_INT32;

const CODE_PATTERN = /^[A-Z0-9_-]+$/i;

export type PromotionFieldName =
  | 'code'
  | 'discountValue'
  | 'endsAt'
  | 'minOrderAmountMinorUnits'
  | 'minWeightGrams'
  | 'name'
  | 'perCustomerLimit'
  | 'startsAt'
  | 'usageLimit';

export interface PromotionFieldViolation {
  field: PromotionFieldName;
  message: string;
}

export interface PromotionFieldsCandidate {
  name: string;
  code?: string | null;
  discountType: PromotionDiscountType;
  discountValue: number;
  startsAt: Date;
  endsAt?: Date | null;
  minOrderAmountMinorUnits?: number | null;
  minWeightGrams?: number | null;
  serviceId?: string | null;
  usageLimit?: number | null;
  perCustomerLimit?: number | null;
}

export type PromotionFields = Pick<
  Promotion,
  | 'code'
  | 'discountType'
  | 'discountValue'
  | 'endsAt'
  | 'minOrderAmountMinorUnits'
  | 'minWeightGrams'
  | 'name'
  | 'perCustomerLimit'
  | 'serviceId'
  | 'startsAt'
  | 'usageLimit'
>;

export type PromotionFieldsResult =
  | { ok: false; violations: PromotionFieldViolation[] }
  | { ok: true; fields: PromotionFields };

// Trim and upper-case. Used for stored codes and for the apply input.
export function normalizePromotionCode(raw: string): string {
  return raw.trim().toUpperCase();
}

const isValidDate = (d: Date): boolean => !Number.isNaN(d.getTime());

export function validatePromotionFields(
  candidate: PromotionFieldsCandidate,
): PromotionFieldsResult {
  const violations: PromotionFieldViolation[] = [];
  const fail = (field: PromotionFieldName, message: string) =>
    violations.push({ field, message });

  const name = candidate.name.trim();
  const nameLength = [...name].length;
  if (nameLength < 1 || nameLength > PROMOTION_NAME_MAX_LENGTH) {
    fail('name', `name must be 1-${PROMOTION_NAME_MAX_LENGTH} characters`);
  }

  let code: string | null = null;
  if (candidate.code !== null && candidate.code !== undefined) {
    const trimmed = candidate.code.trim();
    const length = [...trimmed].length;
    // Test the trimmed text before upper-casing: 'ß' must not become 'SS'.
    if (
      length < PROMOTION_CODE_MIN_LENGTH ||
      length > PROMOTION_CODE_MAX_LENGTH ||
      !CODE_PATTERN.test(trimmed)
    ) {
      fail(
        'code',
        `code must be ${PROMOTION_CODE_MIN_LENGTH}-${PROMOTION_CODE_MAX_LENGTH} characters from A-Z, 0-9, - and _`,
      );
    } else {
      code = normalizePromotionCode(trimmed);
    }
  }

  const value = candidate.discountValue;
  const maxValue =
    candidate.discountType === PromotionDiscountType.PERCENTAGE
      ? BASIS_POINTS
      : MAX_MINOR_UNITS;
  if (!Number.isInteger(value) || value < 1 || value > maxValue) {
    fail(
      'discountValue',
      `discountValue must be an integer from 1 to ${maxValue}`,
    );
  }

  const startsAtOk = isValidDate(candidate.startsAt);
  if (!startsAtOk) fail('startsAt', 'startsAt must be a valid instant');
  const endsAt = candidate.endsAt ?? null;
  if (endsAt !== null) {
    if (!isValidDate(endsAt)) {
      fail('endsAt', 'endsAt must be a valid instant');
    } else if (startsAtOk && endsAt.getTime() <= candidate.startsAt.getTime()) {
      fail('endsAt', 'endsAt must be later than startsAt');
    }
  }

  const optionalInt = (
    field: PromotionFieldName,
    raw: number | null | undefined,
    max: number,
  ): number | null => {
    if (raw === null || raw === undefined) return null;
    if (!Number.isInteger(raw) || raw < 1 || raw > max) {
      fail(field, `${field} must be an integer from 1 to ${max}`);
    }
    return raw;
  };

  const minOrderAmountMinorUnits = optionalInt(
    'minOrderAmountMinorUnits',
    candidate.minOrderAmountMinorUnits,
    MAX_MINOR_UNITS,
  );
  const minWeightGrams = optionalInt(
    'minWeightGrams',
    candidate.minWeightGrams,
    MAX_INT32,
  );
  const usageLimit = optionalInt('usageLimit', candidate.usageLimit, MAX_INT32);
  const perCustomerLimit = optionalInt(
    'perCustomerLimit',
    candidate.perCustomerLimit,
    MAX_INT32,
  );

  if (violations.length > 0) return { ok: false, violations };
  return {
    ok: true,
    fields: {
      serviceId: candidate.serviceId ?? null,
      code,
      discountType: candidate.discountType,
      discountValue: value,
      endsAt,
      minOrderAmountMinorUnits,
      minWeightGrams,
      name,
      perCustomerLimit,
      startsAt: candidate.startsAt,
      usageLimit,
    },
  };
}
