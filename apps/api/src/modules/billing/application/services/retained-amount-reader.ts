import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

// The money one order has kept: net paid summed over its active (non-VOID)
// invoices. Net paid already has refunds taken off.
export interface OrderRetainedAmount {
  laundryOrderId: string;
  retainedMinorUnits: number;
}

// Billing's narrow read contract for other modules (Customer History &
// Loyalty spec §4.5): one customer's retained amount per order, in one
// statement. It reads billing's stored net paid and never the payment rows,
// so no caller can take a refund off twice. An order with no active invoice
// is absent.
@Injectable()
export class RetainedAmountReader {
  constructor(private readonly dataSource: DataSource) {}

  // `SUM(integer)` is `bigint`, read as text and converted with a
  // safe-integer check (the `PaymentsService.refundableByPaymentIds` shape).
  async listRetainedByOrder(
    customerId: string,
    tenantId: string,
  ): Promise<OrderRetainedAmount[]> {
    const rows: { laundryOrderId: string; retainedMinorUnits: string }[] =
      await this.dataSource.query(
        `SELECT "laundryOrderId" AS "laundryOrderId",
                SUM("amountPaidMinorUnits")::text AS "retainedMinorUnits"
           FROM "invoice_entity"
          WHERE "customerId" = $1
            AND "tenantId" = $2
            AND "paymentStatus" <> 'VOID'
          GROUP BY "laundryOrderId"`,
        [customerId, tenantId],
      );
    return rows.map((row) => {
      const retainedMinorUnits = Number(row.retainedMinorUnits);
      if (!Number.isSafeInteger(retainedMinorUnits)) {
        throw new RangeError(
          `Retained amount for order ${row.laundryOrderId} is not a safe integer: ${row.retainedMinorUnits}`,
        );
      }
      return { laundryOrderId: row.laundryOrderId, retainedMinorUnits };
    });
  }
}
