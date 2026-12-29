import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager, QueryRunner } from 'typeorm';

// One report's reads. It must await its queries before it settles: the next
// work runs on the same connection.
export type ReportWork<T> = (manager: EntityManager) => Promise<T>;

// The part used here of the `pg` client that TypeORM returns untyped.
interface PgClient {
  end(): Promise<void>;
}

// Runs reports on one consistent snapshot of committed data (Laundry
// reporting spec §4.2 rules 2 and 3): one connection, in one REPEATABLE READ,
// READ ONLY transaction.
//
// It drives the query runner itself, because TypeORM's
// `EntityManager.transaction` swallows a failed ROLLBACK and then returns the
// connection to the pool with the transaction still open.
@Injectable()
export class ReportSnapshot {
  constructor(private readonly dataSource: DataSource) {}

  // Runs the works one after another and gives one settled result for each,
  // in order. A failed work does not stop the next one.
  //
  // It rejects, and no work gets a result, when the transaction itself
  // cannot be opened, kept usable or committed: figures from a transaction
  // known to have failed are not returned.
  async runAll<T>(
    works: readonly ReportWork<T>[],
  ): Promise<PromiseSettledResult<T>[]> {
    const runner = this.dataSource.createQueryRunner();
    let client: PgClient | undefined;
    let committed = false;
    try {
      const connection: unknown = await runner.connect();
      client = connection as PgClient;
      await runner.startTransaction('REPEATABLE READ');
      await runner.query('SET TRANSACTION READ ONLY');
      const results: PromiseSettledResult<T>[] = [];
      for (const work of works) {
        results.push(await runInSavepoint(runner, work));
      }
      await runner.commitTransaction();
      committed = true;
      return results;
    } finally {
      // Without a COMMIT the connection may still hold the transaction. It is
      // ended before its release: pg-pool then drops it instead of reusing
      // it, and PostgreSQL rolls the transaction back. The end is not
      // awaited, because a dead peer may never answer; it does not reject.
      if (!committed) void client?.end();
      await runner.release();
    }
  }
}

// A nested TypeORM transaction is a savepoint. Throws only when the savepoint
// itself cannot be set or rolled back, since the transaction is then unusable.
async function runInSavepoint<T>(
  runner: QueryRunner,
  work: ReportWork<T>,
): Promise<PromiseSettledResult<T>> {
  await runner.startTransaction();
  try {
    const value = await work(runner.manager);
    // Fails if the work hid an SQL error, so such a work is rejected too.
    await runner.commitTransaction();
    return { status: 'fulfilled', value };
  } catch (error: unknown) {
    try {
      await runner.rollbackTransaction();
    } catch (rollbackError: unknown) {
      // The work's error came first and is usually why the rollback failed,
      // as when the connection is lost.
      throw new Error(
        `A report's savepoint could not be rolled back: ${String(rollbackError)}`,
        { cause: error },
      );
    }
    return { reason: error, status: 'rejected' };
  }
}
