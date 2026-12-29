import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../../platform/audit/audit.module';
import { AdminsModule } from '../admins/admins.module';
import { CustomersModule } from '../customers/customers.module';
import { LaundryLogisticsLegWriter } from './application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from './application/services/laundry-logistics-reader';
import { LogisticsEventCountsReader } from './application/services/logistics-event-counts-reader';
import { LaundryLogisticsEventEntity } from './infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from './infrastructure/persistence/laundry-logistics.entity';

// The logistics core (Laundry Logistics spec §4.1; plan decision a). It
// registers the two logistics entities (so `autoLoadEntities` and the test
// fixtures see them) and exports the leg writer and the reader. It imports
// `AuditModule` (the writer's `AUDIT_LOGGER`), `CustomersModule`
// (`PropertiesService.getPropertyForCopy`, decision l) and `AdminsModule`
// (`AdminsService.findAssignableStaff`, decision k), and nothing from
// laundry or billing: `LaundryModule` (and, from Task 7, `BillingModule`)
// import it, so the graph stays acyclic with no `forwardRef`
// (`tests/logistics.module-graph.spec.ts`). `AppModule` reaches it only
// through those imports.
@Module({
  exports: [
    LaundryLogisticsLegWriter,
    LaundryLogisticsReader,
    LogisticsEventCountsReader,
  ],
  imports: [
    TypeOrmModule.forFeature([
      LaundryLogisticsEntity,
      LaundryLogisticsEventEntity,
    ]),
    AuditModule,
    CustomersModule,
    AdminsModule,
  ],
  providers: [
    LaundryLogisticsLegWriter,
    LaundryLogisticsReader,
    LogisticsEventCountsReader,
  ],
})
export class LogisticsCoreModule {}
