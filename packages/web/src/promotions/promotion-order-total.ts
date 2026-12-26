// The order total after its applied discount, before fees (#40 spec
// §4.12). The discount base is the order total (D1) and the discount never
// exceeds it (A3); the floor at 0 only guards bad input.
export function orderTotalAfterDiscount(totalMinorUnits: number, discountMinorUnits: number): number {
  return Math.max(0, totalMinorUnits - discountMinorUnits);
}
