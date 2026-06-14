import type { CompanyResponse } from "../../types/search.js";

type CompanyPickerProps = {
  companies: CompanyResponse[];
  selectedCompanyId: string | null;
  selectedCareersUrl: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  onSelect: (companyId: string) => void;
};

export function CompanyPicker({
  companies,
  selectedCompanyId,
  selectedCareersUrl,
  isLoading,
  errorMessage,
  onSelect,
}: CompanyPickerProps) {
  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">Company</h2>

      {isLoading ? <p className="admin-panel__message">Loading companies…</p> : null}

      {!isLoading && errorMessage ? (
        <p className="admin-panel__message admin-panel__message--error" role="alert">
          {errorMessage}
        </p>
      ) : null}

      {!isLoading && !errorMessage && companies.length === 0 ? (
        <p className="admin-panel__message">No companies yet. Create one below.</p>
      ) : null}

      {!isLoading && !errorMessage && companies.length > 0 ? (
        <>
          <label className="admin-field">
            <span className="admin-field__label">Select a company</span>
            <select
              className="admin-field__select"
              value={selectedCompanyId ?? ""}
              onChange={(event) => onSelect(event.target.value)}
            >
              <option value="">Choose a company…</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>

          {selectedCompanyId !== null ? (
            <dl className="admin-meta admin-meta--compact">
              <div>
                <dt>Careers URL</dt>
                <dd>
                  {selectedCareersUrl !== null && selectedCareersUrl.trim().length > 0 ? (
                    <a href={selectedCareersUrl} target="_blank" rel="noopener noreferrer">
                      {selectedCareersUrl}
                    </a>
                  ) : (
                    <span className="admin-meta__muted">Not set</span>
                  )}
                </dd>
              </div>
            </dl>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
