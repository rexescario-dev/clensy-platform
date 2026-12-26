import type { PromotionFilter, PromotionSort } from '@clensy/client';
import type { PromotionStatus } from '@clensy/web';

// The `/app/promotions` list query (#40 spec §4.9, §4.12): filters by name,
// code and the stored status, never by derived state; sorts by name,
// `startsAt` and created.

export interface PromotionListFilters {
  code: string;
  name: string;
  status: PromotionStatus | '';
}

export interface PromotionListSortState {
  direction: 'asc' | 'desc';
  key: string;
}

export const PROMOTION_SORT_KEYS = ['createdAt', 'name', 'startsAt'] as const;
export type PromotionSortKey = (typeof PROMOTION_SORT_KEYS)[number];

export function promotionListFilter(filters: PromotionListFilters): PromotionFilter {
  const filter: PromotionFilter = {};
  const code = filters.code.trim();
  const name = filters.name.trim();
  if (code !== '') filter.code = { iLike: containsPattern(code) };
  if (name !== '') filter.name = { iLike: containsPattern(name) };
  if (filters.status !== '') filter.status = { eq: filters.status };
  return filter;
}

// `undefined` keeps the server's default (newest first, then id).
export function promotionListSorting(sort: PromotionListSortState | null): PromotionSort[] | undefined {
  if (sort === null || !isPromotionSortKey(sort.key)) return undefined;
  return [
    { direction: sort.direction === 'asc' ? 'ASC' : 'DESC', field: sort.key },
    { direction: 'ASC', field: 'id' },
  ];
}

// Postgres ILIKE's default escape character is the backslash.
function containsPattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

function isPromotionSortKey(key: string): key is PromotionSortKey {
  return (PROMOTION_SORT_KEYS as readonly string[]).includes(key);
}
