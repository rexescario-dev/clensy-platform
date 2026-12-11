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
import { LaundryOrdersService } from '../application/services/laundry-orders.service';
import { LaundryModule } from '../laundry.module';
import { LaundryOrderEntity } from '../infrastructure/persistence/laundry-order.entity';
import { LaundryOrderLineEntity } from '../infrastructure/persistence/laundry-order-line.entity';
import { LaundryLogisticsEventEntity } from '../../logistics/infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../../logistics/infrastructure/persistence/laundry-logistics.entity';
import { LaundryLogisticsLegWriter } from '../../logistics/application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from '../../logistics/application/services/laundry-logistics-reader';
import { AdminUserEntity } from '../../admins/infrastructure/persistence/admin-user.entity';
import { TenantEntity } from '../../admins/infrastructure/persistence/tenant.entity';

@Global()
@Module({
  exports: [DataSource],
  providers: [{ provide: DataSource, useValue: {} }],
})
class FakeGlobalDataSourceModule {}

@Module({
  exports: [CustomersService, PropertiesService],
  providers: [
    { provide: CustomersService, useValue: { getCustomer: jest.fn() } },
    { provide: PropertiesService, useValue: {} },
  ],
})
class FakeCustomersModule {}

@Module({
  exports: [PricingRulesService, ServicesService, AddOnsService],
  providers: [
    {
      provide: PricingRulesService,
      useValue: { resolveEffectivePricing: jest.fn() },
    },
    { provide: ServicesService, useValue: {} },
    { provide: AddOnsService, useValue: {} },
  ],
})
class FakeCatalogModule {}

// LaundryModule imports Customers/Catalog for their application SERVICES
// only — never their entities (spec §4.1). This proves the module resolves
// `LaundryOrdersService` with those modules faked out.
describe('LaundryModule — module-internal DI wiring', () => {
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [FakeGlobalDataSourceModule, LaundryModule],
    })
      .overrideModule(CustomersModule)
      .useModule(FakeCustomersModule)
      .overrideModule(CatalogModule)
      .useModule(FakeCatalogModule)
      .overrideProvider(getRepositoryToken(LaundryOrderEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      .overrideProvider(getRepositoryToken(LaundryOrderLineEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      // LogisticsCoreModule's `forFeature` (#42 plan decision a).
      .overrideProvider(getRepositoryToken(LaundryLogisticsEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      .overrideProvider(getRepositoryToken(LaundryLogisticsEventEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      // LogisticsCoreModule imports AdminsModule (#42 plan decisions a, k):
      // its `forFeature` repositories.
      .overrideProvider(getRepositoryToken(AdminUserEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      .overrideProvider(getRepositoryToken(TenantEntity))
      .useValue({ findOneBy: jest.fn(), metadata: { columns: [] } })
      .overrideProvider(getQueryServiceToken(LaundryOrderEntity))
      .useValue({ query: jest.fn(), queryRelations: jest.fn() })
      .overrideProvider(getQueryServiceToken(LaundryOrderLineEntity))
      .useValue({ query: jest.fn() })
      .overrideProvider(getRepositoryToken(AuditEventEntity))
      .useValue({ create: jest.fn(), save: jest.fn() })
      .compile();
  });

  it('resolves LaundryOrdersService without registering Customers/Catalog entities', () => {
    expect(moduleRef.get(LaundryOrdersService)).toBeInstanceOf(
      LaundryOrdersService,
    );
  });

  // #42 plan decision a: the Laundry→Core edge makes the core's exports
  // visible to laundry (intake and the completion guard use them, Task 9).
  it('resolves the logistics core writer and reader through LogisticsCoreModule', () => {
    expect(moduleRef.get(LaundryLogisticsLegWriter)).toBeInstanceOf(
      LaundryLogisticsLegWriter,
    );
    expect(moduleRef.get(LaundryLogisticsReader)).toBeInstanceOf(
      LaundryLogisticsReader,
    );
  });

  // Task 9 (plan decisions q, r): intake creates legs through the writer
  // and `complete` reads open return legs through the reader, so both are
  // constructor dependencies of the service, resolved from the core.
  it('injects the logistics core writer and reader into LaundryOrdersService', () => {
    const paramTypes = Reflect.getMetadata(
      'design:paramtypes',
      LaundryOrdersService,
    ) as unknown[];
    expect(paramTypes).toEqual(
      expect.arrayContaining([
        LaundryLogisticsLegWriter,
        LaundryLogisticsReader,
      ]),
    );
    const service = moduleRef.get(LaundryOrdersService);
    expect(Object.values(service)).toEqual(
      expect.arrayContaining([
        moduleRef.get(LaundryLogisticsLegWriter),
        moduleRef.get(LaundryLogisticsReader),
      ]),
    );
  });

  it('resolves AUDIT_LOGGER from the imported AuditModule', () => {
    expect(moduleRef.get(AUDIT_LOGGER)).toBeDefined();
  });
});
