import { describe, expect, it } from 'vitest';
import {
  changedPromotionFields,
  emptyPromotionForm,
  parsePromotionForm,
  promotionFormFromPromotion,
  type PromotionFormValues,
} from './promotion-form';

// W3 runs from a browser time zone other than Manila: Node reads TZ when a
// Date is next formatted, so every local-time API below sees New York.
process.env.TZ = 'America/New_York';

function form(overrides: Partial<PromotionFormValues> = {}): PromotionFormValues {
  return {
    ...emptyPromotionForm(),
    discountType: 'PERCENTAGE',
    discountValue: '10',
    name: 'Welcome',
    startsAt: '2027-01-15T23:30',
    ...overrides,
  };
}

const ROW = {
  serviceId: 'svc-1',
  code: 'WELCOME10',
  discountType: 'PERCENTAGE' as const,
  discountValue: 1250,
  endsAt: '2027-02-01T15:30:00.000Z',
  minOrderAmountMinorUnits: 50000,
  minWeightGrams: 2500,
  name: 'Welcome',
  perCustomerLimit: 1,
  startsAt: '2027-01-15T15:30:00.000Z',
  usageLimit: 50,
};

// W3 (#40 spec §4.12): dates are entered and shown in Asia/Manila,
// whatever the browser's own time zone.
describe('Manila dates', () => {
  it('runs in a browser time zone other than Manila', () => {
    expect(new Date('2027-01-15T15:30:00.000Z').getTimezoneOffset()).toBe(300);
  });

  it('sends a value entered as 23:30 Manila as …T23:30:00+08:00', () => {
    const parsed = parsePromotionForm(form({ endsAt: '2027-02-01T23:30' }));
    expect(parsed.ok && parsed.input.startsAt).toBe('2027-01-15T23:30:00+08:00');
    expect(parsed.ok && parsed.input.endsAt).toBe('2027-02-01T23:30:00+08:00');
  });

  it('shows the stored instant back as 23:30 Manila', () => {
    const values = promotionFormFromPromotion(ROW);
    expect(values.startsAt).toBe('2027-01-15T23:30');
    expect(values.endsAt).toBe('2027-02-01T23:30');
  });
});

describe('parsePromotionForm', () => {
  it('builds the create input, with blank optional fields as null', () => {
    expect(parsePromotionForm(form())).toEqual({
      input: {
        serviceId: null,
        code: null,
        discountType: 'PERCENTAGE',
        discountValue: 1000,
        endsAt: null,
        minOrderAmountMinorUnits: null,
        minWeightGrams: null,
        name: 'Welcome',
        perCustomerLimit: null,
        startsAt: '2027-01-15T23:30:00+08:00',
        usageLimit: null,
      },
      ok: true,
    });
  });

  it('reads every optional field', () => {
    const parsed = parsePromotionForm(
      form({
        serviceId: 'svc-1',
        code: ' welcome-10 ',
        discountType: 'FIXED_AMOUNT',
        discountValue: '100',
        endsAt: '2027-02-01T00:00',
        minOrderAmount: '500.50',
        minWeight: '2.5',
        name: '  Welcome  ',
        perCustomerLimit: '1',
        usageLimit: '50',
      }),
    );
    expect(parsed).toEqual({
      input: {
        serviceId: 'svc-1',
        code: 'WELCOME-10',
        discountType: 'FIXED_AMOUNT',
        discountValue: 10000,
        endsAt: '2027-02-01T00:00:00+08:00',
        minOrderAmountMinorUnits: 50050,
        minWeightGrams: 2500,
        name: 'Welcome',
        perCustomerLimit: 1,
        startsAt: '2027-01-15T23:30:00+08:00',
        usageLimit: 50,
      },
      ok: true,
    });
  });

  // W4: the form's validation, one message key per field (spec §4.1).
  it.each([
    [{ name: '   ' }, 'name', 'form.error.name'],
    [{ name: 'x'.repeat(101) }, 'name', 'form.error.name'],
    [{ code: 'AB' }, 'code', 'form.error.code'],
    [{ code: 'A'.repeat(33) }, 'code', 'form.error.code'],
    [{ code: 'NO SPACE' }, 'code', 'form.error.code'],
    [{ discountValue: '100.01' }, 'discountValue', 'form.error.discountValuePercent'],
    [{ discountValue: '0' }, 'discountValue', 'form.error.discountValuePercent'],
    [{ discountValue: '1.234' }, 'discountValue', 'form.error.discountValuePercent'],
    [{ discountType: 'FIXED_AMOUNT' as const, discountValue: '0' }, 'discountValue', 'form.error.discountValueFixed'],
    [{ discountType: 'FIXED_AMOUNT' as const, discountValue: '21474836.48' }, 'discountValue', 'form.error.discountValueFixed'],
    [{ startsAt: '' }, 'startsAt', 'form.error.startsAt'],
    [{ endsAt: '2027-01-15T23:30' }, 'endsAt', 'form.error.endsAt'],
    [{ endsAt: '2027-01-15T23:29' }, 'endsAt', 'form.error.endsAt'],
    [{ endsAt: 'soon' }, 'endsAt', 'form.error.endsAtFormat'],
    [{ minOrderAmount: '0' }, 'minOrderAmount', 'form.error.minOrderAmount'],
    [{ minWeight: '0' }, 'minWeight', 'form.error.minWeight'],
    [{ minWeight: '1.2345' }, 'minWeight', 'form.error.minWeight'],
    [{ usageLimit: '0' }, 'usageLimit', 'form.error.limit'],
    [{ usageLimit: '1.5' }, 'usageLimit', 'form.error.limit'],
    [{ perCustomerLimit: '2147483648' }, 'perCustomerLimit', 'form.error.limit'],
  ] as const)('refuses %j on %s', (overrides, field, key) => {
    const parsed = parsePromotionForm(form(overrides));
    expect(parsed.ok).toBe(false);
    expect(!parsed.ok && parsed.errors[field]).toBe(key);
  });

  it('accepts the edges of each limit', () => {
    const parsed = parsePromotionForm(
      form({
        code: 'ABC',
        discountValue: '100',
        endsAt: '2027-01-15T23:31',
        name: 'x'.repeat(100),
        perCustomerLimit: '2147483647',
        usageLimit: '1',
      }),
    );
    expect(parsed.ok).toBe(true);
  });

  it('reports every invalid field at once', () => {
    const parsed = parsePromotionForm(form({ discountValue: '', name: '', startsAt: '' }));
    expect(!parsed.ok && Object.keys(parsed.errors).sort()).toEqual(['discountValue', 'name', 'startsAt']);
  });
});

describe('promotionFormFromPromotion', () => {
  it('prefills every field from a stored promotion', () => {
    expect(promotionFormFromPromotion(ROW)).toEqual({
      serviceId: 'svc-1',
      code: 'WELCOME10',
      discountType: 'PERCENTAGE',
      discountValue: '12.5',
      endsAt: '2027-02-01T23:30',
      minOrderAmount: '500.00',
      minWeight: '2.50',
      name: 'Welcome',
      perCustomerLimit: '1',
      startsAt: '2027-01-15T23:30',
      usageLimit: '50',
    });
  });

  it('round-trips: an untouched edit form sends nothing', () => {
    const before = parsePromotionForm(promotionFormFromPromotion(ROW));
    expect(before.ok).toBe(true);
    if (!before.ok) return;
    expect(changedPromotionFields(before.input, before.input)).toEqual({});
  });
});

// An edit sends only the fields staff changed (spec §4.3: any subset), so
// a concurrent edit of another field is not overwritten.
describe('changedPromotionFields', () => {
  it('keeps only the changed fields, with a cleared one as null', () => {
    const before = parsePromotionForm(promotionFormFromPromotion(ROW));
    const after = parsePromotionForm({ ...promotionFormFromPromotion(ROW), name: 'Welcome back', usageLimit: '' });
    if (!before.ok || !after.ok) throw new Error('expected both forms to parse');
    expect(changedPromotionFields(before.input, after.input)).toEqual({ name: 'Welcome back', usageLimit: null });
  });
});
