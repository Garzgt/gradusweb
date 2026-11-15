"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setHideAccountManagementNavAction } from "../actions/navigationSettingsActions";
import styles from "../page.module.css";

const INFO = [
  { key: "Application",    value: "GRADUS" },
  { key: "Full Name",      value: "Gradual Academic Scheduling System" },
  { key: "Version",        value: <span className={styles.versionTag}>v1.3.5</span> },
  { key: "Status",         value: <span className={styles.buildTag}>Production</span> },
  { key: "Institution",    value: "Pampanga State University (PSU)" },
  { key: "Campus",         value: "Sto. Tomas, Pampanga" },
  { key: "Platform",       value: "Next.js 15 · Supabase · PostgreSQL" },
  { key: "Authentication", value: "Server-side session (sessionGuard)" },
  { key: "Build Year",     value: "2025" },
];

export default function IntegrationSettingsForm({ initialHideAccountManagementNav, onSave }) {
  const router = useRouter();
  const [hideAccountManagementNav, setHideAccountManagementNav] = useState(!!initialHideAccountManagementNav);
  const [isSaving, setIsSaving] = useState(false);

  async function handleToggle(checked) {
    setIsSaving(true);
    const prev = hideAccountManagementNav;
    setHideAccountManagementNav(checked); // optimistic
    const result = await setHideAccountManagementNavAction(checked);
    setIsSaving(false);
    if (!result.success) {
      setHideAccountManagementNav(prev);
      onSave?.(result.message || "Failed to save.", "error");
      return;
    }
    onSave?.(
      checked ? "Account Management hidden from the sidebar for every admin." : "Account Management is visible in the sidebar again.",
      "success"
    );
    // The sidebar lives in the shared layout (a server component) above
    // this page — router.refresh() re-runs it with the new value instead
    // of needing a full reload to see the change take effect.
    router.refresh();
  }

  return (
    <>
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconSlate}`}>
            <LayoutIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>Sidebar Navigation</p>
            <p className={styles.sectionSubtitle}>Shared across every admin account — not a personal preference.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <div className={styles.toggleRow}>
            <div className={styles.toggleInfo}>
              <p className={styles.toggleName}>Hide &quot;Account Management&quot;</p>
              <p className={styles.toggleDesc}>
                Teacher and Student Accounts belong to the separate Desktop and Mobile apps —
                hide this section while the team is focused on building schedules here.
              </p>
            </div>
            <label className={styles.toggleSwitch} htmlFor="hide-account-management">
              <input
                id="hide-account-management"
                type="checkbox"
                className={styles.toggleInput}
                checked={hideAccountManagementNav}
                disabled={isSaving}
                onChange={(e) => handleToggle(e.target.checked)}
              />
              <span className={styles.toggleTrack} />
            </label>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconSlate}`}>
            <InfoIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>System Information</p>
            <p className={styles.sectionSubtitle}>Application details and build information.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <div className={styles.logoBlock}>
            <img src="/images/gradus-logo-new.png" alt="Gradus" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          </div>
          <p className={styles.appNameBig}>GRADUS</p>
          <p className={styles.appTagline}>Gradual Academic Scheduling System — PSU</p>

          <table className={styles.infoTable}>
            <tbody>
              {INFO.map(({ key, value }) => (
                <tr key={key} className={styles.infoRow}>
                  <td className={styles.infoKey}>{key}</td>
                  <td className={styles.infoVal}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconGreen}`}>
            <ShieldIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>Access &amp; Roles</p>
            <p className={styles.sectionSubtitle}>Role hierarchy in GRADUS.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <table className={styles.infoTable}>
            <tbody>
              {[
                { key: "Super Admin",  value: "Full system access — settings, curriculum, teachers, scheduling." },
                { key: "Admin",        value: "Manages sections, teacher assignments, and grade oversight." },
                { key: "Teacher",      value: "Views assigned subjects, submits availability and grades." },
                { key: "Student",      value: "Views schedule, enrolled courses, and posted grades." },
              ].map(({ key, value }) => (
                <tr key={key} className={styles.infoRow}>
                  <td className={styles.infoKey}>{key}</td>
                  <td className={styles.infoVal}>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

function LayoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}
