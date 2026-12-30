import { DAY_MS, type ReportRange, toIsoDate } from './report-range';

export enum LaundryReportGranularity {
  DAY = 'DAY',
  WEEK = 'WEEK',
  MONTH = 'MONTH',
}

// One period of the summary, both dates included.
export interface ReportBucket {
  startDate: string;
  endDate: string;
}

// Every bucket of the range, oldest first. Weeks run Monday to Sunday and
// months are calendar months; a bucket that crosses an edge of the range is
// cut there (Laundry reporting spec §4.3).
export function reportBuckets(
  range: ReportRange,
  granularity: LaundryReportGranularity,
): ReportBucket[] {
  // A date-only string parses as UTC midnight, so no time zone takes part.
  const lastDay = Date.parse(range.endDate);
  const buckets: ReportBucket[] = [];
  let day = Date.parse(range.startDate);
  while (day <= lastDay) {
    const end = Math.min(periodEnd(day, granularity), lastDay);
    buckets.push({ endDate: toIsoDate(end), startDate: toIsoDate(day) });
    day = end + DAY_MS;
  }
  return buckets;
}

// The last day of the calendar period that holds `day`.
function periodEnd(day: number, granularity: LaundryReportGranularity): number {
  const date = new Date(day);
  switch (granularity) {
    case LaundryReportGranularity.DAY:
      return day;
    case LaundryReportGranularity.WEEK:
      // `getUTCDay` counts from Sunday, which ends the week here.
      return day + ((7 - date.getUTCDay()) % 7) * DAY_MS;
    case LaundryReportGranularity.MONTH:
      // Day 0 of the next month is the last day of this one.
      return Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0);
  }
}
