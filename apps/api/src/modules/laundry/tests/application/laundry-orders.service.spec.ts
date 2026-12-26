import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AUDIT_LOGGER } from '../../../../platform/audit/application/audit-logger.port';
import { AdminScope } from '../../../../platform/auth/domain/admin-scope';
import { Role } from '../../../../platform/auth/domain/role';
import { LaundryLogisticsLegWriter } from '../../../logistics/application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from '../../../logistics/application/services/laundry-logistics-reader';
import { LaundryLogisticsDirection } from '../../../logistics/domain/laundry-logistics-direction';
import { PricingUnit } from '../../../catalog/domain/pricing-unit';
import { AddOnsService } from '../../../catalog/application/services/add-ons.service';
import { PricingRulesService } from '../../../catalog/application/services/pricing-rules.service';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { CustomersService } from '../../../customers/application/services/customers.service';
import { PriceLaundryOrderCommand } from '../../application/commands/price-laundry-order.command';
import { LaundryOrdersService } from '../../application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../../domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../domain/laundry-intake-method';
import { LaundryOrderStatus } from '../../domain/laundry-order-status';
import { LaundryOrderStatusTransitionPolicy } from '../../domain/laundry-order-status-transition-policy';
import { LaundryOrderEntity } from '../../infrastructure/persistence/laundry-order.entity';
import { LaundryOrderLineEntity } from '../../infrastructure/persistence/laundry-order-line.entity';

/* eslint-disable @typescript-eslint/no-unsafe-assignment */

type WhereById = { id: string };

const TENANT = 't-a';
const tagged = (action: string, entityId = 'order-1') => ({
  actorId: expect.any(String),
  entityId,
  tenantId: TENANT,
  action,
  entityType: 'laundry_order',
  scope: AdminScope.TENANT,
});

// Mocked Repository/DataSource unit tests (plan §7 Slice C). The mock
// `manager` stands in for the transaction EntityManager; `findOne` ignores
// the `lock` option (the real pessimistic lock is exercised in Slice E's
// two-connection e2e). `LaundryOrderStatusTransitionPolicy` is the real
// pure class — there is nothing to mock.
describe('LaundryOrdersService', () => {
  let service: LaundryOrdersService;
  let manager: {
    create: jest.Mock;
    save: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
    findOneByOrFail: jest.Mock;
    update: jest.Mock;
  };
  let dataSource: { manager: typeof manager; transaction: jest.Mock };
  let orderRepository: { findOne: jest.Mock; findOneBy: jest.Mock };
  let customersService: { getCustomer: jest.Mock };
  let pricingRulesService: { resolveEffectivePricing: jest.Mock };
  let servicesService: { getServicesByIds: jest.Mock };
  let addOnsService: { getAddOnsByIds: jest.Mock };
  let auditLogger: { log: jest.Mock };
  let legWriter: { createLeg: jest.Mock };
  let logisticsReader: { hasOpenReturnLeg: jest.Mock };

  const anOrder = (
    over: Partial<LaundryOrderEntity> = {},
  ): LaundryOrderEntity =>
    ({
      id: 'order-1',
      customerId: 'cust-1',
      tenantId: TENANT,
      createdAt: new Date('2026-09-06T00:00:00Z'),
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.COLLECTION,
      status: LaundryOrderStatus.RECEIVED,
      totalMinorUnits: null,
      updatedAt: new Date('2026-09-06T00:00:00Z'),
      weightGrams: null,
      ...over,
    }) as LaundryOrderEntity;

  beforeEach(async () => {
    let created = 0;
    manager = {
      create: jest.fn((_e: unknown, data: Record<string, unknown>) => ({
        id: `generated-${++created}`,
        ...data,
      })),
      find: jest.fn(),
      findOne: jest.fn(),
      findOneByOrFail: jest.fn(),
      save: jest.fn((entity: unknown) => Promise.resolve(entity)),
      update: jest.fn().mockResolvedValue(undefined),
    };
    dataSource = {
      manager,
      transaction: jest.fn((fn: (m: unknown) => unknown) => fn(manager)),
    };
    orderRepository = { findOne: jest.fn(), findOneBy: jest.fn() };
    customersService = {
      getCustomer: jest.fn().mockResolvedValue({ id: 'cust-1' }),
    };
    pricingRulesService = { resolveEffectivePricing: jest.fn() };
    // The catalog names `price` freezes (Amendment #164 §8.4.2): every id
    // asked for resolves unless a test overrides the mock.
    const NAMES: Record<string, string> = {
      'ao-1': 'Ironing',
      'ao-2': 'Starch',
      'ao-a': 'Fabric Softener',
      'svc-1': 'Wash & Fold',
    };
    servicesService = {
      getServicesByIds: jest.fn((ids: string[]) =>
        Promise.resolve(
          ids
            .filter((id) => id in NAMES)
            .map((id) => ({ id, name: NAMES[id] })),
        ),
      ),
    };
    addOnsService = {
      getAddOnsByIds: jest.fn((ids: string[]) =>
        Promise.resolve(
          ids
            .filter((id) => id in NAMES)
            .map((id) => ({ id, name: NAMES[id] })),
        ),
      ),
    };
    auditLogger = { log: jest.fn().mockResolvedValue(undefined) };
    legWriter = {
      createLeg: jest.fn((_m: unknown, _o: unknown, direction: string) =>
        Promise.resolve({ id: `leg-${direction}` }),
      ),
    };
    logisticsReader = {
      hasOpenReturnLeg: jest.fn().mockResolvedValue(false),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LaundryOrdersService,
        LaundryOrderStatusTransitionPolicy,
        { provide: DataSource, useValue: dataSource },
        {
          provide: getRepositoryToken(LaundryOrderEntity),
          useValue: orderRepository,
        },
        { provide: CustomersService, useValue: customersService },
        { provide: PricingRulesService, useValue: pricingRulesService },
        { provide: ServicesService, useValue: servicesService },
        { provide: AddOnsService, useValue: addOnsService },
        { provide: AUDIT_LOGGER, useValue: auditLogger },
        { provide: LaundryLogisticsLegWriter, useValue: legWriter },
        { provide: LaundryLogisticsReader, useValue: logisticsReader },
      ],
    }).compile();

    service = module.get(LaundryOrdersService);
  });

  describe('receive', () => {
    const returnDelivery = {
      address: {
        addressLabel: 'Home',
        addressLine1: '1 Main St',
        city: 'Makati',
        postalCode: '1200',
        region: 'NCR',
      },
      feeMinorUnits: 5000,
    };
    const collection = { feeMinorUnits: 3000, propertyId: 'prop-1' };
    const command = {
      actorId: 'actor-1',
      customerId: 'cust-1',
      tenantId: 't-a',
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.DELIVERY,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
      returnDelivery,
    };
    const pickupDropOff = {
      ...command,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      returnDelivery: undefined,
    };

    beforeEach(() => {
      manager.findOneByOrFail.mockImplementation(
        (_e: unknown, where: WhereById) =>
          Promise.resolve(anOrder({ id: where.id })),
      );
    });

    it('validates the customer before opening a transaction', async () => {
      customersService.getCustomer.mockResolvedValue(null);
      await expect(service.receive(command)).rejects.toThrow(NotFoundException);
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('passes the command tenantId to getCustomer', async () => {
      await service.receive(command);

      expect(customersService.getCustomer).toHaveBeenCalledWith(
        'cust-1',
        't-a',
      );
    });

    it('creates the order at RECEIVED and audits laundry_order.received with the intake method', async () => {
      const result = await service.receive(command);

      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'cust-1',
          tenantId: TENANT,
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          intakeMethod: LaundryIntakeMethod.DROP_OFF,
          status: LaundryOrderStatus.RECEIVED,
          totalMinorUnits: null,
          weightGrams: null,
        }),
      );
      expect(manager.findOneByOrFail).toHaveBeenCalledWith(LaundryOrderEntity, {
        id: 'generated-1',
        tenantId: TENANT,
      });
      expect(auditLogger.log).toHaveBeenCalledWith({
        ...tagged('laundry_order.received', 'generated-1'),
        actorId: 'actor-1',
        metadata: { intakeMethod: LaundryIntakeMethod.DROP_OFF },
      });
      expect(result.status).toBe(LaundryOrderStatus.RECEIVED);
    });

    it('DROP_OFF + DELIVERY creates one return leg on the same manager, after the order and its audit', async () => {
      await service.receive(command);

      expect(legWriter.createLeg).toHaveBeenCalledTimes(1);
      expect(legWriter.createLeg).toHaveBeenCalledWith(
        manager,
        { id: 'generated-1', tenantId: TENANT, customerId: 'cust-1' },
        LaundryLogisticsDirection.RETURN_DELIVERY,
        returnDelivery,
        'actor-1',
      );
      expect(auditLogger.log.mock.invocationCallOrder[0]).toBeLessThan(
        legWriter.createLeg.mock.invocationCallOrder[0],
      );
    });

    it('DROP_OFF + PICKUP creates no leg', async () => {
      await service.receive(pickupDropOff);
      expect(legWriter.createLeg).not.toHaveBeenCalled();
    });

    it('COLLECTION creates the order at AWAITING_COLLECTION, then the collection leg, then the return leg', async () => {
      await service.receive({
        ...command,
        collection,
        intakeMethod: LaundryIntakeMethod.COLLECTION,
      });

      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({
          intakeMethod: LaundryIntakeMethod.COLLECTION,
          status: LaundryOrderStatus.AWAITING_COLLECTION,
        }),
      );
      expect(auditLogger.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'laundry_order.received',
          metadata: { intakeMethod: LaundryIntakeMethod.COLLECTION },
        }),
      );
      expect(
        legWriter.createLeg.mock.calls.map((call: unknown[]) => call[2]),
      ).toEqual([
        LaundryLogisticsDirection.COLLECTION,
        LaundryLogisticsDirection.RETURN_DELIVERY,
      ]);
      const [firstCall] = legWriter.createLeg.mock.calls as unknown[][];
      expect(firstCall[3]).toBe(collection);
    });

    it('a leg failure propagates out of the transaction (nothing is returned)', async () => {
      legWriter.createLeg.mockRejectedValue(
        new BadRequestException(
          'Saved address field city is not valid for delivery: required',
        ),
      );
      await expect(service.receive(command)).rejects.toThrow(
        'Saved address field city is not valid for delivery: required',
      );
      expect(manager.findOneByOrFail).not.toHaveBeenCalled();
    });

    // Plan decision q: (1) leg presence, (2) role, (3) customer lookup,
    // (4) the transaction. Each refusal happens before the lookup.
    it.each([
      [
        'COLLECTION without collection',
        { intakeMethod: LaundryIntakeMethod.COLLECTION },
        'collection is required when intakeMethod is COLLECTION',
      ],
      [
        'DROP_OFF with collection',
        { collection },
        'collection is not allowed when intakeMethod is DROP_OFF',
      ],
      [
        'DELIVERY without returnDelivery',
        { returnDelivery: undefined },
        'returnDelivery is required when fulfillmentType is DELIVERY',
      ],
      [
        'PICKUP with returnDelivery',
        { fulfillmentType: LaundryFulfillmentType.PICKUP },
        'returnDelivery is not allowed when fulfillmentType is PICKUP',
      ],
    ])(
      '%s is refused before the customer lookup',
      async (_label, over, message) => {
        await expect(service.receive({ ...command, ...over })).rejects.toThrow(
          new BadRequestException(message),
        );
        expect(customersService.getCustomer).not.toHaveBeenCalled();
        expect(dataSource.transaction).not.toHaveBeenCalled();
      },
    );

    it('the leg-presence check runs before the role check', async () => {
      await expect(
        service.receive({
          ...command,
          actorRole: Role.CUSTOMER_SUPPORT,
          collection: { ...collection, assignedStaffId: 'staff-1' },
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it.each([
      [
        'collection',
        {
          collection: { ...collection, assignedStaffId: 'staff-1' },
          intakeMethod: LaundryIntakeMethod.COLLECTION,
        },
      ],
      [
        'returnDelivery',
        { returnDelivery: { ...returnDelivery, assignedStaffId: 'staff-1' } },
      ],
    ])(
      'a CUSTOMER_SUPPORT intake assigning staff on %s is Forbidden before the lookup',
      async (_leg, over) => {
        await expect(
          service.receive({
            ...command,
            actorRole: Role.CUSTOMER_SUPPORT,
            ...over,
          }),
        ).rejects.toThrow(
          new ForbiddenException('Your role cannot assign staff'),
        );
        expect(customersService.getCustomer).not.toHaveBeenCalled();
        expect(dataSource.transaction).not.toHaveBeenCalled();
      },
    );

    it('a CUSTOMER_SUPPORT intake may book a time without assigning staff', async () => {
      const scheduledAt = new Date('2026-12-12T01:30:00Z');
      await service.receive({
        ...command,
        actorRole: Role.CUSTOMER_SUPPORT,
        returnDelivery: { ...returnDelivery, scheduledAt },
      });
      expect(legWriter.createLeg).toHaveBeenCalledWith(
        manager,
        expect.anything(),
        LaundryLogisticsDirection.RETURN_DELIVERY,
        expect.objectContaining({ scheduledAt }),
        'actor-1',
      );
    });

    it.each([Role.TENANT_OWNER, Role.OPS_MANAGER, Role.SCHEDULER])(
      '%s may assign staff at intake',
      async (actorRole) => {
        await service.receive({
          ...command,
          actorRole,
          returnDelivery: { ...returnDelivery, assignedStaffId: 'staff-1' },
        });
        expect(legWriter.createLeg).toHaveBeenCalledTimes(1);
      },
    );
  });

  describe('complete guard (spec §4.7)', () => {
    const t = { actorId: 'a', orderId: 'order-1', tenantId: TENANT };
    const GUARD =
      'Complete or cancel the return delivery to complete this order';

    beforeEach(() => {
      manager.findOneByOrFail.mockImplementation(
        (_e: unknown, where: WhereById) =>
          Promise.resolve(anOrder({ id: where.id })),
      );
    });

    it('from AWAITING_DELIVERY with an open return leg is refused and writes nothing', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          status: LaundryOrderStatus.AWAITING_DELIVERY,
        }),
      );
      logisticsReader.hasOpenReturnLeg.mockResolvedValue(true);

      await expect(service.complete(t)).rejects.toThrow(
        new BadRequestException(GUARD),
      );
      expect(logisticsReader.hasOpenReturnLeg).toHaveBeenCalledWith(
        manager,
        'order-1',
        TENANT,
      );
      expect(manager.update).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it('from AWAITING_DELIVERY with no open return leg completes', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          status: LaundryOrderStatus.AWAITING_DELIVERY,
        }),
      );
      await service.complete(t);
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        expect.objectContaining({ status: LaundryOrderStatus.COMPLETED }),
      );
    });

    it('from AWAITING_PICKUP does not read the legs', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.AWAITING_PICKUP }),
      );
      await service.complete(t);
      expect(logisticsReader.hasOpenReturnLeg).not.toHaveBeenCalled();
    });
  });

  describe('weigh', () => {
    const cmd = (over = {}) => ({
      actorId: 'a',
      orderId: 'order-1',
      tenantId: TENANT,
      weightGrams: 4200,
      ...over,
    });

    beforeEach(() => {
      manager.findOneByOrFail.mockImplementation(
        (_e: unknown, where: WhereById) =>
          Promise.resolve(
            anOrder({ id: where.id, status: LaundryOrderStatus.WEIGHED }),
          ),
      );
    });

    it('from RECEIVED: transitions to WEIGHED, sets weightGrams, audits laundry_order.weighed', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.RECEIVED }),
      );
      await service.weigh(cmd());

      expect(manager.findOne).toHaveBeenCalledWith(LaundryOrderEntity, {
        lock: { mode: 'pessimistic_write' },
        where: { id: 'order-1', tenantId: TENANT },
      });
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        expect.objectContaining({
          status: LaundryOrderStatus.WEIGHED,
          weightGrams: 4200,
        }),
      );
      expect(manager.findOneByOrFail).toHaveBeenCalledWith(LaundryOrderEntity, {
        id: 'order-1',
        tenantId: TENANT,
      });
      expect(auditLogger.log).toHaveBeenCalledWith(
        tagged('laundry_order.weighed'),
      );
    });

    it('from WEIGHED: updates weightGrams only, no status change, still audits', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.WEIGHED }),
      );
      await service.weigh(cmd({ weightGrams: 5000 }));

      expect((manager.update.mock.calls[0] as unknown[])[1]).toEqual({
        id: 'order-1',
        tenantId: TENANT,
      });
      const patch = (manager.update.mock.calls[0] as unknown[])[2] as Record<
        string,
        unknown
      >;
      expect(patch).toHaveProperty('weightGrams', 5000);
      expect(patch).not.toHaveProperty('status');
      expect(patch).not.toHaveProperty('tenantId');
      expect(auditLogger.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'laundry_order.weighed' }),
      );
    });

    it.each([
      ['a negative', -1],
      ['a zero', 0],
      ['a non-integer', 3.5],
    ])(
      'rejects %s weight before touching the order (Amendment #164 §8.4.1)',
      async (_label, weightGrams) => {
        manager.findOne.mockResolvedValue(
          anOrder({ status: LaundryOrderStatus.RECEIVED }),
        );
        await expect(service.weigh(cmd({ weightGrams }))).rejects.toThrow(
          new BadRequestException('weightGrams must be a positive integer'),
        );
        // Rejected before the transaction opens: no transaction, no locked
        // read, no write, no audit (the spec's `dataSource.transaction`
        // boundary assertion, as in the receive and price guard tests).
        expect(dataSource.transaction).not.toHaveBeenCalled();
        expect(manager.findOne).not.toHaveBeenCalled();
        expect(manager.update).not.toHaveBeenCalled();
        expect(auditLogger.log).not.toHaveBeenCalled();
      },
    );

    it('rejects weighing a PRICED order', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.PRICED }),
      );
      await expect(service.weigh(cmd())).rejects.toThrow(BadRequestException);
      expect(manager.update).not.toHaveBeenCalled();
    });

    it('throws NotFoundException for a missing order', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(service.weigh(cmd())).rejects.toThrow(NotFoundException);
    });
  });

  describe('price', () => {
    const cmd = (over = {}) => ({
      actorId: 'a',
      baseServiceId: 'svc-1',
      orderId: 'order-1',
      tenantId: 't-a',
      addOns: [] as { addOnId: string; quantity?: number }[],
      ...over,
    });

    beforeEach(() => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.WEIGHED, weightGrams: 2000 }),
      );
      manager.findOneByOrFail.mockImplementation(
        (_e: unknown, where: WhereById) =>
          Promise.resolve(
            anOrder({ id: where.id, status: LaundryOrderStatus.PRICED }),
          ),
      );
      manager.save.mockImplementation((rows: unknown) => Promise.resolve(rows));
    });

    it('freezes a PER_KG base line snapshot, sets total, transitions to PRICED, audits', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue({
        id: 'rule-1',
        minimumChargeMinorUnits: null,
        priceMinorUnits: 1500,
        unit: PricingUnit.PER_KG,
      });

      await service.price(cmd());

      // 2000 g * 1500 / 1000 = 3000
      expect(manager.findOne).toHaveBeenCalledWith(LaundryOrderEntity, {
        lock: { mode: 'pessimistic_write' },
        where: { id: 'order-1', tenantId: TENANT },
      });
      expect(manager.save).toHaveBeenCalledWith(
        expect.objectContaining({
          addOnId: null,
          serviceId: 'svc-1',
          tenantId: TENANT,
          pricingSnapshot: expect.objectContaining({
            pricingRuleId: 'rule-1',
            amountMinorUnits: 3000,
            description: 'Wash & Fold',
            minimumChargeApplied: false,
            minimumChargeMinorUnits: null,
            quantity: 2000,
            rateMinorUnits: 1500,
            unit: PricingUnit.PER_KG,
          }),
        }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        expect.objectContaining({
          status: LaundryOrderStatus.PRICED,
          totalMinorUnits: 3000,
        }),
      );
      expect(
        (manager.update.mock.calls[0] as unknown[])[2] as object,
      ).not.toHaveProperty('tenantId');
      expect(manager.findOneByOrFail).toHaveBeenCalledWith(LaundryOrderEntity, {
        id: 'order-1',
        tenantId: TENANT,
      });
      expect(auditLogger.log).toHaveBeenCalledWith(
        tagged('laundry_order.priced'),
      );
    });

    it('uses the caller quantity only for a PER_ITEM add-on and sums the total', async () => {
      pricingRulesService.resolveEffectivePricing.mockImplementation(
        (target) => {
          if ('serviceId' in target) {
            return Promise.resolve({
              id: 'rule-base',
              minimumChargeMinorUnits: null,
              priceMinorUnits: 4000,
              unit: PricingUnit.FLAT,
            });
          }
          return Promise.resolve({
            id: 'rule-addon',
            minimumChargeMinorUnits: null,
            priceMinorUnits: 250,
            unit: PricingUnit.PER_ITEM,
          });
        },
      );

      await service.price(cmd({ addOns: [{ addOnId: 'ao-1', quantity: 3 }] }));

      const savedRows = (manager.save.mock.calls as unknown[][]).map(
        (c) => c[0],
      ) as Array<{ addOnId?: string; pricingSnapshot: unknown }>;
      const addOnRow = savedRows.find((r) => r.addOnId === 'ao-1');
      expect(addOnRow?.pricingSnapshot).toEqual(
        expect.objectContaining({ amountMinorUnits: 750, quantity: 3 }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        expect.objectContaining({ totalMinorUnits: 4750 }),
      );
      // Every line takes the locked order row's tenant (slice decision 6).
      expect(savedRows).toHaveLength(2);
      for (const row of savedRows) {
        expect(row).toHaveProperty('tenantId', TENANT);
      }
    });

    it('freezes the add-on description with the invoice suffix, once per repeated add-on', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue({
        id: 'rule-1',
        minimumChargeMinorUnits: null,
        priceMinorUnits: 500,
        unit: PricingUnit.FLAT,
      });

      await service.price(
        cmd({ addOns: [{ addOnId: 'ao-1' }, { addOnId: 'ao-1' }] }),
      );

      const savedRows = (manager.save.mock.calls as unknown[][]).map(
        (c) => c[0],
      ) as Array<{
        addOnId: string | null;
        pricingSnapshot: { description: string };
      }>;
      expect(
        savedRows.map((row) => [row.addOnId, row.pricingSnapshot.description]),
      ).toEqual([
        [null, 'Wash & Fold'],
        ['ao-1', 'Ironing (add-on)'],
        ['ao-1', 'Ironing (add-on)'],
      ]);
    });

    it('looks names up in the command tenant', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue({
        id: 'rule-1',
        minimumChargeMinorUnits: null,
        priceMinorUnits: 500,
        unit: PricingUnit.FLAT,
      });

      await service.price(cmd({ addOns: [{ addOnId: 'ao-1' }] }));

      expect(servicesService.getServicesByIds).toHaveBeenCalledWith(
        ['svc-1'],
        't-a',
      );
      expect(addOnsService.getAddOnsByIds).toHaveBeenCalledWith(
        ['ao-1'],
        't-a',
      );
    });

    it('rejects when a target has no effective price and persists nothing', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue(null);

      await expect(service.price(cmd())).rejects.toThrow(BadRequestException);
      expect(manager.save).not.toHaveBeenCalled();
      expect(manager.update).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it("price resolves every line's effective pricing within the command tenant", async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue({
        id: 'rule-1',
        minimumChargeMinorUnits: null,
        priceMinorUnits: 1500,
        unit: PricingUnit.PER_KG,
      });

      await service.price(
        cmd({ addOns: [{ addOnId: 'ao-a' }], tenantId: 't-a' }),
      );

      expect(pricingRulesService.resolveEffectivePricing).toHaveBeenCalledWith(
        { serviceId: 'svc-1' },
        expect.any(Date),
        't-a',
      );
      expect(pricingRulesService.resolveEffectivePricing).toHaveBeenCalledWith(
        { addOnId: 'ao-a' },
        expect.any(Date),
        't-a',
      );
    });

    it("price with another tenant's service finds no rule and keeps the existing 400", async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue(null);

      await expect(service.price(cmd({ tenantId: 't-b' }))).rejects.toThrow(
        BadRequestException,
      );
      expect(pricingRulesService.resolveEffectivePricing).toHaveBeenCalledWith(
        { serviceId: 'svc-1' },
        expect.any(Date),
        't-b',
      );
    });

    it('rejects pricing an order that is not WEIGHED (no re-pricing)', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.PRICED, weightGrams: 2000 }),
      );
      await expect(service.price(cmd())).rejects.toThrow(BadRequestException);
      expect(manager.save).not.toHaveBeenCalled();
      expect(
        pricingRulesService.resolveEffectivePricing,
      ).not.toHaveBeenCalled();
    });
  });

  describe('transition verbs', () => {
    const t = { actorId: 'a', orderId: 'order-1', tenantId: TENANT };

    beforeEach(() => {
      manager.findOneByOrFail.mockImplementation(
        (_e: unknown, where: WhereById) =>
          Promise.resolve(anOrder({ id: where.id })),
      );
    });

    it('startProcessing: PAID -> PROCESSING, audits laundry_order.processing_started', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.PAID }),
      );
      await service.startProcessing(t);
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        expect.objectContaining({ status: LaundryOrderStatus.PROCESSING }),
      );
      expect(auditLogger.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'laundry_order.processing_started' }),
      );
    });

    it('startProcessing from PRICED is rejected by the transition policy', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.PRICED }),
      );
      await expect(service.startProcessing(t)).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.update).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it('cancel from PAID is rejected (PAID -> CANCELLED is not a legal edge)', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.PAID }),
      );
      await expect(service.cancel(t)).rejects.toThrow(BadRequestException);
    });

    it('markAwaitingPickup on a DELIVERY order is rejected', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          status: LaundryOrderStatus.READY,
        }),
      );
      await expect(service.markAwaitingPickup(t)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('markAwaitingDelivery on a DELIVERY order at READY succeeds', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({
          fulfillmentType: LaundryFulfillmentType.DELIVERY,
          status: LaundryOrderStatus.READY,
        }),
      );
      await service.markAwaitingDelivery(t);
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        expect.objectContaining({
          status: LaundryOrderStatus.AWAITING_DELIVERY,
        }),
      );
    });

    it('refund from COMPLETED succeeds and audits laundry_order.refunded', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.COMPLETED }),
      );
      await service.refund(t);
      expect(auditLogger.log).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'laundry_order.refunded' }),
      );
    });

    // #87 slice decisions 6, 11: each verb locks, updates and re-reads by
    // `{ id, tenantId }`, never writes `tenantId`, and tags its audit event.
    it.each([
      [
        'cancel',
        LaundryOrderStatus.RECEIVED,
        LaundryOrderStatus.CANCELLED,
        'laundry_order.cancelled',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'complete',
        LaundryOrderStatus.AWAITING_PICKUP,
        LaundryOrderStatus.COMPLETED,
        'laundry_order.completed',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'markAwaitingDelivery',
        LaundryOrderStatus.READY,
        LaundryOrderStatus.AWAITING_DELIVERY,
        'laundry_order.awaiting_delivery',
        LaundryFulfillmentType.DELIVERY,
      ],
      [
        'markAwaitingPayment',
        LaundryOrderStatus.PRICED,
        LaundryOrderStatus.AWAITING_PAYMENT,
        'laundry_order.awaiting_payment',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'markAwaitingPickup',
        LaundryOrderStatus.READY,
        LaundryOrderStatus.AWAITING_PICKUP,
        'laundry_order.awaiting_pickup',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'markDamaged',
        LaundryOrderStatus.PROCESSING,
        LaundryOrderStatus.DAMAGED,
        'laundry_order.damaged',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'markLost',
        LaundryOrderStatus.PROCESSING,
        LaundryOrderStatus.LOST,
        'laundry_order.lost',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'markPaid',
        LaundryOrderStatus.AWAITING_PAYMENT,
        LaundryOrderStatus.PAID,
        'laundry_order.paid',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'markReady',
        LaundryOrderStatus.PROCESSING,
        LaundryOrderStatus.READY,
        'laundry_order.ready',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'refund',
        LaundryOrderStatus.COMPLETED,
        LaundryOrderStatus.REFUNDED,
        'laundry_order.refunded',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'reject',
        LaundryOrderStatus.RECEIVED,
        LaundryOrderStatus.REJECTED,
        'laundry_order.rejected',
        LaundryFulfillmentType.PICKUP,
      ],
      [
        'startProcessing',
        LaundryOrderStatus.PAID,
        LaundryOrderStatus.PROCESSING,
        'laundry_order.processing_started',
        LaundryFulfillmentType.PICKUP,
      ],
    ] as const)(
      '%s is scoped by { id, tenantId } and audit-tagged',
      async (verb, from, to, action, fulfillmentType) => {
        manager.findOne.mockResolvedValue(
          anOrder({ fulfillmentType, status: from }),
        );
        await service[verb](t);

        expect(manager.findOne).toHaveBeenCalledWith(LaundryOrderEntity, {
          lock: { mode: 'pessimistic_write' },
          where: { id: 'order-1', tenantId: TENANT },
        });
        expect(manager.update).toHaveBeenCalledTimes(1);
        const [, where, patch] = manager.update.mock.calls[0] as [
          unknown,
          unknown,
          Record<string, unknown>,
        ];
        expect(where).toEqual({ id: 'order-1', tenantId: TENANT });
        expect(patch).toEqual({ status: to, updatedAt: expect.any(Date) });
        expect(manager.findOneByOrFail).toHaveBeenCalledWith(
          LaundryOrderEntity,
          { id: 'order-1', tenantId: TENANT },
        );
        expect(auditLogger.log).toHaveBeenCalledWith({
          ...tagged(action),
          actorId: 'a',
        });
      },
    );

    it('a lock miss (missing or other-tenant order) is NotFound with no update or audit', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(service.complete(t)).rejects.toThrow(
        new NotFoundException('Laundry order order-1 not found'),
      );
      expect(manager.update).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });
  });

  describe('reads', () => {
    it('getOrder looks the order up by { id, tenantId }', async () => {
      orderRepository.findOneBy.mockResolvedValue(null);
      await expect(service.getOrder('nope', TENANT)).resolves.toBeNull();
      expect(orderRepository.findOneBy).toHaveBeenCalledWith({
        id: 'nope',
        tenantId: TENANT,
      });
    });

    it('getOrder with a null tenant returns null without a query', async () => {
      await expect(service.getOrder('order-1', null)).resolves.toBeNull();
      expect(orderRepository.findOneBy).not.toHaveBeenCalled();
    });
  });

  // Spec §4.7 / plan decision c: the narrow surface logistics and billing use.
  describe('narrow service for logistics and invoicing', () => {
    const S = LaundryOrderStatus;
    const base = {
      actorId: 'admin-1',
      orderId: 'order-1',
      tenantId: TENANT,
      action: 'laundry_order.collection_received',
    };

    it('lockOrderForLogistics locks { id, tenantId } pessimistic_write and projects the order', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: S.AWAITING_COLLECTION }),
      );
      await expect(
        service.lockOrderForLogistics(manager as never, 'order-1', TENANT),
      ).resolves.toEqual({
        id: 'order-1',
        customerId: 'cust-1',
        tenantId: TENANT,
        fulfillmentType: LaundryFulfillmentType.PICKUP,
        intakeMethod: LaundryIntakeMethod.COLLECTION,
        status: S.AWAITING_COLLECTION,
      });
      expect(manager.findOne).toHaveBeenCalledWith(LaundryOrderEntity, {
        lock: { mode: 'pessimistic_write' },
        where: { id: 'order-1', tenantId: TENANT },
      });
    });

    it('lockOrderForLogistics throws NotFoundException for a missing order', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(
        service.lockOrderForLogistics(manager as never, 'nope', TENANT),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('transitionForLogistics refuses a stale expectedStatus and writes nothing', async () => {
      manager.findOne.mockResolvedValue(anOrder({ status: S.CANCELLED }));
      const err = await service
        .transitionForLogistics(manager as never, {
          ...base,
          expectedStatus: S.AWAITING_COLLECTION,
          targetStatus: S.RECEIVED,
        })
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(BadRequestException);
      expect((err as Error).message).toBe(
        'Laundry order is CANCELLED, not AWAITING_COLLECTION',
      );
      expect(manager.update).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it('transitionForLogistics asserts the policy, updates the status and audits with metadata', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: S.AWAITING_COLLECTION }),
      );
      const spy = jest.spyOn(
        LaundryOrderStatusTransitionPolicy.prototype,
        'assertTransition',
      );
      await service.transitionForLogistics(manager as never, {
        ...base,
        expectedStatus: S.AWAITING_COLLECTION,
        targetStatus: S.RECEIVED,
        metadata: { legId: 'leg-1' },
      });
      expect(spy).toHaveBeenCalledWith(S.AWAITING_COLLECTION, S.RECEIVED);
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        { status: S.RECEIVED, updatedAt: expect.any(Date) },
      );
      expect(auditLogger.log).toHaveBeenCalledWith(
        expect.objectContaining({
          entityId: 'order-1',
          action: 'laundry_order.collection_received',
          entityType: 'laundry_order',
          metadata: { legId: 'leg-1' },
        }),
      );
      spy.mockRestore();
    });

    it('transitionForLogistics writes nothing when the policy refuses the target', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: S.AWAITING_COLLECTION }),
      );
      await expect(
        service.transitionForLogistics(manager as never, {
          ...base,
          expectedStatus: S.AWAITING_COLLECTION,
          targetStatus: S.PAID,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(manager.update).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it('lockOrderForInvoicing returns null for a missing order, reading nothing else', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(
        service.lockOrderForInvoicing(manager as never, 'nope', TENANT),
      ).resolves.toBeNull();
      expect(manager.findOne).toHaveBeenCalledWith(LaundryOrderEntity, {
        lock: { mode: 'pessimistic_write' },
        where: { id: 'nope', tenantId: TENANT },
      });
      expect(manager.find).not.toHaveBeenCalled();
      expect(orderRepository.findOneBy).not.toHaveBeenCalled();
    });

    it('lockOrderForInvoicing returns the projection read on the given manager', async () => {
      manager.findOne.mockResolvedValue(
        anOrder({ status: S.PRICED, totalMinorUnits: 200 }),
      );
      manager.find.mockResolvedValue([
        {
          addOnId: null,
          serviceId: 'svc-1',
          pricingSnapshot: {
            pricingRuleId: 'rule-1',
            amountMinorUnits: 200,
            minimumChargeApplied: false,
            minimumChargeMinorUnits: null,
            quantity: 1,
            rateMinorUnits: 200,
            unit: PricingUnit.FLAT,
          },
        },
      ]);
      await expect(
        service.lockOrderForInvoicing(manager as never, 'order-1', TENANT),
      ).resolves.toEqual({
        id: 'order-1',
        customerId: 'cust-1',
        tenantId: TENANT,
        lines: [
          {
            addOnId: null,
            serviceId: 'svc-1',
            pricingSnapshot: {
              amountMinorUnits: 200,
              quantity: 1,
              rateMinorUnits: 200,
              unit: PricingUnit.FLAT,
            },
          },
        ],
        status: S.PRICED,
        totalMinorUnits: 200,
      });
      expect(manager.find).toHaveBeenCalledWith(LaundryOrderLineEntity, {
        order: { createdAt: 'ASC' },
        where: { laundryOrderId: 'order-1', tenantId: TENANT },
      });
    });
  });

  // #40 P3: the narrow reads the promotions module uses.
  describe('narrow reads for promotion', () => {
    const S = LaundryOrderStatus;
    const line = (over: Record<string, unknown>) => ({
      addOnId: null,
      serviceId: null,
      ...over,
    });
    const expected = (over = {}) => ({
      id: 'order-1',
      baseServiceId: 'svc-1',
      customerId: 'cust-1',
      tenantId: TENANT,
      status: S.PRICED,
      totalMinorUnits: 200,
      weightGrams: 3000,
      ...over,
    });
    const priced = () =>
      anOrder({ status: S.PRICED, totalMinorUnits: 200, weightGrams: 3000 });

    it('lockOrderForPromotion locks { id, tenantId } and projects the order', async () => {
      manager.findOne.mockResolvedValue(priced());
      manager.find.mockResolvedValue([
        line({ addOnId: 'ao-1' }),
        line({ serviceId: 'svc-1' }),
      ]);
      await expect(
        service.lockOrderForPromotion(manager as never, 'order-1', TENANT),
      ).resolves.toEqual(expected());
      expect(manager.findOne).toHaveBeenCalledWith(LaundryOrderEntity, {
        lock: { mode: 'pessimistic_write' },
        where: { id: 'order-1', tenantId: TENANT },
      });
      expect(manager.find).toHaveBeenCalledWith(LaundryOrderLineEntity, {
        order: { createdAt: 'ASC' },
        where: { laundryOrderId: 'order-1', tenantId: TENANT },
      });
    });

    it('lockOrderForPromotion throws NotFoundException for a missing or foreign order', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(
        service.lockOrderForPromotion(manager as never, 'nope', TENANT),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(manager.find).not.toHaveBeenCalled();
    });

    it('takes the base service from the base line and ignores add-on lines', async () => {
      manager.findOne.mockResolvedValue(priced());
      manager.find.mockResolvedValue([
        line({ addOnId: 'ao-1' }),
        line({ serviceId: 'svc-9' }),
        line({ addOnId: 'ao-2' }),
      ]);
      await expect(
        service.lockOrderForPromotion(manager as never, 'order-1', TENANT),
      ).resolves.toMatchObject({ baseServiceId: 'svc-9' });
    });

    it('has a null baseServiceId and null amounts when the order is unpriced', async () => {
      manager.findOne.mockResolvedValue(anOrder());
      manager.find.mockResolvedValue([]);
      await expect(
        service.lockOrderForPromotion(manager as never, 'order-1', TENANT),
      ).resolves.toEqual(
        expected({
          baseServiceId: null,
          status: S.RECEIVED,
          totalMinorUnits: null,
          weightGrams: null,
        }),
      );
    });

    it('getOrderForPromotion reads the same projection without a lock', async () => {
      manager.findOne.mockResolvedValue(priced());
      manager.find.mockResolvedValue([line({ serviceId: 'svc-1' })]);
      await expect(
        service.getOrderForPromotion('order-1', TENANT),
      ).resolves.toEqual(expected());
      expect(manager.findOne).toHaveBeenCalledWith(LaundryOrderEntity, {
        where: { id: 'order-1', tenantId: TENANT },
      });
      expect(dataSource.transaction).not.toHaveBeenCalled();
    });

    it('getOrderForPromotion throws NotFoundException for a missing or foreign order', async () => {
      manager.findOne.mockResolvedValue(null);
      await expect(
        service.getOrderForPromotion('nope', TENANT),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // Amendment #164 §8.4.5: the non-writing estimate, through the same quote
  // path as `price` (vectors from laundry-line-pricing.spec.ts where they fit).
  describe('previewPrice', () => {
    const query = (
      over: Partial<Parameters<LaundryOrdersService['previewPrice']>[0]> = {},
    ) => ({
      baseServiceId: 'svc-1',
      orderId: 'order-1',
      tenantId: TENANT,
      addOns: [] as { addOnId: string; quantity?: number }[],
      ...over,
    });
    const rule = (
      unit: PricingUnit,
      priceMinorUnits: number,
      minimumChargeMinorUnits: number | null = null,
    ) => ({
      id: `rule-${unit}`,
      minimumChargeMinorUnits,
      priceMinorUnits,
      unit,
    });

    beforeEach(() => {
      orderRepository.findOneBy.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.WEIGHED, weightGrams: 2500 }),
      );
    });

    it('prices PER_KG on the weight, ignores a supplied quantity and applies the floor', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue(
        rule(PricingUnit.PER_KG, 100, 500),
      );

      await expect(
        service.previewPrice(query({ baseQuantity: 7 })),
      ).resolves.toEqual({
        estimatedTotalMinorUnits: 500,
        lines: [
          {
            addOnId: null,
            serviceId: 'svc-1',
            amountMinorUnits: 500,
            description: 'Wash & Fold',
            minimumChargeApplied: true,
            minimumChargeMinorUnits: 500,
            quantity: 2500,
            rateMinorUnits: 100,
            unit: PricingUnit.PER_KG,
          },
        ],
      });
    });

    it('prices PER_ITEM on baseQuantity, default 1, never on weight', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue(
        rule(PricingUnit.PER_ITEM, 1200),
      );

      const three = await service.previewPrice(query({ baseQuantity: 3 }));
      const one = await service.previewPrice(query());

      expect(three.lines[0]).toEqual(
        expect.objectContaining({ amountMinorUnits: 3600, quantity: 3 }),
      );
      expect(one.lines[0]).toEqual(
        expect.objectContaining({ amountMinorUnits: 1200, quantity: 1 }),
      );
    });

    it.each([PricingUnit.FLAT, PricingUnit.PER_SERVICE])(
      'prices %s at quantity 1 and ignores a supplied quantity',
      async (unit) => {
        pricingRulesService.resolveEffectivePricing.mockResolvedValue(
          rule(unit, 900),
        );

        const preview = await service.previewPrice(query({ baseQuantity: 4 }));

        expect(preview.lines[0]).toEqual(
          expect.objectContaining({ amountMinorUnits: 900, quantity: 1 }),
        );
        expect(preview.estimatedTotalMinorUnits).toBe(900);
      },
    );

    it('prices add-ons by the same rule and a repeated addOnId as its own line', async () => {
      pricingRulesService.resolveEffectivePricing.mockImplementation(
        (target: { serviceId?: string }) =>
          Promise.resolve(
            target.serviceId
              ? rule(PricingUnit.FLAT, 1000)
              : rule(PricingUnit.PER_ITEM, 250),
          ),
      );

      const preview = await service.previewPrice(
        query({
          addOns: [{ addOnId: 'ao-1', quantity: 2 }, { addOnId: 'ao-1' }],
        }),
      );

      expect(
        preview.lines.map((line) => [
          line.serviceId ?? line.addOnId,
          line.description,
          line.quantity,
          line.amountMinorUnits,
        ]),
      ).toEqual([
        ['svc-1', 'Wash & Fold', 1, 1000],
        ['ao-1', 'Ironing (add-on)', 2, 500],
        ['ao-1', 'Ironing (add-on)', 1, 250],
      ]);
      expect(preview.estimatedTotalMinorUnits).toBe(1750);
    });

    it.each([LaundryOrderStatus.RECEIVED, LaundryOrderStatus.PRICED])(
      'rejects a %s order',
      async (status) => {
        orderRepository.findOneBy.mockResolvedValue(
          anOrder({ status, weightGrams: 2500 }),
        );

        await expect(service.previewPrice(query())).rejects.toThrow(
          new BadRequestException(
            `Cannot price a laundry order in status ${status}`,
          ),
        );
      },
    );

    it('rejects a WEIGHED order without a recorded weight', async () => {
      orderRepository.findOneBy.mockResolvedValue(
        anOrder({ status: LaundryOrderStatus.WEIGHED, weightGrams: null }),
      );

      await expect(service.previewPrice(query())).rejects.toThrow(
        new BadRequestException('Laundry order has no recorded weight'),
      );
    });

    it('rejects a target with no effective price', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue(null);

      await expect(service.previewPrice(query())).rejects.toThrow(
        new BadRequestException('No effective price for serviceId svc-1'),
      );
    });

    it('reads the order in the query tenant and 404s a missing one', async () => {
      orderRepository.findOneBy.mockResolvedValue(null);

      await expect(service.previewPrice(query())).rejects.toThrow(
        NotFoundException,
      );
      expect(orderRepository.findOneBy).toHaveBeenCalledWith({
        id: 'order-1',
        tenantId: TENANT,
      });
    });

    it.each([0, 1.5])('rejects quantity %s', async (baseQuantity) => {
      await expect(
        service.previewPrice(query({ baseQuantity })),
      ).rejects.toThrow(
        new BadRequestException('quantity must be an integer >= 1'),
      );
    });

    it('never writes: no transaction, no manager call, no audit', async () => {
      pricingRulesService.resolveEffectivePricing.mockResolvedValue(
        rule(PricingUnit.FLAT, 1000),
      );

      await service.previewPrice(query({ addOns: [{ addOnId: 'ao-1' }] }));

      expect(dataSource.transaction).not.toHaveBeenCalled();
      for (const mock of Object.values(manager)) {
        expect(mock).not.toHaveBeenCalled();
      }
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it('agrees with price line for line and in total', async () => {
      pricingRulesService.resolveEffectivePricing.mockImplementation(
        (target: { serviceId?: string }) =>
          Promise.resolve(
            target.serviceId
              ? rule(PricingUnit.PER_KG, 1500, 500)
              : rule(PricingUnit.PER_ITEM, 250),
          ),
      );
      const order = anOrder({
        status: LaundryOrderStatus.WEIGHED,
        weightGrams: 2350,
      });
      orderRepository.findOneBy.mockResolvedValue(order);
      manager.findOne.mockResolvedValue(order);
      manager.findOneByOrFail.mockResolvedValue(order);
      const input = query({ addOns: [{ addOnId: 'ao-1', quantity: 3 }] });

      const preview = await service.previewPrice(input);
      await service.price({ ...input, actorId: 'a' });

      const saved = (manager.save.mock.calls as unknown[][]).map(
        ([row]) =>
          row as {
            addOnId: string | null;
            pricingSnapshot: Record<string, unknown>;
            serviceId: string | null;
          },
      );
      expect(preview.lines).toEqual(
        saved.map(({ addOnId, pricingSnapshot, serviceId }) => {
          const line: Record<string, unknown> = {
            ...pricingSnapshot,
            addOnId,
            serviceId,
          };
          delete line.pricingRuleId;
          return line;
        }),
      );
      expect(manager.update).toHaveBeenCalledWith(
        LaundryOrderEntity,
        { id: 'order-1', tenantId: TENANT },
        expect.objectContaining({
          totalMinorUnits: preview.estimatedTotalMinorUnits,
        }),
      );
    });
  });

  // Competing failures (#159 plan "Error precedence"): each case sets up two
  // or more failures; the first in the table must win, and nothing is
  // written. C1–C6 are characterization tests of `price` as it was before
  // `quote` was extracted.
  describe('error precedence', () => {
    type PriceInput = Omit<PriceLaundryOrderCommand, 'actorId'>;
    const ENTRY_POINTS: Record<
      string,
      (input: PriceInput) => Promise<unknown>
    > = {
      previewPrice: (input) => service.previewPrice(input),
      price: (input) => service.price({ ...input, actorId: 'a' }),
    };
    const RULE = {
      id: 'rule-1',
      minimumChargeMinorUnits: null,
      priceMinorUnits: 1000,
      unit: PricingUnit.FLAT,
    };

    interface PrecedenceCase {
      addOns?: PriceInput['addOns'];
      baseQuantity?: number;
      // Catalog ids whose effective price is missing.
      missingRules?: string[];
      // Catalog ids whose name cannot be read in the tenant.
      missingNames?: string[];
      // `false`: no catalog-name read may happen (a price error won first).
      readsNames?: boolean;
      order?: LaundryOrderEntity | null;
      error: { message: string; type: new (...args: never[]) => Error };
      resolveCalls: number;
    }

    const weighed = anOrder({
      status: LaundryOrderStatus.WEIGHED,
      weightGrams: 2000,
    });
    const badRequest = (message: string) => ({
      message,
      type: BadRequestException,
    });

    const CASES: Array<[string, PrecedenceCase]> = [
      [
        'C1 missing order beats invalid quantity',
        {
          baseQuantity: 0,
          error: {
            message: 'Laundry order order-1 not found',
            type: NotFoundException,
          },
          order: null,
          resolveCalls: 0,
        },
      ],
      [
        'C2 status beats invalid quantity',
        {
          baseQuantity: 0,
          error: badRequest('Cannot price a laundry order in status PRICED'),
          order: anOrder({
            status: LaundryOrderStatus.PRICED,
            weightGrams: 2000,
          }),
          resolveCalls: 0,
        },
      ],
      [
        'C3 weight beats invalid quantity',
        {
          baseQuantity: 0,
          error: badRequest('Laundry order has no recorded weight'),
          order: anOrder({
            status: LaundryOrderStatus.WEIGHED,
            weightGrams: null,
          }),
          resolveCalls: 0,
        },
      ],
      [
        'C4 add-on quantity beats a missing price',
        {
          addOns: [{ addOnId: 'ao-1', quantity: 0 }],
          error: badRequest('quantity must be an integer >= 1'),
          missingRules: ['svc-1'],
          resolveCalls: 0,
        },
      ],
      [
        'C5 first missing price wins, later targets not resolved',
        {
          addOns: [{ addOnId: 'ao-1' }],
          error: badRequest('No effective price for serviceId svc-1'),
          missingRules: ['svc-1', 'ao-1'],
          resolveCalls: 1,
        },
      ],
      [
        'C6 first missing add-on price wins',
        {
          addOns: [{ addOnId: 'ao-1' }, { addOnId: 'ao-2' }],
          error: badRequest('No effective price for addOnId ao-1'),
          missingRules: ['ao-1', 'ao-2'],
          resolveCalls: 2,
        },
      ],
      [
        'C7 missing price beats missing name',
        {
          addOns: [{ addOnId: 'ao-1' }],
          error: badRequest('No effective price for addOnId ao-1'),
          missingNames: ['svc-1'],
          missingRules: ['ao-1'],
          readsNames: false,
          resolveCalls: 2,
        },
      ],
      [
        'C8 base name beats add-on name',
        {
          addOns: [{ addOnId: 'ao-1' }],
          error: badRequest('Service svc-1 could not be resolved'),
          missingNames: ['svc-1', 'ao-1'],
          resolveCalls: 2,
        },
      ],
      [
        'C9 add-on names in input order',
        {
          addOns: [{ addOnId: 'ao-1' }, { addOnId: 'ao-2' }],
          error: badRequest('Add-on ao-2 could not be resolved'),
          missingNames: ['ao-2'],
          resolveCalls: 3,
        },
      ],
    ];

    describe.each(Object.keys(ENTRY_POINTS))('%s', (entryPoint) => {
      it.each(CASES)('%s', async (_name, c) => {
        const order = c.order === undefined ? weighed : c.order;
        manager.findOne.mockResolvedValue(order);
        orderRepository.findOneBy.mockResolvedValue(order);
        const missing = new Set(c.missingRules ?? []);
        const unnamed = new Set(c.missingNames ?? []);
        const named = (ids: string[]) =>
          Promise.resolve(
            ids
              .filter((id) => !unnamed.has(id))
              .map((id) => ({ id, name: `Name ${id}` })),
          );
        servicesService.getServicesByIds.mockImplementation(named);
        addOnsService.getAddOnsByIds.mockImplementation(named);
        pricingRulesService.resolveEffectivePricing.mockImplementation(
          (target: { addOnId?: string; serviceId?: string }) =>
            Promise.resolve(
              missing.has(target.serviceId ?? (target.addOnId as string))
                ? null
                : RULE,
            ),
        );

        const error: unknown = await ENTRY_POINTS[entryPoint]({
          baseServiceId: 'svc-1',
          orderId: 'order-1',
          tenantId: TENANT,
          addOns: c.addOns ?? [],
          baseQuantity: c.baseQuantity,
        }).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(c.error.type);
        expect((error as Error).message).toBe(c.error.message);
        expect(
          pricingRulesService.resolveEffectivePricing,
        ).toHaveBeenCalledTimes(c.resolveCalls);
        expect(manager.save).not.toHaveBeenCalled();
        expect(manager.update).not.toHaveBeenCalled();
        expect(auditLogger.log).not.toHaveBeenCalled();
        if (entryPoint === 'previewPrice') {
          expect(dataSource.transaction).not.toHaveBeenCalled();
        }
        if (c.readsNames === false) {
          expect(servicesService.getServicesByIds).not.toHaveBeenCalled();
          expect(addOnsService.getAddOnsByIds).not.toHaveBeenCalled();
        }
      });
    });
  });
});
