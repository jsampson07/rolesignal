import { FormEvent, useId, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { AppliedJobsRequestError, markJobApplied } from "../api/applied-jobs.js";
import { AuthRequestError } from "../api/auth.js";
import { useAuth } from "../context/AuthContext.js";
import {
  SAVE_APPLIED_AUTH_BANNER,
  SAVE_APPLIED_AUTH_REASON,
  clearPendingAppliedJobId,
  readPendingAppliedJobId,
  stashAppliedMarkSuccess,
  type SaveAppliedAuthLocationState,
} from "../utils/pendingAppliedJob.js";
import { prepareSearchRestoreAfterAuth } from "../utils/searchRestore.js";

function isSaveAppliedAuthState(state: unknown): state is SaveAppliedAuthLocationState {
  return (
    state !== null &&
    typeof state === "object" &&
    "reason" in state &&
    (state as SaveAppliedAuthLocationState).reason === SAVE_APPLIED_AUTH_REASON
  );
}

async function completePendingAppliedJobMark(): Promise<boolean> {
  const pendingJobId = readPendingAppliedJobId();
  if (pendingJobId === null) {
    return false;
  }

  try {
    await markJobApplied(pendingJobId);
    return true;
  } catch (error) {
    if (!(error instanceof AppliedJobsRequestError)) {
      throw error;
    }
    // Auth succeeded; applied mark can be retried later from search.
    return false;
  } finally {
    clearPendingAppliedJobId();
  }
}

export function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { register } = useAuth();
  const emailInputId = useId();
  const passwordInputId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const showSaveAppliedBanner = isSaveAppliedAuthState(location.state);
  const loginState = showSaveAppliedBanner
    ? ({ reason: SAVE_APPLIED_AUTH_REASON } satisfies SaveAppliedAuthLocationState)
    : undefined;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await register({ email, password });
      const marked = await completePendingAppliedJobMark();
      if (marked) {
        stashAppliedMarkSuccess();
      }
      await prepareSearchRestoreAfterAuth();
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
        {showSaveAppliedBanner ? (
          <p className="auth-page__banner" role="status">
            {SAVE_APPLIED_AUTH_BANNER}
          </p>
        ) : (
          <p className="auth-page__intro">
            Register with your email and a password of at least 8 characters.
          </p>
        )}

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
          Already have an account?{" "}
          <Link to="/login" state={loginState}>
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
