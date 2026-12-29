import { Global, Module, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { BilledAmountsReader } from '../../billing/application/services/billed-amounts-reader';
import { BillingModule } from '../../billing/billing.module';
import { CustomerNamesReader } from '../../customers/application/services/customer-names-reader';
import { CustomersModule } from '../../customers/customers.module';
import { LaundryActivityReader } from '../../laundry/application/services/laundry-activity-reader';
import { LaundryModule } from '../../laundry/laundry.module';
import { LogisticsEventCountsReader } from '../../logistics/application/services/logistics-event-counts-reader';
import { LogisticsCoreModule } from '../../logistics/logistics-core.module';
import { PaymentSumsReader } from '../../payments/application/services/payment-sums-reader';
import { PaymentsModule } from '../../payments/payments.module';
import { AppliedPromotionReader } from '../../promotions/application/services/applied-promotion-reader';
import { PromotionsCoreModule } from '../../promotions/promotions-core.module';
import { LaundryListReportsService } from '../application/services/laundry-list-reports.service';
import { LaundrySummaryReportsService } from '../application/services/laundry-summary-reports.service';
import { ReportRequestBatch } from '../application/services/report-request-batch';
import { ReportSnapshot } from '../application/services/report-snapshot';
import { LaundryReportsResolver } from '../presentation/graphql/laundry-reports.resolver';
import { ReportBatchPlugin } from '../presentation/graphql/report-batch.plugin';
import { ReportingModule } from '../reporting.module';

function fakeModule(...tokens: Type[]): Type {
  @Module({
    exports: tokens,
    providers: tokens.map((provide) => ({ provide, useValue: {} })),
  })
  class FakeModule {}
  return FakeModule;
}

// `TypeOrmModule.forRoot` provides the DataSource globally.
@Global()
@Module({
  exports: [DataSource],
  providers: [{ provide: DataSource, useValue: {} }],
})
class FakeDatabaseModule {}

// B2 (#43 plan P1). The fakes offer only the exported readers, so a new
// dependency on anything else of an owning module fails here.
describe('ReportingModule — module-internal DI wiring', () => {
  it('resolves with only the readers of its six imports and a DataSource', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [FakeDatabaseModule, ReportingModule],
    })
      .overrideModule(BillingModule)
      .useModule(fakeModule(BilledAmountsReader))
      .overrideModule(PaymentsModule)
      .useModule(fakeModule(PaymentSumsReader))
      .overrideModule(LaundryModule)
      .useModule(fakeModule(LaundryActivityReader))
      .overrideModule(CustomersModule)
      .useModule(fakeModule(CustomerNamesReader))
      .overrideModule(PromotionsCoreModule)
      .useModule(fakeModule(AppliedPromotionReader))
      .overrideModule(LogisticsCoreModule)
      .useModule(fakeModule(LogisticsEventCountsReader))
      .compile();
    for (const service of [
      LaundryListReportsService,
      LaundryReportsResolver,
      LaundrySummaryReportsService,
      ReportBatchPlugin,
      ReportRequestBatch,
      ReportSnapshot,
    ]) {
      expect(moduleRef.get<unknown>(service)).toBeInstanceOf(service);
    }
  });

  it('imports the six owning modules only, and exports nothing', () => {
    expect(Reflect.getMetadata('imports', ReportingModule)).toEqual([
      BillingModule,
      PaymentsModule,
      LaundryModule,
      CustomersModule,
      PromotionsCoreModule,
      LogisticsCoreModule,
    ]);
    expect(Reflect.getMetadata('exports', ReportingModule)).toBeUndefined();
  });
});
