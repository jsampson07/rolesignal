import { FormEvent, useEffect, useState } from "react";

import type { CompanyResponse } from "../../types/search.js";

export type CompanyEditFormValues = {
  name: string;
  websiteUrl: string | null;
  careersUrl: string | null;
};

type CompanyEditPanelProps = {
  company: CompanyResponse | null;
  isUpdating: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  onSave: (values: CompanyEditFormValues) => void;
};

export function CompanyEditPanel({
  company,
  isUpdating,
  errorMessage,
  successMessage,
  onSave,
}: CompanyEditPanelProps) {
  const [name, setName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [careersUrl, setCareersUrl] = useState("");

  useEffect(() => {
    if (company === null) {
      setName("");
      setWebsiteUrl("");
      setCareersUrl("");
      return;
    }

    setName(company.name);
    setWebsiteUrl(company.websiteUrl ?? "");
    setCareersUrl(company.careersUrl ?? "");
  }, [company?.id, company?.updatedAt, company?.name, company?.websiteUrl, company?.careersUrl]);

  const trimmedName = name.trim();
  const isSubmitDisabled = company === null || trimmedName.length === 0 || isUpdating;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitDisabled) {
      return;
    }

    const trimmedWebsiteUrl = websiteUrl.trim();
    const trimmedCareersUrl = careersUrl.trim();

    onSave({
      name: trimmedName,
      websiteUrl: trimmedWebsiteUrl.length > 0 ? trimmedWebsiteUrl : null,
      careersUrl: trimmedCareersUrl.length > 0 ? trimmedCareersUrl : null,
    });
  };

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">Edit company</h2>

      {company === null ? (
        <p className="admin-panel__message">Select a company to edit its metadata.</p>
      ) : (
        <form className="admin-register-form" onSubmit={handleSubmit}>
          <dl className="admin-meta admin-meta--compact">
            <div>
              <dt>Slug</dt>
              <dd>{company.slug}</dd>
            </div>
          </dl>
          <p className="admin-panel__hint">Slug stays the same when the company name changes.</p>

          <label className="admin-field" htmlFor="edit-company-name">
            <span className="admin-field__label">Company name</span>
            <input
              id="edit-company-name"
              className="admin-field__input"
              type="text"
              value={name}
              disabled={isUpdating}
              onChange={(event) => setName(event.target.value)}
            />
          </label>

          <label className="admin-field" htmlFor="edit-company-website-url">
            <span className="admin-field__label">Website URL (optional)</span>
            <input
              id="edit-company-website-url"
              className="admin-field__input"
              type="text"
              value={websiteUrl}
              disabled={isUpdating}
              onChange={(event) => setWebsiteUrl(event.target.value)}
              placeholder="https://acme.example"
            />
          </label>

          <label className="admin-field" htmlFor="edit-company-careers-url">
            <span className="admin-field__label">Careers URL (optional)</span>
            <input
              id="edit-company-careers-url"
              className="admin-field__input"
              type="text"
              value={careersUrl}
              disabled={isUpdating}
              onChange={(event) => setCareersUrl(event.target.value)}
              placeholder="https://acme.example/careers"
            />
          </label>
          <p className="admin-panel__hint">
            Company careers page for source discovery. Clear the field to remove the URL.
          </p>

          <button className="admin-button" type="submit" disabled={isSubmitDisabled}>
            {isUpdating ? "Saving…" : "Save changes"}
          </button>

          {errorMessage ? (
            <p className="admin-panel__message admin-panel__message--error" role="alert">
              {errorMessage}
            </p>
          ) : null}

          {successMessage ? (
            <p className="admin-panel__message admin-panel__message--success" role="status">
              {successMessage}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
