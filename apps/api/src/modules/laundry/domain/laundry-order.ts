import { LaundryFulfillmentType } from './laundry-fulfillment-type';
import { LaundryIntakeMethod } from './laundry-intake-method';
import { LaundryOrderStatus } from './laundry-order-status';

// The central laundry operational aggregate (spec §4.2). Customer-only —
// `customerId` is a reference-only id (never a `Customer` domain object or
// entity), required and immutable after creation. No `propertyId`. No
// structural reference to Invoice/Payment/Promotion/Delivery/Loyalty.
//
// `status` only ever changes through a transition validated by
// `LaundryOrderStatusTransitionPolicy`. `weightGrams` is `null` until the
// order is weighed and is locked once `PRICED`. `totalMinorUnits` is `null`
// until `PRICED`, then the frozen sum of every line's `amountMinorUnits`.
export interface LaundryOrder {
  id: string;
  // Owning tenant (#87). Authoritative for the order's customer and every
  // line and invoice of the order (slice decision 3, I-1).
  tenantId: string;
  customerId: string;
  fulfillmentType: LaundryFulfillmentType;
  // How the laundry reaches the shop (Amendment #42). Set at intake and
  // immutable afterwards.
  intakeMethod: LaundryIntakeMethod;
  status: LaundryOrderStatus;
  weightGrams: number | null;
  totalMinorUnits: number | null;
  createdAt: Date;
  updatedAt: Date;
}
