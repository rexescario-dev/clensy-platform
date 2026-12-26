import {
  InjectQueryService,
  QueryService,
  SortDirection,
} from '@ptc-org/nestjs-query-core';
import { PagingStrategies, ReadResolver } from '@ptc-org/nestjs-query-graphql';
import { Resolver } from '@nestjs/graphql';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import {
  PLATFORM_PAGE_DEFAULT,
  PLATFORM_PAGE_MAX,
} from '../../../../platform/graphql/paging';
import { PROMOTION_VIEW_ROLES } from '../../domain/promotion-roles';
import { PromotionEntity } from '../../infrastructure/persistence/promotion.entity';
import { PromotionType } from './promotion.type';

// `promotions` (Laundry Promotions spec §4.9; plan P10): the paged list,
// behind `AuthGuard` and all six tenant roles. `PromotionType`'s
// `tenantReadAuthorizer` scopes every read to the principal's tenant. The
// single read is the custom `promotion(id)` on `PromotionResolver`.
@Resolver(() => PromotionType)
export class PromotionReadResolver extends ReadResolver(PromotionType, {
  decorators: [Roles(...PROMOTION_VIEW_ROLES)],
  defaultResultSize: PLATFORM_PAGE_DEFAULT,
  defaultSort: [
    { direction: SortDirection.DESC, field: 'createdAt' },
    { direction: SortDirection.ASC, field: 'id' },
  ],
  enableTotalCount: true,
  guards: [AuthGuard],
  many: { name: 'promotions' },
  maxResultsSize: PLATFORM_PAGE_MAX,
  one: { disabled: true },
  pagingStrategy: PagingStrategies.OFFSET,
}) {
  constructor(
    @InjectQueryService(PromotionEntity)
    readonly service: QueryService<PromotionType>,
  ) {
    super(service);
  }
}
