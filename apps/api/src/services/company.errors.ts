export type CompanyErrorCode = "INVALID_INPUT" | "DUPLICATE_SLUG" | "NOT_FOUND";

export class CompanyError extends Error {
  readonly code: CompanyErrorCode;

  constructor(code: CompanyErrorCode, message: string) {
    super(message);
    this.name = "CompanyError";
    this.code = code;
  }
}
