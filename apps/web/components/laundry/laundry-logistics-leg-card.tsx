'use client';

import type { LaundryLogisticsLegFragment, Role } from '@clensy/client';
import { Button, StatusBadge, type StatusTone } from '@clensy/ui';
import {
  isLegInactive,
  laundryLogisticsLegActions,
  useClensyTranslations,
  type LaundryLogisticsStatus,
  type LaundryOrderStatus,
  type LegAction,
} from '@clensy/web';
import { useId, type ReactNode } from 'react';
import { formatMinorUnits } from '../../lib/format-price';
import { formatManilaDateTime } from '../../lib/manila-time';

type Leg = LaundryLogisticsLegFragment;
type LegEvent = Leg['events'][number];
type Staff = { email: string; isActive: boolean };
type Translate = (key: string) => string;

const LEG_STATUS_TONE: Readonly<Record<LaundryLogisticsStatus, StatusTone>> = {
  CANCELLED: 'neutral',
  COMPLETED: 'success',
  EN_ROUTE: 'warning',
  FAILED: 'danger',
  SCHEDULED: 'neutral',
  UNSCHEDULED: 'neutral',
};

export interface LaundryLogisticsLegCardProps {
  leg: Leg;
  orderStatus: LaundryOrderStatus;
  role: Role | undefined;
  // The order has an active invoice: Change fee is disabled (spec §4.8 D10).
  hasActiveInvoice: boolean;
  invoicesUnresolved?: boolean;
  // Another mutation holds the page lock, or a leg command is running.
  disabled: boolean;
  // The last run's failure for this leg, shown under its actions.
  error: string | null;
  onAction: (action: LegAction) => void;
}

// A staff member's email, marked when the account is disabled (spec §4.13,
// Review Focus 4).
function staffLabel(staff: Staff, t: Translate): string {
  return staff.isActive ? staff.email : `${staff.email} (${t('logistics.disabled')})`;
}

function time(value: unknown): string {
  return formatManilaDateTime(value as string);
}

// One leg on the order page (#42 spec §4.13): its facts, the actions
// `laundryLogisticsLegActions` returns (rendered as returned, never
// re-derived), and its history oldest first. A leg of a closed order is
// inactive: the note shows whatever the leg's own status ("a leg of a closed
// order is shown as inactive"), and the rules offer it no command, except
// Change fee on a COMPLETED order (spec §4.7: a fee can be corrected after a
// void).
export function LaundryLogisticsLegCard({
  disabled,
  error,
  hasActiveInvoice,
  invoicesUnresolved = false,
  leg,
  onAction,
  orderStatus,
  role,
}: LaundryLogisticsLegCardProps) {
  const t = useClensyTranslations('laundry');
  const feeHintId = useId();
  const inactive = isLegInactive(leg, orderStatus);
  const actions = laundryLogisticsLegActions(
    { assignedStaffId: leg.assignedStaff?.id ?? null, direction: leg.direction, status: leg.status },
    { status: orderStatus },
    role,
    hasActiveInvoice || invoicesUnresolved,
  );
  const feeLocked = actions.some((view) => view.disabledReason === 'activeInvoice');
  const { address } = leg;

  return (
    <article data-leg-card={leg.direction} className="flex flex-col gap-4 rounded-md border border-slate-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">{t(`logistics.direction.${leg.direction}`)}</h3>
        <StatusBadge label={t(`logistics.status.${leg.status}`)} tone={LEG_STATUS_TONE[leg.status]} />
      </div>

      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Fact term={t('logistics.address.label')}>
          <span className="block">{address.addressLabel}</span>
          <span className="block font-normal">{address.addressLine1}</span>
          {address.addressLine2 ? <span className="block font-normal">{address.addressLine2}</span> : null}
          <span className="block font-normal">
            {address.city}, {address.region} {address.postalCode}
          </span>
          {address.accessNotes ? <span className="block font-normal text-slate-600">{address.accessNotes}</span> : null}
        </Fact>
        <Fact term={t('logistics.fee')}>{formatMinorUnits(leg.feeMinorUnits)}</Fact>
        <Fact term={t('logistics.scheduledAt')}>{leg.scheduledAt ? time(leg.scheduledAt) : t('logistics.timeNone')}</Fact>
        <Fact term={t('logistics.staff')}>{leg.assignedStaff ? staffLabel(leg.assignedStaff, t) : t('logistics.staffNone')}</Fact>
        {leg.completedAt ? <Fact term={t('logistics.completedAt')}>{time(leg.completedAt)}</Fact> : null}
        {leg.lastFailureReason ? <Fact term={t('logistics.lastFailure')}>{leg.lastFailureReason}</Fact> : null}
      </dl>

      {inactive ? (
        <p className="text-sm text-slate-600">
          {t(orderStatus === 'COMPLETED' && actions.some((view) => view.action === 'changeFee') ? 'logistics.inactiveCompleted' : 'logistics.inactive')}
        </p>
      ) : null}

      {actions.length > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap gap-2">
            {actions.map((view) => (
              <Button
                key={view.action}
                type="button"
                variant={view.action === 'cancel' || view.action === 'fail' ? 'secondary' : 'default'}
                disabled={disabled || view.disabledReason !== undefined}
                aria-describedby={view.disabledReason ? feeHintId : undefined}
                onClick={() => onAction(view.action)}
              >
                {t(`logistics.actions.${view.action}`)}
              </Button>
            ))}
          </div>
          {feeLocked ? (
            <p id={feeHintId} className="text-sm text-slate-600">
              {t(hasActiveInvoice ? 'logistics.feeLocked' : 'logistics.feeLockUnknown')}
            </p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      ) : null}

      <History events={leg.events} t={t} />
    </article>
  );
}

function Fact({ children, term }: { children: ReactNode; term: string }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-slate-500">{term}</dt>
      <dd className="font-medium text-slate-900">{children}</dd>
    </div>
  );
}

// What an event changed, from the state it records (spec §4.6: each row is
// the leg's state after the change).
function eventDetail(event: LegEvent, t: Translate): string | null {
  switch (event.type) {
    case 'CREATED':
    case 'FEE_CHANGED':
      return t('logistics.history.feeChanged').replace('{fee}', () => formatMinorUnits(event.feeMinorUnits));
    case 'SCHEDULED':
    case 'RESCHEDULED':
      return event.scheduledAt
        ? t('logistics.history.scheduledFor').replace('{time}', () => time(event.scheduledAt))
        : null;
    case 'STAFF_ASSIGNED':
      return event.assignedStaff
        ? t('logistics.history.staffAssigned').replace('{staff}', () => staffLabel(event.assignedStaff!, t))
        : null;
    case 'FAILED':
    case 'CANCELLED':
      return event.reason ? `${t('logistics.reason')}: ${event.reason}` : null;
    case 'COMPLETED':
    case 'EN_ROUTE':
    case 'STAFF_UNASSIGNED':
      return null;
  }
}

// The leg's history, oldest first by `sequence` (spec §4.6: events of one
// transaction share `occurredAt`).
function History({ events, t }: { events: readonly LegEvent[]; t: Translate }) {
  const ordered = [...events].sort((a, b) => a.sequence - b.sequence);
  return (
    <div data-history className="flex flex-col gap-2">
      <h4 className="text-sm font-semibold text-slate-900">{t('logistics.history.title')}</h4>
      {ordered.length === 0 ? (
        <p className="text-sm text-slate-600">{t('logistics.history.empty')}</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {ordered.map((event) => {
            const detail = eventDetail(event, t);
            return (
              <li key={event.id} className="flex flex-col gap-0.5 text-sm">
                <span className="font-medium text-slate-900">
                  {t(`logistics.event.${event.type}`)}
                  {detail ? <span className="font-normal text-slate-700"> · {detail}</span> : null}
                </span>
                <span className="text-slate-600">
                  {t('logistics.history.by').replace('{actor}', () => staffLabel(event.actorStaff, t))} · {time(event.occurredAt)}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
