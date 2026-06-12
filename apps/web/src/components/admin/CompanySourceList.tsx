import type { CompanySourceResponse } from "../../types/company-source.js";
import {
  formatSourceHealthStatusLabel,
  sourceHealthClassName,
  sourceHealthListBadgeClassName,
} from "../../utils/sourceHealthDisplay.js";

type CompanySourceListProps = {
  sources: CompanySourceResponse[];
  selectedSourceId: string | null;
  selectedCompanyId: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  onSelect: (sourceId: string) => void;
};

function sourceLabel(source: CompanySourceResponse): string {
  const name = source.displayName ?? source.externalId;
  return `${name} (${source.provider})`;
}

export function CompanySourceList({
  sources,
  selectedSourceId,
  selectedCompanyId,
  isLoading,
  errorMessage,
  onSelect,
}: CompanySourceListProps) {
  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">Sources</h2>

      {selectedCompanyId === null ? (
        <p className="admin-panel__message">Select a company to view its ATS sources.</p>
      ) : null}

      {selectedCompanyId !== null && isLoading ? (
        <p className="admin-panel__message">Loading sources…</p>
      ) : null}

      {selectedCompanyId !== null && !isLoading && errorMessage ? (
        <p className="admin-panel__message admin-panel__message--error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {selectedCompanyId !== null && !isLoading && !errorMessage && sources.length === 0 ? (
        <p className="admin-panel__message">No sources registered for this company.</p>
      ) : null}

      {selectedCompanyId !== null && !isLoading && !errorMessage && sources.length > 0 ? (
        <ul className="admin-source-list">
          {sources.map((source) => {
            const isSelected = source.id === selectedSourceId;

            return (
              <li key={source.id}>
                <button
                  type="button"
                  className={
                    isSelected ? "admin-source-list__item admin-source-list__item--selected" : "admin-source-list__item"
                  }
                  onClick={() => onSelect(source.id)}
                >
                  <span className="admin-source-list__name">{sourceLabel(source)}</span>
                  <span className="admin-source-list__badges">
                    <span
                      className={sourceHealthListBadgeClassName(source.healthStatus)}
                      title={source.healthLabel}
                    >
                      {formatSourceHealthStatusLabel(source.healthStatus)}
                    </span>
                    <span
                      className={
                        source.enabled
                          ? "admin-source-list__badge admin-source-list__badge--enabled"
                          : "admin-source-list__badge admin-source-list__badge--disabled"
                      }
                    >
                      {source.enabled ? "Enabled" : "Disabled"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
