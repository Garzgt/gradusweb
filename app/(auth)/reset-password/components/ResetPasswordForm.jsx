"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { confirmPasswordReset } from "../services/resetPasswordService";
import styles from "../page.module.css";

async function validateResetToken(token) {
  const res = await fetch("/api/auth/validate-reset-token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (!res.ok) return { valid: false, app_role: null };
  const data = await res.json();
  return { valid: true, app_role: data.app_role ?? null };
}

export default function ResetPasswordForm() {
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
  const [appRole, setAppRole] = useState(null);

  useEffect(() => {
    let alive = true;
    async function runValidation() {
      if (!token) { setValidatingToken(false); setTokenValid(false); return; }
      setValidatingToken(true);
      const { valid, app_role } = await validateResetToken(token);
      if (alive) { setTokenValid(valid); setAppRole(app_role); setValidatingToken(false); }
    }
    runValidation();
    return () => { alive = false; };
  }, [token]);

  // ── Invalid / expired token ──────────────────────────────
  if (!token || (!validatingToken && !tokenValid)) {
    return (
      <>
        <div className={styles.cardHeader}>
          <a href="/login" className={styles.brandMark}>GRADUS</a>
          <h1 className={styles.cardTitle}>Link expired</h1>
          <p className={styles.cardSubtitle}>This password link is invalid or has already been used.</p>
        </div>
        <div className={styles.invalidPanel} role="alert">
          <p className={styles.invalidText}>Please request a new link from your administrator.</p>
        </div>
      </>
    );
  }

  // ── Validating ───────────────────────────────────────────
  if (validatingToken) {
    return (
      <>
        <div className={styles.cardHeader}>
          <a href="/login" className={styles.brandMark}>GRADUS</a>
        </div>
        <p className={styles.cardSubtitle}>Validating link…</p>
      </>
    );
  }

  // ── Teacher success ──────────────────────────────────────
  if (done && appRole === "teacher") {
    return (
      <div className={styles.teacherSuccess} role="status" aria-live="polite">
        <div className={styles.teacherSuccessBanner}>
          <div className={styles.teacherSuccessCheckWrap} aria-hidden="true">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <p className={styles.teacherSuccessBannerLabel}>Account Ready</p>
        </div>
        <div className={styles.teacherSuccessBody}>
          <h2 className={styles.teacherSuccessTitle}>You&rsquo;re all set!</h2>
          <p className={styles.teacherSuccessSubtitle}>
            Your GRADUS teacher account password has been set. Here&rsquo;s what to do next:
          </p>
          <div className={styles.teacherSuccessSteps}>
            <div className={styles.teacherSuccessStep}>
              <span className={styles.teacherSuccessStepNum}>1</span>
              <div>
                <p className={styles.teacherSuccessStepTitle}>Open the GRADUS desktop app</p>
                <p className={styles.teacherSuccessStepSub}>Launch the app on your computer</p>
              </div>
            </div>
            <div className={styles.teacherSuccessStep}>
              <span className={styles.teacherSuccessStepNum}>2</span>
              <div>
                <p className={styles.teacherSuccessStepTitle}>Sign in with your credentials</p>
                <p className={styles.teacherSuccessStepSub}>Use your email and the password you just set</p>
              </div>
            </div>
          </div>
          <p className={styles.teacherSuccessNote}>
            You can close this browser tab.
          </p>
        </div>
      </div>
    );
  }

  // ── Admin / default success ──────────────────────────────
  if (done) {
    return (
      <>
        <div className={styles.cardHeader}>
          <a href="/login" className={styles.brandMark}>GRADUS</a>
          <h1 className={styles.cardTitle}>Password updated</h1>
        </div>
        <div className={styles.successPanel} role="status" aria-live="polite">
          <div className={styles.successIcon} aria-hidden="true">✓</div>
          <p className={styles.successBody}>
            Your password has been updated successfully. You can now sign in.
          </p>
          <a href="/login" className={styles.submitBtn}>Go to Sign In</a>
        </div>
      </>
    );
  }

  // ── Form ─────────────────────────────────────────────────
  function handleCapsKey(e) { setCapsLock(e.getModifierState("CapsLock")); }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 8) { setError("Password must be at least 8 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setLoading(true);
    try {
      await confirmPasswordReset(token, password);
      setDone(true);
    } catch (err) {
      const message = err.message ?? "Something went wrong. Please try again.";
      setError(message);
      if (message.toLowerCase().includes("invalid") || message.toLowerCase().includes("expired")) setTokenValid(false);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className={styles.cardHeader}>
        <a href="/login" className={styles.brandMark}>GRADUS</a>
        <h1 className={styles.cardTitle}>Set new password</h1>
        <p className={styles.cardSubtitle}>Choose a strong password for your account.</p>
      </div>

      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        {error && (
          <div role="alert" className={styles.formError} aria-live="assertive">{error}</div>
        )}

        <div className={styles.fieldGroup}>
          <label htmlFor="new-password" className={styles.fieldLabel}>New Password</label>
          <div className={styles.passwordWrapper}>
            <input id="new-password" type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={handleCapsKey} onKeyUp={handleCapsKey} autoComplete="new-password" required disabled={loading} className={`${styles.fieldInput} ${styles.fieldInputPassword}`} aria-required="true" aria-describedby={capsLock ? "caps-warn" : undefined} minLength={8} />
            <button type="button" onClick={() => setShowPassword((v) => !v)} className={styles.passwordToggle} aria-label={showPassword ? "Hide password" : "Show password"} disabled={loading}>
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
          {capsLock && <p id="caps-warn" role="alert" className={styles.capsWarning}>Caps Lock is on</p>}
          <p className={styles.hint}>Minimum 8 characters.</p>
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="confirm-password" className={styles.fieldLabel}>Confirm New Password</label>
          <div className={styles.passwordWrapper}>
            <input id="confirm-password" type={showConfirm ? "text" : "password"} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required disabled={loading} className={`${styles.fieldInput} ${styles.fieldInputPassword}`} aria-required="true" />
            <button type="button" onClick={() => setShowConfirm((v) => !v)} className={styles.passwordToggle} aria-label={showConfirm ? "Hide password" : "Show password"} disabled={loading}>
              {showConfirm ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading || !tokenValid} className={styles.submitBtn} aria-busy={loading}>
          {loading ? <><span className={styles.spinner} aria-hidden="true" />Updating…</> : "Set New Password"}
        </button>
      </form>
    </>
  );
}
