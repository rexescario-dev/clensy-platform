import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource, EntityManager } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { BilledAmountsReader } from '../src/modules/billing/application/services/billed-amounts-reader';
import { BillingModule } from '../src/modules/billing/billing.module';
import { InvoicePaymentStatus } from '../src/modules/billing/domain/invoice-payment-status';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { CustomerNamesReader } from '../src/modules/customers/application/services/customer-names-reader';
import { CustomersModule } from '../src/modules/customers/customers.module';
import { LaundryActivityReader } from '../src/modules/laundry/application/services/laundry-activity-reader';
import { LaundryOrderStatus } from '../src/modules/laundry/domain/laundry-order-status';
import { LaundryModule } from '../src/modules/laundry/laundry.module';
import { LogisticsEventCountsReader } from '../src/modules/logistics/application/services/logistics-event-counts-reader';
import { LaundryLogisticsDirection } from '../src/modules/logistics/domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../src/modules/logistics/domain/laundry-logistics-event-type';
import { LogisticsCoreModule } from '../src/modules/logistics/logistics-core.module';
import { PaymentSumsReader } from '../src/modules/payments/application/services/payment-sums-reader';
import { PaymentMethod } from '../src/modules/payments/domain/payment-method';
import { PaymentRecordStatus } from '../src/modules/payments/domain/payment-record-status';
import { PaymentsModule } from '../src/modules/payments/payments.module';
import { AppliedPromotionReader } from '../src/modules/promotions/application/services/applied-promotion-reader';
import { PromotionsCoreModule } from '../src/modules/promotions/promotions-core.module';
import type { InstantRange } from '../src/platform/time/instant-range';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import {
  FixtureLine,
  FixtureOrder,
  FixtureTenant,
  LaundryReportingFixture,
  manilaTime,
} from './helpers/laundry-reporting-fixture';

// The six owning-module readers against the real database (#43 plan Task 3,
// E1–E6). Every group has a tenant of its own, and one neighbour tenant has
// a row of every kind in the same month, so a missing tenant filter changes
// a figure in every group. Every read runs in a READ ONLY transaction, so a
// reader that writes or locks fails. `afterAll` removes the tenants. Holds
// the billing advisory lock: it writes invoices and payments.
const NOVEMBER: InstantRange = {
  before: manilaTime('2026-12-01', '00:00'),
  from: manilaTime('2026-11-01', '00:00'),
};
const EMPTY_MONTH: InstantRange = {
  before: manilaTime('2020-02-01', '00:00'),
  from: manilaTime('2020-01-01', '00:00'),
};

const { COLLECTION, RETURN_DELIVERY } = LaundryLogisticsDirection;

function byKey<T>(rows: readonly T[], key: (row: T) => string): T[] {
  return [...rows].sort((a, b) => (key(a) < key(b) ? -1 : 1));
}

describe('Laundry reporting readers (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let dbLock: BillingDbTestLock;
  let fixture: LaundryReportingFixture;

  let billed: BilledAmountsReader;
  let payments: PaymentSumsReader;
  let activity: LaundryActivityReader;
  let promotions: AppliedPromotionReader;
  let events: LogisticsEventCountsReader;
  let names: CustomerNamesReader;

  let neighbour: FixtureTenant;
  let neighbourAppliedId: string;
  let neighbourCustomerId: string;
  let neighbourInvoiceId: string;

  function read<T>(work: (manager: EntityManager) => Promise<T>): Promise<T> {
    return dataSource.transaction('REPEATABLE READ', async (manager) => {
      await manager.query('SET TRANSACTION READ ONLY');
      return work(manager);
    });
  }

  function flatLine(
    serviceId: string,
    amountMinorUnits: number,
    description = 'Wash',
  ): FixtureLine {
    return {
      serviceId,
      amountMinorUnits,
      description,
      quantity: 1,
      unit: PricingUnit.FLAT,
    };
  }

  // An order that no figure under test depends on, to hang an invoice on.
  async function anyOrder(
    tenant: FixtureTenant,
    customerId: string,
  ): Promise<FixtureOrder> {
    return fixture.addOrder(tenant, {
      customerId,
      createdAt: manilaTime('2026-11-02'),
    });
  }

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
    dbLock = await acquireBillingDbTestLock(dataSource);
    fixture = new LaundryReportingFixture(dataSource);

    billed = app.get(BilledAmountsReader, { strict: false });
    payments = app.get(PaymentSumsReader, { strict: false });
    activity = app.get(LaundryActivityReader, { strict: false });
    promotions = app.get(AppliedPromotionReader, { strict: false });
    events = app.get(LogisticsEventCountsReader, { strict: false });
    names = app.get(CustomerNamesReader, { strict: false });

    neighbour = await fixture.addTenant();
    neighbourCustomerId = await fixture.addCustomer(neighbour, 'Neighbour');
    const serviceId = await fixture.addService(neighbour, 'Neighbour wash');
    const at = manilaTime('2026-11-10');
    const order = await fixture.addOrder(neighbour, {
      customerId: neighbourCustomerId,
      createdAt: at,
      priced: { at, lines: [flatLine(serviceId, 7777)] },
      weightGrams: 7777,
    });
    neighbourAppliedId = await fixture.addAppliedPromotion(neighbour, {
      appliedAt: at,
      discountMinorUnits: 77,
      name: 'Neighbour promotion',
      order,
    });
    neighbourInvoiceId = await fixture.addInvoice(neighbour, {
      appliedPromotionId: neighbourAppliedId,
      collectionFeeMinorUnits: 777,
      discountMinorUnits: 77,
      issueDate: at,
      order,
      orderLineAmounts: [7777],
      returnDeliveryFeeMinorUnits: 777,
    });
    await fixture.addPayment(neighbour, {
      invoiceId: neighbourInvoiceId,
      amountMinorUnits: 777,
      paidAt: at,
    });
    await fixture.addLeg(neighbour, {
      direction: COLLECTION,
      events: [{ at, type: LaundryLogisticsEventType.CREATED }],
      order,
    });
  });

  afterAll(async () => {
    try {
      await fixture?.remove();
    } finally {
      await dbLock?.release();
      await app?.close();
    }
  });

  it.each([
    ['billing', BillingModule, () => billed],
    ['payments', PaymentsModule, () => payments],
    ['laundry', LaundryModule, () => activity],
    ['promotions core', PromotionsCoreModule, () => promotions],
    ['logistics core', LogisticsCoreModule, () => events],
    ['customers', CustomersModule, () => names],
  ])('the %s module exports its reader', (_name, module, reader) => {
    expect(Reflect.getMetadata('exports', module) as unknown[]).toContain(
      reader().constructor,
    );
  });

  it('the neighbour has a figure in every range method', async () => {
    const id = neighbour.id;
    const counts = await read(async (m) => [
      (await billed.listByDate(m, NOVEMBER, id)).length,
      (await billed.sumFeesByKind(m, NOVEMBER, id)).collectionFeeMinorUnits,
      (await billed.readStanding(m, NOVEMBER, id)).outstandingMinorUnits,
      (await billed.listDiscounted(m, NOVEMBER, id)).length,
      (await payments.sumByDate(m, NOVEMBER, id)).length,
      (await payments.sumByMethod(m, NOVEMBER, id)).length,
      (await payments.sumByInvoice(m, NOVEMBER, id)).length,
      (await activity.listPricedByDate(m, NOVEMBER, id)).length,
      (await activity.listLineUsage(m, NOVEMBER, id)).length,
      (await activity.countCreatedByCustomer(m, NOVEMBER, id)).length,
      (await events.countByDirection(m, NOVEMBER, id)).length,
    ]);
    expect(counts).toEqual([1, 777, 8477, 1, 1, 1, 1, 1, 1, 1, 1]);
  });

  describe('E1 billing', () => {
    let tenant: FixtureTenant;
    let customerId: string;
    let discountedId: string;
    let orphanId: string;
    let appliedPromotionId: string;
    let voidedId: string;

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      customerId = await fixture.addCustomer(tenant, 'Ana');

      // 10 November: several lines, both fees and a discount. PARTIALLY_PAID.
      const order = await anyOrder(tenant, customerId);
      appliedPromotionId = await fixture.addAppliedPromotion(tenant, {
        appliedAt: manilaTime('2026-11-09'),
        discountMinorUnits: 150,
        name: 'Ten off',
        order,
      });
      discountedId = await fixture.addInvoice(tenant, {
        appliedPromotionId,
        collectionFeeMinorUnits: 100,
        discountMinorUnits: 150,
        issueDate: manilaTime('2026-11-10', '00:30'),
        order,
        orderLineAmounts: [600, 300, 100],
        returnDeliveryFeeMinorUnits: 50,
      });
      await fixture.addPayment(tenant, {
        invoiceId: discountedId,
        amountMinorUnits: 400,
        paidAt: manilaTime('2026-12-20'),
      });

      // 10 November, late: no discount and no fee. PAID.
      const paidId = await fixture.addInvoice(tenant, {
        issueDate: manilaTime('2026-11-10', '23:30'),
        order: await anyOrder(tenant, customerId),
        orderLineAmounts: [2000],
      });
      await fixture.addPayment(tenant, {
        invoiceId: paidId,
        amountMinorUnits: 2000,
        paidAt: manilaTime('2026-11-10'),
      });

      // 11 November: fees only, UNPAID; a zero total with a discount that
      // points to no applied promotion, UNPAID.
      await fixture.addInvoice(tenant, {
        collectionFeeMinorUnits: 70,
        issueDate: manilaTime('2026-11-11'),
        order: await anyOrder(tenant, customerId),
      });
      orphanId = await fixture.addInvoice(tenant, {
        discountMinorUnits: 500,
        issueDate: manilaTime('2026-11-11'),
        order: await anyOrder(tenant, customerId),
        orderLineAmounts: [500],
      });

      // 12 November: OVERPAID by 25, and fully REFUNDED.
      const overpaidId = await fixture.addInvoice(tenant, {
        issueDate: manilaTime('2026-11-12'),
        order: await anyOrder(tenant, customerId),
        orderLineAmounts: [1000],
      });
      await fixture.addPayment(tenant, {
        invoiceId: overpaidId,
        amountMinorUnits: 1025,
        paidAt: manilaTime('2026-11-12'),
      });
      const refundedId = await fixture.addInvoice(tenant, {
        issueDate: manilaTime('2026-11-12'),
        order: await anyOrder(tenant, customerId),
        orderLineAmounts: [900],
      });
      const paymentId = await fixture.addPayment(tenant, {
        invoiceId: refundedId,
        amountMinorUnits: 900,
        paidAt: manilaTime('2026-11-12'),
      });
      await fixture.addPayment(tenant, {
        invoiceId: refundedId,
        refundedPaymentId: paymentId,
        amountMinorUnits: 900,
        paidAt: manilaTime('2026-11-13'),
      });

      // 10 November: VOID, with every kind of amount.
      voidedId = await fixture.addInvoice(tenant, {
        appliedPromotionId,
        collectionFeeMinorUnits: 9000,
        discountMinorUnits: 9000,
        issueDate: manilaTime('2026-11-10'),
        order,
        orderLineAmounts: [90000],
        returnDeliveryFeeMinorUnits: 9000,
        voidedAt: manilaTime('2026-11-11'),
      });
    });

    it('sums each Manila date, leaving out VOID', async () => {
      expect(
        await read((m) => billed.listByDate(m, NOVEMBER, tenant.id)),
      ).toEqual([
        {
          date: '2026-11-10',
          discountMinorUnits: 150,
          feesMinorUnits: 150,
          grossMinorUnits: 3000,
          invoiceCount: 2,
          netMinorUnits: 3000,
          subtotalMinorUnits: 3150,
        },
        {
          date: '2026-11-11',
          discountMinorUnits: 500,
          feesMinorUnits: 70,
          grossMinorUnits: 500,
          invoiceCount: 2,
          netMinorUnits: 70,
          subtotalMinorUnits: 570,
        },
        {
          date: '2026-11-12',
          discountMinorUnits: 0,
          feesMinorUnits: 0,
          grossMinorUnits: 1900,
          invoiceCount: 2,
          netMinorUnits: 1900,
          subtotalMinorUnits: 1900,
        },
      ]);
    });

    it('sums fees by kind, leaving out VOID', async () => {
      expect(
        await read((m) => billed.sumFeesByKind(m, NOVEMBER, tenant.id)),
      ).toEqual({
        collectionFeeMinorUnits: 170,
        returnDeliveryFeeMinorUnits: 50,
      });
    });

    it('reads the standing of every non-VOID status', async () => {
      const standing = await read((m) =>
        billed.readStanding(m, NOVEMBER, tenant.id),
      );
      expect(byKey(standing.statuses, (s) => s.paymentStatus)).toEqual([
        {
          amountPaidMinorUnits: 1025,
          invoiceCount: 1,
          netMinorUnits: 1000,
          paymentStatus: InvoicePaymentStatus.OVERPAID,
        },
        {
          amountPaidMinorUnits: 2000,
          invoiceCount: 1,
          netMinorUnits: 2000,
          paymentStatus: InvoicePaymentStatus.PAID,
        },
        {
          amountPaidMinorUnits: 400,
          invoiceCount: 1,
          netMinorUnits: 1000,
          paymentStatus: InvoicePaymentStatus.PARTIALLY_PAID,
        },
        {
          amountPaidMinorUnits: 0,
          invoiceCount: 1,
          netMinorUnits: 900,
          paymentStatus: InvoicePaymentStatus.REFUNDED,
        },
        {
          amountPaidMinorUnits: 0,
          invoiceCount: 2,
          netMinorUnits: 70,
          paymentStatus: InvoicePaymentStatus.UNPAID,
        },
      ]);
      // 600 left on the partial one and 70 unpaid. The overpayment is a
      // credit, not netted; the refunded invoice is in neither.
      expect(standing.outstandingMinorUnits).toBe(670);
      expect(standing.creditMinorUnits).toBe(25);
    });

    it('lists discounted invoices, with a null pointer kept', async () => {
      const rows = await read((m) =>
        billed.listDiscounted(m, NOVEMBER, tenant.id),
      );
      expect(byKey(rows, (r) => r.invoiceId)).toEqual(
        byKey(
          [
            {
              appliedPromotionId,
              customerId,
              invoiceId: discountedId,
              discountMinorUnits: 150,
            },
            {
              appliedPromotionId: null,
              customerId,
              invoiceId: orphanId,
              discountMinorUnits: 500,
            },
          ],
          (r) => r.invoiceId,
        ),
      );
    });

    it('names the customer of each invoice of the tenant, VOID included', async () => {
      const ids = [
        discountedId,
        discountedId,
        voidedId,
        neighbourInvoiceId,
        randomUUID(),
      ];
      expect(
        await read((m) => billed.customerIdsByInvoice(m, ids, tenant.id)),
      ).toEqual(
        new Map([
          [discountedId, customerId],
          [voidedId, customerId],
        ]),
      );
    });
  });

  describe('E2 payments', () => {
    let tenant: FixtureTenant;
    let invoiceId: string;
    let voidedId: string;

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      const customerId = await fixture.addCustomer(tenant, 'Ana');
      const order = await anyOrder(tenant, customerId);
      const issueDate = manilaTime('2026-10-05');
      voidedId = await fixture.addInvoice(tenant, {
        issueDate,
        order,
        orderLineAmounts: [500],
        voidedAt: manilaTime('2026-11-20'),
      });
      invoiceId = await fixture.addInvoice(tenant, {
        issueDate,
        order,
        orderLineAmounts: [5000],
      });

      const cashId = await fixture.addPayment(tenant, {
        invoiceId,
        amountMinorUnits: 1000,
        paidAt: manilaTime('2026-11-10', '00:30'),
      });
      await fixture.addPayment(tenant, {
        invoiceId,
        amountMinorUnits: 700,
        method: PaymentMethod.GCASH,
        paidAt: manilaTime('2026-11-10', '23:30'),
      });
      // A cash payment refunded by card.
      await fixture.addPayment(tenant, {
        invoiceId,
        refundedPaymentId: cashId,
        amountMinorUnits: 300,
        method: PaymentMethod.CARD,
        paidAt: manilaTime('2026-11-11'),
      });
      for (const status of [
        PaymentRecordStatus.PENDING,
        PaymentRecordStatus.FAILED,
      ]) {
        await fixture.addPayment(tenant, {
          invoiceId,
          amountMinorUnits: 90000,
          paidAt: manilaTime('2026-11-10'),
          status,
        });
      }
      const voidedPaymentId = await fixture.addPayment(tenant, {
        invoiceId: voidedId,
        amountMinorUnits: 500,
        paidAt: manilaTime('2026-11-11'),
      });
      await fixture.addPayment(tenant, {
        invoiceId: voidedId,
        refundedPaymentId: voidedPaymentId,
        amountMinorUnits: 500,
        paidAt: manilaTime('2026-11-12'),
      });
    });

    it('sums COMPLETED rows by Manila date, a voided invoice included', async () => {
      expect(
        await read((m) => payments.sumByDate(m, NOVEMBER, tenant.id)),
      ).toEqual([
        { date: '2026-11-10', receivedMinorUnits: 1700, refundedMinorUnits: 0 },
        {
          date: '2026-11-11',
          receivedMinorUnits: 500,
          refundedMinorUnits: 300,
        },
        { date: '2026-11-12', receivedMinorUnits: 0, refundedMinorUnits: 500 },
      ]);
    });

    it('sums by method, a refund under its own', async () => {
      const rows = await read((m) =>
        payments.sumByMethod(m, NOVEMBER, tenant.id),
      );
      expect(byKey(rows, (r) => r.method)).toEqual([
        {
          method: PaymentMethod.CARD,
          receivedMinorUnits: 0,
          refundedMinorUnits: 300,
        },
        {
          method: PaymentMethod.CASH,
          receivedMinorUnits: 1500,
          refundedMinorUnits: 500,
        },
        {
          method: PaymentMethod.GCASH,
          receivedMinorUnits: 700,
          refundedMinorUnits: 0,
        },
      ]);
    });

    it('sums by invoice', async () => {
      const rows = await read((m) =>
        payments.sumByInvoice(m, NOVEMBER, tenant.id),
      );
      expect(byKey(rows, (r) => r.invoiceId)).toEqual(
        byKey(
          [
            { invoiceId, receivedMinorUnits: 1700, refundedMinorUnits: 300 },
            {
              invoiceId: voidedId,
              receivedMinorUnits: 500,
              refundedMinorUnits: 500,
            },
          ],
          (r) => r.invoiceId,
        ),
      );
    });
  });

  describe('E3 laundry', () => {
    const KEPT = [
      LaundryOrderStatus.AWAITING_COLLECTION,
      LaundryOrderStatus.DAMAGED,
      LaundryOrderStatus.LOST,
      LaundryOrderStatus.REFUNDED,
    ];
    let tenant: FixtureTenant;
    let ana: string;
    let ben: string;
    let washId: string;
    let ironId: string;
    let foldId: string;
    let soapId: string;

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      ana = await fixture.addCustomer(tenant, 'Ana');
      ben = await fixture.addCustomer(tenant, 'Ben');
      washId = await fixture.addService(tenant, 'Live wash name');
      ironId = await fixture.addService(tenant, 'Live iron name');
      foldId = await fixture.addAddOn(tenant, 'Live fold name');
      soapId = await fixture.addAddOn(tenant, 'Live soap name');
      // Created in October, so only its pricing falls in the range.
      const createdAt = manilaTime('2026-10-31');

      // One order, one line for each pricing unit, and a second line of the
      // same service.
      await fixture.addOrder(tenant, {
        customerId: ana,
        createdAt,
        priced: {
          at: manilaTime('2026-11-10', '00:30'),
          lines: [
            {
              serviceId: washId,
              amountMinorUnits: 400,
              description: 'Wash (old)',
              quantity: 3500,
              unit: PricingUnit.PER_KG,
            },
            {
              serviceId: washId,
              amountMinorUnits: 20,
              description: 'Wash (old)',
              quantity: 500,
              unit: PricingUnit.PER_KG,
            },
            {
              serviceId: ironId,
              amountMinorUnits: 60,
              description: 'Iron',
              quantity: 6,
              unit: PricingUnit.PER_ITEM,
            },
            {
              addOnId: foldId,
              amountMinorUnits: 30,
              description: 'Fold',
              quantity: 1,
              unit: PricingUnit.FLAT,
            },
            {
              addOnId: soapId,
              amountMinorUnits: 15,
              description: 'Soap',
              quantity: 1,
              unit: PricingUnit.PER_SERVICE,
            },
          ],
        },
        weightGrams: 4000,
      });
      // Two orders priced at one time, after a rename: the highest line id
      // names the service. The lower id is inserted last.
      const at = manilaTime('2026-11-11', '23:30');
      for (const [first, description] of [
        ['f', 'Wash (highest id)'],
        ['0', 'Wash (lowest id)'],
      ]) {
        const rest = randomUUID().slice(1);
        await fixture.addOrder(tenant, {
          customerId: ana,
          createdAt,
          priced: {
            at,
            lines: [
              {
                id: `${first}${rest}`,
                serviceId: washId,
                amountMinorUnits: 100,
                description,
                quantity: 1000,
                unit: PricingUnit.PER_KG,
              },
            ],
          },
          weightGrams: 1000,
        });
      }
      // CANCELLED after pricing, with the newest name.
      await fixture.addOrder(tenant, {
        customerId: ana,
        createdAt,
        priced: {
          at: manilaTime('2026-11-12'),
          lines: [flatLine(washId, 90000, 'Wash (cancelled)')],
        },
        status: LaundryOrderStatus.CANCELLED,
        weightGrams: 90000,
      });
      // The shop took this work: LOST, DAMAGED and REFUNDED stay in.
      for (const status of [
        LaundryOrderStatus.DAMAGED,
        LaundryOrderStatus.LOST,
        LaundryOrderStatus.REFUNDED,
      ]) {
        await fixture.addOrder(tenant, {
          customerId: ana,
          createdAt,
          priced: {
            at: manilaTime('2026-11-13'),
            lines: [flatLine(ironId, 10, 'Iron')],
          },
          status,
          weightGrams: 10,
        });
      }

      // Created in November and never priced there.
      for (const status of [
        ...KEPT,
        LaundryOrderStatus.CANCELLED,
        LaundryOrderStatus.REJECTED,
      ]) {
        await fixture.addOrder(tenant, {
          customerId: ana,
          createdAt: manilaTime('2026-11-15'),
          status,
        });
      }
      await fixture.addOrder(tenant, {
        customerId: ben,
        createdAt: manilaTime('2026-11-16'),
        status: LaundryOrderStatus.CANCELLED,
      });
    });

    it('counts a priced order once however many lines it has', async () => {
      expect(
        await read((m) => activity.listPricedByDate(m, NOVEMBER, tenant.id)),
      ).toEqual([
        { date: '2026-11-10', orderCount: 1, weightGrams: 4000 },
        { date: '2026-11-11', orderCount: 2, weightGrams: 2000 },
        { date: '2026-11-13', orderCount: 3, weightGrams: 30 },
      ]);
    });

    it('sums usage per item, each unit into its own column', async () => {
      const rows = await read((m) =>
        activity.listLineUsage(m, NOVEMBER, tenant.id),
      );
      expect(byKey(rows, (r) => r.name)).toEqual([
        {
          itemId: foldId,
          itemCount: 0,
          kind: 'ADD_ON',
          lineAmountMinorUnits: 30,
          name: 'Fold',
          orderCount: 1,
          weightGrams: 0,
        },
        {
          itemId: ironId,
          itemCount: 6,
          kind: 'SERVICE',
          lineAmountMinorUnits: 90,
          name: 'Iron',
          orderCount: 4,
          weightGrams: 0,
        },
        {
          itemId: soapId,
          itemCount: 0,
          kind: 'ADD_ON',
          lineAmountMinorUnits: 15,
          name: 'Soap',
          orderCount: 1,
          weightGrams: 0,
        },
        {
          itemId: washId,
          itemCount: 0,
          kind: 'SERVICE',
          lineAmountMinorUnits: 620,
          name: 'Wash (highest id)',
          orderCount: 3,
          weightGrams: 6000,
        },
      ]);
    });

    it('counts created orders, leaving out CANCELLED and REJECTED', async () => {
      expect(
        await read((m) =>
          activity.countCreatedByCustomer(m, NOVEMBER, tenant.id),
        ),
      ).toEqual([{ customerId: ana, orderCount: KEPT.length }]);
    });
  });

  describe('E4 snapshots, events and names', () => {
    let tenant: FixtureTenant;
    let customerId: string;
    let order: FixtureOrder;

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      customerId = await fixture.addCustomer(tenant, 'Ana Reyes');
      order = await anyOrder(tenant, customerId);
    });

    it('finds the snapshots of the tenant only, removed ones included', async () => {
      const promotionId = randomUUID();
      const appliedAt = manilaTime('2026-11-05');
      const codedId = await fixture.addAppliedPromotion(tenant, {
        promotionId,
        appliedAt,
        code: 'TEN',
        discountMinorUnits: 10,
        name: 'Ten off',
        order,
        removedAt: manilaTime('2026-11-06'),
      });
      const untracedId = await fixture.addAppliedPromotion(tenant, {
        promotionId: null,
        appliedAt,
        discountMinorUnits: 10,
        name: 'Untraced',
        order,
      });
      const ids = [
        codedId,
        codedId,
        untracedId,
        neighbourAppliedId,
        randomUUID(),
      ];
      const rows = await read((m) =>
        promotions.findSnapshots(m, ids, tenant.id),
      );
      expect(byKey(rows, (r) => r.name)).toEqual([
        { id: codedId, promotionId, appliedAt, code: 'TEN', name: 'Ten off' },
        {
          id: untracedId,
          promotionId: null,
          appliedAt,
          code: null,
          name: 'Untraced',
        },
      ]);
    });

    it('counts events by the direction of their leg', async () => {
      const { COMPLETED, CREATED, EN_ROUTE, FAILED, RESCHEDULED, SCHEDULED } =
        LaundryLogisticsEventType;
      const day = (date: string, type: LaundryLogisticsEventType) => ({
        at: manilaTime(date),
        type,
      });
      await fixture.addLeg(tenant, {
        direction: COLLECTION,
        events: [
          day('2026-11-03', CREATED),
          day('2026-11-03', SCHEDULED),
          day('2026-11-04', FAILED),
          day('2026-11-04', RESCHEDULED),
          day('2026-11-05', FAILED),
          day('2026-11-05', RESCHEDULED),
          day('2026-11-06', EN_ROUTE),
          day('2026-11-06', COMPLETED),
        ],
        order,
      });
      await fixture.addLeg(tenant, {
        direction: RETURN_DELIVERY,
        events: [
          day('2026-11-07', CREATED),
          day('2026-11-08', LaundryLogisticsEventType.CANCELLED),
        ],
        order,
      });
      const rows = await read((m) =>
        events.countByDirection(m, NOVEMBER, tenant.id),
      );
      expect(byKey(rows, (r) => `${r.direction} ${r.type}`)).toEqual([
        { count: 1, direction: COLLECTION, type: COMPLETED },
        { count: 1, direction: COLLECTION, type: CREATED },
        { count: 1, direction: COLLECTION, type: EN_ROUTE },
        { count: 2, direction: COLLECTION, type: FAILED },
        { count: 2, direction: COLLECTION, type: RESCHEDULED },
        { count: 1, direction: COLLECTION, type: SCHEDULED },
        {
          count: 1,
          direction: RETURN_DELIVERY,
          type: LaundryLogisticsEventType.CANCELLED,
        },
        { count: 1, direction: RETURN_DELIVERY, type: CREATED },
      ]);
    });

    it('finds the names of the tenant only', async () => {
      const ids = [customerId, customerId, neighbourCustomerId, randomUUID()];
      expect(await read((m) => names.findNames(m, ids, tenant.id))).toEqual(
        new Map([[customerId, 'Ana Reyes']]),
      );
    });
  });

  describe('E5 edges', () => {
    const DAYS: InstantRange = {
      before: manilaTime('2026-11-12', '00:00'),
      from: manilaTime('2026-11-10', '00:00'),
    };
    // Each edge row carries its own power of ten, so a sum names its rows.
    const EDGES = [
      { amount: 1, at: new Date(DAYS.from.getTime() - 1) },
      { amount: 10, at: DAYS.from },
      { amount: 100, at: new Date(DAYS.before.getTime() - 1) },
      { amount: 1000, at: DAYS.before },
    ];
    let tenant: FixtureTenant;
    let serviceId: string;
    let customerIds: string[];
    let invoiceIds: string[];

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      serviceId = await fixture.addService(tenant, 'Wash');
      customerIds = [];
      invoiceIds = [];
      for (const { amount, at } of EDGES) {
        const customerId = await fixture.addCustomer(tenant, `Edge ${amount}`);
        const order = await fixture.addOrder(tenant, {
          customerId,
          createdAt: at,
          priced: {
            at,
            lines: [
              {
                serviceId,
                amountMinorUnits: amount,
                description: `Wash ${amount}`,
                quantity: amount,
                unit: PricingUnit.PER_KG,
              },
            ],
          },
          weightGrams: amount,
        });
        const invoiceId = await fixture.addInvoice(tenant, {
          collectionFeeMinorUnits: amount,
          discountMinorUnits: amount,
          issueDate: at,
          order,
          orderLineAmounts: [amount],
          returnDeliveryFeeMinorUnits: amount * 2,
        });
        await fixture.addPayment(tenant, {
          invoiceId,
          amountMinorUnits: amount,
          paidAt: at,
        });
        await fixture.addLeg(tenant, {
          direction: COLLECTION,
          // One event of its own type for each edge.
          events: [
            {
              at,
              type: {
                1: LaundryLogisticsEventType.FAILED,
                10: LaundryLogisticsEventType.CREATED,
                100: LaundryLogisticsEventType.COMPLETED,
                1000: LaundryLogisticsEventType.CANCELLED,
              }[amount]!,
            },
          ],
          order,
        });
        customerIds.push(customerId);
        invoiceIds.push(invoiceId);
      }
    });

    it('billing', async () => {
      const [byDate, fees, standing, discounted] = await read(
        async (m) =>
          [
            await billed.listByDate(m, DAYS, tenant.id),
            await billed.sumFeesByKind(m, DAYS, tenant.id),
            await billed.readStanding(m, DAYS, tenant.id),
            await billed.listDiscounted(m, DAYS, tenant.id),
          ] as const,
      );
      const day = (date: string, amount: number) => ({
        date,
        discountMinorUnits: amount,
        feesMinorUnits: amount * 3,
        grossMinorUnits: amount,
        invoiceCount: 1,
        netMinorUnits: amount * 3,
        subtotalMinorUnits: amount * 4,
      });
      expect(byDate).toEqual([day('2026-11-10', 10), day('2026-11-11', 100)]);
      expect(fees).toEqual({
        collectionFeeMinorUnits: 110,
        returnDeliveryFeeMinorUnits: 220,
      });
      expect(standing).toEqual({
        creditMinorUnits: 0,
        outstandingMinorUnits: 220,
        statuses: [
          {
            amountPaidMinorUnits: 110,
            invoiceCount: 2,
            netMinorUnits: 330,
            paymentStatus: InvoicePaymentStatus.PARTIALLY_PAID,
          },
        ],
      });
      expect(discounted.map((r) => r.discountMinorUnits).sort()).toEqual([
        10, 100,
      ]);
    });

    it('payments', async () => {
      const [byDate, byMethod, byInvoice] = await read(
        async (m) =>
          [
            await payments.sumByDate(m, DAYS, tenant.id),
            await payments.sumByMethod(m, DAYS, tenant.id),
            await payments.sumByInvoice(m, DAYS, tenant.id),
          ] as const,
      );
      expect(byDate).toEqual([
        { date: '2026-11-10', receivedMinorUnits: 10, refundedMinorUnits: 0 },
        { date: '2026-11-11', receivedMinorUnits: 100, refundedMinorUnits: 0 },
      ]);
      expect(byMethod).toEqual([
        {
          method: PaymentMethod.CASH,
          receivedMinorUnits: 110,
          refundedMinorUnits: 0,
        },
      ]);
      expect(byInvoice.map((r) => r.invoiceId).sort()).toEqual(
        invoiceIds.slice(1, 3).sort(),
      );
    });

    it('laundry', async () => {
      const [priced, usage, created] = await read(
        async (m) =>
          [
            await activity.listPricedByDate(m, DAYS, tenant.id),
            await activity.listLineUsage(m, DAYS, tenant.id),
            await activity.countCreatedByCustomer(m, DAYS, tenant.id),
          ] as const,
      );
      expect(priced).toEqual([
        { date: '2026-11-10', orderCount: 1, weightGrams: 10 },
        { date: '2026-11-11', orderCount: 1, weightGrams: 100 },
      ]);
      expect(usage).toEqual([
        {
          itemId: serviceId,
          itemCount: 0,
          kind: 'SERVICE',
          lineAmountMinorUnits: 110,
          name: 'Wash 100',
          orderCount: 2,
          weightGrams: 110,
        },
      ]);
      expect(byKey(created, (r) => r.customerId)).toEqual(
        customerIds
          .slice(1, 3)
          .sort()
          .map((customerId) => ({ customerId, orderCount: 1 })),
      );
    });

    it('logistics', async () => {
      const rows = await read((m) =>
        events.countByDirection(m, DAYS, tenant.id),
      );
      expect(rows.map((r) => r.type).sort()).toEqual([
        LaundryLogisticsEventType.COMPLETED,
        LaundryLogisticsEventType.CREATED,
      ]);
    });
  });

  describe('E6 exactness', () => {
    // Twice this passes the 32-bit maximum of 2,147,483,647.
    const BIG = 2_000_000_001;
    const SUM = 4_000_000_002;
    let tenant: FixtureTenant;

    beforeAll(async () => {
      tenant = await fixture.addTenant();
      const customerId = await fixture.addCustomer(tenant, 'Big');
      const serviceId = await fixture.addService(tenant, 'Wash');
      const addOnId = await fixture.addAddOn(tenant, 'Buttons');
      const at = manilaTime('2026-11-10');
      for (let i = 0; i < 2; i++) {
        const order = await fixture.addOrder(tenant, {
          customerId,
          createdAt: at,
          priced: {
            at,
            lines: [
              {
                serviceId,
                amountMinorUnits: BIG,
                description: 'Wash',
                quantity: BIG,
                unit: PricingUnit.PER_KG,
              },
              {
                addOnId,
                amountMinorUnits: 1,
                description: 'Buttons',
                quantity: BIG,
                unit: PricingUnit.PER_ITEM,
              },
            ],
          },
          weightGrams: BIG,
        });
        const invoiceId = await fixture.addInvoice(tenant, {
          issueDate: at,
          order,
          orderLineAmounts: [BIG],
        });
        const paymentId = await fixture.addPayment(tenant, {
          invoiceId,
          amountMinorUnits: BIG,
          paidAt: at,
        });
        await fixture.addPayment(tenant, {
          invoiceId,
          refundedPaymentId: paymentId,
          amountMinorUnits: BIG,
          paidAt: at,
        });
        // A second kind of invoice: fees and discount past 32 bits, unpaid;
        // and one overpaid by as much.
        await fixture.addInvoice(tenant, {
          collectionFeeMinorUnits: BIG,
          issueDate: at,
          order: await anyOrder(tenant, customerId),
        });
        await fixture.addInvoice(tenant, {
          discountMinorUnits: BIG,
          issueDate: at,
          order: await anyOrder(tenant, customerId),
          returnDeliveryFeeMinorUnits: BIG,
        });
        const overpaidId = await fixture.addInvoice(tenant, {
          issueDate: at,
          order: await anyOrder(tenant, customerId),
          orderLineAmounts: [0],
        });
        await fixture.addPayment(tenant, {
          invoiceId: overpaidId,
          amountMinorUnits: BIG,
          paidAt: at,
        });
      }
    });

    it('keeps money sums exact', async () => {
      const [byDate, fees, standing, received] = await read(
        async (m) =>
          [
            await billed.listByDate(m, NOVEMBER, tenant.id),
            await billed.sumFeesByKind(m, NOVEMBER, tenant.id),
            await billed.readStanding(m, NOVEMBER, tenant.id),
            [
              await payments.sumByDate(m, NOVEMBER, tenant.id),
              await payments.sumByMethod(m, NOVEMBER, tenant.id),
            ],
          ] as const,
      );
      expect(byDate).toEqual([
        {
          date: '2026-11-10',
          discountMinorUnits: SUM,
          feesMinorUnits: SUM * 2,
          grossMinorUnits: SUM,
          invoiceCount: 8,
          netMinorUnits: SUM * 2,
          subtotalMinorUnits: SUM * 3,
        },
      ]);
      expect(fees).toEqual({
        collectionFeeMinorUnits: SUM,
        returnDeliveryFeeMinorUnits: SUM,
      });
      expect(standing.outstandingMinorUnits).toBe(SUM);
      expect(standing.creditMinorUnits).toBe(SUM);
      expect(
        standing.statuses.find(
          (s) => s.paymentStatus === InvoicePaymentStatus.OVERPAID,
        ),
      ).toEqual({
        amountPaidMinorUnits: SUM,
        invoiceCount: 2,
        netMinorUnits: 0,
        paymentStatus: InvoicePaymentStatus.OVERPAID,
      });
      expect(
        standing.statuses.find(
          (s) => s.paymentStatus === InvoicePaymentStatus.REFUNDED,
        )?.netMinorUnits,
      ).toBe(SUM);
      for (const [row] of received) {
        expect(row).toMatchObject({
          receivedMinorUnits: SUM * 2,
          refundedMinorUnits: SUM,
        });
      }
    });

    it('keeps weight, item and line-amount sums exact', async () => {
      const [priced, usage] = await read(
        async (m) =>
          [
            await activity.listPricedByDate(m, NOVEMBER, tenant.id),
            await activity.listLineUsage(m, NOVEMBER, tenant.id),
          ] as const,
      );
      expect(priced).toEqual([
        { date: '2026-11-10', orderCount: 2, weightGrams: SUM },
      ]);
      expect(byKey(usage, (r) => r.name)).toMatchObject([
        { itemCount: SUM, lineAmountMinorUnits: 2, weightGrams: 0 },
        { itemCount: 0, lineAmountMinorUnits: SUM, weightGrams: SUM },
      ]);
    });
  });

  describe('nothing to read', () => {
    it('a range with no data gives zeros and empty lists', async () => {
      const id = neighbour.id;
      const m = dataSource.manager;
      expect(await billed.listByDate(m, EMPTY_MONTH, id)).toEqual([]);
      expect(await billed.sumFeesByKind(m, EMPTY_MONTH, id)).toEqual({
        collectionFeeMinorUnits: 0,
        returnDeliveryFeeMinorUnits: 0,
      });
      expect(await billed.readStanding(m, EMPTY_MONTH, id)).toEqual({
        creditMinorUnits: 0,
        outstandingMinorUnits: 0,
        statuses: [],
      });
      expect(await billed.listDiscounted(m, EMPTY_MONTH, id)).toEqual([]);
      expect(await payments.sumByDate(m, EMPTY_MONTH, id)).toEqual([]);
      expect(await payments.sumByMethod(m, EMPTY_MONTH, id)).toEqual([]);
      expect(await payments.sumByInvoice(m, EMPTY_MONTH, id)).toEqual([]);
      expect(await activity.listPricedByDate(m, EMPTY_MONTH, id)).toEqual([]);
      expect(await activity.listLineUsage(m, EMPTY_MONTH, id)).toEqual([]);
      expect(await activity.countCreatedByCustomer(m, EMPTY_MONTH, id)).toEqual(
        [],
      );
      expect(await events.countByDirection(m, EMPTY_MONTH, id)).toEqual([]);
    });

    it('an empty id list gives an empty result', async () => {
      const id = neighbour.id;
      const m = dataSource.manager;
      expect(await billed.customerIdsByInvoice(m, [], id)).toEqual(new Map());
      expect(await promotions.findSnapshots(m, [], id)).toEqual([]);
      expect(await names.findNames(m, [], id)).toEqual(new Map());
    });
  });
});
