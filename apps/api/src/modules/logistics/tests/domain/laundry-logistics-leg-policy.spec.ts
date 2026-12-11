import { BadRequestException } from '@nestjs/common';
import { LaundryLogisticsStatus as S } from '../../domain/laundry-logistics-status';
import {
  LaundryLogisticsLegPolicy,
  type LegVerb,
} from '../../domain/laundry-logistics-leg-policy';

// Spec §4.4 / plan decision f: verb -> { from -> to }.
const EXPECTED: Record<LegVerb, Partial<Record<S, S>>> = {
  'assign staff': {
    [S.UNSCHEDULED]: S.UNSCHEDULED,
    [S.SCHEDULED]: S.SCHEDULED,
    [S.EN_ROUTE]: S.EN_ROUTE,
    [S.FAILED]: S.FAILED,
  },
  cancel: {
    [S.UNSCHEDULED]: S.CANCELLED,
    [S.SCHEDULED]: S.CANCELLED,
    [S.EN_ROUTE]: S.CANCELLED,
    [S.FAILED]: S.CANCELLED,
  },
  complete: { [S.EN_ROUTE]: S.COMPLETED },
  fail: { [S.SCHEDULED]: S.FAILED, [S.EN_ROUTE]: S.FAILED },
  schedule: {
    [S.UNSCHEDULED]: S.SCHEDULED,
    [S.SCHEDULED]: S.SCHEDULED,
    [S.FAILED]: S.SCHEDULED,
  },
  start: { [S.SCHEDULED]: S.EN_ROUTE },
};

const STATUSES = Object.values(S);
const VERBS = Object.keys(EXPECTED) as LegVerb[];

describe('LaundryLogisticsLegPolicy', () => {
  const policy = new LaundryLogisticsLegPolicy();

  describe.each(VERBS)('%s', (verb) => {
    it.each(STATUSES)('from %s', (from) => {
      const target = EXPECTED[verb][from];
      if (target) {
        expect(policy.assert(verb, from)).toBe(target);
      } else {
        expect(() => policy.assert(verb, from)).toThrow(BadRequestException);
        expect(() => policy.assert(verb, from)).toThrow(
          `Laundry logistics leg cannot ${verb} from ${from}`,
        );
      }
    });
  });

  it('has the six statuses and six verbs', () => {
    expect(STATUSES).toHaveLength(6);
    expect(VERBS).toHaveLength(6);
  });

  it('names the refused pair in the message', () => {
    expect(() => policy.assert('start', S.FAILED)).toThrow(
      'Laundry logistics leg cannot start from FAILED',
    );
    expect(() => policy.assert('complete', S.SCHEDULED)).toThrow(
      'Laundry logistics leg cannot complete from SCHEDULED',
    );
  });

  it('refuses schedule from EN_ROUTE (no EN_ROUTE -> SCHEDULED edge)', () => {
    expect(() => policy.assert('schedule', S.EN_ROUTE)).toThrow(
      BadRequestException,
    );
  });

  it.each([S.COMPLETED, S.CANCELLED])('%s refuses every verb', (from) => {
    for (const verb of VERBS) {
      expect(() => policy.assert(verb, from)).toThrow(BadRequestException);
    }
  });
});
