import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { toExactNumber } from '../../../../platform/database/exact-number';
import type { InstantRange } from '../../../../platform/time/instant-range';
import { PaymentMethod } from '../../domain/payment-method';

export interface PaymentSums {
  receivedMinorUnits: number;
  refundedMinorUnits: number;
}

export interface PaymentSumsByInvoice extends PaymentSums {
  invoiceId: string;
}

export interface PaymentSumsByMethod extends PaymentSums {
  method: PaymentMethod;
}

export interface PaymentSumsOnDate extends PaymentSums {
  // The Manila date the money moved, `YYYY-MM-DD`.
  date: string;
}

type SumsRow<K> = Record<keyof PaymentSums, string> & { key: K };

// Payments' read contract for money received and refunded over a range of
// `paidAt` (#43 spec §3, §4.10). Only COMPLETED rows count. The invoice is
// never read, so money on an invoice that was voided later still counts on
// the day it moved. Each query runs on the caller's manager, so several of
// them can share one snapshot. A key with no row is absent.
@Injectable()
export class PaymentSumsReader {
  // Oldest first.
  async sumByDate(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<PaymentSumsOnDate[]> {
    const rows = await sumBy<string>(
      manager,
      `to_char("paidAt" AT TIME ZONE 'Asia/Manila', 'YYYY-MM-DD')`,
      range,
      tenantId,
    );
    return rows.map((row) => ({ date: row.key, ...toSums(row) }));
  }

  async sumByInvoice(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<PaymentSumsByInvoice[]> {
    const rows = await sumBy<string>(manager, '"invoiceId"', range, tenantId);
    return rows.map((row) => ({ invoiceId: row.key, ...toSums(row) }));
  }

  // A refund counts under its own method, not the original payment's.
  async sumByMethod(
    manager: EntityManager,
    range: InstantRange,
    tenantId: string,
  ): Promise<PaymentSumsByMethod[]> {
    const rows = await sumBy<PaymentMethod>(
      manager,
      '"method"',
      range,
      tenantId,
    );
    return rows.map((row) => ({ method: row.key, ...toSums(row) }));
  }
}

// `keySql` is one of the constants above, never input.
function sumBy<K>(
  manager: EntityManager,
  keySql: string,
  range: InstantRange,
  tenantId: string,
): Promise<SumsRow<K>[]> {
  return manager.query(
    `SELECT ${keySql} AS "key",
            COALESCE(SUM("amountMinorUnits") FILTER (
              WHERE "type" = 'PAYMENT'), 0)::text AS "receivedMinorUnits",
            COALESCE(SUM("amountMinorUnits") FILTER (
              WHERE "type" = 'REFUND'), 0)::text AS "refundedMinorUnits"
       FROM "payment_entity"
      WHERE "tenantId" = $1
        AND "paidAt" >= $2
        AND "paidAt" < $3
        AND "status" = 'COMPLETED'
      GROUP BY 1
      ORDER BY 1`,
    [tenantId, range.from, range.before],
  );
}

function toSums(row: Record<keyof PaymentSums, string>): PaymentSums {
  return {
    receivedMinorUnits: toExactNumber(
      row.receivedMinorUnits,
      'Payments received',
    ),
    refundedMinorUnits: toExactNumber(
      row.refundedMinorUnits,
      'Payments refunded',
    ),
  };
}
