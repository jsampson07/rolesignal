import { FormEvent, useCallback, useEffect, useRef, useState } from "react";

import { CompaniesRequestError, fetchCompanies } from "../api/companies.js";
import {
  createSavedSearch,
  createSavedSearchRun,
  deleteSavedSearch,
  fetchSavedSearches,
  listSavedSearchRuns,
  SavedSearchesRequestError,
  updateSavedSearch,
} from "../api/saved-searches.js";
import { SearchRequestError, searchJobs } from "../api/search.js";
import { CompanySelector } from "../components/CompanySelector.js";
import { JobDetailDrawer } from "../components/JobDetailDrawer.js";
import { SavedSearchesPanel } from "../components/SavedSearchesPanel.js";
import { SaveSearchForm } from "../components/SaveSearchForm.js";
import { SearchResultCard } from "../components/SearchResultCard.js";
import { useAuth } from "../context/AuthContext.js";
import type {
  SavedSearch,
  SavedSearchCheckStatusState,
  UpdateSavedSearchRequest,
} from "../types/saved-search.js";
import type { CompanyResponse, SearchResponse, SearchResultItem } from "../types/search.js";
import type { CheckedSearchResultsSummary } from "../utils/savedSearchDisplay.js";
import {
  buildCheckedSearchSummary,
  savedSearchCheckStatusFromLatestRun,
  savedSearchScopeLabel,
  savedSearchTitle,
} from "../utils/savedSearchDisplay.js";
import type { SearchResultsSummary } from "../utils/searchDisplay.js";
import {
  buildCheckSuccessMessage,
  buildSearchSummary,
  EXAMPLE_SEARCH_QUERIES,
} from "../utils/searchDisplay.js";

type ResultsSummary = SearchResultsSummary | CheckedSearchResultsSummary;

function renderResultsSummary(summary: ResultsSummary) {
  if (summary.kind === "count") {
    return <p className="search-summary">{summary.message}</p>;
  }

  if (summary.kind === "notice") {
    return (
      <div className={`search-panel search-panel--${summary.variant}`}>
        <p className="search-panel__headline">{summary.headline}</p>
        <p className="search-panel__detail">{summary.detail}</p>
      </div>
    );
  }

  return (
    <div className={`search-panel search-panel--${summary.variant}`}>
      <p className="search-panel__headline">{summary.headline}</p>
      <p className="search-panel__detail">{summary.detail}</p>
      {summary.tip ? <p className="search-panel__tip">{summary.tip}</p> : null}
    </div>
  );
}

export function SearchPage() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const isAuthenticated = user !== null;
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
  const [isLoadingSavedSearches, setIsLoadingSavedSearches] = useState(false);
  const [savedSearchesErrorMessage, setSavedSearchesErrorMessage] = useState<string | null>(null);
  const [savedSearchesSuccessMessage, setSavedSearchesSuccessMessage] = useState<string | null>(
    null,
  );
  const [isSaveFormOpen, setIsSaveFormOpen] = useState(false);
  const [isSavingSearch, setIsSavingSearch] = useState(false);
  const [saveSearchErrorMessage, setSaveSearchErrorMessage] = useState<string | null>(null);
  const [deletingSavedSearchId, setDeletingSavedSearchId] = useState<string | null>(null);
  const [checkingSavedSearchId, setCheckingSavedSearchId] = useState<string | null>(null);
  const [editingSavedSearchId, setEditingSavedSearchId] = useState<string | null>(null);
  const [savingSavedSearchId, setSavingSavedSearchId] = useState<string | null>(null);
  const [editSavedSearchErrorMessage, setEditSavedSearchErrorMessage] = useState<string | null>(
    null,
  );
  const [checkStatuses, setCheckStatuses] = useState<
    Record<string, SavedSearchCheckStatusState | undefined>
  >({});
  const [newMatchJobIds, setNewMatchJobIds] = useState<Set<string> | null>(null);
  const [checkedSavedSearchId, setCheckedSavedSearchId] = useState<string | null>(null);
  const [checkedNewMatchCount, setCheckedNewMatchCount] = useState(0);
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);

  const clearCheckedMatchContext = useCallback(() => {
    setNewMatchJobIds(null);
    setCheckedSavedSearchId(null);
    setCheckedNewMatchCount(0);
  }, []);

  const clearSavedSearchAlert = useCallback(() => {
    setSavedSearchesSuccessMessage(null);
    setSavedSearchesErrorMessage(null);
  }, []);

  const clearSavedSearchState = useCallback(() => {
    setSavedSearches([]);
    setCheckStatuses({});
    setSavedSearchesErrorMessage(null);
    setSavedSearchesSuccessMessage(null);
    setIsSaveFormOpen(false);
    setSaveSearchErrorMessage(null);
    setDeletingSavedSearchId(null);
    setCheckingSavedSearchId(null);
    setEditingSavedSearchId(null);
    setSavingSavedSearchId(null);
    setEditSavedSearchErrorMessage(null);
    setIsLoadingSavedSearches(false);
    clearCheckedMatchContext();
  }, [clearCheckedMatchContext]);

  const resetToLoggedOutState = useCallback(() => {
    setQuery("");
    setSelectedCompanySlugs([]);
    setSearchResponse(null);
    setErrorMessage(null);
    setSelectedResult(null);
    setIsLoading(false);
    detailsTriggerRef.current = null;
    clearSavedSearchState();
  }, [clearSavedSearchState]);

  const loadCheckStatuses = useCallback(async (searches: SavedSearch[]) => {
    const results = await Promise.all(
      searches.map(async (savedSearch) => {
        try {
          const response = await listSavedSearchRuns(savedSearch.id);
          const status = savedSearchCheckStatusFromLatestRun(response.runs[0]);

          return { id: savedSearch.id, status };
        } catch {
          return { id: savedSearch.id, status: { kind: "unavailable" } as const };
        }
      }),
    );

    setCheckStatuses((current) => {
      const next = { ...current };

      for (const result of results) {
        if (result.status.kind === "unavailable" && current[result.id] !== undefined) {
          continue;
        }

        next[result.id] = result.status;
      }

      return next;
    });
  }, []);

  const runSearch = useCallback(
    async (nextQuery: string, nextCompanySlugs: string[]) => {
      clearSavedSearchAlert();
      clearCheckedMatchContext();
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
    },
    [clearCheckedMatchContext, clearSavedSearchAlert],
  );

  const loadSavedSearches = useCallback(async () => {
    setIsLoadingSavedSearches(true);
    setSavedSearchesErrorMessage(null);

    try {
      const response = await fetchSavedSearches();
      setSavedSearches(response.savedSearches);
      await loadCheckStatuses(response.savedSearches);
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setSavedSearchesErrorMessage(error.message);
      } else {
        setSavedSearchesErrorMessage("Something went wrong while loading saved searches.");
      }
    } finally {
      setIsLoadingSavedSearches(false);
    }
  }, [loadCheckStatuses]);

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

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (isAuthLoading) {
      return;
    }

    if (user === null) {
      resetToLoggedOutState();
      return;
    }

    clearSavedSearchState();
    void loadSavedSearches();
  }, [user?.id, isAuthLoading, resetToLoggedOutState, clearSavedSearchState, loadSavedSearches]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await runSearch(query, selectedCompanySlugs);
  };

  const handleOpenSaveForm = () => {
    if (!isAuthenticated) {
      return;
    }

    const trimmedQuery = query.trim();

    if (trimmedQuery.length === 0) {
      setSaveSearchErrorMessage(
        'Add a role query before saving, like "software engineer" or "sales engineer."',
      );
      setIsSaveFormOpen(true);
      return;
    }

    setSaveSearchErrorMessage(null);
    clearSavedSearchAlert();
    setIsSaveFormOpen(true);
  };

  const handleCancelSave = () => {
    setIsSaveFormOpen(false);
    setSaveSearchErrorMessage(null);
  };

  const handleSaveSearch = async (name: string) => {
    setIsSavingSearch(true);
    setSaveSearchErrorMessage(null);
    clearSavedSearchAlert();

    try {
      const response = await createSavedSearch({
        query,
        companySlugs: selectedCompanySlugs,
        name: name.trim().length > 0 ? name : null,
      });

      setSavedSearches((current) => [response.savedSearch, ...current]);
      setCheckStatuses((current) => ({
        ...current,
        [response.savedSearch.id]: { kind: "never_checked" },
      }));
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
    clearSavedSearchAlert();
    setQuery(savedSearch.query);
    setSelectedCompanySlugs(savedSearch.companySlugs);
    await runSearch(savedSearch.query, savedSearch.companySlugs);
  };

  const handleCheckForNewMatches = async (savedSearch: SavedSearch) => {
    setCheckingSavedSearchId(savedSearch.id);
    clearSavedSearchAlert();
    setErrorMessage(null);
    setSelectedResult(null);

    try {
      const response = await createSavedSearchRun(savedSearch.id);

      setQuery(savedSearch.query);
      setSelectedCompanySlugs(savedSearch.companySlugs);
      setSearchResponse(response.search);
      setNewMatchJobIds(new Set(response.newMatchJobIds));
      setCheckedSavedSearchId(savedSearch.id);
      setCheckedNewMatchCount(response.run.newMatchCount);

      setCheckStatuses((current) => ({
        ...current,
        [savedSearch.id]: savedSearchCheckStatusFromLatestRun(response.run),
      }));

      setSavedSearchesSuccessMessage(
        buildCheckSuccessMessage(response.run.newMatchCount, response.run.matchCount),
      );
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setSavedSearchesErrorMessage(error.message);
      } else {
        setSavedSearchesErrorMessage(
          "Something went wrong while checking the saved search for new matches.",
        );
      }
    } finally {
      setCheckingSavedSearchId(null);
    }
  };

  const handleEditSavedSearch = (savedSearch: SavedSearch) => {
    clearSavedSearchAlert();
    setEditingSavedSearchId(savedSearch.id);
    setEditSavedSearchErrorMessage(null);
  };

  const handleCancelEditSavedSearch = () => {
    clearSavedSearchAlert();
    setEditingSavedSearchId(null);
    setEditSavedSearchErrorMessage(null);
    setSavingSavedSearchId(null);
  };

  const replaceSavedSearchInList = (updated: SavedSearch) => {
    setSavedSearches((current) =>
      current.map((entry) => (entry.id === updated.id ? updated : entry)),
    );
  };

  const handleSaveSavedSearchEdit = async (
    savedSearch: SavedSearch,
    payload: UpdateSavedSearchRequest,
    criteriaChanged: boolean,
  ) => {
    setSavingSavedSearchId(savedSearch.id);
    setEditSavedSearchErrorMessage(null);
    clearSavedSearchAlert();

    try {
      const response = await updateSavedSearch(savedSearch.id, payload);

      replaceSavedSearchInList(response.savedSearch);

      if (criteriaChanged && checkedSavedSearchId === savedSearch.id) {
        clearCheckedMatchContext();
      }

      setSavedSearchesSuccessMessage("Saved search updated.");
      handleCancelEditSavedSearch();
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setEditSavedSearchErrorMessage(error.message);
      } else {
        setEditSavedSearchErrorMessage("Something went wrong while updating the saved search.");
      }
    } finally {
      setSavingSavedSearchId(null);
    }
  };

  const handleDeleteSavedSearch = async (savedSearch: SavedSearch) => {
    setDeletingSavedSearchId(savedSearch.id);
    clearSavedSearchAlert();

    try {
      await deleteSavedSearch(savedSearch.id);
      setSavedSearches((current) => current.filter((entry) => entry.id !== savedSearch.id));
      setCheckStatuses((current) => {
        const next = { ...current };
        delete next[savedSearch.id];
        return next;
      });

      if (checkedSavedSearchId === savedSearch.id) {
        clearCheckedMatchContext();
      }

      if (editingSavedSearchId === savedSearch.id) {
        handleCancelEditSavedSearch();
      }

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
  const checkedSavedSearch = savedSearches.find(
    (savedSearch) => savedSearch.id === checkedSavedSearchId,
  );
  const resultsSummary: ResultsSummary | null =
    searchResponse !== null
      ? checkedSavedSearchId !== null && checkedSavedSearch
        ? buildCheckedSearchSummary(
            savedSearchTitle(checkedSavedSearch),
            searchResponse.query,
            resultCount,
            checkedNewMatchCount,
            companyScope,
          )
        : buildSearchSummary(searchResponse.query, resultCount, companyScope)
      : null;

  const isCheckingSavedSearch = checkingSavedSearchId !== null;
  const showInitialEmptyState =
    !hasSearched && !isLoading && !isCheckingSavedSearch && !errorMessage;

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
        <h1>Find the role for you</h1>
        <p className="app__subtitle">
          Search target companies and review explainable match summaries for each role.
        </p>
      </header>

      <section className="search-workspace" aria-label="Search controls">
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
              onSelectedSlugsChange={(slugs) => {
                clearSavedSearchAlert();
                setSelectedCompanySlugs(slugs);
              }}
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
            onChange={(event) => {
              clearSavedSearchAlert();
              setQuery(event.target.value);
            }}
            placeholder='e.g. entry level software engineer'
            autoComplete="off"
          />
          <button className="search-form__button" type="submit" disabled={isLoading || isCheckingSavedSearch}>
            {isLoading ? "Searching…" : "Search"}
          </button>
          {isAuthenticated ? (
            <button
              className="search-form__button search-form__button--secondary"
              type="button"
              onClick={handleOpenSaveForm}
              disabled={isSavingSearch}
            >
              Save search
            </button>
          ) : null}
        </div>
      </form>
      </section>

      <SaveSearchForm
        isOpen={isSaveFormOpen}
        isSaving={isSavingSearch}
        errorMessage={saveSearchErrorMessage}
        onSave={handleSaveSearch}
        onCancel={handleCancelSave}
      />

      <SavedSearchesPanel
        isAuthenticated={isAuthenticated}
        savedSearches={savedSearches}
        companies={companies}
        isLoading={isLoadingSavedSearches}
        errorMessage={savedSearchesErrorMessage}
        successMessage={savedSearchesSuccessMessage}
        deletingId={deletingSavedSearchId}
        checkingId={checkingSavedSearchId}
        editingId={editingSavedSearchId}
        savingId={savingSavedSearchId}
        editErrorMessage={editSavedSearchErrorMessage}
        checkStatuses={checkStatuses}
        activeQuery={query}
        activeCompanySlugs={selectedCompanySlugs}
        onApply={handleApplySavedSearch}
        onCheck={handleCheckForNewMatches}
        onEdit={handleEditSavedSearch}
        onCancelEdit={handleCancelEditSavedSearch}
        onSaveEdit={handleSaveSavedSearchEdit}
        onDelete={handleDeleteSavedSearch}
      />

      {showInitialEmptyState ? (
        <section className="search-empty-state" aria-labelledby="search-empty-state-heading">
          <h2 className="search-empty-state__heading" id="search-empty-state-heading">
            Get started with a role query
          </h2>
          <p className="search-empty-state__copy">
            Pick target companies above, enter what you are looking for, then run Search to see
            explainable matches.
          </p>
          <p className="search-empty-state__label">Try a query</p>
          <ul className="search-empty-state__examples">
            {EXAMPLE_SEARCH_QUERIES.map((exampleQuery) => (
              <li key={exampleQuery}>
                <button
                  className="search-empty-state__example"
                  type="button"
                  onClick={() => {
                    clearSavedSearchAlert();
                    setQuery(exampleQuery);
                  }}
                >
                  {exampleQuery}
                </button>
              </li>
            ))}
          </ul>
          <p className="search-empty-state__footnote">
            Save a search to revisit it later, then use Check for new matches to record what changed.
          </p>
        </section>
      ) : null}

      <section className="search-status" aria-live="polite">
        {isLoading ? <p className="search-status__message">Searching for matching roles…</p> : null}

        {isCheckingSavedSearch ? (
          <p className="search-status__message">Checking saved search for new matches…</p>
        ) : null}

        {errorMessage ? (
          <p className="search-status__message search-status__message--error" role="alert">
            {errorMessage}
          </p>
        ) : null}

        {!isLoading &&
        !isCheckingSavedSearch &&
        hasSearched &&
        !errorMessage &&
        resultsSummary
          ? renderResultsSummary(resultsSummary)
          : null}
      </section>

      {!isLoading &&
      !isCheckingSavedSearch &&
      !errorMessage &&
      resultCount > 0 &&
      searchResponse ? (
        <section className="search-results">
          <h2 className="search-results__heading visually-hidden">Search results</h2>
          <ul className="search-results__list">
            {searchResponse.results.map((result) => (
              <li key={result.job.id}>
                <SearchResultCard
                  result={result}
                  isNewMatch={newMatchJobIds?.has(result.job.id) ?? false}
                  onViewDetails={handleViewDetails}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <JobDetailDrawer result={selectedResult} onClose={handleCloseJobDetails} />
    </main>
  );
}
