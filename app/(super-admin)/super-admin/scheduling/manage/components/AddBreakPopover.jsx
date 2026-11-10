"use client";
import { useEffect, useRef, useState } from "react";
import TimeSelect, { getFirstMarkAfter } from "../../../teachers/availability/components/TimeSelect";
import { createAvailabilityBreakAction } from "../../../teachers/availability/actions/availabilityActions";
import styles from "../page.module.css";

function fmt12(t) {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? "PM" : "AM";
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${mStr} ${ampm}`;
}

// Opened by one day header's own small "+" button (teacher mode only, shown
// only on a day this teacher actually has availability configured for — see
// ViewScheduleTable.jsx's day-header render). The day is already fixed by
// which button was clicked, so this form only ever asks for a time range —
// no day picker. Saves through the exact same createAvailabilityBreakAction
// the canonical Teachers > Availability page's "Add a Break" form already
// uses — this is just a second entry point into that one action, not a
// parallel implementation.
//
// state: { day, dayLabel, window, rect } | null
// `window` is this teacher's availability row for `day` ({id, start_time,
// end_time}) — always present here, since the "+" button that opens this
// popover only renders when one exists.
export default function AddBreakPopover({ state, onClose, onChanged }) {
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime]     = useState("13:00");
  const [error, setError]         = useState("");
  const [busy, setBusy]           = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!state) return;
    setError("");
    setStartTime("12:00");
    setEndTime("13:00");
  }, [state?.day, state?.rect]);

  useEffect(() => {
    if (!state) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [state, onClose]);

  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  if (!state) return null;
  const { rect, window: win, dayLabel } = state;
  const top  = Math.min(rect.bottom + 6, window.innerHeight - 260);
  const left = Math.min(rect.left, window.innerWidth - 250);

  function handleStartChange(next) {
    setStartTime(next);
    setEndTime((prevEnd) => (prevEnd > next ? prevEnd : getFirstMarkAfter(next)));
  }

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    if (endTime <= startTime) { setError("End time must be after start time."); return; }
    setBusy(true);
    const result = await createAvailabilityBreakAction({
      availability_id: win.id,
      start_time: startTime,
      end_time: endTime,
    });
    setBusy(false);
    if (result.success) {
      onChanged?.();
      onClose();
    } else {
      setError(result.message || "Failed to add break.");
    }
  }

  return (
    <div ref={ref} className={styles.breakOptionsPop} style={{ top, left, position: "fixed" }}>
      <p className={styles.venuePopTitle}>Add Break Time</p>
      <p className={styles.venuePopSub}>
        {dayLabel} · within {fmt12(win.start_time)} – {fmt12(win.end_time)}
      </p>

      <form onSubmit={handleSave}>
        <div className={styles.breakOptionsRow}>
          <div className={styles.breakOptionsField}>
            <label className={styles.breakOptionsLabel}>Start</label>
            <TimeSelect className={styles.breakOptionsSelect} value={startTime} onChange={handleStartChange} excludeLast required ariaLabel="Start time" />
          </div>
          <div className={styles.breakOptionsField}>
            <label className={styles.breakOptionsLabel}>End</label>
            <TimeSelect className={styles.breakOptionsSelect} value={endTime} onChange={setEndTime} after={startTime} required ariaLabel="End time" />
          </div>
        </div>
        {error && <p className={styles.breakOptionsError}>{error}</p>}
        <div className={styles.breakOptionsActions}>
          <button type="button" className={styles.breakOptionsBtnSecondary} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={styles.breakOptionsBtnPrimary} disabled={busy}>
            {busy ? "Adding…" : "Add Break"}
          </button>
        </div>
      </form>
    </div>
  );
}
