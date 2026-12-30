import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import {
  addExact,
  toExactNumber,
} from '../../../../platform/database/exact-number';
import type { InstantRange } from '../../../../platform/time/instant-range';
import {
  computeCustomerBalance,
  NON_RECEIVABLE_PAYMENT_STATUSES,
} from '../../domain/customer-balance';
import { InvoicePaymentStatus } from '../../domain/invoice-payment-status';

// Gross is the ORDER_LINE amounts, fees the two fee kinds, subtotal the two
// together, and net the subtotal minus the discount.
export interface BilledAmountsOnDate {
  // The Manila date of issue, `YYYY-MM-DD`.
  date: string;
  discountMinorUnits: number;
  feesMinorUnits: number;
  grossMinorUnits: number;
  invoiceCount: number;
  netMinorUnits: number;
  subtotalMinorUnits: number;
}

export interface BilledFees {
  collectionFeeMinorUnits: number;
  returnDeliveryFeeMinorUnits: number;
}

export interface DiscountedInvoice {
  appliedPromotionId: string | null;
  customerId: string;
  invoiceId: string;
  discountMinorUnits: number;
}

// How the invoices issued in a range stand now. Outstanding and credit cover
// the receivable ones and are never netted.
export interface InvoiceStanding {
  creditMinorUnits: number;
  outstandingMinorUnits: number;
  // Only the statuses that have an invoice.
  statuses: InvoiceStatusStanding[];
}

export interface InvoiceStatusStanding {
  amountPaidMinorUnits: number;
  invoiceCount: number;
  netMinorUnits: number;
  paymentStatus: InvoicePaymentStatus;
}

interface StandingRow {
  amountPaidMinorUnits: number;
  paymentStatus: InvoicePaymentStatus;
  totalMinorUnits: number;
}

// Billing's read contract for amounts billed over a range of issue dates
// (#43 spec §3, §4.10). VOID invoices are left out of every range method.
// Each query runs on the caller's manager, so several of them can share one
// snapshot.
//
// Related rows are reached by a LATERAL lookup for each row in the range.
// PostgreSQL would flatten a plain LATERAL subquery into a join, and could
// then scan the whole related table to hash it. An aggregate, LIMIT 1 or
// OFFSET 0 prevents that, so do not remove it.
@Injectable()
export class BilledAmountsReader {
  // An id that is not an invoice of this tenant is absent.
  async customerIdsByInvoice(
    manager: EntityManager,
    invoiceIds: readonly string[],
    tenantId: string,
  ): Promise<Map<string, string>> {
    if (invoiceIds.length === 0) {
      return new Map();
    }
    // LIMIT 1 keeps the lookup per id (see the class comment).
    const rows: { customerId: string; invoiceId: string }[] =
      await manager.query(
        `SELECT invoice."id" AS "invoiceId",
                invoice."customerId" AS "customerId"
           FROM (SELECT DISTINCT unnest($1::uuid[]) AS "id") wanted
          CROSS JOIN LATERAL (
                SELECT "id", "customerId"
                  FROM "invoice_entity"
                 WHERE "id" = wanted."id"
                   AND "tenantId" = $2
                 LIMIT 1
          ) invoice`,
        [invoiceIds, tenantId],
      );
    return new Map(rows.map((row) => [row.invoiceId, row.customerId]));
  }

  // Oldest first. A date with no invoice is absent.
  async listByDate(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<BilledAmountsOnDate[]> {
    // The aggregate gives exactly one row for each invoice, so its lines
    // cannot multiply the invoice's own amounts. It also keeps the lookup
    // per invoice (see the class comment).
    const rows: Record<keyof BilledAmountsOnDate, string>[] =
      await manager.query(
        `SELECT to_char(invoice."issueDate" AT TIME ZONE 'Asia/Manila',
                        'YYYY-MM-DD') AS "date",
                COUNT(*)::text AS "invoiceCount",
                SUM(lines."gross")::text AS "grossMinorUnits",
                SUM(lines."fees")::text AS "feesMinorUnits",
                SUM(invoice."subtotalMinorUnits")::text
                  AS "subtotalMinorUnits",
                SUM(invoice."discountMinorUnits")::text
                  AS "discountMinorUnits",
                SUM(invoice."totalMinorUnits")::text AS "netMinorUnits"
           FROM "invoice_entity" invoice
          CROSS JOIN LATERAL (
                SELECT COALESCE(SUM(line."amountMinorUnits") FILTER (
                         WHERE line."kind" = 'ORDER_LINE'), 0) AS "gross",
                       COALESCE(SUM(line."amountMinorUnits") FILTER (
                         WHERE line."kind" IN
                           ('COLLECTION_FEE', 'RETURN_DELIVERY_FEE')), 0)
                         AS "fees"
                  FROM "invoice_line_entity" line
                 WHERE line."invoiceId" = invoice."id"
          ) lines
          WHERE invoice."tenantId" = $1
            AND invoice."issueDate" >= $2
            AND invoice."issueDate" < $3
            AND invoice."paymentStatus" <> 'VOID'
          GROUP BY 1
          ORDER BY 1`,
        [tenantId, range.from, range.before],
      );
    return rows.map((row) => ({
      date: row.date,
      discountMinorUnits: toExactNumber(
        row.discountMinorUnits,
        'Billed discount',
      ),
      feesMinorUnits: toExactNumber(row.feesMinorUnits, 'Billed fees'),
      grossMinorUnits: toExactNumber(row.grossMinorUnits, 'Billed gross'),
      invoiceCount: toExactNumber(row.invoiceCount, 'Invoice count'),
      netMinorUnits: toExactNumber(row.netMinorUnits, 'Billed net'),
      subtotalMinorUnits: toExactNumber(
        row.subtotalMinorUnits,
        'Billed subtotal',
      ),
    }));
  }

  // The invoices with a discount above 0. `appliedPromotionId` is passed on
  // as stored: a null is the caller's to judge.
  async listDiscounted(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<DiscountedInvoice[]> {
    const rows: DiscountedInvoice[] = await manager.query(
      `SELECT "id" AS "invoiceId",
              "customerId",
              "appliedPromotionId",
              "discountMinorUnits"
         FROM "invoice_entity"
        WHERE "tenantId" = $1
          AND "issueDate" >= $2
          AND "issueDate" < $3
          AND "paymentStatus" <> 'VOID'
          AND "discountMinorUnits" > 0`,
      [tenantId, range.from, range.before],
    );
    return rows;
  }

  // The invoices are read as rows and summed here, not in SQL, so that the
  // amount-due formula and the receivable rule exist once
  // (`domain/customer-balance.ts`).
  async readStanding(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<InvoiceStanding> {
    const rows: StandingRow[] = await manager.query(
      `SELECT "paymentStatus", "totalMinorUnits", "amountPaidMinorUnits"
         FROM "invoice_entity"
        WHERE "tenantId" = $1
          AND "issueDate" >= $2
          AND "issueDate" < $3
          AND "paymentStatus" <> 'VOID'`,
      [tenantId, range.from, range.before],
    );
    const { creditMinorUnits, outstandingMinorUnits } = computeCustomerBalance(
      rows.filter(
        (row) => !NON_RECEIVABLE_PAYMENT_STATUSES.includes(row.paymentStatus),
      ),
    );
    return {
      creditMinorUnits,
      outstandingMinorUnits,
      statuses: sumByStatus(rows),
    };
  }

  async sumFeesByKind(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<BilledFees> {
    // One aggregated row for each invoice, as in `listByDate`.
    const [row]: Record<keyof BilledFees, string>[] = await manager.query(
      `SELECT COALESCE(SUM(fees."collection"), 0)::text
                AS "collectionFeeMinorUnits",
              COALESCE(SUM(fees."returnDelivery"), 0)::text
                AS "returnDeliveryFeeMinorUnits"
         FROM "invoice_entity" invoice
        CROSS JOIN LATERAL (
              SELECT SUM(line."amountMinorUnits") FILTER (
                       WHERE line."kind" = 'COLLECTION_FEE') AS "collection",
                     SUM(line."amountMinorUnits") FILTER (
                       WHERE line."kind" = 'RETURN_DELIVERY_FEE')
                       AS "returnDelivery"
                FROM "invoice_line_entity" line
               WHERE line."invoiceId" = invoice."id"
        ) fees
        WHERE invoice."tenantId" = $1
          AND invoice."issueDate" >= $2
          AND invoice."issueDate" < $3
          AND invoice."paymentStatus" <> 'VOID'`,
      [tenantId, range.from, range.before],
    );
    return {
      collectionFeeMinorUnits: toExactNumber(
        row.collectionFeeMinorUnits,
        'Billed collection fees',
      ),
      returnDeliveryFeeMinorUnits: toExactNumber(
        row.returnDeliveryFeeMinorUnits,
        'Billed return-delivery fees',
      ),
    };
  }
}

function sumByStatus(rows: readonly StandingRow[]): InvoiceStatusStanding[] {
  const sums = new Map<InvoicePaymentStatus, InvoiceStatusStanding>();
  for (const row of rows) {
    const sum = sums.get(row.paymentStatus);
    sums.set(row.paymentStatus, {
      amountPaidMinorUnits: addExact(
        sum?.amountPaidMinorUnits ?? 0,
        row.amountPaidMinorUnits,
        'Amount paid on invoices',
      ),
      invoiceCount: (sum?.invoiceCount ?? 0) + 1,
      netMinorUnits: addExact(
        sum?.netMinorUnits ?? 0,
        row.totalMinorUnits,
        'Billed net',
      ),
      paymentStatus: row.paymentStatus,
    });
  }
  return [...sums.values()];
}
