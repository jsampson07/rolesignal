import type { SourceHealthStatus } from "../../types/company-source.js";
import type {
  SourceHealthOverview,
  SourceHealthOverviewFilters,
} from "../../types/source-health-overview.js";
import {
  attentionChipClassName,
  buildVisibleSourceHealthRows,
  formatAttentionReasonLabel,
  formatRecentSuccessRate,
  formatStaleThresholdHours,
  healthStatusFilterOptions,
  listProviderOptions,
} from "../../admin/sourceHealthOverviewState.js";
import { formatDateTime } from "../../utils/formatDateTime.js";
import {
  formatSourceHealthStatusLabel,
  sourceHealthListBadgeClassName,
} from "../../utils/sourceHealthDisplay.js";

type SourceHealthOverviewPanelProps = {
  overview: SourceHealthOverview | null;
  filters: SourceHealthOverviewFilters;
  isLoading: boolean;
  isRefreshing: boolean;
  errorMessage: string | null;
  onRefresh: () => void;
  onFiltersChange: (filters: SourceHealthOverviewFilters) => void;
  onInvestigateSource: (companyId: string, sourceId: string) => void;
};

function sourceLabel(source: SourceHealthOverview["sources"][number]): string {
  const name = source.displayName ?? source.externalId;
  return `${name} (${source.provider})`;
}

function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

export function SourceHealthOverviewPanel({
  overview,
  filters,
  isLoading,
  isRefreshing,
  errorMessage,
  onRefresh,
  onFiltersChange,
  onInvestigateSource,
}: SourceHealthOverviewPanelProps) {
  const visibleSources =
    overview === null ? [] : buildVisibleSourceHealthRows(overview.sources, filters);
  const providerOptions = overview === null ? [] : listProviderOptions(overview.sources);
  const isBusy = isLoading || isRefreshing;
  const needsAttentionCount = overview?.summary.needsAttentionCount ?? 0;

  const updateFilters = (patch: Partial<SourceHealthOverviewFilters>) => {
    onFiltersChange({ ...filters, ...patch });
  };

  const toggleNeedsAttentionOnly = () => {
    updateFilters({ needsAttentionOnly: !filters.needsAttentionOnly });
  };

  return (
    <section className="admin-panel admin-panel--wide admin-source-health-overview">
      <div className="admin-panel__header-row">
        <div>
          <h2 className="admin-panel__title">Source health overview</h2>
          <p className="admin-discovery-readiness">
            Cross-company snapshot of ATS source freshness, failures, and recent connector errors.
            Use Investigate to jump into the existing company source workflow below.
          </p>
        </div>
        <button
          type="button"
          className="admin-button admin-button--secondary"
          disabled={isBusy}
          onClick={onRefresh}
        >
          {isRefreshing ? "Refreshing…" : "Refresh overview"}
        </button>
      </div>

      {isLoading ? (
        <p className="admin-panel__message">Loading source health overview…</p>
      ) : null}

      {!isLoading && errorMessage ? (
        <p className="admin-panel__message admin-panel__message--error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {!isLoading && !errorMessage && overview ? (
        <>
          <div className="admin-source-health-summary">
            <div className="admin-source-health-stat">
              <span className="admin-source-health-stat__value">
                {formatCount(overview.summary.totalSources)} total
              </span>
              <span className="admin-source-health-stat__label">Sources</span>
            </div>
            <div className="admin-source-health-stat">
              <span className="admin-source-health-stat__value">
                {formatCount(overview.summary.enabledSources)}
              </span>
              <span className="admin-source-health-stat__label">Enabled</span>
            </div>
            <div className="admin-source-health-stat admin-source-health-stat--healthy">
              <span className="admin-source-health-stat__value">
                {formatCount(overview.summary.healthByStatus.healthy)}
              </span>
              <span className="admin-source-health-stat__label">Healthy</span>
            </div>
            <div className="admin-source-health-stat admin-source-health-stat--stale">
              <span className="admin-source-health-stat__value">
                {formatCount(overview.summary.healthByStatus.stale)}
              </span>
              <span className="admin-source-health-stat__label">Stale</span>
            </div>
            <div className="admin-source-health-stat admin-source-health-stat--failing">
              <span className="admin-source-health-stat__value">
                {formatCount(overview.summary.healthByStatus.failing)}
              </span>
              <span className="admin-source-health-stat__label">Failing</span>
            </div>
            <div className="admin-source-health-stat">
              <span className="admin-source-health-stat__value">
                {formatRecentSuccessRate(overview.summary.recentIngestionSuccessRate)}
              </span>
              <span className="admin-source-health-stat__label">Recent success</span>
            </div>
            <div
              className={
                overview.summary.recentConnectorErrors > 0
                  ? "admin-source-health-stat admin-source-health-stat--failing"
                  : "admin-source-health-stat"
              }
            >
              <span className="admin-source-health-stat__value">
                {formatCount(overview.summary.recentConnectorErrors)}
              </span>
              <span className="admin-source-health-stat__label">Recent connector errors</span>
            </div>
            <div className="admin-source-health-stat">
              <span className="admin-source-health-stat__value">
                {formatCount(overview.summary.totalOpenJobs)}
              </span>
              <span className="admin-source-health-stat__label">Open jobs</span>
            </div>
          </div>

          <p className="admin-source-health-overview__footnote">
            Stale threshold: {formatStaleThresholdHours(overview.options.staleThresholdMs)}.
            Recent success rate and connector errors use a {overview.options.recentWindowHours}h
            window.
          </p>

          <div className="admin-source-health-overview__attention-bar">
            <button
              type="button"
              className={
                filters.needsAttentionOnly
                  ? "admin-source-health-attention-toggle admin-source-health-attention-toggle--active"
                  : "admin-source-health-attention-toggle"
              }
              onClick={toggleNeedsAttentionOnly}
            >
              {needsAttentionCount} need attention
              {filters.needsAttentionOnly ? " (filter on)" : ""}
            </button>
            <span className="admin-source-health-overview__attention-hint">
              Showing {visibleSources.length} of {overview.sources.length} sources
            </span>
          </div>

          {overview.providers.length > 0 ? (
            <div className="admin-table-wrap admin-source-health-overview__providers">
              <table className="admin-table admin-table--compact">
                <thead>
                  <tr>
                    <th scope="col">Provider</th>
                    <th scope="col">Sources</th>
                    <th scope="col">Needs attention</th>
                    <th scope="col">Healthy</th>
                    <th scope="col">Stale</th>
                    <th scope="col">Failing</th>
                    <th scope="col">Open jobs</th>
                    <th scope="col">Recent errors</th>
                  </tr>
                </thead>
                <tbody>
                  {overview.providers.map((provider) => (
                    <tr key={provider.provider}>
                      <td>{provider.provider}</td>
                      <td>{provider.sourceCount}</td>
                      <td>{provider.needsAttentionCount}</td>
                      <td>{provider.healthByStatus.healthy}</td>
                      <td>{provider.healthByStatus.stale}</td>
                      <td>{provider.healthByStatus.failing}</td>
                      <td>{formatCount(provider.openJobCount)}</td>
                      <td>{provider.recentConnectorErrors}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="admin-source-health-overview__filters">
            <label className="admin-field">
              <span className="admin-field__label">Provider</span>
              <select
                className="admin-field__input"
                value={filters.provider}
                onChange={(event) => updateFilters({ provider: event.target.value })}
              >
                <option value="all">All providers</option>
                {providerOptions.map((provider) => (
                  <option key={provider} value={provider}>
                    {provider}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-field">
              <span className="admin-field__label">Status</span>
              <select
                className="admin-field__input"
                value={filters.healthStatus}
                onChange={(event) =>
                  updateFilters({
                    healthStatus: event.target.value as SourceHealthStatus | "all",
                  })
                }
              >
                {healthStatusFilterOptions().map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="admin-field">
              <span className="admin-field__label">Enabled</span>
              <select
                className="admin-field__input"
                value={filters.enabled}
                onChange={(event) =>
                  updateFilters({
                    enabled: event.target.value as SourceHealthOverviewFilters["enabled"],
                  })
                }
              >
                <option value="all">All sources</option>
                <option value="enabled">Enabled only</option>
                <option value="disabled">Disabled only</option>
              </select>
            </label>
          </div>

          {visibleSources.length === 0 ? (
            <p className="admin-panel__message">No sources match these filters.</p>
          ) : (
            <div className="admin-table-wrap admin-table-wrap--scroll-y">
              <table className="admin-table admin-table--source-health">
                <thead>
                  <tr>
                    <th scope="col">Company</th>
                    <th scope="col">Source</th>
                    <th scope="col">Status</th>
                    <th scope="col">Last success</th>
                    <th scope="col">Open jobs</th>
                    <th scope="col">Recent errors</th>
                    <th scope="col">Attention</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSources.map((source) => (
                    <tr key={source.id}>
                      <td>{source.companyName}</td>
                      <td>{sourceLabel(source)}</td>
                      <td>
                        <span
                          className={sourceHealthListBadgeClassName(source.healthStatus)}
                          title={source.healthLabel}
                        >
                          {formatSourceHealthStatusLabel(source.healthStatus)}
                        </span>
                      </td>
                      <td>{formatDateTime(source.lastSuccessfulRunAt)}</td>
                      <td>{formatCount(source.openJobCount)}</td>
                      <td>
                        {source.recentConnectorErrors > 0
                          ? formatCount(source.recentConnectorErrors)
                          : "—"}
                      </td>
                      <td>
                        {source.needsAttention && source.attentionSeverity ? (
                          <div className="admin-source-health-attention-list">
                            {source.attentionReasons.map((reason) => (
                              <span
                                key={reason}
                                className={attentionChipClassName(source.attentionSeverity!)}
                              >
                                {formatAttentionReasonLabel(reason)}
                              </span>
                            ))}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-button admin-button--secondary"
                          onClick={() => onInvestigateSource(source.companyId, source.id)}
                        >
                          Investigate
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}

      {!isLoading && !errorMessage && overview === null ? (
        <p className="admin-panel__message">No source health data available.</p>
      ) : null}
    </section>
  );
}
