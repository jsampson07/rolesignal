export class InvalidAshbySourceInputError extends Error {
  readonly reason: "invalid";

  constructor(message: string) {
    super(message);
    this.name = "InvalidAshbySourceInputError";
    this.reason = "invalid";
  }
}
