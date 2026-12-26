// Percent text ↔ basis points (#40 spec §4.1, §4.12; plan P13). Staff enter
// a percent with up to two decimals, 0.01–100; the API takes basis points
// 1–10,000. String arithmetic only: no float ever holds the value.

const PERCENT = /^(\d{1,3})(?:\.(\d{1,2}))?$/;
const MAX_BASIS_POINTS = 10000;

// 1250 → '12.5', 1 → '0.01', 10000 → '100'. Trailing zeros are dropped.
export function basisPointsToPercentText(basisPoints: number): string {
  const whole = Math.trunc(basisPoints / 100);
  const fraction = String(basisPoints % 100).padStart(2, '0').replace(/0+$/, '');
  return fraction === '' ? String(whole) : `${whole}.${fraction}`;
}

// '12.5' → 1250; null for anything that is not 0.01–100 with at most two
// decimals.
export function percentTextToBasisPoints(text: string): number | null {
  const match = PERCENT.exec(text.trim());
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  const basisPoints = Number.parseInt(`${whole}${fraction.padEnd(2, '0')}`, 10);
  return basisPoints >= 1 && basisPoints <= MAX_BASIS_POINTS ? basisPoints : null;
}
