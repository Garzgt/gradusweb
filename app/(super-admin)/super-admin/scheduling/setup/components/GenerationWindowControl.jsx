"use client";
import styles from "../page.module.css";

// Mirrors lib/schedulingHours.js's own constants — duplicated here the
// same way EarlyStartEarlyEndControl.jsx duplicates its own, since this is
// a plain client component with no DB access of its own. Full 00:00-23:30
// range, no minimum-gap requirement between start and end (removed by
// request) — the only remaining rule is basic ordering (end after start),
// enforced dynamically in handleStartChange below rather than via a fixed
// span constant.
const MIN_GENERATION_START_TIME = "00:00";
const MAX_GENERATION_START_TIME = "23:00"; // one mark below the day's own ceiling, so a valid later end time always exists
const MAX_GENERATION_END_TIME   = "23:30";

// Informational only, not a block — the old hard 10.5h minimum-gap
// requirement was removed by request (see lib/schedulingHours.js's own
// comment), but a window tighter than that is still real friction: less
// total room/teacher capacity to place the same subject load into, which
// tends to surface later as unexplained unscheduled items rather than as
// an error here. Matches that same old constant, now as a warning instead
// of a rejection.
const TIGHT_WINDOW_MINUTES = 10 * 60 + 30;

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
// invalid (end <= start) combination can never be selected in the first
// place — no clamping, no rejected submission.
function marksBetween(minTime, maxTime) {
  const marks = [];
  for (let m = toMinutes(minTime); m <= toMinutes(maxTime); m += 30) {
    marks.push(toTimeStr(m));
  }
  return marks;
}

// Replaces the old +30/-30 stepper with a direct pick — one dropdown per
// end of the range. Start always offers the same fixed 00:00-23:00 range,
// regardless of the current End value. End is computed live from whichever
// Start is currently selected: every mark from the next half-hour after
// Start up to the fixed 23:30 ceiling — so End's list always re-centers
// around the chosen Start, same behavior as before.
export default function GenerationWindowControl({ startTime, endTime, isSaving, onChangeStart, onChangeEnd }) {
  const startOptions = marksBetween(MIN_GENERATION_START_TIME, MAX_GENERATION_START_TIME);
  const endOptions   = marksBetween(toTimeStr(toMinutes(startTime) + 30), MAX_GENERATION_END_TIME);
  const windowMinutes = toMinutes(endTime) - toMinutes(startTime);
  const isTightWindow = windowMinutes < TIGHT_WINDOW_MINUTES;

  // Start's own range is no longer gated by the current End value, so
  // picking a later Start can leave the CURRENT End at or before the new
  // Start. Rather than reject the change, push End up to the earliest
  // valid mark for the new Start first — awaited, so the server has
  // actually persisted the larger End before Start's own ordering check
  // runs against it — then apply Start. A Start that still leaves the
  // current End valid skips the bump and applies immediately, unchanged
  // from before.
  //
  // If the bump itself fails (a real possibility now — e.g. picking the
  // latest allowed Start, 23:00, needs End bumped to exactly the 23:30
  // ceiling, which a concurrent change elsewhere could have just lowered),
  // this stops here and does NOT also attempt the Start change — that
  // attempt would fail too, but for a different, more confusing reason
  // ("end must be after start") that would bury the bump's own, more
  // useful error message (already shown by onChangeEnd itself).
  async function handleStartChange(newStart) {
    const requiredEndMins = toMinutes(newStart) + 30;
    if (requiredEndMins > toMinutes(endTime)) {
      const bumpResult = await onChangeEnd?.(toTimeStr(requiredEndMins));
      if (bumpResult && !bumpResult.success) return;
    }
    onChangeStart?.(newStart);
  }

  return (
    <div className={styles.genEndRow}>
      <span className={styles.genEndLabel}>
        Generation runs <strong>{fmt12(startTime)}</strong> to <strong>{fmt12(endTime)}</strong>
        <span className={styles.genEndHint}>
          Raising the end time also raises Manage&apos;s end time, if lower. End must be after start.
        </span>
        {isTightWindow && (
          <span className={styles.genWindowTightWarning}>
            This window is only {Math.floor(windowMinutes / 60)}h {windowMinutes % 60}m — less than 10h 30m. A tight window gives the generator less room and teacher time to work with, which can lead to more unscheduled subjects.
          </span>
        )}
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
