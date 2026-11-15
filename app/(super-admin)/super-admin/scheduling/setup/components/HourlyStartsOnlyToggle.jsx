"use client";
import styles from "../page.module.css";

// When on, every candidate start time the generator considers, for every
// subject type (lecture, comlab, everything), must land on the hour —
// lib/scheduling/timeSlotUtils.js's generateValidTimeBlocks/findFreeSlots
// skip every :30 offset. Generation-only — Manage's own manual drag-and-drop
// placement is a separate system and is not affected by this toggle.
export default function HourlyStartsOnlyToggle({ checked, isSaving, onChange }) {
  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.teacherEndToggleLabel}>
          Hourly Start Times Only
        </span>
        <span className={styles.teacherEndToggleHint}>
          Classes can only start on the hour (7:00, 8:00, 9:00...), never on the half hour. Applies to every subject, including comlab.
        </span>
      </div>
      <label className={styles.toggleSwitch} htmlFor="hourly-starts-only">
        <input
          id="hourly-starts-only"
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
