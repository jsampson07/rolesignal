import { FormEvent, useState } from "react";

import { SearchRequestError, searchJobs } from "./api/search.js";
import { SearchResultCard } from "./components/SearchResultCard.js";
import type { SearchResponse } from "./types/search.js";

const App = () => {
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const [searchResponse, setSearchResponse] = useState<SearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setIsLoading(true);
    setErrorMessage(null);
    setSearchResponse(null);
    setSubmittedQuery(null);

    try {
      const response = await searchJobs(query);
      setSearchResponse(response);
      setSubmittedQuery(response.query);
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

  const hasSearched = submittedQuery !== null;
  const results = searchResponse?.results ?? [];

  return (
    <main className="app">
      <header className="app__header">
        <h1>RoleSignal</h1>
        <p className="app__subtitle">
          Search seeded roles with explainable matching against your target query.
        </p>
      </header>

      <form className="search-form" onSubmit={handleSubmit}>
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

        {!isLoading && hasSearched && !errorMessage && results.length === 0 ? (
          <p className="search-status__message">
            No results for &ldquo;{submittedQuery}&rdquo;.
          </p>
        ) : null}
      </section>

      {!isLoading && !errorMessage && results.length > 0 ? (
        <section className="search-results">
          <h2 className="search-results__heading">
            {results.length} result{results.length === 1 ? "" : "s"} for &ldquo;
            {submittedQuery}&rdquo;
          </h2>
          <ul className="search-results__list">
            {results.map((result) => (
              <li key={result.job.id}>
                <SearchResultCard result={result} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
};

export default App;
