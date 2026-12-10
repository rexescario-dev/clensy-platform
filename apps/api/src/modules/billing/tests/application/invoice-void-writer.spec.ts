import type { EntityManager } from 'typeorm';
import { InvoiceVoidWriter } from '../../application/services/invoice-void-writer';

const SQL =
  'UPDATE "invoice_entity" SET "paymentStatus" = \'VOID\', "voidedAt" = now(), "voidedByStaffId" = $1, "voidReason" = $2 WHERE "id" = $3 AND "tenantId" = $4 AND "paymentStatus" <> \'VOID\'';

describe('InvoiceVoidWriter (#222 planning decision a)', () => {
  const writer = new InvoiceVoidWriter();
  const query = jest.fn();
  const manager = { query } as unknown as EntityManager;
  const apply = () =>
    writer.applyVoid(
      manager,
      { id: 'inv-1', tenantId: 't-1' },
      { voidedByStaffId: 'staff-1', voidReason: 'Wrong terms' },
    );

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('writes VOID and the three void fields in one guarded UPDATE', async () => {
    query.mockResolvedValue([[], 1]);

    await apply();

    expect(query).toHaveBeenCalledTimes(1);
    expect(query).toHaveBeenCalledWith(SQL, [
      'staff-1',
      'Wrong terms',
      'inv-1',
      't-1',
    ]);
  });

  it.each([0, 2])('throws when %d rows are affected', async (count) => {
    query.mockResolvedValue([[], count]);
    await expect(apply()).rejects.toThrow(/exactly one/);
  });
});
