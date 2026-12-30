import { sumExact } from './exact-sum';
import {
  type MoneyMoved,
  type PaymentFigures,
  sumPaymentFigures,
} from './payment-figures';
import {
  type LaundryReportGranularity,
  type ReportBucket,
  reportBuckets,
} from './report-buckets';
import type { ReportRange } from './report-range';

// What was billed, over the counted invoices.
export interface RevenueFigures {
  discountMinorUnits: number;
  feesMinorUnits: number;
  grossMinorUnits: number;
  invoiceCount: number;
  netMinorUnits: number;
  subtotalMinorUnits: number;
}

export interface VolumeFigures {
  orderCount: number;
  weightGrams: number;
}

// Net (billed) and kept (received) answer different questions, and are never
// subtracted from each other (Laundry reporting spec §4.3).
export interface PeriodFigures {
  payments: PaymentFigures;
  revenue: RevenueFigures;
  volume: VolumeFigures;
}

export type PeriodBucket = PeriodFigures & ReportBucket;

export interface PeriodSummary {
  // Every bucket of the range, oldest first, empty ones included.
  buckets: PeriodBucket[];
  totals: PeriodFigures;
}

// The owning modules' figures by Manila date; a date with none is absent.
export interface DatedFigures {
  billed: readonly (Dated & RevenueFigures)[];
  moved: readonly (Dated & MoneyMoved)[];
  priced: readonly (Dated & VolumeFigures)[];
}

interface Dated {
  date: string;
}

export function summarizePeriods(
  range: ReportRange,
  granularity: LaundryReportGranularity,
  { billed, moved, priced }: DatedFigures,
): PeriodSummary {
  const buckets = reportBuckets(range, granularity);
  const billedIn = groupByBucket(range, buckets, billed);
  const movedIn = groupByBucket(range, buckets, moved);
  const pricedIn = groupByBucket(range, buckets, priced);
  const periods = buckets.map((bucket, index) => ({
    ...bucket,
    payments: sumPaymentFigures(movedIn[index]),
    revenue: sumRevenue(billedIn[index]),
    volume: sumVolume(pricedIn[index]),
  }));
  // The totals are summed from the buckets, so the two cannot disagree.
  return {
    buckets: periods,
    totals: {
      payments: sumPaymentFigures(periods.map((period) => period.payments)),
      revenue: sumRevenue(periods.map((period) => period.revenue)),
      volume: sumVolume(periods.map((period) => period.volume)),
    },
  };
}

// The rows of each bucket, by the bucket's index. A row dated outside the
// range means that its reader and the range disagree: the report fails
// rather than leave the row out.
function groupByBucket<T extends Dated>(
  range: ReportRange,
  buckets: readonly ReportBucket[],
  rows: readonly T[],
): T[][] {
  const groups: T[][] = buckets.map(() => []);
  for (const row of rows) {
    // `YYYY-MM-DD` dates sort as text.
    const index = buckets.findIndex(
      ({ endDate, startDate }) => startDate <= row.date && row.date <= endDate,
    );
    if (index < 0) {
      throw new Error(
        `A figure dated ${row.date} is outside ${range.startDate} to ${range.endDate}`,
      );
    }
    groups[index].push(row);
  }
  return groups;
}

function sumRevenue(rows: readonly RevenueFigures[]): RevenueFigures {
  return {
    discountMinorUnits: sumExact(rows, 'discountMinorUnits'),
    feesMinorUnits: sumExact(rows, 'feesMinorUnits'),
    grossMinorUnits: sumExact(rows, 'grossMinorUnits'),
    invoiceCount: sumExact(rows, 'invoiceCount'),
    netMinorUnits: sumExact(rows, 'netMinorUnits'),
    subtotalMinorUnits: sumExact(rows, 'subtotalMinorUnits'),
  };
}

function sumVolume(rows: readonly VolumeFigures[]): VolumeFigures {
  return {
    orderCount: sumExact(rows, 'orderCount'),
    weightGrams: sumExact(rows, 'weightGrams'),
  };
}
