export const PENDING_APPLIED_JOB_STORAGE_KEY = "rolesignal.pendingAppliedJobId";

export const APPLIED_MARK_SUCCESS_STORAGE_KEY = "rolesignal.appliedMarkSuccess";

export const SAVE_APPLIED_AUTH_REASON = "save-applied" as const;

export type SaveAppliedAuthLocationState = {
  reason: typeof SAVE_APPLIED_AUTH_REASON;
};

export const SAVE_APPLIED_AUTH_BANNER =
  "Save the roles you’ve already applied to — sign in or create a free account so we can hide them from future searches for you.";

export const APPLIED_MARK_SUCCESS_MESSAGE = "Marked job as applied!";

/** In-memory take cache so React Strict Mode remounts still see the first take. */
let takenAppliedMarkSuccess: { value: boolean } | undefined;

export function stashPendingAppliedJobId(jobId: string): void {
  try {
    sessionStorage.setItem(PENDING_APPLIED_JOB_STORAGE_KEY, jobId);
  } catch {
    // Ignore storage failures (private mode / quota).
  }
}

export function readPendingAppliedJobId(): string | null {
  try {
    return sessionStorage.getItem(PENDING_APPLIED_JOB_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function clearPendingAppliedJobId(): void {
  try {
    sessionStorage.removeItem(PENDING_APPLIED_JOB_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function stashAppliedMarkSuccess(): void {
  try {
    sessionStorage.setItem(APPLIED_MARK_SUCCESS_STORAGE_KEY, "1");
  } catch {
    // Ignore storage failures (private mode / quota).
  }
  takenAppliedMarkSuccess = undefined;
}

/**
 * One-shot read of the post-auth applied-mark success flag.
 * Clears storage on first take; subsequent takes in the same page lifetime
 * return the cached value (Strict Mode–safe).
 */
export function takeAppliedMarkSuccess(): boolean {
  if (takenAppliedMarkSuccess !== undefined) {
    return takenAppliedMarkSuccess.value;
  }

  let value = false;
  try {
    value = sessionStorage.getItem(APPLIED_MARK_SUCCESS_STORAGE_KEY) === "1";
    sessionStorage.removeItem(APPLIED_MARK_SUCCESS_STORAGE_KEY);
  } catch {
    value = false;
  }

  takenAppliedMarkSuccess = { value };
  return value;
}

/** @internal Test helper — resets the in-memory take cache. */
export function resetAppliedMarkSuccessTakeCacheForTests(): void {
  takenAppliedMarkSuccess = undefined;
}
