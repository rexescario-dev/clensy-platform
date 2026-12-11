import type { JsonValue } from '../../../../platform/audit/domain/json-value';
import { LaundryFulfillmentType } from '../../domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../domain/laundry-intake-method';
import { LaundryOrderStatus } from '../../domain/laundry-order-status';

// The projection of a locked laundry order that the logistics module sees
// (spec §4.7, plan decision c). Plain data: logistics never receives a
// laundry entity.
export interface LaundryOrderForLogistics {
  id: string;
  tenantId: string;
  customerId: string;
  status: LaundryOrderStatus;
  fulfillmentType: LaundryFulfillmentType;
  intakeMethod: LaundryIntakeMethod;
}

// What `LaundryOrdersService.transitionForLogistics` takes.
export interface LogisticsTransition {
  orderId: string;
  tenantId: string;
  expectedStatus: LaundryOrderStatus;
  targetStatus: LaundryOrderStatus;
  action: string;
  actorId: string;
  metadata?: Record<string, JsonValue>;
}
