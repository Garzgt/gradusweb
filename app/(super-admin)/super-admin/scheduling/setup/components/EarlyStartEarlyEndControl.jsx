"use client";
import styles from "../page.module.css";

// Mirrors lib/schedulingHours.js's own constant — duplicated here the same
// way GenerationWindowControl.jsx duplicates its own constants, since this
// is a plain client component with no DB access of its own.
const CUTOFF_MIN_OFFSET_MINUTES = 480; // 8 hours after Generation Start Time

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
// teacher uses; it's not a master on/off switch itself. The dropdown's
// own options are bounded below by startTime + 8h and above by
// ceilingTime (the current Generation End Time) — updateEarlyDayCutoffTime
// also validates/clamps server-side as a backstop, but that path should
// rarely if ever fire through this UI.
export default function EarlyStartEarlyEndControl({
  cutoffTime, isAdjustingCutoff, onChangeCutoff,
  ceilingTime, startTime,
}) {
  const floor = toTimeStr(toMinutes(startTime) + CUTOFF_MIN_OFFSET_MINUTES);
  const options = marksBetween(floor, ceilingTime);

  return (
    <div className={styles.teacherEndToggleRow}>
      <div className={styles.teacherEndToggleInfo}>
        <span className={styles.genEndLabel}>
          Early In, Early Out cutoff at <strong>{fmt12(cutoffTime)}</strong>
        </span>
        <span className={styles.teacherEndToggleHint}>
          Blocks a teacher (opted in via Teacher Availability) who starts at {fmt12(startTime)} from anything at or after this time, same day. At least 8h after start, capped by Generation End Time ({fmt12(ceilingTime)}).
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
