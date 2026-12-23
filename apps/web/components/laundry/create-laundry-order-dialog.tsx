'use client';

import {
  useAssignableLaundryLogisticsStaffQuery,
  useCustomerPropertiesQuery,
  useReceiveLaundryOrderMutation,
} from '@clensy/client';
import { FormDialog } from '@clensy/ui';
import { normalizeApiValidationErrors, validate, type Rules } from '@clensy/validation';
import {
  LaundryCustomerPicker,
  LaundryFulfillmentFieldset,
  LaundryIntakeMethodFieldset,
  canAssignLaundryLogisticsStaff,
  type AdminRole,
  type LaundryCustomerOption,
  useClensyTranslations,
} from '@clensy/web';
import Link from 'next/link';
import { useLayoutEffect, useRef, useState } from 'react';
import { Controller, get, useForm, useWatch, type FieldError, type FieldErrors, type FieldPath, type Resolver } from 'react-hook-form';
import {
  CREATE_LAUNDRY_ORDER_FORM_FIELDS,
  RECEIVE_LAUNDRY_ORDER_SERVER_FIELDS,
  buildReceiveLaundryOrderInput,
  createLaundryOrderDefaults,
  formFieldForServerField,
  returnUsesCollectionAddress,
  validateLaundryLogisticsFields,
  type CreateLaundryOrderFormValues,
} from '../../lib/create-laundry-order-form';
import { useLaundryCustomerSearch } from '../../lib/use-laundry-customer-search';
import { LaundryLogisticsLegFields, legFieldFocusIds, SAVED_ADDRESS_PAGE_LIMIT, type SavedAddressState } from './laundry-logistics-address-fields';

export interface CreateLaundryOrderDialogProps {
  onClose: () => void;
  onCreated: (orderId: string) => void;
  open: boolean;
  // The caller's role: staff can be picked only by a role that may assign (#42 spec §4.9).
  role?: AdminRole;
  showAddCustomerLink: boolean;
}

const RULES = {
  customerId: 'required',
  fulfillmentType: 'required|in:DELIVERY,PICKUP',
  intakeMethod: 'required|in:DROP_OFF,COLLECTION',
} satisfies Rules<CreateLaundryOrderFormValues>;

// How long the errors of a server rejection are on the page before focus
// moves to the first of them (#281 spec §6.1). Focus in the next task let
// Orca read the error twice: once on focus, and again for the description
// change of the control that by then had focus.
const SERVER_ERROR_FOCUS_DELAY_MS = 100;

// A server rejection whose errors are shown and whose focus move is waiting.
interface ServerRejection {
  field: string;
  values: CreateLaundryOrderFormValues;
}

// Writes `error` at a dotted path, so react-hook-form finds a leg field's
// error where it looks (`errors.collection.address.city`).
function setErrorAt(errors: Record<string, unknown>, path: string, error: FieldError) {
  const keys = path.split('.');
  let node = errors;
  for (const key of keys.slice(0, -1)) {
    node = (node[key] ??= {}) as Record<string, unknown>;
  }
  node[keys[keys.length - 1]] = error;
}

// A service exception's own text (for example "Saved address field city is
// not valid for delivery: required"), shown after the failure copy so staff
// know what to fix. A constraint list or a network failure has none.
// Deliberately no fallback to the top-level GraphQL `message` (unlike
// `graphQLErrorMessage`): for a ValidationPipe failure that is only "Bad
// Request Exception", and an unmapped constraint list or a transport error
// would otherwise put internal or meaningless text after the failure copy.
function serviceErrorMessage(error: unknown): string | undefined {
  const errors = (error as { graphQLErrors?: unknown } | null | undefined)?.graphQLErrors;
  if (!Array.isArray(errors)) return undefined;
  const message = (errors[0] as { extensions?: { originalError?: { message?: unknown } } } | undefined)?.extensions
    ?.originalError?.message;
  return typeof message === 'string' && message !== '' ? message : undefined;
}

// A field's control: the customer search, the checked radio of a choice, or
// a leg field.
function findFieldControl(path: string, values: CreateLaundryOrderFormValues): HTMLElement | null {
  const ids =
    path === 'customerId'
      ? ['laundry-customer']
      : path === 'intakeMethod'
        ? [`laundry-intake-${values.intakeMethod}`]
        : path === 'fulfillmentType'
          ? [`laundry-fulfillment-${values.fulfillmentType}`]
          : legFieldFocusIds(path);
  // The first control that is rendered (a leg's saved-address picker may not be).
  for (const id of ids) {
    const element = document.getElementById(id);
    if (element) return element;
  }
  return null;
}

function focusField(path: string, values: CreateLaundryOrderFormValues) {
  findFieldControl(path, values)?.focus();
}

// Focuses a field the server rejected and shows it together with its error,
// which the browser's own focus scroll leaves out (#281 spec §6.2). Only the
// dialog's scroll region moves, at once and by the least that is needed.
// Chromium centers a control that is out of view, so the distance is counted
// from the position before focus. `preventScroll` is not used: #272 spec
// §6.3 invariant 2.5 rules it out for a textarea in a dialog.
function focusRejectedField(path: string, values: CreateLaundryOrderFormValues) {
  const control = findFieldControl(path, values);
  if (!control) return;
  const region = control.closest<HTMLElement>('[data-dialog-scroll]');
  const before = region?.scrollTop ?? 0;
  control.focus();
  if (!region || region.scrollHeight <= region.clientHeight) return;

  // Where the browser's own scroll moved things, taken back out below.
  const moved = region.scrollTop - before;
  const view = region.getBoundingClientRect();
  const box = control.getBoundingClientRect();
  const error = describingError(control)?.getBoundingClientRect();
  const { scrollPaddingBottom, scrollPaddingTop } = getComputedStyle(region);
  // The control keeps the region's scroll padding, which is room for its
  // focus ring. The error only has to be inside the region.
  const above = box.top + moved - (parseFloat(scrollPaddingTop) || 0) - view.top;
  const controlBelow = box.bottom + moved + (parseFloat(scrollPaddingBottom) || 0) - view.bottom;
  const below = error ? Math.max(controlBelow, error.bottom + moved - view.bottom) : controlBelow;
  let distance = 0;
  if (above < 0) distance = Math.floor(above);
  // When both do not fit, the control stays in view, at the top edge.
  else if (below > 0) distance = Math.min(Math.ceil(below), Math.floor(above));
  if (before + distance !== region.scrollTop) region.scrollTo({ behavior: 'instant', top: before + distance });
}

// The error a control is described by, if it is on the page. Every field of
// this dialog gives its error an id that ends in `-error`.
function describingError(control: HTMLElement): HTMLElement | null {
  const id = control.getAttribute('aria-describedby')?.split(' ').find((describedBy) => describedBy.endsWith('-error'));
  return id === undefined ? null : document.getElementById(id);
}

// The laundry intake form (lifecycle spec §8.4.4, #160; #42 spec §4.13): a
// customer found by server-side search, how the laundry reaches the shop and
// how it comes back, each chosen once, and the logistics leg each choice
// calls for. The page owns opening, remounting per opening (which resets the
// form, search, alert and guard), and what happens after a create. Creating
// a customer here is out of scope (§8.2, §8.6); the optional link leaves for
// the customers page.
export function CreateLaundryOrderDialog({ onClose, onCreated, open, role, showAddCustomerLink }: CreateLaundryOrderDialogProps) {
  const t = useClensyTranslations('laundry');
  const [receive, { loading: creating }] = useReceiveLaundryOrderMutation();
  const canAssignStaff = canAssignLaundryLogisticsStaff(role);
  // Each choice's whole sentence is its `:attribute`, so the `required` and
  // `in` templates print the catalog copy ("Select a customer."). The leg
  // blocks' rules (spec §4.3 limits, fee, time) come from the form module.
  const resolver: Resolver<CreateLaundryOrderFormValues> = async (values) => {
    const errors: Record<string, unknown> = {};
    const choiceErrors = validate(values, RULES, {
      attributes: {
        customerId: t('create.customer.required'),
        fulfillmentType: t('create.fulfillment.required'),
        intakeMethod: t('create.intake.required'),
      },
      messages: { in: ':attribute', required: ':attribute' },
    });
    for (const [field, messages] of Object.entries(choiceErrors)) {
      setErrorAt(errors, field, { message: messages[0], type: 'validation' });
    }
    for (const [path, issue] of Object.entries(validateLaundryLogisticsFields(values))) {
      const message = issue.max === undefined ? t(issue.key) : t(issue.key).replace('{max}', String(issue.max));
      setErrorAt(errors, path, { message, type: 'validation' });
    }
    return Object.keys(errors).length === 0 ? { errors: {}, values } : { errors: errors as never, values: {} };
  };
  // Focus is moved by `handleInvalid`, in screen order: react-hook-form's own
  // focus follows registration order, and a leg's address fields register
  // after its fee when the address source changes.
  const form = useForm<CreateLaundryOrderFormValues>({
    defaultValues: createLaundryOrderDefaults(),
    resolver,
    shouldFocusError: false,
  });
  const [customerId, intakeMethod, fulfillmentType] = useWatch({
    control: form.control,
    name: ['customerId', 'intakeMethod', 'fulfillmentType'],
  });
  const propertiesQuery = useCustomerPropertiesQuery({
    skip: customerId === '',
    variables: { customerId, paging: { limit: SAVED_ADDRESS_PAGE_LIMIT } },
  });
  const staffQuery = useAssignableLaundryLogisticsStaffQuery({ skip: !canAssignStaff });
  const savedAddresses: SavedAddressState =
    customerId === ''
      ? { status: 'needsCustomer' }
      : propertiesQuery.error
        ? { status: 'error' }
        : propertiesQuery.data
          ? {
            hasMore: Boolean(propertiesQuery.data.customerProperties.pageInfo.hasNextPage),
            options: propertiesQuery.data.customerProperties.nodes,
            status: 'ready',
          }
          : { status: 'loading' };
  const staffOptions = canAssignStaff ? (staffQuery.data?.assignableLaundryLogisticsStaff ?? []) : null;
  const [customerQuery, setCustomerQuery] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<LaundryCustomerOption | null>(null);
  const [formError, setFormError] = useState<string | undefined>(undefined);
  const search = useLaundryCustomerSearch(customerQuery);
  const inFlight = useRef(false);
  const [rejection, setRejection] = useState<ServerRejection | null>(null);
  const submitting = creating || form.formState.isSubmitting;
  const validateAndCreate = form.handleSubmit(handleValid, handleInvalid);

  const cancelFocusMove = useRef<(() => void) | null>(null);
  const handledRejection = useRef<ServerRejection | null>(null);
  // The wait starts when the errors are committed to the page, not when they
  // are set: `setRejection` is batched with every `setError` before it. The
  // move is dropped when the dialog closes or unmounts (the cleanup), when
  // the user submits again (`handleSubmit`), and when the user moves focus to
  // another control (#281 spec §6.1). The dialog panel is not a control, and
  // neither focus on the target nor focus returning to the control that had
  // it when the wait began, as after a window switch, is a move to another.
  // Each rejection is handled once, so reopening the dialog without a new
  // `key` does not start the wait again.
  useLayoutEffect(() => {
    if (!rejection || handledRejection.current === rejection) return;
    handledRejection.current = rejection;
    if (!open) return;
    const { field, values } = rejection;
    const focusedAtStart = document.activeElement;
    const onFocusIn = ({ target }: FocusEvent) => {
      if (!(target instanceof HTMLElement) || target.tabIndex < 0) return;
      if (target !== focusedAtStart && target !== findFieldControl(field, values)) cancel();
    };
    const timer = setTimeout(() => {
      cancel();
      focusRejectedField(field, values);
    }, SERVER_ERROR_FOCUS_DELAY_MS);
    function cancel() {
      clearTimeout(timer);
      document.removeEventListener('focusin', onFocusIn);
    }
    document.addEventListener('focusin', onFocusIn);
    cancelFocusMove.current = cancel;
    return cancel;
  }, [open, rejection]);

  // Taken synchronously before validation and released when the attempt
  // settles. A second submit fired before React re-renders (and disables
  // the buttons) is dropped, and a failed attempt can be retried.
  async function handleSubmit() {
    if (inFlight.current) return;
    inFlight.current = true;
    cancelFocusMove.current?.();
    try {
      await validateAndCreate();
    } finally {
      inFlight.current = false;
    }
  }

  // A saved address belongs to the customer it was chosen for.
  function clearSavedAddresses() {
    form.setValue('collection.propertyId', '');
    form.setValue('returnDelivery.propertyId', '');
  }

  function handleInvalid(errors: FieldErrors<CreateLaundryOrderFormValues>) {
    const first = CREATE_LAUNDRY_ORDER_FORM_FIELDS.find((field) => get(errors, field) !== undefined);
    if (first) focusField(first, form.getValues());
  }

  async function handleValid(values: CreateLaundryOrderFormValues) {
    setFormError(undefined);
    let orderId: string | undefined;
    try {
      const input = buildReceiveLaundryOrderInput(values, { canAssignStaff });
      const result = await receive({ variables: { input } });
      orderId = result.data?.receiveLaundryOrder.id;
    } catch (error) {
      // The normalizer keeps only server fields the input has (it drops
      // unknown ones); each is shown on the form field that holds it.
      const serverErrors = normalizeApiValidationErrors(error, [...RECEIVE_LAUNDRY_ORDER_SERVER_FIELDS]) ?? {};
      const fieldErrors = new Map<string, string>();
      for (const [field, messages] of Object.entries(serverErrors)) {
        const target = formFieldForServerField(field, values);
        if (target !== undefined && !fieldErrors.has(target)) fieldErrors.set(target, messages[0]);
      }
      if (fieldErrors.size > 0) {
        for (const [field, message] of fieldErrors) {
          form.setError(field as FieldPath<CreateLaundryOrderFormValues>, { message, type: 'server' });
        }
        // Every error is set before focus moves (#181). Focus goes to the
        // first field in form order, whatever order the server listed them
        // in. Landing there reads the field, its invalid state and its
        // error, once; field errors carry no live role.
        // The move waits until the errors have been on the page for a
        // moment (#281), so the field is already invalid and described.
        const first = CREATE_LAUNDRY_ORDER_FORM_FIELDS.find((field) => fieldErrors.has(field));
        if (first) setRejection({ field: first, values });
      } else {
        const message = serviceErrorMessage(error);
        setFormError(message ? `${t('create.failure')} ${message}` : t('create.failure'));
      }
      return;
    }
    if (orderId) {
      onCreated(orderId);
      return;
    }
    // The request succeeded but did not name the order. It may exist, so
    // the user is asked to check the list instead of being invited to
    // create it again.
    setFormError(t('create.unconfirmed'));
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={t('create.title')}
      onSubmit={handleSubmit}
      submitLabel={submitting ? t('create.creating') : t('create.submit')}
      submitting={submitting}
      pinnedMessage={formError ? <p role="alert" className="text-sm text-red-600">{formError}</p> : null}
    >
      {/* The fields scroll in FormDialog's region under the shared Modal cap, and the failure alert is its pinned message, next to the buttons (#272 spec §6.2 item 5; retires #42 deviation D8). */}
      <Controller
        control={form.control}
        name="customerId"
        render={({ field, fieldState }) => (
          <LaundryCustomerPicker
            id="laundry-customer"
            inputRef={field.ref}
            query={customerQuery}
            options={search.options}
            status={search.status}
            truncated={search.truncated}
            error={fieldState.error?.message}
            selectedEmail={selectedCustomer?.email}
            // A user edit drops any selection: the input must name the
            // customer the order is created for (picker selection contract).
            onQueryChange={(text) => {
              setCustomerQuery(text);
              setSelectedCustomer(null);
              if (field.value !== '') {
                field.onChange('');
                clearSavedAddresses();
              }
            }}
            // The chosen name is shown without going through
            // `onQueryChange`, so it does not clear the selection.
            onSelect={(option) => {
              setCustomerQuery(option.fullName);
              setSelectedCustomer(option);
              if (field.value !== option.id) clearSavedAddresses();
              field.onChange(option.id);
            }}
          />
        )}
      />
      {showAddCustomerLink ? (
        <Link
          href="/app/customers"
          className="self-start text-sm text-slate-700 underline focus:outline-none focus:ring-2 focus:ring-slate-400"
        >
          {t('create.addCustomer')}
        </Link>
      ) : null}
      <Controller
        control={form.control}
        name="intakeMethod"
        render={({ field, fieldState }) => (
          <LaundryIntakeMethodFieldset
            name="laundry-intake"
            inputRef={field.ref}
            value={field.value}
            error={fieldState.error?.message}
            onChange={field.onChange}
          />
        )}
      />
      {intakeMethod === 'COLLECTION' ? (
        <LaundryLogisticsLegFields block="collection" form={form} savedAddresses={savedAddresses} staffOptions={staffOptions} />
      ) : null}
      <Controller
        control={form.control}
        name="fulfillmentType"
        render={({ field, fieldState }) => (
          <LaundryFulfillmentFieldset
            name="laundry-fulfillment"
            inputRef={field.ref}
            value={field.value}
            error={fieldState.error?.message}
            onChange={field.onChange}
          />
        )}
      />
      {fulfillmentType === 'DELIVERY' ? (
        <LaundryLogisticsLegFields
          block="returnDelivery"
          form={form}
          savedAddresses={savedAddresses}
          staffOptions={staffOptions}
          showSameAsCollection={returnUsesCollectionAddress({ fulfillmentType, intakeMethod, returnSameAsCollection: true })}
        />
      ) : null}
    </FormDialog>
  );
}
