"use client";
import styles from "../page.module.css";

// Mirrors lib/schedulingHours.js's own constants — duplicated here the
// same way EarlyStartEarlyEndControl.jsx already duplicates
// EARLY_DAY_CUTOFF_MIN_OFFSET_MINUTES, since this is a plain client
// component with no DB access of its own.
const MIN_GENERATION_START_TIME = "06:00";
const MAX_GENERATION_START_TIME = "08:30"; // fixed ceiling, chosen so 08:30 + the 10.5h gap (19:00) still fits under MAX_GENERATION_END_TIME
const MAX_GENERATION_END_TIME   = "20:30";
const MIN_GAP_MINUTES            = 630; // 10 hours 30 minutes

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

// Every half-hour mark in [minTime, maxTime], inclusive. Used to build
// each dropdown's option list from the OTHER field's current value, so an
// invalid (gap < 10h30m) combination can never be selected in the first
// place — no clamping, no rejected submission.
function marksBetween(minTime, maxTime) {
  const marks = [];
  for (let m = toMinutes(minTime); m <= toMinutes(maxTime); m += 30) {
    marks.push(toTimeStr(m));
  }
  return marks;
}

// Replaces the old +30/-30 stepper with a direct pick — one dropdown per
// end of the range. Start always offers the same fixed 06:00-08:30 range,
// regardless of the current End value. End is computed live from whichever
// Start is currently selected: every mark from (start + 10.5h) up to the
// fixed 20:30 ceiling — so End's list always re-centers around the chosen
// Start, same behavior as before.
export default function GenerationWindowControl({ startTime, endTime, isSaving, onChangeStart, onChangeEnd }) {
  const startOptions = marksBetween(MIN_GENERATION_START_TIME, MAX_GENERATION_START_TIME);
  const endOptions   = marksBetween(toTimeStr(toMinutes(startTime) + MIN_GAP_MINUTES), MAX_GENERATION_END_TIME);

  // Start's own range is no longer gated by the current End value, so
  // picking a later Start can leave the CURRENT End too close (or earlier
  // than) the new Start + 10.5h. Rather than reject the change, push End up
  // to the earliest value that's valid for the new Start first — awaited,
  // so the server has actually persisted the larger End before Start's own
  // gap check runs against it — then apply Start. A Start that still
  // leaves the current End valid skips the bump and applies immediately,
  // unchanged from before.
  async function handleStartChange(newStart) {
    const requiredEndMins = toMinutes(newStart) + MIN_GAP_MINUTES;
    if (requiredEndMins > toMinutes(endTime)) {
      await onChangeEnd?.(toTimeStr(requiredEndMins));
    }
    onChangeStart?.(newStart);
  }

  return (
    <div className={styles.genEndRow}>
      <span className={styles.genEndLabel}>
        Generation runs <strong>{fmt12(startTime)}</strong> to <strong>{fmt12(endTime)}</strong>
        <span className={styles.genEndHint}>
          Raising the end time also raises Manage&apos;s end time, if lower. At least 10h 30m must separate start and end.
        </span>
      </span>
      <div className={styles.genWindowSelects}>
        <select
          className={styles.genWindowSelect}
          value={startTime}
          disabled={isSaving}
          onChange={(e) => handleStartChange(e.target.value)}
          aria-label="Generation start time"
        >
          {startOptions.map((t) => (
            <option key={t} value={t}>{fmt12(t)}</option>
          ))}
        </select>
        <span className={styles.genWindowArrow}>to</span>
        <select
          className={styles.genWindowSelect}
          value={endTime}
          disabled={isSaving}
          onChange={(e) => onChangeEnd?.(e.target.value)}
          aria-label="Generation end time"
        >
          {endOptions.map((t) => (
            <option key={t} value={t}>{fmt12(t)}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
