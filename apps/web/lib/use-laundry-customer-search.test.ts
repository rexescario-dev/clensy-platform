import type { LaundryCustomerOption } from '@clensy/web';
import { describe, expect, it } from 'vitest';
import {
  LAUNDRY_CUSTOMER_SEARCH_DEBOUNCE_MS,
  LAUNDRY_CUSTOMER_SEARCH_LIMIT,
  laundryCustomerExactEmailVariables,
  laundryCustomerSearchVariables,
  mergeLaundryCustomerResults,
} from './use-laundry-customer-search';

const option = (n: number, email = `c${n}@example.com`): LaundryCustomerOption => ({
  id: `c${n}`,
  email,
  fullName: `Customer ${n}`,
  phone: '',
});

describe('laundryCustomerSearchVariables', () => {
  it('matches name, phone and email with a contains iLike, 20 at most, by name then id', () => {
    expect(laundryCustomerSearchVariables('ana')).toEqual({
      filter: {
        or: [{ fullName: { iLike: '%ana%' } }, { phone: { iLike: '%ana%' } }, { email: { iLike: '%ana%' } }],
      },
      paging: { limit: 20 },
      sorting: [
        { direction: 'ASC', field: 'fullName' },
        { direction: 'ASC', field: 'id' },
      ],
    });
    expect(LAUNDRY_CUSTOMER_SEARCH_LIMIT).toBe(20);
    expect(LAUNDRY_CUSTOMER_SEARCH_DEBOUNCE_MS).toBe(300);
  });

  it('matches %, _ and \\ literally, as the list search does', () => {
    const pattern = '%50\\%\\_\\\\%';
    expect(laundryCustomerSearchVariables('50%_\\').filter).toEqual({
      or: [{ fullName: { iLike: pattern } }, { phone: { iLike: pattern } }, { email: { iLike: pattern } }],
    });
  });
});

describe('laundryCustomerExactEmailVariables', () => {
  it('reads one customer whose email equals the text, case-insensitively, with no wildcards', () => {
    expect(laundryCustomerExactEmailVariables('Ana@X.com')).toEqual({
      filter: { email: { iLike: 'Ana@X.com' } },
      paging: { limit: 1 },
    });
  });

  it('escapes _ so it matches literally', () => {
    expect(laundryCustomerExactEmailVariables('a_b').filter).toEqual({ email: { iLike: 'a\\_b' } });
  });
});

describe('mergeLaundryCustomerResults', () => {
  const page = Array.from({ length: 20 }, (_, i) => option(i + 1));

  it('returns the contains page as given when nothing matches exactly', () => {
    expect(mergeLaundryCustomerResults([], [option(1), option(2)], 2)).toEqual({
      options: [option(1), option(2)],
      truncated: false,
    });
    expect(mergeLaundryCustomerResults([], [option(1)], 5)).toEqual({ options: [option(1)], truncated: true });
  });

  it('moves an exact match inside the page to the front without duplicating it', () => {
    const result = mergeLaundryCustomerResults([option(3)], [option(1), option(2), option(3)], 3);
    expect(result.options.map((o) => o.id)).toEqual(['c3', 'c1', 'c2']);
    expect(result.truncated).toBe(false);
  });

  it('pins an exact match outside a full page and keeps 20 rows', () => {
    const exact = option(99);
    const result = mergeLaundryCustomerResults([exact], page, 31);
    expect(result.options).toHaveLength(20);
    expect(result.options[0]).toBe(exact);
    expect(result.options.slice(1).map((o) => o.id)).toEqual(page.slice(0, 19).map((o) => o.id));
    expect(result.truncated).toBe(true);
  });

  it('returns the exact match alone when the contains page is empty', () => {
    expect(mergeLaundryCustomerResults([option(7)], [], 0)).toEqual({ options: [option(7)], truncated: false });
  });
});
