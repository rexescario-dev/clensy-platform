import { describe, expect, it } from 'vitest';
import { promotionListFilter, promotionListSorting } from './promotions-page';

// W4 (#40 spec §4.9, §4.12): the list filters by name, code and the stored
// status, never by derived state.
describe('promotionListFilter', () => {
  it('sends nothing for empty filters', () => {
    expect(promotionListFilter({ code: '', name: '  ', status: '' })).toEqual({});
  });

  it('matches name and code anywhere, ignoring case, and the status exactly', () => {
    expect(promotionListFilter({ code: 'welc', name: ' Summer ', status: 'INACTIVE' })).toEqual({
      code: { iLike: '%welc%' },
      name: { iLike: '%Summer%' },
      status: { eq: 'INACTIVE' },
    });
  });

  it('escapes the LIKE wildcards in typed text', () => {
    expect(promotionListFilter({ code: 'A_B', name: '50%\\', status: '' })).toEqual({
      code: { iLike: '%A\\_B%' },
      name: { iLike: '%50\\%\\\\%' },
    });
  });
});

describe('promotionListSorting', () => {
  it('leaves the server default without a sort', () => {
    expect(promotionListSorting(null)).toBeUndefined();
  });

  it.each([
    ['name', 'asc', 'name', 'ASC'],
    ['startsAt', 'desc', 'startsAt', 'DESC'],
    ['createdAt', 'asc', 'createdAt', 'ASC'],
  ] as const)('sorts by %s %s, then id', (key, direction, field, expected) => {
    expect(promotionListSorting({ direction, key })).toEqual([
      { direction: expected, field },
      { direction: 'ASC', field: 'id' },
    ]);
  });

  it('ignores an unknown sort key', () => {
    expect(promotionListSorting({ direction: 'asc', key: 'code' })).toBeUndefined();
  });
});
