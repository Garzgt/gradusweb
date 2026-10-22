"use client";
import styles from "../page.module.css";

function fmt12(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Same step-by-30-minutes shape as Manage's own day-end-time control, but
// against the actual generation boundary (lib/scheduling's SCHEDULE_END,
// overridden per run by this setting — see lib/schedulingHours.js). Raising
// this also pulls Manage's own end time up to match if it's currently
// lower, since the generator may now place classes up to this point and
// Manage's grid has to be at least tall enough to show them.
export default function GenerationEndTimeControl({ value, isAdjusting, onAdjust }) {
  return (
    <div className={styles.genEndRow}>
      <span className={styles.genEndLabel}>
        Generation ends at <strong>{fmt12(value)}</strong>
        <span className={styles.genEndHint}>
          Raising this also raises Manage&apos;s own end time if it&apos;s currently lower.
        </span>
      </span>
      <div className={styles.genEndBtns}>
        <button
          type="button"
          className={styles.genEndBtn}
          onClick={() => onAdjust?.(-30)}
          disabled={isAdjusting || value <= "17:30"}
          title="Shrink the generation window by 30 minutes"
        >
          − 30 min
        </button>
        <button
          type="button"
          className={styles.genEndBtn}
          onClick={() => onAdjust?.(30)}
          disabled={isAdjusting || value >= "21:00"}
          title="Extend the generation window by 30 minutes"
        >
          + 30 min
        </button>
      </div>
    </div>
  );
}
