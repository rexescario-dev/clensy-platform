import { BadRequestException } from '@nestjs/common';
import { parseReportRange } from '../domain/report-range';

describe('parseReportRange', () => {
  // R1 (Laundry reporting spec §4.1 rule 4): the edges are Manila midnights,
  // start inclusive and end exclusive.
  it('turns one day into the two Manila midnights around it', () => {
    expect(parseReportRange('2026-12-01', '2026-12-01')).toEqual({
      endDate: '2026-12-01',
      instants: {
        before: new Date('2026-12-01T16:00:00.000Z'),
        from: new Date('2026-11-30T16:00:00.000Z'),
      },
      startDate: '2026-12-01',
    });
  });

  it('crosses a year end at Manila midnight', () => {
    expect(parseReportRange('2027-01-01', '2027-01-01').instants).toEqual({
      before: new Date('2027-01-01T16:00:00.000Z'),
      from: new Date('2026-12-31T16:00:00.000Z'),
    });
  });

  // R2 (spec §4.1 rules 1-3).
  it.each([
    ['a one-digit month', '2026-1-01', '2026-01-31'],
    ['a thirteenth month', '2026-13-01', '2026-13-01'],
    ['30 February', '2026-02-30', '2026-03-01'],
    ['29 February of a common year', '2023-02-29', '2023-03-01'],
    ['an empty start date', '', '2026-01-01'],
    ['an empty end date', '2026-01-01', ''],
    ['a date with a time', '2026-01-01T00:00', '2026-01-01'],
    ['a trailing newline', '2026-01-01', '2026-01-01\n'],
    ['a start after the end', '2026-01-02', '2026-01-01'],
    ['367 days', '2026-01-01', '2027-01-02'],
    ['a date before 2000', '1999-12-31', '1999-12-31'],
    ['a date after 2099', '2100-01-01', '2100-01-01'],
  ])('refuses %s', (_name, startDate, endDate) => {
    expect(() => parseReportRange(startDate, endDate)).toThrow(
      BadRequestException,
    );
  });

  it.each([
    ['one day', '2026-01-01', '2026-01-01'],
    ['366 days', '2026-01-01', '2027-01-01'],
    ['all of 2024', '2024-01-01', '2024-12-31'],
    ['the first supported day', '2000-01-01', '2000-01-01'],
    ['the last supported day', '2099-12-31', '2099-12-31'],
    ['future dates', '2090-06-01', '2090-06-30'],
  ])('accepts %s', (_name, startDate, endDate) => {
    expect(parseReportRange(startDate, endDate)).toMatchObject({
      endDate,
      startDate,
    });
  });
});
