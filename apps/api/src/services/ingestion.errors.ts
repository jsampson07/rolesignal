export type IngestionServiceErrorCode =
  | "COMPANY_SOURCE_NOT_FOUND"
  | "COMPANY_SOURCE_DISABLED"
  | "INGESTION_RUN_NOT_FOUND";

export class IngestionServiceError extends Error {
  readonly code: IngestionServiceErrorCode;

  constructor(code: IngestionServiceErrorCode, message: string) {
    super(message);
    this.name = "IngestionServiceError";
    this.code = code;
  }
}

export class IngestionFailedError extends Error {
  readonly ingestionRunId: string;

  constructor(ingestionRunId: string, message: string) {
    super(message);
    this.name = "IngestionFailedError";
    this.ingestionRunId = ingestionRunId;
  }
}
