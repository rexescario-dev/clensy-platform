import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import type { JsonValue } from '../../../../platform/audit/domain/json-value';
import { AUDIT_LOGGER } from '../../../../platform/audit/application/audit-logger.port';
import type { AuditLogger } from '../../../../platform/audit/application/audit-logger.port';
import { tenantAuditTags } from '../../../../platform/audit/application/audit-tags';
import { AdminsService } from '../../../admins/application/services/admins.service';
import { PropertiesService } from '../../../customers/application/services/properties.service';
import {
  LaundryLogisticsAddressSnapshot,
  normalizeAddressSnapshot,
  RawAddress,
} from '../../domain/laundry-logistics-address';
import { LaundryLogisticsDirection } from '../../domain/laundry-logistics-direction';
import { LaundryLogisticsEventType } from '../../domain/laundry-logistics-event-type';
import {
  isValidFee,
  MAX_FEE_MINOR_UNITS,
} from '../../domain/laundry-logistics-fee';
import { LaundryLogisticsStatus } from '../../domain/laundry-logistics-status';
import { LogisticsOrderRef } from '../../domain/logistics-order-ref';
import { LaundryLogisticsEventEntity } from '../../infrastructure/persistence/laundry-logistics-event.entity';
import { LaundryLogisticsEntity } from '../../infrastructure/persistence/laundry-logistics.entity';

// Exactly one of `propertyId` / `address` (spec §4.3).
export interface LegCreateInput {
  propertyId?: string;
  address?: RawAddress;
  feeMinorUnits: number;
  scheduledAt?: Date | null;
  assignedStaffId?: string | null;
}

// The leg state an event row records (spec §4.6). `appendEvent` copies it
// from the leg as it stands; creation overrides it for its earlier steps.
export type LegEventState = Partial<
  Pick<
    LaundryLogisticsEntity,
    'assignedStaffId' | 'feeMinorUnits' | 'scheduledAt' | 'status'
  >
>;

export type LaundryLogisticsAuditVerb =
  | 'cancelled'
  | 'completed'
  | 'created'
  | 'en_route'
  | 'failed'
  | 'fee_changed'
  | 'rescheduled'
  | 'scheduled'
  | 'staff_assigned'
  | 'staff_unassigned';

export type LaundryLogisticsAuditAction =
  `laundry_logistics.${LaundryLogisticsAuditVerb}`;

const ENTITY_TYPE = 'laundry_logistics';

const RULE_TEXT: Readonly<Record<'required' | 'tooLong', string>> = {
  required: 'required',
  tooLong: 'too long',
};

// The logistics core's only writer of leg and event rows (Laundry Logistics
// spec §4.1, §4.5, §4.6, §4.12; plan decisions a, b, h, i, j). Every method
// takes the caller's `EntityManager`: it runs inside the caller's
// transaction (laundry's intake, the logistics commands), which holds the
// order row lock and wraps the work in `runAuditInTransaction`. It takes a
// plain `LogisticsOrderRef`, never a laundry type (decision b).
@Injectable()
export class LaundryLogisticsLegWriter {
  constructor(
    private readonly properties: PropertiesService,
    private readonly admins: AdminsService,
    @Inject(AUDIT_LOGGER) private readonly auditLogger: AuditLogger,
  ) {}

  // Appends one history row (spec §4.6; decision i). The row copies the
  // leg's `status`, `scheduledAt`, `assignedStaffId` and `feeMinorUnits` as
  // they stand after the write, unless `stateOverride` names a value.
  // `actorStaffId` is always the authenticated caller. No code path updates
  // or deletes an event.
  async appendEvent(
    manager: EntityManager,
    leg: LaundryLogisticsEntity,
    type: LaundryLogisticsEventType,
    actorStaffId: string,
    reason: string | null = null,
    stateOverride: LegEventState = {},
  ): Promise<LaundryLogisticsEventEntity> {
    const state = {
      assignedStaffId: leg.assignedStaffId,
      feeMinorUnits: leg.feeMinorUnits,
      scheduledAt: leg.scheduledAt,
      status: leg.status,
      ...stateOverride,
    };
    const event = manager.create(LaundryLogisticsEventEntity, {
      ...state,
      actorStaffId,
      legId: leg.id,
      tenantId: leg.tenantId,
      reason,
      sequence: await this.nextSequence(manager, leg.id),
      type,
    });
    await manager.save(event);
    return event;
  }

  // One `laundry_logistics.<verb>` audit event per command (spec §4.12;
  // decision j). Metadata always carries `{ laundryOrderId, direction }`;
  // dates are passed as ISO strings by the caller.
  async audit(
    actorId: string,
    action: LaundryLogisticsAuditAction,
    leg: Pick<
      LaundryLogisticsEntity,
      'direction' | 'id' | 'laundryOrderId' | 'tenantId'
    >,
    metadata: Record<string, JsonValue>,
  ): Promise<void> {
    await this.auditLogger.log({
      actorId,
      entityId: leg.id,
      action,
      entityType: ENTITY_TYPE,
      metadata: {
        ...metadata,
        direction: leg.direction,
        laundryOrderId: leg.laundryOrderId,
      },
      ...tenantAuditTags(leg.tenantId),
    });
  }

  // Creates one leg (spec §4.5 "create"). Checks, in order: exactly one
  // address source, the fee, the scheduled time, the staff account, then
  // resolves and normalizes the address. Nothing is written before every
  // check passed. Inserts the leg in its final state, appends `CREATED`
  // (then `SCHEDULED`, then `STAFF_ASSIGNED` when given), each with the
  // state after its own step (decision i), and audits
  // `laundry_logistics.created` (decision j).
  async createLeg(
    manager: EntityManager,
    order: LogisticsOrderRef,
    direction: LaundryLogisticsDirection,
    input: LegCreateInput,
    actorStaffId: string,
  ): Promise<LaundryLogisticsEntity> {
    const hasProperty = input.propertyId != null;
    const hasAddress = input.address != null;
    if (hasProperty === hasAddress) {
      throw new BadRequestException(
        'Provide exactly one of propertyId or address',
      );
    }
    if (!isValidFee(input.feeMinorUnits)) {
      throw new BadRequestException(
        `feeMinorUnits must be an integer from 0 to ${MAX_FEE_MINOR_UNITS}`,
      );
    }
    const scheduledAt = input.scheduledAt ?? null;
    if (scheduledAt !== null && Number.isNaN(scheduledAt.getTime())) {
      throw new BadRequestException('scheduledAt must be a valid date');
    }
    const assignedStaffId = input.assignedStaffId ?? null;
    if (assignedStaffId !== null) {
      const staff = await this.admins.findAssignableStaff(
        manager,
        assignedStaffId,
        order.tenantId,
      );
      if (!staff) {
        throw new BadRequestException(
          `Staff member ${assignedStaffId} cannot be assigned`,
        );
      }
    }

    const { address, sourcePropertyId } = await this.resolveAddress(
      manager,
      order,
      input,
    );

    const leg = manager.create(LaundryLogisticsEntity, {
      ...address,
      assignedStaffId,
      laundryOrderId: order.id,
      sourcePropertyId,
      tenantId: order.tenantId,
      completedAt: null,
      direction,
      feeMinorUnits: input.feeMinorUnits,
      lastFailureReason: null,
      scheduledAt,
      status:
        scheduledAt === null
          ? LaundryLogisticsStatus.UNSCHEDULED
          : LaundryLogisticsStatus.SCHEDULED,
    });
    await manager.save(leg);

    await this.appendEvent(
      manager,
      leg,
      LaundryLogisticsEventType.CREATED,
      actorStaffId,
      null,
      {
        assignedStaffId: null,
        scheduledAt: null,
        status: LaundryLogisticsStatus.UNSCHEDULED,
      },
    );
    if (scheduledAt !== null) {
      await this.appendEvent(
        manager,
        leg,
        LaundryLogisticsEventType.SCHEDULED,
        actorStaffId,
        null,
        {
          assignedStaffId: null,
          scheduledAt,
          status: LaundryLogisticsStatus.SCHEDULED,
        },
      );
    }
    if (assignedStaffId !== null) {
      await this.appendEvent(
        manager,
        leg,
        LaundryLogisticsEventType.STAFF_ASSIGNED,
        actorStaffId,
      );
    }

    await this.audit(actorStaffId, 'laundry_logistics.created', leg, {
      assignedStaffId,
      sourcePropertyId,
      feeMinorUnits: leg.feeMinorUnits,
      scheduledAt: scheduledAt?.toISOString() ?? null,
    });

    return leg;
  }

  // ---- internals ---------------------------------------------------------

  // Decision h: the leg's highest sequence plus one, read inside the
  // transaction after the order lock, once per appended event (so several
  // events of one command take consecutive values). Every event writer
  // holds the order lock, so this is race-free;
  // `uq_laundry_logistics_event_leg_sequence` turns a bug into a loud
  // failure.
  private async nextSequence(
    manager: EntityManager,
    legId: string,
  ): Promise<number> {
    const rows: Array<{ next: number | string }> = await manager.query(
      'SELECT COALESCE(MAX("sequence"), 0) + 1 AS "next" FROM "laundry_logistics_event_entity" WHERE "legId" = $1',
      [legId],
    );
    return Number(rows[0].next);
  }

  // Spec §4.3: a typed address is normalized as given; a property is read
  // inside the transaction, scoped by tenant, required to belong to the
  // order's customer (else `NotFoundException`, fail closed), then its
  // fields are trimmed and validated by the same rules. Never truncated.
  private async resolveAddress(
    manager: EntityManager,
    order: LogisticsOrderRef,
    input: LegCreateInput,
  ): Promise<{
    address: LaundryLogisticsAddressSnapshot;
    sourcePropertyId: string | null;
  }> {
    if (input.address != null) {
      const result = normalizeAddressSnapshot(input.address);
      if (!result.ok) {
        throw new BadRequestException(
          `Address field ${result.field} is not valid: ${RULE_TEXT[result.rule]}`,
        );
      }
      return { address: result.address, sourcePropertyId: null };
    }

    const propertyId = input.propertyId as string;
    const property = await this.properties.getPropertyForCopy(
      manager,
      propertyId,
      order.tenantId,
    );
    if (!property || property.customerId !== order.customerId) {
      throw new NotFoundException(`Property ${propertyId} not found`);
    }
    const result = normalizeAddressSnapshot({
      accessNotes: property.accessNotes,
      addressLabel: property.label,
      addressLine1: property.addressLine1,
      addressLine2: property.addressLine2,
      city: property.city,
      postalCode: property.postalCode,
      region: property.region,
    });
    if (!result.ok) {
      throw new BadRequestException(
        `Saved address field ${result.field} is not valid for delivery: ${RULE_TEXT[result.rule]}`,
      );
    }
    return { address: result.address, sourcePropertyId: property.id };
  }
}
