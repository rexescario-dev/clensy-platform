// Default `en` messages for the bookings screens: BookingDataTable and the /app/bookings page (#252). This is the ONLY copy of
// these strings' original English text — apps/web is not expected to (and
// today does not) hold a parallel copy; it may layer partial overrides on
// top via ClensyI18nProvider, deep-merged with this catalog.
export const bookings = {
  columns: {
    customer: 'Customer',
    price: 'Price',
    property: 'Property',
    scheduled: 'Scheduled',
    service: 'Service',
    status: 'Status',
    team: 'Team',
  },
  create: {
    error: 'Unable to create booking.',
    open: '+ New Booking',
    placeholders: {
      customer: 'Select a customer',
      property: 'Select a property',
      propertyNeedsCustomer: 'Select a customer first',
      service: 'Select a service',
    },
    submit: 'Create booking',
    submitting: 'Creating…',
    teamOptional: 'Team (optional)',
    title: 'New booking',
  },
  delete: {
    confirm: 'Delete',
    deleting: 'Deleting…',
    description: 'This will permanently delete the booking for {customer} ({service}). This cannot be undone.',
    error: 'Unable to delete booking.',
    title: 'Delete this booking?',
    trigger: 'Delete booking',
  },
  detail: {
    fallbackTitle: 'Booking',
    job: {
      create: 'Create job',
      creating: 'Creating…',
      error: 'Unable to create job.',
      view: 'View job',
    },
    loadError: 'Unable to load booking.',
    notFound: 'Booking not found.',
    save: 'Save changes',
    saving: 'Saving…',
    title: '{customer} — {service}',
    updateError: 'Unable to update booking.',
    updated: 'Booking updated.',
  },
  empty: 'No bookings.',
  error: 'Unable to load bookings.',
  page: {
    loading: 'Loading…',
    title: 'Bookings',
  },
  scheduledAt: 'Scheduled at',
  sort: {
    ascending: 'Sort ascending (tap to sort descending)',
    descending: 'Sort descending (tap to sort ascending)',
    label: 'Sort by',
  },
  status: {
    cancelled: 'Cancelled',
    completed: 'Completed',
    confirmed: 'Confirmed',
    pending: 'Pending',
  },
  unassigned: 'Unassigned',
};
