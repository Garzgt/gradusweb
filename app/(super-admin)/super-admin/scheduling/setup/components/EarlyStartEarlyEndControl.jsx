"use client";
import styles from "../page.module.css";

function toMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function toTimeStr(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function fmt12(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Every half-hour mark in [minTime, maxTime], inclusive — same helper
// GenerationWindowControl.jsx already uses for its own two dropdowns.
function marksBetween(minTime, maxTime) {
  const marks = [];
  for (let m = toMinutes(minTime); m <= toMinutes(maxTime); m += 30) {
    marks.push(toTimeStr(m));
  }
  return marks;
}

// "Early In, Early Out": a TEACHER with a class starting at exactly the
// configured Generation Start Time (startTime below) on a day can't have
// another class at or after the cutoff below, that same day — but only
// for teachers who've opted in (the checkbox in Teacher Availability, per
// teacher). This control just sets the shared cutoff TIME every opted-in
// teacher uses; it's not a master on/off switch itself. The dropdown's own
// options are bounded below by startTime itself (no minimum offset
// anymore, by request) and above by ceilingTime (the current Generation
// End Time) — updateEarlyDayCutoffTime also validates/clamps server-side
// as a backstop, but that path should rarely if ever fire through this UI.
export default function EarlyStartEarlyEndControl({
  cutoffTime, isAdjustingCutoff, onChangeCutoff,
  ceilingTime, startTime,
}) {
  const options = marksBetween(startTime, ceilingTime);

  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.genEndLabel}>
          Early In, Early Out cutoff at <strong>{fmt12(cutoffTime)}</strong>
        </span>
        <span className={styles.teacherEndToggleHint}>
          Blocks a teacher (opted in via Teacher Availability) who starts at {fmt12(startTime)} from anything at or after this time, same day. Between Generation Start Time and Generation End Time ({fmt12(ceilingTime)}).
        </span>
      </div>
      <select
        className={styles.genWindowSelect}
        value={cutoffTime}
        disabled={isAdjustingCutoff}
        onChange={(e) => onChangeCutoff?.(e.target.value)}
        aria-label="Early In, Early Out cutoff time"
      >
        {options.map((t) => (
          <option key={t} value={t}>{fmt12(t)}</option>
        ))}
      </select>
    </div>
  );
}
