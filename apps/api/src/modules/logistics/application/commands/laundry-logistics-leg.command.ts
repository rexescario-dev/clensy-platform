// Shared shape of every leg command (Laundry Logistics spec §4.5).
// `actorId` is the authenticated caller: it becomes the event's
// `actorStaffId` and the audit actor, never the leg's assignment (spec
// §4.6). `tenantId` is the principal's tenant (`requireTenantId`): the leg
// is resolved by `{ id, tenantId }`, so another tenant's leg is missing.
export interface LaundryLogisticsLegCommand {
  actorId: string;
  legId: string;
  tenantId: string;
}
