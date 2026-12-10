import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Invoice } from '../../domain/invoice';

export interface InvoiceVoidInput {
  voidedByStaffId: string;
  voidReason: string;
}

// The only write path that makes an invoice VOID (Invoice Voiding spec §4.1,
// §4.6 step 3; #222 planning decision a). Callers pass the transaction's
// `EntityManager` and hold the #39 invoice lock.
@Injectable()
export class InvoiceVoidWriter {
  // Raw SQL, like `InvoicePaymentWriter.applyDerivedPayment`: only the
  // status and the three void fields change, `updatedAt` is deliberately
  // untouched, and `now()` is the void transaction's time. The
  // `"paymentStatus" <> 'VOID'` guard makes a second write impossible even
  // without the lock. With the `pg` driver an UPDATE returns
  // `[rows, affectedCount]`.
  async applyVoid(
    manager: EntityManager,
    invoice: Pick<Invoice, 'id' | 'tenantId'>,
    input: InvoiceVoidInput,
  ): Promise<void> {
    const result: [unknown, number] = await manager.query(
      'UPDATE "invoice_entity" SET "paymentStatus" = \'VOID\', "voidedAt" = now(), "voidedByStaffId" = $1, "voidReason" = $2 WHERE "id" = $3 AND "tenantId" = $4 AND "paymentStatus" <> \'VOID\'',
      [input.voidedByStaffId, input.voidReason, invoice.id, invoice.tenantId],
    );
    if (result[1] !== 1) {
      throw new Error(
        `Expected exactly one invoice row voided for ${invoice.id}, got ${String(result[1])}`,
      );
    }
  }
}
