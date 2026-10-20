"use client";

import { useState } from "react";
import { createAvailabilityBreakAction } from "../actions/availabilityActions";
import styles from "../page.module.css";

export default function BulkBreakForm({ days = [], onCancel, onSuccess, onError }) {
  const [selectedDays, setSelectedDays] = useState(() => days.map((d) => d.dayValue));
  const [startTime, setStartTime] = useState("12:00");
  const [endTime, setEndTime]     = useState("13:00");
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
    const targets = days.filter((d) => selectedDays.includes(d.dayValue));
    const succeeded = [];
    const failed = [];

    for (const target of targets) {
      const result = await createAvailabilityBreakAction({
        availability_id: target.availabilityId,
        start_time: startTime,
        end_time: endTime,
      });
      if (result.success) succeeded.push(target.label);
      else failed.push(`${target.label} (${result.message || "failed"})`);
    }
    setSaving(false);

    const parts = [];
    if (succeeded.length) parts.push(`Break added to ${succeeded.join(", ")}.`);
    if (failed.length) parts.push(`Skipped ${failed.join(", ")}.`);
    const message = parts.join(" ");

    if (succeeded.length > 0) {
      onSuccess?.(message);
    } else {
      setError(message || "Failed to add break.");
      onError?.(message);
    }
  }

  return (
    <div className={styles.formOverlay}>
      <div className={styles.formPanelWide}>
        <div className={styles.formHeader}>
          <div className={styles.formHeaderLeft}>
            <span className={styles.formEyebrow}>Scheduling</span>
            <h2 className={styles.formTitle}>Multi-Day Break</h2>
            <p className={styles.formSubtitle}>Apply one break across multiple days at once.</p>
          </div>
          <button className={styles.formCloseBtn} onClick={onCancel} type="button" aria-label="Close">
            <XIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={styles.formBody}>
            <div className={styles.formSection}>
              <div className={styles.formSectionHead}>Apply To</div>
              {days.length === 0 ? (
                <p className={styles.fieldError}>This teacher has no days with hours set yet.</p>
              ) : (
                <>
                  <div className={styles.bulkDayGrid}>
                    {days.map((d) => {
                      const active = selectedDays.includes(d.dayValue);
                      return (
                        <label
                          key={d.dayValue}
                          className={`${styles.bulkDayCheck} ${active ? styles.bulkDayCheckActive : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleDay(d.dayValue)}
                          />
                          {d.label}
                        </label>
                      );
                    })}
                  </div>
                  {selectedDays.length > 0 && (
                    <p className={styles.bulkPreview}>
                      Will add this break to {selectedDays.length} day{selectedDays.length !== 1 ? "s" : ""}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className={styles.formSection}>
              <div className={styles.formSectionHead}>Break Time (same for all selected days)</div>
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
              <p className={styles.breaksWindowNote} style={{ marginTop: 8, marginBottom: 0 }}>
                A day is skipped if this break falls outside that day&apos;s available hours or overlaps a break it already has.
              </p>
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
              disabled={saving || selectedDays.length === 0 || days.length === 0}
            >
              {saving ? "Adding…" : `Add to ${selectedDays.length} Day${selectedDays.length !== 1 ? "s" : ""}`}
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
