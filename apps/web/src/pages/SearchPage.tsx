import { FormEvent, useEffect, useRef, useState } from "react";

import { CompaniesRequestError, fetchCompanies } from "../api/companies.js";
import { SearchRequestError, searchJobs } from "../api/search.js";
import { CompanySelector } from "../components/CompanySelector.js";
import { JobDetailDrawer } from "../components/JobDetailDrawer.js";
import { SearchResultCard } from "../components/SearchResultCard.js";
import type { CompanyResponse, SearchResponse, SearchResultItem } from "../types/search.js";

function formatCompanyList(names: string[]): string {
  if (names.length === 0) {
    return "all companies";
  }

  if (names.length === 1) {
    return names[0]!;
  }

  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }

  return `${names.slice(0, -1).join(", ")}, and ${names.at(-1)}`;
}

function companyNamesForSlugs(slugs: string[], companies: CompanyResponse[]): string[] {
  return slugs.map((slug) => companies.find((company) => company.slug === slug)?.name ?? slug);
}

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
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);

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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setIsLoading(true);
    setErrorMessage(null);
    setSearchResponse(null);
    setSelectedResult(null);

    try {
      const response = await searchJobs(query, selectedCompanySlugs);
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
  };

  const hasSearched = searchResponse !== null;
  const resultCount = searchResponse?.meta.resultCount ?? 0;
  const companyScope = formatCompanyList(
    companyNamesForSlugs(searchResponse?.companySlugs ?? [], companies),
  );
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
        </div>
      </form>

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
