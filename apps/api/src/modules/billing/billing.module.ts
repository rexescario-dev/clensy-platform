import { NestjsQueryGraphQLModule } from '@ptc-org/nestjs-query-graphql';
import { NestjsQueryTypeOrmModule } from '@ptc-org/nestjs-query-typeorm';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditModule } from '../../platform/audit/audit.module';
import { CatalogModule } from '../catalog/catalog.module';
import { CustomersModule } from '../customers/customers.module';
import { LaundryModule } from '../laundry/laundry.module';
import { LogisticsCoreModule } from '../logistics/logistics-core.module';
import { PromotionsCoreModule } from '../promotions/promotions-core.module';
import { BilledAmountsReader } from './application/services/billed-amounts-reader';
import { CustomerBalanceService } from './application/services/customer-balance.service';
import { InvoicePaymentWriter } from './application/services/invoice-payment-writer';
import { InvoiceVoidWriter } from './application/services/invoice-void-writer';
import { InvoicesService } from './application/services/invoices.service';
import { RetainedAmountReader } from './application/services/retained-amount-reader';
import { InvoiceEntity } from './infrastructure/persistence/invoice.entity';
import { InvoiceLineEntity } from './infrastructure/persistence/invoice-line.entity';
import { InvoiceReadResolver } from './presentation/graphql/invoice-read.resolver';
import { CustomerBalanceResolver } from './presentation/graphql/customer-balance.resolver';
import { InvoiceResolver } from './presentation/graphql/invoice.resolver';
import { InvoiceType } from './presentation/graphql/invoice.type';
import { InvoiceLineType } from './presentation/graphql/invoice-line.type';

// `modules/billing` (#38 spec §4.1). Depends on `LaundryModule` /
// `CatalogModule` / `CustomersModule` / `LogisticsCoreModule` for their
// exported application services only — it never registers `LaundryOrderEntity` / `CustomerEntity`
// / any catalog entity on any `forFeature`; their owning modules stay their
// sole registrants (the `laundry.module.ts` precedent).
//
// `InvoiceLineEntity` / `InvoiceLineType` ARE registered so the nested
// `Invoice.lines` offset connection resolves (the `LaundryOrderLine` /
// `Checklist.items` precedent).
//
// `LogisticsCoreModule` (Laundry Logistics spec §4.1, §4.8; #42 plan
// decision a) supplies `LaundryLogisticsReader.listFeesForInvoicing`. Billing
// imports the core, never `LogisticsModule` (which imports billing), so the
// graph stays acyclic with no `forwardRef`
// (`logistics/tests/logistics.module-graph.spec.ts`).
//
// `PromotionsCoreModule` (Laundry Promotions spec §4.8, §4.12; #40 plan
// P1, P4) supplies `AppliedDiscountReader.findForInvoicing`. Billing imports
// the core, never `PromotionsModule` (which imports billing), and nothing
// else from promotions (`promotions/tests/promotions.module-graph.spec.ts`).
//
// `RetainedAmountReader` is exported for `modules/loyalty`, which imports
// this module; billing never imports loyalty (Customer History & Loyalty
// spec §4.5, `loyalty/tests/loyalty.import-boundary.spec.ts`).
@Module({
  exports: [
    InvoicesService,
    InvoicePaymentWriter,
    RetainedAmountReader,
    BilledAmountsReader,
  ],
  imports: [
    TypeOrmModule.forFeature([InvoiceEntity, InvoiceLineEntity]),
    NestjsQueryTypeOrmModule.forFeature([InvoiceEntity, InvoiceLineEntity]),
    NestjsQueryGraphQLModule.forFeature({
      dtos: [{ DTOClass: InvoiceType }, { DTOClass: InvoiceLineType }],
    }),
    AuditModule,
    LaundryModule,
    CatalogModule,
    CustomersModule,
    LogisticsCoreModule,
    PromotionsCoreModule,
  ],
  providers: [
    InvoicesService,
    CustomerBalanceService,
    InvoicePaymentWriter,
    InvoiceVoidWriter,
    RetainedAmountReader,
    BilledAmountsReader,
    InvoiceReadResolver,
    InvoiceResolver,
    CustomerBalanceResolver,
  ],
})
export class BillingModule {}
