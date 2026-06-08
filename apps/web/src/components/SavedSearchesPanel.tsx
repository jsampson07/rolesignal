import type { SavedSearch } from "../types/saved-search.js";
import type { CompanyResponse } from "../types/search.js";
import {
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
  activeQuery: string;
  activeCompanySlugs: string[];
  onApply: (savedSearch: SavedSearch) => void;
  onDelete: (savedSearch: SavedSearch) => void;
};

export function SavedSearchesPanel({
  savedSearches,
  companies,
  isLoading,
  errorMessage,
  successMessage,
  deletingId,
  activeQuery,
  activeCompanySlugs,
  onApply,
  onDelete,
}: SavedSearchesPanelProps) {
  return (
    <section className="saved-searches" aria-labelledby="saved-searches-heading">
      <div className="saved-searches__header">
        <h2 className="saved-searches__heading" id="saved-searches-heading">
          Saved searches
        </h2>
        <p className="saved-searches__hint">
          Revisit a saved query and company scope with one click.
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
            const title = savedSearchTitle(savedSearch);
            const scopeLabel = savedSearchScopeLabel(savedSearch.companySlugs, companies);
            const showQueryLine = savedSearch.name !== null;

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
                  disabled={isDeleting}
                  aria-current={isActive ? "true" : undefined}
                >
                  <span className="saved-searches__title">{title}</span>
                  <span className="saved-searches__meta">
                    {showQueryLine ? (
                      <span className="saved-searches__query">{savedSearch.query}</span>
                    ) : null}
                    <span className="saved-searches__scope">{scopeLabel}</span>
                  </span>
                </button>

                <button
                  className="saved-searches__delete"
                  type="button"
                  aria-label={`Delete saved search ${title}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    onDelete(savedSearch);
                  }}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting…" : "Delete"}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
