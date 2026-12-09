'use client';

import {
  useBookingQuery,
  useBookingsQuery,
  useCreateBookingMutation,
  useCreateJobFromBookingMutation,
  useCustomerPropertiesQuery,
  useCustomersQuery,
  useJobsQuery,
  useRemoveBookingMutation,
  useServicesQuery,
  useTeamsQuery,
  useUpdateBookingMutation,
} from '@clensy/client';
import type { BookingSort, BookingStatus } from '@clensy/client';
import { useRouter } from 'next/navigation';
import {
  Button,
  ConfirmDialog,
  DetailDrawer,
  ErrorState,
  FormDialog,
  FormField,
  LoadingState,
  PageHeader,
  useToast,
} from '@clensy/ui';
import { BOOKING_STATUS_LABEL_KEYS, BookingDataTable, type Booking, useClensyTranslations } from '@clensy/web';
import { type ChangeEvent, type FormEvent, Suspense, useRef, useState } from 'react';
import { resolveBookingNavigationPagination } from '../../../lib/booking-navigation-pagination';
import { fillBookingPlaceholders } from '../../../lib/booking-placeholders';
import { formatMinorUnits } from '../../../lib/format-price';
import { useDetailDrawer } from '../../../lib/use-detail-drawer';
import {
  BOOKING_PAGE_SIZES,
  useBookingTableUrlState,
  type BookingTableUrlState,
} from '../../../lib/use-booking-table-url-state';

const BOOKING_STATUSES: BookingStatus[] = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];

// `<input type="datetime-local">` both reads and writes its `value` as a
// wall-clock string in the *browser's local* timezone — not UTC. Building
// it from `Date`'s local getters (not `.toISOString()`, which is UTC) is
// required, not a style choice: pre-filling the edit form with the UTC
// string here silently shifted every re-saved `scheduledAt` by the
// browser's UTC offset (verified directly by testing the edit flow, not
// merely assumed correct).
function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

// `useDetailDrawer` reads `useSearchParams()`, which Next.js requires to sit
// under a `<Suspense>` boundary during prerendering — same shell shape as
// `customers/page.tsx`/`cleaners/page.tsx`.
export default function BookingsPage() {
  const t = useClensyTranslations('bookings');
  return (
    <Suspense fallback={<LoadingState message={t('page.loading')} />}>
      <BookingsPageContent />
    </Suspense>
  );
}

function BookingsPageContent() {
  const { state: tableState, setState: setTableState } = useBookingTableUrlState();
  const sortingVariable: BookingSort[] = [
    { field: tableState.sortBy, direction: tableState.sortOrder === 'asc' ? 'ASC' : 'DESC' },
    { field: 'id', direction: 'ASC' }, // deterministic tie-breaker (spec §4.6, §8) — required whenever the
                                        // primary key (e.g. status) is non-unique, not only for the default sort.
  ];
  const { data, loading, previousData, error, refetch } = useBookingsQuery({
    fetchPolicy: 'network-only',
    notifyOnNetworkStatusChange: true,
    variables: {
      paging: { limit: tableState.limit, offset: tableState.offset },
      sorting: sortingVariable,
    },
  });
  const [createBooking, { loading: creating }] = useCreateBookingMutation();
  const { activeId, open: openDetail, close: closeDetail } = useDetailDrawer();
  const t = useClensyTranslations('bookings');

  const { data: customersData } = useCustomersQuery({
    fetchPolicy: 'network-only',
    variables: { paging: { limit: 100 } },
  });
  const { data: servicesData } = useServicesQuery({
    fetchPolicy: 'network-only',
    variables: { paging: { limit: 100 } },
  });
  const { data: teamsData } = useTeamsQuery({
    fetchPolicy: 'network-only',
    variables: { paging: { limit: 100 } },
  });

  const [formOpen, setFormOpen] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [propertyId, setPropertyId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [formError, setFormError] = useState<string | undefined>(undefined);

  const { data: propertiesData } = useCustomerPropertiesQuery({
    fetchPolicy: 'network-only',
    skip: customerId === '',
    variables: { customerId, paging: { limit: 100 } },
  });

  function resetForm() {
    setCustomerId('');
    setPropertyId('');
    setServiceId('');
    setTeamId('');
    setScheduledAt('');
    setFormError(undefined);
  }

  function openCreateForm() {
    resetForm();
    setFormOpen(true);
  }

  function handleCustomerChange(event: ChangeEvent<HTMLSelectElement>) {
    setCustomerId(event.currentTarget.value);
    setPropertyId('');
  }

  async function handleCreateSubmit() {
    setFormError(undefined);
    try {
      await createBooking({
        variables: {
          createBookingInput: {
            customerId,
            propertyId,
            serviceId,
            teamId: teamId === '' ? undefined : teamId,
            scheduledAt: new Date(scheduledAt),
          },
        },
      });
      setFormOpen(false);
      resetForm();
      await refetch();
    } catch {
      setFormError(t('create.error'));
    }
  }

  const effectiveData = data ?? previousData;
  const rows: Booking[] = effectiveData?.bookings.nodes ?? [];
  // M5 round-1 correction: keyed off effectiveData (the actual displayed
  // dataset), not strictly previousData — the UI invariant is "something
  // is currently on screen while a request is pending," which holds
  // whenever effectiveData exists, whether it came from `data` (e.g. a
  // fast-resolving refetch that already landed) or `previousData`.
  const refreshing = loading && Boolean(effectiveData);
  const initialLoading = loading && !effectiveData;
  // #65 finding 4 (final review): gates Previous/Next on `loading` (true
  // during the initial fetch AND any background refetch) so both buttons
  // are disabled for the full duration of any in-flight request — closing
  // the rapid-Next-click race where two clicks land before the first
  // request's `router.replace()` URL update has taken effect.
  const navigationPagination = resolveBookingNavigationPagination(loading, effectiveData?.bookings.pageInfo);
  const customers = customersData?.customers.nodes ?? [];
  const properties = propertiesData?.customerProperties.nodes ?? [];
  const activeServices = (servicesData?.services.nodes ?? []).filter(
    (service) => service.active,
  );
  const teams = teamsData?.teams.nodes ?? [];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title={t('page.title')}
        actions={
          <Button type="button" onClick={openCreateForm}>
            {t('create.open')}
          </Button>
        }
      />

      <BookingDataTable
        bookings={rows}
        formatPrice={formatMinorUnits}
        loading={initialLoading}
        refreshing={refreshing}
        hasError={Boolean(error)}
        onRowClick={(booking) => openDetail(booking.id)}
        sort={{ key: tableState.sortBy, direction: tableState.sortOrder }}
        onSortChange={(next) =>
          setTableState((current) => ({
            ...current,
            // Sort-cycling-to-none resolution (spec §4.6, Post-Accept
            // correction): DataTable.sort is single-valued, so cycling
            // ANY sortable column back to its unsorted state resolves to
            // the table's one canonical default (scheduledAt desc), not
            // to "no sort" — nestjs-query always needs a deterministic
            // order, and this table had no sort UI (hence this exact
            // default) before #65 existed.
            sortBy: next?.key ?? 'scheduledAt',
            sortOrder: next?.direction ?? 'desc',
            offset: 0, // reset rule (spec §4.6, §8): sort change always resets offset
          }))
        }
        pagination={{
          hasNextPage: navigationPagination.hasNextPage,
          hasPreviousPage: navigationPagination.hasPreviousPage,
          mode: 'navigation',
          onNext: () => setTableState((current) => ({ ...current, offset: current.offset + current.limit })),
          onPageSizeChange: (limit) =>
            setTableState((current) => ({ ...current, limit: limit as BookingTableUrlState['limit'], offset: 0 })), // reset rule: limit change resets offset
          onPrevious: () =>
            setTableState((current) => ({ ...current, offset: Math.max(0, current.offset - current.limit) })),
          pageSize: tableState.limit,
          pageSizeOptions: [...BOOKING_PAGE_SIZES], // single source of truth (#65 finding 3) — never an independently-maintained literal
          totalCount: effectiveData?.bookings.totalCount,
        }}
      />

      <FormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={t('create.title')}
        onSubmit={handleCreateSubmit}
        submitLabel={creating ? t('create.submitting') : t('create.submit')}
        submitting={creating}
      >
        <div className="flex flex-col gap-1">
          <label htmlFor="booking-customer" className="text-sm font-medium text-slate-700">
            {t('columns.customer')}
          </label>
          <select
            id="booking-customer"
            name="booking-customer"
            required
            value={customerId}
            onChange={handleCustomerChange}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <option value="">{t('create.placeholders.customer')}</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.fullName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="booking-property" className="text-sm font-medium text-slate-700">
            {t('columns.property')}
          </label>
          <select
            id="booking-property"
            name="booking-property"
            required
            disabled={customerId === ''}
            value={propertyId}
            onChange={(event) => setPropertyId(event.currentTarget.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:bg-slate-100"
          >
            <option value="">
              {customerId === '' ? t('create.placeholders.propertyNeedsCustomer') : t('create.placeholders.property')}
            </option>
            {properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.addressLine1}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="booking-service" className="text-sm font-medium text-slate-700">
            {t('columns.service')}
          </label>
          <select
            id="booking-service"
            name="booking-service"
            required
            value={serviceId}
            onChange={(event) => setServiceId(event.currentTarget.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <option value="">{t('create.placeholders.service')}</option>
            {activeServices.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="booking-team" className="text-sm font-medium text-slate-700">
            {t('create.teamOptional')}
          </label>
          <select
            id="booking-team"
            name="booking-team"
            value={teamId}
            onChange={(event) => setTeamId(event.currentTarget.value)}
            className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            <option value="">{t('unassigned')}</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </div>

        <FormField
          label={t('scheduledAt')}
          name="booking-scheduledAt"
          type="datetime-local"
          required
          value={scheduledAt}
          onChange={(event) => setScheduledAt(event.target.value)}
        />

        {formError ? <p className="text-sm text-red-600">{formError}</p> : null}
      </FormDialog>

      {activeId ? (
        <BookingDetailDrawer id={activeId} onClose={closeDetail} onSaved={() => void refetch()} />
      ) : null}
    </div>
  );
}

function BookingDetailDrawer({
  id,
  onClose,
  onSaved,
}: {
  id: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const router = useRouter();
  const { data, loading, error, refetch } = useBookingQuery({
    fetchPolicy: 'network-only',
    variables: { id },
  });
  const { data: teamsData } = useTeamsQuery({
    fetchPolicy: 'network-only',
    variables: { paging: { limit: 100 } },
  });
  const { data: jobsData, refetch: refetchJobs } = useJobsQuery({
    fetchPolicy: 'network-only',
    skip: !id,
    variables: {
      filter: { booking: { id: { eq: id } } },
      paging: { limit: 1 },
    },
  });
  const [updateBooking, { loading: updating }] = useUpdateBookingMutation();
  const [removeBooking, { loading: removing }] = useRemoveBookingMutation();
  const [createJob, { loading: creatingJob }] = useCreateJobFromBookingMutation();
  const { success } = useToast();
  const t = useClensyTranslations('bookings');

  const [editScheduledAt, setEditScheduledAt] = useState<string | undefined>(undefined);
  const [editStatus, setEditStatus] = useState<BookingStatus | undefined>(undefined);
  const [editTeamId, setEditTeamId] = useState<string | undefined>(undefined);
  const [editError, setEditError] = useState<string | undefined>(undefined);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | undefined>(undefined);
  // The in-flight guard (#205): set synchronously before `removeBooking` is
  // called, so a second activation that lands before React re-renders (when
  // the buttons are still enabled in the DOM) starts no second delete. It,
  // not the trigger's `disabled`, is what prevents a duplicate; `deleting`
  // mirrors it for rendering.
  const deletingRef = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const [jobError, setJobError] = useState<string | undefined>(undefined);

  const booking = data?.booking;
  const teams = teamsData?.teams.nodes ?? [];
  const existingJob = jobsData?.jobs.nodes[0];

  // Local edit state initializes from the loaded booking on first render
  // of each field, then tracks the user's own edits from there.
  const scheduledAtValue =
    editScheduledAt ??
    (booking ? toDatetimeLocalValue(new Date(booking.scheduledAt as string)) : '');
  const statusValue = editStatus ?? booking?.status;
  const teamIdValue = editTeamId ?? booking?.team?.id ?? '';

  async function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!booking) return;
    setEditError(undefined);
    try {
      await updateBooking({
        variables: {
          updateBookingInput: {
            id: booking.id,
            teamId: teamIdValue === '' ? null : teamIdValue,
            scheduledAt: new Date(scheduledAtValue),
            status: statusValue,
          },
        },
      });
      await refetch();
      onSaved();
      success(t('detail.updated'));
    } catch {
      setEditError(t('detail.updateError'));
    }
  }

  async function handleConfirmDelete() {
    if (!booking || deletingRef.current) return;
    deletingRef.current = true;
    setDeleting(true);
    setDeleteError(undefined);
    try {
      await removeBooking({ variables: { id: booking.id } });
      onSaved();
      onClose();
    } catch {
      // ConfirmDialog has no error-display slot; the dialog still closes
      // here (matching admin/page.tsx's precedent), failure surfaces below.
      setDeleteError(t('delete.error'));
    } finally {
      deletingRef.current = false;
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  }

  async function handleCreateJob() {
    if (!booking) return;
    setJobError(undefined);
    try {
      const result = await createJob({
        variables: { input: { bookingId: booking.id } },
      });
      const newId = result.data?.createJobFromBooking.id;
      await refetchJobs();
      if (newId) {
        router.push(`/app/jobs?detail=${newId}`);
      }
    } catch {
      setJobError(t('detail.job.error'));
    }
  }

  // Until the mutation settles, including after `finally` has closed the
  // dialog but before Apollo clears `loading` (owner decision, #205).
  const deleteInProgress = deleting || removing;

  const title = booking
    ? fillBookingPlaceholders(t('detail.title'), { customer: booking.customer.fullName, service: booking.service.name })
    : t('detail.fallbackTitle');

  return (
    <DetailDrawer open onClose={onClose} title={title}>
      {loading ? (
        <LoadingState message={t('page.loading')} />
      ) : error ? (
        <ErrorState message={t('detail.loadError')} />
      ) : !booking ? (
        <p className="text-sm text-slate-700">{t('detail.notFound')}</p>
      ) : (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-slate-500">{t('columns.customer')}</dt>
            <dd className="text-slate-900">{booking.customer.fullName}</dd>
            <dt className="text-slate-500">{t('columns.property')}</dt>
            <dd className="text-slate-900">{booking.property.addressLine1}</dd>
            <dt className="text-slate-500">{t('columns.service')}</dt>
            <dd className="text-slate-900">{booking.service.name}</dd>
            <dt className="text-slate-500">{t('columns.price')}</dt>
            <dd className="text-slate-900">
              {formatMinorUnits(booking.pricingSnapshot.priceMinorUnits)}
            </dd>
          </dl>

          <div>
            {existingJob ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => router.push(`/app/jobs?detail=${existingJob.id}`)}
              >
                {t('detail.job.view')}
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                disabled={creatingJob}
                onClick={() => void handleCreateJob()}
              >
                {creatingJob ? t('detail.job.creating') : t('detail.job.create')}
              </Button>
            )}
            {jobError ? <p className="mt-2 text-sm text-red-600">{jobError}</p> : null}
          </div>

          <form onSubmit={(event) => void handleEditSubmit(event)} className="flex flex-col gap-4">
            <FormField
              label={t('scheduledAt')}
              name="edit-scheduledAt"
              type="datetime-local"
              required
              value={scheduledAtValue}
              onChange={(event) => setEditScheduledAt(event.target.value)}
            />

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-status" className="text-sm font-medium text-slate-700">
                {t('columns.status')}
              </label>
              <select
                id="edit-status"
                name="edit-status"
                value={statusValue}
                onChange={(event) => setEditStatus(event.currentTarget.value as BookingStatus)}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                {BOOKING_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {t(BOOKING_STATUS_LABEL_KEYS[status])}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="edit-team" className="text-sm font-medium text-slate-700">
                {t('columns.team')}
              </label>
              <select
                id="edit-team"
                name="edit-team"
                value={teamIdValue}
                onChange={(event) => setEditTeamId(event.currentTarget.value)}
                className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
              >
                <option value="">{t('unassigned')}</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>

            {editError ? <p className="text-sm text-red-600">{editError}</p> : null}
            <Button type="submit" disabled={updating}>
              {updating ? t('detail.saving') : t('detail.save')}
            </Button>
          </form>

          <div className="border-t border-slate-200 pt-4">
            <Button
              type="button"
              variant="destructive"
              disabled={deleteInProgress}
              onClick={() => {
                if (deletingRef.current) return;
                setConfirmDeleteOpen(true);
              }}
            >
              {deleteInProgress ? t('delete.deleting') : t('delete.trigger')}
            </Button>
            {deleteError ? <p className="mt-2 text-sm text-red-600">{deleteError}</p> : null}
          </div>

          <ConfirmDialog
            open={confirmDeleteOpen}
            onClose={() => setConfirmDeleteOpen(false)}
            onConfirm={handleConfirmDelete}
            title={t('delete.title')}
            description={fillBookingPlaceholders(t('delete.description'), {
              customer: booking.customer.fullName,
              service: booking.service.name,
            })}
            confirmLabel={t('delete.confirm')}
            confirming={deleteInProgress}
          />
        </div>
      )}
    </DetailDrawer>
  );
}
