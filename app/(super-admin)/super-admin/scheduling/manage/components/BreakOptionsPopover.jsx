"use client";
import { useEffect, useRef, useState } from "react";
import TimeSelect, { getFirstMarkAfter } from "../../../teachers/availability/components/TimeSelect";
import { moveAvailabilityBreakAction, deleteAvailabilityBreakAction } from "../../../teachers/availability/actions/availabilityActions";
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

// Small menu opened from a Break Time block's own options button — "Edit
// Break Time" swaps into an inline time-range form (same TimeSelect
// component Teachers > Availability's own Breaks form uses, so it looks and
// behaves identically), "Delete Break Time" swaps into an inline confirm
// (no timer-based auto-arm — an explicit click either way). Both act
// through the exact same server actions the Teacher Schedule modal's drag
// feature already uses (moveAvailabilityBreakAction/
// deleteAvailabilityBreakAction), so editing by form, editing by drag, and
// deleting are three ways into the same underlying operations, nothing
// duplicated.
//
// state: { break: brk, rect } | null
export default function BreakOptionsPopover({ state, onClose, onChanged }) {
  const [mode, setMode] = useState("menu"); // "menu" | "edit" | "delete"
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime]     = useState("13:00");
  const [error, setError]         = useState("");
  const [busy, setBusy]           = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!state) return;
    setMode("menu");
    setError("");
    setStartTime(state.break.start_time.slice(0, 5));
    setEndTime(state.break.end_time.slice(0, 5));
  }, [state?.break?.id]);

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
  const { rect, break: brk } = state;
  const top  = Math.min(rect.bottom + 6, window.innerHeight - 260);
  const left = Math.min(rect.left, window.innerWidth - 250);

  function handleStartChange(next) {
    setStartTime(next);
    setEndTime((prevEnd) => (prevEnd > next ? prevEnd : getFirstMarkAfter(next)));
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    setError("");
    if (endTime <= startTime) { setError("End time must be after start time."); return; }
    setBusy(true);
    const result = await moveAvailabilityBreakAction(brk.id, { start_time: startTime, end_time: endTime });
    setBusy(false);
    if (result.success) {
      onChanged?.();
      onClose();
    } else {
      setError(result.message || "Failed to save.");
    }
  }

  async function handleConfirmDelete() {
    setBusy(true);
    const result = await deleteAvailabilityBreakAction(brk.id);
    setBusy(false);
    if (result.success) {
      onChanged?.();
      onClose();
    } else {
      setError(result.message || "Failed to delete.");
    }
  }

  return (
    <div ref={ref} className={styles.breakOptionsPop} style={{ top, left, position: "fixed" }}>
      {mode === "menu" && (
        <>
          <p className={styles.venuePopTitle}>Break Time</p>
          <p className={styles.venuePopSub}>{fmt12(brk.start_time)} – {fmt12(brk.end_time)}</p>
          <div className={styles.breakOptionsMenu}>
            <button type="button" className={styles.viewSchedulePopItem} onClick={() => setMode("edit")}>
              Edit Break Time
            </button>
            <button
              type="button"
              className={`${styles.viewSchedulePopItem} ${styles.breakOptionsMenuItemDanger}`}
              onClick={() => { setError(""); setMode("delete"); }}
            >
              Delete Break Time
            </button>
          </div>
        </>
      )}

      {mode === "edit" && (
        <form onSubmit={handleSaveEdit}>
          <p className={styles.venuePopTitle}>Edit Break Time</p>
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
            <button type="button" className={styles.breakOptionsBtnSecondary} onClick={() => setMode("menu")} disabled={busy}>
              Back
            </button>
            <button type="submit" className={styles.breakOptionsBtnPrimary} disabled={busy}>
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      )}

      {mode === "delete" && (
        <>
          <p className={styles.venuePopTitle}>Delete this break?</p>
          <p className={styles.venuePopSub}>{fmt12(brk.start_time)} – {fmt12(brk.end_time)}</p>
          {error && <p className={styles.breakOptionsError}>{error}</p>}
          <div className={styles.breakOptionsActions}>
            <button type="button" className={styles.breakOptionsBtnSecondary} onClick={() => setMode("menu")} disabled={busy}>
              Cancel
            </button>
            <button type="button" className={styles.breakOptionsBtnDanger} onClick={handleConfirmDelete} disabled={busy}>
              {busy ? "Deleting…" : "Delete"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
