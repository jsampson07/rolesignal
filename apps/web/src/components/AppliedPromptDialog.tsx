import { useEffect, useId, useRef } from "react";

export type AppliedPromptJob = {
  jobId: string;
  title: string;
  companyName: string;
};

type AppliedPromptDialogProps = {
  job: AppliedPromptJob;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  onYes: () => void;
  onNo: () => void;
};

export function AppliedPromptDialog({
  job,
  isSubmitting = false,
  errorMessage = null,
  onYes,
  onNo,
}: AppliedPromptDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const yesButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSubmitting) {
        onNo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    yesButtonRef.current?.focus();

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSubmitting, onNo]);

  return (
    <div className="applied-prompt-root">
      <button
        className="applied-prompt-backdrop"
        type="button"
        aria-label="Dismiss apply prompt"
        disabled={isSubmitting}
        onClick={() => {
          if (!isSubmitting) {
            onNo();
          }
        }}
      />
      <div
        className="applied-prompt"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <p className="applied-prompt__eyebrow">Quick check</p>
        <h2 className="applied-prompt__title" id={titleId}>
          Did you apply?
        </h2>
        <p className="applied-prompt__description" id={descriptionId}>
          You opened <span className="applied-prompt__job-title">{job.title}</span> at{" "}
          {job.companyName}. If you applied, we can hide it from future searches so you do not
          keep rediscovering the same role.
        </p>

        {errorMessage ? (
          <p className="applied-prompt__error" role="alert">
            {errorMessage}
          </p>
        ) : null}

        <div className="applied-prompt__actions">
          <button
            ref={yesButtonRef}
            className="applied-prompt__button applied-prompt__button--yes"
            type="button"
            disabled={isSubmitting}
            onClick={onYes}
          >
            {isSubmitting ? "Saving…" : "Yes"}
          </button>
          <button
            className="applied-prompt__button applied-prompt__button--no"
            type="button"
            disabled={isSubmitting}
            onClick={onNo}
          >
            No
          </button>
        </div>
      </div>
    </div>
  );
}
