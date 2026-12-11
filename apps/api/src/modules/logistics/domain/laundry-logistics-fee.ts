// Leg fee rules (spec §4.2): an integer in minor units, 0 <= fee <= int4 max.
export const MAX_FEE_MINOR_UNITS = 2_147_483_647;

// Same shape as #222's format-pesos (plan decision g): no thousands separator.
export function formatPesos(minor: number): string {
  return `₱${Math.trunc(minor / 100)}.${String(minor % 100).padStart(2, '0')}`;
}

export function isValidFee(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= MAX_FEE_MINOR_UNITS;
}
