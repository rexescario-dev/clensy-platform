import { BadRequestException } from '@nestjs/common';
import type { InstantRange } from '../../../platform/time/instant-range';

// The dates a report covers, and the instants they stand for (Laundry
// reporting spec §4.1).
export interface ReportRange {
  startDate: string;
  endDate: string;
  instants: InstantRange;
}

export const DAY_MS = 24 * 60 * 60 * 1000;

const FIRST_DATE = '2000-01-01';
const LAST_DATE = '2099-12-31';
// Asia/Manila is a fixed UTC+8 with no DST, as in
// `apps/web/lib/manila-time.ts`.
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 366;
const REPORT_DATE = /^\d{4}-\d{2}-\d{2}$/;

// Refuses a bad range before any data is read (spec §4.1 rule 3).
export function parseReportRange(
  startDate: string,
  endDate: string,
): ReportRange {
  const startDay = parseReportDate(startDate, 'startDate');
  const endDay = parseReportDate(endDate, 'endDate');
  if (startDay > endDay) {
    throw new BadRequestException('startDate must not be after endDate');
  }
  if ((endDay - startDay) / DAY_MS + 1 > MAX_RANGE_DAYS) {
    throw new BadRequestException(
      `A report covers at most ${MAX_RANGE_DAYS} days`,
    );
  }
  return {
    endDate,
    instants: {
      before: new Date(endDay + DAY_MS - MANILA_OFFSET_MS),
      from: new Date(startDay - MANILA_OFFSET_MS),
    },
    startDate,
  };
}

// The `YYYY-MM-DD` date of a time that stands for a calendar day in UTC.
export function toIsoDate(utcMs: number): string {
  return new Date(utcMs).toISOString().slice(0, 10);
}

// The date as UTC midnight, for calendar arithmetic only.
function parseReportDate(value: string, name: string): number {
  const utcMs = REPORT_DATE.test(value) ? Date.parse(value) : Number.NaN;
  // The round trip refuses a day that JavaScript rolls into the next month,
  // such as 30 February.
  if (Number.isNaN(utcMs) || toIsoDate(utcMs) !== value) {
    throw new BadRequestException(`${name} must be a date as YYYY-MM-DD`);
  }
  if (value < FIRST_DATE || value > LAST_DATE) {
    throw new BadRequestException(
      `${name} must be from ${FIRST_DATE} to ${LAST_DATE}`,
    );
  }
  return utcMs;
}
