import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import {
  normalizePromotionCode,
  validatePromotionFields,
} from '../../domain/promotion-fields';

const MAX_INT = 2147483647;
const valid = {
  serviceId: null as string | null | undefined,
  code: 'WELCOME10' as string | null | undefined,
  discountType: PromotionDiscountType.PERCENTAGE,
  discountValue: 1000,
  endsAt: null as Date | null | undefined,
  minOrderAmountMinorUnits: null as number | null | undefined,
  minWeightGrams: null as number | null | undefined,
  name: 'Welcome',
  perCustomerLimit: null as number | null | undefined,
  startsAt: new Date('2026-06-01T00:00:00.000Z'),
  usageLimit: null as number | null | undefined,
};

function violationsOf(patch: Partial<typeof valid>): string[] {
  const result = validatePromotionFields({ ...valid, ...patch });
  return result.ok ? [] : result.violations.map((v) => v.field);
}

describe('normalizePromotionCode', () => {
  it('trims and upper-cases', () => {
    expect(normalizePromotionCode('  welcome-10_x ')).toBe('WELCOME-10_X');
  });
});

describe('validatePromotionFields (spec §4.1)', () => {
  it('accepts a valid candidate and returns normalized fields', () => {
    const result = validatePromotionFields({
      ...valid,
      code: ' welcome10 ',
      name: '  Welcome  ',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.fields.name).toBe('Welcome');
    expect(result.fields.code).toBe('WELCOME10');
    expect(result.fields.endsAt).toBeNull();
    expect(result.fields.usageLimit).toBeNull();
    expect(result.fields.serviceId).toBeNull();
  });

  describe('name', () => {
    it('is trimmed: 1 and 100 code points pass, empty and 101 fail', () => {
      expect(violationsOf({ name: 'a' })).toEqual([]);
      expect(violationsOf({ name: 'a'.repeat(100) })).toEqual([]);
      expect(violationsOf({ name: '   ' })).toEqual(['name']);
      expect(violationsOf({ name: 'a'.repeat(101) })).toEqual(['name']);
    });
    it('counts code points, not UTF-16 units', () => {
      expect(violationsOf({ name: '😀'.repeat(100) })).toEqual([]);
      expect(violationsOf({ name: '😀'.repeat(101) })).toEqual(['name']);
    });
  });

  describe('code', () => {
    it('is optional', () => {
      expect(violationsOf({ code: null })).toEqual([]);
      expect(violationsOf({ code: undefined })).toEqual([]);
    });
    it('is 3 to 32 characters after trimming', () => {
      expect(violationsOf({ code: 'AB' })).toEqual(['code']);
      expect(violationsOf({ code: ' ab ' })).toEqual(['code']);
      expect(violationsOf({ code: 'ABC' })).toEqual([]);
      expect(violationsOf({ code: 'A'.repeat(32) })).toEqual([]);
      expect(violationsOf({ code: 'A'.repeat(33) })).toEqual(['code']);
      expect(violationsOf({ code: '   ' })).toEqual(['code']);
    });
    it('allows only A-Z, 0-9, - and _', () => {
      expect(violationsOf({ code: 'a-b_9' })).toEqual([]);
      for (const bad of ['AB C', 'AB.C', 'AB!', 'ÄBC', 'ßßß', 'AB/C']) {
        expect(violationsOf({ code: bad })).toEqual(['code']);
      }
    });
  });

  describe('discountValue', () => {
    it('PERCENTAGE is 1 to 10,000 basis points', () => {
      const p = { discountType: PromotionDiscountType.PERCENTAGE };
      expect(violationsOf({ ...p, discountValue: 0 })).toEqual([
        'discountValue',
      ]);
      expect(violationsOf({ ...p, discountValue: 1 })).toEqual([]);
      expect(violationsOf({ ...p, discountValue: 10000 })).toEqual([]);
      expect(violationsOf({ ...p, discountValue: 10001 })).toEqual([
        'discountValue',
      ]);
    });
    it('FIXED_AMOUNT is 1 to 2,147,483,647 minor units', () => {
      const f = { discountType: PromotionDiscountType.FIXED_AMOUNT };
      expect(violationsOf({ ...f, discountValue: 0 })).toEqual([
        'discountValue',
      ]);
      expect(violationsOf({ ...f, discountValue: 1 })).toEqual([]);
      expect(violationsOf({ ...f, discountValue: 10001 })).toEqual([]);
      expect(violationsOf({ ...f, discountValue: MAX_INT })).toEqual([]);
      expect(violationsOf({ ...f, discountValue: MAX_INT + 1 })).toEqual([
        'discountValue',
      ]);
    });
    it('must be an integer', () => {
      expect(violationsOf({ discountValue: 10.5 })).toEqual(['discountValue']);
      expect(violationsOf({ discountValue: NaN })).toEqual(['discountValue']);
    });
  });

  describe('dates', () => {
    const t = new Date('2026-06-01T00:00:00.000Z');
    it('endsAt must be after startsAt', () => {
      expect(
        violationsOf({ startsAt: t, endsAt: new Date(t.getTime() + 1) }),
      ).toEqual([]);
      expect(violationsOf({ startsAt: t, endsAt: t })).toEqual(['endsAt']);
      expect(
        violationsOf({ startsAt: t, endsAt: new Date(t.getTime() - 1) }),
      ).toEqual(['endsAt']);
    });
    it('endsAt is optional', () => {
      expect(violationsOf({ endsAt: null })).toEqual([]);
      expect(violationsOf({ endsAt: undefined })).toEqual([]);
    });
    it('rejects invalid dates', () => {
      expect(violationsOf({ startsAt: new Date('nope') })).toEqual([
        'startsAt',
      ]);
      expect(violationsOf({ endsAt: new Date('nope') })).toEqual(['endsAt']);
    });
  });

  describe.each([
    ['minOrderAmountMinorUnits', MAX_INT],
    ['minWeightGrams', undefined],
    ['usageLimit', undefined],
    ['perCustomerLimit', undefined],
  ] as const)('%s', (field, max) => {
    it('is optional, an integer and at least 1', () => {
      expect(violationsOf({ [field]: null })).toEqual([]);
      expect(violationsOf({ [field]: undefined })).toEqual([]);
      expect(violationsOf({ [field]: 1 })).toEqual([]);
      expect(violationsOf({ [field]: 0 })).toEqual([field]);
      expect(violationsOf({ [field]: -1 })).toEqual([field]);
      expect(violationsOf({ [field]: 1.5 })).toEqual([field]);
    });
    if (max !== undefined) {
      it('is at most 2,147,483,647', () => {
        expect(violationsOf({ [field]: max })).toEqual([]);
        expect(violationsOf({ [field]: max + 1 })).toEqual([field]);
      });
    }
  });

  it('reports every violation together', () => {
    expect(
      violationsOf({ name: '', code: 'x', discountValue: 0 }).sort(),
    ).toEqual(['code', 'discountValue', 'name']);
  });
});
