export type CompanySourceRegistrationErrorCode =
  | "COMPANY_NOT_FOUND"
  | "INVALID_SOURCE_INPUT"
  | "UNSUPPORTED_PROVIDER";

export class CompanySourceRegistrationError extends Error {
  readonly code: CompanySourceRegistrationErrorCode;

  constructor(code: CompanySourceRegistrationErrorCode, message: string) {
    super(message);
    this.name = "CompanySourceRegistrationError";
    this.code = code;
  }
}
