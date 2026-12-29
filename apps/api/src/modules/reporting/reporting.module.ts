import { Module } from '@nestjs/common';
import { BillingModule } from '../billing/billing.module';
import { CustomersModule } from '../customers/customers.module';
import { LaundryModule } from '../laundry/laundry.module';
import { LogisticsCoreModule } from '../logistics/logistics-core.module';
import { PaymentsModule } from '../payments/payments.module';
import { PromotionsCoreModule } from '../promotions/promotions-core.module';
import { LaundryListReportsService } from './application/services/laundry-list-reports.service';
import { LaundrySummaryReportsService } from './application/services/laundry-summary-reports.service';
import { ReportRequestBatch } from './application/services/report-request-batch';
import { ReportSnapshot } from './application/services/report-snapshot';
import { LaundryReportsResolver } from './presentation/graphql/laundry-reports.resolver';
import { ReportBatchPlugin } from './presentation/graphql/report-batch.plugin';

// `modules/reporting` (Laundry reporting spec §4.10). It has no table: it
// reads each owning module's exported reader, and never their tables. It
// exports nothing, and only `AppModule` may import it
// (`tests/reporting.import-boundary.spec.ts`).
@Module({
  imports: [
    BillingModule,
    PaymentsModule,
    LaundryModule,
    CustomersModule,
    PromotionsCoreModule,
    LogisticsCoreModule,
  ],
  providers: [
    LaundryListReportsService,
    LaundryReportsResolver,
    LaundrySummaryReportsService,
    ReportBatchPlugin,
    ReportRequestBatch,
    ReportSnapshot,
  ],
})
export class ReportingModule {}
