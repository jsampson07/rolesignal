import type { IngestionRunListItem } from "../../types/ingestion.js";
import { formatDateTime } from "../../utils/formatDateTime.js";

type IngestionRunsTableProps = {
  runs: IngestionRunListItem[];
  selectedSourceId: string | null;
  isLoading: boolean;
  isRefreshing: boolean;
  errorMessage: string | null;
  onRefresh: () => void;
};

function statusClassName(status: string): string {
  const normalized = status.toLowerCase();

  if (normalized === "success" || normalized === "succeeded") {
    return "admin-run-status admin-run-status--success";
  }

  if (normalized === "failed" || normalized === "failure") {
    return "admin-run-status admin-run-status--failed";
  }

  if (normalized === "running" || normalized === "in_progress") {
    return "admin-run-status admin-run-status--running";
  }

  return "admin-run-status";
}

export function IngestionRunsTable({
  runs,
  selectedSourceId,
  isLoading,
  isRefreshing,
  errorMessage,
  onRefresh,
}: IngestionRunsTableProps) {
  return (
    <section className="admin-panel admin-panel--wide">
      <div className="admin-panel__header-row">
        <h2 className="admin-panel__heading">Recent ingestion runs</h2>
        <button
          className="admin-button admin-button--secondary"
          type="button"
          disabled={selectedSourceId === null || isLoading || isRefreshing}
          onClick={onRefresh}
        >
          {isRefreshing ? "Refreshing…" : "Refresh runs"}
        </button>
      </div>

      {selectedSourceId === null ? (
        <p className="admin-panel__message">Select a source to view recent ingestion runs.</p>
      ) : null}

      {selectedSourceId !== null && isLoading ? (
        <p className="admin-panel__message">Loading ingestion runs…</p>
      ) : null}

      {selectedSourceId !== null && !isLoading && errorMessage ? (
        <p className="admin-panel__message admin-panel__message--error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {selectedSourceId !== null && !isLoading && !errorMessage && runs.length === 0 ? (
        <p className="admin-panel__message">No ingestion runs yet for this source.</p>
      ) : null}

      {selectedSourceId !== null && !isLoading && !errorMessage && runs.length > 0 ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th scope="col">Status</th>
                <th scope="col">Triggered by</th>
                <th scope="col">Fetched</th>
                <th scope="col">Created</th>
                <th scope="col">Updated</th>
                <th scope="col">Closed</th>
                <th scope="col">Started</th>
                <th scope="col">Finished</th>
                <th scope="col">Error</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((run) => (
                <tr key={run.id}>
                  <td>
                    <span className={statusClassName(run.status)}>{run.status}</span>
                  </td>
                  <td>{run.triggeredBy}</td>
                  <td>{run.jobsFetched}</td>
                  <td>{run.jobsCreated}</td>
                  <td>{run.jobsUpdated}</td>
                  <td>{run.jobsClosed}</td>
                  <td>{formatDateTime(run.startedAt)}</td>
                  <td>{formatDateTime(run.finishedAt)}</td>
                  <td>{run.errorMessage ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
