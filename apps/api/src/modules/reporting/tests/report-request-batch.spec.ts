import type { EntityManager } from 'typeorm';
import { ReportRequestBatch } from '../application/services/report-request-batch';
import type {
  ReportSnapshot,
  ReportWork,
} from '../application/services/report-snapshot';

const MANAGER = {} as EntityManager;

// Long enough for every pending promise callback to have run.
function settle(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

// B3 (#43 plan P2): which works are batched, and when, with the database part
// replaced by a fake.
describe('ReportRequestBatch', () => {
  const runAll = jest.fn<
    Promise<PromiseSettledResult<unknown>[]>,
    [readonly ReportWork<unknown>[]]
  >();
  let batch: ReportRequestBatch;
  let request: object;

  beforeEach(() => {
    runAll.mockReset();
    runAll.mockImplementation((works) =>
      Promise.allSettled(works.map((work) => work(MANAGER))),
    );
    batch = new ReportRequestBatch({ runAll } as unknown as ReportSnapshot);
    request = {};
  });

  function begin(count: number): void {
    for (let i = 0; i < count; i++) batch.begin(request);
  }

  it('starts one batch of two when the third report ends without running', async () => {
    begin(3);
    const first = batch.run(request, () => Promise.resolve('first'));
    const second = batch.run(request, () => Promise.resolve(2));
    await settle();
    expect(runAll).not.toHaveBeenCalled();

    batch.end(request);
    await expect(first).resolves.toBe('first');
    await expect(second).resolves.toBe(2);
    expect(runAll).toHaveBeenCalledTimes(1);
    expect(runAll.mock.calls[0][0]).toHaveLength(2);
  });

  it('starts nothing while a begun report has neither run nor ended', async () => {
    begin(3);
    batch.end(request);
    const first = batch.run(request, () => Promise.resolve('first'));
    await settle();
    expect(runAll).not.toHaveBeenCalled();

    const last = batch.run(request, () => Promise.resolve('last'));
    await expect(Promise.all([first, last])).resolves.toEqual([
      'first',
      'last',
    ]);
    expect(runAll).toHaveBeenCalledTimes(1);
  });

  it('gives each work the snapshot manager', async () => {
    begin(1);
    await expect(
      batch.run(request, (manager) => Promise.resolve(manager)),
    ).resolves.toBe(MANAGER);
  });

  it('starts nothing when every report ends without running', async () => {
    begin(2);
    batch.end(request);
    batch.end(request);
    await settle();
    expect(runAll).not.toHaveBeenCalled();
  });

  it('rejects only the caller whose work failed', async () => {
    begin(3);
    const failure = new Error('one report failed');
    const results = await Promise.allSettled([
      batch.run(request, () => Promise.resolve('before')),
      batch.run(request, () => Promise.reject(failure)),
      batch.run(request, () => Promise.resolve('after')),
    ]);
    expect(results).toEqual([
      { status: 'fulfilled', value: 'before' },
      { reason: failure, status: 'rejected' },
      { status: 'fulfilled', value: 'after' },
    ]);
  });

  it('rejects every caller when the snapshot itself fails', async () => {
    const failure = new Error('no connection');
    runAll.mockRejectedValue(failure);
    begin(2);
    const results = await Promise.allSettled([
      batch.run(request, () => Promise.resolve('first')),
      batch.run(request, () => Promise.resolve('second')),
    ]);
    expect(results).toEqual([
      { reason: failure, status: 'rejected' },
      { reason: failure, status: 'rejected' },
    ]);
  });

  it('never leaves a rejection unhandled, even when a caller stopped waiting', async () => {
    const unhandled = jest.fn();
    process.on('unhandledRejection', unhandled);
    try {
      runAll.mockRejectedValueOnce(new Error('no connection'));
      begin(1);
      void batch.run(request, () => Promise.resolve('abandoned'));
      await settle();
      await settle();
      batch.end(request);

      begin(1);
      void batch.run(request, () => Promise.reject(new Error('failed work')));
      await settle();
      await settle();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
    expect(runAll).toHaveBeenCalledTimes(2);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('run without begin throws and starts nothing', () => {
    const work = jest.fn();
    expect(() => batch.run(request, work)).toThrow(/without begin/);
    expect(runAll).not.toHaveBeenCalled();
    expect(work).not.toHaveBeenCalled();
  });

  it('refuses a report that begins or runs after the batch has started', async () => {
    begin(1);
    const only = batch.run(request, () => Promise.resolve('only'));
    expect(() => batch.begin(request)).toThrow(/already started/);
    expect(() => batch.run(request, () => Promise.resolve('late'))).toThrow(
      /already started/,
    );
    await expect(only).resolves.toBe('only');
    expect(runAll).toHaveBeenCalledTimes(1);
  });

  it('forgets the request after the last end', async () => {
    begin(2);
    await Promise.all([
      batch.run(request, () => Promise.resolve(1)),
      batch.run(request, () => Promise.resolve(2)),
    ]);
    batch.end(request);
    // One report is still open, so the entry is still the started one.
    expect(() => batch.run(request, () => Promise.resolve(3))).toThrow(
      /already started/,
    );
    batch.end(request);
    expect(() => batch.run(request, () => Promise.resolve(3))).toThrow(
      /without begin/,
    );
  });

  it('never shares a batch between two requests', async () => {
    const other = {};
    batch.begin(request);
    batch.begin(other);
    const mine = batch.run(request, () => Promise.resolve('mine'));
    await expect(mine).resolves.toBe('mine');
    expect(runAll).toHaveBeenCalledTimes(1);
    expect(runAll.mock.calls[0][0]).toHaveLength(1);

    await expect(
      batch.run(other, () => Promise.resolve('theirs')),
    ).resolves.toBe('theirs');
    expect(runAll).toHaveBeenCalledTimes(2);
    expect(runAll.mock.calls[1][0]).toHaveLength(1);
  });
});
