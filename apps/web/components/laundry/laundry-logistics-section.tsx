'use client';

import { useAssignableLaundryLogisticsStaffQuery, type LaundryLogisticsLegInput, type Role } from '@clensy/client';
import { Button, LoadingState } from '@clensy/ui';
import {
  canAssignLaundryLogisticsStaff,
  isLegInactive,
  useClensyTranslations,
  type LaundryFulfillmentType,
  type LaundryOrderStatus,
  type LegAction,
} from '@clensy/web';
import { useState } from 'react';
import type { LaundryLogisticsPayloads, LaundryLogisticsState } from '../../lib/use-laundry-logistics';
import { LaundryLogisticsLegCard } from './laundry-logistics-leg-card';
import { AddReturnDeliveryDialog, LaundryLogisticsLegDialog, type LegDialogAction } from './laundry-logistics-leg-dialogs';

export interface LaundryLogisticsSectionProps {
  order: { customerId: string; fulfillmentType: LaundryFulfillmentType; id: string; status: LaundryOrderStatus };
  role: Role | undefined;
  logistics: LaundryLogisticsState;
  // The order has an active invoice: Change fee is disabled (spec §4.8 D10).
  hasActiveInvoice: boolean;
  // The invoices have not resolved (loading or failed): the lock is unknown,
  // so Change fee stays disabled with its own hint.
  invoicesUnresolved?: boolean;
  // Another mutation on the page holds the lock (#165).
  locked: boolean;
}

type OpenDialog = { action: 'addReturn' } | { action: LegDialogAction; legId: string } | null;

// Spec §4.5: a return leg can be added to a DELIVERY order that has none,
// while the order is neither final nor COMPLETED, by the roles that operate
// legs (the same set that may assign staff, spec §4.9). The final-status set
// is the shared one (`isLegInactive`, which includes COMPLETED).
export function canAddReturnDelivery(
  order: { fulfillmentType: LaundryFulfillmentType; status: LaundryOrderStatus },
  legs: readonly { direction: string }[],
  role: Role | undefined,
): boolean {
  return (
    order.fulfillmentType === 'DELIVERY' &&
    !legs.some((leg) => leg.direction === 'RETURN_DELIVERY') &&
    canAssignLaundryLogisticsStaff(role) &&
    !isLegInactive({ direction: 'RETURN_DELIVERY', status: 'UNSCHEDULED' }, order.status)
  );
}

// The Logistics section of the order page (#42 spec §4.13): one card per
// leg, `COLLECTION` first as the server returns them, then "Add return
// delivery" when it applies. Commands run through `useLaundryLogistics`;
// Start runs at once, every other command through its dialog.
export function LaundryLogisticsSection({ hasActiveInvoice, invoicesUnresolved, locked, logistics, order, role }: LaundryLogisticsSectionProps) {
  const t = useClensyTranslations('laundry');
  const canAssign = canAssignLaundryLogisticsStaff(role);
  const staffQuery = useAssignableLaundryLogisticsStaffQuery({ skip: !canAssign });
  const staffOptions = staffQuery.data?.assignableLaundryLogisticsStaff ?? [];
  const [open, setOpen] = useState<OpenDialog>(null);
  const { legs } = logistics;

  if (legs === undefined) {
    return logistics.loadFailed ? (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className="text-sm text-red-600">
          {t('logistics.error.load')}
        </p>
        <Button type="button" variant="secondary" onClick={logistics.refetch}>
          {t('logistics.retry')}
        </Button>
      </div>
    ) : (
      <LoadingState />
    );
  }

  const busy = locked || logistics.pending;
  const openLeg = open !== null && open.action !== 'addReturn' ? legs.find((leg) => leg.id === open.legId) : undefined;
  // A dialog's own failure shows inside it; any other shows on its leg.
  const dialogError = open !== null && logistics.error?.action === open.action ? logistics.error.message : null;

  function request(action: LegAction, legId: string) {
    if (action === 'start') {
      void logistics.run('start', legId);
      return;
    }
    logistics.clearError();
    setOpen({ action, legId });
  }

  async function submitLeg<A extends LegDialogAction>(action: A, legId: string, payload: LaundryLogisticsPayloads[A]) {
    const run = logistics.run as (action: A, legId: string, ...rest: unknown[]) => Promise<boolean>;
    const ok = await (payload === undefined ? run(action, legId) : run(action, legId, payload));
    if (ok) setOpen(null);
  }

  async function submitReturn(input: LaundryLogisticsLegInput) {
    if (await logistics.run('addReturn', null, input)) setOpen(null);
  }

  return (
    <div className="flex flex-col gap-4">
      {legs.map((leg) => (
        <LaundryLogisticsLegCard
          key={leg.id}
          disabled={busy}
          error={open === null && logistics.error?.legId === leg.id ? logistics.error.message : null}
          hasActiveInvoice={hasActiveInvoice}
          invoicesUnresolved={invoicesUnresolved}
          leg={leg}
          orderStatus={order.status}
          role={role}
          onAction={(action) => request(action, leg.id)}
        />
      ))}
      {canAddReturnDelivery(order, legs, role) ? (
        <div className="flex flex-col gap-2">
          <div>
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                logistics.clearError();
                setOpen({ action: 'addReturn' });
              }}
            >
              {t('logistics.addReturn.action')}
            </Button>
          </div>
          {open === null && logistics.error?.action === 'addReturn' ? (
            <p role="alert" className="text-sm text-red-600">
              {logistics.error.message}
            </p>
          ) : null}
        </div>
      ) : null}
      {open?.action === 'addReturn' ? (
        <AddReturnDeliveryDialog
          customerId={order.customerId}
          error={dialogError}
          staffOptions={canAssign ? staffOptions : null}
          submitting={logistics.pending}
          onClose={() => setOpen(null)}
          onSubmit={(input) => void submitReturn(input)}
        />
      ) : null}
      {open !== null && open.action !== 'addReturn' && openLeg ? (
        <LaundryLogisticsLegDialog
          action={open.action}
          error={dialogError}
          leg={openLeg}
          staffOptions={staffOptions}
          submitting={logistics.pending}
          onClose={() => setOpen(null)}
          onSubmit={(action, payload) => void submitLeg(action, openLeg.id, payload)}
        />
      ) : null}
    </div>
  );
}
