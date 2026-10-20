"use client";
import { useEffect, useState, useRef } from "react";
import styles from "../page.module.css";

const TYPE_LABELS = {
  teacher_overlap:            "Teacher Double-Booked",
  section_overlap:            "Section Overlap",
  room_overlap:               "Room Double-Booked",
  venue_unavailable:          "No Room Available",
  venue_mismatch:             "Venue Type Mismatch",
  venue_program_restriction:  "Venue Restriction",
  teacher_unavailable:        "Teacher Not Available",
  teacher_break:              "Teacher Break",
  teacher_max_days_violation: "Max Teaching Days Exceeded",
};

const AUTO_CLOSE_MS = 2500;

export default function ConflictDropPanel({ dialog, onConfirm, onCancel }) {
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef(null);

  const isCritical = dialog ? dialog.maxSeverity <= 2 : false;
  const isWarn     = dialog ? !isCritical : false;

  // Auto-close progress bar for warn-level drops (severity 3-4)
  useEffect(() => {
    if (!dialog || !dialog.autoClose) {
      setProgress(0);
      return;
    }
    setProgress(0);
    const tick = 50;
    let elapsed = 0;
    intervalRef.current = setInterval(() => {
      elapsed += tick;
      setProgress(Math.min((elapsed / AUTO_CLOSE_MS) * 100, 100));
      if (elapsed >= AUTO_CLOSE_MS) {
        clearInterval(intervalRef.current);
        onConfirm?.();
      }
    }, tick);
    return () => clearInterval(intervalRef.current);
  }, [dialog?.entryId, dialog?.autoClose]);

  if (!dialog) return null;

  return (
    <div className={`${styles.conflictPanel} ${isCritical ? styles.conflictPanelCritical : styles.conflictPanelWarn}`}>

      {/* Header */}
      <div className={`${styles.conflictPanelHeader} ${isCritical ? styles.conflictPanelHeaderCritical : styles.conflictPanelHeaderWarn}`}>
        <div className={`${styles.conflictPanelIcon} ${isCritical ? styles.conflictPanelIconCritical : styles.conflictPanelIconWarn}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
            <line x1="12" y1="9" x2="12" y2="13"/>
            <line x1="12" y1="17" x2="12.01" y2="17"/>
          </svg>
        </div>
        <div>
          <p className={`${styles.conflictPanelTitle} ${isCritical ? styles.conflictPanelTitleCritical : styles.conflictPanelTitleWarn}`}>
            {isCritical ? "Scheduling Conflict" : "Warning"}
          </p>
          <p className={`${styles.conflictPanelSub} ${isCritical ? styles.conflictPanelSubCritical : styles.conflictPanelSubWarn}`}>
            {isCritical
              ? "Confirm to override. This will flag the entry."
              : `Auto-accepting in a moment. Click ${dialog.kind === "place" ? "Back to Pool" : "Move Back"} to cancel.`}
          </p>
        </div>
      </div>

      {/* Pre-existing conflict note */}
      {dialog.originalHadConflict && (
        <div className={styles.conflictPreexistNote}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}>
            <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
          </svg>
          <span>This block already had a conflict at its <strong>original position</strong> — not caused by this move.</span>
        </div>
      )}

      {/* Conflict list */}
      <div className={styles.conflictPanelBody}>
        <ul className={styles.conflictList}>
          {dialog.conflicts.map((c, i) => (
            <li
              key={i}
              className={`${styles.conflictItem} ${c.severity <= 2 ? styles.conflictItemCritical : styles.conflictItemWarn}`}
            >
              <span className={`${styles.conflictItemDot} ${c.severity <= 2 ? styles.conflictItemDotRed : styles.conflictItemDotOrange}`} />
              <div>
                <span className={`${styles.conflictItemLabel} ${c.severity <= 2 ? styles.conflictItemLabelRed : styles.conflictItemLabelOrange}`}>
                  {TYPE_LABELS[c.type] ?? c.type}
                </span>
                <p className={styles.conflictItemText}>{c.description}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* Progress bar for auto-close (warn level) */}
        {isWarn && dialog.autoClose && (
          <div className={styles.conflictPanelProgress}>
            <div className={styles.conflictPanelProgressBar} style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className={styles.conflictPanelFooter}>
        <button
          className={`${styles.conflictBtn} ${styles.conflictBtnCancel}`}
          onClick={onCancel}
          type="button"
        >
          {dialog.kind === "place" ? "Back to Pool" : "Move Back"}
        </button>
        {isCritical && (
          <button
            className={`${styles.conflictBtn} ${styles.conflictBtnOverride}`}
            onClick={onConfirm}
            type="button"
          >
            Keep Here (Override)
          </button>
        )}
      </div>

    </div>
  );
}
