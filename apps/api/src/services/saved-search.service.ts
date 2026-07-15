import { normalizeCompanySlugList } from "../search/normalizeCompanySlugList.js";
import { savedSearchRunRepository } from "../repositories/saved-search-run.repository.js";
import { savedSearchRepository } from "../repositories/saved-search.repository.js";
import type {
  AcknowledgeSavedSearchAlertsResponse,
  ViewSavedSearchNewMatchesResponse,
  CreateSavedSearchInput,
  CreateSavedSearchRunResponse,
  GetSavedSearchRunResponse,
  ListSavedSearchRunsResponse,
  RunSavedSearchResponse,
  SavedSearchCheckStatusResponse,
  SavedSearchListItemResponse,
  SavedSearchMatchResponse,
  SavedSearchResponse,
  SavedSearchRunResponse,
  UpdateSavedSearchInput,
} from "../types/saved-search.types.js";
import type { SearchResponse } from "../search/search.types.js";
import { SavedSearchError } from "./saved-search.errors.js";
import {
  buildSavedSearchCheckStatus,
  savedSearchCriteriaMatch,
  type LatestRunForCheckStatus,
} from "./saved-search-check-status.js";
import { DEFAULT_SEARCH_LIMIT } from "../search/parseSearchPagination.js";
import { paginateSearchResponse, searchService } from "./search.service.js";

const NAME_MAX_LENGTH = 120;
const QUERY_MAX_LENGTH = 500;
const COMPANY_SLUGS_MAX_LENGTH = 50;

type SavedSearchRecord = {
  id: string;
  name: string | null;
  query: string;
  companySlugs: string[];
  lastAcknowledgedRunId: string | null;
  lastViewedNewMatchesRunId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function toSavedSearchResponse(savedSearch: {
  id: string;
  name: string | null;
  query: string;
  companySlugs: string[];
  createdAt: Date;
  updatedAt: Date;
}): SavedSearchResponse {
  return {
    id: savedSearch.id,
    name: savedSearch.name,
    query: savedSearch.query,
    companySlugs: savedSearch.companySlugs,
    createdAt: savedSearch.createdAt,
    updatedAt: savedSearch.updatedAt,
  };
}

function toLatestRunForCheckStatus(
  run: LatestRunForCheckStatus | undefined,
): LatestRunForCheckStatus | null {
  return run ?? null;
}

function buildSavedSearchListItem(
  savedSearch: SavedSearchRecord,
  latestRun: LatestRunForCheckStatus | null,
): SavedSearchListItemResponse {
  return {
    ...toSavedSearchResponse(savedSearch),
    checkStatus: buildSavedSearchCheckStatus(savedSearch, latestRun),
  };
}

function resolveName(name: string | null | undefined): string | null {
  if (name === undefined || name === null) {
    return null;
  }

  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateName(name: string | null): void {
  if (name !== null && name.length > NAME_MAX_LENGTH) {
    throw new SavedSearchError(
      "INVALID_INPUT",
      `Saved search name must be at most ${NAME_MAX_LENGTH} characters`,
    );
  }
}

function validateQuery(query: string): string {
  const trimmed = query.trim();
  if (trimmed.length === 0) {
    throw new SavedSearchError("INVALID_INPUT", "Saved search query is required");
  }

  if (trimmed.length > QUERY_MAX_LENGTH) {
    throw new SavedSearchError(
      "INVALID_INPUT",
      `Saved search query must be at most ${QUERY_MAX_LENGTH} characters`,
    );
  }

  return trimmed;
}

function resolveCompanySlugs(companySlugs: string[] | undefined): string[] {
  if (companySlugs === undefined) {
    return [];
  }

  if (companySlugs.length > COMPANY_SLUGS_MAX_LENGTH) {
    throw new SavedSearchError(
      "INVALID_INPUT",
      `Saved search may include at most ${COMPANY_SLUGS_MAX_LENGTH} company slugs`,
    );
  }

  try {
    return normalizeCompanySlugList(companySlugs);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Invalid company slug format";
    throw new SavedSearchError("INVALID_INPUT", message);
  }
}

async function getSavedSearchRecordOrThrow(
  id: string,
  userId: string,
): Promise<SavedSearchRecord> {
  const savedSearch = await savedSearchRepository.findByIdForUser(id, userId);
  if (savedSearch === null) {
    throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
  }

  return savedSearch;
}

async function getSavedSearchOrThrow(
  id: string,
  userId: string,
): Promise<SavedSearchResponse> {
  return toSavedSearchResponse(await getSavedSearchRecordOrThrow(id, userId));
}

async function executeSavedSearchQuery(
  savedSearch: SavedSearchResponse,
  userId: string | null | undefined,
): Promise<SearchResponse> {
  return searchService.search(savedSearch.query, {
    companySlugs:
      savedSearch.companySlugs.length > 0 ? savedSearch.companySlugs : undefined,
    pagination: { mode: "all" },
    ...(userId ? { userId } : {}),
  });
}

function toFirstPageSearchResponse(fullSearch: SearchResponse): SearchResponse {
  return paginateSearchResponse(fullSearch, {
    limit: DEFAULT_SEARCH_LIMIT,
    offset: 0,
  });
}

function toSavedSearchRunResponse(run: {
  id: string;
  savedSearchId: string;
  query: string;
  companySlugs: string[];
  status: string;
  startedAt: Date;
  finishedAt: Date | null;
  matchCount: number;
  newMatchCount: number;
}): SavedSearchRunResponse {
  return {
    id: run.id,
    savedSearchId: run.savedSearchId,
    query: run.query,
    companySlugs: run.companySlugs,
    status: run.status,
    startedAt: run.startedAt,
    finishedAt: run.finishedAt,
    matchCount: run.matchCount,
    newMatchCount: run.newMatchCount,
  };
}

function toSavedSearchMatchResponse(match: {
  jobId: string;
  rank: number;
  score: number;
  isNewMatch: boolean;
  matchedSignals: unknown;
  penalties: unknown;
}): SavedSearchMatchResponse {
  return {
    jobId: match.jobId,
    rank: match.rank,
    score: match.score,
    isNewMatch: match.isNewMatch,
    matchedSignals: match.matchedSignals as string[],
    penalties: match.penalties as string[],
  };
}

async function runPersistentSavedSearchCheck(
  savedSearchId: string,
): Promise<CreateSavedSearchRunResponse> {
  const record = await savedSearchRepository.findByIdForScheduledCheck(savedSearchId);
  if (record === null) {
    throw new SavedSearchError(
      "NOT_FOUND",
      `Saved search "${savedSearchId}" was not found`,
    );
  }

  const savedSearch = toSavedSearchResponse(record);
  const criteria = {
    query: savedSearch.query,
    companySlugs: savedSearch.companySlugs,
  };
  const fullSearch = await executeSavedSearchQuery(savedSearch, record.userId);
  const previouslyMatchedJobIds = new Set(
    await savedSearchRunRepository.findPreviouslyMatchedJobIds(savedSearchId, criteria),
  );

  const matches = fullSearch.results.map((result, index) => ({
    jobId: result.job.id,
    rank: index + 1,
    score: result.score,
    isNewMatch: !previouslyMatchedJobIds.has(result.job.id),
    matchedSignals: result.matchedSignals,
    penalties: result.penalties,
  }));

  const run = await savedSearchRunRepository.createSuccessfulRunWithMatches({
    savedSearchId,
    criteria,
    matches,
  });

  const matchResponses = run.matches.map(toSavedSearchMatchResponse);

  return {
    savedSearch,
    run: toSavedSearchRunResponse(run),
    search: toFirstPageSearchResponse(fullSearch),
    matches: matchResponses,
    newMatchJobIds: matchResponses
      .filter((match) => match.isNewMatch)
      .map((match) => match.jobId),
  };
}

function buildCheckStatusForSavedSearch(
  savedSearch: SavedSearchRecord,
  latestRun: LatestRunForCheckStatus | null,
): SavedSearchCheckStatusResponse {
  return buildSavedSearchCheckStatus(savedSearch, latestRun);
}

export const savedSearchService = {
  async listSavedSearches(userId: string): Promise<SavedSearchListItemResponse[]> {
    const savedSearches = await savedSearchRepository.findAllByUserIdWithLatestRun(userId);

    return savedSearches.map((savedSearch) =>
      buildSavedSearchListItem(
        savedSearch,
        toLatestRunForCheckStatus(savedSearch.runs[0]),
      ),
    );
  },

  async getSavedSearch(id: string, userId: string): Promise<SavedSearchResponse> {
    return getSavedSearchOrThrow(id, userId);
  },

  async createSavedSearch(
    userId: string,
    input: CreateSavedSearchInput,
  ): Promise<SavedSearchResponse> {
    const query = validateQuery(input.query);
    const name = resolveName(input.name);
    validateName(name);
    const companySlugs = resolveCompanySlugs(input.companySlugs);

    const created = await savedSearchRepository.create({
      userId,
      name,
      query,
      companySlugs,
    });

    return toSavedSearchResponse(created);
  },

  async updateSavedSearch(
    id: string,
    userId: string,
    input: UpdateSavedSearchInput,
  ): Promise<SavedSearchResponse> {
    const existing = await savedSearchRepository.findByIdForUser(id, userId);
    if (existing === null) {
      throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
    }

    const updateData: {
      name?: string | null;
      query?: string;
      companySlugs?: string[];
      lastAcknowledgedRunId?: string | null;
      lastViewedNewMatchesRunId?: string | null;
    } = {};

    if ("name" in input) {
      const name = resolveName(input.name);
      validateName(name);
      updateData.name = name;
    }

    if (input.query !== undefined) {
      updateData.query = validateQuery(input.query);
    }

    if (input.companySlugs !== undefined) {
      updateData.companySlugs = resolveCompanySlugs(input.companySlugs);
    }

    if (Object.keys(updateData).length === 0) {
      throw new SavedSearchError(
        "INVALID_INPUT",
        "At least one of name, query, or companySlugs must be provided",
      );
    }

    const criteriaChanged =
      updateData.query !== undefined || updateData.companySlugs !== undefined;
    if (criteriaChanged) {
      updateData.lastAcknowledgedRunId = null;
      updateData.lastViewedNewMatchesRunId = null;
    }

    const updated = await savedSearchRepository.update(id, updateData);
    return toSavedSearchResponse(updated);
  },

  async deleteSavedSearch(id: string, userId: string): Promise<void> {
    const existing = await savedSearchRepository.findByIdForUser(id, userId);
    if (existing === null) {
      throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
    }

    await savedSearchRepository.delete(id);
  },

  async runSavedSearch(id: string, userId: string): Promise<RunSavedSearchResponse> {
    const savedSearch = await getSavedSearchOrThrow(id, userId);
    const fullSearch = await executeSavedSearchQuery(savedSearch, userId);

    return { savedSearch, search: toFirstPageSearchResponse(fullSearch) };
  },

  async runPersistentSavedSearchCheck(
    savedSearchId: string,
  ): Promise<CreateSavedSearchRunResponse> {
    return runPersistentSavedSearchCheck(savedSearchId);
  },

  async createSavedSearchRun(
    id: string,
    userId: string,
  ): Promise<CreateSavedSearchRunResponse> {
    await getSavedSearchOrThrow(id, userId);
    const result = await runPersistentSavedSearchCheck(id);
    await savedSearchRepository.setManualCheckAlertState(id, result.run.id);
    return result;
  },

  async viewSavedSearchNewMatches(
    id: string,
    userId: string,
  ): Promise<ViewSavedSearchNewMatchesResponse> {
    const record = await savedSearchRepository.findByIdForUserWithLatestRun(id, userId);
    if (record === null) {
      throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
    }

    const latestRun = toLatestRunForCheckStatus(record.runs[0]);
    if (
      latestRun !== null &&
      latestRun.status === "success" &&
      savedSearchCriteriaMatch(record, latestRun)
    ) {
      await savedSearchRepository.setLastViewedNewMatchesRunId(id, latestRun.id);
      record.lastViewedNewMatchesRunId = latestRun.id;
    }

    return {
      checkStatus: buildCheckStatusForSavedSearch(record, latestRun),
    };
  },

  async acknowledgeSavedSearchAlerts(
    id: string,
    userId: string,
  ): Promise<AcknowledgeSavedSearchAlertsResponse> {
    const record = await savedSearchRepository.findByIdForUserWithLatestRun(id, userId);
    if (record === null) {
      throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
    }

    const latestRun = toLatestRunForCheckStatus(record.runs[0]);
    if (
      latestRun !== null &&
      latestRun.status === "success" &&
      savedSearchCriteriaMatch(record, latestRun)
    ) {
      await savedSearchRepository.setLastAcknowledgedRunId(id, latestRun.id);
      record.lastAcknowledgedRunId = latestRun.id;
    }

    return {
      checkStatus: buildCheckStatusForSavedSearch(record, latestRun),
    };
  },

  async listSavedSearchRuns(
    id: string,
    userId: string,
  ): Promise<ListSavedSearchRunsResponse> {
    const savedSearch = await getSavedSearchOrThrow(id, userId);
    const runs = await savedSearchRunRepository.findBySavedSearchId(id);

    return {
      savedSearch,
      runs: runs.map(toSavedSearchRunResponse),
    };
  },

  async getSavedSearchRun(
    id: string,
    userId: string,
    runId: string,
  ): Promise<GetSavedSearchRunResponse> {
    const savedSearch = await getSavedSearchOrThrow(id, userId);
    const run = await savedSearchRunRepository.findByIdWithMatches(runId);

    if (run === null || run.savedSearchId !== id) {
      throw new SavedSearchError("NOT_FOUND", `Saved search run "${runId}" was not found`);
    }

    return {
      savedSearch,
      run: toSavedSearchRunResponse(run),
      matches: run.matches.map(toSavedSearchMatchResponse),
    };
  },
};
