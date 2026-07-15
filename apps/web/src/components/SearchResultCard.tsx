import { useRef } from "react";

import type { SearchResultItem } from "../types/search.js";
import {
  experienceBadgeClassName,
  getExperienceCardBadge,
} from "../utils/experienceDisplay.js";
import {
  buildMatchSummary,
  formatCompanyLocation,
  getJobFreshnessBadge,
  jobFreshnessClassName,
} from "../utils/jobDisplay.js";
import {
  formatMatchScoreLabel,
  getMatchCategoryLabel,
  getMatchTierLabel,
  matchCategoryClassName,
  matchTierClassName,
  resolveMatchCategory,
  resolveMatchTier,
} from "../utils/matchPresentation.js";

type SearchResultCardProps = {
  result: SearchResultItem;
  isNewMatch?: boolean;
  onViewDetails: (result: SearchResultItem, trigger: HTMLButtonElement | null) => void;
  onViewJobPosting?: (result: SearchResultItem) => void;
};

function getCompactFreshnessBadge(job: SearchResultItem["job"]) {
  const badge = getJobFreshnessBadge(job);
  if (badge === null || badge.variant === "open" || badge.variant === "new") {
    return null;
  }

  return badge;
}

export function SearchResultCard({
  result,
  isNewMatch = false,
  onViewDetails,
  onViewJobPosting,
}: SearchResultCardProps) {
  const viewDetailsRef = useRef<HTMLButtonElement>(null);
  const { job, score, matchedSignals, penalties } = result;
  const freshnessBadge = getCompactFreshnessBadge(job);
  const experienceBadge = getExperienceCardBadge(job);
  const matchSummary = buildMatchSummary(matchedSignals, penalties);
  const matchTier = resolveMatchTier(result);
  const matchCategory = resolveMatchCategory(result);
  const categoryLabel = getMatchCategoryLabel(matchCategory);

  return (
    <article className="result-card result-card--compact">
      <h3 className="result-card__title">{job.title}</h3>

      <p className="result-card__subtitle">
        {formatCompanyLocation(job.company.name, job.location)}
      </p>

      <p className="result-card__summary">{matchSummary}</p>

      <div className="result-card__badges">
        <span className={matchTierClassName(matchTier)}>{getMatchTierLabel(matchTier)}</span>
        <span className="job-badge job-badge--score-value">{formatMatchScoreLabel(score)}</span>
        {categoryLabel ? (
          <span className={matchCategoryClassName(matchCategory)}>{categoryLabel}</span>
        ) : null}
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
            className="result-card__link result-card__link--posting"
            href={job.jobUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(event) => {
              if (onViewJobPosting) {
                event.preventDefault();
                onViewJobPosting(result);
              }
            }}
          >
            View job posting
          </a>
        ) : null}
      </div>
    </article>
  );
}
