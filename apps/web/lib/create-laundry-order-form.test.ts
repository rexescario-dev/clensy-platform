import { describe, expect, it } from 'vitest';
import {
  LOGISTICS_ADDRESS_LIMITS,
  buildReceiveLaundryOrderInput,
  createLaundryOrderDefaults,
  formFieldForServerField,
  validateLaundryLogisticsFields,
  type CreateLaundryOrderFormValues,
  type LogisticsAddressFormValues,
  type LogisticsLegFormValues,
} from './create-laundry-order-form';

const TYPED: LogisticsAddressFormValues = {
  accessNotes: '',
  addressLabel: 'Home',
  addressLine1: '12 Mabini St',
  addressLine2: '',
  city: 'Makati',
  postalCode: '1200',
  region: 'Metro Manila',
};

function leg(overrides: Partial<LogisticsLegFormValues> = {}): LogisticsLegFormValues {
  return {
    assignedStaffId: '',
    propertyId: '',
    address: { ...TYPED },
    addressSource: 'typed',
    fee: '0',
    scheduledAt: '',
    ...overrides,
  };
}

function values(overrides: Partial<CreateLaundryOrderFormValues> = {}): CreateLaundryOrderFormValues {
  return {
    ...createLaundryOrderDefaults(),
    customerId: 'c1',
    collection: leg(),
    returnDelivery: leg(),
    ...overrides,
  };
}

const TYPED_INPUT = {
  addressLabel: 'Home',
  addressLine1: '12 Mabini St',
  city: 'Makati',
  postalCode: '1200',
  region: 'Metro Manila',
};

describe('createLaundryOrderDefaults', () => {
  it('starts as a drop-off for customer pickup, with empty leg blocks and no shared address', () => {
    const defaults = createLaundryOrderDefaults();
    expect(defaults).toMatchObject({
      customerId: '',
      fulfillmentType: 'PICKUP',
      intakeMethod: 'DROP_OFF',
      returnSameAsCollection: false,
    });
    for (const block of [defaults.collection, defaults.returnDelivery]) {
      expect(block).toEqual({
        assignedStaffId: '',
        propertyId: '',
        address: {
          accessNotes: '',
          addressLabel: '',
          addressLine1: '',
          addressLine2: '',
          city: '',
          postalCode: '',
          region: '',
        },
        addressSource: 'saved',
        fee: '',
        scheduledAt: '',
      });
    }
    expect(defaults.collection).not.toBe(defaults.returnDelivery);
  });
});

describe('buildReceiveLaundryOrderInput: each intake method x fulfillment sends exactly the legs it requires (spec §7 Web)', () => {
  it('DROP_OFF + PICKUP sends no leg fields, even when the hidden blocks hold values', () => {
    expect(buildReceiveLaundryOrderInput(values({ fulfillmentType: 'PICKUP', intakeMethod: 'DROP_OFF' }))).toEqual({
      customerId: 'c1',
      fulfillmentType: 'PICKUP',
      intakeMethod: 'DROP_OFF',
    });
  });

  it('DROP_OFF + DELIVERY sends only returnDelivery', () => {
    const input = buildReceiveLaundryOrderInput(
      values({ fulfillmentType: 'DELIVERY', intakeMethod: 'DROP_OFF', returnDelivery: leg({ fee: '80' }) }),
    );
    expect(input).toEqual({
      customerId: 'c1',
      fulfillmentType: 'DELIVERY',
      intakeMethod: 'DROP_OFF',
      returnDelivery: { address: TYPED_INPUT, feeMinorUnits: 8000 },
    });
    expect(input).not.toHaveProperty('collection');
  });

  it('COLLECTION + PICKUP sends only collection', () => {
    const input = buildReceiveLaundryOrderInput(
      values({ fulfillmentType: 'PICKUP', intakeMethod: 'COLLECTION', collection: leg({ fee: '150.50' }) }),
    );
    expect(input).toEqual({
      customerId: 'c1',
      collection: { address: TYPED_INPUT, feeMinorUnits: 15050 },
      fulfillmentType: 'PICKUP',
      intakeMethod: 'COLLECTION',
    });
    expect(input).not.toHaveProperty('returnDelivery');
  });

  it('COLLECTION + DELIVERY sends both legs', () => {
    const input = buildReceiveLaundryOrderInput(
      values({
        collection: leg({ addressSource: 'saved', fee: '50', propertyId: 'p1' }),
        fulfillmentType: 'DELIVERY',
        intakeMethod: 'COLLECTION',
        returnDelivery: leg({ fee: '60' }),
      }),
    );
    expect(input).toEqual({
      customerId: 'c1',
      collection: { feeMinorUnits: 5000, propertyId: 'p1' },
      fulfillmentType: 'DELIVERY',
      intakeMethod: 'COLLECTION',
      returnDelivery: { address: TYPED_INPUT, feeMinorUnits: 6000 },
    });
  });
});

describe('buildReceiveLaundryOrderInput: a leg', () => {
  const collectionOnly = (block: LogisticsLegFormValues, canAssignStaff?: boolean) =>
    buildReceiveLaundryOrderInput(values({ collection: block, intakeMethod: 'COLLECTION' }), { canAssignStaff })
      .collection;

  it('"Same address as collection" copies the collection address source into returnDelivery but keeps its own fee', () => {
    const saved = buildReceiveLaundryOrderInput(
      values({
        collection: leg({ addressSource: 'saved', fee: '50', propertyId: 'p1' }),
        fulfillmentType: 'DELIVERY',
        intakeMethod: 'COLLECTION',
        // A stale typed address in the return block is ignored.
        returnDelivery: leg({ addressSource: 'typed', fee: '75.25' }),
        returnSameAsCollection: true,
      }),
    );
    expect(saved.returnDelivery).toEqual({ feeMinorUnits: 7525, propertyId: 'p1' });

    const typed = buildReceiveLaundryOrderInput(
      values({
        collection: leg({ address: { ...TYPED, city: 'Pasig' }, fee: '50' }),
        fulfillmentType: 'DELIVERY',
        intakeMethod: 'COLLECTION',
        returnDelivery: leg({ addressSource: 'saved', fee: '0', propertyId: 'p9' }),
        returnSameAsCollection: true,
      }),
    );
    expect(typed.returnDelivery).toEqual({ address: { ...TYPED_INPUT, city: 'Pasig' }, feeMinorUnits: 0 });
  });

  it('ignores "Same address as collection" for a drop-off, where there is no collection', () => {
    const input = buildReceiveLaundryOrderInput(
      values({
        collection: leg({ addressSource: 'saved', propertyId: 'p1' }),
        fulfillmentType: 'DELIVERY',
        intakeMethod: 'DROP_OFF',
        returnDelivery: leg({ fee: '10' }),
        returnSameAsCollection: true,
      }),
    );
    expect(input.returnDelivery).toEqual({ address: TYPED_INPUT, feeMinorUnits: 1000 });
  });

  it('sends a saved address as propertyId and no address', () => {
    const sent = collectionOnly(leg({ addressSource: 'saved', propertyId: 'p1' }));
    expect(sent).toEqual({ feeMinorUnits: 0, propertyId: 'p1' });
    expect(sent).not.toHaveProperty('address');
  });

  it('sends a typed address trimmed, with no propertyId, and leaves out empty optional fields', () => {
    const sent = collectionOnly(
      leg({
        address: {
          accessNotes: '  Ring twice ',
          addressLabel: ' Home ',
          addressLine1: '12 Mabini St',
          addressLine2: '   ',
          city: 'Makati',
          postalCode: '1200',
          region: 'Metro Manila',
        },
        propertyId: 'p-stale',
      }),
    );
    expect(sent).toEqual({ address: { ...TYPED_INPUT, accessNotes: 'Ring twice' }, feeMinorUnits: 0 });
  });

  it('converts the fee to minor units: "150.50" is 15050 and "0" is 0', () => {
    expect(collectionOnly(leg({ fee: '150.50' }))?.feeMinorUnits).toBe(15050);
    expect(collectionOnly(leg({ fee: '0' }))?.feeMinorUnits).toBe(0);
  });

  // Review Focus 3: Manila wall time, 23:30 crossing UTC midnight.
  it('sends the time as a Manila instant and leaves out an empty time', () => {
    expect(collectionOnly(leg({ scheduledAt: '2026-12-12T23:30' }))?.scheduledAt).toBe('2026-12-12T23:30:00+08:00');
    expect(collectionOnly(leg({ scheduledAt: '' }))).not.toHaveProperty('scheduledAt');
  });

  it('sends the chosen staff, and leaves staff out when none is chosen', () => {
    expect(collectionOnly(leg({ assignedStaffId: 's1' }))?.assignedStaffId).toBe('s1');
    expect(collectionOnly(leg({ assignedStaffId: '' }))).not.toHaveProperty('assignedStaffId');
  });

  it('leaves staff out for a role that cannot assign (the picker is hidden)', () => {
    expect(collectionOnly(leg({ assignedStaffId: 's1' }), false)).not.toHaveProperty('assignedStaffId');
  });
});

describe('validateLaundryLogisticsFields', () => {
  const collection = (block: LogisticsLegFormValues) =>
    validateLaundryLogisticsFields(values({ collection: block, intakeMethod: 'COLLECTION' }));

  it('accepts a complete leg, and checks nothing for DROP_OFF + PICKUP', () => {
    expect(collection(leg())).toEqual({});
    expect(
      validateLaundryLogisticsFields(
        values({ collection: leg({ fee: '' }), returnDelivery: leg({ fee: '' }), intakeMethod: 'DROP_OFF' }),
      ),
    ).toEqual({});
  });

  it('checks only the blocks that apply', () => {
    const empty = leg({ address: { ...TYPED, city: '' }, fee: '' });
    expect(
      Object.keys(validateLaundryLogisticsFields(values({ collection: empty, fulfillmentType: 'DELIVERY', returnDelivery: leg() }))),
    ).toEqual([]);
    expect(
      Object.keys(
        validateLaundryLogisticsFields(values({ fulfillmentType: 'DELIVERY', intakeMethod: 'DROP_OFF', returnDelivery: empty })),
      ),
    ).toEqual(['returnDelivery.address.city', 'returnDelivery.fee']);
  });

  it('requires a fee: "" is "Enter a fee (0 for free).", 0 is allowed', () => {
    expect(collection(leg({ fee: '' }))).toEqual({ 'collection.fee': { key: 'logistics.error.feeRequired' } });
    expect(collection(leg({ fee: '   ' }))).toEqual({ 'collection.fee': { key: 'logistics.error.feeRequired' } });
    expect(collection(leg({ fee: '0' }))).toEqual({});
  });

  it('refuses a malformed or too large fee', () => {
    for (const fee of ['abc', '-1', '1.234', '1,000']) {
      expect(collection(leg({ fee }))).toEqual({ 'collection.fee': { key: 'logistics.error.feeInvalid' } });
    }
    expect(collection(leg({ fee: '21474836.47' }))).toEqual({});
    expect(collection(leg({ fee: '21474836.48' }))).toEqual({ 'collection.fee': { key: 'logistics.error.feeTooLarge' } });
    expect(collection(leg({ fee: '99999999999999999999' }))).toEqual({
      'collection.fee': { key: 'logistics.error.feeTooLarge' },
    });
  });

  it('accepts an empty time and refuses a time that is not a real Manila wall-clock time', () => {
    expect(collection(leg({ scheduledAt: '' }))).toEqual({});
    expect(collection(leg({ scheduledAt: '2026-12-12T23:30' }))).toEqual({});
    for (const scheduledAt of ['2026-02-31T10:00', 'tomorrow', '2026-12-12']) {
      expect(collection(leg({ scheduledAt }))).toEqual({ 'collection.scheduledAt': { key: 'logistics.error.timeInvalid' } });
    }
  });

  it('requires a saved address to be chosen when the saved source is used', () => {
    expect(collection(leg({ addressSource: 'saved', propertyId: '' }))).toEqual({
      'collection.propertyId': { key: 'logistics.error.propertyRequired' },
    });
    // The typed fields are not checked for a saved address.
    expect(collection(leg({ address: { ...TYPED, city: '' }, addressSource: 'saved', propertyId: 'p1' }))).toEqual({});
  });

  it('mirrors spec §4.3 for a typed address: the same maxima as the API (100/200/200/100/100/20/1000)', () => {
    expect(LOGISTICS_ADDRESS_LIMITS).toEqual({
      accessNotes: 1000,
      addressLabel: 100,
      addressLine1: 200,
      addressLine2: 200,
      city: 100,
      postalCode: 20,
      region: 100,
    });
  });

  it('requires the five required fields after trimming, each on its own field', () => {
    const blank = { ...TYPED, addressLabel: ' ', addressLine1: '', city: '', postalCode: '\t', region: '' };
    expect(collection(leg({ address: blank }))).toEqual({
      'collection.address.addressLabel': { key: 'logistics.error.addressRequired.addressLabel' },
      'collection.address.addressLine1': { key: 'logistics.error.addressRequired.addressLine1' },
      'collection.address.city': { key: 'logistics.error.addressRequired.city' },
      'collection.address.postalCode': { key: 'logistics.error.addressRequired.postalCode' },
      'collection.address.region': { key: 'logistics.error.addressRequired.region' },
    });
  });

  it('refuses a value over its limit on that field (city 101 characters), and accepts exactly the limit', () => {
    expect(collection(leg({ address: { ...TYPED, city: 'a'.repeat(101) } }))).toEqual({
      'collection.address.city': { key: 'logistics.error.addressTooLong', max: 100 },
    });
    expect(collection(leg({ address: { ...TYPED, city: 'a'.repeat(100) } }))).toEqual({});
    // Measured after trimming.
    expect(collection(leg({ address: { ...TYPED, city: ` ${'a'.repeat(100)} ` } }))).toEqual({});
    expect(collection(leg({ address: { ...TYPED, accessNotes: 'n'.repeat(1001), addressLine2: 'x'.repeat(201) } }))).toEqual({
      'collection.address.accessNotes': { key: 'logistics.error.addressTooLong', max: 1000 },
      'collection.address.addressLine2': { key: 'logistics.error.addressTooLong', max: 200 },
    });
    expect(collection(leg({ address: { ...TYPED, postalCode: '1'.repeat(21) } }))).toEqual({
      'collection.address.postalCode': { key: 'logistics.error.addressTooLong', max: 20 },
    });
  });

  it('counts code points, not UTF-16 units: 100 emoji fit a 100-character city, 101 do not', () => {
    const emoji = '\u{1F9FA}'; // two UTF-16 units, one code point
    expect(collection(leg({ address: { ...TYPED, city: emoji.repeat(100) } }))).toEqual({});
    expect(collection(leg({ address: { ...TYPED, city: emoji.repeat(101) } }))).toEqual({
      'collection.address.city': { key: 'logistics.error.addressTooLong', max: 100 },
    });
  });

  it('does not check the return address when it is the same as the collection address', () => {
    const errors = validateLaundryLogisticsFields(
      values({
        collection: leg(),
        fulfillmentType: 'DELIVERY',
        intakeMethod: 'COLLECTION',
        returnDelivery: leg({ address: { ...TYPED, city: '' }, addressSource: 'typed', fee: '' }),
        returnSameAsCollection: true,
      }),
    );
    expect(errors).toEqual({ 'returnDelivery.fee': { key: 'logistics.error.feeRequired' } });
  });
});

describe('formFieldForServerField', () => {
  const plain = values({ fulfillmentType: 'DELIVERY', intakeMethod: 'COLLECTION' });
  const shared = { ...plain, returnSameAsCollection: true };

  it('maps the top-level and nested ValidationPipe fields to form fields', () => {
    expect(formFieldForServerField('customerId', plain)).toBe('customerId');
    expect(formFieldForServerField('intakeMethod', plain)).toBe('intakeMethod');
    expect(formFieldForServerField('fulfillmentType', plain)).toBe('fulfillmentType');
    expect(formFieldForServerField('collection.address.city', plain)).toBe('collection.address.city');
    expect(formFieldForServerField('collection.feeMinorUnits', plain)).toBe('collection.fee');
    expect(formFieldForServerField('returnDelivery.scheduledAt', plain)).toBe('returnDelivery.scheduledAt');
    expect(formFieldForServerField('returnDelivery.assignedStaffId', plain)).toBe('returnDelivery.assignedStaffId');
    expect(formFieldForServerField('returnDelivery.propertyId', plain)).toBe('returnDelivery.propertyId');
    expect(formFieldForServerField('returnDelivery.address.postalCode', plain)).toBe('returnDelivery.address.postalCode');
  });

  it('shows a return address error on the collection fields when the return uses the same address', () => {
    expect(formFieldForServerField('returnDelivery.address.city', shared)).toBe('collection.address.city');
    expect(formFieldForServerField('returnDelivery.propertyId', shared)).toBe('collection.propertyId');
    expect(formFieldForServerField('returnDelivery.feeMinorUnits', shared)).toBe('returnDelivery.fee');
  });

  it('returns undefined for a field the form does not have', () => {
    expect(formFieldForServerField('notes', plain)).toBeUndefined();
    expect(formFieldForServerField('collection.address.country', plain)).toBeUndefined();
    expect(formFieldForServerField('collection', plain)).toBeUndefined();
  });
});
