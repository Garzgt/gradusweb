"use client";

import { useState } from "react";
import { deleteTeacherAction } from "../actions/teacherActions";
import styles from "../page.module.css";

export default function DeleteTeacherDialog({ teacher, onCancel, onSuccess, onError }) {
  const [confirmText, setConfirmText] = useState("");
  const [pending, setPending] = useState(false);

  const canSubmit = confirmText === "DELETE" && !pending;
  const displayName = `${teacher.last_name}, ${teacher.first_name}`;

  async function handleDelete() {
    setPending(true);
    const result = await deleteTeacherAction(teacher.id);
    setPending(false);
    if (result.success) {
      onSuccess();
    } else {
      onError(result.message);
    }
  }

  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialog}>
        <div className={styles.dialogDangerHeader}>
          <span className={styles.dialogDangerIcon}>
            <TrashIcon />
          </span>
          <div>
            <h3 className={styles.dialogTitle}>Delete teacher?</h3>
            <p className={styles.dialogTeacherName}>{displayName}</p>
          </div>
        </div>

        <p className={styles.dialogBodyWarning}>
          This will permanently delete this teacher record. Deletion will fail if the teacher
          is assigned to any class offerings or schedules.
        </p>

        <div className={styles.formField}>
          <label className={styles.formLabel}>
            Type <strong>DELETE</strong> to confirm
          </label>
          <input
            className={`${styles.input} ${
              confirmText.length > 0 && confirmText !== "DELETE" ? styles.inputError : ""
            }`}
            type="text"
            placeholder="DELETE"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            disabled={pending}
            autoComplete="off"
          />
        </div>

        <div className={styles.dialogActions}>
          <button className={styles.btnCancel} onClick={onCancel} disabled={pending}>
            Cancel
          </button>
          <button className={styles.btnDanger} onClick={handleDelete} disabled={!canSubmit}>
            {pending ? "Deleting…" : "Delete teacher"}
          </button>
        </div>
      </div>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}
