import {
  REASON_MAX_LENGTH,
  normalizeLegReason,
} from '../../domain/laundry-logistics-reason';

describe('normalizeLegReason', () => {
  it('trims', () => {
    expect(normalizeLegReason('  Gate closed  ')).toEqual({
      ok: true,
      reason: 'Gate closed',
    });
  });
  it('rejects blank', () => {
    expect(normalizeLegReason('   ')).toEqual({ ok: false, error: 'empty' });
  });
  it('limit is 500', () => {
    expect(REASON_MAX_LENGTH).toBe(500);
    expect(normalizeLegReason('a'.repeat(500)).ok).toBe(true);
    expect(normalizeLegReason('a'.repeat(501))).toEqual({
      ok: false,
      error: 'tooLong',
    });
  });
  it('counts code points', () => {
    expect(normalizeLegReason('😀'.repeat(500)).ok).toBe(true);
    expect(normalizeLegReason('😀'.repeat(501))).toEqual({
      ok: false,
      error: 'tooLong',
    });
  });
});
