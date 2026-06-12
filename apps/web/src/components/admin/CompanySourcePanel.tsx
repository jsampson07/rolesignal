import { FormEvent, useEffect, useState } from "react";

import type { CompanySourceResponse } from "../../types/company-source.js";
import { formatDateTime } from "../../utils/formatDateTime.js";
import { sourceHealthClassName } from "../../utils/sourceHealthDisplay.js";

type CompanySourcePanelProps = {
  source: CompanySourceResponse | null;
  selectedCompanyId: string | null;
  isUpdating: boolean;
  updateErrorMessage: string | null;
  isEnqueueing: boolean;
  enqueueMessage: string | null;
  enqueueErrorMessage: string | null;
  onToggleEnabled: (enabled: boolean) => void;
  onSaveDisplayName: (displayName: string) => void;
  onClearDisplayName: () => void;
  onEnqueue: () => void;
};

export function CompanySourcePanel({
  source,
  selectedCompanyId,
  isUpdating,
  updateErrorMessage,
  isEnqueueing,
  enqueueMessage,
  enqueueErrorMessage,
  onToggleEnabled,
  onSaveDisplayName,
  onClearDisplayName,
  onEnqueue,
}: CompanySourcePanelProps) {
  const [displayNameDraft, setDisplayNameDraft] = useState("");

  useEffect(() => {
    setDisplayNameDraft(source?.displayName ?? "");
  }, [source?.id, source?.displayName]);

  const handleDisplayNameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSaveDisplayName(displayNameDraft);
  };

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">Source details</h2>

      {selectedCompanyId === null || source === null ? (
        <p className="admin-panel__message">Select a source to view metadata and actions.</p>
      ) : (
        <>
          <div className="admin-source-health-block">
            <h3 className="admin-source-health-block__heading">Health</h3>
            <p className="admin-source-health-block__summary">
              <span className={sourceHealthClassName(source.healthStatus)}>{source.healthLabel}</span>
            </p>
            <dl className="admin-meta">
              <div>
                <dt>Last successful run</dt>
                <dd>{formatDateTime(source.lastSuccessfulRunAt)}</dd>
              </div>
              <div>
                <dt>Latest run</dt>
                <dd>
                  {source.lastRunStatus ?? "—"}
                  {source.lastRunAt ? ` · ${formatDateTime(source.lastRunAt)}` : ""}
                </dd>
              </div>
              <div>
                <dt>Stale after</dt>
                <dd>
                  {source.staleAfter ? formatDateTime(source.staleAfter) : "—"}
                  {source.isStale ? " (stale)" : ""}
                </dd>
              </div>
              {source.lastFailureAt ? (
                <div>
                  <dt>Last failure</dt>
                  <dd>
                    {formatDateTime(source.lastFailureAt)}
                    {source.lastFailureMessage ? ` — ${source.lastFailureMessage}` : ""}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>

          <dl className="admin-meta">
            <div>
              <dt>Provider</dt>
              <dd>{source.provider}</dd>
            </div>
            <div>
              <dt>External ID</dt>
              <dd>{source.externalId}</dd>
            </div>
            <div>
              <dt>Display name</dt>
              <dd>{source.displayName ?? "—"}</dd>
            </div>
            <div>
              <dt>Enabled</dt>
              <dd>{source.enabled ? "Yes" : "No"}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatDateTime(source.createdAt)}</dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>{formatDateTime(source.updatedAt)}</dd>
            </div>
          </dl>

          <div className="admin-actions">
            <label className="admin-toggle">
              <input
                type="checkbox"
                checked={source.enabled}
                disabled={isUpdating || isEnqueueing}
                onChange={(event) => onToggleEnabled(event.target.checked)}
              />
              <span>{source.enabled ? "Source enabled" : "Source disabled"}</span>
            </label>

            <form className="admin-display-name-form" onSubmit={handleDisplayNameSubmit}>
              <label className="admin-field" htmlFor="source-display-name">
                <span className="admin-field__label">Edit display name</span>
                <input
                  id="source-display-name"
                  className="admin-field__input"
                  type="text"
                  value={displayNameDraft}
                  disabled={isUpdating || isEnqueueing}
                  onChange={(event) => setDisplayNameDraft(event.target.value)}
                  placeholder="Optional label for this source"
                />
              </label>
              <div className="admin-display-name-form__buttons">
                <button
                  className="admin-button admin-button--secondary"
                  type="submit"
                  disabled={isUpdating || isEnqueueing}
                >
                  {isUpdating ? "Saving…" : "Save name"}
                </button>
                <button
                  className="admin-button admin-button--secondary"
                  type="button"
                  disabled={isUpdating || isEnqueueing}
                  onClick={onClearDisplayName}
                >
                  Clear name
                </button>
              </div>
            </form>

            <div className="admin-enqueue">
              <button
                className="admin-button"
                type="button"
                disabled={!source.enabled || isEnqueueing || isUpdating}
                onClick={onEnqueue}
              >
                {isEnqueueing ? "Enqueueing…" : "Enqueue ingestion"}
              </button>
              {!source.enabled ? (
                <p className="admin-panel__hint">Enable this source before enqueueing ingestion.</p>
              ) : null}
            </div>

            {updateErrorMessage ? (
              <p className="admin-panel__message admin-panel__message--error" role="alert">
                {updateErrorMessage}
              </p>
            ) : null}

            {enqueueErrorMessage ? (
              <p className="admin-panel__message admin-panel__message--error" role="alert">
                {enqueueErrorMessage}
              </p>
            ) : null}

            {enqueueMessage ? (
              <p className="admin-panel__message admin-panel__message--success" role="status">
                {enqueueMessage}
              </p>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
