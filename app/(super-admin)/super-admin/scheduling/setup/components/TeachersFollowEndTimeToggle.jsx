"use client";
import styles from "../page.module.css";

// When on, generation ignores every teacher's own configured availability
// END time and lets them be scheduled up to the Generation End Time above
// instead. Their configured start time and any configured breaks are still
// fully enforced either way — see lib/scheduling/restrictions.js's
// isWithinTeacherAvailability. This never rewrites teacher_availability
// rows; it's a live, reversible generation-time rule.
export default function TeachersFollowEndTimeToggle({ checked, isSaving, onChange }) {
  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.teacherEndToggleLabel}>
          Teachers Follow Generation End Time
        </span>
        <span className={styles.teacherEndToggleHint}>
          Lets classes run past a teacher&apos;s own end time. Start time &amp; breaks still apply.
        </span>
      </div>
      <label className={styles.toggleSwitch} htmlFor="teachers-follow-end-time">
        <input
          id="teachers-follow-end-time"
          type="checkbox"
          className={styles.toggleInput}
          checked={checked}
          disabled={isSaving}
          onChange={(e) => onChange?.(e.target.checked)}
        />
        <span className={styles.toggleTrack} />
      </label>
    </div>
  );
}
