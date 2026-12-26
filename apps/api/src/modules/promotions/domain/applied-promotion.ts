import { PromotionDiscountType } from './promotion-discount-type';

// A promotion applied to an order (spec §4.2). The snapshot fields never
// change after insertion (invariant A1); removal only fills removedAt/By.
export interface AppliedPromotion {
  id: string;
  tenantId: string;
  laundryOrderId: string;
  customerId: string;
  // Soft pointer, no foreign key; null only for a future promotion deletion.
  promotionId: string | null;
  name: string;
  code: string | null;
  discountType: PromotionDiscountType;
  discountValue: number;
  discountBaseMinorUnits: number;
  // 0 <= discountMinorUnits <= discountBaseMinorUnits (invariant A3).
  discountMinorUnits: number;
  appliedAt: Date;
  appliedBy: string;
  removedAt: Date | null;
  removedBy: string | null;
}
