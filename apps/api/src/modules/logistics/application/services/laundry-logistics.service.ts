import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { runAuditInTransaction } from '../../../../platform/audit/infrastructure/audit-logger.service';
import { isPostgresUniqueViolation } from '../../../../platform/database/unique-violation';
import {
  AdminsService,
  StaffOption,
  StaffSummary,
} from '../../../admins/application/services/admins.service';
import { InvoicesService } from '../../../billing/application/services/invoices.service';
import { LaundryOrderForLogistics } from '../../../laundry/application/services/laundry-order-for-logistics';
import { LaundryOrdersService } from '../../../laundry/application/services/laundry-orders.service';
import { LaundryFulfillmentType } from '../../../laundry/domain/laundry-fulfillment-type';
import { LaundryOrderStatus } from '../../../laundry/domain/laundry-order-status';
import { LaundryLogisticsDirection } from '../../domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../../domain/laundry-logistics-event-type';
import {
  formatPesos,
  isValidFee,
  MAX_FEE_MINOR_UNITS,
} from '../../domain/laundry-logistics-fee';
import { LaundryLogisticsLegPolicy } from '../../domain/laundry-logistics-leg-policy';
import {
  normalizeLegReason,
  REASON_MAX_LENGTH,
} from '../../domain/laundry-logistics-reason';
import { LaundryLogisticsStatus } from '../../domain/laundry-logistics-status';
import { LaundryLogisticsEntity } from '../../infrastructure/persistence/laundry-logistics.entity';
import { AssignLaundryLogisticsStaffCommand } from '../commands/assign-laundry-logistics-staff.command';
import { ChangeLaundryLogisticsFeeCommand } from '../commands/change-laundry-logistics-fee.command';
import { CreateLaundryReturnDeliveryLegCommand } from '../commands/create-laundry-return-delivery-leg.command';
import { LaundryLogisticsLegCommand } from '../commands/laundry-logistics-leg.command';
import { LaundryLogisticsLegReasonCommand } from '../commands/laundry-logistics-leg-reason.command';
import { ScheduleLaundryLogisticsLegCommand } from '../commands/schedule-laundry-logistics-leg.command';
import { LaundryLogisticsLegWriter } from './laundry-logistics-leg-writer';
import {
  LaundryLogisticsReader,
  LegWithEvents,
} from './laundry-logistics-reader';

const D = LaundryLogisticsDirection;
const E = LaundryLogisticsEventType;
const O = LaundryOrderStatus;
const S = LaundryLogisticsStatus;

// Spec §4.7 "Final order statuses for leg commands". `COMPLETED` is final
// too, except for a fee change (checked by `assertOrderOpen`).
const FINAL_ORDER_STATUSES: ReadonlySet<LaundryOrderStatus> = new Set([
  O.CANCELLED,
  O.REJECTED,
  O.REFUNDED,
  O.LOST,
  O.DAMAGED,
  O.COMPLETED,
]);

// The order status a leg needs to start or complete, and (for a collection
// leg) to be cancelled (spec §4.4 table, §4.7).
const ACTIVE_ORDER_STATUS: Readonly<
  Record<LaundryLogisticsDirection, LaundryOrderStatus>
> = {
  [D.COLLECTION]: O.AWAITING_COLLECTION,
  [D.RETURN_DELIVERY]: O.AWAITING_DELIVERY,
};

const DIRECTION_LABEL: Readonly<Record<LaundryLogisticsDirection, string>> = {
  [D.COLLECTION]: 'collection',
  [D.RETURN_DELIVERY]: 'return delivery',
};

const UQ_ORDER_DIRECTION = 'uq_laundry_logistics_order_direction';
const RETURN_LEG_EXISTS = 'This order already has a return delivery';
const FEE_LOCK =
  'This order has an active invoice; void it before changing a logistics fee';

// The body of one leg command: the locked order projection and the leg
// re-read under lock (plan decision e).
type LegCommandBody = (
  manager: EntityManager,
  order: LaundryOrderForLogistics,
  leg: LaundryLogisticsEntity,
) => Promise<void>;

// The leg commands (Laundry Logistics spec §4.4, §4.5, §4.7, §4.8 fee lock,
// §4.10, §4.12; plan decisions e, g, j). Every command runs in one
// `dataSource.transaction` wrapped in `runAuditInTransaction`, so the leg
// write, its events, the order transition (through laundry's narrow
// service, on the same manager) and every audit row commit or roll back
// together. Lock order: the laundry order row, then the leg row.
//
// Check order inside a command (decision e), first failure wins: (1) final
// order status (fee change exempts `COMPLETED`); (2) the leg policy; (3) the
// direction's order-status precondition; (4) the no-op checks; (5) input
// rules that need the database (staff active, fee lock). Input rules that
// need no database (reason, fee range, a valid date) run before the
// transaction.
@Injectable()
export class LaundryLogisticsService {
  private readonly policy = new LaundryLogisticsLegPolicy();

  constructor(
    private readonly dataSource: DataSource,
    private readonly laundryOrders: LaundryOrdersService,
    private readonly invoices: InvoicesService,
    private readonly writer: LaundryLogisticsLegWriter,
    private readonly reader: LaundryLogisticsReader,
    private readonly admins: AdminsService,
  ) {}

  // ---- commands and reads (alphabetical, the lint order) ----------------

  // `assignLaundryLogisticsStaff` (spec §4.5): `UNSCHEDULED`, `SCHEDULED`,
  // `EN_ROUTE`, `FAILED`; the status is unchanged. Setting the same value
  // is a no-op and refused. The account must be active, in the tenant, with
  // a tenant scope; an account already on the leg stays if disabled later.
  async assignStaff(
    c: AssignLaundryLogisticsStaffCommand,
  ): Promise<LaundryLogisticsEntity> {
    return this.runLegCommand(c, async (manager, order, leg) => {
      this.assertOrderOpen(order);
      this.policy.assert('assign staff', leg.status);
      const previous = leg.assignedStaffId;
      if (c.assignedStaffId === previous) {
        throw new BadRequestException(
          previous === null
            ? 'No staff member is assigned'
            : 'That staff member is already assigned',
        );
      }
      if (c.assignedStaffId !== null) {
        const staff = await this.admins.findAssignableStaff(
          manager,
          c.assignedStaffId,
          c.tenantId,
        );
        if (!staff) {
          throw new BadRequestException(
            `Staff member ${c.assignedStaffId} cannot be assigned`,
          );
        }
      }

      leg.assignedStaffId = c.assignedStaffId;
      await manager.save(leg);
      if (c.assignedStaffId === null) {
        await this.writer.appendEvent(
          manager,
          leg,
          E.STAFF_UNASSIGNED,
          c.actorId,
        );
        await this.writer.audit(
          c.actorId,
          'laundry_logistics.staff_unassigned',
          leg,
          { previousAssignedStaffId: previous },
        );
      } else {
        await this.writer.appendEvent(
          manager,
          leg,
          E.STAFF_ASSIGNED,
          c.actorId,
        );
        await this.writer.audit(
          c.actorId,
          'laundry_logistics.staff_assigned',
          leg,
          {
            assignedStaffId: c.assignedStaffId,
            previousAssignedStaffId: previous,
          },
        );
      }
    });
  }

  // `cancelLaundryLogisticsLeg` (spec §4.4, §4.5, §4.7). A collection leg
  // needs an `AWAITING_COLLECTION` order and moves it to `RECEIVED` (audit
  // `laundry_order.received_without_collection`); a return leg leaves the
  // order as it is. `scheduledAt` and the fee are kept.
  async cancel(
    c: LaundryLogisticsLegReasonCommand,
  ): Promise<LaundryLogisticsEntity> {
    const reason = this.normalizeReason(c.reason);
    return this.runLegCommand(c, async (manager, order, leg) => {
      this.assertOrderOpen(order);
      const target = this.policy.assert('cancel', leg.status);
      if (leg.direction === D.COLLECTION) {
        this.assertOrderStatusFor(order, leg, 'be cancelled');
      }

      leg.status = target;
      await manager.save(leg);
      await this.writer.appendEvent(
        manager,
        leg,
        E.CANCELLED,
        c.actorId,
        reason,
      );
      if (leg.direction === D.COLLECTION) {
        await this.laundryOrders.transitionForLogistics(manager, {
          actorId: c.actorId,
          orderId: order.id,
          tenantId: order.tenantId,
          action: 'laundry_order.received_without_collection',
          expectedStatus: O.AWAITING_COLLECTION,
          metadata: { legId: leg.id, reason },
          targetStatus: O.RECEIVED,
        });
      }
      await this.writer.audit(c.actorId, 'laundry_logistics.cancelled', leg, {
        reason,
      });
    });
  }

  // `changeLaundryLogisticsFee` (spec §4.5, §4.8). Any leg status; allowed
  // on a `COMPLETED` order; refused while the order has an active invoice
  // (the fee lock, read after the order lock).
  async changeFee(
    c: ChangeLaundryLogisticsFeeCommand,
  ): Promise<LaundryLogisticsEntity> {
    if (!isValidFee(c.feeMinorUnits)) {
      throw new BadRequestException(
        `feeMinorUnits must be an integer from 0 to ${MAX_FEE_MINOR_UNITS}`,
      );
    }
    return this.runLegCommand(c, async (manager, order, leg) => {
      this.assertOrderOpen(order, { allowCompleted: true });
      const previous = leg.feeMinorUnits;
      if (c.feeMinorUnits === previous) {
        throw new BadRequestException(
          `The fee is already ${formatPesos(previous)}`,
        );
      }
      await this.assertNoActiveInvoice(manager, order);

      leg.feeMinorUnits = c.feeMinorUnits;
      await manager.save(leg);
      await this.writer.appendEvent(manager, leg, E.FEE_CHANGED, c.actorId);
      await this.writer.audit(c.actorId, 'laundry_logistics.fee_changed', leg, {
        feeMinorUnits: c.feeMinorUnits,
        previousFeeMinorUnits: previous,
      });
    });
  }

  // `completeLaundryLogisticsLeg` (spec §4.4, §4.7): `EN_ROUTE → COMPLETED`,
  // sets `completedAt`, and moves the order in the same transaction —
  // collection `AWAITING_COLLECTION → RECEIVED` (`laundry_order.collected`),
  // return `AWAITING_DELIVERY → COMPLETED` (`laundry_order.completed`,
  // `{ via: 'return_delivery', legId }`).
  async complete(
    c: LaundryLogisticsLegCommand,
  ): Promise<LaundryLogisticsEntity> {
    return this.runLegCommand(c, async (manager, order, leg) => {
      this.assertOrderOpen(order);
      const target = this.policy.assert('complete', leg.status);
      this.assertOrderStatusFor(order, leg, 'complete');

      const completedAt = new Date();
      leg.status = target;
      leg.completedAt = completedAt;
      await manager.save(leg);
      await this.writer.appendEvent(manager, leg, E.COMPLETED, c.actorId);
      if (leg.direction === D.COLLECTION) {
        await this.laundryOrders.transitionForLogistics(manager, {
          actorId: c.actorId,
          orderId: order.id,
          tenantId: order.tenantId,
          action: 'laundry_order.collected',
          expectedStatus: O.AWAITING_COLLECTION,
          targetStatus: O.RECEIVED,
        });
      } else {
        await this.laundryOrders.transitionForLogistics(manager, {
          actorId: c.actorId,
          orderId: order.id,
          tenantId: order.tenantId,
          action: 'laundry_order.completed',
          expectedStatus: O.AWAITING_DELIVERY,
          metadata: { via: 'return_delivery', legId: leg.id },
          targetStatus: O.COMPLETED,
        });
      }
      await this.writer.audit(c.actorId, 'laundry_logistics.completed', leg, {
        completedAt: completedAt.toISOString(),
      });
    });
  }

  // `createLaundryReturnDeliveryLeg` (spec §4.5): a `DELIVERY` order whose
  // status is not final (nor `COMPLETED`), with no return leg yet. The
  // existence check runs under the order lock; the unique
  // `(tenantId, laundryOrderId, direction)` index backs it, and its
  // violation maps to the same `ConflictException`. A non-zero fee is
  // refused while the order has an active invoice; a zero fee is allowed
  // and the invoice is not touched.
  async createReturnDeliveryLeg(
    c: CreateLaundryReturnDeliveryLegCommand,
  ): Promise<LaundryLogisticsEntity> {
    // Validated before the transaction, as `changeFee` does, so an invalid
    // fee is never masked by the fee-lock refusal below.
    if (!isValidFee(c.feeMinorUnits)) {
      throw new BadRequestException(
        `feeMinorUnits must be an integer from 0 to ${MAX_FEE_MINOR_UNITS}`,
      );
    }
    try {
      return await this.dataSource.transaction((manager) =>
        runAuditInTransaction(manager, async () => {
          const order = await this.laundryOrders.lockOrderForLogistics(
            manager,
            c.laundryOrderId,
            c.tenantId,
          );
          if (order.fulfillmentType !== LaundryFulfillmentType.DELIVERY) {
            throw new BadRequestException(
              `A return delivery can be added only to a ${LaundryFulfillmentType.DELIVERY} order`,
            );
          }
          this.assertOrderOpen(order);
          const existing = await this.reader.findLeg(
            manager,
            order.id,
            order.tenantId,
            D.RETURN_DELIVERY,
          );
          if (existing) {
            throw new ConflictException(RETURN_LEG_EXISTS);
          }
          if (c.feeMinorUnits !== 0) {
            await this.assertNoActiveInvoice(manager, order);
          }
          return this.writer.createLeg(
            manager,
            {
              customerId: order.customerId,
              id: order.id,
              tenantId: order.tenantId,
            },
            D.RETURN_DELIVERY,
            {
              assignedStaffId: c.assignedStaffId,
              propertyId: c.propertyId,
              address: c.address,
              feeMinorUnits: c.feeMinorUnits,
              scheduledAt: c.scheduledAt,
            },
            c.actorId,
          );
        }),
      );
    } catch (error) {
      if (isPostgresUniqueViolation(error, UQ_ORDER_DIRECTION)) {
        throw new ConflictException(RETURN_LEG_EXISTS);
      }
      throw error;
    }
  }

  // `failLaundryLogisticsLeg` (spec §4.4, §4.5): `SCHEDULED`/`EN_ROUTE` →
  // `FAILED`, sets `lastFailureReason`; the order does not change.
  async fail(
    c: LaundryLogisticsLegReasonCommand,
  ): Promise<LaundryLogisticsEntity> {
    const reason = this.normalizeReason(c.reason);
    return this.runLegCommand(c, async (manager, order, leg) => {
      this.assertOrderOpen(order);
      const target = this.policy.assert('fail', leg.status);

      leg.status = target;
      leg.lastFailureReason = reason;
      await manager.save(leg);
      await this.writer.appendEvent(manager, leg, E.FAILED, c.actorId, reason);
      await this.writer.audit(c.actorId, 'laundry_logistics.failed', leg, {
        reason,
      });
    });
  }

  // The staff map of the order page's read (spec §4.9; plan decision m):
  // the assigned and acting accounts of the legs and events, in the
  // principal tenant, disabled ones included (`{ id, email, isActive }`).
  findStaff(tenantId: string, ids: readonly string[]): Promise<StaffSummary[]> {
    return this.admins.findStaffByIds(tenantId, ids);
  }

  listAssignableStaff(tenantId: string): Promise<StaffOption[]> {
    return this.admins.listAssignableStaff(tenantId);
  }

  listForOrder(orderId: string, tenantId: string): Promise<LegWithEvents[]> {
    return this.reader.listLegsWithEvents(orderId, tenantId);
  }

  // `scheduleLaundryLogisticsLeg` (spec §4.4, §4.5): `UNSCHEDULED` →
  // `SCHEDULED` (event `SCHEDULED`); `SCHEDULED`/`FAILED` → `SCHEDULED`
  // (event `RESCHEDULED`). A `SCHEDULED` leg's new time must differ.
  async schedule(
    c: ScheduleLaundryLogisticsLegCommand,
  ): Promise<LaundryLogisticsEntity> {
    if (
      !(c.scheduledAt instanceof Date) ||
      Number.isNaN(c.scheduledAt.getTime())
    ) {
      throw new BadRequestException('scheduledAt must be a valid date');
    }
    return this.runLegCommand(c, async (manager, order, leg) => {
      this.assertOrderOpen(order);
      const from = leg.status;
      const target = this.policy.assert('schedule', from);
      const previous = leg.scheduledAt;
      if (
        from === S.SCHEDULED &&
        previous !== null &&
        previous.getTime() === c.scheduledAt.getTime()
      ) {
        throw new BadRequestException(
          'The leg is already scheduled for that time',
        );
      }

      leg.status = target;
      leg.scheduledAt = c.scheduledAt;
      await manager.save(leg);
      if (from === S.UNSCHEDULED) {
        await this.writer.appendEvent(manager, leg, E.SCHEDULED, c.actorId);
        await this.writer.audit(c.actorId, 'laundry_logistics.scheduled', leg, {
          scheduledAt: c.scheduledAt.toISOString(),
        });
      } else {
        await this.writer.appendEvent(manager, leg, E.RESCHEDULED, c.actorId);
        await this.writer.audit(
          c.actorId,
          'laundry_logistics.rescheduled',
          leg,
          {
            previousScheduledAt: previous?.toISOString() ?? null,
            scheduledAt: c.scheduledAt.toISOString(),
          },
        );
      }
    });
  }

  // `startLaundryLogisticsLeg` (spec §4.4): `SCHEDULED → EN_ROUTE`, with the
  // direction's order status. Staff assignment is not required.
  async start(c: LaundryLogisticsLegCommand): Promise<LaundryLogisticsEntity> {
    return this.runLegCommand(c, async (manager, order, leg) => {
      this.assertOrderOpen(order);
      const target = this.policy.assert('start', leg.status);
      this.assertOrderStatusFor(order, leg, 'start');

      leg.status = target;
      await manager.save(leg);
      await this.writer.appendEvent(manager, leg, E.EN_ROUTE, c.actorId);
      await this.writer.audit(c.actorId, 'laundry_logistics.en_route', leg, {});
    });
  }

  // ---- internals ---------------------------------------------------------

  private async assertNoActiveInvoice(
    manager: EntityManager,
    order: LaundryOrderForLogistics,
  ): Promise<void> {
    if (
      await this.invoices.hasActiveInvoice(manager, order.id, order.tenantId)
    ) {
      throw new ConflictException(FEE_LOCK);
    }
  }

  // Check (1) of decision e (spec §4.7).
  private assertOrderOpen(
    order: LaundryOrderForLogistics,
    { allowCompleted = false }: { allowCompleted?: boolean } = {},
  ): void {
    if (
      FINAL_ORDER_STATUSES.has(order.status) &&
      !(allowCompleted && order.status === O.COMPLETED)
    ) {
      throw new BadRequestException(
        `Laundry order is ${order.status}; its logistics legs can no longer change`,
      );
    }
  }

  // Check (3) of decision e: the order status a leg needs (decision g).
  private assertOrderStatusFor(
    order: LaundryOrderForLogistics,
    leg: LaundryLogisticsEntity,
    action: 'be cancelled' | 'complete' | 'start',
  ): void {
    const required = ACTIVE_ORDER_STATUS[leg.direction];
    if (order.status !== required) {
      throw new BadRequestException(
        `A ${DIRECTION_LABEL[leg.direction]} leg can ${action} only while the order is ${required}`,
      );
    }
  }

  private normalizeReason(raw: string): string {
    const normalized = normalizeLegReason(raw);
    if (!normalized.ok) {
      throw new BadRequestException(
        normalized.error === 'empty'
          ? 'A reason is required'
          : `The reason must be at most ${REASON_MAX_LENGTH} characters`,
      );
    }
    return normalized.reason;
  }

  // Plan decision e's skeleton (spec §4.5 "resolve, lock order, re-read
  // leg, check, write"): resolve the leg by `{ id, tenantId }` to learn its
  // immutable `laundryOrderId`, lock the order row, re-read the leg under
  // `pessimistic_write`, then run the body; return the leg as written.
  private runLegCommand(
    c: LaundryLogisticsLegCommand,
    body: LegCommandBody,
  ): Promise<LaundryLogisticsEntity> {
    return this.dataSource.transaction((manager) =>
      runAuditInTransaction(manager, async () => {
        const where = { id: c.legId, tenantId: c.tenantId };
        const resolved = await manager.findOneBy(LaundryLogisticsEntity, where);
        if (!resolved) {
          throw new NotFoundException(
            `Laundry logistics leg ${c.legId} not found`,
          );
        }
        const order = await this.laundryOrders.lockOrderForLogistics(
          manager,
          resolved.laundryOrderId,
          c.tenantId,
        );
        const leg = await manager.findOneOrFail(LaundryLogisticsEntity, {
          lock: { mode: 'pessimistic_write' },
          where,
        });
        await body(manager, order, leg);
        return manager.findOneByOrFail(LaundryLogisticsEntity, where);
      }),
    );
  }
}
