import { EntityManager, IsNull } from 'typeorm';
import { AppliedDiscountReader } from '../../application/services/applied-discount-reader';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import { AppliedPromotionEntity } from '../../infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../../infrastructure/persistence/promotion.entity';

// `AppliedDiscountReader.findForInvoicing` (Laundry Promotions spec §4.8,
// A1; plan P4): billing's one read of the order's applied discount, on the
// generation transaction's manager, from the applied row's snapshot only.
describe('AppliedDiscountReader', () => {
  let manager: { findOne: jest.Mock };
  let reader: AppliedDiscountReader;

  const appliedRow = (over: Partial<AppliedPromotionEntity> = {}) =>
    ({
      id: 'applied-1',
      customerId: 'cust-1',
      laundryOrderId: 'order-1',
      promotionId: 'promo-1',
      tenantId: 't-a',
      appliedAt: new Date('2026-12-01T00:00:00Z'),
      appliedBy: 'admin-1',
      code: 'WELCOME10',
      discountBaseMinorUnits: 1700,
      discountMinorUnits: 170,
      discountType: PromotionDiscountType.PERCENTAGE,
      discountValue: 1000,
      name: 'Welcome 10%',
      removedAt: null,
      removedBy: null,
      ...over,
    }) as AppliedPromotionEntity;

  beforeEach(() => {
    manager = { findOne: jest.fn().mockResolvedValue(appliedRow()) };
    reader = new AppliedDiscountReader();
  });

  const find = () =>
    reader.findForInvoicing(
      manager as unknown as EntityManager,
      'order-1',
      't-a',
    );

  it('reads the in-effect applied row for the order in the tenant, on the caller manager', async () => {
    await find();
    expect(manager.findOne).toHaveBeenCalledTimes(1);
    expect(manager.findOne).toHaveBeenCalledWith(AppliedPromotionEntity, {
      where: {
        laundryOrderId: 'order-1',
        tenantId: 't-a',
        removedAt: IsNull(),
      },
    });
  });

  it('returns the snapshot discount, the applied row id and "name (CODE)"', async () => {
    await expect(find()).resolves.toEqual({
      appliedPromotionId: 'applied-1',
      description: 'Welcome 10% (WELCOME10)',
      discountMinorUnits: 170,
    });
  });

  it('describes a code-less promotion by its name alone', async () => {
    manager.findOne.mockResolvedValue(appliedRow({ code: null }));
    await expect(find()).resolves.toEqual({
      appliedPromotionId: 'applied-1',
      description: 'Welcome 10%',
      discountMinorUnits: 170,
    });
  });

  it('returns null when the order has no in-effect applied promotion', async () => {
    manager.findOne.mockResolvedValue(null);
    await expect(find()).resolves.toBeNull();
  });

  it('never reads the live promotion (A1: the snapshot decides)', async () => {
    await find();
    expect(
      manager.findOne.mock.calls.some(([entity]) => entity === PromotionEntity),
    ).toBe(false);
  });
});
