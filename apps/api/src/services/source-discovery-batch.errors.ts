import type { SourceDiscoveryRunResponse } from "../types/source-discovery-batch.types.js";

export type SourceDiscoveryBatchErrorCode =
  | "RUN_NOT_FOUND"
  | "BATCH_ALREADY_RUNNING"
  | "INVALID_SCOPE";

export class SourceDiscoveryBatchError extends Error {
  readonly code: SourceDiscoveryBatchErrorCode;
  readonly activeRun?: SourceDiscoveryRunResponse;

  constructor(
    code: SourceDiscoveryBatchErrorCode,
    message: string,
    options?: { activeRun?: SourceDiscoveryRunResponse },
  ) {
    super(message);
    this.name = "SourceDiscoveryBatchError";
    this.code = code;
    this.activeRun = options?.activeRun;
  }
}

export class SourceDiscoveryBatchEnqueueUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message);
    this.name = "SourceDiscoveryBatchEnqueueUnavailableError";
    if (options?.cause !== undefined) {
      this.cause = options.cause;
    }
  }
}
