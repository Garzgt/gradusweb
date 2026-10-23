"use client";
import styles from "../page.module.css";

const MIN_EARLY_DAY_CUTOFF_TIME = "10:00"; // mirrors lib/schedulingHours.js's MIN_EARLY_DAY_CUTOFF_TIME

function fmt12(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// "Early Start, Early End": when on, a section with a class starting at
// exactly 7:00 AM on a day can't have another class for that same section
// start at or after the cutoff below, on that same day. Sections that
// start later than 7:00 AM on a day are unaffected. The "+30" button
// disables at ceilingTime (the current Generation End Time) —
// updateEarlyDayCutoffTime also clamps server-side as a backstop, but that
// path should rarely if ever fire through this UI.
//
// Single row: label+hint on the left, cutoff stepper (only while enabled)
// and the toggle together on the right, separated by a thin divider — the
// cutoff control is a parameter OF this toggle, not a separate setting, so
// it reads as one row rather than two stacked ones.
export default function EarlyStartEarlyEndControl({
  enabled, isSavingToggle, onToggle,
  cutoffTime, isAdjustingCutoff, onAdjustCutoff,
  ceilingTime,
}) {
  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.teacherEndToggleLabel}>Early Start, Early End</span>
        <span className={styles.teacherEndToggleHint}>
          A 7 AM class blocks others that day from running past the cutoff.
        </span>
      </div>

      <div className={styles.teacherEndToggleRight}>
        {enabled && (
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
        )}

        <label className={styles.toggleSwitch} htmlFor="early-day-cutoff-enabled">
          <input
            id="early-day-cutoff-enabled"
            type="checkbox"
            className={styles.toggleInput}
            checked={enabled}
            disabled={isSavingToggle}
            onChange={(e) => onToggle?.(e.target.checked)}
          />
          <span className={styles.toggleTrack} />
        </label>
      </div>
    </div>
  );
}
