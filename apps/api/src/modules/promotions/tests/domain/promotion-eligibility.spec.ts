import { Promotion } from '../../domain/promotion';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import { PromotionStatus } from '../../domain/promotion-status';
import {
  EligibilityContext,
  EligibilityResult,
  checkPromotionEligibility,
} from '../../domain/promotion-eligibility';
import { PromotionRefusalReason } from '../../domain/promotion-refusal-reasons';

const NOW = new Date('2026-12-26T00:00:00.000Z');
const ms = (d: Date, delta: number) => new Date(d.getTime() + delta);

const promo = (over: Partial<Promotion> = {}): Promotion => ({
  id: 'p1',
  serviceId: null,
  tenantId: 't1',
  code: null,
  createdAt: NOW,
  discountType: PromotionDiscountType.PERCENTAGE,
  discountValue: 1000,
  endsAt: null,
  minOrderAmountMinorUnits: null,
  minWeightGrams: null,
  name: 'Promo',
  perCustomerLimit: null,
  redemptionCount: 0,
  startsAt: ms(NOW, -1000),
  status: PromotionStatus.ACTIVE,
  updatedAt: NOW,
  usageLimit: null,
  ...over,
});

const ctx = (
  over: Partial<EligibilityContext> = {},
  p: Partial<Promotion> | null = {},
  order: Partial<NonNullable<EligibilityContext['order']>> = {},
): EligibilityContext => ({
  applyTime: NOW,
  customerUseCount: 0,
  mode: 'SELECTION',
  order: {
    baseServiceId: 's1',
    customerId: 'c1',
    hasActiveInvoice: false,
    hasInEffectPromotion: false,
    orderBillable: true,
    totalMinorUnits: 10000,
    weightGrams: 5000,
    ...order,
  },
  promotion: p === null ? null : promo(p),
  ...over,
});

const refused = (r: EligibilityResult) => (r.ok ? 'OK' : r.outcome);
const run = (...a: Parameters<typeof ctx>) =>
  refused(checkPromotionEligibility(ctx(...a)));

describe('checkPromotionEligibility (spec §4.6)', () => {
  it('passes with the computed discount', () => {
    expect(checkPromotionEligibility(ctx())).toEqual({
      ok: true,
      discountMinorUnits: 1000,
    });
  });

  describe('R1 each rule', () => {
    it('1 order not found', () => {
      expect(run({ order: null })).toBe('NOT_FOUND');
    });
    it('2 unknown code / unknown selection', () => {
      expect(run({ mode: 'CODE' }, null)).toBe(
        PromotionRefusalReason.PROMOTION_CODE_UNKNOWN,
      );
      expect(run({ mode: 'SELECTION' }, null)).toBe('NOT_FOUND');
    });
    it('3 code-gated by selection only', () => {
      expect(run({}, { code: 'X' })).toBe(
        PromotionRefusalReason.PROMOTION_CODE_REQUIRED,
      );
      expect(run({ mode: 'CODE' }, { code: 'X' })).toBe('OK');
    });
    it('4 not billable', () => {
      expect(run({}, {}, { orderBillable: false })).toBe(
        PromotionRefusalReason.ORDER_NOT_BILLABLE,
      );
    });
    it('5 active invoice', () => {
      expect(run({}, {}, { hasActiveInvoice: true })).toBe(
        PromotionRefusalReason.ORDER_HAS_ACTIVE_INVOICE,
      );
    });
    it('6 order already has promotion', () => {
      expect(run({}, {}, { hasInEffectPromotion: true })).toBe(
        PromotionRefusalReason.ORDER_HAS_PROMOTION,
      );
    });
    it('7 inactive', () => {
      expect(run({}, { status: PromotionStatus.INACTIVE })).toBe(
        PromotionRefusalReason.PROMOTION_INACTIVE,
      );
    });
    it('8 not started', () => {
      expect(run({}, { startsAt: ms(NOW, 1) })).toBe(
        PromotionRefusalReason.PROMOTION_NOT_STARTED,
      );
    });
    it('9 ended', () => {
      expect(run({}, { endsAt: NOW })).toBe(
        PromotionRefusalReason.PROMOTION_ENDED,
      );
    });
    it('10 minimum amount', () => {
      expect(run({}, { minOrderAmountMinorUnits: 10001 })).toBe(
        PromotionRefusalReason.PROMOTION_MINIMUM_NOT_MET,
      );
    });
    it('11 minimum weight', () => {
      expect(run({}, { minWeightGrams: 5001 })).toBe(
        PromotionRefusalReason.PROMOTION_MINIMUM_WEIGHT_NOT_MET,
      );
    });
    it('12 service mismatch', () => {
      expect(run({}, { serviceId: 's2' })).toBe(
        PromotionRefusalReason.PROMOTION_SERVICE_MISMATCH,
      );
    });
    it('13 zero discount', () => {
      expect(run({}, { discountValue: 4000 }, { totalMinorUnits: 1 })).toBe(
        PromotionRefusalReason.PROMOTION_NO_DISCOUNT,
      );
      expect(
        run(
          {},
          {
            discountType: PromotionDiscountType.FIXED_AMOUNT,
            discountValue: 500,
          },
          { totalMinorUnits: 0 },
        ),
      ).toBe(PromotionRefusalReason.PROMOTION_NO_DISCOUNT);
    });
    it('14 usage limit', () => {
      expect(run({}, { usageLimit: 3, redemptionCount: 3 })).toBe(
        PromotionRefusalReason.PROMOTION_USAGE_LIMIT_REACHED,
      );
    });
    it('15 customer limit', () => {
      expect(run({ customerUseCount: 2 }, { perCustomerLimit: 2 })).toBe(
        PromotionRefusalReason.PROMOTION_CUSTOMER_LIMIT_REACHED,
      );
    });
  });

  describe('R2 time boundaries', () => {
    it('startsAt is inclusive', () => {
      expect(run({}, { startsAt: NOW })).toBe('OK');
      expect(run({}, { startsAt: ms(NOW, 1) })).toBe(
        PromotionRefusalReason.PROMOTION_NOT_STARTED,
      );
    });
    it('endsAt is exclusive', () => {
      expect(run({}, { endsAt: NOW })).toBe(
        PromotionRefusalReason.PROMOTION_ENDED,
      );
      expect(run({}, { endsAt: ms(NOW, 1) })).toBe('OK');
    });
  });

  describe('R3 thresholds', () => {
    it('minimum amount inclusive', () => {
      expect(run({}, { minOrderAmountMinorUnits: 10000 })).toBe('OK');
      expect(run({}, { minOrderAmountMinorUnits: 10001 })).not.toBe('OK');
    });
    it('minimum weight inclusive', () => {
      expect(run({}, { minWeightGrams: 5000 })).toBe('OK');
      expect(run({}, { minWeightGrams: 5001 })).not.toBe('OK');
    });
    it('service match, mismatch; add-ons are not in the context', () => {
      expect(run({}, { serviceId: 's1' })).toBe('OK');
      expect(run({}, { serviceId: 's2' })).toBe(
        PromotionRefusalReason.PROMOTION_SERVICE_MISMATCH,
      );
    });
    it('usage limit one below and at', () => {
      expect(run({}, { usageLimit: 3, redemptionCount: 2 })).toBe('OK');
      expect(run({}, { usageLimit: 3, redemptionCount: 3 })).not.toBe('OK');
    });
    it('customer limit one below and at', () => {
      expect(run({ customerUseCount: 1 }, { perCustomerLimit: 2 })).toBe('OK');
      expect(run({ customerUseCount: 2 }, { perCustomerLimit: 2 })).not.toBe(
        'OK',
      );
    });
  });

  describe('R4 order', () => {
    it('first failing rule decides', () => {
      expect(
        run(
          { customerUseCount: 9 },
          {
            perCustomerLimit: 1,
            redemptionCount: 1,
            status: PromotionStatus.INACTIVE,
            usageLimit: 1,
          },
          { orderBillable: false, hasActiveInvoice: true },
        ),
      ).toBe(PromotionRefusalReason.ORDER_NOT_BILLABLE);
      expect(
        run(
          {},
          { status: PromotionStatus.INACTIVE, serviceId: 'zz' },
          { hasInEffectPromotion: true },
        ),
      ).toBe(PromotionRefusalReason.ORDER_HAS_PROMOTION);
    });
    it('unknown order is not found even with unknown promotion', () => {
      expect(run({ order: null }, null)).toBe('NOT_FOUND');
      expect(run({ order: null, mode: 'CODE' }, null)).toBe('NOT_FOUND');
    });
    it('unknown selected id on a cancelled order is not found', () => {
      expect(run({}, null, { orderBillable: false })).toBe('NOT_FOUND');
    });
    describe('adjacent rules: the earlier one decides', () => {
      type Break = {
        ctx?: Partial<EligibilityContext>;
        order?: Partial<NonNullable<EligibilityContext['order']>>;
        promo?: Partial<Promotion>;
        reason: string;
      };
      const R = PromotionRefusalReason;
      const breaks: Record<number, Break> = {
        3: { promo: { code: 'X' }, reason: R.PROMOTION_CODE_REQUIRED },
        4: { order: { orderBillable: false }, reason: R.ORDER_NOT_BILLABLE },
        5: {
          order: { hasActiveInvoice: true },
          reason: R.ORDER_HAS_ACTIVE_INVOICE,
        },
        6: {
          order: { hasInEffectPromotion: true },
          reason: R.ORDER_HAS_PROMOTION,
        },
        7: {
          promo: { status: PromotionStatus.INACTIVE },
          reason: R.PROMOTION_INACTIVE,
        },
        8: {
          promo: { startsAt: ms(NOW, 10) },
          reason: R.PROMOTION_NOT_STARTED,
        },
        9: { promo: { endsAt: NOW }, reason: R.PROMOTION_ENDED },
        10: {
          promo: { minOrderAmountMinorUnits: 10001 },
          reason: R.PROMOTION_MINIMUM_NOT_MET,
        },
        11: {
          promo: { minWeightGrams: 5001 },
          reason: R.PROMOTION_MINIMUM_WEIGHT_NOT_MET,
        },
        12: {
          promo: { serviceId: 's2' },
          reason: R.PROMOTION_SERVICE_MISMATCH,
        },
        13: { order: { totalMinorUnits: 0 }, reason: R.PROMOTION_NO_DISCOUNT },
        14: {
          promo: { redemptionCount: 3, usageLimit: 3 },
          reason: R.PROMOTION_USAGE_LIMIT_REACHED,
        },
        15: {
          ctx: { customerUseCount: 2 },
          promo: { perCustomerLimit: 2 },
          reason: R.PROMOTION_CUSTOMER_LIMIT_REACHED,
        },
      };
      it.each([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])(
        'rule %d beats rule %d',
        (n) => {
          const a = breaks[n];
          const b = breaks[n + 1];
          expect(
            run(
              { ...a.ctx, ...b.ctx },
              { ...a.promo, ...b.promo },
              { ...a.order, ...b.order },
            ),
          ).toBe(a.reason);
        },
      );
    });
    it('code-gated by selection beats later failures', () => {
      expect(run({}, { code: 'X' }, { orderBillable: false })).toBe(
        PromotionRefusalReason.PROMOTION_CODE_REQUIRED,
      );
    });
  });
});
