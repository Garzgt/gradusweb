"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { login } from "../services/authService";
import styles from "../page.module.css";

export default function LoginForm() {
  const router = useRouter();
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const recaptchaContainerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const scriptLoadedRef = useRef(false);

  const renderWidget = useCallback(() => {
    if (!siteKey) {
      setError("Login verification is unavailable. Missing NEXT_PUBLIC_RECAPTCHA_SITE_KEY.");
      return;
    }

    if (
      recaptchaContainerRef.current &&
      window.grecaptcha?.render &&
      widgetIdRef.current === null
    ) {
      widgetIdRef.current = window.grecaptcha.render(recaptchaContainerRef.current, {
        sitekey: siteKey,
      });
    }
  }, [siteKey]);

  useEffect(() => {
    if (!siteKey) {
      setError("Login verification is unavailable. Missing NEXT_PUBLIC_RECAPTCHA_SITE_KEY.");
      return;
    }

    if (scriptLoadedRef.current) return;
    scriptLoadedRef.current = true;

    window.__gradusRecaptchaReady = renderWidget;

    if (window.grecaptcha?.render) {
      renderWidget();
      return;
    }

    const script = document.createElement("script");
    script.src =
      "https://www.google.com/recaptcha/api.js?onload=__gradusRecaptchaReady&render=explicit";
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      setError("Could not load reCAPTCHA. Check network, domain settings, or browser privacy extensions.");
    };
    document.head.appendChild(script);

    return () => {
      delete window.__gradusRecaptchaReady;
    };
  }, [renderWidget, siteKey]);

  function handlePasswordKeyEvent(e) {
    setCapsLock(e.getModifierState("CapsLock"));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const captchaToken =
      widgetIdRef.current !== null
        ? window.grecaptcha?.getResponse(widgetIdRef.current)
        : null;

    if (!captchaToken) {
      setError("Please complete the reCAPTCHA verification.");
      return;
    }

    setLoading(true);
    try {
      const result = await login({ email, password, captchaToken, rememberMe });
      router.push(result.redirectTo);
    } catch (err) {
      setError(
        err.message ?? "Invalid credentials or verification failed. Please try again."
      );
      if (widgetIdRef.current !== null) {
        window.grecaptcha?.reset(widgetIdRef.current);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={styles.form} noValidate>
      <div className={styles.fieldGroup}>
        <label htmlFor="admin-email" className={styles.fieldLabel}>
          School Email
        </label>
        <input
          id="admin-email"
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

      <div className={styles.fieldGroup}>
        <label htmlFor="admin-password" className={styles.fieldLabel}>
          Password
        </label>
        <div className={styles.passwordWrapper}>
          <input
            id="admin-password"
            type={showPassword ? "text" : "password"}
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={handlePasswordKeyEvent}
            onKeyUp={handlePasswordKeyEvent}
            autoComplete="current-password"
            required
            disabled={loading}
            className={`${styles.fieldInput} ${styles.fieldInputPassword}`}
            aria-required="true"
            aria-describedby={capsLock ? "caps-warning" : undefined}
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
          <p id="caps-warning" role="alert" className={styles.capsWarning}>
            Caps Lock is on
          </p>
        )}
        {error && (
          <div role="alert" className={styles.formError} aria-live="assertive">
            {error}
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={loading || !siteKey}
        className={styles.submitBtn}
        aria-busy={loading}
      >
        {loading ? (
          <>
            <span className={styles.spinner} aria-hidden="true" />
            Signing in…
          </>
        ) : (
          "Sign In"
        )}
      </button>

      <div className={styles.optionsRow}>
        <label className={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            disabled={loading}
            className={styles.checkbox}
          />
          Remember me
        </label>
        <a href="/forgot-password" className={styles.forgotLink}>
          Forgot password?
        </a>
      </div>

      <div className={styles.recaptchaWrap}>
        <div ref={recaptchaContainerRef} />
      </div>
    </form>
  );
}
