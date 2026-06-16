import type { CompanyResponse } from "../../types/search.js";
import type { SourceDiscoveryBatchRun } from "../../types/source-discovery-batch.js";
import {
  formatBatchDiscoveryRunSummary,
  formatSourceDiscoveryBatchRunStatusLabel,
  isActiveSourceDiscoveryBatchRunStatus,
  sourceDiscoveryBatchRunStatusClassName,
} from "../../utils/sourceDiscoveryBatchRunDisplay.js";
import { adminStatusBannerClassName } from "../../utils/adminStatusBanner.js";

export type SourceDiscoveryBatchRunMode = "all" | "selected";

type SourceDiscoveryBatchPanelProps = {
  companies: CompanyResponse[];
  eligibleCompanyCount: number;
  runMode: SourceDiscoveryBatchRunMode;
  selectedCompanyIds: string[];
  isStarting: boolean;
  isPolling: boolean;
  requestErrorMessage: string | null;
  activeRun: SourceDiscoveryBatchRun | null;
  latestCompletedRun: SourceDiscoveryBatchRun | null;
  onRunModeChange: (mode: SourceDiscoveryBatchRunMode) => void;
  onToggleCompany: (companyId: string) => void;
  onSelectAllEligible: () => void;
  onClearSelection: () => void;
  onStart: () => void;
  onDismissLatest: () => void;
};

function isEligibleForBatchDiscovery(company: CompanyResponse): boolean {
  return company.careersUrl !== null && company.careersUrl.trim().length > 0;
}

function formatRunButtonLabel(
  runMode: SourceDiscoveryBatchRunMode,
  selectedCount: number,
  isStarting: boolean,
): string {
  if (isStarting) {
    return "Starting…";
  }

  if (runMode === "selected") {
    return `Run batch discovery (${selectedCount} selected)`;
  }

  return "Run batch discovery (all eligible)";
}

export function SourceDiscoveryBatchPanel({
  companies,
  eligibleCompanyCount,
  runMode,
  selectedCompanyIds,
  isStarting,
  isPolling,
  requestErrorMessage,
  activeRun,
  latestCompletedRun,
  onRunModeChange,
  onToggleCompany,
  onSelectAllEligible,
  onClearSelection,
  onStart,
  onDismissLatest,
}: SourceDiscoveryBatchPanelProps) {
  const hasActiveRun = activeRun !== null && isActiveSourceDiscoveryBatchRunStatus(activeRun.status);
  const selectedEligibleCount = selectedCompanyIds.length;
  const isRunDisabled =
    isStarting ||
    hasActiveRun ||
    (runMode === "all" && eligibleCompanyCount === 0) ||
    (runMode === "selected" && selectedEligibleCount === 0);

  return (
    <section className="admin-panel admin-panel--wide">
      <div className="admin-panel__header-row">
        <div>
          <h2 className="admin-panel__title">Batch source discovery</h2>
          <p className="admin-discovery-readiness">
            Scan companies with a careers URL and create pending source candidates. This does not
            register verified sources or ingest jobs. After a batch completes, select a company in
            the picker above to review candidates in the source discovery panel below.
          </p>
        </div>
        <button
          type="button"
          className="admin-button"
          disabled={isRunDisabled}
          onClick={onStart}
        >
          {formatRunButtonLabel(runMode, selectedEligibleCount, isStarting)}
        </button>
      </div>

      <fieldset className="admin-field">
        <legend className="admin-field__label">Run mode</legend>
        <label className="admin-toggle">
          <input
            type="radio"
            name="batch-discovery-run-mode"
            value="all"
            checked={runMode === "all"}
            disabled={hasActiveRun || isStarting}
            onChange={() => onRunModeChange("all")}
          />
          <span>All eligible companies ({eligibleCompanyCount})</span>
        </label>
        <label className="admin-toggle">
          <input
            type="radio"
            name="batch-discovery-run-mode"
            value="selected"
            checked={runMode === "selected"}
            disabled={hasActiveRun || isStarting}
            onChange={() => onRunModeChange("selected")}
          />
          <span>Selected companies only</span>
        </label>
      </fieldset>

      {runMode === "selected" ? (
        <div className="admin-batch-discovery-selection">
          <div className="admin-batch-discovery-selection__actions">
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={hasActiveRun || isStarting || eligibleCompanyCount === 0}
              onClick={onSelectAllEligible}
            >
              Select all eligible
            </button>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={hasActiveRun || isStarting || selectedEligibleCount === 0}
              onClick={onClearSelection}
            >
              Clear selection
            </button>
          </div>

          <p className="admin-discovery-readiness">
            Selected: {selectedEligibleCount} eligible compan
            {selectedEligibleCount === 1 ? "y" : "ies"}
            {selectedEligibleCount === 0
              ? " — select at least one company with a careers URL."
              : "."}
          </p>

          {companies.length === 0 ? (
            <p className="admin-panel__message">No companies yet. Create one above.</p>
          ) : (
            <ul className="admin-batch-discovery-selection__list">
              {companies.map((company) => {
                const eligible = isEligibleForBatchDiscovery(company);
                const checked = selectedCompanyIds.includes(company.id);

                return (
                  <li key={company.id}>
                    <label className="admin-toggle">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!eligible || hasActiveRun || isStarting}
                        onChange={() => onToggleCompany(company.id)}
                      />
                      <span>
                        {company.name}
                        {!eligible ? (
                          <span className="admin-meta__muted"> (no careers URL)</span>
                        ) : null}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <p className="admin-discovery-readiness">
          Eligible companies: {eligibleCompanyCount}
          {eligibleCompanyCount === 0
            ? " — add careers URLs to companies before running batch discovery."
            : "."}
        </p>
      )}

      {requestErrorMessage !== null ? (
        <p className={adminStatusBannerClassName("error")} role="alert">
          {requestErrorMessage}
        </p>
      ) : null}

      {activeRun !== null ? (
        <div className="admin-batch-discovery-status">
          <div className="admin-batch-discovery-status__header">
            <span
              className={sourceDiscoveryBatchRunStatusClassName(activeRun.status)}
            >
              {formatSourceDiscoveryBatchRunStatusLabel(activeRun.status)}
            </span>
            {isPolling ? (
              <span className={adminStatusBannerClassName("info", { inline: true })}>Updating…</span>
            ) : null}
          </div>
          <p className={adminStatusBannerClassName("info")}>{formatBatchDiscoveryRunSummary(activeRun)}</p>
          {activeRun.status === "failed" && activeRun.errorMessage !== null ? (
            <p className={adminStatusBannerClassName("error")} role="alert">
              {activeRun.errorMessage}
            </p>
          ) : null}
          {activeRun.failures.length > 0 ? (
            <details className="admin-bulk-import-example">
              <summary>
                {activeRun.failures.length} company failure
                {activeRun.failures.length === 1 ? "" : "s"}
              </summary>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Company</th>
                      <th scope="col">Code</th>
                      <th scope="col">Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRun.failures.map((failure) => (
                      <tr key={`${failure.companyId}-${failure.code}`}>
                        <td>{failure.companyName}</td>
                        <td>{failure.code}</td>
                        <td>{failure.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}
        </div>
      ) : null}

      {latestCompletedRun !== null && activeRun === null ? (
        <div className="admin-bulk-import-results">
          <div className="admin-bulk-import-results__header">
            <p
              className={adminStatusBannerClassName(
                latestCompletedRun.status === "failed" ? "error" : "success",
              )}
              role="status"
            >
              {formatBatchDiscoveryRunSummary(latestCompletedRun)}
            </p>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              onClick={onDismissLatest}
            >
              Dismiss
            </button>
          </div>
          {latestCompletedRun.failures.length > 0 ? (
            <details className="admin-bulk-import-example">
              <summary>
                {latestCompletedRun.failures.length} company failure
                {latestCompletedRun.failures.length === 1 ? "" : "s"}
              </summary>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Company</th>
                      <th scope="col">Code</th>
                      <th scope="col">Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {latestCompletedRun.failures.map((failure) => (
                      <tr key={`${failure.companyId}-${failure.code}`}>
                        <td>{failure.companyName}</td>
                        <td>{failure.code}</td>
                        <td>{failure.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
