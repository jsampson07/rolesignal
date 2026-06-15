import type { DiscoveredCompanySourceResponse } from "../../types/source-discovery.js";
import { formatDiscoveryEvidence } from "../../utils/discoveryEvidenceDisplay.js";
import {
  discoveryStatusClassName,
  formatDiscoveryStatusLabel,
  isActionableDiscoveryStatus,
} from "../../utils/discoveryStatusDisplay.js";
import { formatDiscoveryConfidence } from "../../utils/formatDiscoveryConfidence.js";
import { formatDateTime } from "../../utils/formatDateTime.js";

type SourceDiscoveryReviewPanelProps = {
  selectedCompanyId: string | null;
  selectedCompanyName: string | null;
  careersUrl: string | null;
  discoveries: DiscoveredCompanySourceResponse[];
  isLoading: boolean;
  isRefreshing: boolean;
  errorMessage: string | null;
  isRunning: boolean;
  runMessage: string | null;
  runErrorMessage: string | null;
  actingDiscoveryId: string | null;
  actionErrorMessage: string | null;
  convertSuccessMessage: string | null;
  onRun: () => void;
  onRefresh: () => void;
  onReject: (discoveryId: string) => void;
  onConvert: (discoveryId: string) => void;
};

export function SourceDiscoveryReviewPanel({
  selectedCompanyId,
  selectedCompanyName,
  careersUrl,
  discoveries,
  isLoading,
  isRefreshing,
  errorMessage,
  isRunning,
  runMessage,
  runErrorMessage,
  actingDiscoveryId,
  actionErrorMessage,
  convertSuccessMessage,
  onRun,
  onRefresh,
  onReject,
  onConvert,
}: SourceDiscoveryReviewPanelProps) {
  const resolvedCareersUrl = careersUrl?.trim() ?? "";
  const careersUrlReady = resolvedCareersUrl.length > 0;
  const isActionInFlight = actingDiscoveryId !== null;
  const isRunDisabled =
    selectedCompanyId === null || !careersUrlReady || isRunning || isActionInFlight;
  const isRefreshDisabled =
    selectedCompanyId === null || isLoading || isRefreshing || isRunning || isActionInFlight;

  return (
    <section className="admin-panel admin-panel--wide">
      <div className="admin-panel__header-row">
        <h2 className="admin-panel__heading">Source discovery review</h2>
        <div className="admin-discovery-actions">
          <button
            className="admin-button"
            type="button"
            disabled={isRunDisabled}
            onClick={onRun}
          >
            {isRunning ? "Running discovery…" : "Run source discovery"}
          </button>
          <button
            className="admin-button admin-button--secondary"
            type="button"
            disabled={isRefreshDisabled}
            onClick={onRefresh}
          >
            {isRefreshing ? "Refreshing…" : "Refresh list"}
          </button>
        </div>
      </div>

      {selectedCompanyId === null ? (
        <p className="admin-panel__message">
          Select a company to review discovered ATS candidates.
        </p>
      ) : (
        <div className="admin-discovery-readiness">
          <p className="admin-discovery-readiness__company">
            <span className="admin-discovery-readiness__label">Company</span>
            {selectedCompanyName ?? "—"}
          </p>
          <p className="admin-discovery-readiness__careers">
            <span className="admin-discovery-readiness__label">Careers URL</span>
            {careersUrlReady ? (
              <a href={resolvedCareersUrl} target="_blank" rel="noopener noreferrer">
                {resolvedCareersUrl}
              </a>
            ) : (
              <span className="admin-discovery-readiness__missing">Not set</span>
            )}
          </p>
          {!careersUrlReady ? (
            <p className="admin-panel__hint">
              Add or update a careers URL in the company editor above to enable source discovery.
            </p>
          ) : null}
        </div>
      )}

      {runErrorMessage ? (
        <p className="admin-panel__message admin-panel__message--error" role="alert">
          {runErrorMessage}
        </p>
      ) : null}

      {runMessage ? (
        <p className="admin-panel__message admin-panel__message--success" role="status">
          {runMessage}
        </p>
      ) : null}

      {convertSuccessMessage ? (
        <p className="admin-panel__message admin-panel__message--success" role="status">
          {convertSuccessMessage}
        </p>
      ) : null}

      {actionErrorMessage ? (
        <p className="admin-panel__message admin-panel__message--error" role="alert">
          {actionErrorMessage}
        </p>
      ) : null}

      {selectedCompanyId !== null && isLoading ? (
        <p className="admin-panel__message">Loading discovered sources…</p>
      ) : null}

      {selectedCompanyId !== null && !isLoading && errorMessage ? (
        <p className="admin-panel__message admin-panel__message--error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {selectedCompanyId !== null &&
      !isLoading &&
      !errorMessage &&
      discoveries.length === 0 ? (
        <p className="admin-panel__message">
          {careersUrlReady
            ? "No discovered sources yet. Run source discovery to scan the careers page."
            : "No discovered sources for this company."}
        </p>
      ) : null}

      {selectedCompanyId !== null && !isLoading && !errorMessage && discoveries.length > 0 ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Provider</th>
                <th scope="col">External ID</th>
                <th scope="col">Source URL</th>
                <th scope="col">Status</th>
                <th scope="col">Confidence</th>
                <th scope="col">Evidence</th>
                <th scope="col">Error</th>
                <th scope="col">Updated</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {discoveries.map((discovery) => {
                const isActing = actingDiscoveryId === discovery.id;
                const isActionable = isActionableDiscoveryStatus(discovery.status);
                const actionsDisabled = isActing || isRunning || isActionInFlight;

                return (
                  <tr key={discovery.id}>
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
                      {discovery.status === "converted" &&
                      discovery.convertedCompanySourceId !== null ? (
                        <span className="admin-discovery-linked-source">
                          Source {discovery.convertedCompanySourceId}
                        </span>
                      ) : null}
                    </td>
                    <td>{formatDiscoveryConfidence(discovery.confidence)}</td>
                    <td className="admin-discovery-evidence">
                      {formatDiscoveryEvidence(discovery.evidence)}
                    </td>
                    <td>{discovery.errorMessage ?? "—"}</td>
                    <td>{formatDateTime(discovery.updatedAt)}</td>
                    <td>
                      {isActionable ? (
                        <div className="admin-discovery-row-actions">
                          <button
                            className="admin-button admin-button--secondary"
                            type="button"
                            disabled={actionsDisabled}
                            onClick={() => onConvert(discovery.id)}
                          >
                            {isActing ? "Converting…" : "Convert"}
                          </button>
                          <button
                            className="admin-button admin-button--secondary"
                            type="button"
                            disabled={actionsDisabled}
                            onClick={() => onReject(discovery.id)}
                          >
                            {isActing ? "Rejecting…" : "Reject"}
                          </button>
                        </div>
                      ) : (
                        <span className="admin-discovery-no-actions">—</span>
                      )}
                    </td>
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
