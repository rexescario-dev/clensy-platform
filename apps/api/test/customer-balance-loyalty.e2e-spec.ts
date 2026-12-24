import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import { readFileSync } from 'fs';
import { join } from 'path';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { AdminUserEntity } from '../src/modules/admins/infrastructure/persistence/admin-user.entity';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomersService } from '../src/modules/customers/application/services/customers.service';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { CustomerLoyaltyService } from '../src/modules/loyalty/application/services/customer-loyalty.service';
import { deriveInvoicePayment } from '../src/modules/payments/domain/derive-invoice-payment';
import { PaymentMethod } from '../src/modules/payments/domain/payment-method';
import { PaymentRecordStatus } from '../src/modules/payments/domain/payment-record-status';
import { PaymentType } from '../src/modules/payments/domain/payment-type';
import { PaymentEntity } from '../src/modules/payments/infrastructure/persistence/payment.entity';
import { Role } from '../src/platform/auth/domain/role';
import { applyPlatformPipes } from '../src/platform/graphql/apply-platform-pipes';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  createTestTenant,
  removeTestTenants,
  SeededAdmin,
  seedSuperAdmin,
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Customer balance and loyalty figures (#41; Customer History & Loyalty spec
// §4.2–§4.6, §7) over real HTTP GraphQL against the real database. Two fresh
// test tenants; `afterAll`'s `removeTestTenants` deletes every row this suite
// wrote. Holds the billing advisory lock (it writes `invoice_entity` and
// `payment_entity`).
type TenantRole = Exclude<Role, Role.SUPER_ADMIN>;

interface Figures {
  credit: number;
  orders: number;
  outstanding: number;
  spend: number;
}

const LOGIN = `mutation($i: LoginInput!){ login(loginInput:$i){ success } }`;
const BALANCE = `query($id: ID!){ customerBalance(customerId:$id){ outstandingMinorUnits creditMinorUnits } }`;
const LOYALTY = `query($id: ID!){ customerLoyalty(customerId:$id){ paidTransactionCount lifetimeSpendMinorUnits } }`;
const GENERATE = `mutation($i: GenerateInvoiceFromOrderInput!){ generateInvoiceFromOrder(input:$i){ id } }`;
const VOID = `mutation($i: VoidInvoiceInput!){ voidInvoice(input:$i){ id } }`;
const CANCEL = `mutation($i: LaundryOrderRefInput!){ cancelLaundryOrder(input:$i){ status } }`;
const RECORD = `mutation($i: RecordInvoicePaymentInput!){ recordInvoicePayment(input:$i){ id } }`;
const REFUND = `mutation($i: RefundInvoicePaymentInput!){ refundInvoicePayment(input:$i){ id } }`;
const RECEIVE = `mutation($i: ReceiveLaundryOrderInput!){ receiveLaundryOrder(input:$i){ id } }`;
const WEIGH = `mutation($i: WeighLaundryOrderInput!){ weighLaundryOrder(input:$i){ status } }`;
const PRICE = `mutation($i: PriceLaundryOrderInput!){ priceLaundryOrder(input:$i){ status } }`;
const RECEIVABLE_DUES = `query($f: InvoiceFilter){ invoices(filter:$f, paging:{ limit: 100 }){ totalCount nodes { amountDueMinorUnits } } }`;

// The operation files the web app is generated from. Each one is
// self-contained, so a whole file is a valid request for one of its
// operations.
const CLIENT_OPERATIONS = join(
  __dirname,
  '../../../packages/client/src/operations',
);

const VIEW_ROLES: TenantRole[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.CUSTOMER_SUPPORT,
  Role.ANALYST,
];
const ROLES: TenantRole[] = [...VIEW_ROLES, Role.FINANCE];

// base PER_ITEM 3 x 500 + FLAT add-on 200.
const ORDER_TOTAL = 1700;
const ZERO: Figures = { credit: 0, orders: 0, outstanding: 0, spend: 0 };

describe('Customer balance and loyalty (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let dbLock: BillingDbTestLock;

  const run = randomUUID().slice(0, 8);
  let tenantA: string;
  let tenantB: string;
  let ownerA: SeededAdmin;
  let ownerB: SeededAdmin;
  let superAdmin: SeededAdmin;
  let cookieA: string;
  let cookieB: string;
  let sequence = 0;
  const catalog: Record<string, { addOnId: string; serviceId: string }> = {};

  function gql(
    cookie: string | null,
    query: string,
    variables: Record<string, unknown> = {},
  ) {
    const req = request(app.getHttpServer()).post('/graphql');
    if (cookie !== null) req.set('Cookie', cookie);
    return req.send({ query, variables });
  }

  async function login(admin: SeededAdmin): Promise<string> {
    const response = await gql(null, LOGIN, {
      i: { email: admin.email, password: admin.password },
    });
    const header = response.headers['set-cookie'] as unknown as
      string[] | undefined;
    if (!header?.length) throw new Error('Expected a Set-Cookie header');
    return header[0].split(';')[0];
  }

  function ok(response: request.Response): Record<string, any> {
    expect(response.body.errors).toBeUndefined();
    return response.body.data as Record<string, any>;
  }

  function errorCode(response: request.Response): string | undefined {
    return response.body.errors?.[0]?.extensions?.code as string | undefined;
  }

  async function figures(
    customerId: string,
    cookie: string = cookieA,
  ): Promise<Figures> {
    const { customerBalance } = ok(
      await gql(cookie, BALANCE, { id: customerId }),
    );
    const { customerLoyalty } = ok(
      await gql(cookie, LOYALTY, { id: customerId }),
    );
    return {
      credit: customerBalance.creditMinorUnits,
      orders: customerLoyalty.paidTransactionCount,
      outstanding: customerBalance.outstandingMinorUnits,
      spend: customerLoyalty.lifetimeSpendMinorUnits,
    };
  }

  async function freshCustomer(tenantId: string = tenantA): Promise<string> {
    const customers = dataSource.getRepository(CustomerEntity);
    const customer = await customers.save(
      customers.create({
        tenantId,
        email: uniqueEmail('history'),
        fullName: `History ${run}`,
        notes: null,
        phone: '555-0141',
      }),
    );
    return customer.id;
  }

  // A priced pickup order of ORDER_TOTAL, through the real operations.
  async function pricedOrder(
    customerId: string,
    tenantId: string = tenantA,
    cookie: string = cookieA,
  ): Promise<string> {
    const { receiveLaundryOrder } = ok(
      await gql(cookie, RECEIVE, {
        i: { customerId, fulfillmentType: 'PICKUP', intakeMethod: 'DROP_OFF' },
      }),
    );
    const orderId = receiveLaundryOrder.id as string;
    ok(await gql(cookie, WEIGH, { i: { orderId, weightGrams: 3000 } }));
    ok(
      await gql(cookie, PRICE, {
        i: {
          baseServiceId: catalog[tenantId].serviceId,
          orderId,
          addOns: [{ addOnId: catalog[tenantId].addOnId }],
          baseQuantity: 3,
        },
      }),
    );
    return orderId;
  }

  async function generate(
    laundryOrderId: string,
    cookie: string = cookieA,
  ): Promise<string> {
    const data = ok(
      await gql(cookie, GENERATE, {
        i: { laundryOrderId, paymentTerms: 'PAY_NOW' },
      }),
    );
    return data.generateInvoiceFromOrder.id as string;
  }

  async function record(
    invoiceId: string,
    amountMinorUnits: number,
    cookie: string = cookieA,
  ): Promise<string> {
    const { recordInvoicePayment } = ok(
      await gql(cookie, RECORD, {
        i: {
          invoiceId,
          amountMinorUnits,
          idempotencyKey: randomUUID(),
          method: 'CASH',
        },
      }),
    );
    return recordInvoicePayment.id as string;
  }

  async function refund(paymentId: string, amountMinorUnits: number) {
    ok(
      await gql(cookieA, REFUND, {
        i: {
          paymentId,
          amountMinorUnits,
          idempotencyKey: randomUUID(),
          method: 'CASH',
        },
      }),
    );
  }

  async function voidInvoice(invoiceId: string) {
    ok(await gql(cookieA, VOID, { i: { invoiceId, reason: 'Wrong terms' } }));
  }

  // Rows as they would already be in the database: no operation runs. The
  // invoice's stored pair is derived from its payment rows, as #39 keeps it.
  async function insertInvoice(options: {
    amounts: { amountMinorUnits: number; paidAt: Date; type: PaymentType }[];
    customerId: string;
    totalMinorUnits: number;
  }): Promise<string> {
    const { amounts, customerId, totalMinorUnits } = options;
    sequence += 1;
    const orders = dataSource.getRepository(LaundryOrderEntity);
    const order = await orders.save(
      orders.create({
        customerId,
        tenantId: tenantA,
        fulfillmentType: LaundryFulfillmentType.PICKUP,
        intakeMethod: LaundryIntakeMethod.DROP_OFF,
        status: LaundryOrderStatus.PRICED,
        totalMinorUnits,
        weightGrams: 2000,
      }),
    );
    const invoices = dataSource.getRepository(InvoiceEntity);
    const invoice = await invoices.save(
      invoices.create({
        customerId,
        laundryOrderId: order.id,
        tenantId: tenantA,
        amountPaidMinorUnits: 0,
        discountMinorUnits: 0,
        dueDate: null,
        invoiceNumber: `HIST-${run}-${sequence}`,
        issueDate: new Date('2026-01-05T00:00:00.000Z'),
        paymentStatus: InvoicePaymentStatus.UNPAID,
        paymentTerms: InvoicePaymentTerms.PAY_NOW,
        subtotalMinorUnits: totalMinorUnits,
        totalMinorUnits,
      }),
    );
    const payments = dataSource.getRepository(PaymentEntity);
    let originalId: string | null = null;
    for (const { amountMinorUnits, paidAt, type } of amounts) {
      const saved: PaymentEntity = await payments.save(
        payments.create({
          invoiceId: invoice.id,
          recordedByStaffId: ownerA.id,
          refundedPaymentId: type === PaymentType.REFUND ? originalId : null,
          tenantId: tenantA,
          amountMinorUnits,
          idempotencyKey: randomUUID(),
          method: PaymentMethod.CASH,
          paidAt,
          reference: null,
          status: PaymentRecordStatus.COMPLETED,
          type,
        }),
      );
      if (type === PaymentType.PAYMENT) originalId = saved.id;
    }
    await invoices.update(
      { id: invoice.id, tenantId: tenantA },
      deriveInvoicePayment({
        currentStatus: InvoicePaymentStatus.UNPAID,
        rows: await payments.findBy({
          invoiceId: invoice.id,
          tenantId: tenantA,
        }),
        totalMinorUnits,
      }),
    );
    return invoice.id;
  }

  async function seedCatalog(tenantId: string, actorId: string) {
    const service = await app.get(ServicesService).createService({
      actorId,
      tenantId,
      durationMinutes: 1,
      name: `History Press ${run} ${tenantId.slice(0, 4)}`,
    });
    const addOn = await app.get(AddOnsService).createAddOn({
      actorId,
      tenantId,
      name: `History Fold ${run} ${tenantId.slice(0, 4)}`,
      priceMinorUnits: 999,
    });
    const rules = app.get(PricingRulesService);
    await rules.createPricingRule({
      actorId,
      serviceId: service.id,
      tenantId,
      priceMinorUnits: 500,
      unit: PricingUnit.PER_ITEM,
    });
    await rules.createPricingRule({
      actorId,
      addOnId: addOn.id,
      tenantId,
      priceMinorUnits: 200,
      unit: PricingUnit.FLAT,
    });
    catalog[tenantId] = { addOnId: addOn.id, serviceId: service.id };
  }

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    applyPlatformPipes(app);
    await app.init();
    dataSource = moduleRef.get(DataSource);
    dbLock = await acquireBillingDbTestLock(dataSource);
    tenantA = await createTestTenant(dataSource);
    tenantB = await createTestTenant(dataSource);
    ownerA = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantA);
    ownerB = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantB);
    superAdmin = await seedSuperAdmin(dataSource);
    cookieA = await login(ownerA);
    cookieB = await login(ownerB);
    await seedCatalog(tenantA, ownerA.id);
    await seedCatalog(tenantB, ownerB.id);
  }, 60_000);

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, [tenantA, tenantB]);
      await dataSource
        .getRepository(AdminUserEntity)
        .delete({ id: superAdmin.id });
    } finally {
      await dbLock?.release();
      await app?.close();
    }
  });

  // E1 (spec §4.4 table, §7 "Loyalty figures" and "Balance").
  it('follows one order through payment, refunds, overpayment, void and replacement', async () => {
    const customerId = await freshCustomer();
    expect(await figures(customerId)).toEqual(ZERO);

    const orderId = await pricedOrder(customerId);
    // Nothing billed yet, so nothing is outstanding.
    expect(await figures(customerId)).toEqual(ZERO);

    const invoiceId = await generate(orderId);
    expect(await figures(customerId)).toEqual({
      ...ZERO,
      outstanding: ORDER_TOTAL,
    });

    const deposit = await record(invoiceId, 700);
    expect(await figures(customerId)).toEqual({
      credit: 0,
      orders: 1,
      outstanding: 1000,
      spend: 700,
    });

    const rest = await record(invoiceId, 1000);
    expect(await figures(customerId)).toEqual({
      credit: 0,
      orders: 1,
      outstanding: 0,
      spend: ORDER_TOTAL,
    });

    // D4: a refund on a paid invoice is outstanding again.
    await refund(rest, 100);
    expect(await figures(customerId)).toEqual({
      credit: 0,
      orders: 1,
      outstanding: 100,
      spend: 1600,
    });

    await refund(rest, 900);
    await refund(deposit, 700);
    expect(await figures(customerId)).toEqual(ZERO);

    const again = await record(invoiceId, ORDER_TOTAL + 300);
    expect(await figures(customerId)).toEqual({
      credit: 300,
      orders: 1,
      outstanding: 0,
      spend: ORDER_TOTAL + 300,
    });

    await refund(again, ORDER_TOTAL + 300);
    await voidInvoice(invoiceId);
    expect(await figures(customerId)).toEqual(ZERO);

    const replacementId = await generate(orderId);
    expect(await figures(customerId)).toEqual({
      ...ZERO,
      outstanding: ORDER_TOTAL,
    });
    await record(replacementId, ORDER_TOTAL);
    expect(await figures(customerId)).toEqual({
      credit: 0,
      orders: 1,
      outstanding: 0,
      spend: ORDER_TOTAL,
    });
  });

  // E1, call 3: the order's status is never consulted (§4.2 rule 5).
  it('keeps a cancelled order’s unpaid invoice outstanding until it is voided', async () => {
    const customerId = await freshCustomer();
    const orderId = await pricedOrder(customerId);
    const invoiceId = await generate(orderId);
    ok(await gql(cookieA, CANCEL, { i: { orderId } }));
    expect(await figures(customerId)).toEqual({
      ...ZERO,
      outstanding: ORDER_TOTAL,
    });
    await voidInvoice(invoiceId);
    expect(await figures(customerId)).toEqual(ZERO);
  });

  // E2.
  it('counts payments that were already in the database, back-dated ones included', async () => {
    const customerId = await freshCustomer();
    await insertInvoice({
      customerId,
      amounts: [
        {
          amountMinorUnits: 100_000,
          paidAt: new Date('2024-02-01T00:00:00.000Z'),
          type: PaymentType.PAYMENT,
        },
        {
          amountMinorUnits: 10_000,
          paidAt: new Date('2024-02-03T00:00:00.000Z'),
          type: PaymentType.REFUND,
        },
      ],
      totalMinorUnits: 100_000,
    });
    await insertInvoice({
      customerId,
      amounts: [
        {
          amountMinorUnits: 25_000,
          paidAt: new Date(),
          type: PaymentType.PAYMENT,
        },
      ],
      totalMinorUnits: 60_000,
    });
    expect(await figures(customerId)).toEqual({
      credit: 0,
      orders: 2,
      outstanding: 45_000,
      spend: 115_000,
    });
  });

  // E3 (§4.3): billing's own field is the reference.
  it('outstanding minus credit equals the sum of amountDueMinorUnits over receivable invoices', async () => {
    const customerId = await freshCustomer();
    const paid = (amountMinorUnits: number, type = PaymentType.PAYMENT) => ({
      amountMinorUnits,
      paidAt: new Date('2026-02-01T00:00:00.000Z'),
      type,
    });
    for (const amounts of [
      [],
      [paid(400)],
      [paid(1000)],
      [paid(1250)],
      [paid(1000), paid(100, PaymentType.REFUND)],
      [paid(1000), paid(1000, PaymentType.REFUND)],
    ]) {
      await insertInvoice({ amounts, customerId, totalMinorUnits: 1000 });
    }
    await voidInvoice(
      await insertInvoice({ amounts: [], customerId, totalMinorUnits: 1000 }),
    );

    const { invoices } = ok(
      await gql(cookieA, RECEIVABLE_DUES, {
        f: {
          customerId: { eq: customerId },
          paymentStatus: { notIn: ['VOID', 'REFUNDED'] },
        },
      }),
    );
    expect(invoices.totalCount).toBe(5);
    const dues = (invoices.nodes as { amountDueMinorUnits: number }[]).map(
      (node) => node.amountDueMinorUnits,
    );
    const { credit, outstanding } = await figures(customerId);
    expect({ credit, outstanding }).toEqual({ credit: 250, outstanding: 1700 });
    expect(outstanding - credit).toBe(dues.reduce((sum, due) => sum + due, 0));
  });

  // E4 (§4.2 rule 4): three int4-maximum invoices each way.
  it('reports sums above the 32-bit range exactly', async () => {
    const customerId = await freshCustomer();
    const max = 2_147_483_647;
    for (const amounts of [
      [],
      [],
      [],
      ...[1, 2, 3].map(() => [
        {
          amountMinorUnits: max,
          paidAt: new Date('2026-02-01T00:00:00.000Z'),
          type: PaymentType.PAYMENT,
        },
      ]),
    ]) {
      await insertInvoice({ amounts, customerId, totalMinorUnits: max });
    }
    expect(await figures(customerId)).toEqual({
      credit: 0,
      orders: 3,
      outstanding: 6_442_450_941,
      spend: 6_442_450_941,
    });
  });

  // E5 (§4.2 rule 2).
  it('writes nothing: invoices, payments, orders and audit events are unchanged', async () => {
    const customerId = await freshCustomer();
    const invoiceId = await generate(await pricedOrder(customerId));
    await record(invoiceId, 700);

    const snapshot = async () => {
      const rows: Record<string, unknown> = {};
      for (const table of [
        'invoice_entity',
        'payment_entity',
        'laundry_order_entity',
        'audit_event_entity',
      ]) {
        rows[table] = await dataSource.query(
          `SELECT to_jsonb(t) AS row FROM "${table}" t WHERE t."tenantId"::text = $1 ORDER BY t."id"`,
          [tenantA],
        );
        expect(rows[table]).not.toEqual([]);
      }
      return rows;
    };
    const before = await snapshot();
    expect(await figures(customerId)).toMatchObject({ orders: 1, spend: 700 });
    expect(await snapshot()).toEqual(before);
  });

  // E6 (owner decision D3).
  it('payments, refunds and the balance work while the loyalty calculation fails', async () => {
    const customerId = await freshCustomer();
    const invoiceId = await generate(await pricedOrder(customerId));
    const calculation = jest
      .spyOn(app.get(CustomerLoyaltyService), 'getFigures')
      .mockRejectedValue(new Error('loyalty is down'));
    try {
      const loyalty = await gql(cookieA, LOYALTY, { id: customerId });
      expect(errorCode(loyalty)).toBe('INTERNAL_SERVER_ERROR');
      expect(calculation).toHaveBeenCalledTimes(1);

      await refund(await record(invoiceId, 700), 200);
      expect(ok(await gql(cookieA, BALANCE, { id: customerId }))).toEqual({
        customerBalance: {
          creditMinorUnits: 0,
          outstandingMinorUnits: ORDER_TOTAL - 500,
        },
      });
      // No payment or refund reached for the calculation.
      expect(calculation).toHaveBeenCalledTimes(1);
    } finally {
      calculation.mockRestore();
    }
    // What was recorded while loyalty was down is counted.
    expect(await figures(customerId)).toMatchObject({ orders: 1, spend: 500 });
  });

  // E7 (§7 "End to end"), through the documents the customer drawer sends.
  it('shows a completed order once, newest first, with its replacement invoice beside the balance and loyalty', async () => {
    const clientQuery = async (
      file: string,
      operationName: string,
      variables: Record<string, unknown>,
    ) => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .set('Cookie', cookieA)
        .send({
          operationName,
          query: readFileSync(join(CLIENT_OPERATIONS, file), 'utf8'),
          variables,
        });
      return ok(response);
    };
    const customerId = await freshCustomer();
    const olderOrderId = await pricedOrder(customerId);
    const orderId = await pricedOrder(customerId);

    const voidedInvoiceId = await generate(orderId);
    await voidInvoice(voidedInvoiceId);
    const replacementId = await generate(orderId);
    await record(replacementId, ORDER_TOTAL);
    // Paying the invoice does not move the order; its own operations do.
    for (const verb of [
      'markLaundryOrderAwaitingPayment',
      'markLaundryOrderPaid',
      'startLaundryProcessing',
      'markLaundryOrderReady',
      'markLaundryOrderAwaitingPickup',
      'completeLaundryOrder',
    ]) {
      ok(
        await gql(
          cookieA,
          `mutation($i: LaundryOrderRefInput!){ ${verb}(input:$i){ status } }`,
          { i: { orderId } },
        ),
      );
    }

    const { laundryOrders } = await clientQuery(
      'laundry.graphql',
      'CustomerLaundryOrders',
      { customerId, limit: 10, offset: 0 },
    );
    expect(laundryOrders).toMatchObject({
      nodes: [
        { id: orderId, status: 'COMPLETED', totalMinorUnits: ORDER_TOTAL },
        { id: olderOrderId, status: 'PRICED', totalMinorUnits: ORDER_TOTAL },
      ],
      totalCount: 2,
    });

    const { invoices } = await clientQuery(
      'billing.graphql',
      'ActiveInvoicesForOrders',
      { laundryOrderIds: [orderId, olderOrderId] },
    );
    expect(invoices.nodes).toEqual([
      {
        id: replacementId,
        laundryOrderId: orderId,
        amountDueMinorUnits: 0,
        paymentStatus: 'PAID',
        totalMinorUnits: ORDER_TOTAL,
      },
    ]);

    expect(
      await clientQuery('customers.graphql', 'CustomerBalance', { customerId }),
    ).toEqual({
      customerBalance: { creditMinorUnits: 0, outstandingMinorUnits: 0 },
    });
    expect(
      await clientQuery('customers.graphql', 'CustomerLoyalty', { customerId }),
    ).toEqual({
      customerLoyalty: {
        lifetimeSpendMinorUnits: ORDER_TOTAL,
        paidTransactionCount: 1,
      },
    });
  });

  // A1 (§4.6).
  describe('roles', () => {
    let customerId: string;

    beforeAll(async () => {
      customerId = await freshCustomer();
    });

    it.each(ROLES)('%s', async (role) => {
      const cookie = await login(
        await seedTenantAdmin(dataSource, role, tenantA),
      );
      for (const query of [BALANCE, LOYALTY]) {
        const response = await gql(cookie, query, { id: customerId });
        if (VIEW_ROLES.includes(role)) {
          ok(response);
        } else {
          expect(errorCode(response)).toBe('FORBIDDEN');
          expect(response.body.data).toEqual({
            [query === BALANCE ? 'customerBalance' : 'customerLoyalty']: null,
          });
        }
      }
    });

    it('SUPER_ADMIN is refused, and so is a caller with no session', async () => {
      const cookie = await login(superAdmin);
      for (const query of [BALANCE, LOYALTY]) {
        expect(errorCode(await gql(cookie, query, { id: customerId }))).toBe(
          'FORBIDDEN',
        );
        expect(errorCode(await gql(null, query, { id: customerId }))).toBe(
          'UNAUTHENTICATED',
        );
      }
    });
  });

  // A2 (§4.2 rule 1, §4.6).
  it('answers another tenant’s customer exactly like a random id, and never mixes tenants', async () => {
    const customerA = await freshCustomer();
    const customerB = await freshCustomer(tenantB);
    await record(await generate(await pricedOrder(customerA)), 700);
    await record(
      await generate(await pricedOrder(customerB, tenantB, cookieB), cookieB),
      300,
      cookieB,
    );

    for (const query of [BALANCE, LOYALTY]) {
      const foreign = await gql(cookieB, query, { id: customerA });
      const random = await gql(cookieB, query, { id: randomUUID() });
      expect(foreign.body).toEqual(random.body);
      expect(Object.values(ok(foreign))).toEqual([null]);
    }
    expect(await figures(customerA)).toEqual({
      credit: 0,
      orders: 1,
      outstanding: 1000,
      spend: 700,
    });
    expect(await figures(customerB, cookieB)).toEqual({
      credit: 0,
      orders: 1,
      outstanding: 1400,
      spend: 300,
    });
  });

  // A2, one layer down. The customer check answers first above, and a foreign
  // key keeps an invoice and its customer in one tenant, so only a caller past
  // that check can show that each invoice read is scoped to the tenant itself.
  it('reads no other tenant’s invoices even when the customer check lets the caller through', async () => {
    const customerA = await freshCustomer();
    await record(await generate(await pricedOrder(customerA)), 700);
    const customer = await dataSource
      .getRepository(CustomerEntity)
      .findOneByOrFail({ id: customerA });
    const check = jest
      .spyOn(app.get(CustomersService), 'getCustomer')
      .mockResolvedValue(customer);
    try {
      expect(await figures(customerA, cookieB)).toEqual(ZERO);
      expect(check).toHaveBeenCalledTimes(2);
      expect(await figures(customerA)).toMatchObject({
        outstanding: 1000,
        spend: 700,
      });
    } finally {
      check.mockRestore();
    }
  });
});
