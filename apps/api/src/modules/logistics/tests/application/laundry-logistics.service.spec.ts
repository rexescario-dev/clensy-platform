import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { AdminsService } from '../../../admins/application/services/admins.service';
import { InvoicesService } from '../../../billing/application/services/invoices.service';
import { LaundryOrderForLogistics } from '../../../laundry/application/services/laundry-order-for-logistics';
import { LaundryOrdersService } from '../../../laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../../../laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../../laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../../../laundry/domain/laundry-order-status';
import { LaundryLogisticsLegWriter } from '../../application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from '../../application/services/laundry-logistics-reader';
import { LaundryLogisticsService } from '../../application/services/laundry-logistics.service';

// `createLaundryReturnDeliveryLeg`'s unique-index backstop (spec §4.5;
// owner clarification 2; carried from the #42 Task 6 review). Real
// concurrency never reaches it — the order lock serializes the calls and
// the existence check under it refuses the second (e2e concurrency case
// 3) — so the mapping of a `uq_laundry_logistics_order_direction`
// violation is pinned here, with the writer stubbed to raise it.
const ORDER: LaundryOrderForLogistics = {
  id: 'order-1',
  customerId: 'customer-1',
  tenantId: 'tenant-1',
  fulfillmentType: LaundryFulfillmentType.DELIVERY,
  intakeMethod: LaundryIntakeMethod.DROP_OFF,
  status: LaundryOrderStatus.RECEIVED,
};

const COMMAND = {
  actorId: 'actor-1',
  laundryOrderId: ORDER.id,
  tenantId: ORDER.tenantId,
  address: {
    accessNotes: null,
    addressLabel: 'Home',
    addressLine1: '12 Mabini St',
    addressLine2: null,
    city: 'Makati',
    postalCode: '1200',
    region: 'Metro Manila',
  },
  feeMinorUnits: 0,
};

describe('LaundryLogisticsService.createReturnDeliveryLeg unique-violation mapping', () => {
  let createLeg: jest.Mock;
  let service: LaundryLogisticsService;

  beforeEach(() => {
    const manager = {} as EntityManager;
    const dataSource = {
      transaction: jest.fn(
        (run: (m: EntityManager) => Promise<unknown>): Promise<unknown> =>
          run(manager),
      ),
    } as unknown as DataSource;
    const laundryOrders = {
      lockOrderForLogistics: jest.fn().mockResolvedValue(ORDER),
    } as unknown as LaundryOrdersService;
    const reader = {
      findLeg: jest.fn().mockResolvedValue(null),
    } as unknown as LaundryLogisticsReader;
    createLeg = jest.fn();
    const writer = { createLeg } as unknown as LaundryLogisticsLegWriter;

    service = new LaundryLogisticsService(
      dataSource,
      laundryOrders,
      {} as InvoicesService,
      writer,
      reader,
      {} as AdminsService,
    );
  });

  it('maps a uq_laundry_logistics_order_direction violation to the return-leg-exists ConflictException', async () => {
    createLeg.mockRejectedValue({
      code: '23505',
      constraint: 'uq_laundry_logistics_order_direction',
    });

    await expect(service.createReturnDeliveryLeg(COMMAND)).rejects.toEqual(
      new ConflictException('This order already has a return delivery'),
    );
    expect(createLeg).toHaveBeenCalledTimes(1);
  });

  it('rethrows a unique violation of any other constraint unchanged', async () => {
    const other = {
      code: '23505',
      constraint: 'uq_laundry_logistics_event_leg_sequence',
    };
    createLeg.mockRejectedValue(other);

    const error: unknown = await service.createReturnDeliveryLeg(COMMAND).then(
      () => null,
      (e: unknown) => e,
    );

    expect(error).toBe(other);
  });
});

// Review M3: the fee is validated before the transaction, so an invalid fee
// on an invoiced order is the 400 fee error, never the 409 fee-lock error.
describe('LaundryLogisticsService.createReturnDeliveryLeg fee validation order', () => {
  let hasActiveInvoice: jest.Mock;
  let transaction: jest.Mock;
  let createLeg: jest.Mock;
  let service: LaundryLogisticsService;

  beforeEach(() => {
    const manager = {} as EntityManager;
    transaction = jest.fn(
      (run: (m: EntityManager) => Promise<unknown>): Promise<unknown> =>
        run(manager),
    );
    const dataSource = { transaction } as unknown as DataSource;
    const laundryOrders = {
      lockOrderForLogistics: jest.fn().mockResolvedValue(ORDER),
    } as unknown as LaundryOrdersService;
    const reader = {
      findLeg: jest.fn().mockResolvedValue(null),
    } as unknown as LaundryLogisticsReader;
    hasActiveInvoice = jest.fn().mockResolvedValue(true);
    const invoices = { hasActiveInvoice } as unknown as InvoicesService;
    createLeg = jest.fn();
    const writer = { createLeg } as unknown as LaundryLogisticsLegWriter;
    service = new LaundryLogisticsService(
      dataSource,
      laundryOrders,
      invoices,
      writer,
      reader,
      {} as AdminsService,
    );
  });

  it.each([-1, 1.5, 2_147_483_648])(
    'refuses fee %p with the 400 fee error and never reads the fee lock',
    async (feeMinorUnits) => {
      await expect(
        service.createReturnDeliveryLeg({ ...COMMAND, feeMinorUnits }),
      ).rejects.toEqual(
        new BadRequestException(
          'feeMinorUnits must be an integer from 0 to 2147483647',
        ),
      );
      expect(hasActiveInvoice).not.toHaveBeenCalled();
      expect(transaction).not.toHaveBeenCalled();
      expect(createLeg).not.toHaveBeenCalled();
    },
  );

  it('still refuses a valid non-zero fee on an invoiced order with the fee-lock 409', async () => {
    await expect(
      service.createReturnDeliveryLeg({ ...COMMAND, feeMinorUnits: 500 }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(hasActiveInvoice).toHaveBeenCalledTimes(1);
  });
});
