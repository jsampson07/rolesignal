import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  PENDING_APPLIED_JOB_STORAGE_KEY,
  SAVE_APPLIED_AUTH_BANNER,
  SAVE_APPLIED_AUTH_REASON,
  clearPendingAppliedJobId,
  readPendingAppliedJobId,
  stashPendingAppliedJobId,
} from "../pendingAppliedJob.js";

describe("pendingAppliedJob helpers", () => {
  const store = new Map<string, string>();

  beforeEach(() => {
    store.clear();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stashes and reads a pending applied job id", () => {
    stashPendingAppliedJobId("job_42");

    expect(readPendingAppliedJobId()).toBe("job_42");
    expect(store.get(PENDING_APPLIED_JOB_STORAGE_KEY)).toBe("job_42");
  });

  it("clears the pending applied job id", () => {
    stashPendingAppliedJobId("job_42");
    clearPendingAppliedJobId();

    expect(readPendingAppliedJobId()).toBeNull();
  });

  it("exposes user-centric auth banner copy for the save-applied flow", () => {
    expect(SAVE_APPLIED_AUTH_REASON).toBe("save-applied");
    expect(SAVE_APPLIED_AUTH_BANNER).toContain("already applied");
    expect(SAVE_APPLIED_AUTH_BANNER).toContain("hide them from future searches");
  });
});
