export const JOB_STATUS_OPEN = "open" as const;
export const JOB_STATUS_CLOSED = "closed" as const;

export type JobStatus = typeof JOB_STATUS_OPEN | typeof JOB_STATUS_CLOSED;
