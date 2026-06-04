import { useEffect, useId, useRef, useState } from "react";

import { fetchIngestionRun, IngestionRequestError } from "../../api/ingestion.js";
import type { IngestionConnectorError, IngestionRunDetail } from "../../types/ingestion.js";
import { formatDateTime } from "../../utils/formatDateTime.js";
import { ingestionRunStatusClassName } from "../../utils/ingestionRunStatus.js";

type IngestionRunDetailDrawerProps = {
  runId: string | null;
  onClose: () => void;
};

function formatRawContext(rawContext: unknown): string {
  if (rawContext === null || rawContext === undefined) {
    return "—";
  }

  if (typeof rawContext === "string") {
    return rawContext;
  }

  try {
    return JSON.stringify(rawContext, null, 2);
  } catch {
    return String(rawContext);
  }
}

function ConnectorErrorItem({ error }: { error: IngestionConnectorError }) {
  return (
    <li className="admin-connector-errors__item">
      <dl className="admin-meta">
        <div>
          <dt>Code</dt>
          <dd>{error.code}</dd>
        </div>
        <div>
          <dt>Message</dt>
          <dd>{error.message}</dd>
        </div>
        <div>
          <dt>Retryable</dt>
          <dd>{error.retryable ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt>Created</dt>
          <dd>{formatDateTime(error.createdAt)}</dd>
        </div>
      </dl>
      <div className="admin-connector-errors__context">
        <span className="admin-connector-errors__context-label">Raw context</span>
        <pre className="admin-connector-errors__pre">{formatRawContext(error.rawContext)}</pre>
      </div>
    </li>
  );
}

export function IngestionRunDetailDrawer({ runId, onClose }: IngestionRunDetailDrawerProps) {
  const titleId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [detail, setDetail] = useState<IngestionRunDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (runId === null) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [runId, onClose]);

  useEffect(() => {
    if (runId === null) {
      setDetail(null);
      setIsLoading(false);
      setErrorMessage(null);
      return;
    }

    let cancelled = false;

    setDetail(null);
    setIsLoading(true);
    setErrorMessage(null);

    void (async () => {
      try {
        const result = await fetchIngestionRun(runId);
        if (!cancelled) {
          setDetail(result);
        }
      } catch (error) {
        if (!cancelled) {
          if (error instanceof IngestionRequestError) {
            setErrorMessage(error.message);
          } else {
            setErrorMessage("Something went wrong while loading ingestion run details.");
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [runId]);

  if (runId === null) {
    return null;
  }

  return (
    <div className="admin-drawer-root">
      <button
        className="admin-drawer-backdrop"
        type="button"
        aria-label="Close ingestion run details"
        onClick={onClose}
      />
      <aside
        className="admin-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="admin-drawer__header">
          <h2 className="admin-drawer__heading" id={titleId}>
            Ingestion run details
          </h2>
          <button
            ref={closeButtonRef}
            className="admin-button admin-button--secondary"
            type="button"
            onClick={onClose}
          >
            Close
          </button>
        </header>

        <div className="admin-drawer__body">
          <p className="admin-drawer__run-id">
            Run ID: <code>{runId}</code>
          </p>

          {isLoading ? (
            <p className="admin-panel__message">Loading run details…</p>
          ) : null}

          {!isLoading && errorMessage ? (
            <p className="admin-panel__message admin-panel__message--error" role="alert">
              {errorMessage}
            </p>
          ) : null}

          {!isLoading && !errorMessage && detail ? (
            <>
              <dl className="admin-meta">
                <div>
                  <dt>Status</dt>
                  <dd>
                    <span className={ingestionRunStatusClassName(detail.status)}>
                      {detail.status}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt>Triggered by</dt>
                  <dd>{detail.triggeredBy}</dd>
                </div>
                <div>
                  <dt>Started</dt>
                  <dd>{formatDateTime(detail.startedAt)}</dd>
                </div>
                <div>
                  <dt>Finished</dt>
                  <dd>{formatDateTime(detail.finishedAt)}</dd>
                </div>
                <div>
                  <dt>Fetched</dt>
                  <dd>{detail.jobsFetched}</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{detail.jobsCreated}</dd>
                </div>
                <div>
                  <dt>Updated</dt>
                  <dd>{detail.jobsUpdated}</dd>
                </div>
                <div>
                  <dt>Closed</dt>
                  <dd>{detail.jobsClosed}</dd>
                </div>
              </dl>

              {detail.errorMessage ? (
                <p className="admin-panel__message admin-panel__message--error" role="alert">
                  {detail.errorMessage}
                </p>
              ) : null}

              <section className="admin-drawer__section">
                <h3 className="admin-drawer__section-heading">Source context</h3>
                <dl className="admin-meta">
                  <div>
                    <dt>Company</dt>
                    <dd>{detail.companySource.company.name}</dd>
                  </div>
                  <div>
                    <dt>Company slug</dt>
                    <dd>{detail.companySource.company.slug}</dd>
                  </div>
                  <div>
                    <dt>Provider</dt>
                    <dd>{detail.companySource.provider}</dd>
                  </div>
                  <div>
                    <dt>External ID</dt>
                    <dd>{detail.companySource.externalId}</dd>
                  </div>
                  <div>
                    <dt>Display name</dt>
                    <dd>{detail.companySource.displayName ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Source ID</dt>
                    <dd>
                      <code>{detail.companySource.id}</code>
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="admin-drawer__section">
                <h3 className="admin-drawer__section-heading">Connector errors</h3>
                {detail.connectorErrors.length === 0 ? (
                  <p className="admin-panel__message">No connector errors recorded.</p>
                ) : (
                  <ul className="admin-connector-errors">
                    {detail.connectorErrors.map((error) => (
                      <ConnectorErrorItem key={error.id} error={error} />
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
}
