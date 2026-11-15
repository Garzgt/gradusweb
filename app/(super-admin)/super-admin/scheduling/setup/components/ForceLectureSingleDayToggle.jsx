"use client";
import styles from "../page.module.css";

// When on, every lecture_only subject is always scheduled as one single-day
// session during generation, regardless of whatever delivery pattern is
// picked for it on the Subjects page — see lib/scheduling/patternResolver.js's
// getEffectiveDeliveryPattern. Deliberately does NOT touch lecture_lab
// (comlab) subjects at all; their split/combined pattern and BSIT's fixed
// 2h lecture / 3h lab split are out of scope for this toggle, by request.
export default function ForceLectureSingleDayToggle({ checked, isSaving, onChange }) {
  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.teacherEndToggleLabel}>
          Lecture Subjects Stay Single Day
        </span>
        <span className={styles.teacherEndToggleHint}>
          Lecture-only subjects are always scheduled as one single-day session, even if a different pattern is set on the Subjects page. Lab and comlab subjects are not affected.
        </span>
      </div>
      <label className={styles.toggleSwitch} htmlFor="force-lecture-single-day">
        <input
          id="force-lecture-single-day"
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
