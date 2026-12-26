import { LaundryOrderStatus } from '../../domain/laundry-order-status';

// Read-only projection of a `LaundryOrder`, returned by
// `LaundryOrdersService.lockOrderForPromotion` and `getOrderForPromotion`.
// Laundry's read contract for its consumers: callers import this type and the
// service, never a laundry entity or repository.
//
// `baseServiceId` is the `serviceId` of the order's base-service line (the
// line with a `serviceId`; add-on lines carry an `addOnId` and are ignored).
// It is null while the order has no base line (not yet priced).
export interface LaundryOrderForPromotion {
  id: string;
  tenantId: string;
  customerId: string;
  status: LaundryOrderStatus;
  totalMinorUnits: number | null;
  weightGrams: number | null;
  baseServiceId: string | null;
}
