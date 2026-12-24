import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { CustomersModule } from '../customers/customers.module';
import { CustomerLoyaltyService } from './application/services/customer-loyalty.service';
import { CustomerLoyaltyResolver } from './presentation/graphql/customer-loyalty.resolver';

// `modules/loyalty` (Customer History & Loyalty spec §4.5). Informational
// and one-way: it reads billing's `RetainedAmountReader` and the customers
// service, registers no entity, exports nothing, and no other module may
// import it (`tests/loyalty.import-boundary.spec.ts`), so a loyalty fault
// can never reach a payment or a refund (owner decision D3).
@Module({
  imports: [BillingModule, CustomersModule],
  providers: [CustomerLoyaltyService, CustomerLoyaltyResolver],
})
export class LoyaltyModule {}
