import type { SearchResultItem } from "../types/search.js";

type SearchResultCardProps = {
  result: SearchResultItem;
};

function formatOptional(value: string | null): string {
  return value ?? "—";
}

function SignalList({
  label,
  items,
  className,
}: {
  label: string;
  items: string[];
  className: string;
}) {
  if (items.length === 0) {
    return (
      <div className={`signal-list ${className}`}>
        <span className="signal-list__label">{label}</span>
        <span className="signal-list__empty">None</span>
      </div>
    );
  }

  return (
    <div className={`signal-list ${className}`}>
      <span className="signal-list__label">{label}</span>
      <ul className="signal-list__items">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

export function SearchResultCard({ result }: SearchResultCardProps) {
  const { job, score, matchedSignals, penalties } = result;

  return (
    <article className="result-card">
      <div className="result-card__header">
        <h2 className="result-card__title">{job.title}</h2>
        <span className="result-card__score">Score: {score}</span>
      </div>

      <p className="result-card__company">{job.company.name}</p>

      <dl className="result-card__meta">
        <div>
          <dt>Location</dt>
          <dd>{formatOptional(job.location)}</dd>
        </div>
        <div>
          <dt>Role family</dt>
          <dd>{formatOptional(job.roleFamily)}</dd>
        </div>
        <div>
          <dt>Seniority</dt>
          <dd>{formatOptional(job.seniority)}</dd>
        </div>
      </dl>

      <SignalList label="Matched signals" items={matchedSignals} className="signal-list--matched" />
      <SignalList label="Penalties" items={penalties} className="signal-list--penalties" />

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
    </article>
  );
}
