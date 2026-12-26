import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AddOnsService } from '../../src/modules/catalog/application/services/add-ons.service';
import { PricingRulesService } from '../../src/modules/catalog/application/services/pricing-rules.service';
import { ServicesService } from '../../src/modules/catalog/application/services/services.service';
import { PricingUnit } from '../../src/modules/catalog/domain/pricing-unit';
import { CustomerEntity } from '../../src/modules/customers/infrastructure/persistence/customer.entity';
import { LaundryOrdersService } from '../../src/modules/laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../../src/modules/laundry/domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../src/modules/laundry/domain/laundry-intake-method';
import { Role } from '../../src/platform/auth/domain/role';
import {
  createTestTenant,
  SeededAdmin,
  seedTenantAdmin,
} from './seed-tenant-admin';
import { uniqueEmail } from './unique-email';

// Shared set-up for the #40 promotion e2e suites over HTTP GraphQL (plan
// Task 9: E1–E7, A1, A2). One test tenant with a signed-in admin per tenant
// role, a priced catalog and two customers. Every order `pricedOrder`
// makes totals `PROMOTION_ORDER_TOTAL` (base PER_ITEM 3 x 500 + FLAT add-on
// 200) at 3,000 g on `serviceId`. The caller removes the tenant with
// `removeTestTenants`.
export const PROMOTION_ORDER_TOTAL = 1700;
export const PROMOTION_ORDER_WEIGHT_GRAMS = 3000;
export const LONG_AGO = '2020-01-01T00:00:00.000Z';

export type TenantRole = Exclude<Role, Role.SUPER_ADMIN>;

export const TENANT_ROLES: readonly TenantRole[] = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.CUSTOMER_SUPPORT,
  Role.FINANCE,
  Role.ANALYST,
];

export interface PromotionTenant {
  admins: Readonly<Record<TenantRole, SeededAdmin>>;
  addOnId: string;
  cookies: Readonly<Record<TenantRole, string>>;
  customerId: string;
  otherCustomerId: string;
  otherServiceId: string;
  owner: SeededAdmin;
  serviceId: string;
  tenantId: string;
}

export interface GqlError {
  extensions?: {
    code?: string;
    status?: number;
    originalError?: {
      message?: unknown;
      reason?: string;
      statusCode?: number;
    };
  };
  message: string;
}

export async function login(
  app: INestApplication<App>,
  admin: SeededAdmin,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/graphql')
    .send({
      query: `mutation L($i: LoginInput!) { login(loginInput: $i) { success } }`,
      variables: { i: { email: admin.email, password: admin.password } },
    });
  const header = response.headers['set-cookie'] as unknown as
    string[] | undefined;
  if (!header?.length) {
    throw new Error('Expected a Set-Cookie header on the login response');
  }
  return header[0].split(';')[0];
}

export function gql(
  app: INestApplication<App>,
  cookie: string | null,
  query: string,
  variables: Record<string, unknown> = {},
): Promise<request.Response> {
  const pending = request(app.getHttpServer()).post('/graphql');
  if (cookie !== null) pending.set('Cookie', cookie);
  return pending.send({ query, variables });
}

// The single error of a refused call.
export function errorOf(response: request.Response): GqlError {
  const errors = response.body.errors as GqlError[] | undefined;
  if (!errors || errors.length !== 1) {
    throw new Error(
      `Expected exactly one error, got ${JSON.stringify(response.body)}`,
    );
  }
  return errors[0];
}

// A successful call's data.
export function dataOf<T = Record<string, unknown>>(
  response: request.Response,
): T {
  if (response.body.errors !== undefined) {
    throw new Error(`Unexpected errors: ${JSON.stringify(response.body)}`);
  }
  return response.body.data as T;
}

export async function setUpPromotionTenant(
  app: INestApplication<App>,
  dataSource: DataSource,
  label: string,
): Promise<PromotionTenant> {
  const tenantId = await createTestTenant(dataSource);
  const admins = {} as Record<TenantRole, SeededAdmin>;
  const cookies = {} as Record<TenantRole, string>;
  for (const role of TENANT_ROLES) {
    admins[role] = await seedTenantAdmin(dataSource, role, tenantId);
    cookies[role] = await login(app, admins[role]);
  }
  const owner = admins[Role.TENANT_OWNER];

  const services = app.get(ServicesService);
  const serviceId = (
    await services.createService({
      actorId: owner.id,
      tenantId,
      durationMinutes: 1,
      name: `Promo Press ${label}`,
    })
  ).id;
  const otherServiceId = (
    await services.createService({
      actorId: owner.id,
      tenantId,
      durationMinutes: 1,
      name: `Promo Other ${label}`,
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
  const addOnId = (
    await app.get(AddOnsService).createAddOn({
      actorId: owner.id,
      tenantId,
      name: `Promo Fold ${label}`,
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
  const customer = async (name: string): Promise<string> =>
    (
      await customers.save(
        customers.create({
          tenantId,
          email: uniqueEmail('promotions'),
          fullName: `${name} ${label}`,
          notes: null,
          phone: '555-0400',
        }),
      )
    ).id;

  const customerId = await customer('Promo Customer');
  const otherCustomerId = await customer('Promo Other Customer');
  return {
    addOnId,
    customerId,
    otherCustomerId,
    otherServiceId,
    serviceId,
    tenantId,
    admins,
    cookies,
    owner,
  };
}

// A PRICED order of `PROMOTION_ORDER_TOTAL` (no fee), with no promotion and
// no invoice: changeable (spec §3).
export async function pricedOrder(
  app: INestApplication<App>,
  tenant: PromotionTenant,
  customerId: string = tenant.customerId,
): Promise<string> {
  const laundryOrders = app.get(LaundryOrdersService);
  const order = await laundryOrders.receive({
    actorId: tenant.owner.id,
    customerId,
    tenantId: tenant.tenantId,
    actorRole: Role.TENANT_OWNER,
    fulfillmentType: LaundryFulfillmentType.PICKUP,
    intakeMethod: LaundryIntakeMethod.DROP_OFF,
  });
  await laundryOrders.weigh({
    actorId: tenant.owner.id,
    orderId: order.id,
    tenantId: tenant.tenantId,
    weightGrams: PROMOTION_ORDER_WEIGHT_GRAMS,
  });
  await laundryOrders.price({
    actorId: tenant.owner.id,
    baseServiceId: tenant.serviceId,
    orderId: order.id,
    tenantId: tenant.tenantId,
    addOns: [{ addOnId: tenant.addOnId }],
    baseQuantity: 3,
  });
  return order.id;
}

// GraphQL documents shared by the promotion suites.
export const PROMOTION_FIELDS = `id name code discountType discountValue startsAt endsAt status
  minOrderAmountMinorUnits minWeightGrams serviceId usageLimit perCustomerLimit
  redemptionCount derivedState createdAt updatedAt`;
export const APPLIED_FIELDS = `id laundryOrderId promotionId name code discountType discountValue
  discountBaseMinorUnits discountMinorUnits appliedAt removedAt`;

export const CREATE_PROMOTION = `mutation($i: CreatePromotionInput!){ createPromotion(input:$i){ ${PROMOTION_FIELDS} } }`;
export const UPDATE_PROMOTION = `mutation($id: ID!, $i: UpdatePromotionInput!){ updatePromotion(id:$id, input:$i){ ${PROMOTION_FIELDS} } }`;
export const DEACTIVATE_PROMOTION = `mutation($id: ID!){ deactivatePromotion(id:$id){ ${PROMOTION_FIELDS} } }`;
export const REACTIVATE_PROMOTION = `mutation($id: ID!){ reactivatePromotion(id:$id){ ${PROMOTION_FIELDS} } }`;
export const PROMOTION = `query($id: ID!){ promotion(id:$id){ ${PROMOTION_FIELDS} } }`;
export const PROMOTIONS = `query($f: PromotionFilter, $p: OffsetPaging, $s: [PromotionSort!]){ promotions(filter:$f, paging:$p, sorting:$s){ totalCount nodes { ${PROMOTION_FIELDS} } } }`;
export const APPLY_PROMOTION = `mutation($i: ApplyPromotionToLaundryOrderInput!){ applyPromotionToLaundryOrder(input:$i){ ${APPLIED_FIELDS} } }`;
export const REMOVE_PROMOTION = `mutation($id: ID!){ removePromotionFromLaundryOrder(laundryOrderId:$id){ ${APPLIED_FIELDS} } }`;
export const APPLIED_PROMOTION = `query($id: ID!){ laundryOrderAppliedPromotion(laundryOrderId:$id){ ${APPLIED_FIELDS} } }`;
export const SELECTABLE_PROMOTIONS = `query($id: ID!){ selectablePromotionsForLaundryOrder(laundryOrderId:$id){ ${PROMOTION_FIELDS} } }`;
