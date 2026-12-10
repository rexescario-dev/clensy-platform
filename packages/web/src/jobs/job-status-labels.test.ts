import { describe, expect, it } from 'vitest';
import { JOB_STATUS_LABEL_KEYS, type JobStatus } from '../index';
import { getDefaultMessages } from '../i18n/messages';

const STATUSES: JobStatus[] = ['COMPLETED', 'IN_PROGRESS', 'PENDING'];

// Spec 2026-12-10-jobs-status-labels §4.2: each entry must name its own
// status's key. With a Record type this line would compile, and tsc would
// report this directive as unused. Keep it on one line: tsc reports the
// error on the property.
// @ts-expect-error -- 'status.pending' is not assignable to 'status.completed'.
const swapped: typeof JOB_STATUS_LABEL_KEYS = { COMPLETED: 'status.pending', IN_PROGRESS: 'status.inProgress', PENDING: 'status.pending' };
void swapped;

describe('JOB_STATUS_LABEL_KEYS (#247)', () => {
  it('maps each job status to its own jobs message key, from the package entry', () => {
    expect(JOB_STATUS_LABEL_KEYS).toEqual({
      COMPLETED: 'status.completed',
      IN_PROGRESS: 'status.inProgress',
      PENDING: 'status.pending',
    });
  });

  it('resolves every key to a string in the default English jobs catalog', () => {
    const { jobs } = getDefaultMessages();
    for (const status of STATUSES) {
      const key = JOB_STATUS_LABEL_KEYS[status];
      const value = key
        .split('.')
        .reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], jobs);
      expect(typeof value, key).toBe('string');
    }
  });

  it('holds the English job status labels', () => {
    expect(getDefaultMessages().jobs).toEqual({
      status: { completed: 'Completed', inProgress: 'In Progress', pending: 'Pending' },
    });
  });
});
