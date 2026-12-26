import { SortDirection } from '@ptc-org/nestjs-query-core';
import {
  Authorize,
  FilterableField,
  IDField,
  PagingStrategies,
  QueryOptions,
} from '@ptc-org/nestjs-query-graphql';
import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { tenantReadAuthorizer } from '../../../../platform/auth/authorization/tenant-read.authorizer';
import {
  PLATFORM_PAGE_DEFAULT,
  PLATFORM_PAGE_MAX,
} from '../../../../platform/graphql/paging';
import { PromotionDerivedState } from '../../domain/promotion-derived-state';
import { PromotionDiscountType } from '../../domain/promotion-discount-type';
import { PromotionStatus } from '../../domain/promotion-status';

registerEnumType(PromotionDiscountType, { name: 'PromotionDiscountType' });
registerEnumType(PromotionStatus, { name: 'PromotionStatus' });
registerEnumType(PromotionDerivedState, { name: 'PromotionDerivedState' });

// Laundry Promotions spec §4.1, §4.9; plan P10. The `promotions` list is a
// nestjs-query offset connection (the catalog `ServiceType` precedent).
//
// Security invariant (multi-tenant spec §4.5): every nestjs-query read of
// this type is ANDed with the principal's tenant. `tenantId` is
// deliberately not a GraphQL field.
//
// Filterable: `name`, `code` and the stored `status` (never the derived
// state, §4.9), plus `id`. `startsAt` and `createdAt` are filterable only
// because nestjs-query builds the sort fields from the filterable ones, and
// the list sorts by name, `startsAt` and created. Default sort: newest
// first, then id.
@ObjectType('Promotion')
@Authorize(tenantReadAuthorizer<PromotionType>())
@QueryOptions({
  defaultResultSize: PLATFORM_PAGE_DEFAULT,
  defaultSort: [
    { direction: SortDirection.DESC, field: 'createdAt' },
    { direction: SortDirection.ASC, field: 'id' },
  ],
  enableTotalCount: true,
  maxResultsSize: PLATFORM_PAGE_MAX,
  pagingStrategy: PagingStrategies.OFFSET,
})
export class PromotionType {
  @IDField(() => ID)
  id!: string;

  @FilterableField()
  name!: string;

  @FilterableField(() => String, { nullable: true })
  code!: string | null;

  @Field(() => PromotionDiscountType)
  discountType!: PromotionDiscountType;

  // Basis points for PERCENTAGE, minor units for FIXED_AMOUNT.
  @Field(() => Int)
  discountValue!: number;

  @FilterableField()
  startsAt!: Date;

  @Field(() => Date, { nullable: true })
  endsAt!: Date | null;

  @FilterableField(() => PromotionStatus)
  status!: PromotionStatus;

  @Field(() => Int, { nullable: true })
  minOrderAmountMinorUnits!: number | null;

  @Field(() => Int, { nullable: true })
  minWeightGrams!: number | null;

  @Field(() => ID, { nullable: true })
  serviceId!: string | null;

  @Field(() => Int, { nullable: true })
  usageLimit!: number | null;

  @Field(() => Int, { nullable: true })
  perCustomerLimit!: number | null;

  // Maintained only by apply and remove (invariant P1); never an input.
  @Field(() => Int)
  redemptionCount!: number;

  // Computed at read time on the server clock (§4.1, §4.9) by
  // `PromotionResolver.derivedState`; never stored, never filterable.
  @Field(() => PromotionDerivedState)
  derivedState?: PromotionDerivedState;

  @FilterableField()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
