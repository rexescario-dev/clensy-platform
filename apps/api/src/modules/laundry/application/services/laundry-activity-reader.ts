import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { toExactNumber } from '../../../../platform/database/exact-number';
import type { InstantRange } from '../../../../platform/time/instant-range';

export interface CustomerOrderCount {
  customerId: string;
  orderCount: number;
}

// What was priced for one service or add-on. Weight is the grams of its
// PER_KG lines and items the quantity of its PER_ITEM lines; every line adds
// to the orders and the line amount.
export interface LineUsage {
  itemId: string;
  itemCount: number;
  kind: 'ADD_ON' | 'SERVICE';
  lineAmountMinorUnits: number;
  name: string;
  orderCount: number;
  weightGrams: number;
}

export interface PricedOrdersOnDate {
  // The Manila date of pricing, `YYYY-MM-DD`.
  date: string;
  orderCount: number;
  weightGrams: number;
}

type LineUsageRow = Pick<LineUsage, 'itemId' | 'kind' | 'name'> &
  Record<
    'itemCount' | 'lineAmountMinorUnits' | 'orderCount' | 'weightGrams',
    string
  >;

// Laundry's read contract for the orders taken in and priced over a range
// (#43 spec §3, §4.10). An order is priced when its lines are written: they
// share one `createdAt` and never change. Each query runs on the caller's
// manager, so several of them can share one snapshot.
//
// An order is reached by a LATERAL lookup for each row in the range.
// PostgreSQL would flatten a plain LATERAL subquery into a join, and could
// then scan every order to hash it. LIMIT 1 prevents that, so do not remove
// it.
@Injectable()
export class LaundryActivityReader {
  // Orders created in the range and not CANCELLED or REJECTED now. A
  // customer with none is absent.
  async countCreatedByCustomer(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<CustomerOrderCount[]> {
    const rows: Record<keyof CustomerOrderCount, string>[] =
      await manager.query(
        `SELECT "customerId", COUNT(*)::text AS "orderCount"
           FROM "laundry_order_entity"
          WHERE "tenantId" = $1
            AND "createdAt" >= $2
            AND "createdAt" < $3
            AND "status" NOT IN ('CANCELLED', 'REJECTED')
          GROUP BY "customerId"`,
        [tenantId, range.from, range.before],
      );
    return rows.map((row) => ({
      customerId: row.customerId,
      orderCount: toExactNumber(row.orderCount, 'Created order count'),
    }));
  }

  // The lines written in the range, of orders not CANCELLED now. The name is
  // the frozen one on the item's newest line, then on its highest line id.
  async listLineUsage(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<LineUsage[]> {
    // LIMIT 1 keeps the lookup per line (see the class comment).
    const rows: LineUsageRow[] = await manager.query(
      `SELECT CASE WHEN line."serviceId" IS NULL
                   THEN 'ADD_ON' ELSE 'SERVICE' END AS "kind",
              COALESCE(line."serviceId", line."addOnId") AS "itemId",
              (array_agg(line."pricingSnapshotDescription"
                 ORDER BY line."createdAt" DESC, line."id" DESC))[1]
                AS "name",
              COUNT(DISTINCT line."laundryOrderId")::text AS "orderCount",
              COALESCE(SUM(line."pricingSnapshotQuantity") FILTER (
                WHERE line."pricingSnapshotUnit" = 'PER_KG'), 0)::text
                AS "weightGrams",
              COALESCE(SUM(line."pricingSnapshotQuantity") FILTER (
                WHERE line."pricingSnapshotUnit" = 'PER_ITEM'), 0)::text
                AS "itemCount",
              SUM(line."pricingSnapshotAmountMinorUnits")::text
                AS "lineAmountMinorUnits"
         FROM "laundry_order_line_entity" line
        CROSS JOIN LATERAL (
              SELECT 1
                FROM "laundry_order_entity"
               WHERE "id" = line."laundryOrderId"
                 AND "tenantId" = line."tenantId"
                 AND "status" <> 'CANCELLED'
               LIMIT 1
        ) processed
        WHERE line."tenantId" = $1
          AND line."createdAt" >= $2
          AND line."createdAt" < $3
        GROUP BY line."serviceId", line."addOnId"`,
      [tenantId, range.from, range.before],
    );
    return rows.map((row) => ({
      itemId: row.itemId,
      itemCount: toExactNumber(row.itemCount, 'Item count'),
      kind: row.kind,
      lineAmountMinorUnits: toExactNumber(
        row.lineAmountMinorUnits,
        'Line amount',
      ),
      name: row.name,
      orderCount: toExactNumber(row.orderCount, 'Order count'),
      weightGrams: toExactNumber(row.weightGrams, 'Line weight'),
    }));
  }

  // Orders priced in the range and not CANCELLED now, oldest date first. A
  // date with none is absent.
  async listPricedByDate(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<PricedOrdersOnDate[]> {
    // The lines are reduced to one row for each order first, so an order
    // with several lines adds its weight once. LIMIT 1 keeps the lookup per
    // order (see the class comment).
    const rows: Record<keyof PricedOrdersOnDate, string>[] =
      await manager.query(
        `SELECT to_char(priced."pricedAt" AT TIME ZONE 'Asia/Manila',
                        'YYYY-MM-DD') AS "date",
                COUNT(*)::text AS "orderCount",
                COALESCE(SUM(processed."weightGrams"), 0)::text
                  AS "weightGrams"
           FROM (
                SELECT "laundryOrderId", MIN("createdAt") AS "pricedAt"
                  FROM "laundry_order_line_entity"
                 WHERE "tenantId" = $1
                   AND "createdAt" >= $2
                   AND "createdAt" < $3
                 GROUP BY "laundryOrderId"
           ) priced
          CROSS JOIN LATERAL (
                SELECT "weightGrams"
                  FROM "laundry_order_entity"
                 WHERE "id" = priced."laundryOrderId"
                   AND "tenantId" = $1
                   AND "status" <> 'CANCELLED'
                 LIMIT 1
          ) processed
          GROUP BY 1
          ORDER BY 1`,
        [tenantId, range.from, range.before],
      );
    return rows.map((row) => ({
      date: row.date,
      orderCount: toExactNumber(row.orderCount, 'Priced order count'),
      weightGrams: toExactNumber(row.weightGrams, 'Priced order weight'),
    }));
  }
}
