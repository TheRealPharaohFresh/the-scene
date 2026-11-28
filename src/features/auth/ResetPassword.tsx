import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SubmitButton } from "../../components/ui/Button";
import { completePasswordReset } from "./authService";
import "./auth.css";

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const mode = searchParams.get("mode");
  const oobCode = searchParams.get("oobCode");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const hasValidLink = mode === "resetPassword" && Boolean(oobCode);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!oobCode) {
      setError("This password reset link is invalid or incomplete. Request a new one.");
      return;
    }
    if (password !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    if (submitting) return;

    try {
      setSubmitting(true);
      await completePasswordReset(oobCode, password);
      setComplete(true);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Unable to reset your password.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page auth-page--single">
      <section className="auth-card" aria-labelledby="reset-password-heading">
        <p className="auth-card__eyebrow">Account recovery</p>
        <h1 id="reset-password-heading">Choose a new password</h1>
        {!hasValidLink ? (
          <>
            <p role="alert" className="auth-feedback">
              This password reset link is invalid or incomplete. Request a new one.
            </p>
            <Link to="/login">Return to sign in</Link>
          </>
        ) : complete ? (
          <>
            <p role="status" className="auth-feedback auth-feedback--success">
              Your password has been updated. Sign in with your new password.
            </p>
            <Link to="/login">Return to sign in</Link>
          </>
        ) : (
          <>
            <p className="auth-card__intro">Enter and confirm your new password below.</p>
            <form className="auth-form" onSubmit={handleSubmit}>
              <input
                type="password"
                aria-label="New password"
                autoComplete="new-password"
                minLength={6}
                required
                className="auth-input"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <input
                type="password"
                aria-label="Confirm new password"
                autoComplete="new-password"
                minLength={6}
                required
                className="auth-input"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
              <SubmitButton disabled={submitting}>
                {submitting ? "Updating password..." : "Update password"}
              </SubmitButton>
            </form>
            {error ? <p role="alert" className="auth-feedback">{error}</p> : null}
          </>
        )}
      </section>
    </main>
  );
}
