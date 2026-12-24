import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { RetainedAmountReader } from '../../billing/application/services/retained-amount-reader';
import { BillingModule } from '../../billing/billing.module';
import { CustomersService } from '../../customers/application/services/customers.service';
import { CustomersModule } from '../../customers/customers.module';
import { CustomerLoyaltyService } from '../application/services/customer-loyalty.service';
import { LoyaltyModule } from '../loyalty.module';

@Module({
  exports: [RetainedAmountReader],
  providers: [{ provide: RetainedAmountReader, useValue: {} }],
})
class FakeBillingModule {}

@Module({
  exports: [CustomersService],
  providers: [{ provide: CustomersService, useValue: {} }],
})
class FakeCustomersModule {}

// Loyalty needs two exported services and nothing else: no repository, no
// entity, no `DataSource` (spec §4.5). A new dependency fails here.
describe('LoyaltyModule — module-internal DI wiring', () => {
  it('resolves with only RetainedAmountReader and CustomersService', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [LoyaltyModule],
    })
      .overrideModule(BillingModule)
      .useModule(FakeBillingModule)
      .overrideModule(CustomersModule)
      .useModule(FakeCustomersModule)
      .compile();
    expect(moduleRef.get(CustomerLoyaltyService)).toBeInstanceOf(
      CustomerLoyaltyService,
    );
  });

  it('imports BillingModule and CustomersModule only, and exports nothing', () => {
    expect(Reflect.getMetadata('imports', LoyaltyModule)).toEqual([
      BillingModule,
      CustomersModule,
    ]);
    expect(Reflect.getMetadata('exports', LoyaltyModule)).toBeUndefined();
  });
});
