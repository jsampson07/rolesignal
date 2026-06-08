import { normalizeCompanySlugList } from "../search/normalizeCompanySlugList.js";
import { savedSearchRepository } from "../repositories/saved-search.repository.js";
import type {
  CreateSavedSearchInput,
  RunSavedSearchResponse,
  SavedSearchResponse,
  UpdateSavedSearchInput,
} from "../types/saved-search.types.js";
import { SavedSearchError } from "./saved-search.errors.js";
import { searchService } from "./search.service.js";

const NAME_MAX_LENGTH = 120;
const QUERY_MAX_LENGTH = 500;
const COMPANY_SLUGS_MAX_LENGTH = 50;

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

async function getSavedSearchOrThrow(id: string): Promise<SavedSearchResponse> {
  const savedSearch = await savedSearchRepository.findById(id);
  if (savedSearch === null) {
    throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
  }

  return toSavedSearchResponse(savedSearch);
}

export const savedSearchService = {
  async listSavedSearches(): Promise<SavedSearchResponse[]> {
    const savedSearches = await savedSearchRepository.findAll();
    return savedSearches.map(toSavedSearchResponse);
  },

  async getSavedSearch(id: string): Promise<SavedSearchResponse> {
    return getSavedSearchOrThrow(id);
  },

  async createSavedSearch(input: CreateSavedSearchInput): Promise<SavedSearchResponse> {
    const query = validateQuery(input.query);
    const name = resolveName(input.name);
    validateName(name);
    const companySlugs = resolveCompanySlugs(input.companySlugs);

    const created = await savedSearchRepository.create({
      name,
      query,
      companySlugs,
    });

    return toSavedSearchResponse(created);
  },

  async updateSavedSearch(
    id: string,
    input: UpdateSavedSearchInput,
  ): Promise<SavedSearchResponse> {
    const existing = await savedSearchRepository.findById(id);
    if (existing === null) {
      throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
    }

    const updateData: {
      name?: string | null;
      query?: string;
      companySlugs?: string[];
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

    const updated = await savedSearchRepository.update(id, updateData);
    return toSavedSearchResponse(updated);
  },

  async deleteSavedSearch(id: string): Promise<void> {
    const existing = await savedSearchRepository.findById(id);
    if (existing === null) {
      throw new SavedSearchError("NOT_FOUND", `Saved search "${id}" was not found`);
    }

    await savedSearchRepository.delete(id);
  },

  async runSavedSearch(id: string): Promise<RunSavedSearchResponse> {
    const savedSearch = await getSavedSearchOrThrow(id);
    const search = await searchService.search(savedSearch.query, {
      companySlugs: savedSearch.companySlugs,
    });

    return { savedSearch, search };
  },
};
