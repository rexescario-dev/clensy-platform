// Leg failure / cancellation reason (spec §4.5): trimmed, 1-500 code points.
export const REASON_MAX_LENGTH = 500;

export type LegReasonResult =
  { ok: false; error: 'empty' | 'tooLong' } | { ok: true; reason: string };

export function normalizeLegReason(raw: string): LegReasonResult {
  const reason = raw.trim();
  if (reason.length === 0) return { ok: false, error: 'empty' };
  if ([...reason].length > REASON_MAX_LENGTH) {
    return { ok: false, error: 'tooLong' };
  }
  return { ok: true, reason };
}
