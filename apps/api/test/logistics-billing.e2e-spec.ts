import { BadRequestException, ConflictException } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource, QueryFailedError } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { InvoiceLineKind } from '../src/modules/billing/domain/invoice-line-kind';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { InvoiceLineEntity } from '../src/modules/billing/infrastructure/persistence/invoice-line.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { LaundryLogisticsService } from '../src/modules/logistics/application/services/laundry-logistics.service';
import { RawAddress } from '../src/modules/logistics/domain/laundry-logistics-address';
import { LaundryLogisticsDirection } from '../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics.entity';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { Role } from '../src/platform/auth/domain/role';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  acquireLaundryDbTestLock,
  LaundryDbTestLock,
} from './helpers/laundry-db-test-lock';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Logistics fee lines on invoices (#42 Task 7; Laundry Logistics spec §4.8;
// Amendment #42 to #38, §11.1 items 1–8) over real HTTP GraphQL against the
// real database: fee lines and their `kind` order, zero fees, the fee lock
// and the void-then-replace correction path, the fee-kind index, the `kind`
// filter, and that a refused generation consumes no invoice number.
//
// One fresh test tenant; `afterAll`'s `removeTestTenants` deletes every row
// this suite wrote. Writes invoices and laundry/logistics rows, so it holds
// the billing advisory lock, then the laundry one (plan decision u).
//
// Orders get their legs through the real intake (Task 9; a collection leg
// is then completed so the order is `RECEIVED`), then are weighed and
// priced (base PER_ITEM 3 x 500 + FLAT add-on 200 = 1700).
const D = LaundryLogisticsDirection;
const K = InvoiceLineKind;

const ADDRESS: RawAddress = {
  accessNotes: null,
  addressLabel: 'Home',
  addressLine1: '12 Mabini St',
  addressLine2: null,
  city: 'Makati',
  postalCode: '1200',
  region: 'Metro Manila',
};

const ORDER_TOTAL = 1700;
const FEE_LOCK =
  'This order has an active invoice; void it before changing a logistics fee';

interface LineNode {
  kind: InvoiceLineKind;
  description: string;
  quantity: number;
  unit: PricingUnit;
  rateMinorUnits: number;
  amountMinorUnits: number;
}

interface InvoiceResult {
  id: string;
  subtotalMinorUnits: number;
  totalMinorUnits: number;
  replacesInvoiceId: string | null;
  paymentStatus: string;
  lines: { nodes: LineNode[] };
}

describe('Logistics fee lines on invoices (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let billingLock: BillingDbTestLock;
  let laundryLock: LaundryDbTestLock;
  let laundryOrders: LaundryOrdersService;
  let invoices: InvoicesService;
  let logistics: LaundryLogisticsService;

  const run = randomUUID().slice(0, 8);
  let tenantId: string;
  let owner: SeededAdmin;
  let finance: SeededAdmin;
  let financeCookie: string;
  let customerId: string;
  let serviceId: string;
  let addOnId: string;

  const LOGIN = `mutation($i: LoginInput!){ login(loginInput:$i){ success } }`;
  const LINE_FIELDS = `kind description quantity unit rateMinorUnits amountMinorUnits`;
  const INVOICE_FIELDS = `id subtotalMinorUnits totalMinorUnits replacesInvoiceId paymentStatus lines { nodes { ${LINE_FIELDS} } }`;
  const GENERATE = `mutation($i: GenerateInvoiceFromOrderInput!){ generateInvoiceFromOrder(input:$i){ id } }`;
  const INVOICE = `query($id: ID!){ invoice(id:$id){ ${INVOICE_FIELDS} } }`;
  const VOID = `mutation($i: VoidInvoiceInput!){ voidInvoice(input:$i){ id paymentStatus } }`;
  const CHANGE_FEE = `mutation($i: ChangeLaundryLogisticsFeeInput!){ changeLaundryLogisticsFee(input:$i){ id feeMinorUnits status } }`;
  const LINES_OF_KIND = `query($id: ID!, $kind: InvoiceLineKind!){ invoice(id:$id){ lines(filter: { kind: { eq: $kind } }) { nodes { ${LINE_FIELDS} } } } }`;

  function gql(query: string, variables: Record<string, unknown> = {}) {
    return request(app.getHttpServer())
      .post('/graphql')
      .set('Cookie', financeCookie)
      .send({ query, variables });
  }

  function ok(response: request.Response): request.Response {
    expect(response.body.errors).toBeUndefined();
    return response;
  }

  async function loginAs(admin: SeededAdmin): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({
        query: LOGIN,
        variables: { i: { email: admin.email, password: admin.password } },
      });
    const header = response.headers['set-cookie'] as unknown as
      string[] | undefined;
    if (!header?.length) {
      throw new Error('Expected a Set-Cookie header on the login response');
    }
    return header[0].split(';')[0];
  }

  // A priced order, received through the real intake (Task 9).
  // `collectionFee` makes it a `COLLECTION` intake with a collection leg,
  // which is then started and completed so the order reaches `RECEIVED`;
  // `returnFee` makes it a `DELIVERY` order with a return-delivery leg
  // (otherwise `PICKUP`, with no return leg).
  async function pricedOrder(fees: {
    collectionFee?: number;
    returnFee?: number;
  }): Promise<{ orderId: string; legs: Record<string, string> }> {
    const order = await laundryOrders.receive({
      actorId: owner.id,
      customerId,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType:
        fees.returnFee === undefined
          ? LaundryFulfillmentType.PICKUP
          : LaundryFulfillmentType.DELIVERY,
      intakeMethod:
        fees.collectionFee === undefined
          ? LaundryIntakeMethod.DROP_OFF
          : LaundryIntakeMethod.COLLECTION,
      ...(fees.collectionFee === undefined
        ? {}
        : {
            collection: {
              address: ADDRESS,
              feeMinorUnits: fees.collectionFee,
              scheduledAt: new Date('2026-12-12T01:30:00Z'),
            },
          }),
      ...(fees.returnFee === undefined
        ? {}
        : {
            returnDelivery: { address: ADDRESS, feeMinorUnits: fees.returnFee },
          }),
    });
    const legs: Record<string, string> = Object.fromEntries(
      (
        await dataSource
          .getRepository(LaundryLogisticsEntity)
          .findBy({ laundryOrderId: order.id })
      ).map((leg) => [leg.direction, leg.id]),
    );
    if (fees.collectionFee !== undefined) {
      const leg = { actorId: owner.id, legId: legs[D.COLLECTION], tenantId };
      await logistics.start(leg);
      await logistics.complete(leg);
    }
    await laundryOrders.weigh({
      actorId: owner.id,
      orderId: order.id,
      tenantId,
      weightGrams: 3000,
    });
    await laundryOrders.price({
      actorId: owner.id,
      baseServiceId: serviceId,
      orderId: order.id,
      tenantId,
      addOns: [{ addOnId }],
      baseQuantity: 3,
    });
    return { legs, orderId: order.id };
  }

  async function generate(laundryOrderId: string): Promise<string> {
    const res = ok(
      await gql(GENERATE, {
        i: { laundryOrderId, paymentTerms: InvoicePaymentTerms.PAY_NOW },
      }),
    );
    return (res.body.data.generateInvoiceFromOrder as { id: string }).id;
  }

  async function readInvoice(id: string): Promise<InvoiceResult> {
    const res = ok(await gql(INVOICE, { id }));
    return res.body.data.invoice as InvoiceResult;
  }

  function lineRows(invoiceId: string): Promise<InvoiceLineEntity[]> {
    return dataSource.getRepository(InvoiceLineEntity).findBy({ invoiceId });
  }

  async function counterValue(): Promise<number> {
    const rows: { lastValue: string }[] = await dataSource.query(
      `SELECT "lastValue" FROM "invoice_number_counter" WHERE "tenantId" = $1`,
      [tenantId],
    );
    return rows.length === 0 ? 0 : Number(rows[0].lastValue);
  }

  const feeLine = (kind: InvoiceLineKind, fee: number): LineNode => ({
    amountMinorUnits: fee,
    description: kind === K.COLLECTION_FEE ? 'Collection' : 'Return delivery',
    kind,
    quantity: 1,
    rateMinorUnits: fee,
    unit: PricingUnit.FLAT,
  });

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    applyPlatformPipes(app);
    await app.init();
    dataSource = moduleFixture.get(DataSource);
    billingLock = await acquireBillingDbTestLock(dataSource);
    laundryLock = await acquireLaundryDbTestLock(dataSource);
    laundryOrders = moduleFixture.get(LaundryOrdersService);
    invoices = moduleFixture.get(InvoicesService);
    logistics = moduleFixture.get(LaundryLogisticsService);

    tenantId = await createTestTenant(dataSource);
    owner = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantId);
    finance = await seedTenantAdmin(dataSource, Role.FINANCE, tenantId);
    financeCookie = await loginAs(finance);

    const service = await app.get(ServicesService).createService({
      actorId: owner.id,
      tenantId,
      durationMinutes: 1,
      name: `Fee Press ${run}`,
    });
    serviceId = service.id;
    const pricing = app.get(PricingRulesService);
    await pricing.createPricingRule({
      actorId: owner.id,
      serviceId,
      tenantId,
      priceMinorUnits: 500,
      unit: PricingUnit.PER_ITEM,
    });
    const addOn = await app.get(AddOnsService).createAddOn({
      actorId: owner.id,
      tenantId,
      name: `Fee Fold ${run}`,
      priceMinorUnits: 999,
    });
    addOnId = addOn.id;
    await pricing.createPricingRule({
      actorId: owner.id,
      addOnId,
      tenantId,
      priceMinorUnits: 200,
      unit: PricingUnit.FLAT,
    });
    const customers = dataSource.getRepository(CustomerEntity);
    customerId = (
      await customers.save(
        customers.create({
          tenantId,
          email: uniqueEmail('logistics-billing'),
          fullName: `Fee Customer ${run}`,
          notes: null,
          phone: '555-0242',
        }),
      )
    ).id;
  }, 60_000);

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, [tenantId]);
    } finally {
      await laundryLock?.release();
      await billingLock?.release();
      await app.close();
    }
  });

  it('1. collection 5000 and return 7500: order lines (ORDER_LINE), then COLLECTION_FEE, then RETURN_DELIVERY_FEE by default; totals include both fees', async () => {
    const { orderId } = await pricedOrder({
      collectionFee: 5000,
      returnFee: 7500,
    });

    const invoice = await readInvoice(await generate(orderId));

    expect(invoice.lines.nodes.map((l) => l.kind)).toEqual([
      K.ORDER_LINE,
      K.ORDER_LINE,
      K.COLLECTION_FEE,
      K.RETURN_DELIVERY_FEE,
    ]);
    expect(invoice.lines.nodes.slice(2)).toEqual([
      feeLine(K.COLLECTION_FEE, 5000),
      feeLine(K.RETURN_DELIVERY_FEE, 7500),
    ]);
    expect(
      invoice.lines.nodes
        .slice(0, 2)
        .map((l) => l.amountMinorUnits)
        .sort((a, b) => a - b),
    ).toEqual([200, 1500]);
    expect(invoice.subtotalMinorUnits).toBe(ORDER_TOTAL + 5000 + 7500);
    expect(invoice.totalMinorUnits).toBe(ORDER_TOTAL + 5000 + 7500);

    // Task 3 carried finding: the stored order lines are `ORDER_LINE`.
    const rows = await lineRows(invoice.id);
    expect(
      rows
        .filter((r) => r.description !== 'Collection')
        .filter((r) => r.description !== 'Return delivery')
        .map((r) => r.kind),
    ).toEqual([K.ORDER_LINE, K.ORDER_LINE]);

    // The order's own total stays the sum of its priced lines (spec §4.8).
    const order = await dataSource
      .getRepository(LaundryOrderEntity)
      .findOneByOrFail({ id: orderId });
    expect(order.totalMinorUnits).toBe(ORDER_TOTAL);
  });

  it('2. zero fees add no line', async () => {
    const { orderId } = await pricedOrder({ collectionFee: 0, returnFee: 0 });

    const invoice = await readInvoice(await generate(orderId));

    expect(invoice.lines.nodes.map((l) => l.kind)).toEqual([
      K.ORDER_LINE,
      K.ORDER_LINE,
    ]);
    expect((await lineRows(invoice.id)).map((r) => r.kind)).toEqual([
      K.ORDER_LINE,
      K.ORDER_LINE,
    ]);
    expect(invoice.totalMinorUnits).toBe(ORDER_TOTAL);
  });

  it('3. a fee change is refused while the invoice is active; after a void the fee changes and the replacement carries the new fee', async () => {
    const { legs, orderId } = await pricedOrder({ returnFee: 7500 });
    const legId = legs[D.RETURN_DELIVERY];
    const firstId = await generate(orderId);

    await expect(
      logistics.changeFee({
        actorId: owner.id,
        legId,
        tenantId,
        feeMinorUnits: 9000,
      }),
    ).rejects.toThrow(new ConflictException(FEE_LOCK));
    expect(
      (
        await dataSource
          .getRepository(LaundryLogisticsEntity)
          .findOneByOrFail({ id: legId })
      ).feeMinorUnits,
    ).toBe(7500);

    const voided = ok(
      await gql(VOID, { i: { invoiceId: firstId, reason: 'Wrong fee' } }),
    );
    expect(voided.body.data.voidInvoice.paymentStatus).toBe('VOID');

    await expect(
      logistics.changeFee({
        actorId: owner.id,
        legId,
        tenantId,
        feeMinorUnits: 9000,
      }),
    ).resolves.toMatchObject({ feeMinorUnits: 9000 });

    const replacement = await readInvoice(await generate(orderId));
    expect(replacement.replacesInvoiceId).toBe(firstId);
    expect(replacement.lines.nodes.slice(2)).toEqual([
      feeLine(K.RETURN_DELIVERY_FEE, 9000),
    ]);
    expect(replacement.totalMinorUnits).toBe(ORDER_TOTAL + 9000);

    // The void invoice keeps its frozen fee.
    const first = await readInvoice(firstId);
    expect(first.paymentStatus).toBe('VOID');
    expect(first.lines.nodes.slice(2)).toEqual([
      feeLine(K.RETURN_DELIVERY_FEE, 7500),
    ]);
    expect(first.totalMinorUnits).toBe(ORDER_TOTAL + 7500);
  });

  it('4. a second COLLECTION_FEE line on one invoice violates uq_invoice_line_fee_kind', async () => {
    const { orderId } = await pricedOrder({ collectionFee: 5000 });
    const invoiceId = await generate(orderId);

    const error = await dataSource
      .query(
        `INSERT INTO "invoice_line_entity" ("invoiceId", "kind", "description", "quantity", "unit", "rateMinorUnits", "amountMinorUnits")
         VALUES ($1, 'COLLECTION_FEE', 'Collection', 1, 'FLAT', 100, 100)`,
        [invoiceId],
      )
      .then(
        () => null,
        (e: unknown) => e,
      );

    expect(error).toBeInstanceOf(QueryFailedError);
    expect(
      (error as QueryFailedError & { driverError: { constraint?: string } })
        .driverError.constraint,
    ).toBe('uq_invoice_line_fee_kind');
    expect(
      (await lineRows(invoiceId)).filter((r) => r.kind === K.COLLECTION_FEE),
    ).toHaveLength(1);
  });

  it('5. lines(filter: { kind: { eq: RETURN_DELIVERY_FEE } }) returns that line only', async () => {
    const { orderId } = await pricedOrder({
      collectionFee: 5000,
      returnFee: 7500,
    });
    const invoiceId = await generate(orderId);

    const res = ok(
      await gql(LINES_OF_KIND, { id: invoiceId, kind: K.RETURN_DELIVERY_FEE }),
    );

    expect(res.body.data.invoice.lines.nodes).toEqual([
      feeLine(K.RETURN_DELIVERY_FEE, 7500),
    ]);
  });

  // Characterization test (plan "Characterization tests"): already true
  // before Task 7, when the refusal ran before the transaction; it pins that
  // the in-transaction refusal still rolls the counter back.
  it('6. a refused generation (unresolvable catalog id) consumes no invoice number', async () => {
    const { orderId } = await pricedOrder({ returnFee: 7500 });
    await generate((await pricedOrder({})).orderId); // the counter row exists
    const before = await counterValue();
    const spy = jest
      .spyOn(app.get(ServicesService), 'getServicesByIds')
      .mockResolvedValueOnce([]);

    try {
      await expect(
        invoices.generateFromOrder({
          actorId: finance.id,
          laundryOrderId: orderId,
          tenantId,
          paymentTerms: InvoicePaymentTerms.PAY_NOW,
        }),
      ).rejects.toThrow(
        new BadRequestException(`Service ${serviceId} could not be resolved`),
      );
    } finally {
      spy.mockRestore();
    }

    expect(await counterValue()).toBe(before);
    expect(
      await dataSource
        .getRepository(InvoiceEntity)
        .countBy({ laundryOrderId: orderId }),
    ).toBe(0);

    // The next generation takes the very next number.
    const next = await invoices.generateFromOrder({
      actorId: finance.id,
      laundryOrderId: orderId,
      tenantId,
      paymentTerms: InvoicePaymentTerms.PAY_NOW,
    });
    expect(Number(next.invoiceNumber.split('-')[2])).toBe(before + 1);
  });

  // Spec §4.7, §4.8 correction path (carried from the #42 Task 6 review):
  // once the order's invoice is VOID, `changeLaundryLogisticsFee` succeeds
  // through GraphQL, here on a COMPLETED order (the fee-change exception to
  // the final-order rule).
  it('7. changeLaundryLogisticsFee on a COMPLETED order is refused (409) while the invoice is active and succeeds once it is VOID', async () => {
    const { legs, orderId } = await pricedOrder({ returnFee: 7500 });
    const legId = legs[D.RETURN_DELIVERY];
    const invoiceId = await generate(orderId);
    // Deliver the order: AWAITING_DELIVERY (test setup), then the return
    // leg is scheduled, started and completed, which completes the order.
    await dataSource
      .getRepository(LaundryOrderEntity)
      .update(
        { id: orderId, tenantId },
        { status: LaundryOrderStatus.AWAITING_DELIVERY },
      );
    const leg = { actorId: owner.id, legId, tenantId };
    await logistics.schedule({
      ...leg,
      scheduledAt: new Date('2026-12-15T02:00:00Z'),
    });
    await logistics.start(leg);
    await logistics.complete(leg);
    expect(
      (
        await dataSource
          .getRepository(LaundryOrderEntity)
          .findOneByOrFail({ id: orderId })
      ).status,
    ).toBe(LaundryOrderStatus.COMPLETED);

    const refused = await gql(CHANGE_FEE, {
      i: { feeMinorUnits: 9000, legId },
    });
    // A ConflictException: `extensions.status` 409 (the catalog.e2e shape).
    expect(refused.body.errors?.[0]).toMatchObject({
      extensions: { status: 409 },
      message: FEE_LOCK,
    });

    const voided = ok(
      await gql(VOID, { i: { invoiceId, reason: 'Wrong fee' } }),
    );
    expect(voided.body.data.voidInvoice.paymentStatus).toBe('VOID');

    const changed = ok(
      await gql(CHANGE_FEE, { i: { feeMinorUnits: 9000, legId } }),
    );
    expect(changed.body.data.changeLaundryLogisticsFee).toEqual({
      feeMinorUnits: 9000,
      id: legId,
      status: 'COMPLETED',
    });
    expect(
      (
        await dataSource
          .getRepository(LaundryLogisticsEntity)
          .findOneByOrFail({ id: legId })
      ).feeMinorUnits,
    ).toBe(9000);
  });
  // Review M1: a total above the int4 column bound is a 400 raised before
  // number allocation, not a Postgres 22003 (500). Nothing is consumed.
  it('8. a total above 2_147_483_647 is refused with 400 and consumes no number, rows or audit; lowering the fee then generates', async () => {
    const MAX = 2_147_483_647;
    const { legs, orderId } = await pricedOrder({ returnFee: MAX });
    const legId = legs[D.RETURN_DELIVERY];
    await generate((await pricedOrder({})).orderId); // the counter row exists
    const countersBefore = await counterValue();
    const generatedAudits = () =>
      dataSource
        .getRepository(AuditEventEntity)
        .countBy({ action: 'invoice.generated', tenantId });
    const auditsBefore = await generatedAudits();

    const refused = await gql(GENERATE, {
      i: { laundryOrderId: orderId, paymentTerms: InvoicePaymentTerms.PAY_NOW },
    });
    // #272 spec §7.2 item 2: the refusal carries its reason (§5.2 item 4).
    expect(refused.body.errors?.[0]).toMatchObject({
      extensions: {
        code: 'BAD_REQUEST',
        originalError: {
          message: 'Invoice total exceeds the maximum of ₱21,474,836.47',
          reason: 'INVOICE_TOTAL_TOO_LARGE',
          statusCode: 400,
        },
      },
      message: 'Invoice total exceeds the maximum of ₱21,474,836.47',
    });

    const rows = await dataSource
      .getRepository(InvoiceEntity)
      .findBy({ laundryOrderId: orderId });
    expect(rows).toEqual([]);
    expect(
      await dataSource
        .getRepository(InvoiceLineEntity)
        .createQueryBuilder('line')
        .innerJoin(InvoiceEntity, 'inv', 'inv.id = line.invoiceId')
        .where('inv.laundryOrderId = :orderId', { orderId })
        .getCount(),
    ).toBe(0);
    expect(await counterValue()).toBe(countersBefore);
    expect(await generatedAudits()).toBe(auditsBefore);

    // The lock and the counter were not left consumed: lowering the fee
    // lets the very next generation succeed with the very next number.
    ok(await gql(CHANGE_FEE, { i: { feeMinorUnits: 7500, legId } }));
    const invoiceId = await generate(orderId);
    expect((await readInvoice(invoiceId)).totalMinorUnits).toBe(
      ORDER_TOTAL + 7500,
    );
    expect(await counterValue()).toBe(countersBefore + 1);
  });
});
