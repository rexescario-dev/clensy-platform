import { UseGuards } from '@nestjs/common';
import { Args, ID, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../../../../platform/auth/decorators/current-user.decorator';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { Role } from '../../../../platform/auth/domain/role';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { CustomerBalanceService } from '../../application/services/customer-balance.service';
import { CustomerBalanceType } from './customer-balance.type';

// A root query of its own, never a field on `Customer`: a field would be
// reachable from every operation that returns a customer (Customer History &
// Loyalty spec §5). The roles are those of `customer(id)`, so FINANCE, which
// cannot open a customer, is not one of them (§4.6). Missing and foreign
// customers are both `null`.
@Resolver(() => CustomerBalanceType)
export class CustomerBalanceResolver {
  constructor(private readonly service: CustomerBalanceService) {}

  @Query(() => CustomerBalanceType, { name: 'customerBalance', nullable: true })
  @UseGuards(AuthGuard)
  @Roles(
    Role.TENANT_OWNER,
    Role.OPS_MANAGER,
    Role.SCHEDULER,
    Role.CUSTOMER_SUPPORT,
    Role.ANALYST,
  )
  customerBalance(
    @Args('customerId', { type: () => ID }) customerId: string,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<CustomerBalanceType | null> {
    return this.service.getBalance(customerId, currentUser.tenantId);
  }
}
