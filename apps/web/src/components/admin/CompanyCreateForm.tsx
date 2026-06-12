import { FormEvent, useEffect, useState } from "react";

export type CompanyCreateFormValues = {
  name: string;
  slug?: string;
  websiteUrl?: string | null;
  careersUrl?: string | null;
};

type CompanyCreateFormProps = {
  isCreating: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  formResetKey: number;
  onCreate: (values: CompanyCreateFormValues) => void;
};

export function CompanyCreateForm({
  isCreating,
  errorMessage,
  successMessage,
  formResetKey,
  onCreate,
}: CompanyCreateFormProps) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [careersUrl, setCareersUrl] = useState("");

  useEffect(() => {
    setName("");
    setSlug("");
    setWebsiteUrl("");
    setCareersUrl("");
  }, [formResetKey]);

  const trimmedName = name.trim();
  const isSubmitDisabled = trimmedName.length === 0 || isCreating;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitDisabled) {
      return;
    }

    const values: CompanyCreateFormValues = { name: trimmedName };

    const trimmedSlug = slug.trim();
    if (trimmedSlug.length > 0) {
      values.slug = trimmedSlug;
    }

    const trimmedWebsiteUrl = websiteUrl.trim();
    if (trimmedWebsiteUrl.length > 0) {
      values.websiteUrl = trimmedWebsiteUrl;
    }

    const trimmedCareersUrl = careersUrl.trim();
    if (trimmedCareersUrl.length > 0) {
      values.careersUrl = trimmedCareersUrl;
    }

    onCreate(values);
  };

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">Create company</h2>

      <form className="admin-register-form" onSubmit={handleSubmit}>
        <label className="admin-field" htmlFor="company-name">
          <span className="admin-field__label">Company name</span>
          <input
            id="company-name"
            className="admin-field__input"
            type="text"
            value={name}
            disabled={isCreating}
            onChange={(event) => setName(event.target.value)}
            placeholder="Acme Corp"
          />
        </label>

        <label className="admin-field" htmlFor="company-slug">
          <span className="admin-field__label">Slug (optional)</span>
          <input
            id="company-slug"
            className="admin-field__input"
            type="text"
            value={slug}
            disabled={isCreating}
            onChange={(event) => setSlug(event.target.value)}
            placeholder="acme-corp"
          />
        </label>
        <p className="admin-panel__hint">
          Leave blank to derive a slug from the company name.
        </p>

        <label className="admin-field" htmlFor="company-website-url">
          <span className="admin-field__label">Website URL (optional)</span>
          <input
            id="company-website-url"
            className="admin-field__input"
            type="text"
            value={websiteUrl}
            disabled={isCreating}
            onChange={(event) => setWebsiteUrl(event.target.value)}
            placeholder="https://acme.example"
          />
        </label>

        <label className="admin-field" htmlFor="company-careers-url">
          <span className="admin-field__label">Careers URL (optional)</span>
          <input
            id="company-careers-url"
            className="admin-field__input"
            type="text"
            value={careersUrl}
            disabled={isCreating}
            onChange={(event) => setCareersUrl(event.target.value)}
            placeholder="https://acme.example/careers"
          />
        </label>
        <p className="admin-panel__hint">
          Company careers page for future ATS source discovery.
        </p>

        <button className="admin-button" type="submit" disabled={isSubmitDisabled}>
          {isCreating ? "Creating…" : "Create company"}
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
    </section>
  );
}
