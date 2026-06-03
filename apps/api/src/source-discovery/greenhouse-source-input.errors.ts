export class InvalidGreenhouseSourceInputError extends Error {
  readonly reason: "invalid" | "unsupported";

  constructor(message: string, reason: "invalid" | "unsupported") {
    super(message);
    this.name = "InvalidGreenhouseSourceInputError";
    this.reason = reason;
  }
}
