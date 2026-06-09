import { Link } from "react-router-dom";

import type { SavedSearch, SavedSearchCheckStatusState } from "../types/saved-search.js";
import type { CompanyResponse } from "../types/search.js";
import {
  getSavedSearchCheckStatusParts,
  savedSearchMatchesFormState,
  savedSearchScopeLabel,
  savedSearchTitle,
} from "../utils/savedSearchDisplay.js";

type SavedSearchesPanelProps = {
  isAuthenticated: boolean;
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
  isAuthenticated,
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
        {isAuthenticated ? (
          <>
            <p className="saved-searches__hint">
              <strong>Search</strong> — click a saved search to run it again (live search, no check
              saved).
            </p>
            <p className="saved-searches__hint">
              <strong>Check for new matches</strong> — saves a check and highlights roles new since
              your last run.
            </p>
          </>
        ) : null}
      </div>

      {!isAuthenticated ? (
        <p className="saved-searches__message">
          <Link to="/login">Sign in</Link> to save searches and check for new matches.
        </p>
      ) : null}

      {isAuthenticated && isLoading ? (
        <p className="saved-searches__message">Loading saved searches…</p>
      ) : null}

      {isAuthenticated && !isLoading && errorMessage ? (
        <p className="saved-searches__message saved-searches__message--error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {isAuthenticated && !isLoading && successMessage ? (
        <p className="saved-searches__message saved-searches__message--success" role="status">
          {successMessage}
        </p>
      ) : null}

      {isAuthenticated && !isLoading && !errorMessage && savedSearches.length === 0 ? (
        <p className="saved-searches__message">
          No saved searches yet. Save your current search above.
        </p>
      ) : null}

      {isAuthenticated && !isLoading && savedSearches.length > 0 ? (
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
            const statusParts = getSavedSearchCheckStatusParts(checkStatuses[savedSearch.id]);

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
                  aria-label={`Search: ${title}`}
                >
                  <span className="saved-searches__apply-top">
                    <span className="saved-searches__title">{title}</span>
                    <span className="saved-searches__apply-label">Search</span>
                  </span>
                  <span className="saved-searches__meta">
                    {showQueryLine ? (
                      <span className="saved-searches__query">{savedSearch.query}</span>
                    ) : null}
                    <span className="saved-searches__scope">{scopeLabel}</span>
                    {statusParts.lastChecked ? (
                      <span className="saved-searches__status-row">
                        <span
                          className={
                            statusParts.unavailable
                              ? "saved-searches__status saved-searches__status--unavailable"
                              : "saved-searches__status"
                          }
                        >
                          {statusParts.lastChecked}
                        </span>
                        {statusParts.newMatchBadge ? (
                          <span className="saved-searches__status-badge">
                            {statusParts.newMatchBadge}
                          </span>
                        ) : null}
                        {statusParts.totalMatches ? (
                          <span className="saved-searches__status-total">
                            {statusParts.totalMatches}
                          </span>
                        ) : null}
                      </span>
                    ) : null}
                  </span>
                </button>

                <div className="saved-searches__actions">
                  <button
                    className="saved-searches__check"
                    type="button"
                    title="Saves a check and compares against your last run."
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
