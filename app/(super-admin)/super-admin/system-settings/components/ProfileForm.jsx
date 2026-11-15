"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { updatePasswordAction, updateEmailAction, updateNameAction } from "../actions/profileActions";
import styles from "../page.module.css";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ProfileForm({ user, isOwner, fullName, onSave }) {
  const email = user?.email ?? "—";
  const router = useRouter();

  // ── Change Name ──────────────────────────────────────────────────────────
  const [currentName, setCurrentName] = useState(fullName ?? "");
  const [nameInput, setNameInput] = useState(fullName ?? "");
  const [nameLoading, setNameLoading] = useState(false);
  const trimmedNameInput = nameInput.trim();
  const nameValid = trimmedNameInput.length > 0 && trimmedNameInput !== currentName;

  async function handleSaveName(e) {
    e.preventDefault();
    setNameLoading(true);
    const res = await updateNameAction(nameInput);
    setNameLoading(false);
    onSave?.(res.message, res.success ? "success" : "error");
    if (res.success) {
      setCurrentName(res.name);
      setNameInput(res.name);
    }
  }

  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confPass, setConfPass] = useState("");
  const [passLoading, setPassLoading] = useState(false);
  const [showPass, setShowPass] = useState(false);

  // Live checklist — mirrors profileActions.js's own passwordValidationError
  // exactly (length, letter, number), plus two UI-only checks (match,
  // different from current) that the server also enforces but that don't
  // need their own server-side message duplicated here.
  const passChecks = useMemo(() => ({
    length:    newPass.length >= 8,
    letter:    /[A-Za-z]/.test(newPass),
    number:    /[0-9]/.test(newPass),
    match:     confPass.length > 0 && newPass === confPass,
    different: newPass.length > 0 && (curPass.length === 0 || newPass !== curPass),
  }), [newPass, confPass, curPass]);

  const passValid = passChecks.length && passChecks.letter && passChecks.number
    && passChecks.match && passChecks.different && curPass.length > 0;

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

  // ── Change Email ─────────────────────────────────────────────────────────
  const [curPassForEmail, setCurPassForEmail] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [showPassForEmail, setShowPassForEmail] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);

  const trimmedNewEmail = newEmail.trim().toLowerCase();
  const emailValid = EMAIL_RE.test(trimmedNewEmail) && trimmedNewEmail !== email.toLowerCase();

  async function handleSaveEmail(e) {
    e.preventDefault();
    setEmailLoading(true);
    const res = await updateEmailAction(curPassForEmail, newEmail);
    setEmailLoading(false);
    onSave?.(res.message, res.success ? "success" : "error");
    if (res.success) {
      setCurPassForEmail(""); setNewEmail("");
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
              {/* Falls back to the role label only when no name has been set
                  yet — once Change Name below is used, this always shows
                  the real profiles.full_name instead. */}
              <p className={styles.profileName}>{currentName || (isOwner ? "Super Admin" : "Admin")}</p>
              <p className={styles.profileEmail}>{email}</p>
              {/* Owner reads "Super Admin"; every added account reads
                  "Admin" — same distinction as SuperAdminHeader.jsx's own
                  brand label, both driven by the one real profiles.is_owner
                  flag rather than a second role tier that doesn't exist. */}
              <span className={styles.profileRoleBadge}>{isOwner ? "Super Admin" : "Admin"}</span>
            </div>
          </div>
          <div className={styles.profileField}>
            <label className={styles.profileLabel}>Email Address</label>
            <input
              className={`${styles.profileInput} ${styles.profileInputReadonly}`}
              value={email}
              readOnly
            />
            <p className={styles.profileHint}>Use the Change Email section below to update this.</p>
          </div>
        </div>
      </section>

      {/* ── Change Name ── */}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconBlue}`}>
            <UserCircleIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>Change Name</p>
            <p className={styles.sectionSubtitle}>Update the name shown for your account.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <form className={styles.profileForm} onSubmit={handleSaveName}>
            <div className={styles.profileField}>
              <label className={styles.profileLabel}>Display Name</label>
              <input
                className={styles.profileInput}
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Your name"
                autoComplete="name"
              />
            </div>
            <div className={styles.profileActions}>
              <button
                className={styles.btnSave}
                type="submit"
                disabled={nameLoading || !nameValid}
              >
                {nameLoading ? "Saving…" : "Save Name"}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* ── Change Email ── */}
      <section className={styles.section}>
        <div className={styles.sectionHead}>
          <span className={`${styles.sectionIconWrap} ${styles.sectionIconBlue}`}>
            <MailIcon />
          </span>
          <div>
            <p className={styles.sectionTitle}>Change Email</p>
            <p className={styles.sectionSubtitle}>Update the email you sign in with.</p>
          </div>
        </div>
        <div className={styles.sectionDivider} />
        <div className={styles.sectionBody}>
          <form className={styles.profileForm} onSubmit={handleSaveEmail}>
            <div className={styles.profileField}>
              <label className={styles.profileLabel}>Current Password</label>
              <div className={styles.profilePassWrap}>
                <input
                  className={styles.profileInput}
                  type={showPassForEmail ? "text" : "password"}
                  value={curPassForEmail}
                  onChange={(e) => setCurPassForEmail(e.target.value)}
                  placeholder="Enter your current password"
                  autoComplete="current-password"
                />
                <button type="button" className={styles.profilePassToggle} onClick={() => setShowPassForEmail(v => !v)}>
                  {showPassForEmail ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
              <p className={styles.profileHint}>Required to confirm it&apos;s really you before changing the login email.</p>
            </div>
            <div className={styles.profileField}>
              <label className={styles.profileLabel}>New Email Address</label>
              <input
                className={styles.profileInput}
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="name@example.com"
                autoComplete="email"
              />
              {newEmail && !EMAIL_RE.test(trimmedNewEmail) && (
                <p className={styles.profileError}>Enter a valid email address.</p>
              )}
              {newEmail && EMAIL_RE.test(trimmedNewEmail) && trimmedNewEmail === email.toLowerCase() && (
                <p className={styles.profileError}>That is already your current email.</p>
              )}
            </div>
            <div className={styles.profileActions}>
              <button
                className={styles.btnSave}
                type="submit"
                disabled={emailLoading || !curPassForEmail || !emailValid}
              >
                {emailLoading ? "Updating…" : "Update Email"}
              </button>
            </div>
          </form>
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
              {newPass && (
                <ul className={styles.passwordChecklist}>
                  <ChecklistItem met={passChecks.length}>At least 8 characters</ChecklistItem>
                  <ChecklistItem met={passChecks.letter}>At least one letter</ChecklistItem>
                  <ChecklistItem met={passChecks.number}>At least one number</ChecklistItem>
                  <ChecklistItem met={passChecks.different}>Different from current password</ChecklistItem>
                </ul>
              )}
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
                disabled={passLoading || !passValid}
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

function ChecklistItem({ met, children }) {
  return (
    <li className={`${styles.passwordCheckItem} ${met ? styles.passwordCheckItemMet : ""}`}>
      <span className={styles.passwordCheckIcon}>
        {met ? <CheckIcon /> : <DotIcon />}
      </span>
      {children}
    </li>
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

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m2 7 10 7 10-7" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function DotIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="12" cy="12" r="4" />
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
