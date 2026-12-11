'use client';

import { useClensyTranslations } from '@clensy/web';
import type { ReactNode } from 'react';
import { useWatch, type FieldPath, type UseFormRegisterReturn, type UseFormReturn } from 'react-hook-form';
import {
  LOGISTICS_ADDRESS_FIELDS,
  type CreateLaundryOrderFormValues,
  type LogisticsAddressField,
  type LogisticsLegBlock,
} from '../../lib/create-laundry-order-form';

// The saved-address page size; matches the server's page maximum (PLATFORM_PAGE_MAX).
export const SAVED_ADDRESS_PAGE_LIMIT = 100;

export interface SavedAddressOption {
  addressLine1: string;
  id: string;
  label: string;
}

// The chosen customer's saved addresses. `needsCustomer` until one is chosen.
export type SavedAddressState =
  { hasMore: boolean; options: readonly SavedAddressOption[]; status: 'ready' } | { status: 'error' | 'loading' | 'needsCustomer' };

export interface StaffOption {
  email: string;
  id: string;
}

export interface LaundryLogisticsLegFieldsProps {
  block: LogisticsLegBlock;
  form: UseFormReturn<CreateLaundryOrderFormValues>;
  savedAddresses: SavedAddressState;
  // Offer "Same address as collection" (the return block of a COLLECTION + DELIVERY intake).
  showSameAsCollection?: boolean;
  // `null` hides the picker: the role may not assign staff (spec §4.9).
  staffOptions: readonly StaffOption[] | null;
}

const ID_PREFIX: Readonly<Record<LogisticsLegBlock, string>> = {
  collection: 'laundry-collection',
  returnDelivery: 'laundry-return-delivery',
};

const LEG_FIELD_ID_SUFFIX: Readonly<Record<string, string>> = {
  assignedStaffId: 'staff',
  propertyId: 'property',
  fee: 'fee',
  scheduledAt: 'scheduled-at',
};

// The element id of a leg field's control, from its form path (for example
// `collection.address.city` is `laundry-collection-city`), so the dialog can
// focus the first invalid field in screen order. Undefined for any other path.
export function legFieldElementId(path: string): string | undefined {
  const dot = path.indexOf('.');
  const block = path.slice(0, dot);
  if (dot === -1 || (block !== 'collection' && block !== 'returnDelivery')) return undefined;
  const field = path.slice(dot + 1);
  const suffix = field.startsWith('address.') ? field.slice('address.'.length) : LEG_FIELD_ID_SUFFIX[field];
  return suffix === undefined || suffix === '' ? undefined : `${ID_PREFIX[block]}-${suffix}`;
}

// The element ids to try, in order, when focusing a leg field. A saved
// address error falls back to the "Enter an address" radio: with no saved
// address to pick (no customer yet, loading, a failed read, or none saved)
// the picker is not rendered, and that radio is the way forward. The radio
// is then described by the status line and the error.
export function legFieldFocusIds(path: string): string[] {
  const id = legFieldElementId(path);
  if (id === undefined) return [];
  return path.endsWith('.propertyId') ? [id, id.replace(/-property$/, '-source-typed')] : [id];
}

const DIRECTION: Readonly<Record<LogisticsLegBlock, 'COLLECTION' | 'RETURN_DELIVERY'>> = {
  collection: 'COLLECTION',
  returnDelivery: 'RETURN_DELIVERY',
};

// The copy key of each address field's label under `logistics.address`.
const ADDRESS_LABEL_KEY: Readonly<Record<LogisticsAddressField, string>> = {
  accessNotes: 'accessNotes',
  addressLabel: 'label',
  addressLine1: 'addressLine1',
  addressLine2: 'addressLine2',
  city: 'city',
  postalCode: 'postalCode',
  region: 'region',
};

// `w-full min-w-0`: a control fills its column and never widens the dialog,
// however long a staff email or saved address is (the native select clips
// the shown text; the submitted value is the option's id, never truncated).
const CONTROL_CLASSES = 'w-full min-w-0 rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400';

function controlClasses(error: string | undefined): string {
  return `${CONTROL_CLASSES} ${error ? 'border-red-500' : 'border-slate-300'}`;
}

function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const joined = ids.filter(Boolean).join(' ');
  return joined === '' ? undefined : joined;
}

interface FieldShellProps {
  children: ReactNode;
  error?: string;
  help?: string;
  id: string;
  label: string;
  // A further note under the help, such as the saved-address truncation notice.
  notice?: string;
}

// Label, control, then help and error, the `FormField` layout of @clensy/ui.
// Native controls, so react-hook-form's `register` owns value and focus.
function FieldShell({ children, error, help, id, label, notice }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      {children}
      {help ? (
        <p id={`${id}-help`} className="text-sm text-slate-500">
          {help}
        </p>
      ) : null}
      {notice ? (
        <p id={`${id}-truncated`} className="text-sm text-slate-500">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function controlA11y(id: string, error: string | undefined, help: string | undefined, required: boolean, notice?: string) {
  return {
    id,
    'aria-describedby': describedBy(help && `${id}-help`, notice && `${id}-truncated`, error && `${id}-error`),
    'aria-invalid': error ? true : undefined,
    'aria-required': required ? true : undefined,
  } as const;
}

interface TextFieldProps {
  error?: string;
  help?: string;
  id: string;
  inputMode?: 'decimal';
  label: string;
  multiline?: boolean;
  registration: UseFormRegisterReturn;
  required?: boolean;
  type?: 'datetime-local' | 'text';
}

function TextField({ error, help, id, inputMode, label, multiline = false, registration, required = false, type = 'text' }: TextFieldProps) {
  const a11y = controlA11y(id, error, help, required);
  return (
    <FieldShell id={id} label={label} help={help} error={error}>
      {multiline ? (
        <textarea {...registration} {...a11y} rows={2} className={controlClasses(error)} />
      ) : (
        <input {...registration} {...a11y} type={type} inputMode={inputMode} autoComplete="off" className={controlClasses(error)} />
      )}
    </FieldShell>
  );
}

// One logistics leg at intake (#42 spec §4.13): an address (one of the
// customer's saved addresses, or typed in), a fee (required, 0 allowed), an
// optional time in Manila time and, for a role that may assign, optional
// staff. The return block may reuse the collection's address instead.
export function LaundryLogisticsLegFields({
  block,
  form,
  savedAddresses,
  showSameAsCollection = false,
  staffOptions,
}: LaundryLogisticsLegFieldsProps) {
  const t = useClensyTranslations('laundry');
  const prefix = ID_PREFIX[block];
  const source = useWatch({ control: form.control, name: `${block}.addressSource` });
  const sameAsCollection = useWatch({ control: form.control, name: 'returnSameAsCollection' });
  const sharesAddress = showSameAsCollection && sameAsCollection;
  const errorOf = (name: FieldPath<CreateLaundryOrderFormValues>) => form.getFieldState(name, form.formState).error?.message;

  return (
    // `min-w-0`: a fieldset's default min-inline-size is its content's
    // min-content width, which a long option would push past the dialog.
    <fieldset data-leg={block} className="flex min-w-0 flex-col gap-3 rounded-md border border-slate-200 p-3">
      <legend className="px-1 text-sm font-medium text-slate-700">{t(`logistics.direction.${DIRECTION[block]}`)}</legend>

      {showSameAsCollection ? (
        <label htmlFor={`${prefix}-same-as-collection`} className="flex items-center gap-2 text-sm text-slate-700">
          <input
            {...form.register('returnSameAsCollection')}
            id={`${prefix}-same-as-collection`}
            type="checkbox"
            className="focus:outline-none focus:ring-2 focus:ring-slate-400"
          />
          {t('logistics.address.sameAsCollection')}
        </label>
      ) : null}

      {sharesAddress ? null : (
        <AddressFields block={block} prefix={prefix} form={form} source={source} savedAddresses={savedAddresses} errorOf={errorOf} />
      )}

      <TextField
        id={`${prefix}-${LEG_FIELD_ID_SUFFIX.fee}`}
        label={t('logistics.fee')}
        help={t('logistics.feeHelp')}
        inputMode="decimal"
        required
        registration={form.register(`${block}.fee`)}
        error={errorOf(`${block}.fee`)}
      />
      <TextField
        id={`${prefix}-${LEG_FIELD_ID_SUFFIX.scheduledAt}`}
        label={t('logistics.time')}
        type="datetime-local"
        registration={form.register(`${block}.scheduledAt`)}
        error={errorOf(`${block}.scheduledAt`)}
      />
      {staffOptions ? (
        <FieldShell id={`${prefix}-${LEG_FIELD_ID_SUFFIX.assignedStaffId}`} label={t('logistics.staff')} error={errorOf(`${block}.assignedStaffId`)}>
          <select
            {...form.register(`${block}.assignedStaffId`)}
            {...controlA11y(`${prefix}-${LEG_FIELD_ID_SUFFIX.assignedStaffId}`, errorOf(`${block}.assignedStaffId`), undefined, false)}
            className={controlClasses(errorOf(`${block}.assignedStaffId`))}
          >
            <option value="">{t('logistics.staffNoneOption')}</option>
            {staffOptions.map((staff) => (
              <option key={staff.id} value={staff.id}>
                {staff.email}
              </option>
            ))}
          </select>
        </FieldShell>
      ) : null}
    </fieldset>
  );
}

interface AddressFieldsProps {
  block: LogisticsLegBlock;
  errorOf: (name: FieldPath<CreateLaundryOrderFormValues>) => string | undefined;
  form: UseFormReturn<CreateLaundryOrderFormValues>;
  prefix: string;
  savedAddresses: SavedAddressState;
  source: 'saved' | 'typed';
}

// The address source choice, then the saved-address picker or the typed
// fields (spec §4.3 limits are checked by the form's rules, not truncated).
function AddressFields({ block, errorOf, form, prefix, savedAddresses, source }: AddressFieldsProps) {
  const t = useClensyTranslations('laundry');
  const propertyId = `${prefix}-${LEG_FIELD_ID_SUFFIX.propertyId}`;
  const propertyError = errorOf(`${block}.propertyId`);
  const pickerShown = savedAddresses.status === 'ready' && savedAddresses.options.length > 0;
  const truncatedNotice = pickerShown && savedAddresses.status === 'ready' && savedAddresses.hasMore ? t('logistics.address.savedTruncated').replace('{max}', String(SAVED_ADDRESS_PAGE_LIMIT)) : undefined;
  // With no picker, the "Enter an address" radio carries the status and the error.
  const typedDescribedBy =
    source === 'saved' && !pickerShown ? describedBy(`${propertyId}-status`, propertyError && `${propertyId}-error`) : undefined;

  return (
    <>
      <div role="radiogroup" aria-label={t(`logistics.direction.${DIRECTION[block]}`)} className="flex flex-wrap gap-x-4 gap-y-1">
        {(['saved', 'typed'] as const).map((option) => (
          <label key={option} htmlFor={`${prefix}-source-${option}`} className="flex items-center gap-2 text-sm text-slate-700">
            <input
              {...form.register(`${block}.addressSource`)}
              id={`${prefix}-source-${option}`}
              type="radio"
              value={option}
              aria-describedby={option === 'typed' ? typedDescribedBy : undefined}
              className="focus:outline-none focus:ring-2 focus:ring-slate-400"
            />
            {t(`logistics.address.source.${option}`)}
          </label>
        ))}
      </div>

      {source === 'saved' ? (
        pickerShown && savedAddresses.status === 'ready' ? (
          <FieldShell id={propertyId} label={t('logistics.address.saved')} help={t('logistics.address.copyNote')} notice={truncatedNotice} error={propertyError}>
            <select
              {...form.register(`${block}.propertyId`)}
              {...controlA11y(propertyId, propertyError, t('logistics.address.copyNote'), true, truncatedNotice)}
              className={controlClasses(propertyError)}
            >
              <option value="">{t('logistics.address.savedPlaceholder')}</option>
              {savedAddresses.options.map((option) => (
                <option key={option.id} value={option.id}>
                  {t('logistics.address.savedOption')
                    .replace('{label}', () => option.label)
                    .replace('{line1}', () => option.addressLine1)}
                </option>
              ))}
            </select>
          </FieldShell>
        ) : (
          <SavedAddressStatus state={savedAddresses} error={propertyError} id={propertyId} />
        )
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {LOGISTICS_ADDRESS_FIELDS.map(({ field, required }) => (
            <div key={field} className={field === 'accessNotes' || field === 'addressLine1' || field === 'addressLine2' ? 'sm:col-span-2' : undefined}>
              <TextField
                id={`${prefix}-${field}`}
                label={t(`logistics.address.${ADDRESS_LABEL_KEY[field]}`)}
                multiline={field === 'accessNotes'}
                required={required}
                registration={form.register(`${block}.address.${field}`)}
                error={errorOf(`${block}.address.${field}`)}
              />
            </div>
          ))}
        </div>
      )}
    </>
  );
}

// No picker to show: no customer yet, loading, a failed read, or no saved
// address. A saved-address error here says how to go on ("Select “Enter an
// address” …") rather than "Choose a saved address.", which no control
// offers. The dialog focuses the "Enter an address" radio, which both
// paragraphs describe.
function SavedAddressStatus({ error, id, state }: { error?: string; id: string; state: SavedAddressState }) {
  const t = useClensyTranslations('laundry');
  const message =
    state.status === 'needsCustomer'
      ? t('logistics.address.savedNeedsCustomer')
      : state.status === 'loading'
        ? t('logistics.address.savedLoading')
        : state.status === 'error'
          ? t('logistics.address.savedError')
          : t('logistics.address.savedEmpty');
  return (
    <div className="flex flex-col gap-1">
      <p id={`${id}-status`} className="text-sm text-slate-600">
        {message}
      </p>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-red-600">
          {t('logistics.error.savedUnavailable')}
        </p>
      ) : null}
    </div>
  );
}
