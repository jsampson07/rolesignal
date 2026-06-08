export class InvalidLeverSourceInputError extends Error {
  readonly reason: "invalid";

  constructor(message: string) {
    super(message);
    this.name = "InvalidLeverSourceInputError";
    this.reason = "invalid";
  }
}
