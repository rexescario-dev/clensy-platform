// What one customer's business amounts to (Customer History & Loyalty spec
// §4.4). Informational only: nothing is stored, and no points, tier or
// reward follows from it (owner decisions D2, D3).
export interface LoyaltyFigures {
  lifetimeSpendMinorUnits: number;
  paidTransactionCount: number;
}

export interface RetainedAmount {
  laundryOrderId: string;
  retainedMinorUnits: number;
}

// Grouped by order, never by invoice (§4.4 rule 1): an order counts once,
// however many amounts it has, while any money is kept. A sum past
// MAX_SAFE_INTEGER throws rather than return a rounded figure. Checking the
// lifetime sum is enough: a retained amount is never negative (§3), so no
// order's sum can be larger.
export function computeLoyaltyFigures(
  retained: readonly RetainedAmount[],
): LoyaltyFigures {
  const byOrder = new Map<string, number>();
  let lifetimeSpendMinorUnits = 0;
  for (const { laundryOrderId, retainedMinorUnits } of retained) {
    byOrder.set(
      laundryOrderId,
      (byOrder.get(laundryOrderId) ?? 0) + retainedMinorUnits,
    );
    lifetimeSpendMinorUnits += retainedMinorUnits;
    if (!Number.isSafeInteger(lifetimeSpendMinorUnits)) {
      throw new RangeError('Lifetime spend is not a safe integer');
    }
  }
  return {
    lifetimeSpendMinorUnits,
    paidTransactionCount: [...byOrder.values()].filter((sum) => sum > 0).length,
  };
}
