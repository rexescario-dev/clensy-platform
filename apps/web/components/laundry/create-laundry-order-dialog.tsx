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
import { useRef, useState } from 'react';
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

// Moves focus to a field's control: the customer search, the checked radio
// of a choice, or a leg field.
function focusField(path: string, values: CreateLaundryOrderFormValues) {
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
    if (element) {
      element.focus();
      return;
    }
  }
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
  const submitting = creating || form.formState.isSubmitting;
  const validateAndCreate = form.handleSubmit(handleValid, handleInvalid);

  // Taken synchronously before validation and released when the attempt
  // settles. A second submit fired before React re-renders (and disables
  // the buttons) is dropped, and a failed attempt can be retried.
  async function handleSubmit() {
    if (inFlight.current) return;
    inFlight.current = true;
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
        // Deferred, as react-hook-form's `setFocus` does, so the field is
        // marked invalid and described by its error when focus lands.
        const first = CREATE_LAUNDRY_ORDER_FORM_FIELDS.find((field) => fieldErrors.has(field));
        if (first) setTimeout(() => focusField(first, values));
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
    >
      {/* The fields scroll inside the dialog, capped at the viewport, so the
          Cancel and Create order buttons stay on screen however many leg
          fields show (#42; the shared Modal has no height cap, deviation
          D8). The region holds focusable fields, and focusing a field (on
          Tab or on an error) scrolls it into view. Small padding keeps the
          focus rings from being clipped. */}
      <div data-intake-fields className="-mx-1 flex max-h-[calc(100dvh-14rem)] flex-col gap-4 overflow-y-auto px-1 py-1">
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
      </div>
      {/* Outside the scroll region, so the failure is always visible next to the buttons. */}
      {formError ? (
        <p role="alert" className="text-sm text-red-600">
          {formError}
        </p>
      ) : null}
    </FormDialog>
  );
}
