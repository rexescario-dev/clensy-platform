import { manilaToday, toIsoDate, type ReportDateRange } from './report-range';

export type ReportPreset = 'LAST_MONTH' | 'THIS_MONTH' | 'THIS_WEEK' | 'TODAY';

// In the order of spec §4.11's sketch.
export const REPORT_PRESETS: readonly ReportPreset[] = ['TODAY', 'THIS_WEEK', 'THIS_MONTH', 'LAST_MONTH'];

// Keys in the `reports` namespace.
export const REPORT_PRESET_LABEL_KEYS: { readonly [P in ReportPreset]: `preset.${P}` } = {
  LAST_MONTH: 'preset.LAST_MONTH',
  THIS_MONTH: 'preset.THIS_MONTH',
  THIS_WEEK: 'preset.THIS_WEEK',
  TODAY: 'preset.TODAY',
};

// Manila dates (spec §4.1 rule 4). Every preset but "Last month" ends today,
// and weeks start on Monday. The calendar arithmetic is all in UTC, so the
// browser's time zone takes no part.
export function reportPresetRange(preset: ReportPreset, now: Date = new Date()): ReportDateRange {
  const today = manilaToday(now);
  const day = new Date(today);
  const year = day.getUTCFullYear();
  const month = day.getUTCMonth();

  switch (preset) {
    case 'LAST_MONTH':
      // Day 0 of a month is the last day of the one before.
      return { endDate: toIsoDate(Date.UTC(year, month, 0)), startDate: toIsoDate(Date.UTC(year, month - 1, 1)) };
    case 'THIS_MONTH':
      return { endDate: today, startDate: toIsoDate(Date.UTC(year, month, 1)) };
    case 'THIS_WEEK':
      // `getUTCDay` counts from Sunday, which ends the week here.
      return { endDate: today, startDate: toIsoDate(Date.UTC(year, month, day.getUTCDate() - ((day.getUTCDay() + 6) % 7))) };
    case 'TODAY':
      return { endDate: today, startDate: today };
  }
}
