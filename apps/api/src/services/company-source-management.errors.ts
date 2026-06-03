export type CompanySourceManagementErrorCode =
  | "COMPANY_NOT_FOUND"
  | "COMPANY_SOURCE_NOT_FOUND"
  | "INVALID_UPDATE_BODY";

export class CompanySourceManagementError extends Error {
  readonly code: CompanySourceManagementErrorCode;

  constructor(code: CompanySourceManagementErrorCode, message: string) {
    super(message);
    this.name = "CompanySourceManagementError";
    this.code = code;
  }
}
