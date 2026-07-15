import { useCallback, useEffect, useRef, useState } from "react";

import type { AppliedPromptJob } from "../components/AppliedPromptDialog.js";

export type PendingViewedJob = AppliedPromptJob & {
  jobUrl: string;
};

/**
 * Arms a "Did you apply?" prompt after the user opens an external posting and
 * returns (visibility must go hidden, then visible/focus again).
 */
export function useAppliedJobReturnPrompt() {
  const pendingRef = useRef<PendingViewedJob | null>(null);
  const armedRef = useRef(false);
  const [promptJob, setPromptJob] = useState<AppliedPromptJob | null>(null);

  const clearPrompt = useCallback(() => {
    pendingRef.current = null;
    armedRef.current = false;
    setPromptJob(null);
  }, []);

  const beginViewJobPosting = useCallback((job: PendingViewedJob) => {
    pendingRef.current = job;
    armedRef.current = false;
    setPromptJob(null);
    window.open(job.jobUrl, "_blank", "noopener,noreferrer");
  }, []);

  useEffect(() => {
    const maybeShowPrompt = () => {
      if (!armedRef.current || pendingRef.current === null || promptJob !== null) {
        return;
      }

      const pending = pendingRef.current;
      armedRef.current = false;
      setPromptJob({
        jobId: pending.jobId,
        title: pending.title,
        companyName: pending.companyName,
      });
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (pendingRef.current !== null) {
          armedRef.current = true;
        }
        return;
      }

      if (document.visibilityState === "visible") {
        maybeShowPrompt();
      }
    };

    const handleFocus = () => {
      maybeShowPrompt();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleFocus);
    };
  }, [promptJob]);

  return {
    promptJob,
    beginViewJobPosting,
    clearPrompt,
  };
}
