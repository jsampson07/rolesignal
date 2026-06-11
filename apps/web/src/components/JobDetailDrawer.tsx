import { useEffect, useId, useRef } from "react";

import type { SearchResultItem } from "../types/search.js";
import {
  experienceInterpretationClassName,
  formatExperienceYearsLabel,
  getExperienceInterpretation,
  humanizePenaltySignal,
} from "../utils/experienceDisplay.js";
import { formatDateTime } from "../utils/formatDateTime.js";
import {
  buildMatchSummary,
  buildPositiveSignalDisplayItems,
  getJobFreshnessBadge,
  humanizeEmploymentType,
  humanizeRoleFamily,
  humanizeSeniority,
  jobFreshnessClassName,
} from "../utils/jobDisplay.js";
import { MatchSignalList } from "./MatchSignalList.js";

type JobDetailDrawerProps = {
  result: SearchResultItem | null;
  onClose: () => void;
};

function DetailField({
  label,
  value,
  monospace = false,
}: {
  label: string;
  value: string;
  monospace?: boolean;
}) {
  return (
    <div className="job-drawer__field">
      <dt className="job-drawer__field-label">{label}</dt>
      <dd
        className={
          monospace ? "job-drawer__field-value job-drawer__field-value--mono" : "job-drawer__field-value"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function formatOptionalText(value: string | null): string {
  return value ?? "—";
}

function formatOptionalDate(value: string | null): string {
  return formatDateTime(value);
}

export function JobDetailDrawer({ result, onClose }: JobDetailDrawerProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (result === null) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [result, onClose]);

  if (result === null) {
    return null;
  }

  const { job, score, matchedSignals, penalties } = result;
  const freshnessBadge = getJobFreshnessBadge(job);
  const matchSummary = buildMatchSummary(matchedSignals, penalties);
  const experienceYearsLabel = formatExperienceYearsLabel(job);
  const experienceInterpretation = getExperienceInterpretation(job, matchedSignals, penalties);
  const roleFamily = humanizeRoleFamily(job.roleFamily);
  const seniority = humanizeSeniority(job.seniority);
  const employmentType = humanizeEmploymentType(job.employmentType);
  const humanizedMatchedSignals = buildPositiveSignalDisplayItems(matchedSignals);
  const humanizedPenalties = penalties.map(humanizePenaltySignal);

  return (
    <div className="job-drawer-root">
      <button
        className="job-drawer-backdrop"
        type="button"
        aria-label="Close job details"
        onClick={onClose}
      />
      <aside
        className="job-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="job-drawer__header">
          <p className="job-drawer__eyebrow">Job details</p>
          <button
            ref={closeButtonRef}
            className="job-drawer__close"
            type="button"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <div className="job-drawer__body">
          <h2 className="job-drawer__title" id={titleId}>
            {job.title}
          </h2>
          <p className="job-drawer__company">{job.company.name}</p>
          {job.location ? <p className="job-drawer__location">{job.location}</p> : null}

          <div className="job-drawer__badges">
            <span className="job-badge job-badge--score">Match {score}</span>
            {freshnessBadge ? (
              <span className={jobFreshnessClassName(freshnessBadge.variant)}>
                {freshnessBadge.label}
              </span>
            ) : null}
          </div>

          {(roleFamily || seniority || employmentType) && (
            <dl className="job-drawer__fields">
              {roleFamily ? <DetailField label="Role family" value={roleFamily} /> : null}
              {seniority ? <DetailField label="Seniority" value={seniority} /> : null}
              {employmentType ? <DetailField label="Employment" value={employmentType} /> : null}
            </dl>
          )}

          <section className="job-drawer__section">
            <h3 className="job-drawer__section-heading">Experience requirement</h3>
            <dl className="job-drawer__fields">
              <DetailField label="Years" value={experienceYearsLabel} />
              {job.experienceRequirementText ? (
                <DetailField
                  label="Listed requirement"
                  value={job.experienceRequirementText}
                />
              ) : null}
            </dl>
            <p className={experienceInterpretationClassName(experienceInterpretation.variant)}>
              <span className="experience-interpretation__label">
                {experienceInterpretation.label}
              </span>
              {experienceInterpretation.detail ? (
                <span className="experience-interpretation__detail">
                  {experienceInterpretation.detail}
                </span>
              ) : null}
            </p>
          </section>

          <section className="job-drawer__section">
            <h3 className="job-drawer__section-heading">Why this matched</h3>
            <p className="job-drawer__summary">{matchSummary}</p>
            <MatchSignalList
              label="Positive signals"
              items={humanizedMatchedSignals}
              className="signal-list--matched"
              emptyMessage="No additional match signals."
            />
            {penalties.length > 0 ? (
              <MatchSignalList
                label="Caveats"
                items={humanizedPenalties}
                className="signal-list--penalties"
              />
            ) : null}
          </section>

          <section className="job-drawer__section">
            <h3 className="job-drawer__section-heading">About this role</h3>
            {job.description ? (
              <p className="job-drawer__description">{job.description}</p>
            ) : (
              <p className="job-drawer__empty-copy">No description available.</p>
            )}
          </section>

          {job.skills.length > 0 ? (
            <section className="job-drawer__section">
              <h3 className="job-drawer__section-heading">Skills mentioned</h3>
              <div className="job-drawer__skill-badges">
                {job.skills.map((skill) => (
                  <span key={skill} className="job-badge job-badge--skill">
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          <section className="job-drawer__section">
            <h3 className="job-drawer__section-heading">Posting status</h3>
            <dl className="job-drawer__fields">
              <DetailField label="First found" value={formatDateTime(job.firstSeenAt)} />
              <DetailField label="Last verified" value={formatDateTime(job.lastSeenAt)} />
            </dl>
          </section>

          {job.jobUrl ? (
            <a
              className="job-drawer__posting-link job-drawer__posting-link--posting"
              href={job.jobUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              View job posting
            </a>
          ) : null}

          <section className="job-drawer__section job-drawer__section--debug">
            <h3 className="job-drawer__section-heading">Debug lifecycle info</h3>
            <p className="job-drawer__debug-note">Temporary debugging fields.</p>
            <dl className="job-drawer__fields">
              <DetailField
                label="experienceMinYears"
                value={formatOptionalText(
                  job.experienceMinYears == null ? null : String(job.experienceMinYears),
                )}
              />
              <DetailField
                label="experienceMaxYears"
                value={formatOptionalText(
                  job.experienceMaxYears == null ? null : String(job.experienceMaxYears),
                )}
              />
              <DetailField
                label="experienceRequirementText"
                value={formatOptionalText(job.experienceRequirementText)}
              />
              <DetailField
                label="experienceConfidence"
                value={formatOptionalText(job.experienceConfidence)}
              />
              <DetailField label="status" value={job.status} />
              <DetailField label="firstSeenAt" value={formatDateTime(job.firstSeenAt)} />
              <DetailField label="lastSeenAt" value={formatDateTime(job.lastSeenAt)} />
              <DetailField label="closedAt" value={formatOptionalDate(job.closedAt)} />
              <DetailField label="reopenedAt" value={formatOptionalDate(job.reopenedAt)} />
              <DetailField label="missingRunCount" value={String(job.missingRunCount)} />
              <DetailField
                label="externalJobId"
                value={formatOptionalText(job.externalJobId)}
                monospace
              />
              <DetailField
                label="companySourceId"
                value={formatOptionalText(job.companySourceId)}
                monospace
              />
            </dl>
          </section>
        </div>
      </aside>
    </div>
  );
}
