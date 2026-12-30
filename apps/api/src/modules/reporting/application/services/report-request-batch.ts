import { Injectable } from '@nestjs/common';
import { ReportSnapshot, ReportWork } from './report-snapshot';

interface PendingReport {
  reject: (reason: unknown) => void;
  resolve: (value: unknown) => void;
  work: ReportWork<unknown>;
}

interface RequestEntry {
  // Begun and not ended.
  open: number;
  pending: PendingReport[];
  started: boolean;
  // Begun, and neither run nor ended.
  undecided: number;
}

// Gathers the reports of one GraphQL request into one `ReportSnapshot` run, so
// that all of its figures come from one snapshot (Laundry reporting spec §4.2
// rule 3).
//
// Every report calls `begin` before any of them can call `run`, and `end` when
// it settles, whether it ran or was refused. The batch starts when each begun
// report has run or ended: by then none of them still needs a connection, so
// the batch never holds one while it waits for another.
@Injectable()
export class ReportRequestBatch {
  private readonly entries = new WeakMap<object, RequestEntry>();

  constructor(private readonly snapshot: ReportSnapshot) {}

  begin(request: object): void {
    const entry = this.entries.get(request);
    if (!entry) {
      this.entries.set(request, {
        open: 1,
        pending: [],
        started: false,
        undecided: 1,
      });
      return;
    }
    assertNotStarted(entry);
    entry.open += 1;
    entry.undecided += 1;
  }

  end(request: object): void {
    const entry = this.entries.get(request);
    if (!entry) return;
    entry.open -= 1;
    if (entry.open === 0) this.entries.delete(request);
    // A report that ran settles only after the batch, so before the start an
    // `end` always comes from one that did not run.
    if (!entry.started) this.decide(entry);
  }

  // Not async: a missing `begin` throws here, at the caller's mistake.
  run<T>(request: object, work: ReportWork<T>): Promise<T> {
    const entry = this.entries.get(request);
    if (!entry) throw new Error('A report was run without begin');
    assertNotStarted(entry);
    const result = new Promise<unknown>((resolve, reject) => {
      entry.pending.push({ reject, resolve, work });
    });
    // The caller still gets the rejection. This only keeps one that stopped
    // waiting from causing an unhandled rejection, which ends the process.
    result.catch(() => undefined);
    this.decide(entry);
    return result as Promise<T>;
  }

  private decide(entry: RequestEntry): void {
    entry.undecided -= 1;
    if (entry.undecided > 0) return;
    entry.started = true;
    if (entry.pending.length > 0) void this.settleAll(entry.pending);
  }

  // Never rejects: a failure of the snapshot goes to every caller.
  private async settleAll(reports: readonly PendingReport[]): Promise<void> {
    try {
      const results = await this.snapshot.runAll(
        reports.map((report) => report.work),
      );
      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          reports[index].resolve(result.value);
        } else {
          reports[index].reject(result.reason);
        }
      });
    } catch (error) {
      for (const report of reports) report.reject(error);
    }
  }
}

// Every report of a request must share one snapshot, so a late one is a
// mistake in the caller rather than a second batch.
function assertNotStarted(entry: RequestEntry): void {
  if (entry.started) throw new Error('The report batch has already started');
}
