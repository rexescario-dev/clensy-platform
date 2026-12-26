import { getQueryServiceToken } from '@ptc-org/nestjs-query-core';
import { Global, Module } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AUDIT_LOGGER } from '../../../platform/audit/application/audit-logger.port';
import { AuditEventEntity } from '../../../platform/audit/infrastructure/persistence/audit-event.entity';
import { InvoicesService } from '../../billing/application/services/invoices.service';
import { BillingModule } from '../../billing/billing.module';
import { ServicesService } from '../../catalog/application/services/services.service';
import { CatalogModule } from '../../catalog/catalog.module';
import { LaundryOrdersService } from '../../laundry/application/services/laundry-orders.service';
import { LaundryModule } from '../../laundry/laundry.module';
import { AppliedDiscountReader } from '../application/services/applied-discount-reader';
import { PromotionApplicationService } from '../application/services/promotion-application.service';
import { PromotionsService } from '../application/services/promotions.service';
import { AppliedPromotionEntity } from '../infrastructure/persistence/applied-promotion.entity';
import { PromotionEntity } from '../infrastructure/persistence/promotion.entity';
import { PromotionsCoreModule } from '../promotions-core.module';
import { PromotionsModule } from '../promotions.module';

@Global()
@Module({
  exports: [DataSource],
  providers: [{ provide: DataSource, useValue: {} }],
})
class FakeGlobalDataSourceModule {}

@Module({
  exports: [LaundryOrdersService],
  providers: [{ provide: LaundryOrdersService, useValue: {} }],
})
class FakeLaundryModule {}

@Module({
  exports: [InvoicesService],
  providers: [{ provide: InvoicesService, useValue: {} }],
})
class FakeBillingModule {}

@Module({
  exports: [ServicesService],
  providers: [{ provide: ServicesService, useValue: {} }],
})
class FakeCatalogModule {}

// PromotionsModule imports Laundry, Billing and Catalog for their
// application services only (plan P1). This proves the module resolves
// `PromotionsService` with those modules faked out, and that the core
// registers both promotion entities.
describe('PromotionsModule — module-internal DI wiring', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [FakeGlobalDataSourceModule, PromotionsModule],
    })
      .overrideModule(LaundryModule)
      .useModule(FakeLaundryModule)
      .overrideModule(BillingModule)
      .useModule(FakeBillingModule)
      .overrideModule(CatalogModule)
      .useModule(FakeCatalogModule)
      .overrideProvider(getRepositoryToken(PromotionEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(AppliedPromotionEntity))
      .useValue({})
      // The `promotions` list's nestjs-query service (Task 9).
      .overrideProvider(getQueryServiceToken(PromotionEntity))
      .useValue({})
      .overrideProvider(getRepositoryToken(AuditEventEntity))
      .useValue({ create: jest.fn(), save: jest.fn() })
      .compile();
  });

  it('resolves PromotionsService with the catalog ServicesService and AUDIT_LOGGER', () => {
    const service = moduleRef.get(PromotionsService);
    expect(service).toBeInstanceOf(PromotionsService);
    // Element access reaches the private constructor parameters.
    expect(service['services']).toBe(moduleRef.get(ServicesService));
    expect(service['auditLogger']).toBe(moduleRef.get(AUDIT_LOGGER));
  });

  it('resolves PromotionApplicationService with laundry, billing and AUDIT_LOGGER', () => {
    const service = moduleRef.get(PromotionApplicationService);
    expect(service).toBeInstanceOf(PromotionApplicationService);
    expect(service['laundryOrders']).toBe(moduleRef.get(LaundryOrdersService));
    expect(service['invoices']).toBe(moduleRef.get(InvoicesService));
    expect(service['auditLogger']).toBe(moduleRef.get(AUDIT_LOGGER));
  });

  it('the core registers both promotion entities', () => {
    expect(moduleRef.get(getRepositoryToken(PromotionEntity))).toBeDefined();
    expect(
      moduleRef.get(getRepositoryToken(AppliedPromotionEntity)),
    ).toBeDefined();
    expect(
      Reflect.getMetadata('imports', PromotionsModule) as unknown[],
    ).toContain(PromotionsCoreModule);
  });

  it('the core provides and exports AppliedDiscountReader for billing (plan P1, P4)', () => {
    expect(moduleRef.get(AppliedDiscountReader)).toBeInstanceOf(
      AppliedDiscountReader,
    );
    expect(
      Reflect.getMetadata('exports', PromotionsCoreModule) as unknown[],
    ).toContain(AppliedDiscountReader);
  });
});
