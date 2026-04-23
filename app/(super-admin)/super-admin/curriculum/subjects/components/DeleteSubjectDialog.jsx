"use client";

import styles from "../page.module.css";

export default function DeleteSubjectDialog({ subject, onCancel, onConfirm, pending }) {
  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialog}>
        <h3 className={styles.dialogTitle}>Delete curriculum subject?</h3>
        <p className={styles.dialogBody}>
          You are about to remove <strong>{subject.subject_code}</strong> — <strong>{subject.title}</strong>.
          Existing class offerings and related assignments may prevent deletion.
          This action cannot be undone.
        </p>

        <div className={styles.dialogActions}>
          <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={pending}>
            Cancel
          </button>
          <button type="button" className={styles.btnDanger} onClick={onConfirm} disabled={pending}>
            {pending ? "Deleting..." : "Delete Subject"}
          </button>
        </div>
      </div>
    </div>
  );
}

