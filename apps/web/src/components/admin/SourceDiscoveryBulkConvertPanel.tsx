import type {
  BulkConvertDiscoveryRowResult,
  BulkConvertDiscoveriesSummary,
  DiscoveredCompanySourceResponse,
  RecentBulkConvertFeedback,
} from "../../types/source-discovery.js";
import {
  CONVERTED_SOURCES_HEADING,
  CONVERTED_SOURCES_HELPER,
  FAILED_CONVERSIONS_HEADING,
  formatRecentConvertedSourceReceipt,
  formatRecentConvertedSourceReference,
  formatRecentFailedConversionReceipt,
} from "../../utils/bulkConvertRecentFeedbackDisplay.js";
import { formatDiscoveryConfidence } from "../../utils/formatDiscoveryConfidence.js";
import {
  adminStatusBannerClassName,
  resolveOutcomeBannerVariant,
} from "../../utils/adminStatusBanner.js";
import { formatNewDiscoveredSourcesReadyMessage } from "../../admin/bulkConvertAdminState.js";
import {
  discoveryStatusClassName,
  formatDiscoveryStatusLabel,
} from "../../utils/discoveryStatusDisplay.js";

type SourceDiscoveryBulkConvertPanelProps = {
  discoveries: DiscoveredCompanySourceResponse[];
  selectedDiscoveryIds: string[];
  rowResults: Record<string, BulkConvertDiscoveryRowResult>;
  convertSummary: BulkConvertDiscoveriesSummary | null;
  recentBulkConvertFeedback: RecentBulkConvertFeedback | null;
  newlySurfacedDiscoveryIds: readonly string[];
  isLoading: boolean;
  isRefreshing: boolean;
  refreshTimedOut: boolean;
  isConverting: boolean;
  errorMessage: string | null;
  convertRequestErrorMessage: string | null;
  onRefresh: () => void;
  onToggleDiscovery: (discoveryId: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onConvertSelected: () => void;
};

function formatConvertSummary(summary: BulkConvertDiscoveriesSummary): string {
  const parts: string[] = [];
  parts.push(`${summary.succeeded} succeeded`);
  if (summary.created > 0) {
    parts.push(`${summary.created} created`);
  }
  if (summary.reused > 0) {
    parts.push(`${summary.reused} reused`);
  }
  if (summary.failed > 0) {
    parts.push(`${summary.failed} failed`);
  }
  return parts.join(", ");
}

function formatRowResult(result: BulkConvertDiscoveryRowResult | undefined): string {
  if (result === undefined) {
    return "—";
  }

  if (result.status === "succeeded") {
    return result.outcome === "created" ? "Created" : "Reused";
  }

  return result.error;
}

function rowResultClassName(result: BulkConvertDiscoveryRowResult | undefined): string {
  if (result === undefined) {
    return "admin-discovery-no-actions";
  }

  if (result.status === "succeeded") {
    return "admin-panel__message--success";
  }

  return "admin-panel__message--error";
}

export function SourceDiscoveryBulkConvertPanel({
  discoveries,
  selectedDiscoveryIds,
  rowResults,
  convertSummary,
  recentBulkConvertFeedback,
  newlySurfacedDiscoveryIds,
  isLoading,
  isRefreshing,
  refreshTimedOut,
  isConverting,
  errorMessage,
  convertRequestErrorMessage,
  onRefresh,
  onToggleDiscovery,
  onSelectAll,
  onClearSelection,
  onConvertSelected,
}: SourceDiscoveryBulkConvertPanelProps) {
  const selectedCount = selectedDiscoveryIds.length;
  const isBusy = isConverting;
  const isRefreshDisabled = isLoading || isRefreshing || isBusy;
  const isConvertDisabled = selectedCount === 0 || isBusy;
  const recentSucceeded = recentBulkConvertFeedback?.succeeded ?? [];
  const recentFailed = recentBulkConvertFeedback?.failed ?? [];
  const newlySurfacedDiscoveryIdSet = new Set(newlySurfacedDiscoveryIds);

  return (
    <section className="admin-panel admin-panel--wide">
      <div className="admin-panel__header-row">
        <div>
          <h2 className="admin-panel__title">Bulk convert discovered sources</h2>
          <p className="admin-discovery-readiness">
            Convert pending or failed discovered ATS candidates into verified company sources across
            all companies. This creates or reuses verified sources but does not ingest jobs yet.
          </p>
        </div>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={isRefreshDisabled}
          onClick={onRefresh}
        >
          {isRefreshing ? "Refreshing…" : "Refresh list"}
        </button>
      </div>

      <div className="admin-batch-discovery-selection__actions">
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={isBusy || discoveries.length === 0}
          onClick={onSelectAll}
        >
          Select all actionable
        </button>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={isBusy || selectedCount === 0}
          onClick={onClearSelection}
        >
          Clear selection
        </button>
        <button
          type="button"
          className="admin-button"
          disabled={isConvertDisabled}
          onClick={onConvertSelected}
        >
          {isConverting ? "Converting…" : `Convert selected (${selectedCount})`}
        </button>
      </div>

      {newlySurfacedDiscoveryIds.length > 0 ? (
        <p className={adminStatusBannerClassName("info")} role="status">
          {formatNewDiscoveredSourcesReadyMessage(newlySurfacedDiscoveryIds.length)}
        </p>
      ) : null}

      {refreshTimedOut ? (
        <p className={adminStatusBannerClassName("warning")} role="status">
          Batch discovery finished, but actionable discoveries may still be updating. Try Refresh
          list if expected sources are missing.
        </p>
      ) : null}

      {convertRequestErrorMessage ? (
        <p className={adminStatusBannerClassName("error")} role="alert">
          {convertRequestErrorMessage}
        </p>
      ) : null}

      {convertSummary !== null ? (
        <p
          className={adminStatusBannerClassName(
            resolveOutcomeBannerVariant(convertSummary.succeeded, convertSummary.failed),
          )}
          role="status"
        >
          Bulk conversion complete: {formatConvertSummary(convertSummary)}.
        </p>
      ) : null}

      {recentSucceeded.length > 0 ? (
        <div className="admin-bulk-convert-results">
          <div className="admin-bulk-convert-results__header">
            <h3 className="admin-bulk-convert-results__title">{CONVERTED_SOURCES_HEADING}</h3>
            <p className="admin-panel__hint">{CONVERTED_SOURCES_HELPER}</p>
          </div>
          <ul className="admin-bulk-convert-results__list">
            {recentSucceeded.map((source) => (
              <li key={source.discoveryId} className="admin-bulk-convert-results__item">
                <p className="admin-bulk-convert-results__receipt">
                  {formatRecentConvertedSourceReceipt(source)}
                </p>
                <p className="admin-bulk-convert-results__reference">
                  <a
                    href={source.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {formatRecentConvertedSourceReference(source)}
                  </a>
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {recentFailed.length > 0 ? (
        <div className="admin-bulk-convert-results admin-bulk-convert-results--failed">
          <h3 className="admin-bulk-convert-results__title">{FAILED_CONVERSIONS_HEADING}</h3>
          <ul className="admin-bulk-convert-results__list">
            {recentFailed.map((failure) => (
              <li key={failure.discoveryId} className="admin-bulk-convert-results__item">
                <p className="admin-bulk-convert-results__receipt">
                  {formatRecentFailedConversionReceipt(failure)}
                </p>
                <p className="admin-bulk-convert-results__reference admin-panel__message--error">
                  {failure.error}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {errorMessage ? (
        <p className={adminStatusBannerClassName("error")} role="alert">
          {errorMessage}
        </p>
      ) : null}

      {isLoading ? (
        <p className={adminStatusBannerClassName("info")}>Loading actionable discoveries…</p>
      ) : null}

      {!isLoading && !errorMessage && discoveries.length === 0 ? (
        <p className={adminStatusBannerClassName("info")}>No pending or failed discoveries to convert.</p>
      ) : null}

      {!isLoading && !errorMessage && discoveries.length > 0 ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Select</th>
                <th scope="col">Company</th>
                <th scope="col">Provider</th>
                <th scope="col">External ID</th>
                <th scope="col">Source URL</th>
                <th scope="col">Status</th>
                <th scope="col">Confidence</th>
                <th scope="col">Error</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {discoveries.map((discovery) => {
                const checked = selectedDiscoveryIds.includes(discovery.id);
                const rowResult = rowResults[discovery.id];
                const isNewDiscovery = newlySurfacedDiscoveryIdSet.has(discovery.id);

                return (
                  <tr key={discovery.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isBusy}
                        aria-label={`Select ${discovery.companyName ?? discovery.externalId}`}
                        onChange={() => onToggleDiscovery(discovery.id)}
                      />
                    </td>
                    <td>
                      {discovery.companyName ?? "—"}
                      {isNewDiscovery ? (
                        <span className="admin-source-badge--new">New</span>
                      ) : null}
                    </td>
                    <td>{discovery.provider}</td>
                    <td>{discovery.externalId}</td>
                    <td>
                      <a href={discovery.sourceUrl} target="_blank" rel="noopener noreferrer">
                        {discovery.sourceUrl}
                      </a>
                    </td>
                    <td>
                      <span className={discoveryStatusClassName(discovery.status)}>
                        {formatDiscoveryStatusLabel(discovery.status)}
                      </span>
                    </td>
                    <td>{formatDiscoveryConfidence(discovery.confidence)}</td>
                    <td>{discovery.errorMessage ?? "—"}</td>
                    <td className={rowResultClassName(rowResult)}>{formatRowResult(rowResult)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
