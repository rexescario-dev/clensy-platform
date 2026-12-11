import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { isInvoiceGenerationConflict } from '../src/modules/billing/application/services/invoice-generation-conflict';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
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
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { PaymentMethod } from '../src/modules/payments/domain/payment-method';
import { PaymentEntity } from '../src/modules/payments/infrastructure/persistence/payment.entity';
import {
  AUDIT_LOGGER,
  AuditLogEvent,
  AuditLogger,
} from '../src/platform/audit/application/audit-logger.port';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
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
  seedTenantAdmin,
} from './helpers/seed-tenant-admin';
import { uniqueEmail } from './helpers/unique-email';

// Invoice voiding and replacement (#222; Invoice Voiding spec §4.3–§4.9, §7)
// over real HTTP GraphQL against the real database: both owner scenarios,
// ledger-produced states, #39's B3 after a void, repeats, reasons, the §4.7
// role matrix, tenant isolation, audit atomicity, and the generation
// conflict mapping on real PostgreSQL errors. Two fresh test tenants;
// `afterAll`'s `removeTestTenants` deletes every row this suite wrote. Holds
// the billing advisory lock (it writes `invoice_entity` / `payment_entity`).
describe('Invoice voiding (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let dbLock: BillingDbTestLock;
  let laundryOrders: LaundryOrdersService;
  let invoices: InvoicesService;

  const run = randomUUID().slice(0, 8);
  let tenantA: string;
  let tenantB: string;
  const admins = {} as Record<TenantRole, SeededAdmin>;
  const cookies = {} as Record<TenantRole, string>;
  let ownerB: SeededAdmin;
  let cookieB: string;
  const catalog: Record<
    string,
    { addOnId: string; customerId: string; serviceId: string }
  > = {};

  type TenantRole = Exclude<Role, Role.SUPER_ADMIN>;
  const ROLES: TenantRole[] = [
    Role.TENANT_OWNER,
    Role.OPS_MANAGER,
    Role.SCHEDULER,
    Role.CUSTOMER_SUPPORT,
    Role.FINANCE,
    Role.ANALYST,
  ];
  const DENIED_ROLES: TenantRole[] = [
    Role.OPS_MANAGER,
    Role.SCHEDULER,
    Role.CUSTOMER_SUPPORT,
    Role.ANALYST,
  ];
  const B3_MESSAGE =
    'Payments cannot be recorded or refunded on a void invoice.';

  const LOGIN = `mutation($i: LoginInput!){ login(loginInput:$i){ success } }`;
  const INVOICE_FIELDS = `id invoiceNumber paymentStatus paymentTerms amountPaidMinorUnits voidedAt voidedByStaffId voidReason replacesInvoiceId`;
  const VOID = `mutation($i: VoidInvoiceInput!){ voidInvoice(input:$i){ ${INVOICE_FIELDS} } }`;
  const GENERATE = `mutation($i: GenerateInvoiceFromOrderInput!){ generateInvoiceFromOrder(input:$i){ ${INVOICE_FIELDS} payments { nodes { id } } } }`;
  const INVOICE = `query($id: ID!){ invoice(id:$id){ ${INVOICE_FIELDS} payments { nodes { id type } } } }`;
  const INVOICES = `query($id: ID!){ invoices(filter: { id: { eq: $id } }){ nodes { id voidReason } } }`;
  const CANCEL = `mutation($i: LaundryOrderRefInput!){ cancelLaundryOrder(input:$i){ id status } }`;
  const RECORD = `mutation($i: RecordInvoicePaymentInput!){ recordInvoicePayment(input:$i){ id } }`;
  const REFUND = `mutation($i: RefundInvoicePaymentInput!){ refundInvoicePayment(input:$i){ id } }`;

  interface InvoiceResult {
    id: string;
    invoiceNumber: string;
    paymentStatus: string;
    paymentTerms: string;
    amountPaidMinorUnits: number;
    voidedAt: string | null;
    voidedByStaffId: string | null;
    voidReason: string | null;
    replacesInvoiceId: string | null;
    payments?: { nodes: { id: string; type?: string }[] };
  }

  function extractSessionCookie(response: request.Response): string {
    const header = response.headers['set-cookie'] as unknown as
      string[] | undefined;
    if (!header?.length) {
      throw new Error('Expected a Set-Cookie header on the login response');
    }
    return header[0].split(';')[0];
  }

  async function loginAs(admin: SeededAdmin): Promise<string> {
    return extractSessionCookie(
      await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: LOGIN,
          variables: { i: { email: admin.email, password: admin.password } },
        }),
    );
  }

  function gql(
    cookie: string | null,
    query: string,
    variables: Record<string, unknown> = {},
  ) {
    const req = request(app.getHttpServer()).post('/graphql');
    if (cookie !== null) {
      req.set('Cookie', cookie);
    }
    return req.send({ query, variables });
  }

  // Reads both extension shapes (see `laundry-billing.tenant-isolation`).
  function errorStatus(response: request.Response): number | undefined {
    const error = (
      response.body as {
        errors?: {
          extensions?: {
            status?: number;
            originalError?: { statusCode?: number };
          };
        }[];
      }
    ).errors?.[0];
    return (
      error?.extensions?.status ?? error?.extensions?.originalError?.statusCode
    );
  }

  function errorCode(response: request.Response): string | undefined {
    return (response.body as { errors?: { extensions?: { code?: string } }[] })
      .errors?.[0]?.extensions?.code;
  }

  function errorMessage(response: request.Response): string {
    return (response.body as { errors?: { message: string }[] }).errors?.[0]
      ?.message as string;
  }

  function ok(response: request.Response): request.Response {
    expect(response.body.errors).toBeUndefined();
    return response;
  }

  function voidCall(
    invoiceId: string,
    reason = 'Wrong terms',
    cookie: string | null = cookies[Role.FINANCE],
  ) {
    return gql(cookie, VOID, { i: { invoiceId, reason } });
  }

  async function voidOk(
    invoiceId: string,
    reason = 'Wrong terms',
    cookie: string = cookies[Role.FINANCE],
  ): Promise<InvoiceResult> {
    const res = ok(await voidCall(invoiceId, reason, cookie));
    return res.body.data.voidInvoice as InvoiceResult;
  }

  async function generateOk(
    laundryOrderId: string,
    paymentTerms: InvoicePaymentTerms = InvoicePaymentTerms.PAY_NOW,
    cookie: string = cookies[Role.FINANCE],
  ): Promise<InvoiceResult> {
    const res = ok(
      await gql(cookie, GENERATE, { i: { laundryOrderId, paymentTerms } }),
    );
    return res.body.data.generateInvoiceFromOrder as InvoiceResult;
  }

  async function record(invoiceId: string, amountMinorUnits: number) {
    return gql(cookies[Role.FINANCE], RECORD, {
      i: {
        invoiceId,
        amountMinorUnits,
        idempotencyKey: randomUUID(),
        method: PaymentMethod.CASH,
      },
    });
  }

  async function refund(paymentId: string, amountMinorUnits: number) {
    return gql(cookies[Role.FINANCE], REFUND, {
      i: {
        paymentId,
        amountMinorUnits,
        idempotencyKey: randomUUID(),
        method: PaymentMethod.CASH,
      },
    });
  }

  // A priced order (base PER_ITEM 3 x 500 + FLAT add-on 200 = 1700) and the
  // invoice generated from it, in `tenantId`.
  async function freshInvoice(
    tenantId: string = tenantA,
    actorId: string = admins[Role.TENANT_OWNER].id,
  ): Promise<{
    invoiceId: string;
    orderId: string;
    replacesInvoiceId: string | null;
  }> {
    const fixture = catalog[tenantId];
    const order = await laundryOrders.receive({
      actorId,
      customerId: fixture.customerId,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    await laundryOrders.weigh({
      actorId,
      orderId: order.id,
      tenantId,
      weightGrams: 3000,
    });
    await laundryOrders.price({
      actorId,
      baseServiceId: fixture.serviceId,
      orderId: order.id,
      tenantId,
      addOns: [{ addOnId: fixture.addOnId }],
      baseQuantity: 3,
    });
    const invoice = await invoices.generateFromOrder({
      actorId,
      laundryOrderId: order.id,
      tenantId,
      paymentTerms: InvoicePaymentTerms.PAY_NOW,
    });
    expect(invoice.totalMinorUnits).toBe(1700);
    return {
      invoiceId: invoice.id,
      orderId: order.id,
      replacesInvoiceId: invoice.replacesInvoiceId,
    };
  }

  function invoiceRow(id: string): Promise<InvoiceEntity> {
    return dataSource.getRepository(InvoiceEntity).findOneByOrFail({ id });
  }

  function invoiceLines(invoiceId: string): Promise<InvoiceLineEntity[]> {
    return dataSource
      .getRepository(InvoiceLineEntity)
      .find({ order: { id: 'ASC' }, where: { invoiceId } });
  }

  function voidedAudits(invoiceId: string): Promise<AuditEventEntity[]> {
    return dataSource
      .getRepository(AuditEventEntity)
      .findBy({ action: 'invoice.voided', entityId: invoiceId });
  }

  async function expectStillActive(invoiceId: string) {
    const row = await invoiceRow(invoiceId);
    expect(row.paymentStatus).toBe(InvoicePaymentStatus.UNPAID);
    expect([
      row.voidedAt,
      row.voidedByStaffId,
      row.voidReason,
      row.replacesInvoiceId,
    ]).toEqual([null, null, null, null]);
    expect(await voidedAudits(invoiceId)).toEqual([]);
  }

  async function seedCatalog(tenantId: string, actorId: string, label: string) {
    const servicesService = app.get(ServicesService);
    const addOnsService = app.get(AddOnsService);
    const pricingRulesService = app.get(PricingRulesService);
    const service = await servicesService.createService({
      actorId,
      tenantId,
      durationMinutes: 1,
      name: `Void Press ${label} ${run}`,
    });
    await pricingRulesService.createPricingRule({
      actorId,
      serviceId: service.id,
      tenantId,
      priceMinorUnits: 500,
      unit: PricingUnit.PER_ITEM,
    });
    const addOn = await addOnsService.createAddOn({
      actorId,
      tenantId,
      name: `Void Fold ${label} ${run}`,
      priceMinorUnits: 999,
    });
    await pricingRulesService.createPricingRule({
      actorId,
      addOnId: addOn.id,
      tenantId,
      priceMinorUnits: 200,
      unit: PricingUnit.FLAT,
    });
    const customers = dataSource.getRepository(CustomerEntity);
    const customer = await customers.save(
      customers.create({
        tenantId,
        email: uniqueEmail(`voiding-${label.toLowerCase()}`),
        fullName: `Void ${label} ${run}`,
        notes: null,
        phone: '555-0222',
      }),
    );
    catalog[tenantId] = {
      addOnId: addOn.id,
      customerId: customer.id,
      serviceId: service.id,
    };
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    applyPlatformPipes(app);
    await app.init();
    dataSource = moduleFixture.get(DataSource);
    dbLock = await acquireBillingDbTestLock(dataSource);
    laundryOrders = moduleFixture.get(LaundryOrdersService);
    invoices = moduleFixture.get(InvoicesService);

    tenantA = await createTestTenant(dataSource);
    tenantB = await createTestTenant(dataSource);
    for (const role of ROLES) {
      admins[role] = await seedTenantAdmin(dataSource, role, tenantA);
      cookies[role] = await loginAs(admins[role]);
    }
    ownerB = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantB);
    cookieB = await loginAs(ownerB);
    await seedCatalog(tenantA, admins[Role.TENANT_OWNER].id, 'A');
    await seedCatalog(tenantB, ownerB.id, 'B');
  }, 60_000);

  afterAll(async () => {
    try {
      await removeTestTenants(dataSource, [tenantA, tenantB]);
    } finally {
      await dbLock?.release();
      await app.close();
    }
  });

  it('1. scenario A: a cancelled order’s invoice is voided; the order stays CANCELLED and cannot be invoiced again', async () => {
    const { invoiceId, orderId } = await freshInvoice();
    const cancel = ok(
      await gql(cookies[Role.TENANT_OWNER], CANCEL, { i: { orderId } }),
    );
    expect(cancel.body.data.cancelLaundryOrder.status).toBe('CANCELLED');

    const voided = await voidOk(invoiceId, '  Order cancelled  ');
    expect(voided).toMatchObject({
      id: invoiceId,
      voidedByStaffId: admins[Role.FINANCE].id,
      paymentStatus: 'VOID',
      voidReason: 'Order cancelled',
    });
    expect(voided.voidedAt).toEqual(expect.any(String));

    const order = await dataSource
      .getRepository(LaundryOrderEntity)
      .findOneByOrFail({ id: orderId });
    expect(order.status).toBe('CANCELLED');

    const again = await gql(cookies[Role.FINANCE], GENERATE, {
      i: { laundryOrderId: orderId, paymentTerms: 'PAY_NOW' },
    });
    expect(errorStatus(again)).toBe(400);

    const read = ok(
      await gql(cookies[Role.ANALYST], INVOICE, { id: invoiceId }),
    );
    expect(read.body.data.invoice).toMatchObject({
      voidedByStaffId: admins[Role.FINANCE].id,
      paymentStatus: 'VOID',
      voidedAt: voided.voidedAt,
      voidReason: 'Order cancelled',
    });
  });

  it('2. scenario B: void, then a linked replacement with other terms; the void invoice is unchanged; chains link to the previous', async () => {
    const { invoiceId, orderId } = await freshInvoice();
    const first = await voidOk(invoiceId);
    const voidRowBefore = await invoiceRow(invoiceId);
    const voidLinesBefore = await invoiceLines(invoiceId);

    const second = await generateOk(
      orderId,
      InvoicePaymentTerms.PAY_ON_COMPLETION,
    );
    expect(second.invoiceNumber).not.toBe(first.invoiceNumber);
    expect(second).toMatchObject({
      replacesInvoiceId: invoiceId,
      paymentStatus: 'UNPAID',
      paymentTerms: 'PAY_ON_COMPLETION',
      voidedAt: null,
    });
    expect(second.payments?.nodes).toEqual([]);
    expect(await invoiceRow(invoiceId)).toEqual(voidRowBefore);
    expect(await invoiceLines(invoiceId)).toEqual(voidLinesBefore);

    await voidOk(second.id);
    const third = await generateOk(orderId);
    expect(third.replacesInvoiceId).toBe(second.id);
  });

  it('3. ledger states: REFUNDED voids and keeps its history; PARTIALLY_PAID is refused with the amount, changing nothing', async () => {
    const refunded = await freshInvoice();
    const payment = ok(await record(refunded.invoiceId, 1000)).body.data
      .recordInvoicePayment as { id: string };
    ok(await refund(payment.id, 1000));
    expect((await invoiceRow(refunded.invoiceId)).paymentStatus).toBe(
      InvoicePaymentStatus.REFUNDED,
    );
    await voidOk(refunded.invoiceId);
    const history = ok(
      await gql(cookies[Role.FINANCE], INVOICE, { id: refunded.invoiceId }),
    ).body.data.invoice as InvoiceResult;
    expect(history.paymentStatus).toBe('VOID');
    expect(history.payments?.nodes.map((n) => n.type).sort()).toEqual([
      'PAYMENT',
      'REFUND',
    ]);

    const partial = await freshInvoice();
    ok(await record(partial.invoiceId, 400));
    const rowBefore = await invoiceRow(partial.invoiceId);
    expect(rowBefore.paymentStatus).toBe(InvoicePaymentStatus.PARTIALLY_PAID);

    const refused = await voidCall(partial.invoiceId);
    expect(errorStatus(refused)).toBe(400);
    expect(errorMessage(refused)).toContain('₱4.00');
    expect(errorMessage(refused)).toContain('Refund');
    expect(await invoiceRow(partial.invoiceId)).toEqual(rowBefore);
    expect(await voidedAudits(partial.invoiceId)).toEqual([]);
  });

  it('4. after a void, #39 B3 refuses both a payment and a refund', async () => {
    const { invoiceId } = await freshInvoice();
    const payment = ok(await record(invoiceId, 1000)).body.data
      .recordInvoicePayment as { id: string };
    ok(await refund(payment.id, 1000));
    await voidOk(invoiceId);
    const paymentsBefore = await dataSource
      .getRepository(PaymentEntity)
      .countBy({ invoiceId });

    const recordRes = await record(invoiceId, 100);
    expect(errorStatus(recordRes)).toBe(400);
    expect(errorMessage(recordRes)).toBe(B3_MESSAGE);
    const refundRes = await refund(payment.id, 100);
    expect(errorStatus(refundRes)).toBe(400);
    expect(errorMessage(refundRes)).toBe(B3_MESSAGE);
    expect(
      await dataSource.getRepository(PaymentEntity).countBy({ invoiceId }),
    ).toBe(paymentsBefore);
  });

  it('5. a repeated void is "already void", with exactly one audit event', async () => {
    const { invoiceId } = await freshInvoice();
    const first = await voidOk(invoiceId, 'Duplicate');

    const repeat = await voidCall(invoiceId, 'Duplicate');
    expect(errorStatus(repeat)).toBe(400);
    expect(errorMessage(repeat)).toBe('Invoice is already void');

    const audits = await voidedAudits(invoiceId);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actorId: admins[Role.FINANCE].id,
      tenantId: tenantA,
      entityType: 'invoice',
      metadata: {
        invoiceNumber: first.invoiceNumber,
        previousPaymentStatus: 'UNPAID',
        reason: 'Duplicate',
      },
    });
  });

  it('6. reasons: blank and 501 characters are refused; a valid reason is stored trimmed', async () => {
    const { invoiceId } = await freshInvoice();

    const blank = await voidCall(invoiceId, '   ');
    expect(errorStatus(blank)).toBe(400);
    expect(errorMessage(blank)).toBe('A void reason is required');
    const long = await voidCall(invoiceId, 'a'.repeat(501));
    expect(errorStatus(long)).toBe(400);
    expect(errorMessage(long)).toBe(
      'The void reason must be at most 500 characters',
    );
    await expectStillActive(invoiceId);

    const voided = await voidOk(invoiceId, `  ${'😀'.repeat(500)}  `);
    expect(voided.voidReason).toBe('😀'.repeat(500));
  });

  it('7. roles: TENANT_OWNER and FINANCE void; the other roles are FORBIDDEN and anonymous is UNAUTHENTICATED, changing nothing', async () => {
    for (const role of [Role.TENANT_OWNER, Role.FINANCE] as TenantRole[]) {
      const { invoiceId } = await freshInvoice();
      const voided = await voidOk(invoiceId, 'Role check', cookies[role]);
      expect(voided.voidedByStaffId).toBe(admins[role].id);
    }

    const { invoiceId } = await freshInvoice();
    for (const role of DENIED_ROLES) {
      const res = await voidCall(invoiceId, 'Role check', cookies[role]);
      expect(errorCode(res)).toBe('FORBIDDEN');
    }
    const anonymous = await voidCall(invoiceId, 'Role check', null);
    expect(errorCode(anonymous)).toBe('UNAUTHENTICATED');
    await expectStillActive(invoiceId);
  });

  it('8. tenant isolation: another tenant cannot void, read the void fields of, or link to an invoice', async () => {
    const { invoiceId } = await freshInvoice();
    const rowBefore = await invoiceRow(invoiceId);

    const crossVoid = await voidCall(invoiceId, 'Cross tenant', cookieB);
    expect(errorStatus(crossVoid)).toBe(404);
    expect(await invoiceRow(invoiceId)).toEqual(rowBefore);

    await voidOk(invoiceId, 'Tenant A only');
    const read = ok(await gql(cookieB, INVOICE, { id: invoiceId }));
    expect(read.body.data.invoice).toBeNull();
    const list = ok(await gql(cookieB, INVOICES, { id: invoiceId }));
    expect(list.body.data.invoices.nodes).toEqual([]);

    const inB = await freshInvoice(tenantB, ownerB.id);
    expect(inB.replacesInvoiceId).toBeNull();
  });

  it('9. audit atomicity: a failing invoice.voided audit rolls the void back', async () => {
    const { invoiceId } = await freshInvoice();
    const logger = app.get<AuditLogger>(AUDIT_LOGGER);
    const original = logger.log.bind(logger);
    const spy = jest
      .spyOn(logger, 'log')
      .mockImplementation((event: AuditLogEvent) => {
        if (event.action === 'invoice.voided') {
          return Promise.reject(new Error('audit store unavailable'));
        }
        return original(event);
      });
    try {
      const res = await voidCall(invoiceId);
      expect(errorCode(res)).toBe('INTERNAL_SERVER_ERROR');
    } finally {
      spy.mockRestore();
    }
    await expectStillActive(invoiceId);
  });

  it('10. real PostgreSQL errors: both generation indexes are conflicts; uq_invoice_tenant_number is not', async () => {
    const { invoiceId: p, orderId } = await freshInvoice();
    await voidOk(p);
    const r1 = await generateOk(orderId);
    expect(r1.replacesInvoiceId).toBe(p);
    await voidOk(r1.id);
    const template = await invoiceRow(p);

    async function insertCaught(
      over: Partial<InvoiceEntity>,
    ): Promise<unknown> {
      try {
        await dataSource.transaction(async (manager) => {
          await manager.save(
            manager.create(InvoiceEntity, {
              customerId: template.customerId,
              laundryOrderId: orderId,
              replacesInvoiceId: null,
              tenantId: tenantA,
              voidedByStaffId: null,
              amountPaidMinorUnits: 0,
              discountMinorUnits: 0,
              dueDate: null,
              invoiceNumber: `INV-TEST-${randomUUID().slice(0, 8)}`,
              issueDate: new Date(),
              paymentStatus: InvoicePaymentStatus.UNPAID,
              paymentTerms: InvoicePaymentTerms.PAY_NOW,
              subtotalMinorUnits: 1700,
              totalMinorUnits: 1700,
              voidedAt: null,
              voidReason: null,
              ...over,
            }),
          );
        });
      } catch (error) {
        return error;
      }
      throw new Error('expected the insert to be rejected');
    }
    const constraintOf = (error: unknown) =>
      (error as { driverError?: { constraint?: string } }).driverError
        ?.constraint;

    // A second replacement of P (R1, its first, is void).
    const replaces = await insertCaught({ replacesInvoiceId: p });
    expect(constraintOf(replaces)).toBe('uq_invoice_replaces_invoice');
    expect(isInvoiceGenerationConflict(replaces)).toBe(true);

    // A second active invoice, once R2 is active.
    const r2 = await generateOk(orderId);
    expect(r2.replacesInvoiceId).toBe(r1.id);
    const active = await insertCaught({});
    expect(constraintOf(active)).toBe('uq_invoice_active_laundry_order');
    expect(isInvoiceGenerationConflict(active)).toBe(true);

    // A duplicate number (VOID, so neither generation index applies).
    const duplicate = await insertCaught({
      voidedByStaffId: admins[Role.FINANCE].id,
      invoiceNumber: r2.invoiceNumber,
      paymentStatus: InvoicePaymentStatus.VOID,
      voidedAt: new Date(),
      voidReason: 'Duplicate number',
    });
    expect(constraintOf(duplicate)).toBe('uq_invoice_tenant_number');
    expect(isInvoiceGenerationConflict(duplicate)).toBe(false);
  });
});
