import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { AUDIT_LOGGER } from '../../../../platform/audit/application/audit-logger.port';
import type { AuditLogger } from '../../../../platform/audit/application/audit-logger.port';
import { runAuditInTransaction } from '../../../../platform/audit/infrastructure/audit-logger.service';
import { AddOnsService } from '../../../catalog/application/services/add-ons.service';
import { PricingRulesService } from '../../../catalog/application/services/pricing-rules.service';
import { ServicesService } from '../../../catalog/application/services/services.service';
import { PricingUnit } from '../../../catalog/domain/pricing-unit';
import { CustomersService } from '../../../customers/application/services/customers.service';
import { LaundryLogisticsLegWriter } from '../../../logistics/application/services/laundry-logistics-leg-writer';
import { LaundryLogisticsReader } from '../../../logistics/application/services/laundry-logistics-reader';
import { LaundryLogisticsDirection } from '../../../logistics/domain/laundry-logistics-direction';
import { LOGISTICS_ASSIGN_ROLES } from '../../../logistics/domain/logistics-roles';
import { LaundryFulfillmentType } from '../../domain/laundry-fulfillment-type';
import { LaundryIntakeMethod } from '../../domain/laundry-intake-method';
import { LaundryLinePricingInput } from '../../domain/laundry-line-pricing';
import { computeLaundryLineAmount } from '../../domain/laundry-line-pricing';
import { LaundryOrder } from '../../domain/laundry-order';
import { LaundryOrderLinePricingSnapshot } from '../../domain/laundry-order-line-pricing-snapshot';
import { LaundryOrderStatus } from '../../domain/laundry-order-status';
import { LaundryOrderStatusTransitionPolicy } from '../../domain/laundry-order-status-transition-policy';
import { LaundryOrderEntity } from '../../infrastructure/persistence/laundry-order.entity';
import { LaundryOrderLineEntity } from '../../infrastructure/persistence/laundry-order-line.entity';
import { LaundryOrderLinePricingSnapshotEmbeddable } from '../../infrastructure/persistence/laundry-order-line-pricing-snapshot.embeddable';
import { LaundryOrderTransitionCommand } from '../commands/laundry-order-transition.command';
import type { JsonValue } from '../../../../platform/audit/domain/json-value';
import {
  LaundryOrderForLogistics,
  LogisticsTransition,
} from './laundry-order-for-logistics';
import { LaundryOrderForPromotion } from './laundry-order-for-promotion';
import { LaundryPricePreview } from './laundry-price-preview';
import { OrderForInvoicing } from './order-for-invoicing';
import {
  PreviewLaundryOrderPriceQuery,
  PriceLaundryOrderCommand,
} from '../commands/price-laundry-order.command';
import { ReceiveLaundryOrderCommand } from '../commands/receive-laundry-order.command';
import { WeighLaundryOrderCommand } from '../commands/weigh-laundry-order.command';
import { tenantAuditTags } from '../../../../platform/audit/application/audit-tags';

const S = LaundryOrderStatus;
const ENTITY_TYPE = 'laundry_order';

// `price`'s input without the actor or the order id: what `quote` prices.
type QuoteInput = Omit<PriceLaundryOrderCommand, 'actorId' | 'orderId'>;

// One quoted line, before persistence: exactly one target id is set.
interface QuotedLine {
  addOnId: string | null;
  serviceId: string | null;
  snapshot: LaundryOrderLinePricingSnapshot;
}

@Injectable()
export class LaundryOrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(LaundryOrderEntity)
    private readonly orderRepository: Repository<LaundryOrderEntity>,
    private readonly policy: LaundryOrderStatusTransitionPolicy,
    private readonly customersService: CustomersService,
    private readonly pricingRulesService: PricingRulesService,
    private readonly servicesService: ServicesService,
    private readonly addOnsService: AddOnsService,
    @Inject(AUDIT_LOGGER) private readonly auditLogger: AuditLogger,
    private readonly legWriter: LaundryLogisticsLegWriter,
    private readonly logisticsReader: LaundryLogisticsReader,
  ) {}

  // ---- reads --------------------------------------------------------------

  cancel(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(c, S.CANCELLED, 'laundry_order.cancelled');
  }

  // Laundry Logistics spec §4.7 (plan decision r): from AWAITING_DELIVERY,
  // an open return-delivery leg blocks the completion. Read on this
  // transaction, under the order lock. A `DELIVERY` order with no leg, or
  // with a cancelled one, completes as before; AWAITING_PICKUP is unchanged.
  complete(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(
      c,
      S.COMPLETED,
      'laundry_order.completed',
      async (manager, order) => {
        if (
          order.status === S.AWAITING_DELIVERY &&
          (await this.logisticsReader.hasOpenReturnLeg(
            manager,
            order.id,
            order.tenantId,
          ))
        ) {
          throw new BadRequestException(
            'Complete or cancel the return delivery to complete this order',
          );
        }
      },
    );
  }

  // ---- intake ------------------------------------------------------------

  // Tenant in the same query as the id (#87 slice decision 5). A null
  // tenant (a platform principal) reads nothing.
  async getOrder(
    id: string,
    tenantId: string | null,
  ): Promise<LaundryOrder | null> {
    if (tenantId === null) {
      return null;
    }
    return this.orderRepository.findOneBy({ id, tenantId });
  }

  // ---- narrow reads for other modules (promotions, billing, logistics) ---
  // `function-order` sorts public methods by name, so the promotion reads
  // (`getOrderForPromotion`, `lockOrderForPromotion`) share this section with
  // the billing and logistics reads between them.

  // The same projection without a lock, for the selection list (#40 P3).
  async getOrderForPromotion(
    orderId: string,
    tenantId: string,
  ): Promise<LaundryOrderForPromotion> {
    const manager = this.dataSource.manager;
    const order = await manager.findOne(LaundryOrderEntity, {
      where: { id: orderId, tenantId },
    });
    if (!order) {
      throw new NotFoundException(`Laundry order ${orderId} not found`);
    }
    return this.projectForPromotion(manager, order);
  }

  // Read-only projection for the Billing module (#38 spec §4.1), read on
  // the caller's manager with the order row locked (#38 §11.1 items 4, 7):
  // the order plus its lines' `serviceId`/`addOnId` and the four snapshot
  // fields Billing copies verbatim, or `null` if the order does not exist in
  // `tenantId` (#87 slice decision 6: order and lines by `{ …, tenantId }`).
  // Adds no capability to mutate an order.
  async lockOrderForInvoicing(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
  ): Promise<OrderForInvoicing | null> {
    const order = await manager.findOne(LaundryOrderEntity, {
      lock: { mode: 'pessimistic_write' },
      where: { id: orderId, tenantId },
    });
    if (!order) {
      return null;
    }
    const lines = await manager.find(LaundryOrderLineEntity, {
      order: { createdAt: 'ASC' },
      where: { laundryOrderId: orderId, tenantId },
    });
    return this.projectForInvoicing(order, lines);
  }

  // Narrow surface for logistics (spec §4.7, plan decision c). Locks the
  // order by `{ id, tenantId }` on the caller's manager and projects it.
  async lockOrderForLogistics(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
  ): Promise<LaundryOrderForLogistics> {
    const order = await this.lock(manager, orderId, tenantId);
    return {
      id: order.id,
      customerId: order.customerId,
      tenantId: order.tenantId,
      fulfillmentType: order.fulfillmentType,
      intakeMethod: order.intakeMethod,
      status: order.status,
    };
  }

  // Narrow surface for promotions (#40 P3). Locks the order by
  // `{ id, tenantId }` on the caller's manager and projects it; a missing or
  // foreign order is a `NotFoundException`.
  async lockOrderForPromotion(
    manager: EntityManager,
    orderId: string,
    tenantId: string,
  ): Promise<LaundryOrderForPromotion> {
    const order = await this.lock(manager, orderId, tenantId);
    return this.projectForPromotion(manager, order);
  }

  // ---- price -----------------------------------------------------------

  markAwaitingDelivery(
    c: LaundryOrderTransitionCommand,
  ): Promise<LaundryOrder> {
    return this.transitionVerb(
      c,
      S.AWAITING_DELIVERY,
      'laundry_order.awaiting_delivery',
      (_manager, order) =>
        this.requireFulfillment(order, LaundryFulfillmentType.DELIVERY),
    );
  }

  // ---- status-transition verbs ---------------------------------------------

  markAwaitingPayment(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(
      c,
      S.AWAITING_PAYMENT,
      'laundry_order.awaiting_payment',
    );
  }

  markAwaitingPickup(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(
      c,
      S.AWAITING_PICKUP,
      'laundry_order.awaiting_pickup',
      (_manager, order) =>
        this.requireFulfillment(order, LaundryFulfillmentType.PICKUP),
    );
  }

  markDamaged(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(c, S.DAMAGED, 'laundry_order.damaged');
  }

  markLost(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(c, S.LOST, 'laundry_order.lost');
  }

  markPaid(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(c, S.PAID, 'laundry_order.paid');
  }

  markReady(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(c, S.READY, 'laundry_order.ready');
  }

  // Non-writing estimate (Amendment #164 §8.4.5): price's preconditions and
  // quoting path, on a plain tenant-scoped read. No transaction, no lock, no
  // write, no audit.
  async previewPrice(
    query: PreviewLaundryOrderPriceQuery,
  ): Promise<LaundryPricePreview> {
    const order = await this.orderRepository.findOneBy({
      id: query.orderId,
      tenantId: query.tenantId,
    });
    if (!order) {
      throw new NotFoundException(`Laundry order ${query.orderId} not found`);
    }
    const quoted = await this.quote(order, query);
    return {
      estimatedTotalMinorUnits: quoted.reduce(
        (sum, { snapshot }) => sum + snapshot.amountMinorUnits,
        0,
      ),
      // `pricingRuleId` stays server-side: the preview payload does not carry it.
      lines: quoted.map(({ addOnId, serviceId, snapshot }) => ({
        addOnId,
        serviceId,
        amountMinorUnits: snapshot.amountMinorUnits,
        description: snapshot.description,
        minimumChargeApplied: snapshot.minimumChargeApplied,
        minimumChargeMinorUnits: snapshot.minimumChargeMinorUnits,
        quantity: snapshot.quantity,
        rateMinorUnits: snapshot.rateMinorUnits,
        unit: snapshot.unit,
      })),
    };
  }

  // The immutable-snapshot operation, exactly once per order (spec §4.5).
  async price(command: PriceLaundryOrderCommand): Promise<LaundryOrder> {
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const order = await this.lock(
          manager,
          command.orderId,
          command.tenantId,
        );

        // Every pricing precondition runs once, inside `quote` (#159 plan
        // "Error precedence"). The load-bearing transition assertion is
        // immediately before the status write below.
        const quoted = await this.quote(order, command);

        const lines = quoted.map(({ addOnId, serviceId, snapshot }) => {
          // The locked order row's tenant (#87 slice decision 6).
          const line = manager.create(LaundryOrderLineEntity, {
            addOnId,
            laundryOrderId: order.id,
            serviceId,
            tenantId: order.tenantId,
          });
          line.pricingSnapshot = Object.assign(
            new LaundryOrderLinePricingSnapshotEmbeddable(),
            snapshot,
          );
          return line;
        });
        const total = quoted.reduce(
          (sum, { snapshot }) => sum + snapshot.amountMinorUnits,
          0,
        );

        for (const line of lines) {
          await manager.save(line);
        }

        this.policy.assertTransition(order.status, S.PRICED);
        await manager.update(
          LaundryOrderEntity,
          { id: order.id, tenantId: order.tenantId },
          {
            status: S.PRICED,
            totalMinorUnits: total,
            updatedAt: new Date(),
          },
        );
        await this.audit(
          command.actorId,
          'laundry_order.priced',
          order.id,
          order.tenantId,
        );
        return manager.findOneByOrFail(LaundryOrderEntity, {
          id: order.id,
          tenantId: order.tenantId,
        });
      }),
    );
  }

  // Plan decision q, in this order: (1) leg presence (`collection` iff
  // `COLLECTION`, `returnDelivery` iff `DELIVERY`); (2) staff assignment
  // only for a role that may assign (a `CUSTOMER_SUPPORT` intake may book a
  // time); (3) `getCustomer`, before the transaction for a clean
  // `NotFoundException` — `fk_laundry_order_customer_tenant` is the actual
  // check/write-race guard (spec §4.1; #87 slice decision 4); (4) one
  // transaction: the order (`AWAITING_COLLECTION` or `RECEIVED`), its
  // `laundry_order.received` audit, the collection leg, then the return
  // leg. A leg validation failure rolls the whole intake back (Laundry
  // Logistics spec §4.10). The order is created with zero lines — lines
  // are created only by `price` (spec §4.5).
  async receive(command: ReceiveLaundryOrderCommand): Promise<LaundryOrder> {
    this.assertIntakeLegs(command);
    const assigning = [command.collection, command.returnDelivery].some(
      (leg) => leg?.assignedStaffId != null,
    );
    if (assigning && !LOGISTICS_ASSIGN_ROLES.includes(command.actorRole)) {
      throw new ForbiddenException('Your role cannot assign staff');
    }

    const customer = await this.customersService.getCustomer(
      command.customerId,
      command.tenantId,
    );
    if (!customer) {
      throw new NotFoundException(`Customer ${command.customerId} not found`);
    }

    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const entity = manager.create(LaundryOrderEntity, {
          customerId: command.customerId,
          tenantId: command.tenantId,
          fulfillmentType: command.fulfillmentType,
          intakeMethod: command.intakeMethod,
          status:
            command.intakeMethod === LaundryIntakeMethod.COLLECTION
              ? S.AWAITING_COLLECTION
              : S.RECEIVED,
          totalMinorUnits: null,
          weightGrams: null,
        });
        await manager.save(entity);
        await this.audit(
          command.actorId,
          'laundry_order.received',
          entity.id,
          command.tenantId,
          { intakeMethod: command.intakeMethod },
        );

        const ref = {
          id: entity.id,
          tenantId: command.tenantId,
          customerId: command.customerId,
        };
        if (command.collection) {
          await this.legWriter.createLeg(
            manager,
            ref,
            LaundryLogisticsDirection.COLLECTION,
            command.collection,
            command.actorId,
          );
        }
        if (command.returnDelivery) {
          await this.legWriter.createLeg(
            manager,
            ref,
            LaundryLogisticsDirection.RETURN_DELIVERY,
            command.returnDelivery,
            command.actorId,
          );
        }

        return manager.findOneByOrFail(LaundryOrderEntity, {
          id: entity.id,
          tenantId: command.tenantId,
        });
      }),
    );
  }

  refund(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(c, S.REFUNDED, 'laundry_order.refunded');
  }

  reject(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(c, S.REJECTED, 'laundry_order.rejected');
  }

  startProcessing(c: LaundryOrderTransitionCommand): Promise<LaundryOrder> {
    return this.transitionVerb(
      c,
      S.PROCESSING,
      'laundry_order.processing_started',
    );
  }

  // A logistics-driven status change on the caller's transaction (spec §4.7).
  // Re-locks (a no-op wait inside the same transaction), refuses unless the
  // locked status is the one the caller expects, then goes through the single
  // `transition` write path, which asserts the policy and audits.
  async transitionForLogistics(
    manager: EntityManager,
    t: LogisticsTransition,
  ): Promise<void> {
    const order = await this.lock(manager, t.orderId, t.tenantId);
    if (order.status !== t.expectedStatus) {
      throw new BadRequestException(
        `Laundry order is ${order.status}, not ${t.expectedStatus}`,
      );
    }
    await this.transition(
      manager,
      order,
      t.targetStatus,
      t.action,
      t.actorId,
      t.metadata,
    );
  }

  async weigh(command: WeighLaundryOrderCommand): Promise<LaundryOrder> {
    // Amendment #164 §8.4.1: a weighed order has a positive weight. The
    // DTO enforces the same minimum; this guards direct service callers.
    if (!Number.isInteger(command.weightGrams) || command.weightGrams < 1) {
      throw new BadRequestException('weightGrams must be a positive integer');
    }

    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const order = await this.lock(
          manager,
          command.orderId,
          command.tenantId,
        );
        const where = { id: order.id, tenantId: order.tenantId };

        if (order.status === S.RECEIVED) {
          this.policy.assertTransition(order.status, S.WEIGHED);
          await manager.update(LaundryOrderEntity, where, {
            status: S.WEIGHED,
            updatedAt: new Date(),
            weightGrams: command.weightGrams,
          });
        } else if (order.status === S.WEIGHED) {
          // State-preserving re-weigh (spec §3, §4.4) — no transition.
          await manager.update(LaundryOrderEntity, where, {
            updatedAt: new Date(),
            weightGrams: command.weightGrams,
          });
        } else {
          throw new BadRequestException(
            `Cannot weigh a laundry order in status ${order.status}`,
          );
        }

        await this.audit(
          command.actorId,
          'laundry_order.weighed',
          order.id,
          order.tenantId,
        );
        return manager.findOneByOrFail(LaundryOrderEntity, where);
      }),
    );
  }

  // ---- internals ---------------------------------------------------------

  // Plan decision q step 1 (Amendment #42 §10): each leg input is present
  // exactly when its trip exists.
  private assertIntakeLegs(command: ReceiveLaundryOrderCommand): void {
    const needsCollection =
      command.intakeMethod === LaundryIntakeMethod.COLLECTION;
    if (needsCollection !== (command.collection != null)) {
      throw new BadRequestException(
        `collection is ${needsCollection ? 'required' : 'not allowed'} when intakeMethod is ${command.intakeMethod}`,
      );
    }
    const needsReturn =
      command.fulfillmentType === LaundryFulfillmentType.DELIVERY;
    if (needsReturn !== (command.returnDelivery != null)) {
      throw new BadRequestException(
        `returnDelivery is ${needsReturn ? 'required' : 'not allowed'} when fulfillmentType is ${command.fulfillmentType}`,
      );
    }
  }

  // Tagged with the scoped order's tenant (#87 slice decision 11; RFC §4.6).
  private async audit(
    actorId: string,
    action: string,
    entityId: string,
    tenantId: string,
    metadata?: Record<string, JsonValue>,
  ): Promise<void> {
    await this.auditLogger.log({
      actorId,
      entityId,
      action,
      entityType: ENTITY_TYPE,
      ...(metadata === undefined ? {} : { metadata }),
      ...tenantAuditTags(tenantId),
    });
  }

  // Locks by `{ id, tenantId }` in one query (#87 slice decision 6): another
  // tenant's order is a missing order (slice decision 7).
  private async lock(
    manager: EntityManager,
    id: string,
    tenantId: string,
  ): Promise<LaundryOrderEntity> {
    const order = await manager.findOne(LaundryOrderEntity, {
      lock: { mode: 'pessimistic_write' },
      where: { id, tenantId },
    });
    if (!order) {
      throw new NotFoundException(`Laundry order ${id} not found`);
    }
    return order;
  }

  private projectForInvoicing(
    order: LaundryOrderEntity,
    lines: LaundryOrderLineEntity[],
  ): OrderForInvoicing {
    return {
      id: order.id,
      customerId: order.customerId,
      tenantId: order.tenantId,
      lines: lines.map((line) => ({
        addOnId: line.addOnId,
        pricingSnapshot: {
          amountMinorUnits: line.pricingSnapshot.amountMinorUnits,
          quantity: line.pricingSnapshot.quantity,
          rateMinorUnits: line.pricingSnapshot.rateMinorUnits,
          unit: line.pricingSnapshot.unit,
        },
        serviceId: line.serviceId,
      })),
      status: order.status,
      totalMinorUnits: order.totalMinorUnits,
    };
  }

  // The base service is the `serviceId` of the base-service line; add-on
  // lines (`addOnId` set) are ignored.
  private async projectForPromotion(
    manager: EntityManager,
    order: LaundryOrderEntity,
  ): Promise<LaundryOrderForPromotion> {
    const lines = await manager.find(LaundryOrderLineEntity, {
      order: { createdAt: 'ASC' },
      where: { laundryOrderId: order.id, tenantId: order.tenantId },
    });
    const baseLine = lines.find((l) => l.serviceId !== null);
    return {
      id: order.id,
      baseServiceId: baseLine?.serviceId ?? null,
      customerId: order.customerId,
      tenantId: order.tenantId,
      status: order.status,
      totalMinorUnits: order.totalMinorUnits,
      weightGrams: order.weightGrams,
    };
  }

  // One quoting path for price and preview (spec §4.5 steps 1–4 and 3a;
  // Amendment #164 §8.4.2, §8.4.5). Owns every pricing precondition, each
  // run once, in this order: status, weight, quantity shape, the effective
  // price of each target (base first, then add-ons in input order; the
  // first missing one throws and later targets are not resolved), then the
  // catalog names (base first, then add-ons in input order). Writes nothing.
  private async quote(
    order: LaundryOrderEntity,
    input: QuoteInput,
  ): Promise<QuotedLine[]> {
    if (order.status !== S.WEIGHED) {
      throw new BadRequestException(
        `Cannot price a laundry order in status ${order.status}`,
      );
    }
    if (order.weightGrams === null) {
      throw new BadRequestException('Laundry order has no recorded weight');
    }
    const weightGrams = order.weightGrams;
    this.validateQuantity(input.baseQuantity);
    for (const addOn of input.addOns) {
      this.validateQuantity(addOn.quantity);
    }

    const asOf = new Date();
    const targets: Array<{
      column: 'addOnId' | 'serviceId';
      id: string;
      suppliedQuantity: number | undefined;
    }> = [
      {
        column: 'serviceId',
        id: input.baseServiceId,
        suppliedQuantity: input.baseQuantity,
      },
      ...input.addOns.map((addOn) => ({
        column: 'addOnId' as const,
        id: addOn.addOnId,
        suppliedQuantity: addOn.quantity,
      })),
    ];

    const priced: Array<{
      snapshot: Omit<LaundryOrderLinePricingSnapshot, 'description'>;
      target: (typeof targets)[number];
    }> = [];
    for (const target of targets) {
      // Application-level same-tenant check (#84 slice decision 9): a
      // cross-tenant `baseServiceId` / `addOnId` has no pricing rule in this
      // tenant, so it falls through to the existing "no effective price" 400
      // below. Application half of I-1; `fk_laundry_order_line_service_tenant`
      // / `_add_on_tenant` are the database half (#87 slice decision 4).
      const rule = await this.pricingRulesService.resolveEffectivePricing(
        target.column === 'serviceId'
          ? { serviceId: target.id }
          : { addOnId: target.id },
        asOf,
        input.tenantId,
      );
      if (!rule) {
        throw new BadRequestException(
          `No effective price for ${target.column} ${target.id}`,
        );
      }

      const quantity = this.resolveQuantity(
        rule.unit,
        weightGrams,
        target.suppliedQuantity,
      );
      const pricingInput: LaundryLinePricingInput = {
        minimumChargeMinorUnits: rule.minimumChargeMinorUnits,
        quantity,
        rateMinorUnits: rule.priceMinorUnits,
        unit: rule.unit,
      };
      const { amountMinorUnits, minimumChargeApplied } =
        computeLaundryLineAmount(pricingInput);
      priced.push({
        snapshot: {
          pricingRuleId: rule.id,
          amountMinorUnits,
          minimumChargeApplied,
          minimumChargeMinorUnits: rule.minimumChargeMinorUnits,
          quantity,
          rateMinorUnits: rule.priceMinorUnits,
          unit: rule.unit,
        },
        target,
      });
    }

    // Names only after every rule resolved (Amendment #164 §8.4.2): the
    // invoice string rule, read in the caller's tenant (#84 slice
    // decision 9). A missing row fails the command, like invoice
    // generation's guard.
    const [services, addOns] = await Promise.all([
      this.servicesService.getServicesByIds(
        [input.baseServiceId],
        input.tenantId,
      ),
      this.addOnsService.getAddOnsByIds(
        [...new Set(input.addOns.map((addOn) => addOn.addOnId))],
        input.tenantId,
      ),
    ]);
    const serviceName = new Map(services.map((s) => [s.id, s.name]));
    const addOnName = new Map(addOns.map((a) => [a.id, a.name]));

    return priced.map(({ snapshot, target }) => {
      if (target.column === 'serviceId') {
        const name = serviceName.get(target.id);
        if (name === undefined) {
          throw new BadRequestException(
            `Service ${target.id} could not be resolved`,
          );
        }
        return {
          addOnId: null,
          serviceId: target.id,
          snapshot: { ...snapshot, description: name },
        };
      }
      const name = addOnName.get(target.id);
      if (name === undefined) {
        throw new BadRequestException(
          `Add-on ${target.id} could not be resolved`,
        );
      }
      return {
        addOnId: target.id,
        serviceId: null,
        snapshot: { ...snapshot, description: `${name} (add-on)` },
      };
    });
  }

  private requireFulfillment(
    order: LaundryOrderEntity,
    expected: LaundryFulfillmentType,
  ): void {
    if (order.fulfillmentType !== expected) {
      throw new BadRequestException(
        `Laundry order fulfillment type is ${order.fulfillmentType}, not ${expected}`,
      );
    }
  }

  private resolveQuantity(
    unit: PricingUnit,
    weightGrams: number,
    suppliedQuantity: number | undefined,
  ): number {
    switch (unit) {
      case PricingUnit.PER_KG:
        return weightGrams;
      case PricingUnit.PER_ITEM:
        return suppliedQuantity ?? 1;
      case PricingUnit.FLAT:
      case PricingUnit.PER_SERVICE:
        return 1;
    }
  }

  // The only place `LaundryOrder.status` is written by a transition. Asserts
  // against the status of the pessimistically-locked row (`lockedOrder`),
  // never a re-read or a caller-supplied value (spec §4.3 load-bearing
  // invariant, plan §2).
  private async transition(
    manager: EntityManager,
    lockedOrder: LaundryOrderEntity,
    target: LaundryOrderStatus,
    action: string,
    actorId: string,
    metadata?: Record<string, JsonValue>,
  ): Promise<void> {
    this.policy.assertTransition(lockedOrder.status, target);
    await manager.update(
      LaundryOrderEntity,
      { id: lockedOrder.id, tenantId: lockedOrder.tenantId },
      { status: target, updatedAt: new Date() },
    );
    await this.audit(
      actorId,
      action,
      lockedOrder.id,
      lockedOrder.tenantId,
      metadata,
    );
  }

  private async transitionVerb(
    command: LaundryOrderTransitionCommand,
    target: LaundryOrderStatus,
    action: string,
    precondition?: (
      manager: EntityManager,
      order: LaundryOrderEntity,
    ) => Promise<void> | void,
  ): Promise<LaundryOrder> {
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const order = await this.lock(
          manager,
          command.orderId,
          command.tenantId,
        );
        await precondition?.(manager, order);
        await this.transition(manager, order, target, action, command.actorId);
        return manager.findOneByOrFail(LaundryOrderEntity, {
          id: order.id,
          tenantId: order.tenantId,
        });
      }),
    );
  }

  private validateQuantity(quantity: number | undefined): void {
    if (
      quantity !== undefined &&
      (!Number.isInteger(quantity) || quantity < 1)
    ) {
      throw new BadRequestException('quantity must be an integer >= 1');
    }
  }
}
