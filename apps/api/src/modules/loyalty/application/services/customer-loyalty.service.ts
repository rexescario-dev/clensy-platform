import { Injectable } from '@nestjs/common';
import { RetainedAmountReader } from '../../../billing/application/services/retained-amount-reader';
import { CustomersService } from '../../../customers/application/services/customers.service';
import {
  computeLoyaltyFigures,
  LoyaltyFigures,
} from '../../domain/loyalty-figures';

// One customer's loyalty figures, calculated on each read (spec §4.4, owner
// decision D2). Billing supplies the money; customers only tells a missing
// customer from one with no orders (§4.5).
@Injectable()
export class CustomerLoyaltyService {
  constructor(
    private readonly customersService: CustomersService,
    private readonly retainedAmountReader: RetainedAmountReader,
  ) {}

  // `null` for a missing customer; another tenant's customer is missing.
  async getFigures(
    customerId: string,
    tenantId: string | null,
  ): Promise<LoyaltyFigures | null> {
    if (tenantId === null) {
      return null;
    }
    const customer = await this.customersService.getCustomer(
      customerId,
      tenantId,
    );
    if (!customer) {
      return null;
    }
    return computeLoyaltyFigures(
      await this.retainedAmountReader.listRetainedByOrder(customerId, tenantId),
    );
  }
}
