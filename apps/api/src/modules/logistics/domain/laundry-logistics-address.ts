// Address snapshot rules (spec §4.3). Pure: no framework, no persistence.
// Values are trimmed, then measured in Unicode code points (plan decision p).

export interface LaundryLogisticsAddressSnapshot {
  addressLabel: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  region: string;
  postalCode: string;
  accessNotes: string | null;
}

export interface RawAddress {
  addressLabel: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  region: string;
  postalCode: string;
  accessNotes?: string | null;
}

export const ADDRESS_LIMITS: Readonly<
  Record<keyof LaundryLogisticsAddressSnapshot, number>
> = {
  accessNotes: 1000,
  addressLabel: 100,
  addressLine1: 200,
  addressLine2: 200,
  city: 100,
  postalCode: 20,
  region: 100,
};

export type AddressNormalizeResult =
  | {
      ok: false;
      field: keyof LaundryLogisticsAddressSnapshot;
      rule: 'required' | 'tooLong';
    }
  | { ok: true; address: LaundryLogisticsAddressSnapshot };

// §4.3 table order; the first failing field is reported.
const FIELDS: ReadonlyArray<{
  field: keyof LaundryLogisticsAddressSnapshot;
  required: boolean;
}> = [
  { field: 'addressLabel', required: true },
  { field: 'addressLine1', required: true },
  { field: 'addressLine2', required: false },
  { field: 'city', required: true },
  { field: 'region', required: true },
  { field: 'postalCode', required: true },
  { field: 'accessNotes', required: false },
];

export function normalizeAddressSnapshot(
  raw: RawAddress,
): AddressNormalizeResult {
  const out: Record<string, string | null> = {};
  for (const { field, required } of FIELDS) {
    const value = (raw[field] ?? '').trim();
    if (value.length === 0) {
      if (required) return { ok: false, field, rule: 'required' };
      out[field] = null;
      continue;
    }
    if ([...value].length > ADDRESS_LIMITS[field]) {
      return { ok: false, field, rule: 'tooLong' };
    }
    out[field] = value;
  }
  return {
    ok: true,
    address: out as unknown as LaundryLogisticsAddressSnapshot,
  };
}
