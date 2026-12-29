import {
  LaundryReportGranularity,
  reportBuckets,
} from '../domain/report-buckets';
import { parseReportRange } from '../domain/report-range';

const DAY_MS = 24 * 60 * 60 * 1000;

function buckets(
  startDate: string,
  endDate: string,
  granularity: LaundryReportGranularity,
): { endDate: string; startDate: string }[] {
  return reportBuckets(parseReportRange(startDate, endDate), granularity);
}

function dayAfter(date: string): string {
  return new Date(Date.parse(date) + DAY_MS).toISOString().slice(0, 10);
}

// R3 (Laundry reporting spec §4.3).
describe('reportBuckets', () => {
  it('cuts Monday-to-Sunday weeks at the edges, across a year end', () => {
    // 2026-12-16 is a Wednesday and 2027-01-12 a Tuesday.
    expect(
      buckets('2026-12-16', '2027-01-12', LaundryReportGranularity.WEEK),
    ).toEqual([
      { endDate: '2026-12-20', startDate: '2026-12-16' },
      { endDate: '2026-12-27', startDate: '2026-12-21' },
      { endDate: '2027-01-03', startDate: '2026-12-28' },
      { endDate: '2027-01-10', startDate: '2027-01-04' },
      { endDate: '2027-01-12', startDate: '2027-01-11' },
    ]);
  });

  it('ends a week that starts on a Sunday the same day', () => {
    expect(
      buckets('2027-01-03', '2027-01-04', LaundryReportGranularity.WEEK),
    ).toEqual([
      { endDate: '2027-01-03', startDate: '2027-01-03' },
      { endDate: '2027-01-04', startDate: '2027-01-04' },
    ]);
  });

  it('cuts calendar months at the edges, across a year end', () => {
    expect(
      buckets('2026-12-16', '2027-01-12', LaundryReportGranularity.MONTH),
    ).toEqual([
      { endDate: '2026-12-31', startDate: '2026-12-16' },
      { endDate: '2027-01-12', startDate: '2027-01-01' },
    ]);
  });

  it('ends February on the 29th in a leap year', () => {
    expect(
      buckets('2024-02-01', '2024-03-01', LaundryReportGranularity.MONTH),
    ).toEqual([
      { endDate: '2024-02-29', startDate: '2024-02-01' },
      { endDate: '2024-03-01', startDate: '2024-03-01' },
    ]);
  });

  it('returns 366 daily buckets, oldest first', () => {
    const days = buckets(
      '2026-01-01',
      '2027-01-01',
      LaundryReportGranularity.DAY,
    );

    expect(days).toHaveLength(366);
    expect(days[0]).toEqual({
      endDate: '2026-01-01',
      startDate: '2026-01-01',
    });
    expect(days[365]).toEqual({
      endDate: '2027-01-01',
      startDate: '2027-01-01',
    });
    expect(days.every((day) => day.startDate === day.endDate)).toBe(true);
  });

  it.each(Object.values(LaundryReportGranularity))(
    'covers the whole range by %s with no gap or overlap',
    (granularity) => {
      const result = buckets('2026-02-11', '2027-02-10', granularity);

      expect(result[0].startDate).toBe('2026-02-11');
      expect(result[result.length - 1].endDate).toBe('2027-02-10');
      result.forEach((bucket, index) => {
        expect(bucket.startDate <= bucket.endDate).toBe(true);
        if (index > 0) {
          expect(bucket.startDate).toBe(dayAfter(result[index - 1].endDate));
        }
      });
    },
  );
});
