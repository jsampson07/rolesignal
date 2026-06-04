import { FormEvent, useEffect, useState } from "react";

type CompanySourceRegisterFormProps = {
  selectedCompanyId: string | null;
  isLoadingSources: boolean;
  isRegistering: boolean;
  errorMessage: string | null;
  successMessage: string | null;
  inputResetKey: number;
  onRegister: (input: string) => void;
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

  useEffect(() => {
    setInput("");
  }, [selectedCompanyId, inputResetKey]);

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

    onRegister(trimmedInput);
  };

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__heading">Register Greenhouse source</h2>

      {selectedCompanyId === null ? (
        <p className="admin-panel__message">Select a company to register a Greenhouse source.</p>
      ) : (
        <form className="admin-register-form" onSubmit={handleSubmit}>
          <label className="admin-field" htmlFor="greenhouse-source-input">
            <span className="admin-field__label">Greenhouse board token or URL</span>
            <input
              id="greenhouse-source-input"
              className="admin-field__input"
              type="text"
              value={input}
              disabled={isRegistering || isLoadingSources}
              onChange={(event) => setInput(event.target.value)}
              placeholder="stripe or https://boards.greenhouse.io/stripe"
            />
          </label>
          <p className="admin-panel__hint">
            Enter a board token (e.g. stripe) or a Greenhouse boards URL.
          </p>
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
