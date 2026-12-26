import { Module } from '@nestjs/common';
import { AuditModule } from '../../platform/audit/audit.module';
import { BillingModule } from '../billing/billing.module';
import { CatalogModule } from '../catalog/catalog.module';
import { LaundryModule } from '../laundry/laundry.module';
import { PromotionApplicationService } from './application/services/promotion-application.service';
import { PromotionsService } from './application/services/promotions.service';
import { PromotionsCoreModule } from './promotions-core.module';

// The promotions feature module (Laundry Promotions spec §4.3, §4.12; plan
// P1). Edges: Promotions→{Core, Laundry, Billing, Catalog}.
// `PromotionsCoreModule` registers the entities; `LaundryModule` gives the
// narrow order reads (`lockOrderForPromotion`, `getOrderForPromotion`);
// `BillingModule` the active-invoice check (`InvoicesService.hasActiveInvoice`,
// on the apply / remove transaction's manager);
// `CatalogModule` the tenant-scoped service read (`ServicesService`);
// `AuditModule` the `AUDIT_LOGGER`. Nothing imports this module but
// `AppModule`, so the graph stays acyclic with no `forwardRef`
// (`tests/promotions.module-graph.spec.ts`).
@Module({
  imports: [
    PromotionsCoreModule,
    LaundryModule,
    BillingModule,
    CatalogModule,
    AuditModule,
  ],
  providers: [PromotionApplicationService, PromotionsService],
})
export class PromotionsModule {}
