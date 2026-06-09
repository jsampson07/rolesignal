import { useRef } from "react";

import type { SearchResultItem } from "../types/search.js";
import {
  experienceBadgeClassName,
  getExperienceCardBadge,
} from "../utils/experienceDisplay.js";
import {
  buildMatchSummary,
  formatCompanyLocation,
  formatRoleContext,
  getJobFreshnessBadge,
  jobFreshnessClassName,
} from "../utils/jobDisplay.js";

type SearchResultCardProps = {
  result: SearchResultItem;
  isNewMatch?: boolean;
  onViewDetails: (result: SearchResultItem, trigger: HTMLButtonElement | null) => void;
};

export function SearchResultCard({ result, isNewMatch = false, onViewDetails }: SearchResultCardProps) {
  const viewDetailsRef = useRef<HTMLButtonElement>(null);
  const { job, score, matchedSignals, penalties } = result;
  const freshnessBadge = getJobFreshnessBadge(job);
  const experienceBadge = getExperienceCardBadge(job);
  const matchSummary = buildMatchSummary(matchedSignals, penalties);
  const roleContext = formatRoleContext(job.roleFamily, job.seniority);

  return (
    <article className="result-card result-card--compact">
      <div className="result-card__top">
        <h3 className="result-card__title">{job.title}</h3>
        <div className="result-card__badges">
          <span className="job-badge job-badge--score">Match {score}</span>
          {isNewMatch ? (
            <span className="job-badge job-badge--new-match">New match</span>
          ) : null}
          {experienceBadge ? (
            <span className={experienceBadgeClassName(experienceBadge.variant)}>
              {experienceBadge.label}
            </span>
          ) : null}
          {freshnessBadge ? (
            <span className={jobFreshnessClassName(freshnessBadge.variant)}>
              {freshnessBadge.label}
            </span>
          ) : null}
        </div>
      </div>

      <p className="result-card__subtitle">
        {formatCompanyLocation(job.company.name, job.location)}
      </p>

      {roleContext ? <p className="result-card__context">{roleContext}</p> : null}

      <p className="result-card__summary">{matchSummary}</p>

      <div className="result-card__actions">
        <button
          ref={viewDetailsRef}
          className="result-card__details-button"
          type="button"
          aria-haspopup="dialog"
          onClick={() => onViewDetails(result, viewDetailsRef.current)}
        >
          View details
        </button>
        {job.jobUrl ? (
          <a
            className="result-card__link"
            href={job.jobUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            View job posting
          </a>
        ) : null}
      </div>
    </article>
  );
}
