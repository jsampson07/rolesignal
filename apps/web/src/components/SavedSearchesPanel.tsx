import { Link } from "react-router-dom";

import type { SavedSearch, UpdateSavedSearchRequest } from "../types/saved-search.js";
import type { CompanyResponse } from "../types/search.js";
import {
  getSavedSearchCardMatchDisplay,
  getSavedSearchCheckStatusParts,
  savedSearchMatchesFormState,
  savedSearchScopeLabel,
  savedSearchTitle,
} from "../utils/savedSearchDisplay.js";
import { EditSavedSearchForm } from "./EditSavedSearchForm.js";

type SavedSearchesPanelProps = {
  isAuthenticated: boolean;
  savedSearches: SavedSearch[];
  companies: CompanyResponse[];
  isLoading: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  deletingId: string | null;
  checkingId: string | null;
  editingId: string | null;
  savingId: string | null;
  editErrorMessage: string | null;
  activeQuery: string;
  activeCompanySlugs: string[];
  activeManualCheckSavedSearchId?: string | null;
  manualCheckNewMatchCount?: number;
  onApply: (savedSearch: SavedSearch) => void;
  onCheck: (savedSearch: SavedSearch) => void;
  onEdit: (savedSearch: SavedSearch) => void;
  onCancelEdit: () => void;
  onSaveEdit: (
    savedSearch: SavedSearch,
    payload: UpdateSavedSearchRequest,
    criteriaChanged: boolean,
  ) => void;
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
  editingId,
  savingId,
  editErrorMessage,
  activeQuery,
  activeCompanySlugs,
  activeManualCheckSavedSearchId = null,
  manualCheckNewMatchCount = 0,
  onApply,
  onCheck,
  onEdit,
  onCancelEdit,
  onSaveEdit,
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
            const isEditing = editingId === savedSearch.id;
            const isSavingEdit = savingId === savedSearch.id;
            const isRowBusy = isDeleting || isChecking || isSavingEdit;
            const title = savedSearchTitle(savedSearch);
            const scopeLabel = savedSearchScopeLabel(savedSearch.companySlugs, companies);
            const showQueryLine = savedSearch.name !== null;
            const statusParts = getSavedSearchCheckStatusParts(savedSearch.checkStatus);
            const cardMatchDisplay = getSavedSearchCardMatchDisplay(savedSearch.checkStatus, {
              savedSearchId: savedSearch.id,
              activeManualCheckSavedSearchId,
              manualCheckNewMatchCount,
            });

            return (
              <li key={savedSearch.id} className="saved-searches__item">
                <div className="saved-searches__row">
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
                  aria-label={
                    cardMatchDisplay.kind === "prominent"
                      ? `Search: ${title}. ${cardMatchDisplay.label}.`
                      : cardMatchDisplay.kind === "manual_dot"
                        ? `Search: ${title}. ${cardMatchDisplay.label} from latest check.`
                        : `Search: ${title}`
                  }
                >
                  <span className="saved-searches__apply-top">
                    <span className="saved-searches__title-row">
                      {cardMatchDisplay.kind === "manual_dot" ? (
                        <span
                          className="saved-searches__alert-dot"
                          aria-hidden="true"
                          title={cardMatchDisplay.label}
                        />
                      ) : null}
                      <span className="saved-searches__title">{title}</span>
                    </span>
                  </span>
                  <span className="saved-searches__meta">
                    {showQueryLine ? (
                      <span className="saved-searches__query">{savedSearch.query}</span>
                    ) : null}
                    <span className="saved-searches__scope">{scopeLabel}</span>
                    {statusParts.criteriaFreshnessNote ||
                    statusParts.lastChecked ||
                    cardMatchDisplay.kind === "prominent" ||
                    statusParts.totalMatches ? (
                      <span className="saved-searches__status-row">
                        {statusParts.criteriaFreshnessNote ? (
                          <span className="saved-searches__status saved-searches__status--stale">
                            {statusParts.criteriaFreshnessNote}
                          </span>
                        ) : (
                          <>
                            <span className="saved-searches__status">
                              {statusParts.lastChecked}
                            </span>
                            {cardMatchDisplay.kind === "prominent" ? (
                              <span className="saved-searches__new-matches-found">
                                {cardMatchDisplay.label}
                              </span>
                            ) : null}
                            {statusParts.totalMatches ? (
                              <span className="saved-searches__status-total">
                                {statusParts.totalMatches}
                              </span>
                            ) : null}
                          </>
                        )}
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
                    disabled={isRowBusy || isEditing}
                  >
                    {isChecking ? "Checking…" : "Check for new matches"}
                  </button>

                  <button
                    className="saved-searches__edit"
                    type="button"
                    aria-label={`Edit saved search ${title}`}
                    aria-expanded={isEditing}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (isEditing) {
                        onCancelEdit();
                      } else {
                        onEdit(savedSearch);
                      }
                    }}
                    disabled={isRowBusy && !isEditing}
                  >
                    {isEditing ? "Close" : "Edit"}
                  </button>

                  <button
                    className="saved-searches__delete"
                    type="button"
                    aria-label={`Delete saved search ${title}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onDelete(savedSearch);
                    }}
                    disabled={isRowBusy || isEditing}
                  >
                    {isDeleting ? "Deleting…" : "Delete"}
                  </button>
                </div>
                </div>

                {isEditing ? (
                  <EditSavedSearchForm
                    key={savedSearch.id}
                    savedSearch={savedSearch}
                    companies={companies}
                    checkStatus={savedSearch.checkStatus}
                    isSaving={isSavingEdit}
                    errorMessage={editErrorMessage}
                    onSave={(payload, criteriaChanged) =>
                      onSaveEdit(savedSearch, payload, criteriaChanged)
                    }
                    onCancel={onCancelEdit}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}
