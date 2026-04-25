"use client";

import { useState } from "react";
import { createAvailabilitySlotAction } from "../actions/availabilityActions";
import styles from "../page.module.css";

const DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

export default function AvailabilityForm({ teacherId, termId, defaultDay, occupiedDays = [], onCancel, onSuccess, onError }) {
  const firstAvailable = defaultDay ?? DAYS.find((d) => !occupiedDays.includes(d.value))?.value ?? 1;
  const [day, setDay] = useState(firstAvailable);
  const [startTime, setStartTime] = useState("07:00");
  const [endTime, setEndTime]     = useState("17:30");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (endTime <= startTime) { setError("End time must be after start time."); return; }
    setSaving(true);
    const result = await createAvailabilitySlotAction({
      teacher_id: teacherId,
      term_id: termId,
      day_of_week: day,
      start_time: startTime,
      end_time: endTime,
    });
    setSaving(false);
    if (result.success) {
      onSuccess();
    } else {
      setError(result.message || "Failed to add slot.");
      onError?.(result.message);
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanel}>
        <div className={styles.formHeader}>
          <div className={styles.formHeaderLeft}>
            <span className={styles.formEyebrow}>Scheduling</span>
            <h2 className={styles.formTitle}>Set Availability</h2>
            <p className={styles.formSubtitle}>One slot per day — select a day and time range.</p>
          </div>
          <button className={styles.formCloseBtn} onClick={onCancel} type="button" aria-label="Close">
            <XIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.formBody}>
            <div className={styles.formSection}>
              <div className={styles.formSectionHead}>Day of Week</div>
              <div className={styles.dayPills}>
                {DAYS.map((d) => {
                  const occupied = occupiedDays.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      className={`${styles.dayPill} ${day === d.value ? styles.dayPillActive : ""} ${occupied ? styles.dayPillOccupied : ""}`}
                      onClick={() => !occupied && setDay(d.value)}
                      disabled={occupied}
                      title={occupied ? "Already has a slot" : undefined}
                    >
                      {d.label}
                      {occupied && <span className={styles.dayPillCheck}>✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.formSection}>
              <div className={styles.formSectionHead}>Time Range</div>
              <div className={styles.timeRow}>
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
              </div>
              {error && <p className={styles.fieldError}>{error}</p>}
            </div>
          </div>

          <div className={styles.formFooter}>
            <button type="button" className={styles.btnCancel} onClick={onCancel} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className={styles.btnSubmit} disabled={saving}>
              {saving ? "Saving…" : "Set Slot"}
            </button>
          </div>
        </form>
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
