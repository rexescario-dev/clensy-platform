'use client';
import {
  useCustomersByExactEmailQuery,
  useCustomersQuery,
  type CustomersByExactEmailQueryVariables,
  type CustomersQueryVariables,
} from '@clensy/client';
import type { LaundryCustomerOption, LaundryCustomerSearchStatus } from '@clensy/web';
import { useEffect, useState } from 'react';
import { escapeLikePattern } from './laundry-order-list-query';

export const LAUNDRY_CUSTOMER_SEARCH_LIMIT = 20;
export const LAUNDRY_CUSTOMER_SEARCH_DEBOUNCE_MS = 300;

export interface LaundryCustomerSearch {
  options: readonly LaundryCustomerOption[];
  status: LaundryCustomerSearchStatus;
  truncated: boolean;
}

const IDLE: LaundryCustomerSearch = { options: [], status: 'idle', truncated: false };
const LOADING: LaundryCustomerSearch = { options: [], status: 'loading', truncated: false };
const FAILED: LaundryCustomerSearch = { options: [], status: 'error', truncated: false };

// The intake modal's customer search (lifecycle spec §8.4.4: any customer
// the customers query returns, not only the first 100; amendment #182 §9.5).
// The contains read: one term, matched on the name, phone or email, on the
// server, escaped like the list's own search.
export function laundryCustomerSearchVariables(text: string): CustomersQueryVariables {
  const iLike = `%${escapeLikePattern(text)}%`;
  return {
    filter: { or: [{ fullName: { iLike } }, { phone: { iLike } }, { email: { iLike } }] },
    paging: { limit: LAUNDRY_CUSTOMER_SEARCH_LIMIT },
    sorting: [
      { direction: 'ASC', field: 'fullName' },
      { direction: 'ASC', field: 'id' },
    ],
  };
}

// The exact read: the one customer whose email equals the text, ignoring
// case (an `iLike` with no wildcards). It runs for every non-empty text.
export function laundryCustomerExactEmailVariables(text: string): CustomersByExactEmailQueryVariables {
  return { filter: { email: { iLike: escapeLikePattern(text) } }, paging: { limit: 1 } };
}

// An exact email match is pinned first and not repeated; the page stays at 20.
// `truncated` compares the contains read's total with the options shown.
export function mergeLaundryCustomerResults(
  exact: readonly LaundryCustomerOption[],
  contains: readonly LaundryCustomerOption[],
  containsTotalCount: number,
): { options: LaundryCustomerOption[]; truncated: boolean } {
  const pinned = exact[0];
  const options = pinned
    ? [pinned, ...contains.filter((customer) => customer.id !== pinned.id)].slice(0, LAUNDRY_CUSTOMER_SEARCH_LIMIT)
    : [...contains];
  return { options, truncated: containsTotalCount > options.length };
}

// The trimmed text is searched once typing pauses. The searched text starts
// empty, so even a first non-empty text waits out the debounce, and an empty
// input sends no query, at once rather than after the debounce. Options are
// returned only when the searched text is the input's text and both reads
// have settled: while they differ, or either read is loading, the result is
// `loading` with no options, so a result for an older text is never offered
// for a newer one. `truncated` says the server counted more matches than the
// page holds.
export function useLaundryCustomerSearch(query: string): LaundryCustomerSearch {
  const text = query.trim();
  const [searched, setSearched] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSearched(text), LAUNDRY_CUSTOMER_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  // An empty input skips at once; a pending debounce never re-enables it.
  const skip = text === '' || searched === '';
  const contains = useCustomersQuery({
    fetchPolicy: 'network-only',
    skip,
    variables: laundryCustomerSearchVariables(searched),
  });
  const exact = useCustomersByExactEmailQuery({
    fetchPolicy: 'network-only',
    skip,
    variables: laundryCustomerExactEmailVariables(searched),
  });

  if (text === '') return IDLE;
  if (searched !== text || contains.loading || exact.loading) return LOADING;
  if (contains.error || exact.error) return FAILED;
  const nodes = contains.data?.customers.nodes ?? [];
  return {
    ...mergeLaundryCustomerResults(
      exact.data?.customers.nodes ?? [],
      nodes,
      contains.data?.customers.totalCount ?? nodes.length,
    ),
    status: 'ready',
  };
}
