import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import {
  AppliedJobsRequestError,
  markJobApplied,
} from "../api/applied-jobs.js";
import { CompaniesRequestError, fetchCompanies } from "../api/companies.js";
import {
  acknowledgeSavedSearchAlerts,
  viewSavedSearchNewMatches,
  createSavedSearch,
  createSavedSearchRun,
  deleteSavedSearch,
  getSavedSearchRun,
  SavedSearchesRequestError,
  updateSavedSearch,
} from "../api/saved-searches.js";
import { SearchRequestError, appendSearchPage, searchJobs } from "../api/search.js";
import { AppliedPromptDialog } from "../components/AppliedPromptDialog.js";
import { CompanySelector } from "../components/CompanySelector.js";
import { JobDetailDrawer } from "../components/JobDetailDrawer.js";
import { SavedSearchesPanel } from "../components/SavedSearchesPanel.js";
import { SaveSearchForm } from "../components/SaveSearchForm.js";
import { SearchQueryIntentPanel } from "../components/SearchQueryIntentPanel.js";
import { SearchResultCard } from "../components/SearchResultCard.js";
import { SuccessToast } from "../components/SuccessToast.js";
import { useAuth } from "../context/AuthContext.js";
import { useSavedSearchAlerts } from "../context/SavedSearchAlertsContext.js";
import { useAppliedJobReturnPrompt } from "../hooks/useAppliedJobReturnPrompt.js";
import type { SavedSearch, UpdateSavedSearchRequest } from "../types/saved-search.js";
import type { CompanyResponse, SearchResponse, SearchResultItem } from "../types/search.js";
import type { CheckedSearchResultsSummary } from "../utils/savedSearchDisplay.js";
import {
  buildCheckedSearchSummary,
  hasPendingCardNewMatches,
  hasUnseenSavedSearchAlerts,
  shouldHighlightLatestRunNewMatches,
  intersectNewMatchJobIds,
  NEVER_CHECKED_STATUS,
  savedSearchCheckStatusFromManualRun,
  savedSearchScopeLabel,
  savedSearchTitle,
} from "../utils/savedSearchDisplay.js";
import type { SearchResultsSummary } from "../utils/searchDisplay.js";
import {
  buildCheckSuccessMessage,
  buildSearchSummary,
  EXAMPLE_SEARCH_QUERIES,
} from "../utils/searchDisplay.js";
import { shouldShowSearchQueryIntent } from "../utils/searchIntentDisplay.js";
import {
  getSearchResultSectionHeading,
  resolveMatchCategory,
  shouldShowSearchResultSectionHeading,
} from "../utils/matchPresentation.js";
import {
  APPLIED_MARK_SUCCESS_MESSAGE,
  SAVE_APPLIED_AUTH_REASON,
  stashPendingAppliedJobId,
  takeAppliedMarkSuccess,
  type SaveAppliedAuthLocationState,
} from "../utils/pendingAppliedJob.js";
import {
  scrollToRestoredSearchPosition,
  stashSearchRestoreContext,
  takeSearchRestoreReady,
  claimSearchRestoreSideEffects,
  type SearchRestoreReady,
} from "../utils/searchRestore.js";

type ResultsSummary = SearchResultsSummary | CheckedSearchResultsSummary;

function renderResultsSummary(summary: ResultsSummary) {
  if (summary.kind === "count") {
    return <p className="search-summary">{summary.message}</p>;
  }

  if (summary.kind === "fallback") {
    return (
      <div className="search-panel search-panel--fallback">
        <p className="search-panel__headline">{summary.headline}</p>
        <p className="search-panel__detail">{summary.detail}</p>
        <p className="search-panel__tip">{summary.resultMessage}</p>
      </div>
    );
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

function readInitialSearchRestore(): SearchRestoreReady | null {
  return takeSearchRestoreReady();
}

function readInitialAppliedSuccessToast(): string | null {
  return takeAppliedMarkSuccess() ? APPLIED_MARK_SUCCESS_MESSAGE : null;
}

export function SearchPage() {
  const navigate = useNavigate();
  const { user, isLoading: isAuthLoading } = useAuth();
  const isAuthenticated = user !== null;
  const {
    savedSearches,
    isLoadingSavedSearches,
    savedSearchesLoadError,
    refreshSavedSearches,
    updateCheckStatus,
    prependSavedSearch,
    replaceSavedSearch,
    removeSavedSearch,
    pendingApplySavedSearchId,
    clearPendingApplySavedSearch,
  } = useSavedSearchAlerts();
  const { promptJob, beginViewJobPosting, clearPrompt } = useAppliedJobReturnPrompt();
  const [searchRestore] = useState<SearchRestoreReady | null>(readInitialSearchRestore);
  const [query, setQuery] = useState(() => searchRestore?.query ?? "");
  const [companies, setCompanies] = useState<CompanyResponse[]>([]);
  const [selectedCompanySlugs, setSelectedCompanySlugs] = useState<string[]>(
    () => searchRestore?.companySlugs ?? [],
  );
  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(
    () => searchRestore?.searchResponse ?? null,
  );
  const [isLoadingCompanies, setIsLoadingCompanies] = useState(true);
  const [companiesErrorMessage, setCompaniesErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedResult, setSelectedResult] = useState<SearchResultItem | null>(null);
  const [savedSearchesSuccessMessage, setSavedSearchesSuccessMessage] = useState<string | null>(
    null,
  );
  const [savedSearchesPanelErrorMessage, setSavedSearchesPanelErrorMessage] = useState<
    string | null
  >(null);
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
  const [newMatchJobIds, setNewMatchJobIds] = useState<Set<string> | null>(null);
  const [checkedSavedSearchId, setCheckedSavedSearchId] = useState<string | null>(null);
  const [checkedNewMatchCount, setCheckedNewMatchCount] = useState(0);
  const [manualCheckSavedSearchId, setManualCheckSavedSearchId] = useState<string | null>(null);
  const [manualCheckNewMatchCount, setManualCheckNewMatchCount] = useState(0);
  const [isMarkingApplied, setIsMarkingApplied] = useState(false);
  const [appliedPromptError, setAppliedPromptError] = useState<string | null>(null);
  const [appliedSuccessToast, setAppliedSuccessToast] = useState<string | null>(
    readInitialAppliedSuccessToast,
  );
  const [fadingAppliedJobId, setFadingAppliedJobId] = useState<string | null>(null);
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);

  const clearCheckedMatchContext = useCallback(() => {
    setNewMatchJobIds(null);
    setCheckedSavedSearchId(null);
    setCheckedNewMatchCount(0);
    setManualCheckSavedSearchId(null);
    setManualCheckNewMatchCount(0);
  }, []);

  const clearSavedSearchAlert = useCallback(() => {
    setSavedSearchesSuccessMessage(null);
    setSavedSearchesPanelErrorMessage(null);
  }, []);

  const clearSavedSearchUiState = useCallback(() => {
    setSavedSearchesSuccessMessage(null);
    setSavedSearchesPanelErrorMessage(null);
    setIsSaveFormOpen(false);
    setSaveSearchErrorMessage(null);
    setDeletingSavedSearchId(null);
    setCheckingSavedSearchId(null);
    setEditingSavedSearchId(null);
    setSavingSavedSearchId(null);
    setEditSavedSearchErrorMessage(null);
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
    clearSavedSearchUiState();
  }, [clearSavedSearchUiState]);

  const runSearch = useCallback(
    async (
      nextQuery: string,
      nextCompanySlugs: string[],
      options?: { preserveCheckedMatchContext?: boolean },
    ) => {
      clearSavedSearchAlert();
      if (!options?.preserveCheckedMatchContext) {
        clearCheckedMatchContext();
      }
      setIsLoading(true);
      setErrorMessage(null);
      setSearchResponse(null);
      setSelectedResult(null);

      try {
        const response = await searchJobs(nextQuery, nextCompanySlugs);
        setSearchResponse(response);
        return response;
      } catch (error) {
        if (error instanceof SearchRequestError) {
          setErrorMessage(error.message);
        } else {
          setErrorMessage("Something went wrong while searching.");
        }
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [clearCheckedMatchContext, clearSavedSearchAlert],
  );

  const handleLoadMore = useCallback(async () => {
    if (
      searchResponse === null ||
      !searchResponse.meta.hasMore ||
      isLoading ||
      isLoadingMore
    ) {
      return;
    }

    setIsLoadingMore(true);
    setErrorMessage(null);

    try {
      const nextPage = await searchJobs(
        searchResponse.query,
        searchResponse.companySlugs ?? selectedCompanySlugs,
        { offset: searchResponse.results.length },
      );
      setSearchResponse((current) =>
        current === null ? nextPage : appendSearchPage(current, nextPage),
      );
    } catch (error) {
      if (error instanceof SearchRequestError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Something went wrong while loading more results.");
      }
    } finally {
      setIsLoadingMore(false);
    }
  }, [searchResponse, selectedCompanySlugs, isLoading, isLoadingMore]);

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
    }
  }, [user?.id, isAuthLoading, resetToLoggedOutState]);

  useEffect(() => {
    if (searchRestore === null || !claimSearchRestoreSideEffects(searchRestore)) {
      return;
    }

    if (searchRestore.searchResponse === null) {
      void runSearch(searchRestore.query, searchRestore.companySlugs).then((response) => {
        requestAnimationFrame(() => {
          scrollToRestoredSearchPosition({
            ...searchRestore,
            searchResponse: response,
          });
        });
      });
      return;
    }

    requestAnimationFrame(() => {
      scrollToRestoredSearchPosition(searchRestore);
    });
  }, [searchRestore, runSearch]);

  const handleApplySavedSearch = useCallback(
    async (savedSearch: SavedSearch) => {
      clearSavedSearchAlert();
      setQuery(savedSearch.query);
      setSelectedCompanySlugs(savedSearch.companySlugs);

      const hasUnseenAlerts = hasUnseenSavedSearchAlerts(savedSearch.checkStatus);
      const hasPendingCard = hasPendingCardNewMatches(savedSearch.checkStatus);
      const shouldHighlightNewMatches = shouldHighlightLatestRunNewMatches(savedSearch.checkStatus);
      const latestRunId =
        savedSearch.checkStatus.kind === "summary" ? savedSearch.checkStatus.latestRunId : null;
      const pendingCardNewMatchCount =
        savedSearch.checkStatus.kind === "summary" ? savedSearch.checkStatus.cardNewMatchCount : 0;

      const searchResult = await runSearch(savedSearch.query, savedSearch.companySlugs, {
        preserveCheckedMatchContext: shouldHighlightNewMatches,
      });

      if (searchResult === null) {
        clearCheckedMatchContext();
        return;
      }

      if (shouldHighlightNewMatches && latestRunId !== null) {
        try {
          const runDetail = await getSavedSearchRun(savedSearch.id, latestRunId);
          const liveResultJobIds = new Set(searchResult.results.map((result) => result.job.id));
          const highlightedJobIds = intersectNewMatchJobIds(runDetail.matches, liveResultJobIds);

          setNewMatchJobIds(highlightedJobIds);
          setCheckedSavedSearchId(savedSearch.id);
          setCheckedNewMatchCount(pendingCardNewMatchCount);
        } catch (error) {
          if (error instanceof SavedSearchesRequestError) {
            setSavedSearchesPanelErrorMessage(error.message);
          } else {
            setSavedSearchesPanelErrorMessage(
              "Something went wrong while loading new matches for this saved search.",
            );
          }
          clearCheckedMatchContext();
          return;
        }
      } else {
        clearCheckedMatchContext();
      }

      if (!hasUnseenAlerts && !hasPendingCard) {
        return;
      }

      try {
        if (hasUnseenAlerts) {
          await acknowledgeSavedSearchAlerts(savedSearch.id);
        }

        const viewResponse = await viewSavedSearchNewMatches(savedSearch.id);
        updateCheckStatus(savedSearch.id, viewResponse.checkStatus);
      } catch (error) {
        if (error instanceof SavedSearchesRequestError) {
          setSavedSearchesPanelErrorMessage(error.message);
        } else {
          setSavedSearchesPanelErrorMessage(
            "Something went wrong while updating saved search alert state.",
          );
        }
      }
    },
    [
      clearSavedSearchAlert,
      runSearch,
      clearCheckedMatchContext,
      updateCheckStatus,
    ],
  );

  useEffect(() => {
    if (pendingApplySavedSearchId === null || isLoadingSavedSearches) {
      return;
    }

    const savedSearch = savedSearches.find((entry) => entry.id === pendingApplySavedSearchId);
    clearPendingApplySavedSearch();

    if (savedSearch === undefined) {
      return;
    }

    void handleApplySavedSearch(savedSearch);
  }, [
    pendingApplySavedSearchId,
    isLoadingSavedSearches,
    savedSearches,
    clearPendingApplySavedSearch,
    handleApplySavedSearch,
  ]);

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

      prependSavedSearch({ ...response.savedSearch, checkStatus: NEVER_CHECKED_STATUS });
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
      setManualCheckSavedSearchId(savedSearch.id);
      setManualCheckNewMatchCount(response.run.newMatchCount);
      updateCheckStatus(savedSearch.id, savedSearchCheckStatusFromManualRun(response.run));

      setSavedSearchesSuccessMessage(
        buildCheckSuccessMessage(response.run.newMatchCount, response.run.matchCount),
      );
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setSavedSearchesPanelErrorMessage(error.message);
      } else {
        setSavedSearchesPanelErrorMessage(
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

      replaceSavedSearch({
        ...savedSearch,
        ...response.savedSearch,
        checkStatus: criteriaChanged
          ? savedSearch.checkStatus.kind === "summary"
            ? {
                ...savedSearch.checkStatus,
                criteriaStale: true,
                unseenNewMatchCount: 0,
                latestRunNewMatchCount: 0,
                cardNewMatchCount: 0,
              }
            : savedSearch.checkStatus
          : savedSearch.checkStatus,
      });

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
      removeSavedSearch(savedSearch.id);

      if (checkedSavedSearchId === savedSearch.id) {
        clearCheckedMatchContext();
      }

      if (editingSavedSearchId === savedSearch.id) {
        handleCancelEditSavedSearch();
      }

      setSavedSearchesSuccessMessage("Saved search deleted.");
    } catch (error) {
      if (error instanceof SavedSearchesRequestError) {
        setSavedSearchesPanelErrorMessage(error.message);
      } else {
        setSavedSearchesPanelErrorMessage("Something went wrong while deleting the saved search.");
      }

      await refreshSavedSearches({ showLoading: true });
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
        : buildSearchSummary(
            searchResponse.query,
            resultCount,
            companyScope,
            searchResponse.meta.matchGrouping,
          )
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

  const removeJobFromResults = useCallback((jobId: string) => {
    setSearchResponse((current) => {
      if (current === null) {
        return current;
      }

      const filteredResults = current.results.filter((result) => result.job.id !== jobId);
      if (filteredResults.length === current.results.length) {
        return current;
      }

      const removedCount = current.results.length - filteredResults.length;
      const nextTotalMatches = Math.max(0, current.meta.totalMatches - removedCount);

      return {
        ...current,
        results: filteredResults,
        meta: {
          ...current.meta,
          resultCount: nextTotalMatches,
          totalMatches: nextTotalMatches,
          returnedCount: filteredResults.length,
          hasMore: filteredResults.length < nextTotalMatches,
        },
      };
    });
    setNewMatchJobIds((current) => {
      if (current === null || !current.has(jobId)) {
        return current;
      }
      const next = new Set(current);
      next.delete(jobId);
      return next;
    });
    setSelectedResult((current) => (current?.job.id === jobId ? null : current));
  }, []);

  const handleViewJobPosting = useCallback(
    (result: SearchResultItem) => {
      if (!result.job.jobUrl) {
        return;
      }

      setAppliedPromptError(null);
      beginViewJobPosting({
        jobId: result.job.id,
        title: result.job.title,
        companyName: result.job.company.name,
        jobUrl: result.job.jobUrl,
      });
    },
    [beginViewJobPosting],
  );

  const handleAppliedPromptNo = useCallback(() => {
    setAppliedPromptError(null);
    setIsMarkingApplied(false);
    clearPrompt();
  }, [clearPrompt]);

  const handleAppliedPromptYes = useCallback(async () => {
    if (promptJob === null || isMarkingApplied) {
      return;
    }

    setAppliedPromptError(null);

    if (!isAuthenticated) {
      const anchorIndex =
        searchResponse?.results.findIndex((result) => result.job.id === promptJob.jobId) ?? -1;
      stashPendingAppliedJobId(promptJob.jobId);
      stashSearchRestoreContext({
        query,
        companySlugs: selectedCompanySlugs,
        loadedResultCount: searchResponse?.results.length ?? 0,
        anchorJobId: promptJob.jobId,
        anchorIndex: anchorIndex >= 0 ? anchorIndex : 0,
        scrollY: window.scrollY,
      });
      clearPrompt();
      const state: SaveAppliedAuthLocationState = { reason: SAVE_APPLIED_AUTH_REASON };
      navigate("/login", { state });
      return;
    }

    setIsMarkingApplied(true);
    try {
      const appliedJobId = promptJob.jobId;
      await markJobApplied(appliedJobId);
      clearPrompt();
      setSelectedResult((current) => (current?.job.id === appliedJobId ? null : current));
      setAppliedSuccessToast(APPLIED_MARK_SUCCESS_MESSAGE);
      setFadingAppliedJobId(appliedJobId);
    } catch (error) {
      setAppliedPromptError(
        error instanceof AppliedJobsRequestError
          ? error.message
          : "Something went wrong while saving this application.",
      );
    } finally {
      setIsMarkingApplied(false);
    }
  }, [
    clearPrompt,
    isAuthenticated,
    isMarkingApplied,
    navigate,
    promptJob,
    query,
    searchResponse,
    selectedCompanySlugs,
  ]);

  const handleAppliedResultFadeEnd = useCallback(
    (jobId: string) => {
      if (fadingAppliedJobId !== jobId) {
        return;
      }
      removeJobFromResults(jobId);
      setFadingAppliedJobId(null);
    },
    [fadingAppliedJobId, removeJobFromResults],
  );

  useEffect(() => {
    if (fadingAppliedJobId === null) {
      return;
    }

    const jobId = fadingAppliedJobId;
    const timer = window.setTimeout(() => {
      setFadingAppliedJobId((current) => {
        if (current !== jobId) {
          return current;
        }
        removeJobFromResults(jobId);
        return null;
      });
    }, 700);

    return () => {
      window.clearTimeout(timer);
    };
  }, [fadingAppliedJobId, removeJobFromResults]);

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
        errorMessage={savedSearchesPanelErrorMessage ?? savedSearchesLoadError}
        successMessage={savedSearchesSuccessMessage}
        deletingId={deletingSavedSearchId}
        checkingId={checkingSavedSearchId}
        editingId={editingSavedSearchId}
        savingId={savingSavedSearchId}
        editErrorMessage={editSavedSearchErrorMessage}
        activeQuery={query}
        activeCompanySlugs={selectedCompanySlugs}
        activeManualCheckSavedSearchId={manualCheckSavedSearchId}
        manualCheckNewMatchCount={manualCheckNewMatchCount}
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

        {!isLoading &&
        !isCheckingSavedSearch &&
        hasSearched &&
        !errorMessage &&
        shouldShowSearchQueryIntent(searchResponse?.meta.queryIntent) ? (
          <SearchQueryIntentPanel queryIntent={searchResponse.meta.queryIntent} />
        ) : null}
      </section>

      {!isLoading &&
      !isCheckingSavedSearch &&
      !errorMessage &&
      resultCount > 0 &&
      searchResponse ? (
        <section className="search-results">
          <h2 className="search-results__heading visually-hidden">Search results</h2>
          <ul className="search-results__list">
            {searchResponse.results.map((result, index) => {
              const matchCategory = resolveMatchCategory(result);
              const previousCategory =
                index > 0
                  ? resolveMatchCategory(searchResponse.results[index - 1]!)
                  : null;
              const sectionHeading = shouldShowSearchResultSectionHeading(
                matchCategory,
                previousCategory,
                searchResponse.meta.matchGrouping,
              )
                ? getSearchResultSectionHeading(
                    matchCategory,
                    searchResponse.meta.matchGrouping,
                  )
                : null;

              const isFadingApplied = fadingAppliedJobId === result.job.id;

              return (
                <li
                  key={result.job.id}
                  className={[
                    "search-results__item",
                    isFadingApplied ? "search-results__item--fading-applied" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  data-job-id={result.job.id}
                  onAnimationEnd={
                    isFadingApplied
                      ? (event) => {
                          if (event.target !== event.currentTarget) {
                            return;
                          }
                          handleAppliedResultFadeEnd(result.job.id);
                        }
                      : undefined
                  }
                >
                  {sectionHeading ? (
                    <div
                      className={[
                        "search-results__section-heading",
                        "search-results__section-heading--divider",
                        index === 0 ? "search-results__section-heading--first" : "",
                        `search-results__section-heading--${matchCategory.replaceAll("_", "-")}`,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <h3 className="search-results__section-title">{sectionHeading.title}</h3>
                      {sectionHeading.detail ? (
                        <p className="search-results__section-detail">{sectionHeading.detail}</p>
                      ) : null}
                    </div>
                  ) : null}
                  <SearchResultCard
                    result={result}
                    isNewMatch={newMatchJobIds?.has(result.job.id) ?? false}
                    onViewDetails={handleViewDetails}
                    onViewJobPosting={handleViewJobPosting}
                  />
                </li>
              );
            })}
          </ul>
          {searchResponse.meta.hasMore ? (
            <button
              className="search-form__button search-form__button--secondary search-results__load-more"
              type="button"
              onClick={() => {
                void handleLoadMore();
              }}
              disabled={isLoadingMore || isLoading || isCheckingSavedSearch}
            >
              {isLoadingMore ? "Loading more…" : "Load more"}
            </button>
          ) : null}
        </section>
      ) : null}

      <JobDetailDrawer
        result={selectedResult}
        onClose={handleCloseJobDetails}
        onViewJobPosting={handleViewJobPosting}
      />

      {promptJob ? (
        <AppliedPromptDialog
          job={promptJob}
          isSubmitting={isMarkingApplied}
          errorMessage={appliedPromptError}
          onYes={() => {
            void handleAppliedPromptYes();
          }}
          onNo={handleAppliedPromptNo}
        />
      ) : null}

      {appliedSuccessToast ? (
        <SuccessToast
          message={appliedSuccessToast}
          onDismiss={() => {
            setAppliedSuccessToast(null);
          }}
        />
      ) : null}
    </main>
  );
}
