import { Role } from '../../../../platform/auth/domain/role';
import type { LegCreateInput } from '../../../logistics/application/services/laundry-logistics-leg-writer';
import { LaundryFulfillmentType } from '../../domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../domain/laundry-intake-method';

// `tenantId` (#82 Slice decision 4; #87 slice decision 8): the principal's
// tenant via `requireTenantId`, passed through to
// `CustomersService.getCustomer` so cross-tenant intake fails closed exactly
// like a missing customer (RFC §4.5), and stamped on the new order.
//
// Laundry Logistics (Amendment #42; plan decision q): `actorRole` and
// `intakeMethod` are required, so the staff-assignment role check fails
// closed and no caller omits the method (the resolver fills the GraphQL
// default `DROP_OFF`). `collection` is required iff `intakeMethod` is
// `COLLECTION`; `returnDelivery` iff `fulfillmentType` is `DELIVERY`.
export interface ReceiveLaundryOrderCommand {
  actorId: string;
  actorRole: Role;
  tenantId: string;
  customerId: string;
  fulfillmentType: LaundryFulfillmentType;
  intakeMethod: LaundryIntakeMethod;
  collection?: LegCreateInput;
  returnDelivery?: LegCreateInput;
}
