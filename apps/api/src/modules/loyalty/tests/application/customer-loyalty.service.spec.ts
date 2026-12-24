import type { RetainedAmountReader } from '../../../billing/application/services/retained-amount-reader';
import type { CustomersService } from '../../../customers/application/services/customers.service';
import { CustomerLoyaltyService } from '../../application/services/customer-loyalty.service';

describe('CustomerLoyaltyService', () => {
  const getCustomer = jest.fn();
  const listRetainedByOrder = jest.fn();
  const service = new CustomerLoyaltyService(
    { getCustomer } as unknown as CustomersService,
    { listRetainedByOrder } as unknown as RetainedAmountReader,
  );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('turns billing’s retained amounts into the figures', async () => {
    getCustomer.mockResolvedValue({ id: 'cust-1' });
    listRetainedByOrder.mockResolvedValue([
      { laundryOrderId: 'a', retainedMinorUnits: 90_000 },
      { laundryOrderId: 'b', retainedMinorUnits: 0 },
    ]);
    await expect(service.getFigures('cust-1', 't-1')).resolves.toEqual({
      lifetimeSpendMinorUnits: 90_000,
      paidTransactionCount: 1,
    });
    expect(getCustomer).toHaveBeenCalledWith('cust-1', 't-1');
    expect(listRetainedByOrder).toHaveBeenCalledWith('cust-1', 't-1');
  });

  it('answers 0 and 0 for a customer with no orders', async () => {
    getCustomer.mockResolvedValue({ id: 'cust-1' });
    listRetainedByOrder.mockResolvedValue([]);
    await expect(service.getFigures('cust-1', 't-1')).resolves.toEqual({
      lifetimeSpendMinorUnits: 0,
      paidTransactionCount: 0,
    });
  });

  it('answers null for a missing customer, with no billing read', async () => {
    getCustomer.mockResolvedValue(null);
    await expect(service.getFigures('cust-x', 't-1')).resolves.toBeNull();
    expect(listRetainedByOrder).not.toHaveBeenCalled();
  });

  it('answers null for a principal with no tenant, with no query at all', async () => {
    await expect(service.getFigures('cust-1', null)).resolves.toBeNull();
    expect(getCustomer).not.toHaveBeenCalled();
    expect(listRetainedByOrder).not.toHaveBeenCalled();
  });
});
