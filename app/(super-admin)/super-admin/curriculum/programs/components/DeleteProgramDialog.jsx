"use client";

import styles from "../page.module.css";

export default function DeleteProgramDialog({ program, pending, onCancel, onConfirm }) {
  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialog}>

        {/* ── Danger header ── */}
        <div className={styles.dialogDangerHeader}>
          <div className={styles.dialogDangerLeft}>
            <div className={styles.dialogDangerIcon}>
              <TrashIcon />
            </div>
            <div>
              <p className={styles.dialogDangerTitle}>Delete Program</p>
              <p className={styles.dialogDangerSub}>{program.code} — {program.name}</p>
            </div>
          </div>
        </div>

        {/* ── Body ── */}
        <div className={styles.dialogBody}>
          Are you sure you want to delete{" "}
          <strong>{program.code}</strong>? This action cannot be undone.
          <div className={styles.dialogWarningBox}>
            Programs with linked subjects, sections, or students cannot be deleted
            and the action will be blocked automatically.
          </div>
        </div>

        {/* ── Actions ── */}
        <div className={styles.dialogActions}>
          <button className={styles.btnCancel} onClick={onCancel} disabled={pending}>
            Cancel
          </button>
          <button className={styles.btnDanger} onClick={onConfirm} disabled={pending}>
            {pending ? "Deleting…" : "Delete Program"}
          </button>
        </div>

      </div>
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6" /><path d="M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}
