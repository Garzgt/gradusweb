"use client";
import styles from "../page.module.css";

export default function RollbackDialog({ activeTerm, isRollingBack, onConfirm, onCancel }) {
  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialog}>
        <div className={styles.dialogIcon}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
            <path d="M3 3v5h5"/>
          </svg>
        </div>
        <p className={styles.dialogTitle}>Unpublish this schedule?</p>
        <p className={styles.dialogBody}>
          This will unpublish the <strong>{activeTerm.school_year} · {activeTerm.is_summer ? "Summer Term" : `Sem ${activeTerm.semester}`}</strong> schedule.
          It stays visible to students/teachers until you regenerate or edit it — unpublishing just marks it as
          no longer the official published version until you publish again.
        </p>
        <div className={styles.dialogActions}>
          <button type="button" className={styles.btnDialogCancel} onClick={onCancel} disabled={isRollingBack}>
            Cancel
          </button>
          <button type="button" className={styles.btnDialogConfirm} onClick={onConfirm} disabled={isRollingBack}>
            {isRollingBack ? (
              <><span className={styles.dialogSpinner} /> Unpublishing…</>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <rect x="3" y="11" width="18" height="11" rx="2"/>
                  <path d="M7 11V7a5 5 0 0 1 9.9-1"/>
                </svg>
                Yes, unpublish
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
