import { FormEvent, useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { AuthRequestError } from "../api/auth.js";
import { useAuth } from "../context/AuthContext.js";

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const emailInputId = useId();
  const passwordInputId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await register({ email, password });
      navigate("/");
    } catch (error) {
      setErrorMessage(
        error instanceof AuthRequestError
          ? error.message
          : "Registration failed. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-page__panel">
        <h1 className="auth-page__title">Create account</h1>
        <p className="auth-page__intro">Register with your email and a password of at least 8 characters.</p>

        <form className="search-form auth-page__form" onSubmit={handleSubmit}>
          <label className="search-form__label" htmlFor={emailInputId}>
            Email
          </label>
          <input
            id={emailInputId}
            className="search-form__input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isSubmitting}
            required
          />

          <label className="search-form__label" htmlFor={passwordInputId}>
            Password
          </label>
          <input
            id={passwordInputId}
            className="search-form__input"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={isSubmitting}
            minLength={8}
            required
          />

          {errorMessage ? (
            <p className="save-search-form__message save-search-form__message--error" role="alert">
              {errorMessage}
            </p>
          ) : null}

          <button className="search-form__button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Creating account…" : "Create account"}
          </button>
        </form>

        <p className="auth-page__footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
