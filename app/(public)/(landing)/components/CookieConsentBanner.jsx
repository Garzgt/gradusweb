"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import styles from "./CookieConsentBanner.module.css";

const STORAGE_KEY = "gradus_cookie_consent_v1";
const CONSENT_COOKIE_KEY = "gradus_cookie_consent";
const FALLBACK_DELAY_MS = 4200;
const REDUCED_MOTION_DELAY_MS = 500;

const defaultPreferences = {
  essential: true,
  analytics: false,
  personalization: false,
};

function safeReadStoredConsent() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function persistConsent(mode, preferences) {
  if (typeof window === "undefined") {
    return;
  }

  const payload = {
    mode,
    preferences: {
      ...preferences,
      essential: true,
    },
    timestamp: new Date().toISOString(),
    version: 1,
  };

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage failures; cookie fallback still keeps a lightweight decision marker.
  }

  document.cookie = `${CONSENT_COOKIE_KEY}=${encodeURIComponent(mode)}; Max-Age=31536000; Path=/; SameSite=Lax`;
}

export default function CookieConsentBanner() {
  const [isVisible, setIsVisible] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [preferences, setPreferences] = useState(defaultPreferences);
  const shownRef = useRef(false);

  useEffect(() => {
    if (safeReadStoredConsent()) {
      return undefined;
    }

    let fallbackTimerId;
    let reducedMotionTimerId;
    let preloaderNode;

    const showBanner = () => {
      if (shownRef.current) {
        return;
      }

      shownRef.current = true;
      setIsVisible(true);
    };

    const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const preloaderElement = document.querySelector('[data-landing-preloader="true"]');

    if (reduceMotionQuery.matches || !preloaderElement) {
      reducedMotionTimerId = window.setTimeout(showBanner, REDUCED_MOTION_DELAY_MS);
    } else {
      preloaderNode = preloaderElement;

      const onPreloaderAnimationEnd = (event) => {
        if (event.animationName === "preloaderFadeOut") {
          showBanner();
        }
      };

      preloaderNode.addEventListener("animationend", onPreloaderAnimationEnd);

      fallbackTimerId = window.setTimeout(showBanner, FALLBACK_DELAY_MS);

      return () => {
        preloaderNode?.removeEventListener("animationend", onPreloaderAnimationEnd);

        if (fallbackTimerId) {
          window.clearTimeout(fallbackTimerId);
        }

        if (reducedMotionTimerId) {
          window.clearTimeout(reducedMotionTimerId);
        }
      };
    }

    return () => {
      if (fallbackTimerId) {
        window.clearTimeout(fallbackTimerId);
      }

      if (reducedMotionTimerId) {
        window.clearTimeout(reducedMotionTimerId);
      }
    };
  }, []);

  const handleRejectNonEssential = () => {
    const next = {
      ...defaultPreferences,
      analytics: false,
      personalization: false,
    };

    persistConsent("reject_non_essential", next);
    setIsVisible(false);
  };

  const handleAcceptAll = () => {
    const next = {
      ...defaultPreferences,
      analytics: true,
      personalization: true,
    };

    persistConsent("accept_all", next);
    setIsVisible(false);
  };

  const handleSavePreferences = () => {
    persistConsent("custom", preferences);
    setIsVisible(false);
  };

  if (!isVisible) {
    return null;
  }

  return (
    <aside aria-live="polite" className={styles.shell}>
      <section
        aria-describedby="cookie-consent-description"
        aria-labelledby="cookie-consent-title"
        className={styles.panel}
        role="dialog"
      >
        <header className={styles.header}>
          <span aria-hidden="true" className={styles.logoWrap}>
            <Image
              alt="GRADUS logo"
              className={styles.logoImage}
              height={42}
              src="/images/gradus-logo-new.png"
              width={42}
            />
          </span>

          <div className={styles.headText}>
            <p className={styles.kicker}>GRADUS Cookie Settings</p>
            <h2 id="cookie-consent-title">Your privacy, your choice.</h2>
          </div>
        </header>

        <p className={styles.description} id="cookie-consent-description">
          We use essential cookies to keep core features secure and reliable. Optional cookies help
          us understand usage patterns and improve your experience.
        </p>

        <p className={styles.policyText}>
          Read our <a href="/legal/privacy">Privacy Policy</a> for full details.
        </p>

        <button
          aria-expanded={showPreferences}
          className={styles.manageButton}
          onClick={() => setShowPreferences((prev) => !prev)}
          type="button"
        >
          {showPreferences ? "Hide Preferences" : "Manage Preferences"}
        </button>

        {showPreferences ? (
          <div className={styles.preferences}>
            <label className={styles.preferenceRow}>
              <span>
                <strong className={styles.preferenceTitle}>Essential Cookies</strong>
                <small className={styles.preferenceHint}>Required for security and core behavior.</small>
              </span>
              <input checked disabled type="checkbox" />
            </label>

            <label className={styles.preferenceRow}>
              <span>
                <strong className={styles.preferenceTitle}>Analytics Cookies</strong>
                <small className={styles.preferenceHint}>Help us measure and improve page experience.</small>
              </span>
              <input
                checked={preferences.analytics}
                onChange={(event) => {
                  setPreferences((prev) => ({
                    ...prev,
                    analytics: event.target.checked,
                  }));
                }}
                type="checkbox"
              />
            </label>

            <label className={styles.preferenceRow}>
              <span>
                <strong className={styles.preferenceTitle}>Personalization Cookies</strong>
                <small className={styles.preferenceHint}>Remember display choices for smoother revisits.</small>
              </span>
              <input
                checked={preferences.personalization}
                onChange={(event) => {
                  setPreferences((prev) => ({
                    ...prev,
                    personalization: event.target.checked,
                  }));
                }}
                type="checkbox"
              />
            </label>
          </div>
        ) : null}

        <div className={styles.actions}>
          <button className={styles.rejectButton} onClick={handleRejectNonEssential} type="button">
            Reject Non-Essential
          </button>
          <button className={styles.acceptButton} onClick={handleAcceptAll} type="button">
            Accept All
          </button>
        </div>

        {showPreferences ? (
          <button className={styles.saveButton} onClick={handleSavePreferences} type="button">
            Save Preferences
          </button>
        ) : null}
      </section>
    </aside>
  );
}
