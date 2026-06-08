export type CompanySourceRegistrationErrorCode =
  | "COMPANY_NOT_FOUND"
  | "INVALID_SOURCE_INPUT"
  | "UNSUPPORTED_PROVIDER"
  | "SOURCE_VERIFICATION_FAILED";

export const GREENHOUSE_SOURCE_VERIFICATION_ERROR_MESSAGE =
  "Unable to verify this Greenhouse source. Please check the board token or URL.";

export const LEVER_SOURCE_VERIFICATION_ERROR_MESSAGE =
  "Unable to verify this Lever source. Please check the site slug or URL.";

export const ASHBY_SOURCE_VERIFICATION_ERROR_MESSAGE =
  "Unable to verify this Ashby source. Please check the job board slug or URL.";

export class CompanySourceRegistrationError extends Error {
  readonly code: CompanySourceRegistrationErrorCode;

  constructor(code: CompanySourceRegistrationErrorCode, message: string) {
    super(message);
    this.name = "CompanySourceRegistrationError";
    this.code = code;
  }
}
