"use client";

import { useState } from "react";
import { requestPasswordReset } from "../services/forgotPasswordService";
import styles from "../page.module.css";

const RESEND_COOLDOWN_SEC = 60;

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  function startCooldown() {
    setCooldown(RESEND_COOLDOWN_SEC);
    const interval = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) { clearInterval(interval); return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await requestPasswordReset(email);
      setSubmitted(true);
      startCooldown();
    } catch (err) {
      setError(err.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    if (cooldown > 0 || loading) return;
    setError("");
    setLoading(true);
    try {
      await requestPasswordReset(email);
      startCooldown();
    } catch (err) {
      setError(err.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className={styles.successPanel} role="status" aria-live="polite">
        <div className={styles.successIcon} aria-hidden="true">✓</div>
        <h2 className={styles.successTitle}>Check your email</h2>
        <p className={styles.successBody}>
          If <strong>{email}</strong> is associated with an admin account, you will receive a
          password reset link within a few minutes. The link expires in 15 minutes.
        </p>
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || loading}
          className={styles.resendBtn}
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : loading ? "Sending…" : "Resend email"}
        </button>
        {error && (
          <p role="alert" className={styles.formError}>
            {error}
          </p>
        )}
        <a href="/login" className={styles.backLink}>← Back to Sign In</a>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      {error && (
        <div role="alert" className={styles.formError} aria-live="assertive">
          {error}
        </div>
      )}

      <div className={styles.fieldGroup}>
        <label htmlFor="reset-email" className={styles.fieldLabel}>
          School Email
        </label>
        <input
          id="reset-email"
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
          disabled={loading}
          className={styles.fieldInput}
          placeholder="yourname@school.edu"
          aria-required="true"
        />
      </div>

      <button
        type="submit"
        disabled={loading || !email}
        className={styles.submitBtn}
        aria-busy={loading}
      >
        {loading ? (
          <>
            <span className={styles.spinner} aria-hidden="true" />
            Sending…
          </>
        ) : (
          "Send Reset Link"
        )}
      </button>

      <a href="/login" className={styles.backLink}>← Back to Sign In</a>
    </form>
  );
}
