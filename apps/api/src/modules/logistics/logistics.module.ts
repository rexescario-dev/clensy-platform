import { Module } from '@nestjs/common';
import { AuditModule } from '../../platform/audit/audit.module';
import { AdminsModule } from '../admins/admins.module';
import { BillingModule } from '../billing/billing.module';
import { LaundryModule } from '../laundry/laundry.module';
import { LaundryLogisticsService } from './application/services/laundry-logistics.service';
import { LogisticsCoreModule } from './logistics-core.module';
import { LogisticsResolver } from './presentation/graphql/logistics.resolver';

// The logistics commands (Laundry Logistics spec §4.1, §4.5; plan decision
// a). Edges: Logistics→{Core, Laundry, Billing}. `LogisticsCoreModule`
// gives the leg writer and the reader; `LaundryModule` the narrow order
// service (`lockOrderForLogistics`, `transitionForLogistics`, decision c);
// `BillingModule` the fee lock read (`InvoicesService.hasActiveInvoice`,
// decision z); `AdminsModule` the staff reads (decision k). Nothing imports
// this module but `AppModule`, so the graph stays acyclic with no
// `forwardRef` (`tests/logistics.module-graph.spec.ts`). `LogisticsResolver`
// serves the spec §4.9 GraphQL surface.
@Module({
  exports: [LaundryLogisticsService],
  imports: [
    LogisticsCoreModule,
    LaundryModule,
    BillingModule,
    AdminsModule,
    AuditModule,
  ],
  providers: [LaundryLogisticsService, LogisticsResolver],
})
export class LogisticsModule {}
