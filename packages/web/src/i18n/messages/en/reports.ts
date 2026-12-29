// Default `en` messages for the laundry reports (#43 spec §4.11). Keys under
// `granularity`, `preset`, `rankingOrder` and `usageKind` are the stable
// values, reached through the REPORT_*_LABEL_KEYS maps; `rangeError` keys come
// from `reportRangeError`. Payment method, payment status and direction labels
// are the `laundry` namespace's.
export const reports = {
  granularity: {
    DAY: 'Day',
    MONTH: 'Month',
    WEEK: 'Week',
  },
  preset: {
    LAST_MONTH: 'Last month',
    THIS_MONTH: 'This month',
    THIS_WEEK: 'This week',
    TODAY: 'Today',
  },
  rangeError: {
    invalidDate: 'Enter a valid date.',
    outOfBounds: 'Use dates from 2000-01-01 to 2099-12-31.',
    startAfterEnd: 'The start date must not be after the end date.',
    tooLong: 'A report covers at most 366 days.',
  },
  rankingOrder: {
    MONEY_KEPT: 'Money kept',
    ORDERS: 'Orders',
  },
  usageKind: {
    ADD_ON: 'Add-on',
    SERVICE: 'Service',
  },
};
