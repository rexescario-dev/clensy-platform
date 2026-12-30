import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { mkdirSync, writeFileSync } from 'fs';
import { cpus, freemem, loadavg, totalmem } from 'os';
import { join } from 'path';
import { DataSource, QueryRunner } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import { LaundryListReportsService } from '../src/modules/reporting/application/services/laundry-list-reports.service';
import { LaundrySummaryReportsService } from '../src/modules/reporting/application/services/laundry-summary-reports.service';
import {
  ReportSnapshot,
  type ReportWork,
} from '../src/modules/reporting/application/services/report-snapshot';
import { LaundryCustomerRankingOrder } from '../src/modules/reporting/domain/customer-ranking';
import { LaundryReportGranularity } from '../src/modules/reporting/domain/report-buckets';
import {
  DAY_MS,
  parseReportRange,
  ReportRange,
} from '../src/modules/reporting/domain/report-range';
import {
  acquireBillingDbTestLock,
  BillingDbTestLock,
} from './helpers/billing-db-test-lock';
import { withCapturedSql } from './helpers/capture-sql';
import {
  FixtureTenant,
  LaundryReportingFixture,
  manilaTime,
} from './helpers/laundry-reporting-fixture';

// Opt-in performance evidence for the laundry reports (#43, reporting spec
// §4.10). One tenant has 50,000 orders spread evenly over three years.
//   Q1: for a 31-day range, no plan has a Seq Scan on the orders, order
//       lines, invoices, invoice lines, payments or logistics events table.
//   Q2: for a 366-day range, the slowest service call of every report
//       finishes within one second.
// Run: DB_NAME=laundry_reporting_perf_test LAUNDRY_REPORTING_PERF=1 \
//   LAUNDRY_REPORTING_PERF_OUT=<directory> \
//   pnpm --filter api test:e2e laundry-reporting.performance
// Name a database of its own: without DB_NAME the orders are seeded into the
// default e2e database, `clensy_test`. Without LAUNDRY_REPORTING_PERF_OUT the
// evidence would be lost, so the suite is skipped and says so. Each run writes
// to a new directory under it, so it never replaces the evidence of an earlier
// one.
// Timings are taken with a warm cache: the seed and ANALYZE have just put
// the data in memory, so they do not show a first read from disk.
const ORDER_COUNT = 50_000;
const CUSTOMER_COUNT = 5_000;
// 1,096 Manila days: three years, one of them a leap year.
const DATA_START = '2023-12-01';
const DATA_DAYS = 1_096;
const DATA_END = new Date(
  manilaTime(DATA_START, '00:00').getTime() + DATA_DAYS * DAY_MS,
);

const RUNS = 10;
const LIMIT_MS = 1_000;
const RANGES = {
  31: parseReportRange('2025-05-01', '2025-05-31'),
  366: parseReportRange('2024-11-01', '2025-11-01'),
} as const;
type RangeDays = keyof typeof RANGES;

// The largest page a client can ask for.
const PAGE = { limit: 100, offset: 0 };

const Q1_TABLES = [
  'invoice_entity',
  'invoice_line_entity',
  'laundry_logistics_event_entity',
  'laundry_order_entity',
  'laundry_order_line_entity',
  'payment_entity',
];
const SEEDED_TABLES = [
  ...Q1_TABLES,
  'applied_promotion_entity',
  'customer_entity',
  'laundry_logistics_entity',
];

const PARAMETERS_MARKER = ' -- PARAMETERS: ';
// What `ReportSnapshot.runAll` sends around the reports' own statements.
const TRANSACTION_CONTROL =
  /^(START TRANSACTION|SET TRANSACTION|SAVEPOINT|RELEASE SAVEPOINT|COMMIT)\b/;

interface PlanScan {
  hasIndexCondition: boolean;
  index?: string;
  loops?: number;
  nodeType: string;
  parallel: boolean;
  relation: string;
}

interface Statement {
  parameters: unknown[];
  sql: string;
}

interface StatementEvidence extends Statement {
  executionMs: number;
  explain: unknown;
  planningMs: number;
  scans: PlanScan[];
}

interface CaseEvidence {
  days: RangeDays;
  loadAverage: number[];
  medianMs: number;
  report: string;
  result: unknown;
  runsMs: number[];
  slowestMs: number;
  statements: StatementEvidence[];
}

interface ReportCase {
  // The statements the report sends when every one of its lists has data.
  statementCount: number;
  isSubstantial: (result: never, days: RangeDays) => boolean;
  name: string;
  read: (range: ReportRange) => ReportWork<unknown>;
}

// Every scan of a table in an EXPLAIN result, wherever it is. It visits every
// nested value, not only `Plans`, so InitPlans, SubPlans, CTEs and plans under
// parallel nodes cannot be missed. A parallel sequential scan is a `Seq Scan`
// that is `Parallel Aware`.
function findScans(plan: unknown): PlanScan[] {
  if (Array.isArray(plan)) return plan.flatMap(findScans);
  if (typeof plan !== 'object' || plan === null) return [];
  const node = plan as Record<string, unknown>;
  const nested = Object.values(node).flatMap(findScans);
  const relation = node['Relation Name'];
  if (typeof relation !== 'string') return nested;
  return [
    {
      hasIndexCondition: JSON.stringify(node).includes('"Index Cond"'),
      index: findIndexName(node),
      loops: node['Actual Loops'] as number | undefined,
      nodeType: String(node['Node Type']),
      parallel: node['Parallel Aware'] === true,
      relation,
    },
    ...nested,
  ];
}

// A bitmap heap scan names its index on the node below it.
function findIndexName(node: Record<string, unknown>): string | undefined {
  const name = /"Index Name":"([^"]+)"/.exec(JSON.stringify(node));
  return name?.[1];
}

function forbiddenScans(scans: readonly PlanScan[]): PlanScan[] {
  return scans.filter(
    (scan) => scan.nodeType === 'Seq Scan' && Q1_TABLES.includes(scan.relation),
  );
}

function median(samples: readonly number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  const middle = sorted.length / 2;
  return (sorted[Math.ceil(middle) - 1] + sorted[Math.floor(middle)]) / 2;
}

function parseCaptured(query: string): Statement {
  const at = query.indexOf(PARAMETERS_MARKER);
  if (at === -1) return { parameters: [], sql: query };
  return {
    parameters: JSON.parse(
      query.slice(at + PARAMETERS_MARKER.length),
    ) as unknown[],
    sql: query.slice(0, at),
  };
}

// A year's lookups carry thousands of ids, which PostgreSQL repeats in the
// plan. The evidence keeps the first of them and says how many were cut.
function shorten(_key: string, value: unknown): unknown {
  if (typeof value === 'string' && value.length > 2_000) {
    return `${value.slice(0, 200)}… [${value.length - 200} characters cut]`;
  }
  if (
    Array.isArray(value) &&
    value.length > 100 &&
    value.every((item) => typeof item === 'string')
  ) {
    return [...value.slice(0, 3), `… [${value.length - 3} more values cut]`];
  }
  return value;
}

// The seed. Every choice is a hash of the order's number, so each run seeds
// the same mix; only the ids are random. Percentages are of all orders unless
// stated.
//   Orders: evenly spaced; 5,000 customers, skewed so that some are regular.
//     2% cancelled before pricing, 1% rejected, 2% cancelled after pricing.
//     Of the rest, about 0.3% lost, 0.3% damaged, 2.5% refunded, the last
//     three days still processing, and the others completed.
//   Lines: 1 to 4 services of 12 (25/45/20/10%) and 0 to 2 add-ons of 8
//     (30/45/25%), in all four pricing units. Items are renamed once.
//   Trips: 30% of orders are collected and 35% are delivered. 85% go
//     straight through, 7% fail once, 5% are rescheduled, 3% are cancelled.
//     70% have a fee.
//   Invoices: one for each priced order. 20% of live orders have a discount
//     from one of 12 promotions, with its applied snapshot. 2% of live
//     orders had a first invoice voided and replaced, a third of them after a
//     payment and its refund. An order cancelled after pricing has only a
//     void invoice.
//   Payments, of live invoices: 72% paid at once, 12% in two parts, 5% part
//     paid, 5% unpaid, 1.5% overpaid, 2.5% refunded in full, 2% in part.
// Rows go in by the date they carry, as the application would write them.
const SEED_WORKING_TABLES = [
  `CREATE FUNCTION pg_temp.roll(n int, salt int, sides int) RETURNS int
     LANGUAGE sql IMMUTABLE
     AS $$ SELECT ((hashint8extended(n, salt) & 9223372036854775807)
                   % sides)::int $$`,
  `CREATE TEMP TABLE seed_customer ON COMMIT DROP AS
   SELECT n, gen_random_uuid() AS id FROM generate_series(0, $2::int - 1) n
   WHERE $1::uuid IS NOT NULL`,
  `CREATE TEMP TABLE seed_item ON COMMIT DROP AS
   SELECT *, gen_random_uuid() AS id FROM (VALUES
     ('SERVICE', 0, 'Wash and fold', 'PER_KG', 4500),
     ('SERVICE', 1, 'Wash and iron', 'PER_KG', 7500),
     ('SERVICE', 2, 'Dry cleaning', 'PER_ITEM', 18000),
     ('SERVICE', 3, 'Beddings', 'PER_ITEM', 12000),
     ('SERVICE', 4, 'Express wash', 'PER_KG', 9000),
     ('SERVICE', 5, 'Ironing only', 'PER_ITEM', 5500),
     ('SERVICE', 6, 'Curtains', 'PER_ITEM', 15000),
     ('SERVICE', 7, 'Comforter', 'FLAT', 19900),
     ('SERVICE', 8, 'Shoes', 'PER_ITEM', 14000),
     ('SERVICE', 9, 'Baby clothes', 'PER_KG', 6500),
     ('SERVICE', 10, 'Stain treatment', 'FLAT', 9900),
     ('SERVICE', 11, 'Hotel linen pickup', 'PER_SERVICE', 25000),
     ('ADD_ON', 0, 'Fabric softener', 'FLAT', 1500),
     ('ADD_ON', 1, 'Hypoallergenic soap', 'FLAT', 2500),
     ('ADD_ON', 2, 'Hanger', 'PER_ITEM', 800),
     ('ADD_ON', 3, 'Garment bag', 'PER_ITEM', 3500),
     ('ADD_ON', 4, 'Bleach', 'FLAT', 1200),
     ('ADD_ON', 5, 'Vacuum pack', 'PER_ITEM', 4500),
     ('ADD_ON', 6, 'Rush handling', 'FLAT', 6000),
     ('ADD_ON', 7, 'Scent beads', 'FLAT', 2000)
   ) AS item(kind, n, name, unit, rate)`,
  // No fixed discount reaches the cheapest service, so no invoice is for 0.
  `CREATE TEMP TABLE seed_promotion ON COMMIT DROP AS
   SELECT n, gen_random_uuid() AS id, 'Promotion ' || (n + 1) AS name,
          CASE WHEN n % 2 = 0 THEN 'PERF' || n END AS code,
          CASE WHEN n < 8 THEN 'PERCENTAGE' ELSE 'FIXED_AMOUNT' END AS type,
          CASE WHEN n < 8 THEN 500 + n * 200 ELSE (n - 7) * 1000 END AS value
     FROM generate_series(0, 11) n`,
  `CREATE TEMP TABLE seed_order ON COMMIT DROP AS
   SELECT base.*, gen_random_uuid() AS id, customer.id AS "customerId",
          base."createdAt" + make_interval(mins =>
            CASE WHEN base.collected THEN 1800 ELSE 60 END
            + pg_temp.roll(base.n, 2, 900)) AS "pricedAt"
     FROM (SELECT n,
                  $1::timestamptz
                    + (n - 0.5) / $2::int * make_interval(days => $3::int)
                    AS "createdAt",
                  floor($4::int * power(pg_temp.roll(n, 1, 10000) / 10000.0,
                                        1.7))::int AS "customerNumber",
                  CASE WHEN pg_temp.roll(n, 3, 1000) < 20 THEN 'CANCELLED_EARLY'
                       WHEN pg_temp.roll(n, 3, 1000) < 30 THEN 'REJECTED'
                       WHEN pg_temp.roll(n, 3, 1000) < 50 THEN 'CANCELLED_PRICED'
                       ELSE 'LIVE' END AS outcome,
                  pg_temp.roll(n, 4, 100) < 30 AS collected,
                  pg_temp.roll(n, 5, 100) < 35 AS delivered,
                  3000 + pg_temp.roll(n, 6, 90) * 100 AS "weightGrams",
                  pg_temp.roll(n, 7, 1000) AS settlement,
                  pg_temp.roll(n, 8, 1000) < 20 AS replaced,
                  pg_temp.roll(n, 9, 1000) < 200 AS discounted
             FROM generate_series(1, $2::int) n) base
     JOIN seed_customer customer ON customer.n = base."customerNumber"`,
  `CREATE TEMP TABLE seed_line ON COMMIT DROP AS
   SELECT picked.*, item.id AS "itemId", item.unit, item.rate,
          item.name || CASE WHEN picked."pricedAt" >= '2025-05-15T00:00+08:00'
                            THEN ' (2025)' ELSE '' END AS description,
          CASE WHEN item.unit = 'PER_KG'
               THEN (item.rate::bigint * picked.quantity_kg + 500) / 1000
               WHEN item.unit = 'PER_ITEM'
               THEN item.rate * picked.quantity_items
               ELSE item.rate END::int AS amount,
          CASE item.unit WHEN 'PER_KG' THEN picked.quantity_kg
                         WHEN 'PER_ITEM' THEN picked.quantity_items
                         ELSE 1 END AS quantity
     FROM (SELECT o.n, o.id AS "orderId", o."pricedAt", kind.kind,
                  o."weightGrams" AS quantity_kg,
                  1 + pg_temp.roll(o.n, 20 + i, 5) AS quantity_items,
                  CASE kind.kind
                    WHEN 'SERVICE' THEN
                      (floor(12 * power(pg_temp.roll(o.n, 10, 1000) / 1000.0,
                                        1.6))::int + 5 * i) % 12
                    ELSE (pg_temp.roll(o.n, 11, 8) + 3 * i) % 8
                  END AS "itemNumber"
             FROM seed_order o
            CROSS JOIN (VALUES ('SERVICE'), ('ADD_ON')) kind(kind)
            CROSS JOIN LATERAL generate_series(0,
                  CASE kind.kind
                    WHEN 'SERVICE' THEN
                      CASE WHEN pg_temp.roll(o.n, 12, 100) < 25 THEN 0
                           WHEN pg_temp.roll(o.n, 12, 100) < 70 THEN 1
                           WHEN pg_temp.roll(o.n, 12, 100) < 90 THEN 2
                           ELSE 3 END
                    ELSE
                      CASE WHEN pg_temp.roll(o.n, 13, 100) < 30 THEN -1
                           WHEN pg_temp.roll(o.n, 13, 100) < 75 THEN 0
                           ELSE 1 END
                  END) i
            WHERE o.outcome IN ('CANCELLED_PRICED', 'LIVE')) picked
     JOIN seed_item item
       ON item.kind = picked.kind AND item.n = picked."itemNumber"`,
  `CREATE TEMP TABLE seed_leg ON COMMIT DROP AS
   SELECT o.id AS "orderId", o.n, gen_random_uuid() AS id, trip.direction,
          CASE trip.direction WHEN 'COLLECTION' THEN o."createdAt"
               ELSE o."pricedAt" + interval '26 hours' END AS "startsAt",
          CASE WHEN o.outcome LIKE 'CANCELLED%' THEN 'CANCELLED'
               WHEN trip.direction = 'RETURN_DELIVERY'
                    AND o."createdAt" >= $1::timestamptz - interval '3 days'
                 THEN 'OPEN'
               WHEN trip.roll < 85 THEN 'STRAIGHT'
               WHEN trip.roll < 92 THEN 'FAILED_ONCE'
               WHEN trip.roll < 97 THEN 'RESCHEDULED'
               ELSE 'CANCELLED' END AS course,
          (ARRAY[0, 0, 0, 4900, 4900, 4900, 7900, 7900, 7900, 9900])
            [1 + trip.fee] AS fee
     FROM seed_order o
    CROSS JOIN LATERAL (VALUES
            ('COLLECTION', o.collected,
             pg_temp.roll(o.n, 30, 100), pg_temp.roll(o.n, 31, 10)),
            ('RETURN_DELIVERY', o.delivered AND o.outcome = 'LIVE',
             pg_temp.roll(o.n, 32, 100), pg_temp.roll(o.n, 33, 10))
          ) trip(direction, wanted, roll, fee)
    WHERE trip.wanted`,
  `CREATE TEMP TABLE seed_event ON COMMIT DROP AS
   SELECT leg.id AS "legId", leg.fee, step.sequence, step.type, step.status,
          leg."startsAt" + make_interval(mins => step.minutes) AS "occurredAt",
          leg."startsAt" + make_interval(mins => step."scheduledMinutes")
            AS "scheduledAt",
          step.assigned
     FROM seed_leg leg
     JOIN (VALUES
       ('STRAIGHT', 1, 'CREATED', 'UNSCHEDULED', 0, NULL::int, false),
       ('STRAIGHT', 2, 'SCHEDULED', 'SCHEDULED', 10, 120, false),
       ('STRAIGHT', 3, 'STAFF_ASSIGNED', 'SCHEDULED', 20, 120, true),
       ('STRAIGHT', 4, 'EN_ROUTE', 'EN_ROUTE', 110, 120, true),
       ('STRAIGHT', 5, 'COMPLETED', 'COMPLETED', 150, 120, true),
       ('FAILED_ONCE', 1, 'CREATED', 'UNSCHEDULED', 0, NULL, false),
       ('FAILED_ONCE', 2, 'SCHEDULED', 'SCHEDULED', 10, 120, false),
       ('FAILED_ONCE', 3, 'STAFF_ASSIGNED', 'SCHEDULED', 20, 120, true),
       ('FAILED_ONCE', 4, 'EN_ROUTE', 'EN_ROUTE', 110, 120, true),
       ('FAILED_ONCE', 5, 'FAILED', 'FAILED', 150, 120, true),
       ('FAILED_ONCE', 6, 'RESCHEDULED', 'SCHEDULED', 200, 1500, true),
       ('FAILED_ONCE', 7, 'EN_ROUTE', 'EN_ROUTE', 1490, 1500, true),
       ('FAILED_ONCE', 8, 'COMPLETED', 'COMPLETED', 1530, 1500, true),
       ('RESCHEDULED', 1, 'CREATED', 'UNSCHEDULED', 0, NULL, false),
       ('RESCHEDULED', 2, 'SCHEDULED', 'SCHEDULED', 10, 120, false),
       ('RESCHEDULED', 3, 'STAFF_ASSIGNED', 'SCHEDULED', 20, 120, true),
       ('RESCHEDULED', 4, 'RESCHEDULED', 'SCHEDULED', 60, 1500, true),
       ('RESCHEDULED', 5, 'EN_ROUTE', 'EN_ROUTE', 1490, 1500, true),
       ('RESCHEDULED', 6, 'COMPLETED', 'COMPLETED', 1530, 1500, true),
       ('CANCELLED', 1, 'CREATED', 'UNSCHEDULED', 0, NULL, false),
       ('CANCELLED', 2, 'SCHEDULED', 'SCHEDULED', 10, 120, false),
       ('CANCELLED', 3, 'CANCELLED', 'CANCELLED', 45, 120, false),
       ('OPEN', 1, 'CREATED', 'UNSCHEDULED', 0, NULL, false),
       ('OPEN', 2, 'SCHEDULED', 'SCHEDULED', 10, 120, false)
     ) AS step(course, sequence, type, status, minutes, "scheduledMinutes",
               assigned)
       ON step.course = leg.course`,
  // An order cancelled after pricing has a void invoice, and a replaced one a
  // void invoice before its live one.
  `CREATE TEMP TABLE seed_invoice ON COMMIT DROP AS
   SELECT billed.*, gen_random_uuid() AS id,
          CASE WHEN billed.discount > 0 THEN gen_random_uuid() END
            AS "appliedId",
          billed.gross + billed.fees AS subtotal,
          billed.gross + billed.fees - billed.discount AS total,
          row_number() OVER (ORDER BY billed."issuedAt", billed.n) AS number
     FROM (SELECT o.n, o.id AS "orderId", o."customerId", o.settlement,
                  copy.live, copy."issuedAt", lines.gross, fees.fees,
                  promotion.n AS "promotionNumber",
                  CASE WHEN o.discounted AND o.outcome = 'LIVE' THEN
                    CASE promotion.type
                      WHEN 'PERCENTAGE' THEN
                        (lines.gross::bigint * promotion.value / 10000)::int
                      ELSE LEAST(promotion.value, lines.gross) END
                    ELSE 0 END AS discount,
                  (ARRAY['PAY_NOW', 'PAY_NOW', 'PAY_ON_COMPLETION',
                         'PAY_ON_DELIVERY'])[1 + pg_temp.roll(o.n, 40, 4)]
                    AS terms
             FROM seed_order o
             JOIN (SELECT n, SUM(amount)::int AS gross
                     FROM seed_line GROUP BY n) lines ON lines.n = o.n
             JOIN seed_promotion promotion
               ON promotion.n = pg_temp.roll(o.n, 41, 12)
             LEFT JOIN (SELECT n, SUM(fee)::int AS fees
                          FROM seed_leg WHERE course <> 'CANCELLED'
                         GROUP BY n) trips ON trips.n = o.n
            CROSS JOIN LATERAL (SELECT COALESCE(trips.fees, 0) AS fees) fees
            CROSS JOIN LATERAL (VALUES
                    (false, o.replaced OR o.outcome = 'CANCELLED_PRICED',
                     o."pricedAt" + interval '15 minutes'),
                    (true, o.outcome = 'LIVE',
                     o."pricedAt" + CASE WHEN o.replaced
                       THEN interval '4 hours' ELSE interval '15 minutes' END)
                  ) copy(live, wanted, "issuedAt")
            WHERE copy.wanted) billed`,
  `CREATE TEMP TABLE seed_payment ON COMMIT DROP AS
   SELECT moved.*, gen_random_uuid() AS id,
          (ARRAY['CASH', 'CASH', 'CASH', 'CASH', 'GCASH', 'GCASH', 'GCASH',
                 'MAYA', 'MAYA', 'BANK_TRANSFER', 'CARD', 'OTHER'])
            [1 + pg_temp.roll(moved.n, 50 + moved.part, 12)] AS method
     FROM (SELECT invoice.n, invoice.id AS "invoiceId", step.part, step.type,
                  step.amount,
                  invoice."issuedAt" + make_interval(mins => step.minutes)
                    AS "paidAt"
             FROM seed_invoice invoice
            CROSS JOIN LATERAL (
                  SELECT 10 + CASE WHEN invoice.terms = 'PAY_NOW'
                           THEN pg_temp.roll(invoice.n, 60, 120)
                           ELSE pg_temp.roll(invoice.n, 60, 14400) END AS first,
                         CASE WHEN NOT invoice.live THEN 'VOIDED'
                              WHEN invoice.settlement < 720 THEN 'FULL'
                              WHEN invoice.settlement < 840 THEN 'SPLIT'
                              WHEN invoice.settlement < 890 THEN 'PART'
                              WHEN invoice.settlement < 940 THEN 'UNPAID'
                              WHEN invoice.settlement < 955 THEN 'OVERPAID'
                              WHEN invoice.settlement < 980 THEN 'REFUNDED'
                              ELSE 'PART_REFUNDED' END AS way) paid
            CROSS JOIN LATERAL (VALUES
              (1, 'PAYMENT', paid.way = 'VOIDED' AND invoice.n % 3 = 0,
               invoice.total, 5),
              (2, 'REFUND', paid.way = 'VOIDED' AND invoice.n % 3 = 0,
               invoice.total, 60),
              (1, 'PAYMENT', paid.way IN ('FULL', 'REFUNDED', 'PART_REFUNDED'),
               invoice.total, paid.first),
              (1, 'PAYMENT', paid.way IN ('SPLIT', 'PART'),
               invoice.total / 2, paid.first),
              (2, 'PAYMENT', paid.way = 'SPLIT',
               invoice.total - invoice.total / 2,
               paid.first + 1440 * (1 + pg_temp.roll(invoice.n, 61, 30))),
              (1, 'PAYMENT', paid.way = 'OVERPAID',
               invoice.total + 5000, paid.first),
              (2, 'REFUND', paid.way = 'REFUNDED', invoice.total,
               paid.first + 1440 * (1 + pg_temp.roll(invoice.n, 62, 20))),
              (2, 'REFUND', paid.way = 'PART_REFUNDED', invoice.total / 4,
               paid.first + 1440 * (1 + pg_temp.roll(invoice.n, 62, 20)))
            ) step(part, type, wanted, amount, minutes)
            WHERE step.wanted) moved`,
];

// $1 is the tenant and $2 its owner, who acts for every row.
const SEED_ROWS = [
  `INSERT INTO "customer_entity" ("id", "tenantId", "fullName", "email", "phone")
   SELECT id, $1, 'Perf Customer ' || n, 'perf-' || n || '@example.com',
          '555-' || n
     FROM seed_customer WHERE $2::uuid IS NOT NULL`,
  `INSERT INTO "service_entity" ("id", "tenantId", "name", "durationMinutes")
   SELECT id, $1, name || ' (2025)', 60
     FROM seed_item WHERE kind = 'SERVICE' AND $2::uuid IS NOT NULL`,
  `INSERT INTO "add_on_entity" ("id", "tenantId", "name", "priceMinorUnits")
   SELECT id, $1, name || ' (2025)', rate
     FROM seed_item WHERE kind = 'ADD_ON' AND $2::uuid IS NOT NULL`,
  `INSERT INTO "promotion_entity" ("id", "tenantId", "name", "code",
          "discountType", "discountValue", "startsAt", "status",
          "redemptionCount")
   SELECT id, $1, name, code, type::promotion_discount_type_enum, value,
          '2023-12-01T00:00+08:00', 'ACTIVE',
          (SELECT COUNT(DISTINCT n) FROM seed_invoice
            WHERE discount > 0 AND "promotionNumber" = seed_promotion.n)
     FROM seed_promotion WHERE $2::uuid IS NOT NULL`,
  `INSERT INTO "laundry_order_entity" ("id", "tenantId", "customerId",
          "createdAt", "fulfillmentType", "intakeMethod", "status",
          "totalMinorUnits", "updatedAt", "weightGrams")
   SELECT o.id, $1, o."customerId", o."createdAt",
          (CASE WHEN o.delivered THEN 'DELIVERY' ELSE 'PICKUP' END)
            ::laundry_fulfillment_type_enum,
          (CASE WHEN o.collected THEN 'COLLECTION' ELSE 'DROP_OFF' END)
            ::laundry_intake_method_enum,
          (CASE WHEN o.outcome LIKE 'CANCELLED%' THEN 'CANCELLED'
                WHEN o.outcome = 'REJECTED' THEN 'REJECTED'
                WHEN o.settlement >= 955 AND o.settlement < 980 THEN 'REFUNDED'
                WHEN o."createdAt" >= $3::timestamptz - interval '3 days'
                  THEN 'PROCESSING'
                WHEN pg_temp.roll(o.n, 14, 1000) < 3 THEN 'LOST'
                WHEN pg_temp.roll(o.n, 14, 1000) < 6 THEN 'DAMAGED'
                ELSE 'COMPLETED' END)::laundry_order_status_enum,
          lines.gross, o."pricedAt" + interval '2 days',
          CASE WHEN lines.gross IS NOT NULL THEN o."weightGrams" END
     FROM seed_order o
     LEFT JOIN (SELECT n, SUM(amount)::int AS gross
                  FROM seed_line GROUP BY n) lines ON lines.n = o.n
    WHERE $2::uuid IS NOT NULL
    ORDER BY o."createdAt"`,
  `INSERT INTO "laundry_order_line_entity" ("tenantId", "laundryOrderId",
          "serviceId", "addOnId", "createdAt", "pricingSnapshotDescription",
          "pricingSnapshotUnit", "pricingSnapshotQuantity",
          "pricingSnapshotRateMinorUnits", "pricingSnapshotAmountMinorUnits",
          "pricingSnapshotMinimumChargeApplied")
   SELECT $1, "orderId", CASE WHEN kind = 'SERVICE' THEN "itemId" END,
          CASE WHEN kind = 'ADD_ON' THEN "itemId" END, "pricedAt",
          description, unit::laundry_order_line_unit_enum, quantity, rate,
          amount, false
     FROM seed_line WHERE $2::uuid IS NOT NULL
    ORDER BY "pricedAt", n`,
  // An invoice and the one it replaces share the order's applied promotion.
  `UPDATE seed_invoice void SET "appliedId" = live."appliedId"
     FROM seed_invoice live
    WHERE live.n = void.n AND live.live AND NOT void.live
      AND $1::uuid IS NOT NULL AND $2::uuid IS NOT NULL`,
  `INSERT INTO "applied_promotion_entity" ("id", "tenantId", "laundryOrderId",
          "customerId", "promotionId", "appliedAt", "appliedBy", "code",
          "discountBaseMinorUnits", "discountMinorUnits", "discountType",
          "discountValue", "name")
   SELECT DISTINCT ON (o."pricedAt", o.n) invoice."appliedId", $1::uuid,
          invoice."orderId", invoice."customerId", promotion.id,
          o."pricedAt" + interval '5 minutes', $2::uuid, promotion.code,
          invoice.gross, invoice.discount,
          promotion.type::promotion_discount_type_enum, promotion.value,
          promotion.name
     FROM seed_invoice invoice
     JOIN seed_order o ON o.n = invoice.n
     JOIN seed_promotion promotion ON promotion.n = invoice."promotionNumber"
    WHERE invoice."appliedId" IS NOT NULL
    ORDER BY o."pricedAt", o.n`,
  `INSERT INTO "laundry_logistics_entity" ("id", "tenantId", "laundryOrderId",
          "direction", "addressLabel", "addressLine1", "city", "region",
          "postalCode", "feeMinorUnits", "assignedStaffId", "completedAt",
          "createdAt", "scheduledAt", "status", "updatedAt")
   SELECT leg.id, $1, leg."orderId",
          leg.direction::laundry_logistics_direction_enum, 'Home',
          leg.n || ' Fixture Street', 'Makati', 'NCR', '1200', leg.fee,
          CASE WHEN latest.assigned THEN $2::uuid END,
          CASE WHEN latest.status = 'COMPLETED' THEN latest."occurredAt" END,
          leg."startsAt", latest."scheduledAt",
          latest.status::laundry_logistics_status_enum, latest."occurredAt"
     FROM seed_leg leg
     JOIN (SELECT DISTINCT ON ("legId") * FROM seed_event
            ORDER BY "legId", sequence DESC) latest ON latest."legId" = leg.id
    ORDER BY leg."startsAt"`,
  `INSERT INTO "laundry_logistics_event_entity" ("tenantId", "legId",
          "actorStaffId", "assignedStaffId", "feeMinorUnits", "occurredAt",
          "reason", "scheduledAt", "sequence", "status", "type")
   SELECT $1, "legId", $2::uuid, CASE WHEN assigned THEN $2::uuid END, fee,
          "occurredAt",
          CASE WHEN type IN ('CANCELLED', 'FAILED') THEN 'Nobody at home' END,
          "scheduledAt", sequence, status::laundry_logistics_status_enum,
          type::laundry_logistics_event_type_enum
     FROM seed_event
    ORDER BY "occurredAt"`,
  // The stored payment state is the one the payment rows give. The
  // consistency test checks it.
  `INSERT INTO "invoice_entity" ("id", "tenantId", "laundryOrderId",
          "customerId", "appliedPromotionId", "replacesInvoiceId",
          "voidedByStaffId", "amountPaidMinorUnits", "createdAt",
          "discountDescription", "discountMinorUnits", "dueDate",
          "invoiceNumber", "issueDate", "paymentStatus", "paymentTerms",
          "subtotalMinorUnits", "totalMinorUnits", "updatedAt", "voidedAt",
          "voidReason")
   SELECT invoice.id, $1, invoice."orderId", invoice."customerId",
          invoice."appliedId", replaced.id,
          CASE WHEN NOT invoice.live THEN $2::uuid END, paid.net,
          invoice."issuedAt",
          CASE WHEN invoice.discount > 0
               THEN 'Promotion ' || (invoice."promotionNumber" + 1) END,
          invoice.discount,
          CASE WHEN invoice.terms = 'PAY_NOW' THEN invoice."issuedAt" END,
          'PERF-' || lpad(invoice.number::text, 6, '0'), invoice."issuedAt",
          (CASE WHEN NOT invoice.live THEN 'VOID'
                WHEN paid.net = 0 AND paid.refunded = 0 THEN 'UNPAID'
                WHEN paid.net = 0 THEN 'REFUNDED'
                WHEN paid.net < invoice.total THEN 'PARTIALLY_PAID'
                WHEN paid.net = invoice.total THEN 'PAID'
                ELSE 'OVERPAID' END)::invoice_payment_status_enum,
          invoice.terms::invoice_payment_terms_enum, invoice.subtotal,
          invoice.total, invoice."issuedAt" + interval '2 hours',
          CASE WHEN NOT invoice.live
               THEN invoice."issuedAt" + interval '2 hours' END,
          CASE WHEN NOT invoice.live THEN 'Wrong amount' END
     FROM seed_invoice invoice
     LEFT JOIN seed_invoice replaced
       ON replaced.n = invoice.n AND invoice.live AND NOT replaced.live
     LEFT JOIN (SELECT "invoiceId",
                       SUM(amount) FILTER (WHERE type = 'REFUND') AS refunded,
                       SUM(CASE type WHEN 'REFUND' THEN -amount
                                     ELSE amount END) AS net
                  FROM seed_payment GROUP BY "invoiceId"
               ) sums ON sums."invoiceId" = invoice.id
    CROSS JOIN LATERAL (SELECT COALESCE(sums.net, 0) AS net,
                               COALESCE(sums.refunded, 0) AS refunded) paid
    ORDER BY invoice.number`,
  `INSERT INTO "invoice_line_entity" ("invoiceId", "amountMinorUnits",
          "createdAt", "description", "kind", "quantity", "rateMinorUnits",
          "unit")
   SELECT line."invoiceId", line.amount, line."issuedAt", line.description,
          line.kind::invoice_line_kind_enum, line.quantity, line.rate,
          line.unit::invoice_line_unit_enum
     FROM (SELECT invoice.id AS "invoiceId", invoice."issuedAt",
                  invoice.number, 'ORDER_LINE' AS kind, l.description,
                  l.amount, l.quantity, l.rate, l.unit
             FROM seed_invoice invoice JOIN seed_line l ON l.n = invoice.n
           UNION ALL
           SELECT invoice.id, invoice."issuedAt", invoice.number,
                  CASE leg.direction WHEN 'COLLECTION' THEN 'COLLECTION_FEE'
                       ELSE 'RETURN_DELIVERY_FEE' END,
                  'Trip fee', leg.fee, 1, leg.fee, 'FLAT'
             FROM seed_invoice invoice JOIN seed_leg leg ON leg.n = invoice.n
            WHERE leg.fee > 0 AND leg.course <> 'CANCELLED') line
    WHERE $1::uuid IS NOT NULL AND $2::uuid IS NOT NULL
    ORDER BY line.number`,
  `INSERT INTO "payment_entity" ("id", "tenantId", "invoiceId",
          "idempotencyKey", "recordedByStaffId", "refundedPaymentId",
          "amountMinorUnits", "createdAt", "method", "paidAt", "status",
          "type")
   SELECT payment.id, $1, payment."invoiceId", gen_random_uuid(), $2,
          original.id, payment.amount, payment."paidAt",
          payment.method::payment_method_enum, payment."paidAt", 'COMPLETED',
          payment.type::payment_type_enum
     FROM seed_payment payment
     LEFT JOIN seed_payment original
       ON payment.type = 'REFUND' AND original.part = 1
      AND original."invoiceId" = payment."invoiceId"
    ORDER BY payment."paidAt"`,
];

// Each count is of rows that disagree with the rules the application keeps
// and the database does not check. $1 is the tenant.
const CONSISTENCY = `
  SELECT
    (SELECT COUNT(*)::int FROM "laundry_order_entity" o
      WHERE o."tenantId" = $1
        AND o."totalMinorUnits" IS DISTINCT FROM (
              SELECT SUM(line."pricingSnapshotAmountMinorUnits")
                FROM "laundry_order_line_entity" line
               WHERE line."laundryOrderId" = o."id")) AS "orderTotals",
    (SELECT COUNT(*)::int FROM "invoice_entity" i
      WHERE i."tenantId" = $1
        AND (i."totalMinorUnits"
               <> i."subtotalMinorUnits" - i."discountMinorUnits"
             OR i."totalMinorUnits" <= 0
             OR i."subtotalMinorUnits" IS DISTINCT FROM (
                  SELECT SUM(line."amountMinorUnits")
                    FROM "invoice_line_entity" line
                   WHERE line."invoiceId" = i."id"))) AS "invoiceTotals",
    (SELECT COUNT(*)::int FROM "invoice_entity" i
      CROSS JOIN LATERAL (
            SELECT COALESCE(SUM(p."amountMinorUnits")
                     FILTER (WHERE p."type" = 'PAYMENT'), 0) AS paid,
                   COALESCE(SUM(p."amountMinorUnits")
                     FILTER (WHERE p."type" = 'REFUND'), 0) AS refunded
              FROM "payment_entity" p
             WHERE p."tenantId" = $1 AND p."invoiceId" = i."id") sums
      WHERE i."tenantId" = $1
        AND (i."amountPaidMinorUnits" <> sums.paid - sums.refunded
             OR i."paymentStatus"::text <> CASE
                  WHEN i."voidedAt" IS NOT NULL AND sums.paid = sums.refunded
                    THEN 'VOID'
                  WHEN sums.paid = 0 THEN 'UNPAID'
                  WHEN sums.paid = sums.refunded THEN 'REFUNDED'
                  WHEN sums.paid - sums.refunded < i."totalMinorUnits"
                    THEN 'PARTIALLY_PAID'
                  WHEN sums.paid - sums.refunded = i."totalMinorUnits"
                    THEN 'PAID'
                  ELSE 'OVERPAID' END)) AS "paymentStates",
    (SELECT COUNT(*)::int FROM "invoice_entity" i
      WHERE i."tenantId" = $1 AND i."discountMinorUnits" > 0
        AND NOT EXISTS (
              SELECT 1 FROM "applied_promotion_entity" a
                JOIN "promotion_entity" p ON p."id" = a."promotionId"
               WHERE a."id" = i."appliedPromotionId"
                 AND a."laundryOrderId" = i."laundryOrderId"
                 AND a."discountMinorUnits" = i."discountMinorUnits"))
      AS "untraceableDiscounts",
    (SELECT COUNT(*)::int FROM "laundry_logistics_entity" leg
      WHERE leg."tenantId" = $1
        AND leg."status" IS DISTINCT FROM (
              SELECT event."status" FROM "laundry_logistics_event_entity" event
               WHERE event."legId" = leg."id"
               ORDER BY event."sequence" DESC LIMIT 1)) AS "tripStates"`;

const OPTED_IN = process.env.LAUNDRY_REPORTING_PERF === '1';
const EVIDENCE_ROOT = process.env.LAUNDRY_REPORTING_PERF_OUT;
if (OPTED_IN && !EVIDENCE_ROOT) {
  console.warn(
    'SKIPPED: laundry reporting performance was not measured, because LAUNDRY_REPORTING_PERF_OUT is unset. Set it to the directory for the evidence.',
  );
}

(OPTED_IN && EVIDENCE_ROOT ? describe : describe.skip)(
  'Laundry reporting performance (opt-in)',
  () => {
    jest.setTimeout(1_800_000);

    let app: INestApplication;
    let cases: CaseEvidence[] = [];
    let dataSource: DataSource;
    let dbLock: BillingDbTestLock;
    let fixture: LaundryReportingFixture;
    let lists: LaundryListReportsService;
    let outDirectory: string;
    let reports: LaundrySummaryReportsService;
    let snapshot: ReportSnapshot;
    let tenant: FixtureTenant;
    const evidence: Record<string, unknown> = {};

    const { MONEY_KEPT, ORDERS } = LaundryCustomerRankingOrder;

    // `isSubstantial` keeps a fast but empty report from passing. A day has
    // about 45 orders, so its floors are far below what the seed gives.
    const REPORTS: ReportCase[] = [
      {
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundrySummaryReportsService['periodSummary']>
          >,
          days,
        ) =>
          result.buckets.length === days &&
          result.buckets.every(
            ({ payments, revenue, volume }) =>
              payments.receivedMinorUnits > 0 &&
              revenue.invoiceCount > 10 &&
              volume.orderCount > 10 &&
              volume.weightGrams > 0,
          ) &&
          result.totals.revenue.feesMinorUnits > 0 &&
          result.totals.revenue.discountMinorUnits > 0 &&
          result.totals.payments.refundedMinorUnits > 0,
        name: 'periodSummary (DAY)',
        read: (range) => (manager) =>
          reports.periodSummary(
            manager,
            range,
            LaundryReportGranularity.DAY,
            tenant.id,
          ),
        statementCount: 3,
      },
      {
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundrySummaryReportsService['paymentReport']>
          >,
        ) =>
          result.methods.length === 6 &&
          result.methods.every((method) => method.receivedMinorUnits > 0) &&
          result.totals.refundedMinorUnits > 0,
        name: 'paymentReport',
        read: (range) => (manager) =>
          reports.paymentReport(manager, range, tenant.id),
        statementCount: 1,
      },
      {
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundrySummaryReportsService['receivablesReport']>
          >,
          days,
        ) =>
          result.statuses.length === 5 &&
          result.statuses.every((status) => status.invoiceCount > 0) &&
          result.statuses.reduce((sum, s) => sum + s.invoiceCount, 0) >
            days * 35 &&
          result.outstandingMinorUnits > 0 &&
          result.creditMinorUnits > 0,
        name: 'receivablesReport',
        read: (range) => (manager) =>
          reports.receivablesReport(manager, range, tenant.id),
        statementCount: 1,
      },
      {
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundryListReportsService['serviceUsage']>
          >,
          days,
        ) =>
          result.totalCount === 20 &&
          result.rows.length === 20 &&
          result.rows.every(
            (row) => row.orderCount > days && row.lineAmountMinorUnits > 0,
          ),
        name: 'serviceUsage',
        read: (range) => (manager) =>
          lists.serviceUsage(manager, range, PAGE, tenant.id),
        statementCount: 1,
      },
      {
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundryListReportsService['promotionUsage']>
          >,
          days,
        ) =>
          result.totalCount === 12 &&
          result.rows.every((row) => row.discountMinorUnits > 0) &&
          result.rows.reduce((sum, row) => sum + row.invoiceCount, 0) >
            days * 5,
        name: 'promotionUsage',
        read: (range) => (manager) =>
          lists.promotionUsage(manager, range, PAGE, tenant.id),
        statementCount: 2,
      },
      ...[MONEY_KEPT, ORDERS].map((order): ReportCase => ({
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundryListReportsService['customerRanking']>
          >,
          days,
        ) =>
          result.totalCount > (days === 31 ? 500 : 3_000) &&
          result.rows.length === PAGE.limit &&
          result.rows.every(
            (row) =>
              row.customerName.startsWith('Perf Customer ') &&
              (order === MONEY_KEPT ? row.keptMinorUnits : row.orderCount) > 0,
          ),
        name: `customerRanking (${order})`,
        read: (range) => (manager) =>
          lists.customerRanking(manager, range, order, PAGE, tenant.id),
        statementCount: 4,
      })),
      {
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundrySummaryReportsService['customerActivity']>
          >,
          days,
        ) =>
          result.createdOrderCount > days * 35 &&
          result.customersWithOrdersCount > (days === 31 ? 500 : 3_000) &&
          result.customersWhoPaidCount > (days === 31 ? 500 : 3_000),
        name: 'customerActivity',
        read: (range) => (manager) =>
          reports.customerActivity(manager, range, tenant.id),
        statementCount: 3,
      },
      {
        isSubstantial: (
          result: Awaited<
            ReturnType<LaundrySummaryReportsService['deliveryReport']>
          >,
          days,
        ) =>
          result.directions.length === 2 &&
          result.directions.every(
            (row) =>
              row.requestedCount > days * 5 &&
              row.completedCount > days * 5 &&
              row.failedCount > 0 &&
              row.cancelledCount > 0 &&
              row.feesBilledMinorUnits > 0,
          ),
        name: 'deliveryReport',
        read: (range) => (manager) =>
          reports.deliveryReport(manager, range, tenant.id),
        statementCount: 2,
      },
    ];
    const NAMES = REPORTS.map(({ name }) => name);

    // One work in its own transaction, as one request for one report runs.
    async function runWork<T>(work: ReportWork<T>): Promise<T> {
      const [result] = await snapshot.runAll([work]);
      if (result.status === 'rejected') throw result.reason;
      return result.value;
    }

    // `withCapturedSql` leaves TypeORM's query logger on when logging was off
    // before (`setOptions` ignores `logging: false`). Later timed calls would
    // then pay for printing every query, so the first logger is put back.
    async function captureQueries(
      work: ReportWork<unknown>,
    ): Promise<string[]> {
      const { logger } = dataSource;
      try {
        return (await withCapturedSql(dataSource, () => runWork(work))).queries;
      } finally {
        dataSource.logger = logger;
      }
    }

    // On its own, never inside a timed call, and in the transaction mode the
    // reports use.
    async function explain({ parameters, sql }: Statement): Promise<unknown> {
      const rows = await runWork(
        (manager): Promise<{ 'QUERY PLAN': unknown[] }[]> =>
          manager.query(
            `EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`,
            parameters,
          ),
      );
      return rows[0]['QUERY PLAN'][0];
    }

    async function measure(
      { name, read, statementCount }: ReportCase,
      days: RangeDays,
    ): Promise<CaseEvidence> {
      const work = read(RANGES[days]);
      const runsMs: number[] = [];
      const results: unknown[] = [];
      for (let run = 0; run < RUNS; run++) {
        const started = performance.now();
        const settled = await snapshot.runAll([work]);
        runsMs.push(performance.now() - started);
        if (settled[0].status === 'rejected') throw settled[0].reason;
        results.push(settled[0].value);
      }
      const loadAverage = loadavg();
      for (const result of results) expect(result).toEqual(results[0]);

      // The same call once more, untimed, to learn what it sends.
      const queries = await captureQueries(work);
      const sent = queries
        .map(parseCaptured)
        .filter(({ sql }) => !TRANSACTION_CONTROL.test(sql));
      expect({ name, sent: sent.length }).toEqual({
        name,
        sent: statementCount,
      });
      const statements: StatementEvidence[] = [];
      for (const statement of sent) {
        const plan = await explain(statement);
        const times = plan as Record<
          'Execution Time' | 'Planning Time',
          number
        >;
        statements.push({
          ...statement,
          executionMs: times['Execution Time'],
          explain: plan,
          planningMs: times['Planning Time'],
          scans: findScans(plan),
        });
      }
      return {
        days,
        loadAverage,
        medianMs: median(runsMs),
        report: name,
        result: results[0],
        runsMs,
        slowestMs: Math.max(...runsMs),
        statements,
      };
    }

    function save(): void {
      mkdirSync(outDirectory, { recursive: true });
      const summary = {
        ...evidence,
        cases: cases.map(({ statements, ...timing }) => ({
          ...timing,
          // Each case's own file holds its result.
          result: undefined,
          statements: statements.map((statement) => ({
            executionMs: statement.executionMs,
            planningMs: statement.planningMs,
            scans: statement.scans,
            sql: statement.sql,
          })),
        })),
      };
      writeFileSync(
        join(outDirectory, 'summary.json'),
        JSON.stringify(summary, shorten, 2),
      );
      for (const item of cases) {
        const name = `${item.report}-${item.days}-days`
          .replace(/[^\w]+/g, '-')
          .toLowerCase();
        writeFileSync(
          join(outDirectory, `${name}.json`),
          JSON.stringify(item, shorten, 2),
        );
      }
    }

    // The tables start compact: space left by earlier runs would make a
    // sequential scan look dearer than it is, which would favour Q1.
    async function vacuum(): Promise<void> {
      for (const table of SEEDED_TABLES) {
        await dataSource.query(`VACUUM (ANALYZE) "${table}"`);
      }
    }

    // In one transaction, so a failed seed leaves only the tenant itself.
    async function seed(): Promise<void> {
      const runner: QueryRunner = dataSource.createQueryRunner();
      try {
        await runner.connect();
        await runner.startTransaction();
        const start = manilaTime(DATA_START, '00:00');
        const working: unknown[][] = [
          [],
          [tenant.id, CUSTOMER_COUNT],
          [],
          [],
          [start, ORDER_COUNT, DATA_DAYS, CUSTOMER_COUNT],
          [],
          [DATA_END],
          [],
          [],
          [],
        ];
        for (const [index, sql] of SEED_WORKING_TABLES.entries()) {
          await runner.query(sql, working[index]);
          const table = /TEMP TABLE (\w+)/.exec(sql)?.[1];
          if (table) await runner.query(`ANALYZE ${table}`);
        }
        for (const sql of SEED_ROWS) {
          await runner.query(sql, [
            tenant.id,
            tenant.owner.id,
            ...(sql.includes('$3') ? [DATA_END] : []),
          ]);
        }
        await runner.commitTransaction();
      } catch (error: unknown) {
        await runner.rollbackTransaction();
        throw error;
      } finally {
        await runner.release();
      }
    }

    async function describeSeed(): Promise<Record<string, unknown>> {
      const byTenant = async (sql: string): Promise<unknown> =>
        dataSource.query(sql, [tenant.id]);
      const { from, before } = RANGES[31].instants;
      const { from: yearFrom, before: yearBefore } = RANGES[366].instants;
      const inRanges = async (table: string, column: string) => {
        const [row]: Record<string, number>[] = await dataSource.query(
          `SELECT COUNT(*)::int AS "all",
                  COUNT(*) FILTER (WHERE "${column}" >= $2
                                     AND "${column}" < $3)::int AS "days31",
                  COUNT(*) FILTER (WHERE "${column}" >= $4
                                     AND "${column}" < $5)::int AS "days366"
             FROM "${table}" WHERE "tenantId" = $1`,
          [tenant.id, from, before, yearFrom, yearBefore],
        );
        return row;
      };
      return {
        discountedInvoices: await byTenant(
          `SELECT COUNT(*)::int AS count FROM "invoice_entity"
            WHERE "tenantId" = $1 AND "discountMinorUnits" > 0`,
        ),
        eventTypes: await byTenant(
          `SELECT leg."direction", event."type", COUNT(*)::int AS count
             FROM "laundry_logistics_event_entity" event
             JOIN "laundry_logistics_entity" leg ON leg."id" = event."legId"
            WHERE event."tenantId" = $1 GROUP BY 1, 2 ORDER BY 1, 2`,
        ),
        invoiceLineKinds: await byTenant(
          `SELECT line."kind", COUNT(*)::int AS count
             FROM "invoice_line_entity" line
             JOIN "invoice_entity" i ON i."id" = line."invoiceId"
            WHERE i."tenantId" = $1 GROUP BY 1 ORDER BY 1`,
        ),
        invoiceStatuses: await byTenant(
          `SELECT "paymentStatus", COUNT(*)::int AS count
             FROM "invoice_entity" WHERE "tenantId" = $1
            GROUP BY 1 ORDER BY 1`,
        ),
        lineKinds: await byTenant(
          `SELECT CASE WHEN "serviceId" IS NULL THEN 'ADD_ON'
                       ELSE 'SERVICE' END AS kind,
                  "pricingSnapshotUnit" AS unit, COUNT(*)::int AS count
             FROM "laundry_order_line_entity" WHERE "tenantId" = $1
            GROUP BY 1, 2 ORDER BY 1, 2`,
        ),
        ordersPerCustomer: await byTenant(
          `SELECT COUNT(*)::int AS customers, MAX(orders)::int AS most,
                  percentile_disc(0.5) WITHIN GROUP (ORDER BY orders)::int
                    AS median
             FROM (SELECT COUNT(*) AS orders FROM "laundry_order_entity"
                    WHERE "tenantId" = $1 GROUP BY "customerId") counts`,
        ),
        ordersPerYear: await byTenant(
          `SELECT floor(extract(epoch FROM "createdAt"
                    - '2023-12-01T00:00+08:00'::timestamptz)
                    / 86400 / 365.34)::int + 1 AS year, COUNT(*)::int AS count
             FROM "laundry_order_entity" WHERE "tenantId" = $1
            GROUP BY 1 ORDER BY 1`,
        ),
        orderStatuses: await byTenant(
          `SELECT "status", COUNT(*)::int AS count
             FROM "laundry_order_entity" WHERE "tenantId" = $1
            GROUP BY 1 ORDER BY 1`,
        ),
        paymentTypes: await byTenant(
          `SELECT "type", "method", COUNT(*)::int AS count
             FROM "payment_entity" WHERE "tenantId" = $1
            GROUP BY 1, 2 ORDER BY 1, 2`,
        ),
        rows: {
          appliedPromotions: await inRanges(
            'applied_promotion_entity',
            'appliedAt',
          ),
          events: await inRanges(
            'laundry_logistics_event_entity',
            'occurredAt',
          ),
          invoices: await inRanges('invoice_entity', 'issueDate'),
          orderLines: await inRanges('laundry_order_line_entity', 'createdAt'),
          orders: await inRanges('laundry_order_entity', 'createdAt'),
          payments: await inRanges('payment_entity', 'paidAt'),
          trips: await inRanges('laundry_logistics_entity', 'createdAt'),
        },
      };
    }

    // Row estimates, sizes and the last automatic maintenance, for all
    // tenants.
    function describeTables(): Promise<unknown> {
      return dataSource.query(
        `SELECT relname AS "table", n_live_tup::int AS "liveRows",
                n_dead_tup::int AS "deadRows",
                pg_relation_size(relid)::int AS "tableBytes",
                pg_total_relation_size(relid)::int AS "totalBytes",
                last_analyze AS "lastAnalyze",
                last_autoanalyze AS "lastAutoanalyze",
                last_autovacuum AS "lastAutovacuum"
           FROM pg_stat_user_tables WHERE relname = ANY($1) ORDER BY 1`,
        [SEEDED_TABLES],
      );
    }

    async function describeMachine(): Promise<Record<string, unknown>> {
      const [{ version }]: { version: string }[] =
        await dataSource.query('SELECT version()');
      const settings: { name: string; setting: string }[] =
        await dataSource.query(
          `SELECT name, setting || COALESCE(' x ' || unit, '') AS setting
             FROM pg_settings WHERE name = ANY($1) ORDER BY name`,
          [
            [
              'autovacuum',
              'effective_cache_size',
              'jit',
              'jit_above_cost',
              'max_parallel_workers_per_gather',
              'random_page_cost',
              'seq_page_cost',
              'shared_buffers',
              'work_mem',
            ],
          ],
        );
      return {
        cpu: `${cpus()[0].model} (${cpus().length} threads)`,
        freeMemoryMiB: Math.round(freemem() / 1024 ** 2),
        node: process.version,
        postgres: version,
        settings: Object.fromEntries(
          settings.map(({ name, setting }) => [name, setting]),
        ),
        totalMemoryMiB: Math.round(totalmem() / 1024 ** 2),
      };
    }

    beforeAll(async () => {
      const startedAt = new Date().toISOString();
      outDirectory = join(EVIDENCE_ROOT!, startedAt.replace(/[:.]/g, '-'));
      const moduleFixture: TestingModule = await Test.createTestingModule({
        imports: [AppModule],
      }).compile();
      app = moduleFixture.createNestApplication();
      await app.init();
      dataSource = moduleFixture.get(DataSource);
      const provided = { strict: false };
      lists = moduleFixture.get(LaundryListReportsService, provided);
      reports = moduleFixture.get(LaundrySummaryReportsService, provided);
      snapshot = moduleFixture.get(ReportSnapshot, provided);
      dbLock = await acquireBillingDbTestLock(dataSource);
      fixture = new LaundryReportingFixture(dataSource);

      // What was measured is saved even when a later step fails.
      try {
        Object.assign(evidence, {
          limitMs: LIMIT_MS,
          loadAverageAtStart: loadavg(),
          machine: await describeMachine(),
          ranges: RANGES,
          startedAt,
          timedRunsPerCase: RUNS,
        });
        await vacuum();
        tenant = await fixture.addTenant();
        await seed();
        await dataSource.query('ANALYZE');
        evidence.seededAt = new Date().toISOString();
        evidence.loadAverageAfterSeed = loadavg();
        evidence.seed = await describeSeed();
        evidence.tablesBefore = await describeTables();
        const measured: CaseEvidence[] = [];
        cases = measured;
        for (const days of [31, 366] as const) {
          for (const report of REPORTS) {
            measured.push(await measure(report, days));
          }
        }
        evidence.complete = true;
      } finally {
        evidence.loadAverageAtEnd = loadavg();
        evidence.finishedAt = new Date().toISOString();
        try {
          evidence.tablesAfter = await describeTables();
        } finally {
          save();
        }
      }
    });

    afterAll(async () => {
      try {
        await fixture?.remove();
        // Gives the disk space back.
        if (dataSource) await vacuum();
      } finally {
        await dbLock?.release();
        await app?.close();
      }
    });

    function evidenceOf(report: string, days: RangeDays): CaseEvidence {
      const found = cases.find(
        (item) => item.report === report && item.days === days,
      );
      if (!found) throw new Error(`${report} was not measured`);
      return found;
    }

    describe('the evidence itself', () => {
      it('covers ranges of 31 and 366 days, inside three years of data', () => {
        const dataFrom = manilaTime(DATA_START, '00:00').getTime();
        for (const days of [31, 366] as const) {
          const { before, from } = RANGES[days].instants;
          expect((before.getTime() - from.getTime()) / DAY_MS).toBe(days);
          expect(from.getTime()).toBeGreaterThan(dataFrom);
          expect(before.getTime()).toBeLessThan(DATA_END.getTime());
        }
      });

      it('seeds 50,000 orders whose rows agree with each other', async () => {
        const [counts]: { orders: number }[] = await dataSource.query(
          `SELECT COUNT(*)::int AS orders FROM "laundry_order_entity"
            WHERE "tenantId" = $1`,
          [tenant.id],
        );
        expect(counts.orders).toBe(ORDER_COUNT);
        const [mistakes]: unknown[] = await dataSource.query(CONSISTENCY, [
          tenant.id,
        ]);
        expect(mistakes).toEqual({
          invoiceTotals: 0,
          orderTotals: 0,
          paymentStates: 0,
          tripStates: 0,
          untraceableDiscounts: 0,
        });
      });

      it('finds a sequential scan of each table wherever the plan holds it', async () => {
        // Real plans: no index holds these columns, so PostgreSQL has to
        // scan. The scan sits in an InitPlan.
        const columns: Record<string, string> = {
          invoice_entity: 'updatedAt',
          invoice_line_entity: 'rateMinorUnits',
          laundry_logistics_event_entity: 'feeMinorUnits',
          laundry_order_entity: 'updatedAt',
          laundry_order_line_entity: 'pricingSnapshotAmountMinorUnits',
          payment_entity: 'createdAt',
        };
        for (const table of Q1_TABLES) {
          const plan = await explain({
            parameters: [],
            sql: `SELECT 1 WHERE (SELECT MAX("${columns[table]}")
                                    FROM "${table}") IS NOT NULL`,
          });
          expect(
            forbiddenScans(findScans(plan)).map((scan) => scan.relation),
          ).toEqual([table]);
        }
      });

      it('finds a parallel scan under a gather, and allows other scans', () => {
        const plan = {
          Plan: {
            'Node Type': 'Nested Loop',
            Plans: [
              {
                'Index Cond': '(id = 1)',
                'Index Name': 'pk',
                'Node Type': 'Index Scan',
                'Relation Name': 'invoice_entity',
              },
              { 'Node Type': 'Seq Scan', 'Relation Name': 'customer_entity' },
              {
                'Node Type': 'Gather',
                'Parent Relationship': 'SubPlan',
                Plans: [
                  {
                    'Node Type': 'Seq Scan',
                    'Parallel Aware': true,
                    'Relation Name': 'payment_entity',
                  },
                ],
              },
            ],
          },
        };
        const scans = findScans(plan);
        expect(scans.map((scan) => scan.relation)).toEqual([
          'invoice_entity',
          'customer_entity',
          'payment_entity',
        ]);
        expect(forbiddenScans(scans)).toEqual([
          expect.objectContaining({
            nodeType: 'Seq Scan',
            parallel: true,
            relation: 'payment_entity',
          }),
        ]);
      });

      it.each([31, 366] as const)(
        'explains every statement and sees all six tables over %i days',
        (days) => {
          const measured = cases.filter((item) => item.days === days);
          expect(measured.map((item) => item.report)).toEqual(NAMES);
          const scans = measured.flatMap((item) =>
            item.statements.flatMap((statement) => {
              expect(statement.scans).not.toEqual([]);
              return statement.scans;
            }),
          );
          expect(scans.map((scan) => scan.relation)).toEqual(
            expect.arrayContaining(Q1_TABLES),
          );
        },
      );

      it.each(
        ([31, 366] as const).flatMap((days) =>
          REPORTS.map((report) => ({ days, name: report.name, report })),
        ),
      )('$name returns a full report over $days days', ({ days, report }) => {
        const { result } = evidenceOf(report.name, days);
        expect(report.isSubstantial(result as never, days)).toBe(true);
      });
    });

    describe('Q1: no sequential scan over 31 days', () => {
      it.each(NAMES)('%s', (name) => {
        const { statements } = evidenceOf(name, 31);
        expect(statements).not.toEqual([]);
        expect(
          statements.flatMap(({ scans, sql }) =>
            forbiddenScans(scans).map((scan) => ({ ...scan, sql })),
          ),
        ).toEqual([]);
      });
    });

    describe('Q2: within one second over 366 days', () => {
      it.each(NAMES)('%s', (name) => {
        const { runsMs } = evidenceOf(name, 366);
        expect(runsMs).toHaveLength(RUNS);
        expect(Math.max(...runsMs)).toBeLessThanOrEqual(LIMIT_MS);
      });
    });
  },
);
