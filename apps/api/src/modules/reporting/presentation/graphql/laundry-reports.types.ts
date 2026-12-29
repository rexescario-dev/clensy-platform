import {
  Field,
  Float,
  ID,
  Int,
  ObjectType,
  registerEnumType,
} from '@nestjs/graphql';
import {
  FilterableField,
  PagingStrategies,
  QueryArgsType,
  type StaticConnectionType,
} from '@ptc-org/nestjs-query-graphql';
import {
  PLATFORM_PAGE_DEFAULT,
  PLATFORM_PAGE_MAX,
} from '../../../../platform/graphql/paging';
import { InvoicePaymentStatus } from '../../../billing/domain/invoice-payment-status';
import { LaundryLogisticsDirection } from '../../../logistics/domain/laundry-logistics-direction';
import { PaymentMethod } from '../../../payments/domain/payment-method';
import { LaundryCustomerRankingOrder } from '../../domain/customer-ranking';
import { LaundryReportGranularity } from '../../domain/report-buckets';

// The GraphQL shapes of the laundry reports (spec §4.3–§4.9). Money and
// weight are `Float` because a sum can pass GraphQL's 32-bit `Int`; they are
// always whole numbers of minor units or grams, exact up to
// MAX_SAFE_INTEGER. `tenantId` is deliberately in none of them.
//
// Each list's row type has one `@FilterableField`, because nestjs-query
// cannot build a connection without one. No query exposes a filter.
registerEnumType(LaundryCustomerRankingOrder, {
  name: 'LaundryCustomerRankingOrder',
});
registerEnumType(LaundryReportGranularity, {
  name: 'LaundryReportGranularity',
});

// `PaymentMethod`, `InvoicePaymentStatus` and `LaundryLogisticsDirection`
// are registered by the modules that own them.

@ObjectType('LaundryCustomerActivity')
export class LaundryCustomerActivityType {
  @Field(() => Int)
  createdOrderCount!: number;

  @Field(() => Int, {
    description: 'Customers with at least one received payment',
  })
  customersWhoPaidCount!: number;

  @Field(() => Int, {
    description: 'Customers with at least one created order',
  })
  customersWithOrdersCount!: number;
}

@ObjectType('LaundryCustomerRankingRow')
export class LaundryCustomerRankingRowType {
  @FilterableField(() => ID)
  customerId!: string;

  @Field({ description: 'The current name' })
  customerName!: string;

  @Field(() => Float, {
    description: 'Received minus refunded; can be negative',
  })
  keptMinorUnits!: number;

  @Field(() => Int)
  orderCount!: number;

  @Field(() => Float)
  receivedMinorUnits!: number;

  @Field(() => Float)
  refundedMinorUnits!: number;
}

@ObjectType('LaundryDeliveryDirectionFigures')
export class LaundryDeliveryDirectionFiguresType {
  @Field(() => Int)
  cancelledCount!: number;

  @Field(() => Int)
  completedCount!: number;

  @Field(() => LaundryLogisticsDirection)
  direction!: LaundryLogisticsDirection;

  @Field(() => Int)
  failedCount!: number;

  @Field(() => Float)
  feesBilledMinorUnits!: number;

  @Field(() => Int)
  requestedCount!: number;
}

@ObjectType('LaundryDeliveryReport')
export class LaundryDeliveryReportType {
  @Field(() => [LaundryDeliveryDirectionFiguresType], {
    description: 'Both directions, collection first',
  })
  directions!: LaundryDeliveryDirectionFiguresType[];
}

@ObjectType('LaundryPaymentMethodFigures')
export class LaundryPaymentMethodFiguresType {
  @Field(() => Float)
  keptMinorUnits!: number;

  @Field(() => PaymentMethod)
  method!: PaymentMethod;

  @Field(() => Float)
  receivedMinorUnits!: number;

  @Field(() => Float)
  refundedMinorUnits!: number;
}

@ObjectType('LaundryPaymentReport')
export class LaundryPaymentReportType {
  @Field(() => Float)
  keptMinorUnits!: number;

  @Field(() => [LaundryPaymentMethodFiguresType], {
    description: 'Every method, used or not',
  })
  methods!: LaundryPaymentMethodFiguresType[];

  @Field(() => Float)
  receivedMinorUnits!: number;

  @Field(() => Float)
  refundedMinorUnits!: number;
}

// The totals of the range, and what each bucket repeats.
@ObjectType('LaundryPeriodFigures')
export class LaundryPeriodFiguresType {
  @Field(() => Float)
  discountMinorUnits!: number;

  @Field(() => Float)
  feesMinorUnits!: number;

  @Field(() => Float)
  grossMinorUnits!: number;

  @Field(() => Int)
  invoiceCount!: number;

  @Field(() => Float)
  keptMinorUnits!: number;

  @Field(() => Float, {
    description: 'Billed: the subtotal minus the discount',
  })
  netMinorUnits!: number;

  @Field(() => Int, { description: 'Processed orders' })
  orderCount!: number;

  @Field(() => Float)
  receivedMinorUnits!: number;

  @Field(() => Float)
  refundedMinorUnits!: number;

  @Field(() => Float)
  subtotalMinorUnits!: number;

  @Field(() => Float)
  weightGrams!: number;
}

@ObjectType('LaundryPeriodBucket')
export class LaundryPeriodBucketType extends LaundryPeriodFiguresType {
  @Field({ description: 'The last date, as YYYY-MM-DD in Asia/Manila' })
  endDate!: string;

  @Field({ description: 'The first date, as YYYY-MM-DD in Asia/Manila' })
  startDate!: string;
}

@ObjectType('LaundryPeriodSummary')
export class LaundryPeriodSummaryType {
  @Field(() => [LaundryPeriodBucketType], {
    description: 'Every bucket of the range, oldest first, empty ones included',
  })
  buckets!: LaundryPeriodBucketType[];

  @Field(() => LaundryPeriodFiguresType)
  totals!: LaundryPeriodFiguresType;
}

@ObjectType('LaundryPromotionUsageRow')
export class LaundryPromotionUsageRowType {
  @FilterableField(() => ID)
  promotionId!: string;

  @Field(() => String, { nullable: true })
  code!: string | null;

  @Field(() => Int)
  customerCount!: number;

  @Field(() => Float)
  discountMinorUnits!: number;

  @Field(() => Int)
  invoiceCount!: number;

  @Field({ description: 'The name when it was last applied' })
  name!: string;
}

@ObjectType('LaundryReceivablesStatusFigures')
export class LaundryReceivablesStatusFiguresType {
  @Field(() => Float, {
    description: 'Paid to date, whenever the money moved',
  })
  amountPaidMinorUnits!: number;

  @Field(() => Int)
  invoiceCount!: number;

  @Field(() => Float)
  netMinorUnits!: number;

  @Field(() => InvoicePaymentStatus)
  paymentStatus!: InvoicePaymentStatus;
}

@ObjectType('LaundryReceivablesReport')
export class LaundryReceivablesReportType {
  @Field(() => Float, {
    description: 'Overpaid amounts; never netted against outstanding',
  })
  creditMinorUnits!: number;

  @Field(() => Float)
  outstandingMinorUnits!: number;

  @Field(() => [LaundryReceivablesStatusFiguresType], {
    description: 'Every payment status but VOID, used or not',
  })
  statuses!: LaundryReceivablesStatusFiguresType[];
}

@ObjectType('LaundryServiceUsageRow')
export class LaundryServiceUsageRowType {
  @FilterableField(() => ID)
  itemId!: string;

  @Field(() => Int, { description: 'The quantity of its PER_ITEM lines' })
  itemCount!: number;

  @Field(() => String, { description: 'SERVICE or ADD_ON' })
  kind!: 'ADD_ON' | 'SERVICE';

  @Field(() => Float, { description: 'Before fees and discount' })
  lineAmountMinorUnits!: number;

  @Field({ description: 'The name when it was last priced in the range' })
  name!: string;

  @Field(() => Int)
  orderCount!: number;

  @Field(() => Float, { description: 'The grams of its PER_KG lines' })
  weightGrams!: number;
}

// The library's root offset connection, with the platform's paging policy
// and without its `filter` and `sorting` (paginated-collections RFC §12,
// Exception 1).
const REPORT_LIST_OPTIONS = {
  defaultResultSize: PLATFORM_PAGE_DEFAULT,
  disableFilter: true,
  disableSort: true,
  enableTotalCount: true,
  maxResultsSize: PLATFORM_PAGE_MAX,
  pagingStrategy: PagingStrategies.OFFSET,
} as const;

// What each `ConnectionType` below is.
export type ReportConnectionClass<Row> = StaticConnectionType<
  Row,
  PagingStrategies.OFFSET
>;

export const LaundryCustomerRankingQueryArgs = QueryArgsType(
  LaundryCustomerRankingRowType,
  {
    ...REPORT_LIST_OPTIONS,
    connectionName: 'LaundryCustomerRankingConnection',
  },
);

export const LaundryPromotionUsageQueryArgs = QueryArgsType(
  LaundryPromotionUsageRowType,
  { ...REPORT_LIST_OPTIONS, connectionName: 'LaundryPromotionUsageConnection' },
);

export const LaundryServiceUsageQueryArgs = QueryArgsType(
  LaundryServiceUsageRowType,
  { ...REPORT_LIST_OPTIONS, connectionName: 'LaundryServiceUsageConnection' },
);
