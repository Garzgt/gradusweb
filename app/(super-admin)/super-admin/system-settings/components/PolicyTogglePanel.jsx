"use client";

import { useEffect, useState } from "react";
import styles from "../page.module.css";

const STORAGE_KEY = "gradus_scheduling_policies";

const DAYS = [
  { key: 1, label: "M" },
  { key: 2, label: "T" },
  { key: 3, label: "W" },
  { key: 4, label: "Th" },
  { key: 5, label: "F" },
  { key: 6, label: "Sa" },
];

const DEFAULTS = {
  conflictDetection:          true,
  requireVenueConfirm:        true,
  allowSplitSchedule:         true,
  autoAssignColors:           true,
  strictLoadCap:              true,
  allowBackToBack:            false,
  maxTeachingLoad:            21,
  maxClassesPerDay:           3,
  maxTeachingHoursFullTime:    34,
  maxTeachingHoursPartTime:    18,
  dayStartTime:               "07:00",
  dayEndTime:                 "20:00",
  allowedDays:                [1, 2, 3, 4, 5],
};

export default function PolicyTogglePanel({ onSave }) {
  const [policies, setPolicies] = useState(DEFAULTS);
  const [saved, setSaved] = useState(false);

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setPolicies({ ...DEFAULTS, ...JSON.parse(raw) });
    } catch {}
  }, []);

  function setField(key, value) {
    setPolicies((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  function toggleDay(dayKey) {
    setField(
      "allowedDays",
      policies.allowedDays.includes(dayKey)
        ? policies.allowedDays.filter((d) => d !== dayKey)
        : [...policies.allowedDays, dayKey].sort()
    );
  }

  function handleSave() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(policies));
      setSaved(true);
      onSave?.("Scheduling policies saved.", "success");
    } catch {
      onSave?.("Failed to save policies.", "error");
    }
  }

  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <span className={`${styles.sectionIconWrap} ${styles.sectionIconOrange}`}>
          <SlidersIcon />
        </span>
        <div>
          <p className={styles.sectionTitle}>Scheduling Policies</p>
          <p className={styles.sectionSubtitle}>
            Rules and constraints used when building and validating schedules.
          </p>
        </div>
      </div>
      <div className={styles.sectionDivider} />
      <div className={styles.sectionBody}>

        {/* Conflict & validation */}
        <div className={styles.policyGroup}>
          <p className={styles.policyGroupTitle}>Conflict &amp; Validation</p>

          <Toggle
            name="Conflict Detection"
            desc="Flag schedule conflicts automatically (teacher overlap, room double-booking)."
            checked={policies.conflictDetection}
            onChange={(v) => setField("conflictDetection", v)}
          />
          <Toggle
            name="Strict Teaching Load Cap"
            desc="Prevent assigning subjects beyond the teacher's maximum load units."
            checked={policies.strictLoadCap}
            onChange={(v) => setField("strictLoadCap", v)}
          />
          <Toggle
            name="Require Venue Confirmation"
            desc="Mark sessions as pending until a venue is confirmed by the scheduler."
            checked={policies.requireVenueConfirm}
            onChange={(v) => setField("requireVenueConfirm", v)}
          />
          <Toggle
            name="Allow Back-to-Back Classes"
            desc="Permit a teacher to be scheduled for consecutive periods without a break."
            checked={policies.allowBackToBack}
            onChange={(v) => setField("allowBackToBack", v)}
          />
        </div>

        {/* Schedule generation */}
        <div className={styles.policyGroup}>
          <p className={styles.policyGroupTitle}>Schedule Generation</p>

          <Toggle
            name="Allow Split Lec/Lab Schedule"
            desc="Let lecture and lab components of a subject be placed on different days."
            checked={policies.allowSplitSchedule}
            onChange={(v) => setField("allowSplitSchedule", v)}
          />
          <Toggle
            name="Auto-assign Subject Colors"
            desc="Automatically assign rotation colors to subjects on import."
            checked={policies.autoAssignColors}
            onChange={(v) => setField("autoAssignColors", v)}
          />

          <div className={styles.fieldRow}>
            <div className={styles.fieldInfo}>
              <div className={styles.fieldName}>Default Max Teaching Load</div>
              <div className={styles.fieldDesc}>Maximum credit units a teacher can be assigned per term.</div>
            </div>
            <div className={styles.fieldControl}>
              <input
                type="number"
                className={styles.fieldInput}
                min={1}
                max={40}
                value={policies.maxTeachingLoad}
                onChange={(e) => setField("maxTeachingLoad", Number(e.target.value))}
              />
            </div>
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.fieldInfo}>
              <div className={styles.fieldName}>Max Classes Per Day (per teacher)</div>
              <div className={styles.fieldDesc}>Warn when a teacher exceeds this many classes in one day.</div>
            </div>
            <div className={styles.fieldControl}>
              <input
                type="number"
                className={styles.fieldInput}
                min={1}
                max={10}
                value={policies.maxClassesPerDay}
                onChange={(e) => setField("maxClassesPerDay", Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        {/* Teaching load limits */}
        <div className={styles.policyGroup}>
          <p className={styles.policyGroupTitle}>Teaching Load Limits</p>

          <div className={styles.fieldRow}>
            <div className={styles.fieldInfo}>
              <div className={styles.fieldName}>Max Teaching Hours — Full-Time</div>
              <div className={styles.fieldDesc}>Weekly teaching hour limit for full-time teachers. Teaching hours = lecture units + (lab units × 3).</div>
            </div>
            <div className={styles.fieldControl}>
              <input
                type="number"
                className={styles.fieldInput}
                min={1}
                max={60}
                value={policies.maxTeachingHoursFullTime}
                onChange={(e) => setField("maxTeachingHoursFullTime", Number(e.target.value))}
              />
            </div>
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.fieldInfo}>
              <div className={styles.fieldName}>Max Teaching Hours — Part-Time</div>
              <div className={styles.fieldDesc}>Weekly teaching hour limit for part-time teachers. Teaching hours = lecture units + (lab units × 3).</div>
            </div>
            <div className={styles.fieldControl}>
              <input
                type="number"
                className={styles.fieldInput}
                min={1}
                max={60}
                value={policies.maxTeachingHoursPartTime}
                onChange={(e) => setField("maxTeachingHoursPartTime", Number(e.target.value))}
              />
            </div>
          </div>
        </div>

        {/* Time & days */}
        <div className={styles.policyGroup}>
          <p className={styles.policyGroupTitle}>Time &amp; Days</p>

          <div className={styles.fieldRow}>
            <div className={styles.fieldInfo}>
              <div className={styles.fieldName}>School Day Start Time</div>
              <div className={styles.fieldDesc}>Earliest time slot available for scheduling.</div>
            </div>
            <div className={styles.fieldControl}>
              <input
                type="time"
                className={styles.fieldSelect}
                value={policies.dayStartTime}
                onChange={(e) => setField("dayStartTime", e.target.value)}
              />
            </div>
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.fieldInfo}>
              <div className={styles.fieldName}>School Day End Time</div>
              <div className={styles.fieldDesc}>Latest time slot available for scheduling.</div>
            </div>
            <div className={styles.fieldControl}>
              <input
                type="time"
                className={styles.fieldSelect}
                value={policies.dayEndTime}
                onChange={(e) => setField("dayEndTime", e.target.value)}
              />
            </div>
          </div>

          <div className={styles.fieldRow}>
            <div className={styles.fieldInfo}>
              <div className={styles.fieldName}>Allowed School Days</div>
              <div className={styles.fieldDesc}>Days of the week classes can be scheduled.</div>
            </div>
            <div className={styles.fieldControl}>
              <div className={styles.daysRow}>
                {DAYS.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    className={`${styles.dayChip} ${policies.allowedDays.includes(d.key) ? styles.dayChipOn : ""}`}
                    onClick={() => toggleDay(d.key)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

      </div>

      <div className={styles.saveBar}>
        <div className={styles.saveBarLeft}>
          {saved ? (
            <span className={styles.savedBadge}><CheckIcon /> Saved to this device</span>
          ) : (
            "Changes are unsaved"
          )}
        </div>
        <button className={styles.btnSave} onClick={handleSave}>
          Save Policies
        </button>
      </div>
    </section>
  );
}

function Toggle({ name, desc, checked, onChange }) {
  const id = `toggle-${name.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <div className={styles.toggleRow}>
      <div className={styles.toggleInfo}>
        <div className={styles.toggleName}>{name}</div>
        <div className={styles.toggleDesc}>{desc}</div>
      </div>
      <label className={styles.toggleSwitch} htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          className={styles.toggleInput}
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className={styles.toggleTrack} />
      </label>
    </div>
  );
}

function SlidersIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" />
      <line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" />
      <line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" />
      <line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" />
      <line x1="17" y1="16" x2="23" y2="16" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
