"use client";

import { useState } from "react";
import { createAvailabilityBreakAction, deleteAvailabilityBreakAction } from "../actions/availabilityActions";
import styles from "../page.module.css";

function fmt12(t) {
  if (!t) return "";
  const [hStr, mStr] = t.split(":");
  let h = parseInt(hStr, 10);
  const m = mStr ?? "00";
  const ampm = h >= 12 ? "PM" : "AM";
  if (h === 0) h = 12;
  else if (h > 12) h -= 12;
  return `${h}:${m} ${ampm}`;
}

export default function BreaksForm({
  availabilityId,
  dayLabel,
  windowStart,
  windowEnd,
  breaks = [],
  onClose,
}) {
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime]     = useState("13:00");
  const [addError, setAddError]   = useState("");
  const [adding, setAdding]       = useState(false);
  const [pendingRemoveId, setPendingRemoveId] = useState(null);
  const [clearingAll, setClearingAll] = useState(false);

  async function handleAddBreak(e) {
    e.preventDefault();
    setAddError("");
    if (endTime <= startTime) { setAddError("End time must be after start time."); return; }
    setAdding(true);
    const result = await createAvailabilityBreakAction({
      availability_id: availabilityId,
      start_time: startTime,
      end_time: endTime,
    });
    setAdding(false);
    if (result.success) {
      setStartTime("12:00");
      setEndTime("13:00");
    } else {
      setAddError(result.message || "Failed to add break.");
    }
  }

  async function handleRemoveBreak(id) {
    setPendingRemoveId(id);
    await deleteAvailabilityBreakAction(id);
    setPendingRemoveId(null);
  }

  async function handleClearAllBreaks() {
    setClearingAll(true);
    await Promise.all(breaks.map((b) => deleteAvailabilityBreakAction(b.id)));
    setClearingAll(false);
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <div className={styles.formHeader}>
          <div className={styles.formHeaderLeft}>
            <span className={styles.formEyebrow}>Scheduling</span>
            <h2 className={styles.formTitle}>Breaks — {dayLabel}</h2>
            <p className={styles.formSubtitle}>
              Within {fmt12(windowStart)} – {fmt12(windowEnd)}
            </p>
          </div>
          <button className={styles.formCloseBtn} onClick={onClose} type="button" aria-label="Close">
            <XIcon />
          </button>
        </div>

        <div className={styles.formBody}>
          <div className={styles.formSection}>
            <div className={styles.formSectionHead}>
              Current Breaks
              {breaks.length >= 2 && (
                <button
                  type="button"
                  className={styles.filterClearAll}
                  style={{ marginLeft: "auto" }}
                  onClick={handleClearAllBreaks}
                  disabled={clearingAll}
                >
                  {clearingAll ? "Clearing…" : "Clear All Breaks"}
                </button>
              )}
            </div>
            {breaks.length === 0 ? (
              <p className={styles.breaksEmpty}>No breaks set for this day yet.</p>
            ) : (
              <div className={styles.breaksList}>
                {breaks.map((b) => (
                  <div key={b.id} className={styles.breakRow}>
                    <span className={styles.breakRowTime}>
                      {fmt12(b.start_time)} – {fmt12(b.end_time)}
                    </span>
                    <button
                      type="button"
                      className={styles.breakRowRemove}
                      onClick={() => handleRemoveBreak(b.id)}
                      disabled={pendingRemoveId === b.id}
                    >
                      <TrashIcon /> Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.formSection}>
            <div className={styles.formSectionHead}>Add a Break</div>
            <form onSubmit={handleAddBreak}>
              <div className={styles.breakAddRow}>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>Start Time</label>
                  <input
                    className={styles.input}
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>
                <div className={styles.formField}>
                  <label className={styles.formLabel}>End Time</label>
                  <input
                    className={styles.input}
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
                <button type="submit" className={styles.breakAddBtn} disabled={adding}>
                  {adding ? "Adding…" : "+ Add Break"}
                </button>
              </div>
              {addError && <p className={styles.fieldError}>{addError}</p>}
            </form>
          </div>
        </div>

        <div className={styles.formFooter}>
          <button type="button" className={styles.btnCancel} onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function XIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  );
}
