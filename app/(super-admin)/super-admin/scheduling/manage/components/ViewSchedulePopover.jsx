"use client";
import { useEffect, useRef } from "react";
import styles from "../page.module.css";

// Small 2-choice menu opened from a subject block's view-schedule button —
// same positioning/close shell as VenueEditPopover.jsx (rect-based fixed
// position, outside-click + Escape to close), but no data fetch of its own;
// it just hands the choice up to the caller, which opens the actual modal.
export default function ViewSchedulePopover({ state, onSelect, onClose }) {
  const ref = useRef(null);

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

  const { entry, rect } = state;
  const top  = Math.min(rect.bottom + 6, window.innerHeight - 130);
  const left = Math.min(rect.left, window.innerWidth - 190);

  // OJT has no venue at all — nothing to show for "room" in that case.
  const roomDisabled = !entry.venue_id || entry.subjects?.subject_type === "ojt";

  return (
    <div ref={ref} className={styles.viewSchedulePop} style={{ top, left, position: "fixed" }}>
      <p className={styles.viewSchedulePopTitle}>View Schedule</p>
      <button
        type="button"
        className={styles.viewSchedulePopItem}
        onClick={() => onSelect(entry, "teacher")}
      >
        View Teacher Schedule
      </button>
      <button
        type="button"
        className={styles.viewSchedulePopItem}
        onClick={() => !roomDisabled && onSelect(entry, "room")}
        disabled={roomDisabled}
        title={roomDisabled ? "This subject has no room assigned" : undefined}
      >
        View Room Schedule
      </button>
    </div>
  );
}
