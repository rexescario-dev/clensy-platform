// The dates a report covers, both included, as `YYYY-MM-DD` in Asia/Manila.
// The names are those of the queries' variables.
export interface ReportDateRange {
  endDate: string;
  startDate: string;
}

// Keys in the `reports` namespace.
export const REPORT_RANGE_ERROR_KEYS = [
  'rangeError.invalidDate',
  'rangeError.outOfBounds',
  'rangeError.startAfterEnd',
  'rangeError.tooLong',
] as const;
export type ReportRangeErrorKey = (typeof REPORT_RANGE_ERROR_KEYS)[number];

const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_DATE = '2000-01-01';
const LAST_DATE = '2099-12-31';
// Asia/Manila is a fixed UTC+8 with no DST, as in the API and in
// `apps/web/lib/manila-time.ts`, which this package must not import.
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const REPORT_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Today's date in Manila, whatever the browser's time zone.
export function manilaToday(now: Date = new Date()): string {
  return toIsoDate(now.getTime() + MANILA_OFFSET_MS);
}

// Why the API would refuse this range, or null (spec §4.1 rules 1 to 3). The
// API stays the authority: this only keeps a refused request from being sent
// (§4.11). The checks run in the API's order, so both name the same fault.
export function reportRangeError(startDate: string, endDate: string): ReportRangeErrorKey | null {
  const dateError = reportDateError(startDate) ?? reportDateError(endDate);
  if (dateError !== null) return dateError;
  if (startDate > endDate) return 'rangeError.startAfterEnd';
  const days = (Date.parse(endDate) - Date.parse(startDate)) / DAY_MS + 1;
  return days > MAX_RANGE_DAYS ? 'rangeError.tooLong' : null;
}

// The `YYYY-MM-DD` date of a time that stands for a calendar day in UTC.
export function toIsoDate(utcMs: number): string {
  return new Date(utcMs).toISOString().slice(0, 10);
}

function reportDateError(value: string): ReportRangeErrorKey | null {
  const utcMs = REPORT_DATE.test(value) ? Date.parse(value) : Number.NaN;
  // The round trip refuses a day that JavaScript rolls into the next month,
  // such as 30 February.
  if (Number.isNaN(utcMs) || toIsoDate(utcMs) !== value) return 'rangeError.invalidDate';
  return value < FIRST_DATE || value > LAST_DATE ? 'rangeError.outOfBounds' : null;
}
