"use client";
import styles from "../page.module.css";

// When on, generation ignores every teacher's own configured availability
// window (both start and end) and lets them be scheduled anywhere from
// Generation Start Time to Generation End Time instead. Any configured
// breaks are still fully enforced either way — see
// lib/scheduling/restrictions.js's isWithinTeacherAvailability. This never
// rewrites teacher_availability rows; it's a live, reversible
// generation-time rule.
export default function TeachersFollowWindowToggle({ checked, isSaving, onChange }) {
  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.teacherEndToggleLabel}>
          Teachers Follow Generation Start & End Time
        </span>
        <span className={styles.teacherEndToggleHint}>
          Lets classes start earlier or run later than a teacher&apos;s own window. Breaks still apply.
        </span>
      </div>
      <label className={styles.toggleSwitch} htmlFor="teachers-follow-window">
        <input
          id="teachers-follow-window"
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
