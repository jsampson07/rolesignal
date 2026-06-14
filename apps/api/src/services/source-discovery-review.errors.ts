export type SourceDiscoveryReviewErrorCode =
  | "COMPANY_NOT_FOUND"
  | "DISCOVERY_NOT_FOUND"
  | "INVALID_STATUS_FILTER"
  | "DISCOVERY_NOT_ACTIONABLE";

export class SourceDiscoveryReviewError extends Error {
  readonly code: SourceDiscoveryReviewErrorCode;

  constructor(code: SourceDiscoveryReviewErrorCode, message: string) {
    super(message);
    this.name = "SourceDiscoveryReviewError";
    this.code = code;
  }
}
