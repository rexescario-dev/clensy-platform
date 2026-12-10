// Mirrors @clensy/client's generated JobStatus. @clensy/web does not depend
// on @clensy/client, so it declares its own (as it does BookingStatus).
export type JobStatus = 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';

// The one job status → `jobs` message key map (#247, spec
// 2026-12-10-jobs-status-labels §4.2). A mapped type, not Record: each entry
// must name its own status's key, so a swapped key does not compile.
// IN_PROGRESS's key is camel case, which Lowercase cannot produce.
export const JOB_STATUS_LABEL_KEYS: {
  readonly [S in JobStatus]: S extends 'IN_PROGRESS' ? 'status.inProgress' : `status.${Lowercase<S>}`;
} = {
  COMPLETED: 'status.completed',
  IN_PROGRESS: 'status.inProgress',
  PENDING: 'status.pending',
};
