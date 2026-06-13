export type SourceDiscoveryErrorCode =
  | "COMPANY_NOT_FOUND"
  | "MISSING_CAREERS_URL"
  | "CAREERS_PAGE_FETCH_FAILED";

export class SourceDiscoveryError extends Error {
  readonly code: SourceDiscoveryErrorCode;

  constructor(code: SourceDiscoveryErrorCode, message: string) {
    super(message);
    this.name = "SourceDiscoveryError";
    this.code = code;
  }
}
