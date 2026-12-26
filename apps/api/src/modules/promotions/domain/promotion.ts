import { PromotionDiscountType } from './promotion-discount-type';
import { PromotionStatus } from './promotion-status';

// Tenant-owned master data (spec §4.1). Money is integer minor units;
// PERCENTAGE values are basis points.
export interface Promotion {
  id: string;
  tenantId: string;
  name: string;
  code: string | null;
  discountType: PromotionDiscountType;
  discountValue: number;
  startsAt: Date;
  endsAt: Date | null;
  status: PromotionStatus;
  minOrderAmountMinorUnits: number | null;
  minWeightGrams: number | null;
  serviceId: string | null;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  // Maintained only by apply and remove (invariant P1).
  redemptionCount: number;
  createdAt: Date;
  updatedAt: Date;
}
