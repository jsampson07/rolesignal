import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";

import type { CompanyResponse } from "../types/search.js";
import {
  companyNameForSlug,
  filterCompaniesForSelector,
} from "../utils/companySelector.js";

type CompanySelectorProps = {
  companies: CompanyResponse[];
  selectedSlugs: string[];
  onSelectedSlugsChange: (slugs: string[]) => void;
};

export function CompanySelector({
  companies,
  selectedSlugs,
  onSelectedSlugsChange,
}: CompanySelectorProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const [filterQuery, setFilterQuery] = useState("");
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);

  const filterInputId = useId();
  const suggestionsId = useId();
  const helperId = useId();

  const availableCompanies = filterCompaniesForSelector(
    companies,
    filterQuery,
    selectedSlugs,
  );

  const addCompany = (slug: string) => {
    if (selectedSlugs.includes(slug)) {
      return;
    }

    onSelectedSlugsChange([...selectedSlugs, slug]);
    setFilterQuery("");
    setIsSuggestionsOpen(true);
    filterInputRef.current?.focus();
  };

  const removeCompany = (slug: string) => {
    onSelectedSlugsChange(selectedSlugs.filter((value) => value !== slug));
  };

  const handleFilterKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setIsSuggestionsOpen(false);
      return;
    }

    if (event.key === "Enter" && isSuggestionsOpen && availableCompanies.length > 0) {
      event.preventDefault();
      addCompany(availableCompanies[0]!.slug);
    }
  };

  useEffect(() => {
    if (!isSuggestionsOpen) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setIsSuggestionsOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isSuggestionsOpen]);

  const showSuggestions = isSuggestionsOpen;
  const unselectedCount = companies.length - selectedSlugs.length;

  return (
    <div className="company-selector" ref={rootRef}>
      <p className="company-selector__hint" id={helperId}>
        Leave empty to search all companies.
      </p>

      {selectedSlugs.length > 0 ? (
        <div className="company-selector__selected">
          <ul className="company-selector__chips" aria-label="Selected companies">
            {selectedSlugs.map((slug) => (
              <li key={slug} className="company-selector__chip">
                <span className="company-selector__chip-label">
                  {companyNameForSlug(companies, slug)}
                </span>
                <button
                  className="company-selector__chip-remove"
                  type="button"
                  aria-label={`Remove ${companyNameForSlug(companies, slug)}`}
                  onClick={() => removeCompany(slug)}
                >
                  <span aria-hidden="true">×</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            className="company-selector__clear-all"
            type="button"
            onClick={() => onSelectedSlugsChange([])}
          >
            Clear all
          </button>
        </div>
      ) : null}

      <label className="company-selector__label" htmlFor={filterInputId}>
        Add company
      </label>
      <input
        ref={filterInputRef}
        id={filterInputId}
        className="company-selector__input"
        type="search"
        value={filterQuery}
        onChange={(event) => {
          setFilterQuery(event.target.value);
          setIsSuggestionsOpen(true);
        }}
        onFocus={() => setIsSuggestionsOpen(true)}
        onKeyDown={handleFilterKeyDown}
        placeholder="Filter by company name"
        autoComplete="off"
        aria-controls={suggestionsId}
        aria-expanded={showSuggestions}
        aria-describedby={helperId}
        aria-autocomplete="list"
      />

      {showSuggestions ? (
        <div className="company-selector__suggestions">
          {availableCompanies.length > 0 ? (
            <ul className="company-selector__suggestions-list" id={suggestionsId} role="listbox">
              {availableCompanies.map((company) => (
                <li key={company.id} role="none">
                  <button
                    className="company-selector__suggestion"
                    type="button"
                    role="option"
                    onClick={() => addCompany(company.slug)}
                  >
                    <span className="company-selector__suggestion-name">{company.name}</span>
                    <span className="company-selector__suggestion-slug">{company.slug}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="company-selector__suggestions-empty" id={suggestionsId} role="status">
              {unselectedCount === 0
                ? "All listed companies are selected."
                : "No companies match your search."}
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
