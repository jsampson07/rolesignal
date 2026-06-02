export type AtsConnectorErrorParams = {
  code: string;
  message: string;
  retryable: boolean;
  cause?: unknown;
};

/** Runtime connector failure; distinct from the Prisma ConnectorError model. */
export class AtsConnectorError extends Error {
  readonly code: string;
  readonly retryable: boolean;
  override readonly cause?: unknown;

  constructor(params: AtsConnectorErrorParams) {
    super(params.message);
    this.name = "AtsConnectorError";
    this.code = params.code;
    this.retryable = params.retryable;
    this.cause = params.cause;
  }
}
