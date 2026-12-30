import { ArgsType, Field } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import { IsEnum, IsString, ValidateNested } from 'class-validator';
import { PLATFORM_PAGE_DEFAULT } from '../../../../platform/graphql/paging';
import { LaundryCustomerRankingOrder } from '../../domain/customer-ranking';
import { LaundryReportGranularity } from '../../domain/report-buckets';
import {
  LaundryCustomerRankingQueryArgs,
  LaundryPromotionUsageQueryArgs,
  LaundryServiceUsageQueryArgs,
} from './laundry-reports.types';

// Each query takes one of these classes through a single `@Args()`: the
// platform's paging clamp acts on a whole argument object that holds
// `paging`. The library's own args class cannot be extended with more
// fields, as `property.type.ts` explains.

// The dates of every report. `parseReportRange` checks what they say.
@ArgsType()
export class LaundryReportRangeArgs {
  @Field({ description: 'The last date, included, as YYYY-MM-DD' })
  @IsString()
  endDate!: string;

  @Field({ description: 'The first date, included, as YYYY-MM-DD' })
  @IsString()
  startDate!: string;
}

@ArgsType()
export class LaundryCustomerRankingArgs extends LaundryReportRangeArgs {
  @Field(() => LaundryCustomerRankingOrder, {
    defaultValue: LaundryCustomerRankingOrder.MONEY_KEPT,
  })
  @IsEnum(LaundryCustomerRankingOrder)
  order!: LaundryCustomerRankingOrder;

  @Field(() => LaundryCustomerRankingQueryArgs.PageType, {
    defaultValue: { limit: PLATFORM_PAGE_DEFAULT },
    description: 'Limit or page results.',
  })
  @Type(() => LaundryCustomerRankingQueryArgs.PageType)
  @ValidateNested()
  paging!: InstanceType<typeof LaundryCustomerRankingQueryArgs.PageType>;
}

@ArgsType()
export class LaundryPeriodSummaryArgs extends LaundryReportRangeArgs {
  @Field(() => LaundryReportGranularity)
  @IsEnum(LaundryReportGranularity)
  granularity!: LaundryReportGranularity;
}

@ArgsType()
export class LaundryPromotionUsageArgs extends LaundryReportRangeArgs {
  @Field(() => LaundryPromotionUsageQueryArgs.PageType, {
    defaultValue: { limit: PLATFORM_PAGE_DEFAULT },
    description: 'Limit or page results.',
  })
  @Type(() => LaundryPromotionUsageQueryArgs.PageType)
  @ValidateNested()
  paging!: InstanceType<typeof LaundryPromotionUsageQueryArgs.PageType>;
}

@ArgsType()
export class LaundryServiceUsageArgs extends LaundryReportRangeArgs {
  @Field(() => LaundryServiceUsageQueryArgs.PageType, {
    defaultValue: { limit: PLATFORM_PAGE_DEFAULT },
    description: 'Limit or page results.',
  })
  @Type(() => LaundryServiceUsageQueryArgs.PageType)
  @ValidateNested()
  paging!: InstanceType<typeof LaundryServiceUsageQueryArgs.PageType>;
}
