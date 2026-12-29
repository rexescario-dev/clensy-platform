import { auth } from './messages/en/auth';
import { bookings } from './messages/en/bookings';
import { customers } from './messages/en/customers';
import { jobs } from './messages/en/jobs';
import { laundry } from './messages/en/laundry';
import { promotions } from './messages/en/promotions';
import { reports } from './messages/en/reports';
import { roles } from './messages/en/roles';
import { staff } from './messages/en/staff';

// Mirrors apps/web/i18n/messages.ts's own getMessages() convention (a flat
// object keyed by namespace, assembled from per-namespace files) — the same
// pattern, applied to @clensy/web's own reusable-component messages rather
// than apps/web's page-level ones. Add a line here per namespace as more
// @clensy/web components need translation.
export function getDefaultMessages() {
  return { auth, bookings, customers, jobs, laundry, promotions, reports, roles, staff };
}

export type ClensyMessages = ReturnType<typeof getDefaultMessages>;
