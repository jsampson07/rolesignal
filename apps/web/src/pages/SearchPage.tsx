import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { CompaniesRequestError, fetchCompanies } from "../api/companies.js";
import {
  createSavedSearch,
  deleteSavedSearch,
  fetchSavedSearches,
  SavedSearchesRequestError,
} from "../api/saved-searches.js";
import { SearchRequestError, searchJobs } from "../api/search.js";
import { CompanySelector } from "../components/CompanySelector.js";
import { JobDetailDrawer } from "../components/JobDetailDrawer.js";
import { SavedSearchesPanel } from "../components/SavedSearchesPanel.js";
import { SaveSearchForm } from "../components/SaveSearchForm.js";
import { SearchResultCard } from "../components/SearchResultCard.js";
import type { SavedSearch } from "../types/saved-search.js";
import type { CompanyResponse, SearchResponse, SearchResultItem } from "../types/search.js";
import { savedSearchScopeLabel } from "../utils/savedSearchDisplay.js";

function buildSearchSummary(query: string, resultCount: number, companyScope: string): string {
  if (resultCount === 0) {
    const guidance =
      companyScope === "all companies"
        ? "Try broadening your query."
        : "Try removing company filters or broadening your query.";

    return `No matches found for "${query}" across ${companyScope}. ${guidance}`;
  }

  const resultLabel = resultCount === 1 ? "result" : "results";
  return `Showing ${resultCount} ${resultLabel} for "${query}" across ${companyScope}.`;
}

export function SearchPage() {
  const [query, setQuery] = useState("");
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [selectedCompanySlugs, setSelectedCompanySlugs] = useState<string[]>([]);
  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(null);
  const [isLoadingCompanies, setIsLoadingCompanies] = useState(true);
  const [companiesErrorMessage, setCompaniesErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedResult, setSelectedResult] = useState<SearchResultItem | null>(null);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [isLoadingSavedSearches, setIsLoadingSavedSearches] = useState(true);
  const [savedSearchesErrorMessage, setSavedSearchesErrorMessage] = useState<string | null>(null);
  const [savedSearchesSuccessMessage, setSavedSearchesSuccessMessage] = useState<string | null>(
    null,
  );
  const [isSaveFormOpen, setIsSaveFormOpen] = useState(false);
  const [isSavingSearch, setIsSavingSearch] = useState(false);
  const [saveSearchErrorMessage, setSaveSearchErrorMessage] = useState<string | null>(null);
  const [deletingSavedSearchId, setDeletingSavedSearchId] = useState<string | null>(null);
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);

  const runSearch = useCallback(async (nextQuery: string, nextCompanySlugs: string[]) => {
    setIsLoading(true);
    setErrorMessage(null);
    setSearchResponse(null);
    setSelectedResult(null);

    try {
      const response = await searchJobs(nextQuery, nextCompanySlugs);
      setSearchResponse(response);
    } catch (error) {
      if (error instanceof SearchRequestError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Something went wrong while searching.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadSavedSearches = useCallback(async () => {
    setIsLoadingSavedSearches(true);
    setSavedSearchesErrorMessage(null);

    try {
      const response = await fetchSavedSearches();
      setSavedSearches(response.savedSearches);
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setSavedSearchesErrorMessage(error.message);
      } else {
        setSavedSearchesErrorMessage("Something went wrong while loading saved searches.");
      }
    } finally {
      setIsLoadingSavedSearches(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadCompanies() {
      setIsLoadingCompanies(true);
      setCompaniesErrorMessage(null);

      try {
        const response = await fetchCompanies();
        if (isMounted) {
          setCompanies(response.companies);
        }
      } catch (error) {
        if (isMounted) {
          if (error instanceof CompaniesRequestError) {
            setCompaniesErrorMessage(error.message);
          } else {
            setCompaniesErrorMessage("Something went wrong while loading companies.");
          }
        }
      } finally {
        if (isMounted) {
          setIsLoadingCompanies(false);
        }
      }
    }

    void loadCompanies();
    void loadSavedSearches();

    return () => {
      isMounted = false;
    };
  }, [loadSavedSearches]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runSearch(query, selectedCompanySlugs);
  };

  const handleOpenSaveForm = () => {
    const trimmedQuery = query.trim();

    if (trimmedQuery.length === 0) {
      setSaveSearchErrorMessage(
        'Add a role query before saving, like "software engineer" or "sales engineer."',
      );
      setIsSaveFormOpen(true);
      return;
    }

    setSaveSearchErrorMessage(null);
    setSavedSearchesSuccessMessage(null);
    setIsSaveFormOpen(true);
  };

  const handleCancelSave = () => {
    setIsSaveFormOpen(false);
    setSaveSearchErrorMessage(null);
  };

  const handleSaveSearch = async (name: string) => {
    setIsSavingSearch(true);
    setSaveSearchErrorMessage(null);
    setSavedSearchesSuccessMessage(null);

    try {
      const response = await createSavedSearch({
        query,
        companySlugs: selectedCompanySlugs,
        name: name.trim().length > 0 ? name : null,
      });

      setSavedSearches((current) => [response.savedSearch, ...current]);
      setIsSaveFormOpen(false);
      setSavedSearchesSuccessMessage("Search saved.");
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setSaveSearchErrorMessage(error.message);
      } else {
        setSaveSearchErrorMessage("Something went wrong while saving the search.");
      }
    } finally {
      setIsSavingSearch(false);
    }
  };

  const handleApplySavedSearch = async (savedSearch: SavedSearch) => {
    setQuery(savedSearch.query);
    setSelectedCompanySlugs(savedSearch.companySlugs);
    setSavedSearchesSuccessMessage(null);
    await runSearch(savedSearch.query, savedSearch.companySlugs);
  };

  const handleDeleteSavedSearch = async (savedSearch: SavedSearch) => {
    setDeletingSavedSearchId(savedSearch.id);
    setSavedSearchesErrorMessage(null);
    setSavedSearchesSuccessMessage(null);

    try {
      await deleteSavedSearch(savedSearch.id);
      setSavedSearches((current) => current.filter((entry) => entry.id !== savedSearch.id));
      setSavedSearchesSuccessMessage("Saved search deleted.");
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setSavedSearchesErrorMessage(error.message);
      } else {
        setSavedSearchesErrorMessage("Something went wrong while deleting the saved search.");
      }

      await loadSavedSearches();
    } finally {
      setDeletingSavedSearchId(null);
    }
  };

  const hasSearched = searchResponse !== null;
  const resultCount = searchResponse?.meta.resultCount ?? 0;
  const companyScope = savedSearchScopeLabel(searchResponse?.companySlugs ?? [], companies);
  const searchSummary =
    searchResponse !== null
      ? buildSearchSummary(searchResponse.query, resultCount, companyScope)
      : null;

  const handleViewDetails = (
    result: SearchResultItem,
    trigger: HTMLButtonElement | null,
  ) => {
    detailsTriggerRef.current = trigger;
    setSelectedResult(result);
  };

  const handleCloseJobDetails = () => {
    setSelectedResult(null);
    detailsTriggerRef.current?.focus();
    detailsTriggerRef.current = null;
  };

  return (
    <main className="app">
      <header className="app__header">
        <h1>RoleSignal</h1>
        <p className="app__subtitle">
          Search seeded roles with explainable matching against your target query.
        </p>
      </header>

      <form className="search-form" onSubmit={handleSubmit}>
        <fieldset className="company-filter">
          <legend className="company-filter__legend">Target companies</legend>
          {isLoadingCompanies ? (
            <p className="company-filter__message">Loading companies…</p>
          ) : null}

          {!isLoadingCompanies && companiesErrorMessage ? (
            <p className="company-filter__message company-filter__message--error" role="alert">
              {companiesErrorMessage}
            </p>
          ) : null}

          {!isLoadingCompanies && !companiesErrorMessage && companies.length > 0 ? (
            <CompanySelector
              companies={companies}
              selectedSlugs={selectedCompanySlugs}
              onSelectedSlugsChange={setSelectedCompanySlugs}
            />
          ) : null}

          {!isLoadingCompanies && !companiesErrorMessage && companies.length === 0 ? (
            <p className="company-filter__message">No companies available.</p>
          ) : null}
        </fieldset>

        <label className="search-form__label" htmlFor="search-query">
          Role query
        </label>
        <div className="search-form__controls">
          <input
            id="search-query"
            className="search-form__input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder='e.g. entry level software engineer'
            autoComplete="off"
          />
          <button className="search-form__button" type="submit" disabled={isLoading}>
            {isLoading ? "Searching…" : "Search"}
          </button>
          <button
            className="search-form__button search-form__button--secondary"
            type="button"
            onClick={handleOpenSaveForm}
            disabled={isSavingSearch}
          >
            Save search
          </button>
        </div>
      </form>

      <SaveSearchForm
        isOpen={isSaveFormOpen}
        isSaving={isSavingSearch}
        errorMessage={saveSearchErrorMessage}
        onSave={handleSaveSearch}
        onCancel={handleCancelSave}
      />

      <SavedSearchesPanel
        savedSearches={savedSearches}
        companies={companies}
        isLoading={isLoadingSavedSearches}
        errorMessage={savedSearchesErrorMessage}
        successMessage={savedSearchesSuccessMessage}
        deletingId={deletingSavedSearchId}
        activeQuery={query}
        activeCompanySlugs={selectedCompanySlugs}
        onApply={handleApplySavedSearch}
        onDelete={handleDeleteSavedSearch}
      />

      <section className="search-status" aria-live="polite">
        {isLoading ? <p className="search-status__message">Searching for matching roles…</p> : null}

        {errorMessage ? (
          <p className="search-status__message search-status__message--error" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {!isLoading && hasSearched && !errorMessage && searchSummary ? (
          <p
            className={
              resultCount === 0 ? "search-summary search-summary--empty" : "search-summary"
            }
          >
            {searchSummary}
          </p>
        ) : null}
      </section>

      {!isLoading && !errorMessage && resultCount > 0 && searchResponse ? (
        <section className="search-results">
          <h2 className="search-results__heading visually-hidden">Search results</h2>
          <ul className="search-results__list">
            {searchResponse.results.map((result) => (
              <li key={result.job.id}>
                <SearchResultCard result={result} onViewDetails={handleViewDetails} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <JobDetailDrawer result={selectedResult} onClose={handleCloseJobDetails} />
    </main>
  );
}
