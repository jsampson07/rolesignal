export const JOB_STATUS_OPEN = "open" as const;
export const JOB_STATUS_CLOSED = "closed" as const;

export const JOB_MISSING_RUN_CLOSE_THRESHOLD = 3;

export type JobStatus = typeof JOB_STATUS_OPEN | typeof JOB_STATUS_CLOSED;
