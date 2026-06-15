import type { AtsProvider } from "../types/source-discovery.js";
import type {
  RecentBulkConvertedSource,
  RecentBulkConvertFailure,
} from "../types/source-discovery.js";

export const CONVERTED_SOURCES_HEADING = "Converted sources";
export const CONVERTED_SOURCES_HELPER =
  "These sources were converted in the most recent bulk action.";
export const FAILED_CONVERSIONS_HEADING = "Failed conversions";

const providerLabels: Record<AtsProvider, string> = {
  greenhouse: "Greenhouse",
  lever: "Lever",
  ashby: "Ashby",
};

export function formatBulkConvertProviderLabel(provider: AtsProvider): string {
  return providerLabels[provider];
}

export function formatBulkConvertOutcomeLabel(outcome: "created" | "reused"): string {
  return outcome;
}

export function formatRecentConvertedSourceReceipt(source: RecentBulkConvertedSource): string {
  return `${source.companyName} · ${formatBulkConvertProviderLabel(source.provider)} · ${formatBulkConvertOutcomeLabel(source.outcome)}`;
}

export function formatRecentConvertedSourceReference(source: RecentBulkConvertedSource): string {
  return source.sourceUrl.trim().length > 0 ? source.sourceUrl : source.externalId;
}

export function formatRecentFailedConversionReceipt(failure: RecentBulkConvertFailure): string {
  const companyLabel = failure.companyName?.trim() || failure.externalId || "Unknown company";
  const providerLabel =
    failure.provider !== null ? formatBulkConvertProviderLabel(failure.provider) : "Unknown provider";

  return `${companyLabel} · ${providerLabel}`;
}
