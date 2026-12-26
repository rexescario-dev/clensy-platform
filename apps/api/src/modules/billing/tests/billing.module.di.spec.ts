import { getQueryServiceToken } from '@ptc-org/nestjs-query-core';
import { Global, Module } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AUDIT_LOGGER } from '../../../platform/audit/application/audit-logger.port';
import { AuditEventEntity } from '../../../platform/audit/infrastructure/persistence/audit-event.entity';
import { AddOnsService } from '../../catalog/application/services/add-ons.service';
import { PricingRulesService } from '../../catalog/application/services/pricing-rules.service';
import { ServicesService } from '../../catalog/application/services/services.service';
import { CatalogModule } from '../../catalog/catalog.module';
import { CustomersModule } from '../../customers/customers.module';
import { CustomersService } from '../../customers/application/services/customers.service';
import { PropertiesService } from '../../customers/application/services/properties.service';
import { LaundryModule } from '../../laundry/laundry.module';
import { LaundryOrdersService } from '../../laundry/application/services/laundry-orders.service';
import { LaundryLogisticsLegWriter } from '../../logistics/application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from '../../logistics/application/services/laundry-logistics-reader';
import { LogisticsCoreModule } from '../../logistics/logistics-core.module';
import { AppliedDiscountReader } from '../../promotions/application/services/applied-discount-reader';
import { PromotionsCoreModule } from '../../promotions/promotions-core.module';
import { InvoicePaymentWriter } from '../application/services/invoice-payment-writer';
import { InvoicesService } from '../application/services/invoices.service';
import { RetainedAmountReader } from '../application/services/retained-amount-reader';
import { BillingModule } from '../billing.module';
import { InvoiceEntity } from '../infrastructure/persistence/invoice.entity';
import { InvoiceLineEntity } from '../infrastructure/persistence/invoice-line.entity';

@Global()
@Module({
  exports: [DataSource],
  providers: [{ provide: DataSource, useValue: {} }],
})
class FakeGlobalDataSourceModule {}

@Module({
  exports: [CustomersService, PropertiesService],
  providers: [
    { provide: CustomersService, useValue: {} },
    { provide: PropertiesService, useValue: {} },
  ],
})
class FakeCustomersModule {}

@Module({
  exports: [PricingRulesService, ServicesService, AddOnsService],
  providers: [
    { provide: PricingRulesService, useValue: {} },
    { provide: ServicesService, useValue: { getServicesByIds: jest.fn() } },
    { provide: AddOnsService, useValue: { getAddOnsByIds: jest.fn() } },
  ],
})
class FakeCatalogModule {}

@Module({
  exports: [LaundryOrdersService],
  providers: [
    {
      provide: LaundryOrdersService,
      useValue: { lockOrderForInvoicing: jest.fn() },
    },
  ],
})
class FakeLaundryModule {}

// The logistics core also pulls in `AdminsModule`'s and its own
// repositories; billing needs only the reader (#42 plan decision a, y).
@Module({
  exports: [LaundryLogisticsLegWriter, LaundryLogisticsReader],
  providers: [
    { provide: LaundryLogisticsLegWriter, useValue: {} },
    {
      provide: LaundryLogisticsReader,
      useValue: { listFeesForInvoicing: jest.fn() },
    },
  ],
})
class FakeLogisticsCoreModule {}

// The promotions core registers the promotion entities; billing needs only
// the reader (Laundry Promotions plan P1, P4).
@Module({
  exports: [AppliedDiscountReader],
  providers: [
    {
      provide: AppliedDiscountReader,
      useValue: { findForInvoicing: jest.fn() },
    },
  ],
})
class FakePromotionsCoreModule {}

// BillingModule imports Laundry/Catalog/Customers/LogisticsCore for their
// application SERVICES only — never their entities (#38 spec §4.1; #42 plan
// decision a). This proves the module resolves `InvoicesService` with those
// modules faked out.
describe('BillingModule — module-internal DI wiring', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [FakeGlobalDataSourceModule, BillingModule],
    })
      .overrideModule(LaundryModule)
      .useModule(FakeLaundryModule)
      .overrideModule(CustomersModule)
      .useModule(FakeCustomersModule)
      .overrideModule(CatalogModule)
      .useModule(FakeCatalogModule)
      .overrideModule(LogisticsCoreModule)
      .useModule(FakeLogisticsCoreModule)
      .overrideModule(PromotionsCoreModule)
      .useModule(FakePromotionsCoreModule)
      .overrideProvider(getRepositoryToken(InvoiceEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      .overrideProvider(getRepositoryToken(InvoiceLineEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      .overrideProvider(getQueryServiceToken(InvoiceEntity))
      .useValue({ query: jest.fn(), queryRelations: jest.fn() })
      .overrideProvider(getQueryServiceToken(InvoiceLineEntity))
      .useValue({ query: jest.fn() })
      .overrideProvider(getRepositoryToken(AuditEventEntity))
      .useValue({ create: jest.fn(), save: jest.fn() })
      .compile();
  });

  it('resolves InvoicesService without registering Laundry/Catalog/Customers entities', () => {
    expect(moduleRef.get(InvoicesService)).toBeInstanceOf(InvoicesService);
  });

  it('injects the LaundryLogisticsReader exported by the imported LogisticsCoreModule', () => {
    const reader = moduleRef.get(LaundryLogisticsReader);
    // Element access reaches the private constructor parameter.
    expect(moduleRef.get(InvoicesService)['logisticsReader']).toBe(reader);
    expect(
      Reflect.getMetadata('imports', BillingModule) as unknown[],
    ).toContain(LogisticsCoreModule);
  });

  it('injects the AppliedDiscountReader exported by the imported PromotionsCoreModule', () => {
    const reader = moduleRef.get(AppliedDiscountReader);
    expect(moduleRef.get(InvoicesService)['discountReader']).toBe(reader);
    expect(
      Reflect.getMetadata('imports', BillingModule) as unknown[],
    ).toContain(PromotionsCoreModule);
  });

  it('resolves AUDIT_LOGGER from the imported AuditModule', () => {
    expect(moduleRef.get(AUDIT_LOGGER)).toBeDefined();
  });

  it('provides and exports InvoicePaymentWriter', () => {
    expect(moduleRef.get(InvoicePaymentWriter)).toBeInstanceOf(
      InvoicePaymentWriter,
    );
    expect(
      Reflect.getMetadata('exports', BillingModule) as unknown[],
    ).toContain(InvoicePaymentWriter);
  });

  it('provides and exports RetainedAmountReader', () => {
    expect(moduleRef.get(RetainedAmountReader)).toBeInstanceOf(
      RetainedAmountReader,
    );
    expect(
      Reflect.getMetadata('exports', BillingModule) as unknown[],
    ).toContain(RetainedAmountReader);
  });
});
