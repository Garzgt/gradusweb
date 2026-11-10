"use client";
import { useEffect, useRef, useState } from "react";
import { clearAvailabilityBreaksForDayAction } from "../../../teachers/availability/actions/availabilityActions";
import styles from "../page.module.css";

// Opened by one day header's own small "–" button (teacher mode only, shown
// only on a day that actually has at least one break — see
// ViewScheduleTable.jsx's day-header render). Removes every break on that
// one day in a single action, so it confirms first rather than acting
// immediately — same inline-confirm shape as BreakOptionsPopover's own
// Delete mode, just scoped to a whole day instead of one break.
//
// state: { day, dayLabel, availabilityId, count, rect } | null
export default function ClearDayBreaksPopover({ state, onClose, onChanged }) {
  const [error, setError] = useState("");
  const [busy, setBusy]   = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!state) return;
    setError("");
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
  const { rect, dayLabel, availabilityId, count } = state;
  const top  = Math.min(rect.bottom + 6, window.innerHeight - 220);
  const left = Math.min(rect.left, window.innerWidth - 250);

  async function handleConfirm() {
    setBusy(true);
    const result = await clearAvailabilityBreaksForDayAction(availabilityId);
    setBusy(false);
    if (result.success) {
      onChanged?.();
      onClose();
    } else {
      setError(result.message || "Failed to remove breaks.");
    }
  }

  return (
    <div ref={ref} className={styles.breakOptionsPop} style={{ top, left, position: "fixed" }}>
      <p className={styles.venuePopTitle}>Remove all breaks?</p>
      <p className={styles.venuePopSub}>
        {count} break{count === 1 ? "" : "s"} on {dayLabel}
      </p>
      {error && <p className={styles.breakOptionsError}>{error}</p>}
      <div className={styles.breakOptionsActions}>
        <button type="button" className={styles.breakOptionsBtnSecondary} onClick={onClose} disabled={busy}>
          Cancel
        </button>
        <button type="button" className={styles.breakOptionsBtnDanger} onClick={handleConfirm} disabled={busy}>
          {busy ? "Removing…" : "Remove All"}
        </button>
      </div>
    </div>
  );
}
