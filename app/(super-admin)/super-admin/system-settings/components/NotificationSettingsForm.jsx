"use client";

import { useEffect, useState } from "react";
import styles from "../page.module.css";

const STORAGE_KEY = "gradus_notification_prefs";

const DEFAULTS = {
  scheduleConflict:    true,
  gradePostingReminder: true,
  termActivation:      true,
  systemAlert:         true,
  weeklyDigest:        false,
  lowLoadWarning:      true,
  publishAlert:        true,
};

export default function NotificationSettingsForm({ onSave }) {
  const [prefs, setPrefs] = useState(DEFAULTS);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setPrefs({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {}
  }, []);

  function setField(key, value) {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  function handleSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      setSaved(true);
      onSave?.("Notification preferences saved.", "success");
    } catch {
      onSave?.("Failed to save preferences.", "error");
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <span className={`${styles.sectionIconWrap} ${styles.sectionIconPurple}`}>
          <BellIcon />
        </span>
        <div>
          <p className={styles.sectionTitle}>Notification Preferences</p>
          <p className={styles.sectionSubtitle}>
            Configure which system events trigger in-app alerts for the Super Admin.
          </p>
        </div>
      </div>
      <div className={styles.sectionDivider} />
      <div className={styles.sectionBody}>

        <div className={styles.policyGroup}>
          <p className={styles.policyGroupTitle}>Schedule Alerts</p>
          <Toggle
            name="Schedule Conflict Detected"
            desc="Alert when a new unresolved schedule conflict is created."
            checked={prefs.scheduleConflict}
            onChange={(v) => setField("scheduleConflict", v)}
          />
          <Toggle
            name="Schedule Published"
            desc="Notify when a schedule is published for the active term."
            checked={prefs.publishAlert}
            onChange={(v) => setField("publishAlert", v)}
          />
          <Toggle
            name="Low Teaching Load Warning"
            desc="Warn when a teacher's assigned load is significantly below their maximum."
            checked={prefs.lowLoadWarning}
            onChange={(v) => setField("lowLoadWarning", v)}
          />
        </div>

        <div className={styles.policyGroup}>
          <p className={styles.policyGroupTitle}>Academic Term</p>
          <Toggle
            name="Term Activated"
            desc="Notify when a new academic term is set as active."
            checked={prefs.termActivation}
            onChange={(v) => setField("termActivation", v)}
          />
          <Toggle
            name="Grade Posting Reminder"
            desc="Remind when grade posting compliance is below 100% near the deadline."
            checked={prefs.gradePostingReminder}
            onChange={(v) => setField("gradePostingReminder", v)}
          />
        </div>

        <div className={styles.policyGroup}>
          <p className={styles.policyGroupTitle}>System</p>
          <Toggle
            name="System Alerts"
            desc="Show critical system-level warnings (database issues, auth errors)."
            checked={prefs.systemAlert}
            onChange={(v) => setField("systemAlert", v)}
          />
          <Toggle
            name="Weekly Digest"
            desc="Receive a weekly summary of system activity and statistics."
            checked={prefs.weeklyDigest}
            onChange={(v) => setField("weeklyDigest", v)}
          />
        </div>

      </div>

      <div className={styles.saveBar}>
        <div className={styles.saveBarLeft}>
          {saved ? (
            <span className={styles.savedBadge}><CheckIcon /> Saved to this device</span>
          ) : (
            "Changes are unsaved"
          )}
        </div>
        <button className={styles.btnSave} onClick={handleSave}>
          Save Preferences
        </button>
      </div>
    </section>
  );
}

function Toggle({ name, desc, checked, onChange }) {
  const id = `notif-${name.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className={styles.toggleRow}>
      <div className={styles.toggleInfo}>
        <div className={styles.toggleName}>{name}</div>
        <div className={styles.toggleDesc}>{desc}</div>
      </div>
      <label className={styles.toggleSwitch} htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          className={styles.toggleInput}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className={styles.toggleTrack} />
      </label>
    </div>
  );
}

function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
