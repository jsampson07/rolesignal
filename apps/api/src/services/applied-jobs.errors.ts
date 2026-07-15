export type AppliedJobsErrorCode = "INVALID_INPUT" | "JOB_NOT_FOUND";

export class AppliedJobsError extends Error {
  readonly code: AppliedJobsErrorCode;

  constructor(code: AppliedJobsErrorCode, message: string) {
    super(message);
    this.name = "AppliedJobsError";
    this.code = code;
  }
}
