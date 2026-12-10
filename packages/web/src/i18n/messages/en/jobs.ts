// Default `en` messages for the jobs screens (#247). Only the job status
// labels so far; the rest of the /app/jobs page is still hardcoded English
// (spec 2026-12-10-jobs-status-labels §9). Keys are camel case and are
// reached through JOB_STATUS_LABEL_KEYS, never built from the enum value.
export const jobs = {
  status: {
    completed: 'Completed',
    inProgress: 'In Progress',
    pending: 'Pending',
  },
};
