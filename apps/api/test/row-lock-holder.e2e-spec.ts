import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app/app.module';
import {
  holdInvoiceNumberCounterLock,
  holdInvoiceRowLock,
  holdLaundryOrderRowLock,
  holdPromotionRowLock,
  InvoiceRowLock,
  waitForLockWaiters,
} from './helpers/row-lock-holder';

// #40 follow-up F11: the row-lock holders' not-found path. Each holder must
// throw its own message for a missing row, roll its transaction back and
// give its connection back to the pool.
interface PgPool {
  idleCount: number;
  totalCount: number;
}

describe('row-lock holders (real Postgres; not-found path)', () => {
  let moduleRef: TestingModule;
  let dataSource: DataSource;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    await moduleRef.init();
    dataSource = moduleRef.get(DataSource);
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  // Connections checked out of the pool, and backends of this database stuck
  // in an open transaction. The suite's own pool is the only user here.
  const checkedOut = (): number => {
    const pool = (dataSource.driver as unknown as { master: PgPool }).master;
    return pool.totalCount - pool.idleCount;
  };
  // Pooled connections still inside a transaction. A connection returned to
  // the pool with its transaction open would be handed to the next caller, so
  // `pg_stat_activity` cannot see it from here (the poller may be that very
  // connection); instead, check every idle connection: in a fresh statement
  // outside a transaction `now()` equals `statement_timestamp()`.
  async function idleInTransaction(): Promise<number> {
    const pool = (dataSource.driver as unknown as { master: PgPool }).master;
    const runners = Array.from({ length: pool.idleCount }, () =>
      dataSource.createQueryRunner(),
    );
    try {
      let open = 0;
      for (const runner of runners) {
        await runner.connect();
        const [row] = await runner.query(
          'SELECT now() <> statement_timestamp() AS "inTransaction"',
        );
        if (row.inTransaction) open += 1;
      }
      return open;
    } finally {
      await Promise.all(runners.map((runner) => runner.release()));
    }
  }

  const id = randomUUID();
  const cases: [string, (ds: DataSource) => Promise<InvoiceRowLock>, string][] =
    [
      [
        'holdInvoiceRowLock',
        (ds) => holdInvoiceRowLock(ds, id),
        `holdInvoiceRowLock: invoice ${id} not found`,
      ],
      [
        'holdInvoiceNumberCounterLock',
        (ds) => holdInvoiceNumberCounterLock(ds, id),
        `holdInvoiceNumberCounterLock: no counter row for tenant ${id}`,
      ],
      [
        'holdLaundryOrderRowLock',
        (ds) => holdLaundryOrderRowLock(ds, id),
        `holdLaundryOrderRowLock: order ${id} not found`,
      ],
      [
        'holdPromotionRowLock',
        (ds) => holdPromotionRowLock(ds, id),
        `holdPromotionRowLock: promotion ${id} not found`,
      ],
    ];

  it.each(cases)(
    '%s throws its not-found message and releases its connection',
    async (_name, hold, message) => {
      const before = checkedOut();
      expect(await idleInTransaction()).toBe(0);

      await expect(hold(dataSource)).rejects.toThrow(message);

      expect(checkedOut()).toBe(before);
      expect(await idleInTransaction()).toBe(0);
      await expect(waitForLockWaiters(dataSource, 1, 50)).rejects.toThrow(
        /saw 0/,
      );
    },
  );
});
