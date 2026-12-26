import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { requireTenantId } from '../../../../platform/auth/authorization/require-tenant-id';
import { CurrentUser } from '../../../../platform/auth/decorators/current-user.decorator';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { PromotionApplicationService } from '../../application/services/promotion-application.service';
import {
  PROMOTION_APPLY_ROLES,
  PROMOTION_VIEW_ROLES,
} from '../../domain/promotion-roles';
import { AppliedPromotionType } from './applied-promotion.type';
import { toAppliedPromotionType, toPromotionType } from './mappers';
import { ApplyPromotionToLaundryOrderInput } from './promotion.inputs';
import { PromotionType } from './promotion.type';

// Applying, removing and selecting promotions for a laundry order (Laundry
// Promotions spec §4.5–§4.7, §4.9; plan P10). The tenant and the actor come
// only from the principal. Mutations return the written applied promotion;
// remove returns the removed one. A missing or foreign order is "not found"
// for the mutations and `null` for the two reads. Refusals are the
// service's 400s with their reason (§4.10).
@Resolver(() => AppliedPromotionType)
export class PromotionApplicationResolver {
  constructor(private readonly application: PromotionApplicationService) {}

  @Mutation(() => AppliedPromotionType)
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_APPLY_ROLES)
  async applyPromotionToLaundryOrder(
    @Args('input') input: ApplyPromotionToLaundryOrderInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<AppliedPromotionType> {
    const applied = await this.application.applyPromotionToLaundryOrder({
      laundryOrderId: input.laundryOrderId,
      ...(input.code === undefined || input.code === null
        ? {}
        : { code: input.code }),
      ...(input.promotionId === undefined || input.promotionId === null
        ? {}
        : { promotionId: input.promotionId }),
      actorId: user.id,
      tenantId: requireTenantId(user),
    });
    return toAppliedPromotionType(applied);
  }

  // The order's in-effect applied promotion, or null (also for a missing or
  // foreign order).
  @Query(() => AppliedPromotionType, { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_VIEW_ROLES)
  async laundryOrderAppliedPromotion(
    @Args('laundryOrderId', { type: () => ID }) laundryOrderId: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<AppliedPromotionType | null> {
    const applied = await this.application.getLaundryOrderAppliedPromotion(
      laundryOrderId,
      user.tenantId,
    );
    return applied ? toAppliedPromotionType(applied) : null;
  }

  @Mutation(() => AppliedPromotionType)
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_APPLY_ROLES)
  async removePromotionFromLaundryOrder(
    @Args('laundryOrderId', { type: () => ID }) laundryOrderId: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<AppliedPromotionType> {
    const removed = await this.application.removePromotionFromLaundryOrder({
      laundryOrderId,
      actorId: user.id,
      tenantId: requireTenantId(user),
    });
    return toAppliedPromotionType(removed);
  }

  // The code-less promotions that would pass §4.6 for this order now,
  // sorted by name; `[]` when the order is not changeable or already has a
  // promotion; `null` when the order is missing or another tenant's.
  @Query(() => [PromotionType], { nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_APPLY_ROLES)
  async selectablePromotionsForLaundryOrder(
    @Args('laundryOrderId', { type: () => ID }) laundryOrderId: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<PromotionType[] | null> {
    const promotions =
      await this.application.selectablePromotionsForLaundryOrder(
        laundryOrderId,
        user.tenantId,
      );
    return promotions === null ? null : promotions.map(toPromotionType);
  }
}
