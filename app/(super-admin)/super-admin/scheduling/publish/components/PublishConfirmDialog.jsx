"use client";
import styles from "../page.module.css";

export default function PublishConfirmDialog({ activeTerm, isPublishing, isRepublish, onConfirm, onCancel }) {
  return (
    <div className={styles.dialogOverlay}>
      <div className={styles.dialog}>
        <div className={styles.dialogIcon}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10"/>
            <line x1="12" y1="8" x2="12" y2="12"/>
            <line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
        </div>
        <p className={styles.dialogTitle}>{isRepublish ? "Republish the schedule?" : "Publish the schedule?"}</p>
        <div className={styles.dialogTerm}>
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <rect x="3" y="4" width="18" height="18" rx="2"/>
            <line x1="16" y1="2" x2="16" y2="6"/>
            <line x1="8" y1="2" x2="8" y2="6"/>
            <line x1="3" y1="10" x2="21" y2="10"/>
          </svg>
          {activeTerm.school_year} · {activeTerm.is_summer ? "Summer Term" : `Sem ${activeTerm.semester}`}
        </div>
        <p className={styles.dialogBody}>
          {isRepublish
            ? "This will update the live schedule and notify every student with an account that it has changed — useful for irregular students who may need to revisit their advising plan."
            : "This will make the schedule visible to all students and teachers, and notify every student with an account. It does not lock the term — grading and other term settings stay open unless you lock it separately from Academic Terms."}
        </p>
        <div className={styles.dialogActions}>
          <button type="button" className={styles.btnDialogCancel} onClick={onCancel} disabled={isPublishing}>
            Cancel
          </button>
          <button type="button" className={styles.btnDialogConfirm} onClick={onConfirm} disabled={isPublishing}>
            {isPublishing ? (
              <><span className={styles.dialogSpinner} /> {isRepublish ? "Republishing…" : "Publishing…"}</>
            ) : (
              <>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
                {isRepublish ? "Yes, republish" : "Yes, publish"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
