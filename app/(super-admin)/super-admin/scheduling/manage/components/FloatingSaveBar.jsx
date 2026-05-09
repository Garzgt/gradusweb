"use client";
import styles from "../page.module.css";

export default function FloatingSaveBar({ pendingCount, isSaving, onSave, onDiscard }) {
  if (pendingCount === 0) return null;

  return (
    <div className={styles.saveBar}>
      <span className={styles.saveBarCount}>{pendingCount}</span>
      <span className={styles.saveBarText}>
        unsaved {pendingCount === 1 ? "change" : "changes"}
      </span>
      <button
        className={`${styles.saveBarBtn} ${styles.saveBarDiscard}`}
        onClick={onDiscard}
        disabled={isSaving}
        type="button"
      >
        Discard
      </button>
      <button
        className={`${styles.saveBarBtn} ${styles.saveBarSave}`}
        onClick={onSave}
        disabled={isSaving}
        type="button"
      >
        {isSaving ? (
          <>
            <span className={styles.saveBarSpinner} />
            Saving…
          </>
        ) : (
          <>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
            Save Changes
          </>
        )}
      </button>
    </div>
  );
}
