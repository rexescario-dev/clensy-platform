import { LaundryOrderStatus } from '../../../laundry/domain/laundry-order-status';
import { orderBillability } from '../../domain/invoice-billability';

const EXCLUDED = new Set<LaundryOrderStatus>([
  LaundryOrderStatus.AWAITING_COLLECTION,
  LaundryOrderStatus.CANCELLED,
  LaundryOrderStatus.REJECTED,
  LaundryOrderStatus.LOST,
  LaundryOrderStatus.DAMAGED,
  LaundryOrderStatus.REFUNDED,
]);

describe('orderBillability (promotions plan P2, R5)', () => {
  describe.each(Object.values(LaundryOrderStatus))('status %s', (status) => {
    it('is NOT_PRICED without a total, whatever the status', () => {
      expect(orderBillability(status, null)).toBe('NOT_PRICED');
    });

    it('with a total, is decided by the status alone', () => {
      expect(orderBillability(status, 1000)).toBe(
        EXCLUDED.has(status) ? 'EXCLUDED_STATUS' : 'BILLABLE',
      );
    });
  });

  it('treats a total of 0 as priced', () => {
    expect(orderBillability(LaundryOrderStatus.PRICED, 0)).toBe('BILLABLE');
  });
});
