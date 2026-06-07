export type SavedSearchErrorCode = "INVALID_INPUT" | "NOT_FOUND";

export class SavedSearchError extends Error {
  readonly code: SavedSearchErrorCode;

  constructor(code: SavedSearchErrorCode, message: string) {
    super(message);
    this.name = "SavedSearchError";
    this.code = code;
  }
}
