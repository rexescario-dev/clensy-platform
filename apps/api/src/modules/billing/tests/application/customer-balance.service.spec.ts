import { In, Not } from 'typeorm';
import type { Repository } from 'typeorm';
import type { CustomersService } from '../../../customers/application/services/customers.service';
import { CustomerBalanceService } from '../../application/services/customer-balance.service';
import { InvoicePaymentStatus } from '../../domain/invoice-payment-status';
import type { InvoiceEntity } from '../../infrastructure/persistence/invoice.entity';

describe('CustomerBalanceService', () => {
  const getCustomer = jest.fn();
  const find = jest.fn();
  const service = new CustomerBalanceService(
    { getCustomer } as unknown as CustomersService,
    { find } as unknown as Repository<InvoiceEntity>,
  );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('reads only the customer’s receivable invoices in the tenant, with one query', async () => {
    getCustomer.mockResolvedValue({ id: 'cust-1' });
    find.mockResolvedValue([
      { amountPaidMinorUnits: 120_000, totalMinorUnits: 100_000 },
      { amountPaidMinorUnits: 0, totalMinorUnits: 50_000 },
    ]);

    await expect(service.getBalance('cust-1', 't-1')).resolves.toEqual({
      creditMinorUnits: 20_000,
      outstandingMinorUnits: 50_000,
    });
    expect(getCustomer).toHaveBeenCalledWith('cust-1', 't-1');
    expect(find).toHaveBeenCalledTimes(1);
    expect(find).toHaveBeenCalledWith({
      select: { id: true, amountPaidMinorUnits: true, totalMinorUnits: true },
      where: {
        customerId: 'cust-1',
        tenantId: 't-1',
        paymentStatus: Not(
          In([InvoicePaymentStatus.REFUNDED, InvoicePaymentStatus.VOID]),
        ),
      },
    });
  });

  it('answers 0 and 0 for a customer with no invoices', async () => {
    getCustomer.mockResolvedValue({ id: 'cust-1' });
    find.mockResolvedValue([]);
    await expect(service.getBalance('cust-1', 't-1')).resolves.toEqual({
      creditMinorUnits: 0,
      outstandingMinorUnits: 0,
    });
  });

  it('answers null for a missing customer, with no invoice query', async () => {
    getCustomer.mockResolvedValue(null);
    await expect(service.getBalance('cust-x', 't-1')).resolves.toBeNull();
    expect(find).not.toHaveBeenCalled();
  });

  it('answers null for a principal with no tenant, with no query at all', async () => {
    await expect(service.getBalance('cust-1', null)).resolves.toBeNull();
    expect(getCustomer).not.toHaveBeenCalled();
    expect(find).not.toHaveBeenCalled();
  });
});
