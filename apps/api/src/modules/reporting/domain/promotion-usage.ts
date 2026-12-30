import { sumExact } from './exact-sum';
import { compareIds } from './report-page';

// A counted invoice whose discount is above 0.
export interface DiscountedInvoice {
  invoiceId: string;
  appliedPromotionId: string | null;
  customerId: string;
  discountMinorUnits: number;
}

// The frozen record of one promotion applied to one order.
export interface PromotionSnapshot {
  id: string;
  promotionId: string | null;
  appliedAt: Date;
  code: string | null;
  name: string;
}

// The discount billed under one promotion (Laundry reporting spec §4.7).
export interface PromotionUsageRow {
  promotionId: string;
  code: string | null;
  customerCount: number;
  discountMinorUnits: number;
  invoiceCount: number;
  name: string;
}

interface PromotionGroup {
  invoices: DiscountedInvoice[];
  // The most recently applied of the group's snapshots.
  latest: PromotionSnapshot;
}

// One row for each promotion, in no order. Throws when an invoice cannot be
// traced to its promotion: the report fails rather than leave a discount out.
export function buildPromotionUsage(
  invoices: readonly DiscountedInvoice[],
  snapshots: readonly PromotionSnapshot[],
): PromotionUsageRow[] {
  const snapshotsById = new Map(snapshots.map((row) => [row.id, row]));
  const groups = new Map<string, PromotionGroup>();
  for (const invoice of invoices) {
    const snapshot =
      invoice.appliedPromotionId === null
        ? undefined
        : snapshotsById.get(invoice.appliedPromotionId);
    if (!snapshot || snapshot.promotionId === null) {
      throw new Error(
        `The discount of invoice ${invoice.invoiceId} cannot be traced to a promotion`,
      );
    }
    const group = groups.get(snapshot.promotionId);
    if (!group) {
      groups.set(snapshot.promotionId, {
        invoices: [invoice],
        latest: snapshot,
      });
      continue;
    }
    group.invoices.push(invoice);
    if (compareApplied(snapshot, group.latest) > 0) group.latest = snapshot;
  }
  return [...groups].map(([promotionId, group]) => ({
    promotionId,
    code: group.latest.code,
    customerCount: new Set(group.invoices.map((row) => row.customerId)).size,
    discountMinorUnits: sumExact(group.invoices, 'discountMinorUnits'),
    invoiceCount: group.invoices.length,
    name: group.latest.name,
  }));
}

// Highest discount first, then most invoices, then promotion id.
export function comparePromotionUsage(
  a: PromotionUsageRow,
  b: PromotionUsageRow,
): number {
  return (
    b.discountMinorUnits - a.discountMinorUnits ||
    b.invoiceCount - a.invoiceCount ||
    compareIds(a.promotionId, b.promotionId)
  );
}

// Positive when `a` was applied after `b`; on an equal time, when its id is
// higher.
function compareApplied(a: PromotionSnapshot, b: PromotionSnapshot): number {
  return (
    a.appliedAt.getTime() - b.appliedAt.getTime() || compareIds(a.id, b.id)
  );
}
