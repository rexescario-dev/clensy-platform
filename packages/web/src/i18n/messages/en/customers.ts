// Default `en` copy for the customer drawer's read-only sections (#41;
// Customer History & Loyalty spec §4.7). Order status, invoice payment
// status and "Overpaid by" come from the `laundry` namespace, so the drawer
// and the billing page never disagree.
export const customers = {
  balance: {
    credit: 'Credit',
    error: 'Unable to load the balance.',
    outstanding: 'Outstanding',
    title: 'Balance',
  },
  history: {
    columns: {
      created: 'Created',
      due: 'Due',
      order: 'Order',
      payment: 'Payment',
      status: 'Status',
      total: 'Total',
    },
    empty: 'No laundry orders.',
    error: 'Unable to load laundry history.',
    invoicesLoading: 'Loading…',
    invoicesUnavailable: 'Unavailable',
    notInvoiced: 'Not invoiced',
    title: 'Laundry history',
  },
  loyalty: {
    error: 'Unable to load loyalty figures.',
    lifetimeSpend: 'Lifetime spend',
    paidTransactions: 'Paid transactions',
    title: 'Loyalty',
  },
};
