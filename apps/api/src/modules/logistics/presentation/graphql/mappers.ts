import type { StaffSummary } from '../../../admins/application/services/admins.service';
import type { LegWithEvents } from '../../application/services/laundry-logistics-reader';
import {
  LaundryLogisticsEventType,
  LaundryLogisticsStaffType,
  LaundryLogisticsType,
} from './logistics.types';

export type StaffById = ReadonlyMap<string, StaffSummary>;

// Every staff id a leg tree names, in first-seen order: the leg's
// assignment, then each event's assignment and actor.
export function staffIdsOf(legs: readonly LegWithEvents[]): string[] {
  const ids = new Set<string>();
  for (const { events, leg } of legs) {
    if (leg.assignedStaffId) ids.add(leg.assignedStaffId);
    for (const event of events) {
      if (event.assignedStaffId) ids.add(event.assignedStaffId);
      ids.add(event.actorStaffId);
    }
  }
  return [...ids];
}

// Plan decision m: the leg tree, built from plain rows; no `tenantId`.
export function toLaundryLogisticsType(
  { events, leg }: LegWithEvents,
  staffById: StaffById,
): LaundryLogisticsType {
  return {
    id: leg.id,
    laundryOrderId: leg.laundryOrderId,
    sourcePropertyId: leg.sourcePropertyId,
    address: {
      accessNotes: leg.accessNotes,
      addressLabel: leg.addressLabel,
      addressLine1: leg.addressLine1,
      addressLine2: leg.addressLine2,
      city: leg.city,
      postalCode: leg.postalCode,
      region: leg.region,
    },
    assignedStaff: toOptionalStaff(staffById, leg.assignedStaffId),
    completedAt: leg.completedAt,
    createdAt: leg.createdAt,
    direction: leg.direction,
    events: events.map((event): LaundryLogisticsEventType => ({
      id: event.id,
      actorStaff: toStaff(staffById, event.actorStaffId),
      assignedStaff: toOptionalStaff(staffById, event.assignedStaffId),
      feeMinorUnits: event.feeMinorUnits,
      occurredAt: event.occurredAt,
      reason: event.reason,
      scheduledAt: event.scheduledAt,
      sequence: event.sequence,
      status: event.status,
      type: event.type,
    })),
    feeMinorUnits: leg.feeMinorUnits,
    lastFailureReason: leg.lastFailureReason,
    scheduledAt: leg.scheduledAt,
    status: leg.status,
    updatedAt: leg.updatedAt,
  };
}

export function toStaffById(staff: readonly StaffSummary[]): StaffById {
  return new Map(staff.map((member) => [member.id, member]));
}

function toOptionalStaff(
  staffById: StaffById,
  id: string | null,
): LaundryLogisticsStaffType | null {
  return id === null ? null : toStaff(staffById, id);
}

function toStaff(staffById: StaffById, id: string): LaundryLogisticsStaffType {
  const member = staffById.get(id);
  // The composite tenant FKs make every referenced account a row of the
  // same tenant; a miss is a programming error, not a user error.
  if (!member) {
    throw new Error(`Staff account ${id} of a logistics leg was not loaded`);
  }
  return { id: member.id, email: member.email, isActive: member.isActive };
}
