import { sumExact } from './exact-sum';

// Money received and refunded, and what was kept of it: received minus
// refunded, so it is negative when more was returned than came in (Laundry
// reporting spec §3).
export interface PaymentFigures {
  keptMinorUnits: number;
  receivedMinorUnits: number;
  refundedMinorUnits: number;
}

export type MoneyMoved = Omit<PaymentFigures, 'keptMinorUnits'>;

export function sumPaymentFigures(rows: readonly MoneyMoved[]): PaymentFigures {
  const receivedMinorUnits = sumExact(rows, 'receivedMinorUnits');
  const refundedMinorUnits = sumExact(rows, 'refundedMinorUnits');
  return {
    // Neither sum is negative, so the difference is exact too.
    keptMinorUnits: receivedMinorUnits - refundedMinorUnits,
    receivedMinorUnits,
    refundedMinorUnits,
  };
}
