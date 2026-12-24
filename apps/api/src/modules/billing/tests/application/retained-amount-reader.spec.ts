import type { DataSource } from 'typeorm';
import { RetainedAmountReader } from '../../application/services/retained-amount-reader';

describe('RetainedAmountReader', () => {
  const query = jest.fn();
  const reader = new RetainedAmountReader({ query } as unknown as DataSource);

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('sums net paid per order over active invoices, scoped by customer and tenant', async () => {
    query.mockResolvedValue([
      { laundryOrderId: 'order-1', retainedMinorUnits: '90000' },
      { laundryOrderId: 'order-2', retainedMinorUnits: '0' },
    ]);

    await expect(reader.listRetainedByOrder('cust-1', 't-1')).resolves.toEqual([
      { laundryOrderId: 'order-1', retainedMinorUnits: 90_000 },
      { laundryOrderId: 'order-2', retainedMinorUnits: 0 },
    ]);
    expect(query).toHaveBeenCalledTimes(1);
    const [sql, parameters] = query.mock.calls[0] as [string, unknown[]];
    expect(sql).toMatch(/SUM\("amountPaidMinorUnits"\)::text/);
    expect(sql).toMatch(/"customerId" = \$1/);
    expect(sql).toMatch(/"tenantId" = \$2/);
    expect(sql).toMatch(/"paymentStatus" <> 'VOID'/);
    expect(sql).toMatch(/GROUP BY "laundryOrderId"/);
    expect(parameters).toEqual(['cust-1', 't-1']);
  });

  it('throws rather than return a sum that is not a safe integer', async () => {
    query.mockResolvedValue([
      { laundryOrderId: 'order-1', retainedMinorUnits: '9007199254740992' },
    ]);
    await expect(reader.listRetainedByOrder('cust-1', 't-1')).rejects.toThrow(
      RangeError,
    );
  });
});
