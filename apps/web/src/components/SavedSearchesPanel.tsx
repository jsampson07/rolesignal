import type { SavedSearch, SavedSearchCheckStatusState } from "../types/saved-search.js";
import type { CompanyResponse } from "../types/search.js";
import {
  formatSavedSearchCheckStatus,
  savedSearchMatchesFormState,
  savedSearchScopeLabel,
  savedSearchTitle,
} from "../utils/savedSearchDisplay.js";

type SavedSearchesPanelProps = {
  savedSearches: SavedSearch[];
  companies: CompanyResponse[];
  isLoading: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  deletingId: string | null;
  checkingId: string | null;
  checkStatuses: Record<string, SavedSearchCheckStatusState | undefined>;
  activeQuery: string;
  activeCompanySlugs: string[];
  onApply: (savedSearch: SavedSearch) => void;
  onCheck: (savedSearch: SavedSearch) => void;
  onDelete: (savedSearch: SavedSearch) => void;
};

export function SavedSearchesPanel({
  savedSearches,
  companies,
  isLoading,
  errorMessage,
  successMessage,
  deletingId,
  checkingId,
  checkStatuses,
  activeQuery,
  activeCompanySlugs,
  onApply,
  onCheck,
  onDelete,
}: SavedSearchesPanelProps) {
  return (
    <section className="saved-searches" aria-labelledby="saved-searches-heading">
      <div className="saved-searches__header">
        <h2 className="saved-searches__heading" id="saved-searches-heading">
          Saved searches
        </h2>
        <p className="saved-searches__hint">
          Revisit a saved query, or check it for new matches.
        </p>
      </div>

      {isLoading ? (
        <p className="saved-searches__message">Loading saved searches…</p>
      ) : null}

      {!isLoading && errorMessage ? (
        <p className="saved-searches__message saved-searches__message--error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {!isLoading && successMessage ? (
        <p className="saved-searches__message saved-searches__message--success" role="status">
          {successMessage}
        </p>
      ) : null}

      {!isLoading && !errorMessage && savedSearches.length === 0 ? (
        <p className="saved-searches__message">No saved searches yet. Save your current search above.</p>
      ) : null}

      {!isLoading && savedSearches.length > 0 ? (
        <ul className="saved-searches__list">
          {savedSearches.map((savedSearch) => {
            const isActive = savedSearchMatchesFormState(
              savedSearch,
              activeQuery,
              activeCompanySlugs,
            );
            const isDeleting = deletingId === savedSearch.id;
            const isChecking = checkingId === savedSearch.id;
            const isRowBusy = isDeleting || isChecking;
            const title = savedSearchTitle(savedSearch);
            const scopeLabel = savedSearchScopeLabel(savedSearch.companySlugs, companies);
            const showQueryLine = savedSearch.name !== null;
            const checkStatus = checkStatuses[savedSearch.id];
            const checkStatusLabel =
              checkStatus !== undefined ? formatSavedSearchCheckStatus(checkStatus) : null;

            return (
              <li key={savedSearch.id} className="saved-searches__item">
                <button
                  className={
                    isActive
                      ? "saved-searches__apply saved-searches__apply--active"
                      : "saved-searches__apply"
                  }
                  type="button"
                  onClick={() => onApply(savedSearch)}
                  disabled={isRowBusy}
                  aria-current={isActive ? "true" : undefined}
                >
                  <span className="saved-searches__title">{title}</span>
                  <span className="saved-searches__meta">
                    {showQueryLine ? (
                      <span className="saved-searches__query">{savedSearch.query}</span>
                    ) : null}
                    <span className="saved-searches__scope">{scopeLabel}</span>
                    {checkStatusLabel ? (
                      <span
                        className={
                          checkStatus?.kind === "unavailable"
                            ? "saved-searches__status saved-searches__status--unavailable"
                            : "saved-searches__status"
                        }
                      >
                        {checkStatusLabel}
                      </span>
                    ) : null}
                  </span>
                </button>

                <div className="saved-searches__actions">
                  <button
                    className="saved-searches__check"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onCheck(savedSearch);
                    }}
                    disabled={isRowBusy}
                  >
                    {isChecking ? "Checking…" : "Check for new matches"}
                  </button>

                  <button
                    className="saved-searches__delete"
                    type="button"
                    aria-label={`Delete saved search ${title}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDelete(savedSearch);
                    }}
                    disabled={isRowBusy}
                  >
                    {isDeleting ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
