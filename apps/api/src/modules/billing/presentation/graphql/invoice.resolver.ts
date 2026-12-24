import { UseGuards } from '@nestjs/common';
import {
  Args,
  ID,
  Int,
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
import { Role } from '../../../../platform/auth/domain/role';
import { AuthGuard } from '../../../../platform/auth/guards/auth.guard';
import { InvoicesService } from '../../application/services/invoices.service';
import { amountDueMinorUnits } from '../../domain/invoice-amount-due';
import { GenerateInvoiceFromOrderInput } from './generate-invoice-from-order.input';
import { toInvoiceType } from './mappers';
import { VoidInvoiceInput } from './void-invoice.input';
import { InvoiceType, VIEW_ROLES } from './invoice.type';

// The custom nullable `invoice(id)` query and the billing mutations
// `generateInvoiceFromOrder` (spec §4.7) and `voidInvoice` (Invoice Voiding
// spec §4.7). Both mutations are gated to FINANCE or TENANT_OWNER on the
// method, never on the class (#39 decision r) — no other writer role.
// `amountDueMinorUnits` is a computed resolve-field here (never a stored
// column).
@Resolver(() => InvoiceType)
export class InvoiceResolver {
  constructor(private readonly service: InvoicesService) {}

  @ResolveField(() => Int)
  amountDueMinorUnits(
    @Parent()
    invoice: Pick<InvoiceType, 'amountPaidMinorUnits' | 'totalMinorUnits'>,
  ): number {
    return amountDueMinorUnits(invoice);
  }

  @Mutation(() => InvoiceType)
  @UseGuards(AuthGuard)
  @Roles(Role.FINANCE, Role.TENANT_OWNER)
  async generateInvoiceFromOrder(
    @Args('input') input: GenerateInvoiceFromOrderInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<InvoiceType> {
    return toInvoiceType(
      await this.service.generateFromOrder({
        ...input,
        actorId: user.id,
        tenantId: requireTenantId(user),
      }),
    );
  }

  @Query(() => InvoiceType, { name: 'invoice', nullable: true })
  @UseGuards(AuthGuard)
  @Roles(...VIEW_ROLES)
  async invoice(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() currentUser: AuthenticatedPrincipal,
  ): Promise<InvoiceType | null> {
    // Cross-tenant = missing row (#87 slice decision 7).
    const invoice = await this.service.getInvoice(id, currentUser.tenantId);
    return invoice ? toInvoiceType(invoice) : null;
  }

  @Mutation(() => InvoiceType)
  @UseGuards(AuthGuard)
  @Roles(Role.FINANCE, Role.TENANT_OWNER)
  async voidInvoice(
    @Args('input') input: VoidInvoiceInput,
    @CurrentUser() user: AuthenticatedPrincipal,
  ): Promise<InvoiceType> {
    return toInvoiceType(
      await this.service.voidInvoice({
        ...input,
        actorId: user.id,
        tenantId: requireTenantId(user),
      }),
    );
  }
}
