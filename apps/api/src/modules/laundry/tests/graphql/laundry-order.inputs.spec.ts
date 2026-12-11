import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { LaundryFulfillmentType } from '../../domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../domain/laundry-intake-method';
import {
  ReceiveLaundryOrderInput,
  WeighLaundryOrderInput,
} from '../../presentation/graphql/laundry-order.inputs';

// The weigh input's minimum (Amendment #164 §8.4.1). The global
// ValidationPipe runs these same decorators on every GraphQL call.
describe('WeighLaundryOrderInput', () => {
  async function constraintsFor(weightGrams: unknown): Promise<string[]> {
    const errors = await validate(
      plainToInstance(WeighLaundryOrderInput, { orderId: 'o1', weightGrams }),
    );
    return errors.flatMap((error) => Object.keys(error.constraints ?? {}));
  }

  it('accepts one gram', async () => {
    expect(await constraintsFor(1)).toEqual([]);
  });

  it('rejects zero with the min constraint', async () => {
    expect(await constraintsFor(0)).toEqual(['min']);
  });

  it('rejects a negative weight with the min constraint', async () => {
    expect(await constraintsFor(-1)).toEqual(['min']);
  });

  it('rejects a fractional weight with the int constraint', async () => {
    expect(await constraintsFor(1.5)).toEqual(['isInt']);
  });
});

// Amendment #42 §10 (plan decision o): the intake method and the nested leg
// inputs are validated by the same global ValidationPipe.
describe('ReceiveLaundryOrderInput', () => {
  const base = {
    customerId: 'c1',
    fulfillmentType: LaundryFulfillmentType.DELIVERY,
  };

  async function errorsFor(input: object) {
    return validate(plainToInstance(ReceiveLaundryOrderInput, input));
  }

  it('accepts an input without intakeMethod or legs (the service checks presence)', async () => {
    expect(await errorsFor(base)).toEqual([]);
  });

  it('rejects an unknown intakeMethod', async () => {
    const errors = await errorsFor({ ...base, intakeMethod: 'TELEPORT' });
    expect(errors.map((e) => e.property)).toEqual(['intakeMethod']);
  });

  it('accepts a COLLECTION intake with a property leg', async () => {
    expect(
      await errorsFor({
        ...base,
        collection: { feeMinorUnits: 0, propertyId: 'p1' },
        intakeMethod: LaundryIntakeMethod.COLLECTION,
      }),
    ).toEqual([]);
  });

  it('validates a nested returnDelivery leg (negative fee, over-long city)', async () => {
    const errors = await errorsFor({
      ...base,
      returnDelivery: {
        address: {
          addressLabel: 'Home',
          addressLine1: '1 Main St',
          city: 'x'.repeat(101),
          postalCode: '1200',
          region: 'NCR',
        },
        feeMinorUnits: -1,
      },
    });
    expect(errors.map((e) => e.property)).toEqual(['returnDelivery']);
    const leg = errors[0].children ?? [];
    expect(leg.map((e) => e.property).sort()).toEqual([
      'address',
      'feeMinorUnits',
    ]);
  });
});
