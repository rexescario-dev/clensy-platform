import { UseGuards } from '@nestjs/common';
import { Args, ID, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../../../platform/auth/decorators/current-user.decorator';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { Role } from '../../../../platform/auth/domain/role';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { CustomerLoyaltyService } from '../../application/services/customer-loyalty.service';
import { CustomerLoyaltyType } from './customer-loyalty.type';

// A root query of its own, so the balance and the customer still load when
// this fails (spec §4.6). The roles are those of `customer(id)`; missing and
// foreign customers are both `null`.
@Resolver(() => CustomerLoyaltyType)
export class CustomerLoyaltyResolver {
  constructor(private readonly service: CustomerLoyaltyService) {}

  @Query(() => CustomerLoyaltyType, { name: 'customerLoyalty', nullable: true })
  @UseGuards(AuthGuard)
  @Roles(
    Role.TENANT_OWNER,
    Role.OPS_MANAGER,
    Role.SCHEDULER,
    Role.CUSTOMER_SUPPORT,
    Role.ANALYST,
  )
  customerLoyalty(
    @Args('customerId', { type: () => ID }) customerId: string,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<CustomerLoyaltyType | null> {
    return this.service.getFigures(customerId, currentUser.tenantId);
  }
}
