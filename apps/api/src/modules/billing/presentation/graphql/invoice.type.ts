import { SortDirection } from '@ptc-org/nestjs-query-core';
import {
  Authorize,
  FilterableField,
  FilterableRelation,
  IDField,
  OffsetConnection,
  PagingStrategies,
  QueryOptions,
} from '@ptc-org/nestjs-query-graphql';
import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import {
  PLATFORM_PAGE_DEFAULT,
  PLATFORM_PAGE_MAX,
} from '../../../../platform/graphql/paging';
import { tenantReadAuthorizer } from '../../../../platform/auth/authorization/tenant-read.authorizer';
import { Role } from '../../../../platform/auth/domain/role';
import { CustomerType } from '../../../customers/presentation/graphql/customer.type';
import { LaundryOrderType } from '../../../laundry/presentation/graphql/laundry-order.type';
import { PaymentObjectType } from '../../../payments/presentation/graphql/payment.type';
import { InvoicePaymentStatus } from '../../domain/invoice-payment-status';
import { InvoicePaymentTerms } from '../../domain/invoice-payment-terms';
import { InvoiceLineType } from './invoice-line.type';

registerEnumType(InvoicePaymentStatus, { name: 'InvoicePaymentStatus' });
registerEnumType(InvoicePaymentTerms, { name: 'InvoicePaymentTerms' });

// All six roles read invoices, matching every other module.
export const VIEW_ROLES = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.SCHEDULER,
  Role.CUSTOMER_SUPPORT,
  Role.FINANCE,
  Role.ANALYST,
];

// No relation-level guards or `@Roles()`: a relation field is authorized
// by the root operation that reaches it, and its target's authorizer
// re-applies the tenant predicate (multi-tenant RFC §4.2 relation-field
// rules, #106).
const relationReadOpts = {
  remove: { enabled: false },
  update: { enabled: false },
};

// The billing document (spec §4.2, §4.7). Its commercial fields are frozen
// at generation; `amountPaidMinorUnits` / `paymentStatus` are the #39
// mutation surface. `amountDueMinorUnits` is a computed `@ResolveField` on
// `InvoiceResolver` (`total - amountPaid`) — never a stored column.
//
// Security invariant (#87 multi-tenant spec §4.5; slice decision 5): every
// nestjs-query read of this type — the root `invoices` list/count and its
// relation filters — is ANDed with the principal's tenant. `customer` /
// `laundryOrder` relation filters can then only match same-tenant rows:
// every visible invoice's `customerId` / `laundryOrderId` is bound to its
// tenant by the composite FKs (#82 I1; slice decision 4). `tenantId` is
// deliberately not a GraphQL field. `invoice(id)` is a custom query scoped
// in `InvoicesService.getInvoice`.
@Authorize(tenantReadAuthorizer<InvoiceType>())
@ObjectType('Invoice')
@QueryOptions({
  defaultResultSize: PLATFORM_PAGE_DEFAULT,
  defaultSort: [
    { direction: SortDirection.DESC, field: 'issueDate' },
    { direction: SortDirection.DESC, field: 'createdAt' },
    { direction: SortDirection.ASC, field: 'id' },
  ],
  enableTotalCount: true,
  maxResultsSize: PLATFORM_PAGE_MAX,
  pagingStrategy: PagingStrategies.OFFSET,
})
@FilterableRelation('customer', () => CustomerType, {
  nullable: false,
  ...relationReadOpts,
})
@FilterableRelation('laundryOrder', () => LaundryOrderType, {
  nullable: false,
  ...relationReadOpts,
})
// Lines by `kind` (ORDER_LINE, COLLECTION_FEE, RETURN_DELIVERY_FEE — the
// enum's declaration order in Postgres), then `createdAt`, `id`
// (Amendment #42 to #38, §11.1 item 8). A client sort replaces it.
@OffsetConnection('lines', () => InvoiceLineType, {
  defaultResultSize: PLATFORM_PAGE_DEFAULT,
  defaultSort: [
    { direction: SortDirection.ASC, field: 'kind' },
    { direction: SortDirection.ASC, field: 'createdAt' },
    { direction: SortDirection.ASC, field: 'id' },
  ],
  enableTotalCount: false,
  maxResultsSize: PLATFORM_PAGE_MAX,
  nullable: false,
  relationName: 'lines',
  remove: { enabled: false },
  update: { enabled: false },
})
// #39 spec §4.7: the invoice's payments and refunds, oldest first; `id`
// makes the order total. Authorized by the root operation that reaches it;
// `PaymentObjectType`'s tenant-read authorizer re-applies the tenant
// predicate (decision l: no `auth` override here).
@OffsetConnection('payments', () => PaymentObjectType, {
  defaultResultSize: PLATFORM_PAGE_DEFAULT,
  defaultSort: [
    { direction: SortDirection.ASC, field: 'paidAt' },
    { direction: SortDirection.ASC, field: 'createdAt' },
    { direction: SortDirection.ASC, field: 'id' },
  ],
  enableTotalCount: false,
  maxResultsSize: PLATFORM_PAGE_MAX,
  nullable: false,
  relationName: 'payments',
  remove: { enabled: false },
  update: { enabled: false },
})
export class InvoiceType {
  @IDField(() => ID)
  id!: string;

  @FilterableField()
  invoiceNumber!: string;

  @FilterableField(() => ID)
  laundryOrderId!: string;

  @FilterableField(() => ID)
  customerId!: string;

  @Field(() => Int)
  subtotalMinorUnits!: number;

  @Field(() => Int)
  discountMinorUnits!: number;

  // Promotions (#40; Laundry Promotions spec §4.8, §4.9): the applied
  // promotion's snapshot name, and its code when present, and a soft
  // pointer to the applied promotion. Both null when there is no discount.
  // Plain scalars: no relation is added to `Invoice`.
  @Field(() => String, { nullable: true })
  discountDescription!: string | null;

  @Field(() => ID, { nullable: true })
  appliedPromotionId!: string | null;

  @Field(() => Int)
  totalMinorUnits!: number;

  @Field(() => Int)
  amountPaidMinorUnits!: number;

  @FilterableField(() => InvoicePaymentStatus)
  paymentStatus!: InvoicePaymentStatus;

  @Field(() => InvoicePaymentTerms)
  paymentTerms!: InvoicePaymentTerms;

  @FilterableField()
  issueDate!: Date;

  @Field(() => Date, { nullable: true })
  dueDate!: Date | null;

  // Voiding (Invoice Voiding spec §4.2, §4.7): readable by the six view
  // roles; written only by `voidInvoice` / generation, never by input.
  @Field(() => Date, { nullable: true })
  voidedAt!: Date | null;

  @Field(() => ID, { nullable: true })
  voidedByStaffId!: string | null;

  @Field(() => String, { nullable: true })
  voidReason!: string | null;

  @Field(() => ID, { nullable: true })
  replacesInvoiceId!: string | null;

  @FilterableField()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
