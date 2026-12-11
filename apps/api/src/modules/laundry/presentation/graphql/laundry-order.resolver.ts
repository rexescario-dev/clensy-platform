import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { requireTenantId } from '../../../../platform/auth/authorization/require-tenant-id';
import { CurrentUser } from '../../../../platform/auth/decorators/current-user.decorator';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { Role } from '../../../../platform/auth/domain/role';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { LaundryOrdersService } from '../../application/services/laundry-orders.service';
import { LaundryOrderTransitionCommand } from '../../application/commands/laundry-order-transition.command';
import { LaundryIntakeMethod } from '../../domain/laundry-intake-method';
import { LaundryOrder } from '../../domain/laundry-order';
import {
  LaundryOrderRefInput,
  PriceLaundryOrderInput,
  ReceiveLaundryOrderInput,
  WeighLaundryOrderInput,
} from './laundry-order.inputs';
import { toLaundryOrderType } from './mappers';
import { LaundryOrderType, VIEW_ROLES } from './laundry-order.type';
import { LaundryPricePreviewType } from './laundry-price-preview.type';

// Per-verb RBAC — spec §4.4 table (Accepted as proposed).
const OPERATIONAL = [Role.TENANT_OWNER, Role.OPS_MANAGER, Role.SCHEDULER];
const INTAKE = [...OPERATIONAL, Role.CUSTOMER_SUPPORT];
const PAYMENT = [
  Role.TENANT_OWNER,
  Role.OPS_MANAGER,
  Role.FINANCE,
  Role.CUSTOMER_SUPPORT,
];
const CANCEL = [Role.TENANT_OWNER, Role.OPS_MANAGER, Role.CUSTOMER_SUPPORT];
const EXCEPTION = [Role.TENANT_OWNER, Role.OPS_MANAGER];
const REFUND = [Role.TENANT_OWNER, Role.OPS_MANAGER, Role.FINANCE];

@Resolver(() => LaundryOrderType)
export class LaundryOrderResolver {
  constructor(private readonly service: LaundryOrdersService) {}

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...CANCEL)
  cancelLaundryOrder(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.cancel(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...INTAKE)
  completeLaundryOrder(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.complete(c));
  }

  @Query(() => LaundryOrderType, { name: 'laundryOrder', nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...VIEW_ROLES)
  async laundryOrder(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType | null> {
    // Cross-tenant = missing row (#87 slice decision 7).
    const order = await this.service.getOrder(id, currentUser.tenantId);
    return order ? toLaundryOrderType(order) : null;
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...OPERATIONAL)
  markLaundryOrderAwaitingDelivery(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.markAwaitingDelivery(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...PAYMENT)
  markLaundryOrderAwaitingPayment(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.markAwaitingPayment(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...OPERATIONAL)
  markLaundryOrderAwaitingPickup(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.markAwaitingPickup(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...EXCEPTION)
  markLaundryOrderDamaged(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.markDamaged(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...EXCEPTION)
  markLaundryOrderLost(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.markLost(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...PAYMENT)
  markLaundryOrderPaid(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.markPaid(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...OPERATIONAL)
  markLaundryOrderReady(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.markReady(c));
  }

  // A read, not a mutation (Amendment #164 §8.4.5): writes nothing. Same
  // roles as `priceLaundryOrder`.
  @Query(() => LaundryPricePreviewType)
  @UseGuards(AuthGuard)
  @Roles(...OPERATIONAL)
  async previewLaundryOrderPrice(
    @Args('input') input: PriceLaundryOrderInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryPricePreviewType> {
    return this.service.previewPrice({
      ...input,
      tenantId: requireTenantId(user),
    });
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...OPERATIONAL)
  async priceLaundryOrder(
    @Args('input') input: PriceLaundryOrderInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return toLaundryOrderType(
      await this.service.price({
        ...input,
        actorId: user.id,
        tenantId: requireTenantId(user),
      }),
    );
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...INTAKE)
  async receiveLaundryOrder(
    @Args('input') input: ReceiveLaundryOrderInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    // `actorRole` drives the staff-assignment check (plan decision q);
    // `intakeMethod` falls back to the GraphQL default for direct callers.
    return toLaundryOrderType(
      await this.service.receive({
        ...input,
        actorId: user.id,
        tenantId: requireTenantId(user),
        actorRole: user.role,
        intakeMethod: input.intakeMethod ?? LaundryIntakeMethod.DROP_OFF,
      }),
    );
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...REFUND)
  refundLaundryOrder(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.refund(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...EXCEPTION)
  rejectLaundryOrder(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.reject(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...OPERATIONAL)
  startLaundryProcessing(
    @Args('input') input: LaundryOrderRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return this.run(input, user, (c) => this.service.startProcessing(c));
  }

  @Mutation(() => LaundryOrderType)
  @UseGuards(AuthGuard)
  @Roles(...OPERATIONAL)
  async weighLaundryOrder(
    @Args('input') input: WeighLaundryOrderInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryOrderType> {
    return toLaundryOrderType(
      await this.service.weigh({
        ...input,
        actorId: user.id,
        tenantId: requireTenantId(user),
      }),
    );
  }

  private async run(
    input: LaundryOrderRefInput,
    user: AuthenticatedPrincipal,
    op: (command: LaundryOrderTransitionCommand) => Promise<LaundryOrder>,
  ): Promise<LaundryOrderType> {
    // #87 slice decision 8: the tenant comes only from the principal.
    return toLaundryOrderType(
      await op({
        actorId: user.id,
        orderId: input.orderId,
        tenantId: requireTenantId(user),
      }),
    );
  }
}
