export type AuthErrorCode =
  | "INVALID_INPUT"
  | "DUPLICATE_EMAIL"
  | "INVALID_CREDENTIALS";

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}
