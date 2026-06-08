import { FormEvent, useId, useState } from "react";

type SaveSearchFormProps = {
  isOpen: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  onSave: (name: string) => void;
  onCancel: () => void;
};

export function SaveSearchForm({
  isOpen,
  isSaving,
  errorMessage,
  onSave,
  onCancel,
}: SaveSearchFormProps) {
  const [name, setName] = useState("");
  const nameInputId = useId();

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(name);
    setName("");
  };

  const handleCancel = () => {
    setName("");
    onCancel();
  };

  return (
    <div className="save-search-form">
      <form className="save-search-form__inner" onSubmit={handleSubmit}>
        <label className="save-search-form__label" htmlFor={nameInputId}>
          Name (optional)
        </label>
        <input
          id={nameInputId}
          className="save-search-form__input"
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Entry-level SWE at Acme"
          autoComplete="off"
          disabled={isSaving}
        />

        {errorMessage ? (
          <p className="save-search-form__message save-search-form__message--error" role="alert">
            {errorMessage}
          </p>
        ) : null}

        <div className="save-search-form__actions">
          <button
            className="search-form__button search-form__button--secondary"
            type="button"
            onClick={handleCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button className="search-form__button" type="submit" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
