import { summarizePeriods } from '../domain/period-summary';
import { LaundryReportGranularity } from '../domain/report-buckets';
import { parseReportRange } from '../domain/report-range';

const RANGE = parseReportRange('2026-11-29', '2026-12-01');

// The database suite (S2, X1, X2) checks the figures; these are the cases it
// cannot produce.
describe('summarizePeriods', () => {
  it('refuses a figure dated outside the range rather than drop it', () => {
    for (const date of ['2026-11-28', '2026-12-02']) {
      expect(() =>
        summarizePeriods(RANGE, LaundryReportGranularity.MONTH, {
          billed: [],
          moved: [{ date, receivedMinorUnits: 1, refundedMinorUnits: 0 }],
          priced: [],
        }),
      ).toThrow(`${date} is outside 2026-11-29 to 2026-12-01`);
    }
  });

  it('fails rather than round a total beyond the safe integers', () => {
    const moved = (date: string) => ({
      date,
      receivedMinorUnits: Number.MAX_SAFE_INTEGER,
      refundedMinorUnits: 0,
    });
    expect(() =>
      summarizePeriods(RANGE, LaundryReportGranularity.DAY, {
        billed: [],
        moved: [moved('2026-11-29'), moved('2026-12-01')],
        priced: [],
      }),
    ).toThrow(RangeError);
  });
});
