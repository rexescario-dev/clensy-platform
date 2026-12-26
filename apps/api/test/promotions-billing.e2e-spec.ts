import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { amountDueMinorUnits } from '../src/modules/billing/domain/invoice-amount-due';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { RawAddress } from '../src/modules/logistics/domain/laundry-logistics-address';
import { PromotionApplicationService } from '../src/modules/promotions/application/services/promotion-application.service';
import { PromotionsService } from '../src/modules/promotions/application/services/promotions.service';
import { PromotionDiscountType } from '../src/modules/promotions/domain/promotion-discount-type';
import { AppliedPromotionEntity } from '../src/modules/promotions/infrastructure/persistence/applied-promotion.entity';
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
import { dataOf, gql, login } from './helpers/promotion-tenant';

// Invoice generation copies the order's applied discount (#40 Task 8;
// Laundry Promotions spec §4.8, D1; plan P4, tests B1–B3), against the real
// database. The GraphQL surface arrives in Task 9, so these call the
// services directly; their HTTP forms are E7 and E4 (Task 9, below), over
// real HTTP GraphQL as the tenant owner.
//
// One fresh test tenant; `afterAll`'s `removeTestTenants` deletes every row
// this suite wrote. Writes invoices and laundry rows, so it holds the
// billing advisory lock, then the laundry one (the logistics-billing order).
//
// Orders are priced at base PER_ITEM 3 x 500 + FLAT add-on 200 = 1700
// (`ORDER_TOTAL`), the discount base. Promotions are dated clearly in the
// past (plan P14).
const ORDER_TOTAL = 1700;
const LONG_AGO = new Date('2020-01-01T00:00:00Z');

const ADDRESS: RawAddress = {
  accessNotes: null,
  addressLabel: 'Home',
  addressLine1: '12 Mabini St',
  addressLine2: null,
  city: 'Makati',
  postalCode: '1200',
  region: 'Metro Manila',
};

describe('Promotions on invoices (e2e; B1–B3)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let billingLock: BillingDbTestLock;
  let laundryLock: LaundryDbTestLock;
  let laundryOrders: LaundryOrdersService;
  let invoices: InvoicesService;
  let promotions: PromotionsService;
  let application: PromotionApplicationService;

  const run = randomUUID().slice(0, 8).toUpperCase();
  let codeSeq = 0;
  let tenantId: string;
  let owner: SeededAdmin;
  let ownerCookie: string;
  let customerId: string;
  let serviceId: string;
  let otherServiceId: string;
  let addOnId: string;

  // A priced order: PICKUP with no fee, or DELIVERY with a return-delivery
  // leg carrying `returnFee`.
  async function pricedOrder(returnFee?: number): Promise<string> {
    const order = await laundryOrders.receive({
      actorId: owner.id,
      customerId,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType:
        returnFee === undefined
          ? LaundryFulfillmentType.PICKUP
          : LaundryFulfillmentType.DELIVERY,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
      ...(returnFee === undefined
        ? {}
        : { returnDelivery: { address: ADDRESS, feeMinorUnits: returnFee } }),
    });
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
    return order.id;
  }

  function nextCode(): string {
    codeSeq += 1;
    return `B${run}${codeSeq}`;
  }

  function createPromotion(
    fields: {
      code?: string | null;
      discountType?: PromotionDiscountType;
      discountValue?: number;
      name?: string;
    } = {},
  ) {
    return promotions.createPromotion({
      actorId: owner.id,
      tenantId,
      code: fields.code === undefined ? nextCode() : fields.code,
      discountType: fields.discountType ?? PromotionDiscountType.PERCENTAGE,
      discountValue: fields.discountValue ?? 1000,
      name: fields.name ?? `Promo ${run} ${codeSeq}`,
      startsAt: LONG_AGO,
    });
  }

  // By code when the promotion has one (a code-gated promotion cannot be
  // selected, rule 3), otherwise by selection.
  function apply(
    laundryOrderId: string,
    promotion: { id: string; code: string | null },
  ) {
    return application.applyPromotionToLaundryOrder({
      actorId: owner.id,
      laundryOrderId,
      tenantId,
      ...(promotion.code === null
        ? { promotionId: promotion.id }
        : { code: promotion.code }),
    });
  }

  function remove(laundryOrderId: string) {
    return application.removePromotionFromLaundryOrder({
      actorId: owner.id,
      laundryOrderId,
      tenantId,
    });
  }

  function generate(laundryOrderId: string) {
    return invoices.generateFromOrder({
      actorId: owner.id,
      laundryOrderId,
      tenantId,
      paymentTerms: InvoicePaymentTerms.PAY_NOW,
    });
  }

  function voidInvoice(invoiceId: string) {
    return invoices.voidInvoice({
      actorId: owner.id,
      invoiceId,
      tenantId,
      reason: 'Promotion change',
    });
  }

  function storedInvoice(id: string): Promise<InvoiceEntity> {
    return dataSource
      .getRepository(InvoiceEntity)
      .findOneByOrFail({ id, tenantId });
  }

  function storedApplied(id: string): Promise<AppliedPromotionEntity> {
    return dataSource
      .getRepository(AppliedPromotionEntity)
      .findOneByOrFail({ id, tenantId });
  }

  // The commercial figures and the two new fields, as stored.
  async function figures(id: string) {
    const invoice = await storedInvoice(id);
    return {
      appliedPromotionId: invoice.appliedPromotionId,
      discountDescription: invoice.discountDescription,
      discountMinorUnits: invoice.discountMinorUnits,
      subtotalMinorUnits: invoice.subtotalMinorUnits,
      totalMinorUnits: invoice.totalMinorUnits,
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
    billingLock = await acquireBillingDbTestLock(dataSource);
    laundryLock = await acquireLaundryDbTestLock(dataSource);
    laundryOrders = moduleFixture.get(LaundryOrdersService);
    invoices = moduleFixture.get(InvoicesService);
    promotions = moduleFixture.get(PromotionsService);
    application = moduleFixture.get(PromotionApplicationService);

    tenantId = await createTestTenant(dataSource);
    owner = await seedTenantAdmin(dataSource, Role.TENANT_OWNER, tenantId);
    ownerCookie = await login(app, owner);

    const services = app.get(ServicesService);
    serviceId = (
      await services.createService({
        actorId: owner.id,
        tenantId,
        durationMinutes: 1,
        name: `Promo Press ${run}`,
      })
    ).id;
    otherServiceId = (
      await services.createService({
        actorId: owner.id,
        tenantId,
        durationMinutes: 1,
        name: `Promo Other ${run}`,
      })
    ).id;
    const pricing = app.get(PricingRulesService);
    await pricing.createPricingRule({
      actorId: owner.id,
      serviceId,
      tenantId,
      priceMinorUnits: 500,
      unit: PricingUnit.PER_ITEM,
    });
    addOnId = (
      await app.get(AddOnsService).createAddOn({
        actorId: owner.id,
        tenantId,
        name: `Promo Fold ${run}`,
        priceMinorUnits: 999,
      })
    ).id;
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
          email: uniqueEmail('promotions-billing'),
          fullName: `Promo Customer ${run}`,
          notes: null,
          phone: '555-0400',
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

  it('B1. lifecycle: the invoice carries the applied discount; after void and remove the replacement has none; after void and a new apply the replacement carries the new discount', async () => {
    const orderId = await pricedOrder();
    const first = await createPromotion({
      discountValue: 1000,
      name: `Welcome ${run}`,
    });
    const applied = await apply(orderId, first);
    expect(applied.discountMinorUnits).toBe(170); // 10% of 1700

    const invoice1 = await generate(orderId);
    expect(await figures(invoice1.id)).toEqual({
      appliedPromotionId: applied.id,
      discountDescription: `Welcome ${run} (${first.code})`,
      discountMinorUnits: 170,
      subtotalMinorUnits: ORDER_TOTAL,
      totalMinorUnits: ORDER_TOTAL - 170,
    });
    // The returned invoice is the stored one.
    expect(invoice1).toMatchObject({
      appliedPromotionId: applied.id,
      discountDescription: `Welcome ${run} (${first.code})`,
      discountMinorUnits: 170,
      totalMinorUnits: ORDER_TOTAL - 170,
    });

    await voidInvoice(invoice1.id);
    await remove(orderId);
    const invoice2 = await generate(orderId);
    expect(invoice2.replacesInvoiceId).toBe(invoice1.id);
    expect(await figures(invoice2.id)).toEqual({
      appliedPromotionId: null,
      discountDescription: null,
      discountMinorUnits: 0,
      subtotalMinorUnits: ORDER_TOTAL,
      totalMinorUnits: ORDER_TOTAL,
    });

    await voidInvoice(invoice2.id);
    // A code-less fixed amount: the description is the name alone.
    const second = await createPromotion({
      code: null,
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 250,
      name: `Loyal ${run}`,
    });
    const reapplied = await apply(orderId, second);
    const invoice3 = await generate(orderId);
    expect(invoice3.replacesInvoiceId).toBe(invoice2.id);
    expect(await figures(invoice3.id)).toEqual({
      appliedPromotionId: reapplied.id,
      discountDescription: `Loyal ${run}`,
      discountMinorUnits: 250,
      subtotalMinorUnits: ORDER_TOTAL,
      totalMinorUnits: ORDER_TOTAL - 250,
    });

    // The earlier invoices are unchanged.
    expect((await storedInvoice(invoice1.id)).discountMinorUnits).toBe(170);
    expect((await storedInvoice(invoice2.id)).discountMinorUnits).toBe(0);
  });

  it('B2. immutability: editing, deactivating and ending the promotion changes neither the applied row nor the invoice generated before or after', async () => {
    const orderId = await pricedOrder();
    const promotion = await createPromotion({
      discountValue: 2000,
      name: `Before ${run}`,
    });
    const applied = await apply(orderId, promotion);
    const appliedBefore = await storedApplied(applied.id);
    expect(appliedBefore.discountMinorUnits).toBe(340); // 20% of 1700

    // Edit every editable field. `endsAt` in the past ends the promotion.
    const now = Date.now();
    await promotions.updatePromotion({
      id: promotion.id,
      actorId: owner.id,
      serviceId: otherServiceId,
      tenantId,
      code: nextCode(),
      discountType: PromotionDiscountType.FIXED_AMOUNT,
      discountValue: 999,
      endsAt: new Date(now - 60_000),
      minOrderAmountMinorUnits: 50_000,
      minWeightGrams: 90_000,
      name: `After ${run}`,
      perCustomerLimit: 1,
      startsAt: new Date(now - 120_000),
      usageLimit: 1,
    });
    await promotions.deactivatePromotion({
      id: promotion.id,
      actorId: owner.id,
      tenantId,
    });
    expect(await storedApplied(applied.id)).toEqual(appliedBefore);

    const invoice = await generate(orderId);
    const expected = {
      appliedPromotionId: applied.id,
      discountDescription: `Before ${run} (${promotion.code})`,
      discountMinorUnits: 340,
      subtotalMinorUnits: ORDER_TOTAL,
      totalMinorUnits: ORDER_TOTAL - 340,
    };
    expect(await figures(invoice.id)).toEqual(expected);

    // After generation: edit again and reactivate, then deactivate.
    await promotions.reactivatePromotion({
      id: promotion.id,
      actorId: owner.id,
      tenantId,
    });
    await promotions.updatePromotion({
      id: promotion.id,
      actorId: owner.id,
      tenantId,
      code: nextCode(),
      discountValue: 5,
      name: `Later ${run}`,
    });
    await promotions.deactivatePromotion({
      id: promotion.id,
      actorId: owner.id,
      tenantId,
    });
    expect(await figures(invoice.id)).toEqual(expected);
    expect(await storedApplied(applied.id)).toEqual(appliedBefore);
  });

  it('B3. a 100% promotion with no fees gives a total of 0, UNPAID with amount due 0', async () => {
    const orderId = await pricedOrder();
    const promotion = await createPromotion({ discountValue: 10_000 });
    await apply(orderId, promotion);

    const invoice = await generate(orderId);
    const stored = await storedInvoice(invoice.id);
    expect(stored).toMatchObject({
      amountPaidMinorUnits: 0,
      discountMinorUnits: ORDER_TOTAL,
      paymentStatus: InvoicePaymentStatus.UNPAID,
      subtotalMinorUnits: ORDER_TOTAL,
      totalMinorUnits: 0,
    });
    expect(amountDueMinorUnits(stored)).toBe(0);
  });

  it('B3. with a return-delivery fee the discount ignores the fee, and the total is subtotal minus discount', async () => {
    const fee = 7500;
    const orderId = await pricedOrder(fee);
    const promotion = await createPromotion({
      discountValue: 10_000,
      name: `Fee ${run}`,
    });
    const applied = await apply(orderId, promotion);
    // D1: the base is the order's own total, never the fee.
    expect(applied.discountBaseMinorUnits).toBe(ORDER_TOTAL);
    expect(applied.discountMinorUnits).toBe(ORDER_TOTAL);

    const invoice = await generate(orderId);
    expect(await figures(invoice.id)).toEqual({
      appliedPromotionId: applied.id,
      discountDescription: `Fee ${run} (${promotion.code})`,
      discountMinorUnits: ORDER_TOTAL,
      subtotalMinorUnits: ORDER_TOTAL + fee,
      totalMinorUnits: fee,
    });
  });
  // ---- over HTTP GraphQL (Task 9) ----------------------------------------

  const INVOICE_FIELDS = `id subtotalMinorUnits discountMinorUnits totalMinorUnits amountDueMinorUnits paymentStatus discountDescription appliedPromotionId`;

  function asOwner(
    query: string,
    variables: Record<string, unknown> = {},
  ): Promise<request.Response> {
    return gql(app, ownerCookie, query, variables);
  }

  async function newCustomer(label: string): Promise<string> {
    const customers = dataSource.getRepository(CustomerEntity);
    return (
      await customers.save(
        customers.create({
          tenantId,
          email: uniqueEmail(`promotions-billing-${label}`),
          fullName: `Promo ${label} ${run}`,
          notes: null,
          phone: '555-0401',
        }),
      )
    ).id;
  }

  async function generateOverHttp(laundryOrderId: string) {
    return dataOf<{
      generateInvoiceFromOrder: {
        amountDueMinorUnits: number;
        appliedPromotionId: string | null;
        discountDescription: string | null;
        discountMinorUnits: number;
        id: string;
        paymentStatus: string;
        subtotalMinorUnits: number;
        totalMinorUnits: number;
      };
    }>(
      await asOwner(
        `mutation($i: GenerateInvoiceFromOrderInput!){ generateInvoiceFromOrder(input:$i){ ${INVOICE_FIELDS} } }`,
        { i: { laundryOrderId, paymentTerms: 'PAY_NOW' } },
      ),
    ).generateInvoiceFromOrder;
  }

  async function figuresOf(customer: string) {
    const data = dataOf<{
      customerBalance: {
        creditMinorUnits: number;
        outstandingMinorUnits: number;
      };
      customerLoyalty: {
        lifetimeSpendMinorUnits: number;
        paidTransactionCount: number;
      };
    }>(
      await asOwner(
        `query($id: ID!){
          customerBalance(customerId:$id){ creditMinorUnits outstandingMinorUnits }
          customerLoyalty(customerId:$id){ lifetimeSpendMinorUnits paidTransactionCount }
        }`,
        { id: customer },
      ),
    );
    return { ...data.customerBalance, ...data.customerLoyalty };
  }

  it('E4. figures: a discounted invoice paid in full has amount due 0, and the balance and loyalty figures use the discounted total', async () => {
    const customer = await newCustomer('e4');
    const order = await laundryOrders.receive({
      actorId: owner.id,
      customerId: customer,
      tenantId,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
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
    const promotion = dataOf<{ createPromotion: { code: string; id: string } }>(
      await asOwner(
        `mutation($i: CreatePromotionInput!){ createPromotion(input:$i){ id code } }`,
        {
          i: {
            code: nextCode(),
            discountType: 'PERCENTAGE',
            discountValue: 1000,
            name: `Figures ${run}`,
            startsAt: LONG_AGO.toISOString(),
          },
        },
      ),
    ).createPromotion;
    const applied = dataOf<{
      applyPromotionToLaundryOrder: { discountMinorUnits: number; id: string };
    }>(
      await asOwner(
        `mutation($i: ApplyPromotionToLaundryOrderInput!){ applyPromotionToLaundryOrder(input:$i){ id discountMinorUnits } }`,
        { i: { code: promotion.code, laundryOrderId: order.id } },
      ),
    ).applyPromotionToLaundryOrder;
    expect(applied.discountMinorUnits).toBe(170);

    const invoice = await generateOverHttp(order.id);
    expect(invoice).toMatchObject({
      appliedPromotionId: applied.id,
      amountDueMinorUnits: ORDER_TOTAL - 170,
      discountDescription: `Figures ${run} (${promotion.code})`,
      discountMinorUnits: 170,
      paymentStatus: 'UNPAID',
      subtotalMinorUnits: ORDER_TOTAL,
      totalMinorUnits: ORDER_TOTAL - 170,
    });
    expect(await figuresOf(customer)).toEqual({
      creditMinorUnits: 0,
      lifetimeSpendMinorUnits: 0,
      outstandingMinorUnits: ORDER_TOTAL - 170,
      paidTransactionCount: 0,
    });

    dataOf(
      await asOwner(
        `mutation($i: RecordInvoicePaymentInput!){ recordInvoicePayment(input:$i){ id } }`,
        {
          i: {
            invoiceId: invoice.id,
            amountMinorUnits: ORDER_TOTAL - 170,
            idempotencyKey: randomUUID(),
            method: 'CASH',
          },
        },
      ),
    );
    const paid = dataOf<{
      invoice: { amountDueMinorUnits: number; paymentStatus: string };
    }>(
      await asOwner(
        `query($id: ID!){ invoice(id:$id){ amountDueMinorUnits paymentStatus } }`,
        { id: invoice.id },
      ),
    ).invoice;
    expect(paid).toEqual({ amountDueMinorUnits: 0, paymentStatus: 'PAID' });
    expect(await figuresOf(customer)).toEqual({
      creditMinorUnits: 0,
      lifetimeSpendMinorUnits: ORDER_TOTAL - 170,
      outstandingMinorUnits: 0,
      paidTransactionCount: 1,
    });
  });

  it('E7. regression: generation over HTTP for an order with no promotion has discount 0 and both new fields null', async () => {
    const orderId = await pricedOrder();
    const invoice = await generateOverHttp(orderId);
    expect(invoice).toMatchObject({
      appliedPromotionId: null,
      amountDueMinorUnits: ORDER_TOTAL,
      discountDescription: null,
      discountMinorUnits: 0,
      subtotalMinorUnits: ORDER_TOTAL,
      totalMinorUnits: ORDER_TOTAL,
    });
    const read = dataOf<{
      invoice: { appliedPromotionId: null; discountDescription: null };
    }>(
      await asOwner(
        `query($id: ID!){ invoice(id:$id){ discountDescription appliedPromotionId } }`,
        { id: invoice.id },
      ),
    ).invoice;
    expect(read).toEqual({
      appliedPromotionId: null,
      discountDescription: null,
    });
  });
});
