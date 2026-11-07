"use client";
import styles from "../page.module.css";

const MIN_EARLY_DAY_CUTOFF_TIME = "10:00"; // mirrors lib/schedulingHours.js's MIN_EARLY_DAY_CUTOFF_TIME

function fmt12(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// "Early In, Early Out": a TEACHER with a class starting at exactly the
// configured Generation Start Time (startTime below) on a day can't have
// another class at or after the cutoff below, that same day — but only
// for teachers who've opted in (the checkbox in Teacher Availability, per
// teacher). This control just sets the shared cutoff TIME every opted-in
// teacher uses; it's not a master on/off switch itself. The "+30" button
// disables at ceilingTime (the current Generation End Time) —
// updateEarlyDayCutoffTime also clamps server-side as a backstop, but
// that path should rarely if ever fire through this UI.
export default function EarlyStartEarlyEndControl({
  cutoffTime, isAdjustingCutoff, onAdjustCutoff,
  ceilingTime, startTime,
}) {
  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.teacherEndToggleLabel}>Early In, Early Out — Cutoff Time</span>
        <span className={styles.teacherEndToggleHint}>
          Shared cutoff for any teacher opted into the rule in Teacher Availability. A {fmt12(startTime)} class blocks that teacher from anything else this late or later.
        </span>
      </div>

      <div className={styles.teacherEndToggleRight}>
        <div className={styles.cutoffInline}>
          <span className={styles.genEndLabel}>
            Cutoff at <strong>{fmt12(cutoffTime)}</strong>
            <span className={styles.genEndHint}>Capped by Generation End Time ({fmt12(ceilingTime)}).</span>
          </span>
          <div className={styles.genEndBtns}>
            <button
              type="button"
              className={styles.genEndBtn}
              onClick={() => onAdjustCutoff?.(-30)}
              disabled={isAdjustingCutoff || cutoffTime <= MIN_EARLY_DAY_CUTOFF_TIME}
              title="Shrink the early-end cutoff by 30 minutes"
            >
              − 30 min
            </button>
            <button
              type="button"
              className={styles.genEndBtn}
              onClick={() => onAdjustCutoff?.(30)}
              disabled={isAdjustingCutoff || cutoffTime >= ceilingTime}
              title="Extend the early-end cutoff by 30 minutes"
            >
              + 30 min
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
