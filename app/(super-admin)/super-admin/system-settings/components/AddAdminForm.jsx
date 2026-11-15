"use client";

import { useState } from "react";
import styles from "../page.module.css";

// Same domain restriction as the teacher-creation flow — not just app
// convention, profiles.email has the identical CHECK constraint in the DB,
// so relaxing this client-side wouldn't actually allow anything through.
const EMAIL_REGEX = /^[a-z0-9._%+-]+@(pampangastateu\.edu\.ph|gmail\.com)$/i;

// Opened directly by UsersPanel.jsx's "+ Add User" button. Mirrors
// TeacherAccountList.jsx's LinkForm shape (overlay + panel + info callout +
// inline validation), the closest existing "create a login" convention in
// this app.
export default function AddAdminForm({ onCancel, onSuccess }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!fullName.trim()) errs.full_name = "Full name is required.";
    if (!email.trim()) errs.email = "Email is required.";
    else if (!EMAIL_REGEX.test(email.trim())) errs.email = "Must be @pampangastateu.edu.ph or @gmail.com.";
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    setErrors({});
    try {
      const res = await fetch("/api/super-admin/user-role-management/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName.trim(), email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) { setErrors({ form: data.error || "Failed to create account." }); return; }
      onSuccess(data.admin, data.emailSent);
    } catch {
      setErrors({ form: "Something went wrong." });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.modalOverlay}>
      <div className={styles.modalPanel}>
        <div className={styles.modalPanelHeader}>
          <p className={styles.modalTitle}>Add Admin Account</p>
          <button type="button" className={styles.modalCloseBtn} onClick={onCancel} disabled={submitting} aria-label="Close">
            <CloseIcon />
          </button>
        </div>
        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.infoBoxV2}>
            <InfoIcon />
            <span>A set-your-password link, valid 72 hours, will be emailed to this address.</span>
          </div>
          <div className={styles.profileField}>
            <label className={styles.profileLabel}>Full Name</label>
            <input
              className={styles.profileInput}
              style={{ width: "100%" }}
              value={fullName}
              onChange={(e) => { setFullName(e.target.value); setErrors((er) => ({ ...er, full_name: undefined })); }}
              placeholder="Jane Cruz"
              disabled={submitting}
              autoFocus
            />
            {errors.full_name && <p className={styles.profileError}>{errors.full_name}</p>}
          </div>
          <div className={styles.profileField}>
            <label className={styles.profileLabel}>Email Address</label>
            <input
              className={styles.profileInput}
              style={{ width: "100%" }}
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setErrors((er) => ({ ...er, email: undefined })); }}
              placeholder="jane@pampangastateu.edu.ph"
              disabled={submitting}
            />
            {errors.email && <p className={styles.profileError}>{errors.email}</p>}
          </div>
          {errors.form && <p className={styles.profileError}>{errors.form}</p>}
          <div className={styles.modalFooter}>
            <button type="button" className={styles.btnCancelV2} onClick={onCancel} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className={styles.btnSave} disabled={submitting}>
              {submitting ? "Creating…" : "Create Account & Send Link"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}
