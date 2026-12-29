import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REPORT_PRESETS, manilaToday, reportPresetRange } from '../index';

// 00:30 on Friday 1 January 2027 in Manila; still 31 December 2026 west of it.
const NEW_YEAR_IN_MANILA = new Date('2026-12-31T16:30:00Z');

// Spec §4.1 rule 4 and §4.11 (#43 plan W1): the presets are Manila dates,
// whatever the browser's time zone.
describe.each(['America/Los_Angeles', 'UTC', 'Pacific/Kiritimati'])('report presets with the browser in %s', (zone) => {
  beforeEach(() => {
    vi.stubEnv('TZ', zone);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('really runs in that zone', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
  });

  it('gives today, this week, this month and last month in Manila', () => {
    expect(reportPresetRange('TODAY', NEW_YEAR_IN_MANILA)).toEqual({ endDate: '2027-01-01', startDate: '2027-01-01' });
    expect(reportPresetRange('THIS_WEEK', NEW_YEAR_IN_MANILA)).toEqual({ endDate: '2027-01-01', startDate: '2026-12-28' });
    expect(reportPresetRange('THIS_MONTH', NEW_YEAR_IN_MANILA)).toEqual({ endDate: '2027-01-01', startDate: '2027-01-01' });
    expect(reportPresetRange('LAST_MONTH', NEW_YEAR_IN_MANILA)).toEqual({ endDate: '2026-12-31', startDate: '2026-12-01' });
  });

  it('turns the day at 16:00 UTC', () => {
    expect(manilaToday(new Date('2026-12-31T15:59:59.999Z'))).toBe('2026-12-31');
    expect(manilaToday(new Date('2026-12-31T16:00:00.000Z'))).toBe('2027-01-01');
  });

  it('reads the current time when no clock is given', () => {
    vi.useFakeTimers();
    vi.setSystemTime(NEW_YEAR_IN_MANILA);
    expect(manilaToday()).toBe('2027-01-01');
    expect(reportPresetRange('TODAY')).toEqual({ endDate: '2027-01-01', startDate: '2027-01-01' });
  });
});

describe('the edges of the presets', () => {
  // Noon in Manila on the given date.
  const at = (date: string) => new Date(`${date}T04:00:00Z`);

  it('starts "This week" on Monday, also on a Sunday and on a Monday', () => {
    expect(reportPresetRange('THIS_WEEK', at('2027-01-03'))).toEqual({ endDate: '2027-01-03', startDate: '2026-12-28' });
    expect(reportPresetRange('THIS_WEEK', at('2027-01-04'))).toEqual({ endDate: '2027-01-04', startDate: '2027-01-04' });
  });

  it('gives the whole of February as last month, leap or not', () => {
    expect(reportPresetRange('LAST_MONTH', at('2028-03-31'))).toEqual({ endDate: '2028-02-29', startDate: '2028-02-01' });
    expect(reportPresetRange('LAST_MONTH', at('2027-03-31'))).toEqual({ endDate: '2027-02-28', startDate: '2027-02-01' });
  });

  it('lists the four presets in the order of the page', () => {
    expect(REPORT_PRESETS).toEqual(['TODAY', 'THIS_WEEK', 'THIS_MONTH', 'LAST_MONTH']);
  });
});
