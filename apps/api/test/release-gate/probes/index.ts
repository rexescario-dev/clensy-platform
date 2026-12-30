import type { Probe } from '../probe';
import { CUSTOMER_PROBES } from './customers';
import { CATALOG_PROBES } from './catalog';
import { CLEANER_PROBES } from './cleaners';
import { BOOKING_PROBES } from './bookings';
import { BOOKING_REST_PROBES } from './bookings-rest';
import { JOB_PROBES } from './jobs';
import { LAUNDRY_PROBES } from './laundry';
import { BILLING_PROBES } from './billing';
import { LOGISTICS_PROBES } from './logistics';
import { PROMOTION_PROBES } from './promotions';
import { REPORT_PROBES } from './reports';
import { ADMIN_PROBES } from './admins';

// Exactly one probe per tenant GraphQL operation and REST route (Phase 1b).
export const PROBES: readonly Probe[] = [
  ...CUSTOMER_PROBES,
  ...CATALOG_PROBES,
  ...CLEANER_PROBES,
  ...BOOKING_PROBES,
  ...BOOKING_REST_PROBES,
  ...JOB_PROBES,
  ...LAUNDRY_PROBES,
  ...BILLING_PROBES,
  ...LOGISTICS_PROBES,
  ...PROMOTION_PROBES,
  ...REPORT_PROBES,
  ...ADMIN_PROBES,
];
