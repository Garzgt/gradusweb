"use client";

// Plain <input type="time"> lets the native picker offer every minute
// (1-60) — no browser reliably restricts its step to 30-minute marks. A
// <select> populated with exact half-hour options is the only version of
// this that's actually guaranteed, same reasoning already used for the
// Manage page's own time pickers (see scheduling/manage/components/
// PoolTeacherPopover.jsx's buildHalfHourMarks). Range floor/ceiling match
// MIN_GENERATION_START_TIME/MAX_GENERATION_END_TIME (lib/schedulingHours.js)
// — a teacher has to be able to express availability across the full span
// the admin can configure generation to use, in both directions, or a
// generation start/end outside the old 6 AM-7 PM window would have nothing
// eligible to actually use it.
const RANGE_START_MINS = 0;
const RANGE_END_MINS   = 23.5 * 60;

const HALF_HOUR_MARKS = (() => {
  const marks = [];
  for (let m = RANGE_START_MINS; m <= RANGE_END_MINS; m += 30) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    marks.push(`${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
  }
  return marks;
})();

function fmt12(t) {
  const [hStr, mStr] = t.split(":");
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? "PM" : "AM";
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${mStr} ${ampm}`;
}

// The first half-hour mark strictly after t — used to auto-advance an End
// Time the instant Start Time changes to or past it, so the two fields can
// never land on an invalid (end <= start) combination in the first place.
// "HH:MM" strings compare correctly lexicographically since every mark is
// zero-padded to the same length.
export function getFirstMarkAfter(t) {
  const idx = HALF_HOUR_MARKS.findIndex((m) => m > t);
  return idx === -1 ? HALF_HOUR_MARKS[HALF_HOUR_MARKS.length - 1] : HALF_HOUR_MARKS[idx];
}

// `after`, when given, restricts the option list to marks strictly later
// than it — used for an End Time select so it can never offer a value at
// or before the paired Start Time.
//
// `excludeLast`, used for a Start Time select, drops the final mark (the
// top of the whole range) from its own options — picking it would leave
// the paired End Time with no valid mark after it at all.
export default function TimeSelect({ value, onChange, className, required, ariaLabel, after, excludeLast }) {
  let options = after ? HALF_HOUR_MARKS.filter((t) => t > after) : HALF_HOUR_MARKS;
  if (excludeLast) options = options.slice(0, -1);
  return (
    <select
      className={className}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
      aria-label={ariaLabel}
    >
      {options.map((t) => (
        <option key={t} value={t}>{fmt12(t)}</option>
      ))}
    </select>
  );
}
