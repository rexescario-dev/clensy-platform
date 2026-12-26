import { DataSource } from 'typeorm';

// A test-held invoice row lock (#222 planning decision f). The test takes
// `FOR UPDATE` on the invoice row in its own transaction, starts the calls
// under test (each blocks on that row: `InvoicePaymentWriter.lockForPayment`
// is a `pessimistic_write` read of the same row), and waits until they are
// queued before releasing. PostgreSQL queues waiters on one tuple lock first
// come, first served, so the call started first runs first.

export interface InvoiceRowLock {
  release(): Promise<void>;
}

export async function holdInvoiceRowLock(
  dataSource: DataSource,
  invoiceId: string,
): Promise<InvoiceRowLock> {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  const rows: unknown[] = await queryRunner.query(
    'SELECT 1 FROM "invoice_entity" WHERE "id" = $1 FOR UPDATE',
    [invoiceId],
  );
  if (rows.length !== 1) {
    await queryRunner.rollbackTransaction();
    await queryRunner.release();
    throw new Error(`holdInvoiceRowLock: invoice ${invoiceId} not found`);
  }
  return {
    release: async () => {
      try {
        await queryRunner.commitTransaction();
      } finally {
        await queryRunner.release();
      }
    },
  };
}

// A test-held lock on a tenant's `invoice_number_counter` row (#222 M7
// observation 6). Generation increments that row after both "no active
// invoice" checks and the predecessor read, so a generation queued on it has
// already passed every check, and only a unique index can still refuse it.
export async function holdInvoiceNumberCounterLock(
  dataSource: DataSource,
  tenantId: string,
): Promise<InvoiceRowLock> {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  const rows: unknown[] = await queryRunner.query(
    'SELECT 1 FROM "invoice_number_counter" WHERE "tenantId" = $1 FOR UPDATE',
    [tenantId],
  );
  if (rows.length !== 1) {
    await queryRunner.rollbackTransaction();
    await queryRunner.release();
    throw new Error(
      `holdInvoiceNumberCounterLock: no counter row for tenant ${tenantId}`,
    );
  }
  return {
    release: async () => {
      try {
        await queryRunner.commitTransaction();
      } finally {
        await queryRunner.release();
      }
    },
  };
}

// A test-held laundry order row lock (#42 plan decision x), the same shape
// as `holdInvoiceRowLock`. Every logistics command, laundry's own verbs and
// billing's generation take `pessimistic_write` on the order row first
// (Laundry Logistics spec §4.10), so the calls under test queue on it in the
// order they were started.
export async function holdLaundryOrderRowLock(
  dataSource: DataSource,
  orderId: string,
): Promise<InvoiceRowLock> {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  const rows: unknown[] = await queryRunner.query(
    'SELECT 1 FROM "laundry_order_entity" WHERE "id" = $1 FOR UPDATE',
    [orderId],
  );
  if (rows.length !== 1) {
    await queryRunner.rollbackTransaction();
    await queryRunner.release();
    throw new Error(`holdLaundryOrderRowLock: order ${orderId} not found`);
  }
  return {
    release: async () => {
      try {
        await queryRunner.commitTransaction();
      } finally {
        await queryRunner.release();
      }
    },
  };
}

// A test-held promotion row lock (#40 plan, concurrency tests K1–K10), the
// same shape as `holdLaundryOrderRowLock`. Apply and remove take
// `pessimistic_write` on the promotion row after the order row, and
// management writes take only the promotion row (Laundry Promotions spec
// §4.3, §4.7), so the calls under test queue on it in the order they were
// started.
export async function holdPromotionRowLock(
  dataSource: DataSource,
  promotionId: string,
): Promise<InvoiceRowLock> {
  const queryRunner = dataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();
  const rows: unknown[] = await queryRunner.query(
    'SELECT 1 FROM "promotion_entity" WHERE "id" = $1 FOR UPDATE',
    [promotionId],
  );
  if (rows.length !== 1) {
    await queryRunner.rollbackTransaction();
    await queryRunner.release();
    throw new Error(`holdPromotionRowLock: promotion ${promotionId} not found`);
  }
  return {
    release: async () => {
      try {
        await queryRunner.commitTransaction();
      } finally {
        await queryRunner.release();
      }
    },
  };
}

// Backends of this database, other than the poller, waiting on a row lock.
// Only `transactionid` (waiting for the holder's transaction) and `tuple`
// (queued behind the head waiter) count; advisory-lock waits, such as the
// suites' DB test locks, never do.
const ROW_LOCK_WAITERS_SQL = `SELECT pid, wait_event, pg_blocking_pids(pid) AS blocked_by, left(query, 120) AS query
   FROM pg_stat_activity
  WHERE datname = current_database() AND pid <> pg_backend_pid()
    AND wait_event_type = 'Lock' AND wait_event IN ('transactionid', 'tuple')`;

const POLL_MS = 20;

export async function waitForLockWaiters(
  dataSource: DataSource,
  count: number,
  timeoutMs = 10_000,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  let rows: unknown[] = [];
  for (;;) {
    rows = await dataSource.query(ROW_LOCK_WAITERS_SQL);
    if (rows.length >= count) {
      return;
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `waitForLockWaiters: expected ${count} row-lock waiter(s) within ${timeoutMs} ms, saw ${rows.length}: ${JSON.stringify(rows)}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
