import {
  ADDRESS_LIMITS,
  normalizeAddressSnapshot,
  type RawAddress,
} from '../../domain/laundry-logistics-address';

const valid = (): RawAddress => ({
  accessNotes: 'Ring bell',
  addressLabel: 'Home',
  addressLine1: '1 Main St',
  addressLine2: 'Unit 2',
  city: 'Manila',
  postalCode: '1000',
  region: 'NCR',
});

describe('normalizeAddressSnapshot', () => {
  it('trims every field', () => {
    const raw: RawAddress = {
      accessNotes: ' Ring bell ',
      addressLabel: '  Home ',
      addressLine1: ' 1 Main St ',
      addressLine2: ' Unit 2 ',
      city: ' Manila ',
      postalCode: ' 1000 ',
      region: ' NCR ',
    };
    expect(normalizeAddressSnapshot(raw)).toEqual({
      ok: true,
      address: valid(),
    });
  });

  it('turns blank optional fields into null', () => {
    const r = normalizeAddressSnapshot({
      ...valid(),
      addressLine2: '   ',
      accessNotes: '',
    });
    expect(r).toEqual({
      ok: true,
      address: { ...valid(), addressLine2: null, accessNotes: null },
    });
  });

  it('accepts undefined and null optional fields', () => {
    const r = normalizeAddressSnapshot({
      ...valid(),
      addressLine2: undefined,
      accessNotes: null,
    });
    expect(r).toEqual({
      ok: true,
      address: { ...valid(), addressLine2: null, accessNotes: null },
    });
  });

  it('rejects a blank required field', () => {
    expect(normalizeAddressSnapshot({ ...valid(), city: '  ' })).toEqual({
      ok: false,
      field: 'city',
      rule: 'required',
    });
  });

  it('exposes the §4.3 limits', () => {
    expect(ADDRESS_LIMITS).toEqual({
      accessNotes: 1000,
      addressLabel: 100,
      addressLine1: 200,
      addressLine2: 200,
      city: 100,
      postalCode: 20,
      region: 100,
    });
  });

  it.each([
    ['addressLine1', 200],
    ['postalCode', 20],
    ['accessNotes', 1000],
    ['addressLabel', 100],
    ['addressLine2', 200],
    ['city', 100],
    ['region', 100],
  ] as const)('%s: %i ok, one more is tooLong', (field, max) => {
    expect(
      normalizeAddressSnapshot({ ...valid(), [field]: 'a'.repeat(max) }).ok,
    ).toBe(true);
    expect(
      normalizeAddressSnapshot({ ...valid(), [field]: 'a'.repeat(max + 1) }),
    ).toEqual({ ok: false, field, rule: 'tooLong' });
  });

  it('counts code points, not UTF-16 units', () => {
    expect(
      normalizeAddressSnapshot({ ...valid(), addressLabel: '😀'.repeat(100) })
        .ok,
    ).toBe(true);
    expect(
      normalizeAddressSnapshot({ ...valid(), addressLabel: '😀'.repeat(101) }),
    ).toEqual({ ok: false, field: 'addressLabel', rule: 'tooLong' });
  });

  it('reports the first failing field in §4.3 table order', () => {
    expect(
      normalizeAddressSnapshot({
        ...valid(),
        addressLine1: 'a'.repeat(201),
        city: '',
        accessNotes: 'a'.repeat(1001),
      }),
    ).toEqual({ ok: false, field: 'addressLine1', rule: 'tooLong' });
    expect(
      normalizeAddressSnapshot({
        ...valid(),
        city: '',
        region: '',
        accessNotes: 'a'.repeat(1001),
      }),
    ).toEqual({ ok: false, field: 'city', rule: 'required' });
  });
});
