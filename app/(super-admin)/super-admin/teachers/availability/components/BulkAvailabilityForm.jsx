"use client";

import { useState } from "react";
import { createAvailabilitySlotAction } from "../actions/availabilityActions";
import styles from "../page.module.css";

const DAYS = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

export default function BulkAvailabilityForm({ teacherId, termId, occupiedDays = [], onCancel, onSuccess, onError }) {
  const availableDays = DAYS.filter((d) => !occupiedDays.includes(d.value));

  const [selectedDays, setSelectedDays] = useState(() =>
    availableDays.map((d) => d.value)
  );
  const [startTime, setStartTime] = useState("07:00");
  const [endTime, setEndTime]     = useState("17:30");
  const [error, setError]         = useState("");
  const [saving, setSaving]       = useState(false);

  function toggleDay(val) {
    setSelectedDays((prev) =>
      prev.includes(val) ? prev.filter((d) => d !== val) : [...prev, val]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (selectedDays.length === 0) { setError("Select at least one day."); return; }
    if (endTime <= startTime) { setError("End time must be after start time."); return; }

    setSaving(true);
    const sorted = [...selectedDays].sort((a, b) => a - b);
    let failed = null;
    for (const day of sorted) {
      const result = await createAvailabilitySlotAction({
        teacher_id: teacherId,
        term_id: termId,
        day_of_week: day,
        start_time: startTime,
        end_time: endTime,
      });
      if (!result.success) { failed = result.message; break; }
    }
    setSaving(false);

    if (failed) {
      setError(failed);
      onError?.(failed);
    } else {
      onSuccess();
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanelWide}>
        <div className={styles.formHeader}>
          <div className={styles.formHeaderLeft}>
            <span className={styles.formEyebrow}>Scheduling</span>
            <h2 className={styles.formTitle}>Bulk Set Availability</h2>
            <p className={styles.formSubtitle}>Apply one time range across multiple days at once.</p>
          </div>
          <button className={styles.formCloseBtn} onClick={onCancel} type="button" aria-label="Close">
            <XIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.formBody}>
            <div className={styles.formSection}>
              <div className={styles.formSectionHead}>Available Days</div>
              {availableDays.length === 0 ? (
                <p className={styles.fieldError}>All days already have slots set.</p>
              ) : (
                <>
                  <div className={styles.bulkDayGrid}>
                    {DAYS.map((d) => {
                      const occupied = occupiedDays.includes(d.value);
                      const active   = selectedDays.includes(d.value);
                      if (occupied) {
                        return (
                          <div key={d.value} className={styles.bulkDayCheckOccupied}>
                            <span className={styles.bulkOccupiedIcon}>✓</span>
                            {d.label}
                          </div>
                        );
                      }
                      return (
                        <label
                          key={d.value}
                          className={`${styles.bulkDayCheck} ${active ? styles.bulkDayCheckActive : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleDay(d.value)}
                          />
                          {d.label}
                        </label>
                      );
                    })}
                  </div>
                  {selectedDays.length > 0 && (
                    <p className={styles.bulkPreview}>
                      Will create {selectedDays.length} slot{selectedDays.length !== 1 ? "s" : ""}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className={styles.formSection}>
              <div className={styles.formSectionHead}>Time Range (same for all selected days)</div>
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
            <button
              type="submit"
              className={styles.btnSubmit}
              disabled={saving || selectedDays.length === 0 || availableDays.length === 0}
            >
              {saving ? "Saving…" : `Set ${selectedDays.length} Slot${selectedDays.length !== 1 ? "s" : ""}`}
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
