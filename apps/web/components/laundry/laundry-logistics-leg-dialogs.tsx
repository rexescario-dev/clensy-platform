'use client';

import { useCustomerPropertiesQuery, type LaundryLogisticsLegFragment, type LaundryLogisticsLegInput } from '@clensy/client';
import { FormDialog, FormField } from '@clensy/ui';
import { useClensyTranslations } from '@clensy/web';
import { useId, useState } from 'react';
import { get, useForm, type FieldErrors, type FieldError, type Resolver } from 'react-hook-form';
import {
  buildReceiveLaundryOrderInput,
  createLaundryOrderDefaults,
  manilaInstant,
  parseLogisticsFee,
  validateLaundryLogisticsFields,
  CREATE_LAUNDRY_ORDER_FORM_FIELDS,
  type CreateLaundryOrderFormValues,
} from '../../lib/create-laundry-order-form';
import { toEditableAmount } from '../../lib/format-price';
import { validateVoidReason } from '../../lib/invoice-voiding';
import { toManilaDateTimeLocal } from '../../lib/manila-time';
import type { LaundryLogisticsPayloads } from '../../lib/use-laundry-logistics';
import {
  LaundryLogisticsLegFields,
  legFieldFocusIds,
  SAVED_ADDRESS_PAGE_LIMIT,
  type SavedAddressState,
  type StaffOption,
} from './laundry-logistics-address-fields';

type Leg = LaundryLogisticsLegFragment;
type Translate = (key: string) => string;

// The leg commands that open a dialog first (spec §4.13). Start runs at once.
export type LegDialogAction = 'assignStaff' | 'cancel' | 'changeFee' | 'complete' | 'fail' | 'reschedule' | 'schedule';

interface CommonProps {
  // The server message of the last failed attempt, shown inline.
  error: string | null;
  onClose: () => void;
  submitting: boolean;
}

export interface LaundryLogisticsLegDialogProps extends CommonProps {
  action: LegDialogAction;
  leg: Leg;
  // The assignable staff (the Assign staff dialog only).
  staffOptions: readonly StaffOption[];
  onSubmit: <A extends LegDialogAction>(action: A, payload: LaundryLogisticsPayloads[A]) => void;
}

function ServerError({ error }: { error: string | null }) {
  return error ? (
    <p role="alert" className="text-sm text-red-600">
      {error}
    </p>
  ) : null;
}

// The dialog for one leg command. Complete is a plain confirmation; Mark
// failed and Cancel leg are confirmations with a required reason; the rest
// are small forms. Each sends only what its command takes.
export function LaundryLogisticsLegDialog(props: LaundryLogisticsLegDialogProps) {
  const t = useClensyTranslations('laundry');
  switch (props.action) {
    case 'complete':
      return <CompleteDialog {...props} t={t} />;
    case 'fail':
    case 'cancel':
      return <ReasonDialog {...props} action={props.action} t={t} />;
    case 'schedule':
    case 'reschedule':
      return <TimeDialog {...props} action={props.action} t={t} />;
    case 'assignStaff':
      return <StaffDialog {...props} t={t} />;
    case 'changeFee':
      return <FeeDialog {...props} t={t} />;
  }
}

type DialogProps = LaundryLogisticsLegDialogProps & { t: Translate };

const DIRECTION_SUFFIX = { COLLECTION: 'Collection', RETURN_DELIVERY: 'ReturnDelivery' } as const;

// A confirmation with no input. It is a `FormDialog` so the server error can
// render in its own `role="alert"` element (`ConfirmDialog` has no slot).
function CompleteDialog({ error, leg, onClose, onSubmit, submitting, t }: DialogProps) {
  return (
    <FormDialog
      open
      title={t('logistics.actions.complete')}
      submitLabel={t('logistics.actions.complete')}
      submitting={submitting}
      onClose={onClose}
      onSubmit={() => onSubmit('complete', undefined)}
    >
      <p className="text-sm text-slate-600">{t(`logistics.confirm.complete${DIRECTION_SUFFIX[leg.direction]}`)}</p>
      <ServerError error={error} />
    </FormDialog>
  );
}

// Mark failed and Cancel leg (spec §4.5): a reason, trimmed, 1–500
// characters counted as code points — the #222 void-reason rule, so its
// validator is reused. A collection cancellation says the order will be
// marked received; every cancellation says the fee is kept.
function ReasonDialog({ action, error, leg, onClose, onSubmit, submitting, t }: DialogProps & { action: 'cancel' | 'fail' }) {
  const prefix = useId();
  const [reason, setReason] = useState('');
  const [invalid, setInvalid] = useState<'empty' | 'tooLong' | null>(null);
  const reasonId = `${prefix}-reason`;
  const countId = `${prefix}-count`;
  const noteId = `${prefix}-note`;
  const invalidId = `${prefix}-invalid`;
  const note = action === 'fail' ? t('logistics.confirm.fail') : t(`logistics.confirm.cancel${DIRECTION_SUFFIX[leg.direction]}`);

  function submit() {
    const problem = validateVoidReason(reason);
    setInvalid(problem);
    if (problem === null) onSubmit(action, { reason: reason.trim() });
  }

  return (
    <FormDialog open title={t(`logistics.actions.${action}`)} submitLabel={t(`logistics.actions.${action}`)} submitting={submitting} onClose={onClose} onSubmit={submit}>
      <p id={noteId} className="text-sm text-slate-700">
        {note}
      </p>
      <div className="flex flex-col gap-1">
        <label htmlFor={reasonId} className="text-sm font-medium text-slate-700">
          {t('logistics.reason')}
        </label>
        <textarea
          id={reasonId}
          name="logistics-reason"
          rows={3}
          value={reason}
          aria-required
          aria-invalid={invalid ? true : undefined}
          aria-describedby={invalid ? `${invalidId} ${countId} ${noteId}` : `${countId} ${noteId}`}
          className={[
            'rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400',
            invalid ? 'border-red-500' : 'border-slate-300',
          ].join(' ')}
          onChange={(event) => {
            setReason(event.target.value);
            setInvalid(null);
          }}
        />
        <p id={countId} className="text-right text-xs text-slate-600" aria-live="polite">
          {t('logistics.reasonCount').replace('{count}', String([...reason.trim()].length))}
        </p>
        {invalid ? (
          <p id={invalidId} className="text-sm text-red-600">
            {t(invalid === 'empty' ? 'logistics.error.reasonRequired' : 'logistics.error.reasonTooLong')}
          </p>
        ) : null}
      </div>
      <ServerError error={error} />
    </FormDialog>
  );
}

// Schedule and Reschedule: a Manila wall time, sent as an instant with
// +08:00 (decision ab). No past or future restriction (spec §4.5).
function TimeDialog({ action, error, leg, onClose, onSubmit, submitting, t }: DialogProps & { action: 'reschedule' | 'schedule' }) {
  const prefix = useId();
  const [value, setValue] = useState(leg.scheduledAt ? toManilaDateTimeLocal(leg.scheduledAt as string) : '');
  const [invalid, setInvalid] = useState(false);

  function submit() {
    const instant = manilaInstant(value);
    setInvalid(instant === null);
    if (instant !== null) onSubmit(action, { scheduledAt: instant });
  }

  return (
    <FormDialog open title={t(`logistics.actions.${action}`)} submitLabel={t(`logistics.actions.${action}`)} submitting={submitting} onClose={onClose} onSubmit={submit}>
      <FormField
        label={t('logistics.time')}
        name={`${prefix}-scheduled-at`}
        type="datetime-local"
        required
        value={value}
        error={invalid ? t('logistics.error.timeInvalid') : undefined}
        onChange={(event) => {
          setValue(event.target.value);
          setInvalid(false);
        }}
      />
      <ServerError error={error} />
    </FormDialog>
  );
}

// Assign staff: one of the active tenant staff, or none (spec §4.5: `null`
// unassigns). The server refuses the same value as a no-op.
function StaffDialog({ error, leg, onClose, onSubmit, staffOptions, submitting, t }: DialogProps) {
  const id = `${useId()}-staff`;
  const [staffId, setStaffId] = useState(leg.assignedStaff?.id ?? '');
  // The current assignee may since be disabled and so missing from the list.
  const current = leg.assignedStaff;
  const options =
    current && !staffOptions.some((option) => option.id === current.id)
      ? [{ email: `${current.email} (${t('logistics.disabled')})`, id: current.id }, ...staffOptions]
      : staffOptions;

  return (
    <FormDialog
      open
      title={t('logistics.actions.assignStaff')}
      submitLabel={t('logistics.actions.assignStaff')}
      submitting={submitting}
      onClose={onClose}
      onSubmit={() => onSubmit('assignStaff', { assignedStaffId: staffId === '' ? null : staffId })}
    >
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium text-slate-700">
          {t('logistics.staff')}
        </label>
        <select
          id={id}
          value={staffId}
          className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
          onChange={(event) => setStaffId(event.target.value)}
        >
          <option value="">{t('logistics.staffNoneOption')}</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.email}
            </option>
          ))}
        </select>
      </div>
      <ServerError error={error} />
    </FormDialog>
  );
}

// Change fee: pesos, 0 allowed (decision ac).
function FeeDialog({ error, leg, onClose, onSubmit, submitting, t }: DialogProps) {
  const prefix = useId();
  const [fee, setFee] = useState(toEditableAmount(leg.feeMinorUnits));
  const [issue, setIssue] = useState<string | undefined>(undefined);

  function submit() {
    const parsed = parseLogisticsFee(fee);
    setIssue(parsed.ok ? undefined : t(parsed.issue.key));
    if (parsed.ok) onSubmit('changeFee', { feeMinorUnits: parsed.minorUnits });
  }

  return (
    <FormDialog open title={t('logistics.actions.changeFee')} submitLabel={t('logistics.actions.changeFee')} submitting={submitting} onClose={onClose} onSubmit={submit}>
      <FormField
        label={t('logistics.fee')}
        name={`${prefix}-fee`}
        inputMode="decimal"
        autoComplete="off"
        required
        value={fee}
        error={issue}
        onChange={(event) => {
          setFee(event.target.value);
          setIssue(undefined);
        }}
      />
      <p className="text-sm text-slate-600">{t('logistics.feeHelp')}</p>
      <ServerError error={error} />
    </FormDialog>
  );
}

export interface AddReturnDeliveryDialogProps extends CommonProps {
  customerId: string;
  // `null` hides the staff picker: the role may not assign (spec §4.9).
  staffOptions: readonly StaffOption[] | null;
  onSubmit: (input: LaundryLogisticsLegInput) => void;
}

function setErrorAt(errors: Record<string, unknown>, path: string, error: FieldError) {
  const keys = path.split('.');
  let node = errors;
  for (const key of keys.slice(0, -1)) node = (node[key] ??= {}) as Record<string, unknown>;
  node[keys[keys.length - 1]!] = error;
}

// "Add return delivery" (spec §4.5): a fresh address snapshot (a saved
// address, copied by the server, or one typed in), a required fee, an
// optional time and, for a role that may assign, optional staff. It reuses
// the intake form's return-delivery block, rules and mapper (Task 13).
export function AddReturnDeliveryDialog({ customerId, error, onClose, onSubmit, staffOptions, submitting }: AddReturnDeliveryDialogProps) {
  const t = useClensyTranslations('laundry');
  const resolver: Resolver<CreateLaundryOrderFormValues> = async (values) => {
    const errors: Record<string, unknown> = {};
    for (const [path, issue] of Object.entries(validateLaundryLogisticsFields(values))) {
      const message = issue.max === undefined ? t(issue.key) : t(issue.key).replace('{max}', String(issue.max));
      setErrorAt(errors, path, { message, type: 'validation' });
    }
    return Object.keys(errors).length === 0 ? { errors: {}, values } : { errors: errors as never, values: {} };
  };
  const form = useForm<CreateLaundryOrderFormValues>({
    // Only the return-delivery block is in use: a DELIVERY, drop-off shape.
    defaultValues: { ...createLaundryOrderDefaults(), customerId, fulfillmentType: 'DELIVERY', intakeMethod: 'DROP_OFF' },
    resolver,
    shouldFocusError: false,
  });
  const properties = useCustomerPropertiesQuery({ variables: { customerId, paging: { limit: SAVED_ADDRESS_PAGE_LIMIT } } });
  const savedAddresses: SavedAddressState = properties.error
    ? { status: 'error' }
    : properties.data
      ? {
        hasMore: Boolean(properties.data.customerProperties.pageInfo.hasNextPage),
        options: properties.data.customerProperties.nodes,
        status: 'ready',
      }
      : { status: 'loading' };

  function handleInvalid(errors: FieldErrors<CreateLaundryOrderFormValues>) {
    const first = CREATE_LAUNDRY_ORDER_FORM_FIELDS.find((field) => get(errors, field) !== undefined);
    for (const id of first ? legFieldFocusIds(first) : []) {
      const element = document.getElementById(id);
      if (element) {
        element.focus();
        return;
      }
    }
  }

  const submit = form.handleSubmit((values) => {
    const input = buildReceiveLaundryOrderInput(values, { canAssignStaff: staffOptions !== null }).returnDelivery;
    if (input) onSubmit(input);
  }, handleInvalid);

  return (
    <FormDialog
      open
      title={t('logistics.addReturn.title')}
      submitLabel={t('logistics.addReturn.submit')}
      submitting={submitting}
      onClose={onClose}
      onSubmit={submit}
    >
      <LaundryLogisticsLegFields block="returnDelivery" form={form} savedAddresses={savedAddresses} staffOptions={staffOptions} />
      <ServerError error={error} />
    </FormDialog>
  );
}
