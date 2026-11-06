"use client";

import { useState } from "react";
import { SEMESTER_LABEL } from "../utils/termUtils";
import { deleteTermAction } from "../actions/termActions";
import styles from "../page.module.css";

export default function DeleteTermDialog({ term, onCancel, onSuccess, onError }) {
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [pending, setPending] = useState(false);

  const label = `${term.school_year} — ${term.is_summer ? "Summer Term" : SEMESTER_LABEL[term.semester]}`;
  const canSubmit = confirmText === "DELETE" && password.length > 0 && !pending;

  async function handleDelete() {
    setPasswordError("");
    setPending(true);
    const result = await deleteTermAction({ id: term.id, password });
    setPending(false);

    if (result.success) {
      onSuccess();
    } else if (result.message === "Incorrect password.") {
      setPasswordError("Incorrect password. Please try again.");
    } else {
      onError(result.message);
    }
  }

  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialogWide}>
        <div className={styles.dialogDangerHeader}>
          <span className={styles.dialogDangerIcon}>
            <TrashIcon />
          </span>
          <div>
            <h3 className={styles.dialogTitle}>Delete academic term?</h3>
            <p className={styles.dialogTermName}>{label}</p>
          </div>
        </div>

        <p className={styles.dialogBodyWarning}>
          This will permanently delete this term and{" "}
          <strong>all related data</strong> — class offerings, grades, sections,
          schedules, LOIs, and irregular plans. This cannot be undone.
        </p>

        <div className={styles.secureFields}>
          <div className={styles.formField}>
            <label className={styles.formLabel}>
              Type <strong>DELETE</strong> to confirm
            </label>
            <input
              className={`${styles.input} ${
                confirmText.length > 0 && confirmText !== "DELETE"
                  ? styles.inputError
                  : ""
              }`}
              type="text"
              placeholder="DELETE"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              disabled={pending}
              autoComplete="off"
            />
          </div>

          <div className={styles.formField}>
            <label className={styles.formLabel}>Your super admin password</label>
            <input
              className={`${styles.input} ${passwordError ? styles.inputError : ""}`}
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setPasswordError("");
              }}
              disabled={pending}
              autoComplete="current-password"
            />
            {passwordError && (
              <span className={styles.fieldError}>{passwordError}</span>
            )}
          </div>
        </div>

        <div className={styles.dialogActions}>
          <button className={styles.btnCancel} onClick={onCancel} disabled={pending}>
            Cancel
          </button>
          <button
            className={styles.btnConfirmDanger}
            onClick={handleDelete}
            disabled={!canSubmit}
          >
            {pending ? "Deleting…" : "Delete permanently"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}
