import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { requireTenantId } from '../../../../platform/auth/authorization/require-tenant-id';
import { CurrentUser } from '../../../../platform/auth/decorators/current-user.decorator';
import { Roles } from '../../../../platform/auth/decorators/roles.decorator';
import type { AuthenticatedPrincipal } from '../../../../platform/auth/domain/authenticated-principal';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { LaundryLogisticsService } from '../../application/services/laundry-logistics.service';
import type { LegWithEvents } from '../../application/services/laundry-logistics-reader';
import {
  LOGISTICS_COMPLETE_ROLES,
  LOGISTICS_FEE_ROLES,
  LOGISTICS_OPERATE_ROLES,
  LOGISTICS_VIEW_ROLES,
} from '../../domain/logistics-roles';
import { LaundryLogisticsEntity } from '../../infrastructure/persistence/laundry-logistics.entity';
import {
  AssignLaundryLogisticsStaffInput,
  ChangeLaundryLogisticsFeeInput,
  CreateLaundryReturnDeliveryLegInput,
  LaundryLogisticsLegRefInput,
  LaundryLogisticsReasonInput,
  ScheduleLaundryLogisticsLegInput,
} from './logistics.inputs';
import { LaundryLogisticsType, StaffOptionType } from './logistics.types';
import { staffIdsOf, toLaundryLogisticsType, toStaffById } from './mappers';

// Laundry Logistics spec §4.9 (plan decisions m, n, o): eight mutations and
// two queries, each behind `AuthGuard` and the spec's role set (the
// `logistics-roles.ts` constants; pinned independently by the release-gate
// `ROLE_MATRIX`). The tenant comes only from the principal; the actor is
// always the authenticated caller (`user.id`, spec §4.6), never the leg's
// assignment. Each mutation returns the updated leg with its events.
@Resolver(() => LaundryLogisticsType)
export class LogisticsResolver {
  constructor(private readonly service: LaundryLogisticsService) {}

  @Query(() => [StaffOptionType])
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_OPERATE_ROLES)
  async assignableLaundryLogisticsStaff(
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<StaffOptionType[]> {
    return this.service.listAssignableStaff(requireTenantId(user));
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_OPERATE_ROLES)
  assignLaundryLogisticsStaff(
    @Args('input') input: AssignLaundryLogisticsStaffInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.assignStaff({
        ...actor,
        assignedStaffId: input.assignedStaffId,
        legId: input.legId,
      }),
    );
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_OPERATE_ROLES)
  cancelLaundryLogisticsLeg(
    @Args('input') input: LaundryLogisticsReasonInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.cancel({
        ...actor,
        legId: input.legId,
        reason: input.reason,
      }),
    );
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_FEE_ROLES)
  changeLaundryLogisticsFee(
    @Args('input') input: ChangeLaundryLogisticsFeeInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.changeFee({
        ...actor,
        feeMinorUnits: input.feeMinorUnits,
        legId: input.legId,
      }),
    );
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_COMPLETE_ROLES)
  completeLaundryLogisticsLeg(
    @Args('input') input: LaundryLogisticsLegRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.complete({ ...actor, legId: input.legId }),
    );
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_OPERATE_ROLES)
  createLaundryReturnDeliveryLeg(
    @Args('input') input: CreateLaundryReturnDeliveryLegInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.createReturnDeliveryLeg({ ...input, ...actor }),
    );
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_OPERATE_ROLES)
  failLaundryLogisticsLeg(
    @Args('input') input: LaundryLogisticsReasonInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.fail({
        ...actor,
        legId: input.legId,
        reason: input.reason,
      }),
    );
  }

  // The order's legs (0–2, collection first), each with its events oldest
  // first. A tenant-less principal, or an order outside the caller's
  // tenant, reads as an empty list, not an error (spec §4.9).
  @Query(() => [LaundryLogisticsType])
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_VIEW_ROLES)
  async laundryLogistics(
    @Args('laundryOrderId', { type: () => ID }) laundryOrderId: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType[]> {
    if (user.tenantId === null) {
      return [];
    }
    const legs = await this.service.listForOrder(laundryOrderId, user.tenantId);
    return this.toTypes(legs, user.tenantId);
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_OPERATE_ROLES)
  scheduleLaundryLogisticsLeg(
    @Args('input') input: ScheduleLaundryLogisticsLegInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.schedule({
        ...actor,
        legId: input.legId,
        scheduledAt: input.scheduledAt,
      }),
    );
  }

  @Mutation(() => LaundryLogisticsType)
  @UseGuards(AuthGuard)
  @Roles(...LOGISTICS_OPERATE_ROLES)
  startLaundryLogisticsLeg(
    @Args('input') input: LaundryLogisticsLegRefInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<LaundryLogisticsType> {
    return this.command(user, (actor) =>
      this.service.start({ ...actor, legId: input.legId }),
    );
  }

  // Runs one command with the principal's actor and tenant (the tenant
  // check precedes the service call), then reads the written leg back
  // with its events and staff, scoped by the same tenant.
  private async command(
    user: AuthenticatedPrincipal,
    run: (actor: {
      actorId: string;
      tenantId: string;
    }) => Promise<LaundryLogisticsEntity>,
  ): Promise<LaundryLogisticsType> {
    const tenantId = requireTenantId(user);
    const written = await run({ actorId: user.id, tenantId });
    const legs = await this.service.listForOrder(
      written.laundryOrderId,
      tenantId,
    );
    const leg = legs.find((candidate) => candidate.leg.id === written.id);
    if (!leg) {
      throw new Error(`Laundry logistics leg ${written.id} was not read back`);
    }
    const [type] = await this.toTypes([leg], tenantId);
    return type;
  }

  private async toTypes(
    legs: readonly LegWithEvents[],
    tenantId: string,
  ): Promise<LaundryLogisticsType[]> {
    if (legs.length === 0) {
      return [];
    }
    const staffById = toStaffById(
      await this.service.findStaff(tenantId, staffIdsOf(legs)),
    );
    return legs.map((leg) => toLaundryLogisticsType(leg, staffById));
  }
}
