import { FormEvent, useEffect, useState } from "react";

export type CompanyCreateFormValues = {
  name: string;
  slug?: string;
  websiteUrl?: string | null;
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

  useEffect(() => {
    setName("");
    setSlug("");
    setWebsiteUrl("");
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
