import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';
import { ADDRESS_LIMITS } from '../../domain/laundry-logistics-address';
import { MAX_FEE_MINOR_UNITS } from '../../domain/laundry-logistics-fee';
import {
  AssignLaundryLogisticsStaffInput,
  ChangeLaundryLogisticsFeeInput,
  CreateLaundryReturnDeliveryLegInput,
  LaundryLogisticsAddressInput,
  LaundryLogisticsLegInput,
} from '../../presentation/graphql/logistics.inputs';

// Spec §4.3: the GraphQL validation enforces the snapshot maximums after
// trimming, and nothing truncates. The global ValidationPipe
// (`transform: true`) runs these same decorators on every GraphQL call.

const ADDRESS = {
  addressLabel: 'Home',
  addressLine1: '1 Main St',
  city: 'Makati',
  postalCode: '1200',
  region: 'NCR',
};

async function check<T extends object>(
  cls: new () => T,
  plain: Record<string, unknown>,
): Promise<{ errors: string[]; value: T }> {
  const value = plainToInstance(cls, plain);
  return { errors: constraints(await validate(value)), value };
}

function constraints(errors: ValidationError[]): string[] {
  return errors.flatMap((error) => [
    ...Object.keys(error.constraints ?? {}).map(
      (c) => `${error.property}.${c}`,
    ),
    ...constraints(error.children ?? []).map((c) => `${error.property}.${c}`),
  ]);
}

describe('LaundryLogisticsAddressInput', () => {
  it.each(Object.entries(ADDRESS_LIMITS))(
    '%s accepts exactly its maximum (%i) and refuses one more',
    async (field, max) => {
      const ok = await check(LaundryLogisticsAddressInput, {
        ...ADDRESS,
        [field]: 'a'.repeat(max),
      });
      expect(ok.errors).toEqual([]);
      const tooLong = await check(LaundryLogisticsAddressInput, {
        ...ADDRESS,
        [field]: 'a'.repeat(max + 1),
      });
      expect(tooLong.errors).toEqual([`${field}.maxLength`]);
      // Refused, never truncated.
      expect(
        (tooLong.value as unknown as Record<string, string>)[field],
      ).toHaveLength(max + 1);
    },
  );

  it('trims before measuring, so a padded value that fits is accepted', async () => {
    const { errors, value } = await check(LaundryLogisticsAddressInput, {
      ...ADDRESS,
      postalCode: `   ${'1'.repeat(ADDRESS_LIMITS.postalCode)}   `,
    });
    expect(errors).toEqual([]);
    expect(value.postalCode).toBe('1'.repeat(ADDRESS_LIMITS.postalCode));
  });

  it('counts a surrogate pair as one character', async () => {
    const { errors } = await check(LaundryLogisticsAddressInput, {
      ...ADDRESS,
      addressLabel: '😀'.repeat(ADDRESS_LIMITS.addressLabel),
    });
    expect(errors).toEqual([]);
  });

  it('accepts null optional fields', async () => {
    const { errors } = await check(LaundryLogisticsAddressInput, {
      ...ADDRESS,
      accessNotes: null,
      addressLine2: null,
    });
    expect(errors).toEqual([]);
  });

  it('refuses a missing required field', async () => {
    const { errors } = await check(LaundryLogisticsAddressInput, {
      ...ADDRESS,
      city: undefined,
    });
    expect(errors.sort()).toEqual(['city.isString', 'city.maxLength']);
  });
});

describe('LaundryLogisticsLegInput', () => {
  it('validates the nested address', async () => {
    const { errors } = await check(LaundryLogisticsLegInput, {
      address: { ...ADDRESS, city: 'a'.repeat(ADDRESS_LIMITS.city + 1) },
      feeMinorUnits: 0,
    });
    expect(errors).toEqual(['address.city.maxLength']);
  });

  it.each([
    [0, []],
    [MAX_FEE_MINOR_UNITS, []],
    [-1, ['feeMinorUnits.min']],
    [MAX_FEE_MINOR_UNITS + 1, ['feeMinorUnits.max']],
    [1.5, ['feeMinorUnits.isInt']],
  ])('fee %p → %p', async (feeMinorUnits, expected) => {
    const { errors } = await check(LaundryLogisticsLegInput, {
      address: ADDRESS,
      feeMinorUnits,
    });
    expect(errors).toEqual(expected);
  });
});

describe('CreateLaundryReturnDeliveryLegInput', () => {
  it('inherits the leg fields and requires laundryOrderId', async () => {
    const { errors } = await check(CreateLaundryReturnDeliveryLegInput, {
      feeMinorUnits: -1,
      propertyId: 'p-1',
    });
    expect(errors.sort()).toEqual(
      ['feeMinorUnits.min', 'laundryOrderId.isString'].sort(),
    );
  });
});

describe('AssignLaundryLogisticsStaffInput', () => {
  it('accepts an explicit null (unassign)', async () => {
    const { errors } = await check(AssignLaundryLogisticsStaffInput, {
      assignedStaffId: null,
      legId: 'leg-1',
    });
    expect(errors).toEqual([]);
  });

  it('refuses an omitted assignedStaffId', async () => {
    const { errors } = await check(AssignLaundryLogisticsStaffInput, {
      legId: 'leg-1',
    });
    expect(errors).toEqual(['assignedStaffId.isString']);
  });
});

describe('ChangeLaundryLogisticsFeeInput', () => {
  it('refuses a fee above the maximum', async () => {
    const { errors } = await check(ChangeLaundryLogisticsFeeInput, {
      feeMinorUnits: MAX_FEE_MINOR_UNITS + 1,
      legId: 'leg-1',
    });
    expect(errors).toEqual(['feeMinorUnits.max']);
  });
});
