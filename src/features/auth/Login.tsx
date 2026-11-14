import React, { useState } from "react";
import { LoginButton } from "../../components/ui/Button";
import { useNavigate } from "react-router-dom";
import { loginUser, sendPasswordReset } from "./authService";
import { Link } from "react-router-dom";
import "./auth.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResetMessage("");
    if (submitting) return;

    if (!email || !password) {
      setError("Please enter both email and password.");
      return;
    }

    try {
      setSubmitting(true);
      const user = await loginUser({ email, password });
      const destination = user.profileComplete ? "/discover" : "/create-profile";
      navigate(destination, { replace: true });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResetMessage("");
    if (sendingReset) return;
    if (!resetEmail.trim()) {
      setError("Please enter your email address.");
      return;
    }

    try {
      setSendingReset(true);
      await sendPasswordReset(resetEmail);
      setResetMessage("If an account with that email exists, a password reset email has been sent.");
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Unable to send a password reset email.");
    } finally {
      setSendingReset(false);
    }
  };
  return (
    <div className="auth-page">
      <aside className="auth-story">
        <Link className="auth-story__brand" to="/login">
          <span className="auth-story__mark" aria-hidden="true">S</span>
          THE SCENE
        </Link>
        <div className="auth-story__content">
          <p className="auth-story__eyebrow">A home for the ones who make it</p>
          <h2 className="auth-story__headline">Your next story starts <span>together.</span></h2>
          <p className="auth-story__description">
            Find your people, build your network, and make room for what comes next.
          </p>
        </div>
        <p className="auth-story__footer">CREATIVITY IS BETTER IN COMPANY</p>
      </aside>
      <section className="auth-card" aria-labelledby="login-heading">
        <p className="auth-card__eyebrow">Welcome back</p>
        <h1 id="login-heading">Sign in</h1>
        <p className="auth-card__intro">
          Pick up where your creative circle left off.
        </p>
        <form className="auth-form" onSubmit={handleLogin}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            required
            className="auth-input"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            aria-label="Password"
            autoComplete="current-password"
            required
            className="auth-input"
          />
          <div className="auth-form__actions">
            <LoginButton disabled={submitting}>{submitting ? "Signing in..." : "Login"}</LoginButton>
          </div>
        </form>

        <button
          className="auth-forgot"
          type="button"
          onClick={() => setShowForgotPassword((prev) => !prev)}
        >
          Forgot password?
        </button>

        {showForgotPassword ? (
          <form className="auth-form auth-form--reset" onSubmit={handleForgotPassword}>
            <input
              type="email"
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="Enter your email"
              aria-label="Email for password reset"
              autoComplete="email"
              required
              className="auth-input"
            />
            <button
              type="submit"
              disabled={sendingReset}
            >
              {sendingReset ? "Sending..." : "Send reset link"}
            </button>
          </form>
        ) : null}

        {error ? (
          <p role="alert" className="auth-feedback">{error}</p>
        ) : null}
        {resetMessage ? (
          <p role="status" className="auth-feedback auth-feedback--success">{resetMessage}</p>
        ) : null}
        <p className="auth-card__footer">New to The Scene? <Link to="/register">Create an account</Link></p>
      </section>
    </div>
  );
}
