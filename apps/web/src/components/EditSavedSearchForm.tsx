import { FormEvent, useId, useState } from "react";

import type {
  SavedSearch,
  SavedSearchCheckStatusState,
  UpdateSavedSearchRequest,
} from "../types/saved-search.js";
import type { CompanyResponse } from "../types/search.js";
import {
  buildSavedSearchEditPatch,
  canSaveSavedSearchEdit,
  isSavedSearchCheckCriteriaStale,
} from "../utils/savedSearchDisplay.js";
import { CompanySelector } from "./CompanySelector.js";

type EditSavedSearchFormProps = {
  savedSearch: SavedSearch;
  companies: CompanyResponse[];
  checkStatus: SavedSearchCheckStatusState | undefined;
  isSaving: boolean;
  errorMessage: string | null;
  onSave: (payload: UpdateSavedSearchRequest, criteriaChanged: boolean) => void;
  onCancel: () => void;
};

export function EditSavedSearchForm({
  savedSearch,
  companies,
  checkStatus,
  isSaving,
  errorMessage,
  onSave,
  onCancel,
}: EditSavedSearchFormProps) {
  const [name, setName] = useState(savedSearch.name ?? "");
  const [editQuery, setEditQuery] = useState(savedSearch.query);
  const [editCompanySlugs, setEditCompanySlugs] = useState(savedSearch.companySlugs);
  const nameInputId = useId();
  const queryInputId = useId();
  const companiesGroupId = useId();
  const editPatchResult = buildSavedSearchEditPatch(savedSearch, {
    name,
    query: editQuery,
    companySlugs: editCompanySlugs,
  });
  const canSave = canSaveSavedSearchEdit(editPatchResult);
  const criteriaStale = isSavedSearchCheckCriteriaStale(savedSearch, checkStatus);
  const showCompanySelector = companies.length > 0;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (editPatchResult.kind === "patch") {
      onSave(editPatchResult.payload, editPatchResult.criteriaChanged);
    }
  };

  return (
    <div className="edit-saved-search-form">
      <form className="edit-saved-search-form__inner" onSubmit={handleSubmit}>
        <label className="edit-saved-search-form__label" htmlFor={nameInputId}>
          Name (optional)
        </label>
        <input
          id={nameInputId}
          className="edit-saved-search-form__input"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Entry-level SWE at Acme"
          autoComplete="off"
          disabled={isSaving}
        />

        <label className="edit-saved-search-form__label" htmlFor={queryInputId}>
          Role query
        </label>
        <input
          id={queryInputId}
          className="edit-saved-search-form__input"
          type="search"
          value={editQuery}
          onChange={(event) => setEditQuery(event.target.value)}
          placeholder='e.g. entry level software engineer'
          autoComplete="off"
          disabled={isSaving}
        />

        <div className="edit-saved-search-form__companies" role="group" aria-labelledby={companiesGroupId}>
          <span className="edit-saved-search-form__label" id={companiesGroupId}>
            Target companies
          </span>
          {showCompanySelector ? (
            <div className="edit-saved-search-form__company-selector">
              <CompanySelector
                companies={companies}
                selectedSlugs={editCompanySlugs}
                onSelectedSlugsChange={setEditCompanySlugs}
              />
            </div>
          ) : (
            <p className="edit-saved-search-form__companies-empty">No companies available.</p>
          )}
        </div>

        {criteriaStale ? (
          <p className="edit-saved-search-form__note">Updated since last check — run Check again.</p>
        ) : null}

        {errorMessage ? (
          <p
            className="edit-saved-search-form__message edit-saved-search-form__message--error"
            role="alert"
          >
            {errorMessage}
          </p>
        ) : null}

        <div className="edit-saved-search-form__actions">
          <button
            className="search-form__button search-form__button--secondary"
            type="button"
            onClick={onCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button
            className="search-form__button"
            type="submit"
            disabled={isSaving || !canSave}
            title={
              editPatchResult.kind === "no_changes"
                ? "No changes to save."
                : editPatchResult.kind === "invalid"
                  ? "Add a role query before saving criteria changes."
                  : undefined
            }
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
