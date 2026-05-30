"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { updatePasswordAction } from "../actions/profileActions";
import styles from "../page.module.css";

export default function ProfileForm({ user, onSave }) {
  const email = user?.email ?? "—";
  const router = useRouter();

  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confPass, setConfPass] = useState("");
  const [passLoading, setPassLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  async function handleSavePassword(e) {
    e.preventDefault();
    setPassLoading(true);
    const res = await updatePasswordAction(curPass, newPass, confPass);
    setPassLoading(false);
    onSave?.(res.message, res.success ? "success" : "error");
    if (res.success) {
      setCurPass(""); setNewPass(""); setConfPass("");
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    }
  }

  return (
    <>
      {/* ── Profile Card ── */}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconBlue}`}>
            <UserCircleIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>My Profile</p>
            <p className={styles.sectionSubtitle}>Your account information.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <div className={styles.profileHeader}>
            <div className={styles.profileAvatar}>
              <img src="/images/gradus-logo-new.png" alt="Gradus" className={styles.profileAvatarImg} />
            </div>
            <div>
              <p className={styles.profileName}>Super Admin</p>
              <p className={styles.profileEmail}>{email}</p>
              <span className={styles.profileRoleBadge}>Super Admin</span>
            </div>
          </div>
          <div className={styles.profileField}>
            <label className={styles.profileLabel}>Email Address</label>
            <input
              className={`${styles.profileInput} ${styles.profileInputReadonly}`}
              value={email}
              readOnly
            />
            <p className={styles.profileHint}>Email cannot be changed here.</p>
          </div>
        </div>
      </section>

      {/* ── Change Password ── */}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconBlue}`}>
            <LockIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>Change Password</p>
            <p className={styles.sectionSubtitle}>Set a new password for your account.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <form className={styles.profileForm} onSubmit={handleSavePassword}>
            <div className={styles.profileField}>
              <label className={styles.profileLabel}>Current Password</label>
              <div className={styles.profilePassWrap}>
                <input
                  className={styles.profileInput}
                  type={showPass ? "text" : "password"}
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  placeholder="Enter your current password"
                  autoComplete="current-password"
                />
                <button type="button" className={styles.profilePassToggle} onClick={() => setShowPass(v => !v)}>
                  {showPass ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>
            <div className={styles.profileField}>
              <label className={styles.profileLabel}>New Password</label>
              <input
                className={styles.profileInput}
                type={showPass ? "text" : "password"}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            </div>
            <div className={styles.profileField}>
              <label className={styles.profileLabel}>Confirm Password</label>
              <input
                className={styles.profileInput}
                type={showPass ? "text" : "password"}
                value={confPass}
                onChange={(e) => setConfPass(e.target.value)}
                placeholder="Repeat new password"
                autoComplete="new-password"
              />
              {confPass && newPass !== confPass && (
                <p className={styles.profileError}>Passwords do not match.</p>
              )}
            </div>
            <div className={styles.profileActions}>
              <button
                className={styles.btnSave}
                type="submit"
                disabled={passLoading || !curPass || !newPass || newPass !== confPass}
              >
                {passLoading ? "Updating…" : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </section>
    </>
  );
}

function UserCircleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}
