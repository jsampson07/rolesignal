import { FormEvent, useEffect, useState } from "react";

export type CompanySourceRegistrationProvider = "greenhouse" | "lever" | "ashby";

type CompanySourceRegisterFormProps = {
  selectedCompanyId: string | null;
  isLoadingSources: boolean;
  isRegistering: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  inputResetKey: number;
  onRegister: (input: string, provider: CompanySourceRegistrationProvider) => void;
};

const PROVIDER_COPY: Record<
  CompanySourceRegistrationProvider,
  {
    heading: string;
    selectPrompt: string;
    label: string;
    placeholder: string;
    hint: string;
    inputId: string;
  }
> = {
  greenhouse: {
    heading: "Register ATS source",
    selectPrompt: "Select a company to register an ATS source.",
    label: "Greenhouse board token or URL",
    placeholder: "stripe or https://boards.greenhouse.io/stripe",
    hint: "Enter a board token (e.g. stripe) or a Greenhouse boards URL.",
    inputId: "greenhouse-source-input",
  },
  lever: {
    heading: "Register ATS source",
    selectPrompt: "Select a company to register an ATS source.",
    label: "Lever site slug or URL",
    placeholder: "acme or https://jobs.lever.co/acme",
    hint: "Enter a site slug (e.g. acme) or a jobs.lever.co URL.",
    inputId: "lever-source-input",
  },
  ashby: {
    heading: "Register ATS source",
    selectPrompt: "Select a company to register an ATS source.",
    label: "Ashby job board slug or URL",
    placeholder: "exampleco or https://jobs.ashbyhq.com/exampleco",
    hint: "Enter a board slug (e.g. exampleco) or a jobs.ashbyhq.com URL.",
    inputId: "ashby-source-input",
  },
};

export function CompanySourceRegisterForm({
  selectedCompanyId,
  isLoadingSources,
  isRegistering,
  errorMessage,
  successMessage,
  inputResetKey,
  onRegister,
}: CompanySourceRegisterFormProps) {
  const [input, setInput] = useState("");
  const [provider, setProvider] = useState<CompanySourceRegistrationProvider>("greenhouse");

  useEffect(() => {
    setInput("");
  }, [selectedCompanyId, inputResetKey]);

  const copy = PROVIDER_COPY[provider];
  const trimmedInput = input.trim();
  const isSubmitDisabled =
    selectedCompanyId === null ||
    trimmedInput.length === 0 ||
    isRegistering ||
    isLoadingSources;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitDisabled) {
      return;
    }

    onRegister(trimmedInput, provider);
  };

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">{copy.heading}</h2>

      {selectedCompanyId === null ? (
        <p className="admin-panel__message">{copy.selectPrompt}</p>
      ) : (
        <form className="admin-register-form" onSubmit={handleSubmit}>
          <label className="admin-field" htmlFor="source-provider">
            <span className="admin-field__label">Provider</span>
            <select
              id="source-provider"
              className="admin-field__input"
              value={provider}
              disabled={isRegistering || isLoadingSources}
              onChange={(event) =>
                setProvider(event.target.value as CompanySourceRegistrationProvider)
              }
            >
              <option value="greenhouse">Greenhouse</option>
              <option value="lever">Lever</option>
              <option value="ashby">Ashby</option>
            </select>
          </label>

          <label className="admin-field" htmlFor={copy.inputId}>
            <span className="admin-field__label">{copy.label}</span>
            <input
              id={copy.inputId}
              className="admin-field__input"
              type="text"
              value={input}
              disabled={isRegistering || isLoadingSources}
              onChange={(event) => setInput(event.target.value)}
              placeholder={copy.placeholder}
            />
          </label>
          <p className="admin-panel__hint">{copy.hint}</p>
          <button className="admin-button" type="submit" disabled={isSubmitDisabled}>
            {isRegistering ? "Registering…" : "Register source"}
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
