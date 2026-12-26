import { ConflictException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AuditEventEntity } from '../src/platform/audit/infrastructure/persistence/audit-event.entity';
import { AddOnsService } from '../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../src/modules/catalog/domain/pricing-unit';
import { AddOnEntity } from '../src/modules/catalog/infrastructure/persistence/add-on.entity';
import { PricingRuleEntity } from '../src/modules/catalog/infrastructure/persistence/pricing-rule.entity';
import { ServiceEntity } from '../src/modules/catalog/infrastructure/persistence/service.entity';
import { CustomersService } from '../src/modules/customers/application/services/customers.service';
import { CustomerEntity } from '../src/modules/customers/infrastructure/persistence/customer.entity';
import { PropertyEntity } from '../src/modules/customers/infrastructure/persistence/property.entity';
import { BookingEntity } from '../src/modules/bookings/infrastructure/persistence/booking.entity';
import { TeamEntity } from '../src/modules/cleaners/infrastructure/persistence/team.entity';
import { CleanerEntity } from '../src/modules/cleaners/infrastructure/persistence/cleaner.entity';
import { LaundryOrdersService } from '../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../src/modules/laundry/domain/laundry-intake-method';
import { Role } from '../src/platform/auth/domain/role';
import { LaundryOrderStatusTransitionPolicy } from '../src/modules/laundry/domain/laundry-order-status-transition-policy';
import { LaundryOrderEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order.entity';
import { LaundryOrderLineEntity } from '../src/modules/laundry/infrastructure/persistence/laundry-order-line.entity';
import { InvoicesService } from '../src/modules/billing/application/services/invoices.service';
import { InvoicePaymentWriter } from '../src/modules/billing/application/services/invoice-payment-writer';
import { InvoiceVoidWriter } from '../src/modules/billing/application/services/invoice-void-writer';
import { InvoicePaymentTerms } from '../src/modules/billing/domain/invoice-payment-terms';
import { InvoiceEntity } from '../src/modules/billing/infrastructure/persistence/invoice.entity';
import { InvoiceLineEntity } from '../src/modules/billing/infrastructure/persistence/invoice-line.entity';
import { PaymentEntity } from '../src/modules/payments/infrastructure/persistence/payment.entity';
import { LaundryLogisticsReader } from '../src/modules/logistics/application/services/laundry-logistics-reader';
import { LaundryLogisticsLegWriter } from '../src/modules/logistics/application/services/laundry-logistics-leg-writer';
import { PropertiesService } from '../src/modules/customers/application/services/properties.service';
import { AdminsService } from '../src/modules/admins/application/services/admins.service';
import { LaundryLogisticsEventEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../src/modules/logistics/infrastructure/persistence/laundry-logistics.entity';
import { AppliedDiscountReader } from '../src/modules/promotions/application/services/applied-discount-reader';
import { AppliedPromotionEntity } from '../src/modules/promotions/infrastructure/persistence/applied-promotion.entity';
import { TenantEntity } from '../src/modules/admins/infrastructure/persistence/tenant.entity';
import { BOOTSTRAP_TENANT_ID } from '../src/platform/database/bootstrap-tenant';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import { uniqueEmail } from './helpers/unique-email';
import { e2eConnectionOptions } from './support/e2e-connection';

// This whole file runs under `acquireBillingDbTestLock` and truncates
// `customer_entity` (among others) in its own `beforeEach` — no other spec
// file's rows can be present, so every fixture here is safely attached to
// the bootstrap tenant (the one tenant row every migrated database is
// guaranteed to have) without colliding across runs or files.
const TENANT_ID = BOOTSTRAP_TENANT_ID;

const ENTITIES = [
  InvoiceEntity,
  InvoiceLineEntity,
  LaundryOrderEntity,
  LaundryOrderLineEntity,
  CustomerEntity,
  PropertyEntity,
  BookingEntity,
  ServiceEntity,
  AddOnEntity,
  PricingRuleEntity,
  TeamEntity,
  CleanerEntity,
  AuditEventEntity,
  TenantEntity, // CustomerEntity#tenant / PropertyEntity#tenant (#82)
  PaymentEntity, // InvoiceEntity#payments (#39 decision m)
  // `LaundryLogisticsReader.listFeesForInvoicing` (#42 plan decision y)
  LaundryLogisticsEntity,
  LaundryLogisticsEventEntity,
  // `AppliedDiscountReader.findForInvoicing` (#40 plan P4)
  AppliedPromotionEntity,
];

const makeDataSource = () =>
  new DataSource({
    ...e2eConnectionOptions(),
    entities: ENTITIES,
  });

const TRUNCATE =
  'TRUNCATE TABLE "invoice_line_entity", "invoice_entity", "laundry_logistics_event_entity", "laundry_logistics_entity", "laundry_order_line_entity", "laundry_order_entity", "booking_entity", "pricing_rule_entity", "add_on_entity", "service_entity", "customer_entity", "property_entity", "team_entity", "audit_event_entity" CASCADE';

interface AuditLoggerMock {
  log: jest.Mock;
}

// `LaundryOrdersService`'s two logistics core dependencies (#42 Task 9;
// plan decisions q, r), built from the test `DataSource`.
function buildLogisticsCore(
  ds: DataSource,
  auditLogger: AuditLoggerMock,
): [LaundryLogisticsLegWriter, LaundryLogisticsReader] {
  return [
    new LaundryLogisticsLegWriter(
      new PropertiesService(
        ds,
        ds.getRepository(PropertyEntity),
        ds.getRepository(CustomerEntity),
        auditLogger,
      ),
      new AdminsService(ds, auditLogger),
      auditLogger,
    ),
    new LaundryLogisticsReader(
      ds.getRepository(LaundryLogisticsEntity),
      ds.getRepository(LaundryLogisticsEventEntity),
    ),
  ];
}

function buildInvoicesService(
  ds: DataSource,
  auditLogger: AuditLoggerMock,
): InvoicesService {
  const customers = new CustomersService(
    ds,
    ds.getRepository(CustomerEntity),
    auditLogger,
  );
  const services = new ServicesService(
    ds,
    ds.getRepository(ServiceEntity),
    auditLogger,
  );
  const addOns = new AddOnsService(
    ds,
    ds.getRepository(AddOnEntity),
    auditLogger,
  );
  const pricing = new PricingRulesService(
    ds,
    ds.getRepository(PricingRuleEntity),
    ds.getRepository(ServiceEntity),
    auditLogger,
  );
  const laundry = new LaundryOrdersService(
    ds,
    ds.getRepository(LaundryOrderEntity),
    new LaundryOrderStatusTransitionPolicy(),
    customers,
    pricing,
    services,
    addOns,
    auditLogger,
    ...buildLogisticsCore(ds, auditLogger),
  );
  // Constructed directly (the #222 M5 blocker 2 precedent): generation
  // reads the order's logistics fees under the order lock (#42 decision y).
  const logistics = new LaundryLogisticsReader(
    ds.getRepository(LaundryLogisticsEntity),
    ds.getRepository(LaundryLogisticsEventEntity),
  );
  return new InvoicesService(
    ds,
    ds.getRepository(InvoiceEntity),
    laundry,
    logistics,
    new AppliedDiscountReader(),
    services,
    addOns,
    auditLogger,
    new InvoicePaymentWriter(),
    new InvoiceVoidWriter(),
  );
}

describe('InvoicesService (real Postgres) — concurrent generation', () => {
  let dsA: DataSource;
  let dsB: DataSource;
  let dbLock: BillingDbTestLock;
  let auditA: AuditLoggerMock;
  let auditB: AuditLoggerMock;

  beforeAll(async () => {
    dsA = makeDataSource();
    dsB = makeDataSource();
    await dsA.initialize();
    await dsB.initialize();
    dbLock = await acquireBillingDbTestLock(dsA);
  });

  afterAll(async () => {
    await dbLock.release();
    await dsA.destroy();
    await dsB.destroy();
  });

  beforeEach(async () => {
    await dsA.query(TRUNCATE);
    auditA = { log: jest.fn().mockResolvedValue(undefined) };
    auditB = { log: jest.fn().mockResolvedValue(undefined) };
  });

  async function pricedOrderId(ds: DataSource): Promise<string> {
    const audit: AuditLoggerMock = {
      log: jest.fn().mockResolvedValue(undefined),
    };
    const customers = new CustomersService(
      ds,
      ds.getRepository(CustomerEntity),
      audit,
    );
    const services = new ServicesService(
      ds,
      ds.getRepository(ServiceEntity),
      audit,
    );
    const pricing = new PricingRulesService(
      ds,
      ds.getRepository(PricingRuleEntity),
      ds.getRepository(ServiceEntity),
      audit,
    );
    const laundry = new LaundryOrdersService(
      ds,
      ds.getRepository(LaundryOrderEntity),
      new LaundryOrderStatusTransitionPolicy(),
      customers,
      pricing,
      services,
      new AddOnsService(ds, ds.getRepository(AddOnEntity), audit),
      audit,
      ...buildLogisticsCore(ds, audit),
    );

    const stamp = `${Date.now()}-${Math.random()}`;
    const customer = await customers.create({
      actorId: 'a',
      tenantId: TENANT_ID,
      email: uniqueEmail('race'),
      fullName: 'Race Jane',
      phone: '555-0',
    });
    const service = await services.createService({
      actorId: 'a',
      tenantId: TENANT_ID,
      durationMinutes: 1,
      name: `Race Svc ${stamp}`,
    });
    await pricing.createPricingRule({
      actorId: 'a',
      serviceId: service.id,
      tenantId: TENANT_ID,
      priceMinorUnits: 1000,
      unit: PricingUnit.PER_KG,
    });
    const order = await laundry.receive({
      actorId: 'a',
      customerId: customer.id,
      tenantId: TENANT_ID,
      actorRole: Role.TENANT_OWNER,
      fulfillmentType: LaundryFulfillmentType.PICKUP,
      intakeMethod: LaundryIntakeMethod.DROP_OFF,
    });
    await laundry.weigh({
      actorId: 'a',
      orderId: order.id,
      tenantId: TENANT_ID,
      weightGrams: 2000,
    });
    await laundry.price({
      actorId: 'a',
      baseServiceId: service.id,
      orderId: order.id,
      tenantId: TENANT_ID,
      addOns: [],
    });
    return order.id;
  }

  // The tenant's counter persists across tests (`TRUNCATE` does not, and must
  // not, include `invoice_number_counter`), so assertions are relative to
  // its value before each race (#87 slice decision 9, F1).
  async function counterValue(): Promise<number> {
    const rows: { lastValue: string }[] = await dsA.query(
      `SELECT "lastValue" FROM "invoice_number_counter" WHERE "tenantId" = $1`,
      [TENANT_ID],
    );
    return rows.length === 0 ? 0 : Number(rows[0].lastValue);
  }

  const suffix = (invoiceNumber: string): number =>
    Number(invoiceNumber.split('-')[2]);

  it('two concurrent generateFromOrder calls: exactly one invoice, one conflict, no orphan rows', async () => {
    const orderId = await pricedOrderId(dsA);
    const before = await counterValue();
    const a = buildInvoicesService(dsA, auditA);
    const b = buildInvoicesService(dsB, auditB);

    const cmd = {
      laundryOrderId: orderId,
      paymentTerms: InvoicePaymentTerms.PAY_NOW,
      tenantId: TENANT_ID,
    };
    const [ra, rb] = await Promise.allSettled([
      a.generateFromOrder({ ...cmd, actorId: 'actor-a' }),
      b.generateFromOrder({ ...cmd, actorId: 'actor-b' }),
    ]);

    const outcomes = [ra, rb];
    const fulfilled = outcomes.filter((r) => r.status === 'fulfilled');
    const rejected = outcomes.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(ConflictException);

    const invoices = await dsA.getRepository(InvoiceEntity).find();
    expect(invoices).toHaveLength(1);
    expect(invoices[0].invoiceNumber).toMatch(/^INV-\d{4}-\d{6,}$/);
    expect(invoices[0].tenantId).toBe(TENANT_ID);

    // Net +1: the loser either conflicted before allocating, or its
    // increment rolled back with its transaction (slice decision 9).
    const after = await counterValue();
    expect(after).toBe(before + 1);
    expect(suffix(invoices[0].invoiceNumber)).toBe(after);

    // no orphan lines from the failed attempt: every line belongs to the
    // one surviving invoice (the loser rolls back before inserting lines)
    const lines = await dsA.getRepository(InvoiceLineEntity).find();
    expect(lines.every((l) => l.invoiceId === invoices[0].id)).toBe(true);

    // exactly one `invoice.generated` across both connections' audit
    // loggers — the loser throws at the unique-constraint insert, before
    // ever reaching the audit call
    const genCalls = [
      ...(auditA.log.mock.calls as Array<[{ action: string }]>),
      ...(auditB.log.mock.calls as Array<[{ action: string }]>),
    ].filter(([e]) => e.action === 'invoice.generated');
    expect(genCalls).toHaveLength(1);

    // the losing attempt's counter increment rolled back with its
    // transaction, so numbering stays gapless (slice decision 9)
  });

  it('five concurrent generateFromOrder calls on distinct orders get contiguous distinct numbers', async () => {
    const orderIds: string[] = [];
    for (let index = 0; index < 5; index += 1) {
      orderIds.push(await pricedOrderId(dsA));
    }
    const before = await counterValue();
    const a = buildInvoicesService(dsA, auditA);
    const b = buildInvoicesService(dsB, auditB);

    const results = await Promise.all(
      orderIds.map((laundryOrderId, index) =>
        (index % 2 === 0 ? a : b).generateFromOrder({
          actorId: `actor-${index}`,
          laundryOrderId,
          tenantId: TENANT_ID,
          paymentTerms: InvoicePaymentTerms.PAY_NOW,
        }),
      ),
    );

    expect(
      results.map((inv) => suffix(inv.invoiceNumber)).sort((x, y) => x - y),
    ).toEqual([before + 1, before + 2, before + 3, before + 4, before + 5]);
    expect(await counterValue()).toBe(before + 5);
  });
});
