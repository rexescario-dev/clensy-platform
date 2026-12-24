import type { Invoice } from './invoice';
import { amountDueMinorUnits } from './invoice-amount-due';
import { InvoicePaymentStatus } from './invoice-payment-status';

// What one customer owes and is owed (Customer History & Loyalty spec
// §4.3). The two are reported separately and never netted: no operation
// applies one invoice's credit to another.
export interface CustomerBalance {
  creditMinorUnits: number;
  outstandingMinorUnits: number;
}

// Neither status is a receivable: a VOID invoice no longer applies, and
// nothing is expected on a REFUNDED one (owner decision D4).
export const NON_RECEIVABLE_PAYMENT_STATUSES: readonly InvoicePaymentStatus[] =
  [InvoicePaymentStatus.REFUNDED, InvoicePaymentStatus.VOID];

// `invoices` are the customer's receivable invoices only. A sum past
// MAX_SAFE_INTEGER throws rather than return a rounded figure (§4.2 rule 4).
export function computeCustomerBalance(
  invoices: readonly Pick<
    Invoice,
    'amountPaidMinorUnits' | 'totalMinorUnits'
  >[],
): CustomerBalance {
  let creditMinorUnits = 0;
  let outstandingMinorUnits = 0;
  for (const invoice of invoices) {
    const due = amountDueMinorUnits(invoice);
    if (due > 0) {
      outstandingMinorUnits = addExact(outstandingMinorUnits, due);
    } else if (due < 0) {
      creditMinorUnits = addExact(creditMinorUnits, -due);
    }
  }
  return { creditMinorUnits, outstandingMinorUnits };
}

function addExact(sum: number, amount: number): number {
  const next = sum + amount;
  if (!Number.isSafeInteger(next)) {
    throw new RangeError('Customer balance is not a safe integer');
  }
  return next;
}
