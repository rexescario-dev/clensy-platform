import { PromotionStatus } from '../../domain/promotion-status';
import {
  PromotionDerivedState,
  derivePromotionState,
} from '../../domain/promotion-derived-state';

const STARTS = new Date('2026-06-01T00:00:00.000Z');
const ENDS = new Date('2026-06-30T00:00:00.000Z');
const MID = new Date('2026-06-15T00:00:00.000Z');

const base = {
  endsAt: ENDS as Date | null,
  redemptionCount: 0,
  startsAt: STARTS,
  status: PromotionStatus.ACTIVE,
  usageLimit: null as number | null,
};

describe('derivePromotionState (spec §4.1)', () => {
  it('Inactive', () => {
    expect(
      derivePromotionState({ ...base, status: PromotionStatus.INACTIVE }, MID),
    ).toBe(PromotionDerivedState.INACTIVE);
  });

  it('Scheduled before startsAt; Running exactly at startsAt', () => {
    expect(derivePromotionState(base, new Date(STARTS.getTime() - 1))).toBe(
      PromotionDerivedState.SCHEDULED,
    );
    expect(derivePromotionState(base, STARTS)).toBe(
      PromotionDerivedState.RUNNING,
    );
  });

  it('Running 1 ms before endsAt; Ended exactly at endsAt', () => {
    expect(derivePromotionState(base, new Date(ENDS.getTime() - 1))).toBe(
      PromotionDerivedState.RUNNING,
    );
    expect(derivePromotionState(base, ENDS)).toBe(PromotionDerivedState.ENDED);
  });

  it('open-ended promotions never end', () => {
    expect(
      derivePromotionState({ ...base, endsAt: null }, new Date('2099-01-01')),
    ).toBe(PromotionDerivedState.RUNNING);
  });

  it('Used up at the limit and above; Running one below', () => {
    const limited = { ...base, usageLimit: 5 };
    expect(derivePromotionState({ ...limited, redemptionCount: 4 }, MID)).toBe(
      PromotionDerivedState.RUNNING,
    );
    expect(derivePromotionState({ ...limited, redemptionCount: 5 }, MID)).toBe(
      PromotionDerivedState.USED_UP,
    );
    expect(derivePromotionState({ ...limited, redemptionCount: 9 }, MID)).toBe(
      PromotionDerivedState.USED_UP,
    );
  });

  it('a null limit is never used up', () => {
    expect(derivePromotionState({ ...base, redemptionCount: 1000 }, MID)).toBe(
      PromotionDerivedState.RUNNING,
    );
  });

  describe('precedence', () => {
    it('inactive beats ended', () => {
      expect(
        derivePromotionState(
          { ...base, status: PromotionStatus.INACTIVE },
          new Date('2027-01-01'),
        ),
      ).toBe(PromotionDerivedState.INACTIVE);
    });

    it('inactive beats scheduled', () => {
      expect(
        derivePromotionState(
          { ...base, status: PromotionStatus.INACTIVE },
          new Date('2026-01-01'),
        ),
      ).toBe(PromotionDerivedState.INACTIVE);
    });

    it('ended beats used up', () => {
      expect(
        derivePromotionState(
          { ...base, usageLimit: 1, redemptionCount: 1 },
          new Date('2027-01-01'),
        ),
      ).toBe(PromotionDerivedState.ENDED);
    });

    it('scheduled beats used up', () => {
      expect(
        derivePromotionState(
          { ...base, usageLimit: 1, redemptionCount: 1 },
          new Date('2026-01-01'),
        ),
      ).toBe(PromotionDerivedState.SCHEDULED);
    });
  });
});
