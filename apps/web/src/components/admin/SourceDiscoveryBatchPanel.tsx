import type { SourceDiscoveryBatchRun } from "../../types/source-discovery-batch.js";
import {
  formatBatchDiscoveryRunSummary,
  formatSourceDiscoveryBatchRunStatusLabel,
  isActiveSourceDiscoveryBatchRunStatus,
  sourceDiscoveryBatchRunStatusClassName,
} from "../../utils/sourceDiscoveryBatchRunDisplay.js";

type SourceDiscoveryBatchPanelProps = {
  eligibleCompanyCount: number;
  isStarting: boolean;
  isPolling: boolean;
  requestErrorMessage: string | null;
  activeRun: SourceDiscoveryBatchRun | null;
  latestCompletedRun: SourceDiscoveryBatchRun | null;
  onStart: () => void;
  onDismissLatest: () => void;
};

export function SourceDiscoveryBatchPanel({
  eligibleCompanyCount,
  isStarting,
  isPolling,
  requestErrorMessage,
  activeRun,
  latestCompletedRun,
  onStart,
  onDismissLatest,
}: SourceDiscoveryBatchPanelProps) {
  const hasActiveRun = activeRun !== null && isActiveSourceDiscoveryBatchRunStatus(activeRun.status);
  const isRunDisabled = isStarting || hasActiveRun || eligibleCompanyCount === 0;

  return (
    <section className="admin-panel admin-panel--wide">
      <div className="admin-panel__header-row">
        <div>
          <h2 className="admin-panel__title">Batch source discovery</h2>
          <p className="admin-discovery-readiness">
            This will scan all companies with a careers URL and create pending source candidates.
            It does not register verified sources or ingest jobs. Companies are not listed here —
            use the eligible count below. After a batch completes, select a company in the picker
            above to review candidates in the source discovery panel below.
          </p>
        </div>
        <button
          type="button"
          className="admin-button"
          disabled={isRunDisabled}
          onClick={onStart}
        >
          {isStarting ? "Starting…" : "Run batch discovery"}
        </button>
      </div>

      <p className="admin-discovery-readiness">
        Eligible companies: {eligibleCompanyCount}
        {eligibleCompanyCount === 0
          ? " — add careers URLs to companies before running batch discovery."
          : "."}
      </p>

      {requestErrorMessage !== null ? (
        <p className="admin-panel__message admin-panel__message--error">{requestErrorMessage}</p>
      ) : null}

      {activeRun !== null ? (
        <div className="admin-batch-discovery-status">
          <div className="admin-batch-discovery-status__header">
            <span
              className={sourceDiscoveryBatchRunStatusClassName(activeRun.status)}
            >
              {formatSourceDiscoveryBatchRunStatusLabel(activeRun.status)}
            </span>
            {isPolling ? <span className="admin-panel__message">Updating…</span> : null}
          </div>
          <p className="admin-panel__message">{formatBatchDiscoveryRunSummary(activeRun)}</p>
          {activeRun.status === "failed" && activeRun.errorMessage !== null ? (
            <p className="admin-panel__message admin-panel__message--error">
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
            <p className="admin-panel__message admin-panel__message--success">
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
