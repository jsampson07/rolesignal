import type {
  BulkConvertDiscoveryRowResult,
  BulkConvertDiscoveriesSummary,
  ConvertCompanySourceResult,
  DiscoveredCompanySourceResponse,
  RecentBulkConvertFailure,
  RecentBulkConvertedSource,
  RecentBulkConvertFeedback,
} from "../types/source-discovery.js";

export type BulkConvertFeedbackState = {
  summary: BulkConvertDiscoveriesSummary | null;
  rowResults: Record<string, BulkConvertDiscoveryRowResult>;
  requestErrorMessage: string | null;
  recentBulkConvertFeedback: RecentBulkConvertFeedback | null;
};

export function createEmptyBulkConvertFeedback(): BulkConvertFeedbackState {
  return {
    summary: null,
    rowResults: {},
    requestErrorMessage: null,
    recentBulkConvertFeedback: null,
  };
}

function resolveCompanyName(
  discovery: DiscoveredCompanySourceResponse,
  companySource: ConvertCompanySourceResult,
): string {
  const discoveryName = discovery.companyName?.trim();
  if (discoveryName !== undefined && discoveryName.length > 0) {
    return discoveryName;
  }

  const displayName = companySource.displayName?.trim();
  if (displayName !== undefined && displayName.length > 0) {
    return displayName;
  }

  return companySource.externalId;
}

export function buildRecentBulkConvertFeedback(
  results: BulkConvertDiscoveryRowResult[],
): RecentBulkConvertFeedback {
  const succeeded: RecentBulkConvertedSource[] = [];
  const failed: RecentBulkConvertFailure[] = [];

  for (const result of results) {
    if (result.status === "succeeded") {
      succeeded.push({
        discoveryId: result.discoveryId,
        companyId: result.companySource.companyId,
        companyName: resolveCompanyName(result.discovery, result.companySource),
        provider: result.companySource.provider,
        externalId: result.companySource.externalId,
        sourceUrl: result.discovery.sourceUrl,
        outcome: result.outcome,
        companySourceId: result.companySource.id,
      });
      continue;
    }

    failed.push({
      discoveryId: result.discoveryId,
      companyName: result.discovery?.companyName ?? null,
      provider: result.discovery?.provider ?? null,
      externalId: result.discovery?.externalId ?? null,
      sourceUrl: result.discovery?.sourceUrl ?? null,
      error: result.error,
    });
  }

  return { succeeded, failed };
}

export function extractRecentlyConvertedSourceIds(
  results: BulkConvertDiscoveryRowResult[],
): string[] {
  const sourceIds: string[] = [];

  for (const result of results) {
    if (result.status === "succeeded") {
      sourceIds.push(result.companySource.id);
    }
  }

  return sourceIds;
}

export function extractRecentlyConvertedSourceIdsFromFeedback(
  feedback: RecentBulkConvertFeedback | null,
): string[] {
  if (feedback === null) {
    return [];
  }

  return feedback.succeeded.map((source) => source.companySourceId);
}

export function deriveNewlySurfacedDiscoveryIds(
  beforeDiscoveryIds: readonly string[],
  afterDiscoveryIds: readonly string[],
): string[] {
  const beforeIdSet = new Set(beforeDiscoveryIds);
  return afterDiscoveryIds.filter((discoveryId) => !beforeIdSet.has(discoveryId));
}

export function reconcileNewlySurfacedDiscoveryIds(
  newlySurfacedDiscoveryIds: readonly string[],
  actionableDiscoveryIds: readonly string[],
): string[] {
  const actionableIdSet = new Set(actionableDiscoveryIds);
  return newlySurfacedDiscoveryIds.filter((discoveryId) => actionableIdSet.has(discoveryId));
}

export function formatNewDiscoveredSourcesReadyMessage(newDiscoveryCount: number): string {
  if (newDiscoveryCount === 1) {
    return "1 new discovered source is ready to convert.";
  }

  return `${newDiscoveryCount} new discovered sources are ready to convert.`;
}

export function reconcileBulkConvertState(
  selectedDiscoveryIds: string[],
  rowResults: Record<string, BulkConvertDiscoveryRowResult>,
  discoveries: DiscoveredCompanySourceResponse[],
): Pick<BulkConvertFeedbackState, "rowResults"> & { selectedDiscoveryIds: string[] } {
  const discoveryIds = new Set(discoveries.map((discovery) => discovery.id));

  return {
    selectedDiscoveryIds: selectedDiscoveryIds.filter((id) => discoveryIds.has(id)),
    rowResults: Object.fromEntries(
      Object.entries(rowResults).filter(([id]) => discoveryIds.has(id)),
    ),
  };
}
