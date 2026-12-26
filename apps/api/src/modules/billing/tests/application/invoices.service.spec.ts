import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource, EntityManager } from 'typeorm';
import { AUDIT_LOGGER } from '../../../../platform/audit/application/audit-logger.port';
import { AdminScope } from '../../../../platform/auth/domain/admin-scope';
import { PricingUnit } from '../../../catalog/domain/pricing-unit';
import { AddOnsService } from '../../../catalog/application/services/add-ons.service';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { LaundryOrdersService } from '../../../laundry/application/services/laundry-orders.service';
import { LaundryOrderStatus } from '../../../laundry/domain/laundry-order-status';
import { LaundryLogisticsReader } from '../../../logistics/application/services/laundry-logistics-reader';
import { LaundryLogisticsDirection } from '../../../logistics/domain/laundry-logistics-direction';
import { AppliedDiscountReader } from '../../../promotions/application/services/applied-discount-reader';
import { InvoiceLineKind } from '../../domain/invoice-line-kind';
import { INVOICE_TOTAL_TOO_LARGE } from '../../domain/invoice-refusal-reasons';
import { InvoicePaymentStatus } from '../../domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../../domain/invoice-payment-terms';
import { InvoiceEntity } from '../../infrastructure/persistence/invoice.entity';
import { InvoicesService } from '../../application/services/invoices.service';
import { InvoicePaymentWriter } from '../../application/services/invoice-payment-writer';
import { InvoiceVoidWriter } from '../../application/services/invoice-void-writer';

// Mocked Repository/DataSource unit tests (plan §7 Slice D). The mock
// `manager` stands in for the transaction EntityManager; `query` answers the
// per-tenant counter upsert (#87 slice decision 9).
//
// Generation runs wholly inside `dataSource.transaction` (Amendment #42 to
// #38, §11.1 item 7; #42 plan decision y): the order lock, eligibility, the
// active check, the predecessor query, catalog resolution, the fee read,
// number allocation, the saves and the audit. Every refusal is raised inside
// the callback, so the transaction rolls back and no number is consumed.
describe('InvoicesService', () => {
  let service: InvoicesService;
  let manager: {
    create: jest.Mock;
    save: jest.Mock;
    findOneBy: jest.Mock;
    findOneByOrFail: jest.Mock;
    query: jest.Mock;
  };
  let dataSource: { transaction: jest.Mock };
  let invoiceRepository: { findOneBy: jest.Mock };
  let laundryOrdersService: { lockOrderForInvoicing: jest.Mock };
  let logisticsReader: { listFeesForInvoicing: jest.Mock };
  let discountReader: { findForInvoicing: jest.Mock };
  let servicesService: { getServicesByIds: jest.Mock };
  let addOnsService: { getAddOnsByIds: jest.Mock };
  let auditLogger: { log: jest.Mock };
  let paymentWriter: { lockForPayment: jest.Mock };
  let voidWriter: { applyVoid: jest.Mock };

  const anOrder = (over = {}) => ({
    id: 'order-1',
    customerId: 'cust-1',
    tenantId: 't-a',
    lines: [
      {
        addOnId: null,
        pricingSnapshot: {
          amountMinorUnits: 3525,
          quantity: 2350,
          rateMinorUnits: 1500,
          unit: PricingUnit.PER_KG,
        },
        serviceId: 'svc-1',
      },
      {
        addOnId: 'addon-1',
        pricingSnapshot: {
          amountMinorUnits: 200,
          quantity: 1,
          rateMinorUnits: 200,
          unit: PricingUnit.FLAT,
        },
        serviceId: null,
      },
    ],
    status: LaundryOrderStatus.PRICED,
    totalMinorUnits: 3725,
    ...over,
  });

  const cmd = (over = {}) => ({
    actorId: 'actor-1',
    laundryOrderId: 'order-1',
    tenantId: 't-a',
    paymentTerms: InvoicePaymentTerms.PAY_NOW,
    ...over,
  });

  const fee = (
    direction: LaundryLogisticsDirection,
    feeMinorUnits: number,
  ) => ({
    direction,
    feeMinorUnits,
    legId: `leg-${direction}`,
  });

  let seq = 0;
  // Rows the predecessor query returns (#222 decision d); [] = first-time
  // generation.
  let predecessorRows: { id: string }[] = [];
  const isPredecessorQuery = (sql: string) => sql.includes('NOT EXISTS');
  const counterCalls = () =>
    (manager.query.mock.calls as [string, unknown[]][]).filter(
      ([sql]) => !isPredecessorQuery(sql),
    );
  const notVoid: unknown = expect.objectContaining({
    _type: 'not',
    _value: 'VOID',
  });

  beforeEach(async () => {
    seq = 41;
    predecessorRows = [];
    let created = 0;
    manager = {
      create: jest.fn((_e: unknown, data: Record<string, unknown>) => ({
        id: `generated-${++created}`,
        ...data,
      })),
      findOneBy: jest.fn().mockResolvedValue(null),
      findOneByOrFail: jest.fn((_e: unknown, where: { id: string }) =>
        Promise.resolve({ id: where.id, invoiceNumber: 'INV-2026-000042' }),
      ),
      query: jest.fn((sql: string) =>
        Promise.resolve(
          isPredecessorQuery(sql)
            ? predecessorRows
            : [{ lastValue: String(++seq) }],
        ),
      ),
      save: jest.fn((entity: unknown) => Promise.resolve(entity)),
    };
    dataSource = {
      transaction: jest.fn((fn: (m: unknown) => unknown) => fn(manager)),
    };
    invoiceRepository = { findOneBy: jest.fn().mockResolvedValue(null) };
    laundryOrdersService = {
      lockOrderForInvoicing: jest.fn().mockResolvedValue(anOrder()),
    };
    logisticsReader = {
      listFeesForInvoicing: jest.fn().mockResolvedValue([]),
    };
    // No applied promotion by default: generation as before #40.
    discountReader = {
      findForInvoicing: jest.fn().mockResolvedValue(null),
    };
    servicesService = {
      getServicesByIds: jest
        .fn()
        .mockResolvedValue([{ id: 'svc-1', name: 'Wash & Fold' }]),
    };
    addOnsService = {
      getAddOnsByIds: jest
        .fn()
        .mockResolvedValue([{ id: 'addon-1', name: 'Starch Finish' }]),
    };
    auditLogger = { log: jest.fn().mockResolvedValue(undefined) };
    paymentWriter = { lockForPayment: jest.fn().mockResolvedValue(null) };
    voidWriter = { applyVoid: jest.fn().mockResolvedValue(undefined) };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: DataSource, useValue: dataSource },
        {
          provide: getRepositoryToken(InvoiceEntity),
          useValue: invoiceRepository,
        },
        { provide: LaundryOrdersService, useValue: laundryOrdersService },
        { provide: LaundryLogisticsReader, useValue: logisticsReader },
        { provide: AppliedDiscountReader, useValue: discountReader },
        { provide: ServicesService, useValue: servicesService },
        { provide: AddOnsService, useValue: addOnsService },
        { provide: AUDIT_LOGGER, useValue: auditLogger },
        { provide: InvoicePaymentWriter, useValue: paymentWriter },
        { provide: InvoiceVoidWriter, useValue: voidWriter },
      ],
    }).compile();

    service = module.get(InvoicesService);
  });

  const savedEntities = (): Array<Record<string, unknown>> =>
    (manager.save.mock.calls as unknown[][]).map(
      (c) => c[0] as Record<string, unknown>,
    );

  const savedInvoice = () => savedEntities().find((e) => 'invoiceNumber' in e);

  const savedLines = () => savedEntities().filter((e) => 'description' in e);

  // The promise `dataSource.transaction` returned for the first call.
  const transactionResult = () =>
    (dataSource.transaction.mock.results[0] as { value: Promise<unknown> })
      .value;

  describe('golden path', () => {
    it('builds the invoice from the priced order', async () => {
      await service.generateFromOrder(cmd());

      const inv = savedInvoice()!;
      expect(inv).toEqual(
        expect.objectContaining({
          appliedPromotionId: null,
          customerId: 'cust-1',
          laundryOrderId: 'order-1',
          tenantId: 't-a',
          amountPaidMinorUnits: 0,
          discountDescription: null,
          discountMinorUnits: 0,
          invoiceNumber: 'INV-2026-000042',
          paymentStatus: InvoicePaymentStatus.UNPAID,
          paymentTerms: InvoicePaymentTerms.PAY_NOW,
          subtotalMinorUnits: 3725,
          totalMinorUnits: 3725,
        }),
      );
    });

    it('copies each line snapshot verbatim, freezes the catalog name and marks it ORDER_LINE', async () => {
      await service.generateFromOrder(cmd());

      const lines = savedLines();
      expect(lines).toEqual([
        expect.objectContaining({
          amountMinorUnits: 3525,
          description: 'Wash & Fold',
          kind: InvoiceLineKind.ORDER_LINE,
          quantity: 2350,
          rateMinorUnits: 1500,
          unit: PricingUnit.PER_KG,
        }),
        expect.objectContaining({
          amountMinorUnits: 200,
          description: 'Starch Finish (add-on)',
          kind: InvoiceLineKind.ORDER_LINE,
          quantity: 1,
          rateMinorUnits: 200,
          unit: PricingUnit.FLAT,
        }),
      ]);
    });

    it('allocates exactly one number from the tenant counter on the transaction manager', async () => {
      await service.generateFromOrder(cmd());
      expect(counterCalls()).toHaveLength(1);
      const [sql, params] = counterCalls()[0];
      expect(sql).toMatch(/INSERT INTO "invoice_number_counter"/);
      expect(sql).not.toMatch(/nextval|MAX\(/i);
      expect(params).toEqual(['t-a']);
    });

    it('locks the order on the transaction manager and scopes the active check, the fee read and the re-read by tenant', async () => {
      await service.generateFromOrder(cmd());
      expect(laundryOrdersService.lockOrderForInvoicing).toHaveBeenCalledWith(
        manager,
        'order-1',
        't-a',
      );
      expect(manager.findOneBy).toHaveBeenCalledWith(InvoiceEntity, {
        laundryOrderId: 'order-1',
        tenantId: 't-a',
        paymentStatus: notVoid,
      });
      expect(logisticsReader.listFeesForInvoicing).toHaveBeenCalledWith(
        manager,
        'order-1',
        't-a',
      );
      expect(manager.findOneByOrFail).toHaveBeenCalledWith(InvoiceEntity, {
        id: 'generated-1',
        tenantId: 't-a',
      });
    });

    // Review Focus 4: the invoice's and the audit's tenant come from the
    // tenant-scoped order row (which `lockOrderForInvoicing` matched on the
    // command's tenant), never from an independent request value.
    it('stamps the invoice, its number and the audit with the order row’s tenant', async () => {
      // Distinct values (never equal at runtime, since the lookup filters on
      // the command's tenant) so the test can tell the two sources apart.
      laundryOrdersService.lockOrderForInvoicing.mockResolvedValue(
        anOrder({ tenantId: 't-order' }),
      );
      await service.generateFromOrder(cmd({ tenantId: 't-cmd' }));

      expect(laundryOrdersService.lockOrderForInvoicing).toHaveBeenCalledWith(
        manager,
        'order-1',
        't-cmd',
      );
      expect(savedInvoice()).toEqual(
        expect.objectContaining({ tenantId: 't-order' }),
      );
      expect(counterCalls()[0][1]).toEqual(['t-order']);
      expect(manager.findOneBy).toHaveBeenCalledWith(InvoiceEntity, {
        laundryOrderId: 'order-1',
        tenantId: 't-order',
        paymentStatus: notVoid,
      });
      expect(logisticsReader.listFeesForInvoicing).toHaveBeenCalledWith(
        manager,
        'order-1',
        't-order',
      );
      expect(manager.findOneByOrFail).toHaveBeenCalledWith(InvoiceEntity, {
        id: 'generated-1',
        tenantId: 't-order',
      });
      expect(auditLogger.log).toHaveBeenCalledWith({
        actorId: 'actor-1',
        entityId: 'generated-1',
        tenantId: 't-order',
        action: 'invoice.generated',
        entityType: 'invoice',
        scope: AdminScope.TENANT,
      });
    });

    it('runs every read and write in one transaction, never on the repository', async () => {
      await service.generateFromOrder(cmd());
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      expect(counterCalls()).toHaveLength(1);
      expect(manager.save).toHaveBeenCalledTimes(3);
      expect(invoiceRepository.findOneBy).not.toHaveBeenCalled();
      // Catalog names are read on the transaction manager too: no second
      // pool connection while the order lock is held (fix round 1).
      expect(servicesService.getServicesByIds).toHaveBeenCalledWith(
        ['svc-1'],
        't-a',
        manager,
      );
      expect(addOnsService.getAddOnsByIds).toHaveBeenCalledWith(
        ['addon-1'],
        't-a',
        manager,
      );
    });

    it('runs the steps in the order lock → active check → applied discount → predecessor → catalog → fees → allocation → saves → audit', async () => {
      const calls: string[] = [];
      laundryOrdersService.lockOrderForInvoicing.mockImplementation(() => {
        calls.push('lock');
        return Promise.resolve(anOrder());
      });
      manager.findOneBy.mockImplementation(() => {
        calls.push('active-check');
        return Promise.resolve(null);
      });
      manager.query.mockImplementation((sql: string) => {
        calls.push(isPredecessorQuery(sql) ? 'predecessor' : 'allocate');
        return Promise.resolve(
          isPredecessorQuery(sql) ? [] : [{ lastValue: '42' }],
        );
      });
      servicesService.getServicesByIds.mockImplementation(
        (_ids: string[], _tenantId: string, m: unknown) => {
          calls.push(m === manager ? 'catalog' : 'catalog-off-manager');
          return Promise.resolve([{ id: 'svc-1', name: 'Wash & Fold' }]);
        },
      );
      addOnsService.getAddOnsByIds.mockImplementation(
        (_ids: string[], _tenantId: string, m: unknown) => {
          calls.push(m === manager ? 'catalog' : 'catalog-off-manager');
          return Promise.resolve([{ id: 'addon-1', name: 'Starch Finish' }]);
        },
      );
      discountReader.findForInvoicing.mockImplementation((m: unknown) => {
        calls.push(m === manager ? 'discount' : 'discount-off-manager');
        return Promise.resolve(null);
      });
      logisticsReader.listFeesForInvoicing.mockImplementation(() => {
        calls.push('fees');
        return Promise.resolve([
          fee(LaundryLogisticsDirection.COLLECTION, 5000),
        ]);
      });
      manager.save.mockImplementation((entity: Record<string, unknown>) => {
        calls.push('invoiceNumber' in entity ? 'save-invoice' : 'save-line');
        return Promise.resolve(entity);
      });
      auditLogger.log.mockImplementation(() => {
        calls.push('audit');
        return Promise.resolve();
      });

      await service.generateFromOrder(cmd());

      expect(calls).toEqual([
        'lock',
        'active-check',
        'discount',
        'predecessor',
        'catalog',
        'catalog',
        'fees',
        'allocate',
        'save-invoice',
        'save-line',
        'save-line',
        'save-line',
        'audit',
      ]);
    });

    it('sets dueDate to issueDate for PAY_NOW', async () => {
      await service.generateFromOrder(
        cmd({ paymentTerms: InvoicePaymentTerms.PAY_NOW }),
      );
      const inv = savedInvoice()!;
      expect(inv.dueDate).toEqual(inv.issueDate);
    });

    it.each([
      InvoicePaymentTerms.PAY_ON_COMPLETION,
      InvoicePaymentTerms.PAY_ON_DELIVERY,
    ])('leaves dueDate null for %s', async (terms) => {
      await service.generateFromOrder(cmd({ paymentTerms: terms }));
      expect(savedInvoice()!.dueDate).toBeNull();
    });
  });

  // Laundry Logistics spec §4.8; Amendment #42 to #38, §11.1 items 2–3.
  describe('logistics fee lines', () => {
    it('adds exactly one line for a non-zero collection fee and none for a zero return fee; totals include it', async () => {
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.COLLECTION, 5000),
        fee(LaundryLogisticsDirection.RETURN_DELIVERY, 0),
      ]);

      await service.generateFromOrder(cmd());

      const feeLines = savedLines().filter(
        (l) => l.kind !== InvoiceLineKind.ORDER_LINE,
      );
      expect(feeLines).toHaveLength(1);
      // `generated-1` is the invoice, 2–3 the order lines.
      expect(feeLines[0]).toEqual({
        id: 'generated-4',
        invoiceId: 'generated-1',
        amountMinorUnits: 5000,
        description: 'Collection',
        kind: InvoiceLineKind.COLLECTION_FEE,
        quantity: 1,
        rateMinorUnits: 5000,
        unit: PricingUnit.FLAT,
      });
      expect(savedInvoice()).toEqual(
        expect.objectContaining({
          subtotalMinorUnits: 8725,
          totalMinorUnits: 8725,
        }),
      );
    });

    it('appends both fee lines after the order lines, collection first', async () => {
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.COLLECTION, 5000),
        fee(LaundryLogisticsDirection.RETURN_DELIVERY, 7500),
      ]);

      await service.generateFromOrder(cmd());

      expect(
        savedLines().map((l) => [l.kind, l.description, l.amountMinorUnits]),
      ).toEqual([
        [InvoiceLineKind.ORDER_LINE, 'Wash & Fold', 3525],
        [InvoiceLineKind.ORDER_LINE, 'Starch Finish (add-on)', 200],
        [InvoiceLineKind.COLLECTION_FEE, 'Collection', 5000],
        [InvoiceLineKind.RETURN_DELIVERY_FEE, 'Return delivery', 7500],
      ]);
      expect(savedLines()[3]).toEqual(
        expect.objectContaining({
          quantity: 1,
          rateMinorUnits: 7500,
          unit: PricingUnit.FLAT,
        }),
      );
      expect(savedInvoice()).toEqual(
        expect.objectContaining({
          subtotalMinorUnits: 16225,
          totalMinorUnits: 16225,
        }),
      );
    });

    it('adds no line when every fee is zero', async () => {
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.COLLECTION, 0),
        fee(LaundryLogisticsDirection.RETURN_DELIVERY, 0),
      ]);

      await service.generateFromOrder(cmd());

      expect(savedLines()).toHaveLength(2);
      expect(savedInvoice()).toEqual(
        expect.objectContaining({ totalMinorUnits: 3725 }),
      );
    });
  });

  // Review M1: the order lines plus the fee lines may not exceed the int4
  // column bound; the refusal precedes number allocation and every save.
  describe('invoice total bound', () => {
    const MAX = 2_147_483_647;
    const MESSAGE = 'Invoice total exceeds the maximum of ₱21,474,836.47';

    it('accepts a total of exactly 2_147_483_647', async () => {
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.RETURN_DELIVERY, MAX - 3725),
      ]);

      await service.generateFromOrder(cmd());

      expect(savedInvoice()).toEqual(
        expect.objectContaining({
          subtotalMinorUnits: MAX,
          totalMinorUnits: MAX,
        }),
      );
    });

    it('refuses a total one above the bound, before number allocation and any save', async () => {
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.RETURN_DELIVERY, MAX - 3725 + 1),
      ]);

      await expect(service.generateFromOrder(cmd())).rejects.toThrow(
        new BadRequestException(MESSAGE),
      );
      await expect(transactionResult()).rejects.toThrow(
        new BadRequestException(MESSAGE),
      );
      expect(counterCalls()).toHaveLength(0);
      expect(manager.save).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();

      // #272 spec §5.2 items 1, 2 and 4, §7.2 item 1: the refusal carries
      // the reason; its message, status and every other field are unchanged.
      const thrown = (await service
        .generateFromOrder(cmd())
        .catch((error: unknown) => error)) as BadRequestException;
      expect(thrown).toBeInstanceOf(BadRequestException);
      expect(thrown.getStatus()).toBe(400);
      expect(thrown.getResponse()).toEqual({
        error: 'Bad Request',
        message: MESSAGE,
        reason: 'INVOICE_TOTAL_TOO_LARGE',
        statusCode: 400,
      });
    });

    // §5.3 invariant 1: a shipped reason is never renamed.
    it('pins the reason literal', () => {
      expect(INVOICE_TOTAL_TOO_LARGE).toBe('INVOICE_TOTAL_TOO_LARGE');
    });
  });

  // Laundry Promotions spec §4.8 (#40 Task 8; plan P4): generation copies
  // the order's in-effect applied discount, read on the transaction manager
  // under the order lock, after the active check.
  describe('applied promotion discount', () => {
    const applied = (over = {}) => ({
      appliedPromotionId: 'applied-1',
      description: 'Welcome 10% (WELCOME10)',
      discountMinorUnits: 373,
      ...over,
    });

    it('reads the in-effect applied discount on the transaction manager, scoped by the order row and its tenant', async () => {
      laundryOrdersService.lockOrderForInvoicing.mockResolvedValue(
        anOrder({ tenantId: 't-order' }),
      );
      await service.generateFromOrder(cmd({ tenantId: 't-cmd' }));
      expect(discountReader.findForInvoicing).toHaveBeenCalledTimes(1);
      expect(discountReader.findForInvoicing).toHaveBeenCalledWith(
        manager,
        'order-1',
        't-order',
      );
    });

    it('writes the discount, the total net of it, the description and the applied promotion id', async () => {
      discountReader.findForInvoicing.mockResolvedValue(applied());
      await service.generateFromOrder(cmd());
      expect(savedInvoice()).toEqual(
        expect.objectContaining({
          appliedPromotionId: 'applied-1',
          discountDescription: 'Welcome 10% (WELCOME10)',
          discountMinorUnits: 373,
          subtotalMinorUnits: 3725,
          totalMinorUnits: 3352,
        }),
      );
    });

    it('never discounts a fee: the fee lines stay whole and the total is subtotal minus the discount', async () => {
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.RETURN_DELIVERY, 7500),
      ]);
      discountReader.findForInvoicing.mockResolvedValue(
        applied({ discountMinorUnits: 3725 }),
      );
      await service.generateFromOrder(cmd());
      expect(savedInvoice()).toEqual(
        expect.objectContaining({
          discountMinorUnits: 3725,
          subtotalMinorUnits: 3725 + 7500,
          totalMinorUnits: 7500,
        }),
      );
      expect(savedLines()).toContainEqual(
        expect.objectContaining({
          amountMinorUnits: 7500,
          kind: InvoiceLineKind.RETURN_DELIVERY_FEE,
        }),
      );
    });

    it('with no applied promotion writes discount 0 and both fields null', async () => {
      discountReader.findForInvoicing.mockResolvedValue(null);
      await service.generateFromOrder(cmd());
      expect(savedInvoice()).toEqual(
        expect.objectContaining({
          appliedPromotionId: null,
          discountDescription: null,
          discountMinorUnits: 0,
          subtotalMinorUnits: 3725,
          totalMinorUnits: 3725,
        }),
      );
    });

    it('is not read when the active check refuses', async () => {
      manager.findOneBy.mockResolvedValue({ id: 'existing' });
      await expect(service.generateFromOrder(cmd())).rejects.toThrow(
        ConflictException,
      );
      expect(discountReader.findForInvoicing).not.toHaveBeenCalled();
    });

    it('leaves the ceiling check on the subtotal: a discount never lets an oversized invoice through', async () => {
      const MAX = 2_147_483_647;
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.RETURN_DELIVERY, MAX - 3725 + 1),
      ]);
      discountReader.findForInvoicing.mockResolvedValue(
        applied({ discountMinorUnits: 3725 }),
      );
      await expect(service.generateFromOrder(cmd())).rejects.toThrow(
        new BadRequestException(
          'Invoice total exceeds the maximum of ₱21,474,836.47',
        ),
      );
      expect(counterCalls()).toHaveLength(0);
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  // Amendment #42 to #38, §11.1 item 7: every refusal is thrown inside the
  // transaction callback (so the transaction rolls back), before a number
  // is allocated and before anything is saved or audited.
  describe('refusals inside the transaction', () => {
    async function expectRefusedInside(error: Error | (new () => Error)) {
      await expect(service.generateFromOrder(cmd())).rejects.toThrow(error);
      expect(dataSource.transaction).toHaveBeenCalledTimes(1);
      await expect(transactionResult()).rejects.toThrow(error);
      expect(counterCalls()).toHaveLength(0);
      expect(manager.save).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    }

    it('not found (missing or other-tenant order): NotFoundException', async () => {
      laundryOrdersService.lockOrderForInvoicing.mockResolvedValue(null);
      await expectRefusedInside(
        new NotFoundException('Laundry order order-1 not found'),
      );
      expect(manager.findOneBy).not.toHaveBeenCalled();
    });

    it('unpriced: BadRequestException', async () => {
      laundryOrdersService.lockOrderForInvoicing.mockResolvedValue(
        anOrder({ totalMinorUnits: null }),
      );
      await expectRefusedInside(
        new BadRequestException(
          'Laundry order is not priced — no invoice can be generated',
        ),
      );
    });

    it.each([
      LaundryOrderStatus.AWAITING_COLLECTION,
      LaundryOrderStatus.CANCELLED,
      LaundryOrderStatus.REJECTED,
      LaundryOrderStatus.LOST,
      LaundryOrderStatus.DAMAGED,
      LaundryOrderStatus.REFUNDED,
    ])('excluded status %s: BadRequestException', async (status) => {
      // Priced on purpose: the status alone must refuse it (spec §4.8 "so
      // the refusal does not rest on the null total alone").
      laundryOrdersService.lockOrderForInvoicing.mockResolvedValue(
        anOrder({ status }),
      );
      await expectRefusedInside(
        new BadRequestException(
          `Cannot generate an invoice for a laundry order in status ${status}`,
        ),
      );
    });

    it('no priced lines: BadRequestException', async () => {
      laundryOrdersService.lockOrderForInvoicing.mockResolvedValue(
        anOrder({ lines: [] }),
      );
      await expectRefusedInside(
        new BadRequestException('Laundry order has no priced lines'),
      );
    });

    it('active invoice: ConflictException', async () => {
      manager.findOneBy.mockResolvedValue({ id: 'existing' });
      await expectRefusedInside(
        new ConflictException(
          'An invoice already exists for this laundry order',
        ),
      );
      expect(manager.query).not.toHaveBeenCalled();
    });

    it('unresolvable service id: BadRequestException', async () => {
      servicesService.getServicesByIds.mockResolvedValue([]);
      await expectRefusedInside(
        new BadRequestException('Service svc-1 could not be resolved'),
      );
    });

    it('unresolvable add-on id: BadRequestException', async () => {
      addOnsService.getAddOnsByIds.mockResolvedValue([]);
      await expectRefusedInside(
        new BadRequestException('Add-on addon-1 could not be resolved'),
      );
    });

    it.each([
      LaundryOrderStatus.PRICED,
      LaundryOrderStatus.AWAITING_PAYMENT,
      LaundryOrderStatus.PAID,
      LaundryOrderStatus.PROCESSING,
      LaundryOrderStatus.READY,
      LaundryOrderStatus.AWAITING_PICKUP,
      LaundryOrderStatus.AWAITING_DELIVERY,
      LaundryOrderStatus.COMPLETED,
    ])('accepts an allowed status: %s', async (status) => {
      laundryOrdersService.lockOrderForInvoicing.mockResolvedValue(
        anOrder({ status }),
      );
      await expect(service.generateFromOrder(cmd())).resolves.toBeDefined();
    });
  });

  describe('catalog resolution', () => {
    it('generateFromOrder resolves line names within the command tenant', async () => {
      await service.generateFromOrder(cmd({ tenantId: 't-a' }));

      expect(servicesService.getServicesByIds).toHaveBeenCalledWith(
        ['svc-1'],
        't-a',
        manager,
      );
      expect(addOnsService.getAddOnsByIds).toHaveBeenCalledWith(
        ['addon-1'],
        't-a',
        manager,
      );
    });

    it('generateFromOrder with a line whose service is in another tenant keeps the existing 400', async () => {
      servicesService.getServicesByIds.mockResolvedValue([]);
      await expect(
        service.generateFromOrder(cmd({ tenantId: 't-b' })),
      ).rejects.toThrow(
        new BadRequestException('Service svc-1 could not be resolved'),
      );
    });
  });

  describe('unique-constraint failure semantics', () => {
    const violation = (constraint: string) =>
      Object.assign(new Error('duplicate key value'), {
        code: '23505',
        constraint,
      });

    // F1: the mapping happens inside the transaction callback, so the
    // callback (and therefore `dataSource.transaction`) rejects with it —
    // which is what makes TypeORM roll the counter increment back before
    // rethrowing (slice decision 9).
    // Invoice Voiding §4.6 guarantee 4, §4.8: both generation indexes map to
    // a conflict.
    it.each(['uq_invoice_active_laundry_order', 'uq_invoice_replaces_invoice'])(
      'translates a %s violation to ConflictException inside the transaction',
      async (constraint) => {
        manager.save.mockImplementation((entity: Record<string, unknown>) =>
          'invoiceNumber' in entity
            ? Promise.reject(violation(constraint))
            : Promise.resolve(entity),
        );
        await expect(service.generateFromOrder(cmd())).rejects.toThrow(
          ConflictException,
        );
        await expect(transactionResult()).rejects.toThrow(ConflictException);
        expect(auditLogger.log).not.toHaveBeenCalled();
      },
    );

    it('rethrows a uq_invoice_tenant_number violation unchanged', async () => {
      const err = violation('uq_invoice_tenant_number');
      manager.save.mockImplementation((entity: Record<string, unknown>) =>
        'invoiceNumber' in entity
          ? Promise.reject(err)
          : Promise.resolve(entity),
      );
      await expect(service.generateFromOrder(cmd())).rejects.toBe(err);
    });

    // #42 plan decision y: `uq_invoice_line_fee_kind` is a programming-error
    // index, never a business conflict — rethrown unchanged (a 500).
    it('rethrows a uq_invoice_line_fee_kind violation on a fee line unchanged', async () => {
      logisticsReader.listFeesForInvoicing.mockResolvedValue([
        fee(LaundryLogisticsDirection.COLLECTION, 5000),
      ]);
      const err = violation('uq_invoice_line_fee_kind');
      manager.save.mockImplementation((entity: Record<string, unknown>) =>
        entity.kind === InvoiceLineKind.COLLECTION_FEE
          ? Promise.reject(err)
          : Promise.resolve(entity),
      );
      await expect(service.generateFromOrder(cmd())).rejects.toBe(err);
      expect(auditLogger.log).not.toHaveBeenCalled();
    });
  });

  // Invoice Voiding spec §4.5, §4.6 guarantees 4–6 (#222 plan Task 4).
  describe('replacement generation', () => {
    it('links the replacement to the void predecessor and records it in the audit', async () => {
      predecessorRows = [{ id: 'void-1' }];
      await service.generateFromOrder(cmd());

      expect(savedInvoice()).toEqual(
        expect.objectContaining({ replacesInvoiceId: 'void-1' }),
      );
      expect(auditLogger.log).toHaveBeenCalledWith({
        actorId: 'actor-1',
        entityId: 'generated-1',
        tenantId: 't-a',
        action: 'invoice.generated',
        entityType: 'invoice',
        metadata: { replacesInvoiceId: 'void-1' },
        scope: AdminScope.TENANT,
      });
    });

    it('first-time generation has no link and no audit metadata', async () => {
      await service.generateFromOrder(cmd());

      expect(savedInvoice()).toEqual(
        expect.objectContaining({ replacesInvoiceId: null }),
      );
      const event = (auditLogger.log.mock.calls as unknown[][])[0][0];
      expect(event).not.toHaveProperty('metadata');
    });

    it('scopes the predecessor query by tenant and order', async () => {
      await service.generateFromOrder(cmd());
      const call = (manager.query.mock.calls as [string, unknown[]][]).find(
        ([sql]) => isPredecessorQuery(sql),
      );
      expect(call?.[0]).toMatch(/"paymentStatus" = 'VOID'/);
      expect(call?.[1]).toEqual(['t-a', 'order-1']);
    });

    it('rejects two unlinked void predecessors as an integrity failure and saves nothing', async () => {
      predecessorRows = [{ id: 'void-1' }, { id: 'void-2' }];
      await expect(service.generateFromOrder(cmd())).rejects.toThrow(
        /predecessor/,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  // Invoice Voiding spec §4.4, §4.6 (#222 plan Task 3).
  describe('voidInvoice', () => {
    const voidCmd = (over = {}) => ({
      actorId: 'actor-1',
      invoiceId: 'inv-1',
      tenantId: 't-a',
      reason: '  Wrong terms  ',
      ...over,
    });
    const locked = (over = {}) => ({
      id: 'inv-1',
      tenantId: 't-a',
      amountPaidMinorUnits: 0,
      invoiceNumber: 'INV-2026-000042',
      paymentStatus: InvoicePaymentStatus.UNPAID,
      ...over,
    });

    it.each([
      ['   ', 'A void reason is required'],
      ['a'.repeat(501), 'The void reason must be at most 500 characters'],
    ])(
      'A1/A2: rejects reason %# before opening a transaction',
      async (reason, message) => {
        await expect(service.voidInvoice(voidCmd({ reason }))).rejects.toThrow(
          new BadRequestException(message),
        );
        expect(dataSource.transaction).not.toHaveBeenCalled();
      },
    );

    it('B1: a missing locked row is NotFoundException', async () => {
      paymentWriter.lockForPayment.mockResolvedValue(null);
      await expect(service.voidInvoice(voidCmd())).rejects.toThrow(
        new NotFoundException('Invoice inv-1 not found'),
      );
      expect(voidWriter.applyVoid).not.toHaveBeenCalled();
    });

    it('B2: an already VOID invoice is rejected with no write and no audit', async () => {
      paymentWriter.lockForPayment.mockResolvedValue(
        locked({ paymentStatus: InvoicePaymentStatus.VOID }),
      );
      await expect(service.voidInvoice(voidCmd())).rejects.toThrow(
        new BadRequestException('Invoice is already void'),
      );
      expect(voidWriter.applyVoid).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it('B3: an invoice holding money names the amount and says refund first', async () => {
      paymentWriter.lockForPayment.mockResolvedValue(
        locked({
          amountPaidMinorUnits: 400,
          paymentStatus: InvoicePaymentStatus.PARTIALLY_PAID,
        }),
      );
      await expect(service.voidInvoice(voidCmd())).rejects.toThrow(
        new BadRequestException(
          'Invoice still holds ₱4.00 in payments. Refund every payment before voiding it',
        ),
      );
      expect(voidWriter.applyVoid).not.toHaveBeenCalled();
      expect(auditLogger.log).not.toHaveBeenCalled();
    });

    it.each([InvoicePaymentStatus.UNPAID, InvoicePaymentStatus.REFUNDED])(
      'voids a %s invoice holding no money: write, one audit, re-read',
      async (previousPaymentStatus) => {
        paymentWriter.lockForPayment.mockResolvedValue(
          locked({ paymentStatus: previousPaymentStatus }),
        );
        const reread = { id: 'inv-1', paymentStatus: 'VOID' };
        manager.findOneByOrFail.mockResolvedValue(reread);

        await expect(service.voidInvoice(voidCmd())).resolves.toBe(reread);

        expect(paymentWriter.lockForPayment).toHaveBeenCalledWith(
          manager,
          'inv-1',
          't-a',
        );
        expect(voidWriter.applyVoid).toHaveBeenCalledWith(
          manager,
          { id: 'inv-1', tenantId: 't-a' },
          { voidedByStaffId: 'actor-1', voidReason: 'Wrong terms' },
        );
        expect(auditLogger.log).toHaveBeenCalledTimes(1);
        expect(auditLogger.log).toHaveBeenCalledWith({
          actorId: 'actor-1',
          entityId: 'inv-1',
          tenantId: 't-a',
          action: 'invoice.voided',
          entityType: 'invoice',
          metadata: {
            invoiceNumber: 'INV-2026-000042',
            previousPaymentStatus,
            reason: 'Wrong terms',
          },
          scope: AdminScope.TENANT,
        });
        expect(manager.findOneByOrFail).toHaveBeenCalledWith(InvoiceEntity, {
          id: 'inv-1',
          tenantId: 't-a',
        });
      },
    );

    it('takes the lock before every check, and writes before the audit', async () => {
      const order: string[] = [];
      paymentWriter.lockForPayment.mockImplementation(() => {
        order.push('lock');
        return Promise.resolve(locked());
      });
      voidWriter.applyVoid.mockImplementation(() => {
        order.push('write');
        return Promise.resolve();
      });
      auditLogger.log.mockImplementation(() => {
        order.push('audit');
        return Promise.resolve();
      });
      await service.voidInvoice(voidCmd());
      expect(order).toEqual(['lock', 'write', 'audit']);
    });
  });

  describe('reads', () => {
    it('getInvoice looks the invoice up by { id, tenantId }', async () => {
      invoiceRepository.findOneBy.mockResolvedValue(null);
      await expect(service.getInvoice('nope', 't-a')).resolves.toBeNull();
      expect(invoiceRepository.findOneBy).toHaveBeenCalledWith({
        id: 'nope',
        tenantId: 't-a',
      });
    });

    it('getInvoice with a null tenant returns null without a query', async () => {
      await expect(service.getInvoice('i1', null)).resolves.toBeNull();
      expect(invoiceRepository.findOneBy).not.toHaveBeenCalled();
    });
  });

  // Fee lock read (Laundry Logistics spec §4.8, #42 plan decision z): on
  // the caller's manager, scoped by `{ laundryOrderId, tenantId }`, any
  // non-VOID invoice counts as active.
  describe('hasActiveInvoice', () => {
    it.each([true, false])(
      'asks the caller’s manager for a non-VOID invoice of the order in the tenant (exists = %s)',
      async (exists) => {
        const txManager = { exists: jest.fn().mockResolvedValue(exists) };
        await expect(
          service.hasActiveInvoice(
            txManager as unknown as EntityManager,
            'order-1',
            't-a',
          ),
        ).resolves.toBe(exists);
        expect(txManager.exists).toHaveBeenCalledWith(InvoiceEntity, {
          where: {
            laundryOrderId: 'order-1',
            paymentStatus: notVoid,
            tenantId: 't-a',
          },
        });
        expect(invoiceRepository.findOneBy).not.toHaveBeenCalled();
        expect(dataSource.transaction).not.toHaveBeenCalled();
      },
    );
  });
});
