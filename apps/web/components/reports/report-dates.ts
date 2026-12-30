import type { ReportDateRange } from '@clensy/web';

// A `YYYY-MM-DD` report date is a calendar day, already in Manila: read and
// written as UTC, it never moves with the browser's time zone.
const dayFormatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });

// "Dec 1, 2026 to Dec 7, 2026", or the one date. `template` is
// "{start} to {end}" in the user's language.
export function formatReportDates({ endDate, startDate }: ReportDateRange, template: string): string {
  const start = formatDay(startDate);
  if (startDate === endDate) return start;
  return template.replace('{start}', () => start).replace('{end}', () => formatDay(endDate));
}

function formatDay(isoDate: string): string {
  return dayFormatter.format(new Date(`${isoDate}T00:00:00Z`));
}
