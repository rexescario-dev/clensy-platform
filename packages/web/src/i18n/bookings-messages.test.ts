import { describe, expect, it } from 'vitest';
import { getDefaultMessages } from './messages';

// The #252 bookings page, drawer and dialog messages (spec
// 2026-12-08-booking-drawer-dialog-labels §4.2, §6.5). Each English value is
// the page's text at f694e3b, so the default rendering is unchanged.
const NEW_KEYS: [string, string][] = [
  ['page.title', 'Bookings'],
  ['scheduledAt', 'Scheduled at'],
  ['create.open', '+ New Booking'],
  ['create.title', 'New booking'],
  ['create.submit', 'Create booking'],
  ['create.submitting', 'Creating…'],
  ['create.teamOptional', 'Team (optional)'],
  ['create.placeholders.customer', 'Select a customer'],
  ['create.placeholders.propertyNeedsCustomer', 'Select a customer first'],
  ['create.placeholders.property', 'Select a property'],
  ['create.placeholders.service', 'Select a service'],
  ['create.error', 'Unable to create booking.'],
  ['detail.title', '{customer} — {service}'],
  ['detail.fallbackTitle', 'Booking'],
  ['detail.loadError', 'Unable to load booking.'],
  ['detail.notFound', 'Booking not found.'],
  ['detail.job.view', 'View job'],
  ['detail.job.create', 'Create job'],
  ['detail.job.creating', 'Creating…'],
  ['detail.job.error', 'Unable to create job.'],
  ['detail.save', 'Save changes'],
  ['detail.saving', 'Saving…'],
  ['detail.updated', 'Booking updated.'],
  ['detail.updateError', 'Unable to update booking.'],
  ['delete.trigger', 'Delete booking'],
  ['delete.deleting', 'Deleting…'],
  ['delete.title', 'Delete this booking?'],
  ['delete.description', 'This will permanently delete the booking for {customer} ({service}). This cannot be undone.'],
  ['delete.confirm', 'Delete'],
  ['delete.error', 'Unable to delete booking.'],
];

function resolve(messages: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, segment) => {
    if (node === null || node === undefined) return undefined;
    return (node as Record<string, unknown>)[segment];
  }, messages);
}

describe('bookings messages (#252)', () => {
  it("defines the #252 keys with today's English text", () => {
    const { bookings } = getDefaultMessages();
    expect(NEW_KEYS).toHaveLength(30);
    for (const [path, value] of NEW_KEYS) {
      expect(resolve(bookings, path), path).toBe(value);
    }
  });

  it('keeps the existing bookings keys unchanged (characterization)', () => {
    const { bookings } = getDefaultMessages();
    expect(bookings.columns).toEqual({
      customer: 'Customer',
      price: 'Price',
      property: 'Property',
      scheduled: 'Scheduled',
      service: 'Service',
      status: 'Status',
      team: 'Team',
    });
    expect(bookings.empty).toBe('No bookings.');
    expect(bookings.error).toBe('Unable to load bookings.');
    expect(bookings.sort).toEqual({
      ascending: 'Sort ascending (tap to sort descending)',
      descending: 'Sort descending (tap to sort ascending)',
      label: 'Sort by',
    });
    expect(bookings.status).toEqual({
      cancelled: 'Cancelled',
      completed: 'Completed',
      confirmed: 'Confirmed',
      pending: 'Pending',
    });
    expect(bookings.unassigned).toBe('Unassigned');
  });
});

// #257 (spec 2026-12-09-bookings-loading-text §4.1, §6.1): one key shared by
// the page's Suspense fallback and the drawer's loading state. Its English
// value is LoadingState's default, so the default rendering is unchanged.
describe('bookings messages (#257)', () => {
  it("defines page.loading with today's English text", () => {
    expect(resolve(getDefaultMessages().bookings, 'page.loading')).toBe('Loading…');
  });
});
