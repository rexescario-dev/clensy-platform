import { UseGuards } from '@nestjs/common';
import {
  Args,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { requireTenantId } from '../../../../platform/auth/authorization/require-tenant-id';
import { CurrentUser } from '../../../../platform/auth/decorators/current-user.decorator';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { PromotionsService } from '../../application/services/promotions.service';
import {
  derivePromotionState,
  PromotionDerivedState,
} from '../../domain/promotion-derived-state';
import type { PromotionStateInput } from '../../domain/promotion-derived-state';
import {
  PROMOTION_MANAGE_ROLES,
  PROMOTION_VIEW_ROLES,
} from '../../domain/promotion-roles';
import { toPromotionType } from './mappers';
import { CreatePromotionInput, UpdatePromotionInput } from './promotion.inputs';
import { PromotionType } from './promotion.type';

// Promotion management and the single read (Laundry Promotions spec §4.3,
// §4.9; plan P10). The tenant and the actor come only from the principal:
// a command's `tenantId` and `actorId` are set after `...input`, so no
// input key can override them. A missing or foreign promotion is `null`
// for `promotion(id)` and "not found" for the mutations.
@Resolver(() => PromotionType)
export class PromotionResolver {
  constructor(private readonly promotions: PromotionsService) {}

  @Mutation(() => PromotionType)
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_MANAGE_ROLES)
  async createPromotion(
    @Args('input') input: CreatePromotionInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<PromotionType> {
    const promotion = await this.promotions.createPromotion({
      ...input,
      actorId: user.id,
      tenantId: requireTenantId(user),
    });
    return toPromotionType(promotion);
  }

  @Mutation(() => PromotionType)
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_MANAGE_ROLES)
  async deactivatePromotion(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<PromotionType> {
    const promotion = await this.promotions.deactivatePromotion({
      id,
      actorId: user.id,
      tenantId: requireTenantId(user),
    });
    return toPromotionType(promotion);
  }

  // §4.1 derived state, at read time on the server clock (§4.9). No guard
  // or roles of its own: a field is authorized by the root operation that
  // reaches it. The parent is a `PromotionType` from a custom read or the
  // entity row from the nestjs-query list; both carry the inputs.
  @ResolveField(() => PromotionDerivedState)
  derivedState(
    @Parent() promotion: PromotionStateInput,
  ): PromotionDerivedState {
    return derivePromotionState(promotion, new Date());
  }

  @Query(() => PromotionType, { name: 'promotion', nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_VIEW_ROLES)
  async promotion(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<PromotionType | null> {
    const promotion = await this.promotions.getPromotion(id, user.tenantId);
    return promotion ? toPromotionType(promotion) : null;
  }

  @Mutation(() => PromotionType)
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_MANAGE_ROLES)
  async reactivatePromotion(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<PromotionType> {
    const promotion = await this.promotions.reactivatePromotion({
      id,
      actorId: user.id,
      tenantId: requireTenantId(user),
    });
    return toPromotionType(promotion);
  }

  // `input` carries only the keys the caller sent: an omitted field keeps
  // its value, `null` clears an optional one (§4.3).
  @Mutation(() => PromotionType)
  @UseGuards(AuthGuard)
  @Roles(...PROMOTION_MANAGE_ROLES)
  async updatePromotion(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdatePromotionInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<PromotionType> {
    const promotion = await this.promotions.updatePromotion({
      ...input,
      id,
      actorId: user.id,
      tenantId: requireTenantId(user),
    });
    return toPromotionType(promotion);
  }
}
