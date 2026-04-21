"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { confirmPasswordReset } from "../services/resetPasswordService";
import styles from "../page.module.css";

async function validateResetToken(token) {
  const res = await fetch("/api/auth/validate-reset-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });

  return res.ok;
}

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [validatingToken, setValidatingToken] = useState(Boolean(token));
  const [tokenValid, setTokenValid] = useState(Boolean(token));

  useEffect(() => {
    let alive = true;

    async function runValidation() {
      if (!token) {
        setValidatingToken(false);
        setTokenValid(false);
        return;
      }

      setValidatingToken(true);
      const isValid = await validateResetToken(token);

      if (alive) {
        setTokenValid(isValid);
        setValidatingToken(false);
      }
    }

    runValidation();

    return () => {
      alive = false;
    };
  }, [token]);

  if (!token || (!validatingToken && !tokenValid)) {
    return (
      <div className={styles.invalidPanel} role="alert">
        <p className={styles.invalidText}>
          This reset link is invalid or has expired. Please request a new one.
        </p>
        <a href="/forgot-password" className={styles.submitBtn}>
          Request New Link
        </a>
      </div>
    );
  }

  if (validatingToken) {
    return (
      <div className={styles.successPanel} role="status" aria-live="polite">
        <p className={styles.successBody}>Validating reset link…</p>
      </div>
    );
  }

  if (done) {
    return (
      <div className={styles.successPanel} role="status" aria-live="polite">
        <div className={styles.successIcon} aria-hidden="true">✓</div>
        <h2 className={styles.successTitle}>Password updated</h2>
        <p className={styles.successBody}>
          Your admin password has been updated successfully. You can now sign in with your new password.
        </p>
        <a href="/login" className={styles.submitBtn}>
          Go to Sign In
        </a>
      </div>
    );
  }

  function handleCapsKey(e) {
    setCapsLock(e.getModifierState("CapsLock"));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await confirmPasswordReset(token, password);
      setDone(true);
    } catch (err) {
      const message = err.message ?? "Something went wrong. Please try again.";
      setError(message);

      if (message.toLowerCase().includes("invalid") || message.toLowerCase().includes("expired")) {
        setTokenValid(false);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      {error && (
        <div role="alert" className={styles.formError} aria-live="assertive">
          {error}
        </div>
      )}

      <div className={styles.fieldGroup}>
        <label htmlFor="new-password" className={styles.fieldLabel}>
          New Password
        </label>
        <div className={styles.passwordWrapper}>
          <input
            id="new-password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={handleCapsKey}
            onKeyUp={handleCapsKey}
            autoComplete="new-password"
            required
            disabled={loading}
            className={`${styles.fieldInput} ${styles.fieldInputPassword}`}
            aria-required="true"
            aria-describedby={capsLock ? "caps-warn" : undefined}
            minLength={8}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className={styles.passwordToggle}
            aria-label={showPassword ? "Hide password" : "Show password"}
            disabled={loading}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        {capsLock && (
          <p id="caps-warn" role="alert" className={styles.capsWarning}>
            Caps Lock is on
          </p>
        )}
        <p className={styles.hint}>Minimum 8 characters.</p>
      </div>

      <div className={styles.fieldGroup}>
        <label htmlFor="confirm-password" className={styles.fieldLabel}>
          Confirm New Password
        </label>
        <div className={styles.passwordWrapper}>
          <input
            id="confirm-password"
            type={showConfirm ? "text" : "password"}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            required
            disabled={loading}
            className={`${styles.fieldInput} ${styles.fieldInputPassword}`}
            aria-required="true"
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            className={styles.passwordToggle}
            aria-label={showConfirm ? "Hide password" : "Show password"}
            disabled={loading}
          >
            {showConfirm ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={loading || !tokenValid}
        className={styles.submitBtn}
        aria-busy={loading}
      >
        {loading ? (
          <>
            <span className={styles.spinner} aria-hidden="true" />
            Updating…
          </>
        ) : (
          "Set New Password"
        )}
      </button>
    </form>
  );
}
