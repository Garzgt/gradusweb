"use client";

import styles from "../page.module.css";

export default function DeleteVersionDialog({ version, onCancel, onConfirm, pending }) {
  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialog}>
        <h3 className={styles.dialogTitle}>Delete curriculum version?</h3>
        <p className={styles.dialogBody}>
          This will remove <strong>{version.name}</strong> from
          {" "}
          <strong>{version.program?.code ?? "Unknown department"}</strong>.
          Related data such as subjects may also be removed based on schema rules.
          This action cannot be undone.
        </p>

        <div className={styles.dialogActions}>
          <button className={styles.btnCancel} onClick={onCancel} disabled={pending}>
            Cancel
          </button>
          <button className={styles.btnDanger} onClick={onConfirm} disabled={pending}>
            {pending ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

