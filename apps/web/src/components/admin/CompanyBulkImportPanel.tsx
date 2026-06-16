import { FormEvent, useMemo, useState } from "react";

import type {
  BulkImportCompaniesResponse,
  BulkImportCompanyRow,
} from "../../types/company-bulk-import.js";
import { parseCompanyBulkImportText } from "../../utils/parseCompanyBulkImportText.js";
import {
  adminStatusBannerClassName,
  resolveOutcomeBannerVariant,
} from "../../utils/adminStatusBanner.js";

type CompanyBulkImportPanelProps = {
  isImporting: boolean;
  requestErrorMessage: string | null;
  result: BulkImportCompaniesResponse | null;
  onImport: (rows: BulkImportCompanyRow[]) => void;
  onDismissResult: () => void;
};

const EXAMPLE_TEXT = `name,websiteUrl,careersUrl
Acme Corp,https://acme.example,https://acme.example/careers
Beta Inc,https://beta.example,
Gamma LLC`;

function formatStatusLabel(status: "created" | "reused" | "failed"): string {
  if (status === "created") {
    return "Created";
  }

  if (status === "reused") {
    return "Reused";
  }

  return "Failed";
}

function formatSummaryMessage(summary: BulkImportCompaniesResponse["summary"]): string {
  const parts = [`Processed ${summary.total} row${summary.total === 1 ? "" : "s"}.`];

  if (summary.created > 0) {
    parts.push(`${summary.created} created`);
  }

  if (summary.reused > 0) {
    parts.push(`${summary.reused} reused`);
  }

  if (summary.failed > 0) {
    parts.push(`${summary.failed} failed`);
  }

  return parts.join(" ");
}

export function CompanyBulkImportPanel({
  isImporting,
  requestErrorMessage,
  result,
  onImport,
  onDismissResult,
}: CompanyBulkImportPanelProps) {
  const [importText, setImportText] = useState("");
  const [parseErrorMessage, setParseErrorMessage] = useState<string | null>(null);

  const preview = useMemo(() => {
    const trimmed = importText.trim();
    if (trimmed.length === 0) {
      return null;
    }

    const parsed = parseCompanyBulkImportText(importText);
    if (!parsed.ok) {
      return { error: parsed.error, lineNumber: parsed.lineNumber, rows: [] };
    }

    return { error: null, lineNumber: undefined, rows: parsed.rows };
  }, [importText]);

  const isSubmitDisabled =
    importText.trim().length === 0 ||
    isImporting ||
    (preview !== null && preview.error !== null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitDisabled) {
      return;
    }

    const parsed = parseCompanyBulkImportText(importText);
    if (!parsed.ok) {
      const lineSuffix =
        parsed.lineNumber !== undefined ? ` (line ${parsed.lineNumber})` : "";
      setParseErrorMessage(`${parsed.error}${lineSuffix}`);
      return;
    }

    setParseErrorMessage(null);
    onImport(parsed.rows);
  };

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">Bulk import companies</h2>

      <p className="admin-panel__hint">
        Paste one company per line as{" "}
        <code>name,websiteUrl,careersUrl</code>. Website and careers URLs are optional.
      </p>

      <form className="admin-register-form" onSubmit={handleSubmit}>
        <label className="admin-field" htmlFor="company-bulk-import-text">
          <span className="admin-field__label">Company rows</span>
          <textarea
            id="company-bulk-import-text"
            className="admin-field__textarea"
            value={importText}
            disabled={isImporting}
            rows={8}
            onChange={(event) => {
              setImportText(event.target.value);
              setParseErrorMessage(null);
            }}
            placeholder={EXAMPLE_TEXT}
          />
        </label>

        <details className="admin-bulk-import-example">
          <summary>Example format</summary>
          <pre className="admin-bulk-import-example__content">{EXAMPLE_TEXT}</pre>
        </details>

        {preview && preview.error === null && preview.rows.length > 0 ? (
          <p className={adminStatusBannerClassName("info")} role="status">
            Ready to import {preview.rows.length} row{preview.rows.length === 1 ? "" : "s"}.
          </p>
        ) : null}

        {preview?.error ? (
          <p className={adminStatusBannerClassName("error")} role="alert">
            {preview.error}
            {preview.lineNumber !== undefined ? ` (line ${preview.lineNumber})` : ""}
          </p>
        ) : null}

        {parseErrorMessage ? (
          <p className={adminStatusBannerClassName("error")} role="alert">
            {parseErrorMessage}
          </p>
        ) : null}

        <button className="admin-button" type="submit" disabled={isSubmitDisabled}>
          {isImporting ? "Importing…" : "Import companies"}
        </button>

        {requestErrorMessage ? (
          <p className={adminStatusBannerClassName("error")} role="alert">
            {requestErrorMessage}
          </p>
        ) : null}

        {result ? (
          <div className="admin-bulk-import-results">
            <div className="admin-bulk-import-results__header">
              <p
                className={adminStatusBannerClassName(
                  resolveOutcomeBannerVariant(
                    result.summary.created + result.summary.reused,
                    result.summary.failed,
                  ),
                )}
                role="status"
              >
                {formatSummaryMessage(result.summary)}
              </p>
              <button
                className="admin-button admin-button--secondary"
                type="button"
                onClick={onDismissResult}
              >
                Dismiss results
              </button>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th scope="col">Row</th>
                    <th scope="col">Status</th>
                    <th scope="col">Name</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((rowResult) => {
                    const displayName =
                      rowResult.status === "failed"
                        ? rowResult.input.name
                        : rowResult.company.name;

                    const details =
                      rowResult.status === "failed"
                        ? rowResult.error
                        : rowResult.message ?? "—";

                    return (
                      <tr key={rowResult.rowIndex}>
                        <td>{rowResult.rowIndex + 1}</td>
                        <td>{formatStatusLabel(rowResult.status)}</td>
                        <td>{displayName}</td>
                        <td>{details}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </form>
    </section>
  );
}
