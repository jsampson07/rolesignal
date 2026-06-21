import type {
  BatchIngestionRowResult,
  BatchIngestionSummary,
  IngestionSourceListItem,
  RecentBatchIngestionFeedback,
} from "../../types/ingestion.js";
import type { BatchIngestionHealthFilter } from "../../admin/batchIngestionAdminState.js";
import {
  FAILED_INGESTION_HEADING,
  formatBatchIngestionSummary,
  formatRecentFailedIngestionReceipt,
  formatRecentQueuedIngestionReceipt,
  QUEUED_INGESTION_HEADING,
  QUEUED_INGESTION_HELPER,
} from "../../utils/batchIngestionRecentFeedbackDisplay.js";
import { formatDateTime } from "../../utils/formatDateTime.js";
import {
  adminStatusBannerClassName,
  resolveOutcomeBannerVariant,
} from "../../utils/adminStatusBanner.js";
import {
  formatSourceHealthStatusLabel,
  sourceHealthListBadgeClassName,
} from "../../utils/sourceHealthDisplay.js";
import { ingestionRunStatusClassName } from "../../utils/ingestionRunStatus.js";

type SourceIngestionBatchPanelProps = {
  sources: IngestionSourceListItem[];
  totalSourceCount: number;
  healthFilter: BatchIngestionHealthFilter;
  healthFilterOptions: Array<{ value: BatchIngestionHealthFilter; label: string }>;
  selectedSourceIds: string[];
  selectedSourceCount: number;
  rowResults: Record<string, BatchIngestionRowResult>;
  batchSummary: BatchIngestionSummary | null;
  recentBatchIngestionFeedback: RecentBatchIngestionFeedback | null;
  recentlyConvertedSourceIds: readonly string[];
  isLoading: boolean;
  isRefreshing: boolean;
  isEnqueueing: boolean;
  isPollingQueuedSources: boolean;
  pollingQueuedSourceCount: number;
  pollTimedOut: boolean;
  errorMessage: string | null;
  enqueueRequestErrorMessage: string | null;
  onRefresh: () => void;
  onHealthFilterChange: (healthFilter: BatchIngestionHealthFilter) => void;
  onToggleSource: (companySourceId: string) => void;
  onSelectAllEnabled: () => void;
  onClearSelection: () => void;
  onEnqueueSelected: () => void;
};

function sourceLabel(source: IngestionSourceListItem): string {
  return source.displayName ?? source.externalId;
}

function formatRowResult(result: BatchIngestionRowResult | undefined): string {
  if (result === undefined) {
    return "—";
  }

  if (result.status === "queued") {
    return `Queued (job ${result.jobId})`;
  }

  return result.error;
}

function rowResultClassName(result: BatchIngestionRowResult | undefined): string {
  if (result === undefined) {
    return "admin-discovery-no-actions";
  }

  if (result.status === "queued") {
    return "admin-panel__message--success";
  }

  return "admin-panel__message--error";
}

export function SourceIngestionBatchPanel({
  sources,
  totalSourceCount,
  healthFilter,
  healthFilterOptions,
  selectedSourceIds,
  selectedSourceCount,
  rowResults,
  batchSummary,
  recentBatchIngestionFeedback,
  recentlyConvertedSourceIds,
  isLoading,
  isRefreshing,
  isEnqueueing,
  isPollingQueuedSources,
  pollingQueuedSourceCount,
  pollTimedOut,
  errorMessage,
  enqueueRequestErrorMessage,
  onRefresh,
  onHealthFilterChange,
  onToggleSource,
  onSelectAllEnabled,
  onClearSelection,
  onEnqueueSelected,
}: SourceIngestionBatchPanelProps) {
  const enabledSources = sources.filter((source) => source.enabled);
  const isBusy = isEnqueueing;
  const isRefreshDisabled = isLoading || isRefreshing || isBusy;
  const isEnqueueDisabled = selectedSourceCount === 0 || isBusy;
  const recentQueued = recentBatchIngestionFeedback?.queued ?? [];
  const recentFailed = recentBatchIngestionFeedback?.failed ?? [];
  const recentlyConvertedSourceIdSet = new Set(recentlyConvertedSourceIds);

  return (
    <section className="admin-panel admin-panel--wide">
      <div className="admin-panel__header-row">
        <div>
          <h2 className="admin-panel__title">Bulk enqueue ingestion</h2>
          <p className="admin-discovery-readiness">
            Queue worker jobs for verified company sources across all companies. Ingestion runs
            appear only after the worker starts processing each source.
          </p>
        </div>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={isRefreshDisabled}
          onClick={onRefresh}
        >
          {isRefreshing ? "Refreshing…" : "Refresh sources"}
        </button>
      </div>

      <div className="admin-batch-discovery-selection__actions admin-batch-ingestion-controls">
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={isBusy || enabledSources.length === 0}
          onClick={onSelectAllEnabled}
        >
          Select all enabled
        </button>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={isBusy || selectedSourceCount === 0}
          onClick={onClearSelection}
        >
          Clear selection
        </button>
        <button
          type="button"
          className="admin-button"
          disabled={isEnqueueDisabled}
          onClick={onEnqueueSelected}
        >
          {isEnqueueing ? "Enqueueing…" : `Run ingestion for selected (${selectedSourceCount})`}
        </button>
      </div>

      {!isLoading && totalSourceCount > 0 ? (
        <div className="admin-source-health-overview__filters admin-batch-ingestion-controls">
          <label className="admin-field">
            <span className="admin-field__label">Health status</span>
            <select
              className="admin-field__input"
              value={healthFilter}
              onChange={(event) =>
                onHealthFilterChange(event.target.value as BatchIngestionHealthFilter)
              }
            >
              {healthFilterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <span className="admin-source-health-overview__attention-hint">
            Showing {sources.length} of {totalSourceCount} sources
            {selectedSourceCount > 0 ? ` · ${selectedSourceCount} selected` : ""}
          </span>
        </div>
      ) : null}

      {enqueueRequestErrorMessage ? (
        <p
          className={adminStatusBannerClassName("error")}
          role="alert"
        >
          {enqueueRequestErrorMessage}
        </p>
      ) : null}

      {batchSummary !== null ? (
        <p
          className={adminStatusBannerClassName(
            resolveOutcomeBannerVariant(batchSummary.queued, batchSummary.failed),
          )}
          role="status"
        >
          Bulk enqueue complete: {formatBatchIngestionSummary(batchSummary)}. Ingestion runs will
          appear after the worker starts each queued source.
        </p>
      ) : null}

      {isPollingQueuedSources ? (
        <p className={adminStatusBannerClassName("info")} role="status">
          Auto-refreshing {pollingQueuedSourceCount} queued source
          {pollingQueuedSourceCount === 1 ? "" : "s"} until each ingestion run finishes.
        </p>
      ) : null}

      {pollTimedOut ? (
        <p className={adminStatusBannerClassName("warning")} role="status">
          Still waiting for worker updates. You can refresh sources manually.
        </p>
      ) : null}

      {recentQueued.length > 0 ? (
        <div className="admin-bulk-convert-results">
          <div className="admin-bulk-convert-results__header">
            <h3 className="admin-bulk-convert-results__title">{QUEUED_INGESTION_HEADING}</h3>
            <p className="admin-panel__hint">{QUEUED_INGESTION_HELPER}</p>
          </div>
          <ul className="admin-bulk-convert-results__list">
            {recentQueued.map((source) => (
              <li key={source.companySourceId} className="admin-bulk-convert-results__item">
                <p className="admin-bulk-convert-results__receipt">
                  {formatRecentQueuedIngestionReceipt(source)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {recentFailed.length > 0 ? (
        <div className="admin-bulk-convert-results admin-bulk-convert-results--failed">
          <h3 className="admin-bulk-convert-results__title">{FAILED_INGESTION_HEADING}</h3>
          <ul className="admin-bulk-convert-results__list">
            {recentFailed.map((failure) => (
              <li key={failure.companySourceId} className="admin-bulk-convert-results__item">
                <p className="admin-bulk-convert-results__receipt">
                  {formatRecentFailedIngestionReceipt(failure)}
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
        <p className={adminStatusBannerClassName("info")}>Loading verified sources…</p>
      ) : null}

      {!isLoading && !errorMessage && totalSourceCount === 0 ? (
        <p className={adminStatusBannerClassName("info")}>No verified company sources registered yet.</p>
      ) : null}

      {!isLoading && !errorMessage && totalSourceCount > 0 && sources.length === 0 ? (
        <p className={adminStatusBannerClassName("info")}>No sources match this health filter.</p>
      ) : null}

      {!isLoading && !errorMessage && sources.length > 0 ? (
        <div className="admin-table-wrap admin-table-wrap--scroll-y">
          <table className="admin-table admin-table--batch-ingestion">
            <thead>
              <tr>
                <th scope="col">Select</th>
                <th scope="col">Company</th>
                <th scope="col">Provider</th>
                <th scope="col">Source</th>
                <th scope="col">Enabled</th>
                <th scope="col">Health</th>
                <th scope="col">Last success</th>
                <th scope="col">Latest run</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((source) => {
                const checked = selectedSourceIds.includes(source.id);
                const rowResult = rowResults[source.id];
                const isNewSource = recentlyConvertedSourceIdSet.has(source.id);

                return (
                  <tr key={source.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!source.enabled || isBusy}
                        aria-label={`Select ${source.company.name} ${sourceLabel(source)}`}
                        onChange={() => onToggleSource(source.id)}
                      />
                    </td>
                    <td>{source.company.name}</td>
                    <td>{source.provider}</td>
                    <td>
                      {sourceLabel(source)}
                      {isNewSource ? (
                        <span className="admin-source-badge--new">New</span>
                      ) : null}
                    </td>
                    <td>{source.enabled ? "Yes" : "No"}</td>
                    <td>
                      <span
                        className={sourceHealthListBadgeClassName(source.healthStatus)}
                        title={source.healthLabel}
                      >
                        {formatSourceHealthStatusLabel(source.healthStatus)}
                      </span>
                    </td>
                    <td>{formatDateTime(source.lastSuccessfulRunAt)}</td>
                    <td>
                      {source.lastRunStatus ? (
                        <span className={ingestionRunStatusClassName(source.lastRunStatus)}>
                          {source.lastRunStatus}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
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
