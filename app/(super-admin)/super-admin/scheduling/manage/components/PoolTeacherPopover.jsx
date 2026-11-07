"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getPoolCandidateTeachers } from "../actions/manageActions";
import styles from "../page.module.css";

const DAYS = [
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

// Postgres `time` columns round-trip as "HH:MM:SS", not "HH:MM" — comparing
// those as raw strings against a plain "HH:MM" input value is wrong ("07:00"
// < "07:00:00" is true in JS, since a string is always "less than" a longer
// string it's a prefix of), so every DB-sourced time has to go through here
// before any comparison. The native time input's own value never has
// seconds, so this is a safe no-op for it either way.
function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function timeOverlap(s1, e1, s2, e2) {
  return toMins(s1) < toMins(e2) && toMins(s2) < toMins(e1);
}

function fmt12(t) {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// Every 30-minute mark from dayStartTime through dayEndTime (both
// admin-configurable — see lib/schedulingHours.js) — used to populate the
// Start/End selects below so the admin can only ever pick a time the real
// timetable actually has a row for. A plain type="time" input's own `step`
// attribute doesn't reliably restrict every browser's native picker to
// half-hour marks (some still offer every minute), so a <select> with an
// exact option list is the only version of this that's actually guaranteed.
function buildHalfHourMarks(dayEndTime, dayStartTime) {
  const marks = [];
  const startMins = toMins(dayStartTime || "07:00");
  const endMins = toMins(dayEndTime || "17:30");
  for (let mins = startMins; mins <= endMins; mins += 30) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    marks.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  return marks;
}

// Checked entirely against the raw availabilityWindows/bookedEntries
// getPoolCandidateTeachers already ships per teacher — no server round trip
// per day/time the admin tries, so this can run instantly as they pick.
// "No windows at all" defaults to open, same convention used everywhere
// else in this app (teacher_availability absent = unrestricted).
function isTeacherFreeAtSlot(teacher, day, start, end) {
  const windows = teacher.availabilityWindows;
  if (windows.length > 0) {
    const window = windows.find(w => w.dayOfWeek === day);
    if (!window) return false;
    if (toMins(start) < toMins(window.startTime) || toMins(end) > toMins(window.endTime)) return false;
    if (window.breaks.some(b => timeOverlap(start, end, b.startTime, b.endTime))) return false;
  }
  const dayBooked = teacher.bookedEntries.filter(e => e.dayOfWeek === day);
  return !dayBooked.some(e => timeOverlap(start, end, e.startTime, e.endTime));
}

export default function PoolTeacherPopover({ state, termId, dayEndTime, dayStartTime, onSelect, onClose }) {
  // Reset to fresh defaults whenever the parent remounts this with a new
  // `key={item.poolItemId}` (see ManagePanel.jsx) — avoids resetting state
  // synchronously inside the effect below, which is only for the async fetch.
  const [teachers, setTeachers] = useState([]);
  const [query,    setQuery]    = useState("");
  // Starts on the section's own department (e.g. BSIT 1-A opens straight to
  // BSIT) instead of an "All" chip the admin had to click past every time.
  // Falls back to null (no filter, shows everyone) only if the caller has
  // no program code to pass — see the filter below.
  const [dept,     setDept]     = useState(state?.programCode ?? null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);
  // "Check a specific time" — collapsed by default so the common
  // department+name flow stays uncluttered.
  const [slotOpen,  setSlotOpen]  = useState(false);
  const [slotDay,   setSlotDay]   = useState(null);
  const [slotStart, setSlotStart] = useState("");
  const [slotEnd,   setSlotEnd]   = useState("");
  const ref      = useRef(null);
  const inputRef = useRef(null);

  // Load candidate teachers when popover opens
  useEffect(() => {
    if (!state) return;
    getPoolCandidateTeachers({
      termId,
      subjectId: state.item.subject?.id,
    })
      .then(data => {
        const sorted = [...data].sort((a, b) => {
          const aOk = a.hasOpenTime && !a.atCapacity;
          const bOk = b.hasOpenTime && !b.atCapacity;
          if (aOk !== bOk) return aOk ? -1 : 1;
          return (a.teacher.last_name ?? "").localeCompare(b.teacher.last_name ?? "");
        });
        setTeachers(sorted);
      })
      .catch(e => setError(e.message ?? "Failed to load teachers"))
      .finally(() => setLoading(false));
    setTimeout(() => inputRef.current?.focus(), 60);
  }, [state?.item?.poolItemId]);

  // Close on outside click
  useEffect(() => {
    if (!state) return;
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [state, onClose]);

  // Close on Escape
  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Departments present among the candidates, for the filter chips below.
  // No "All" chip anymore — the filter instead starts on the section's own
  // department (see dept's initial state) and a null dept just shows
  // everyone, so a missing program code still can't silently hide a valid
  // substitute.
  const departments = useMemo(() => {
    const set = new Set();
    for (const t of teachers) for (const d of t.departmentTags) set.add(d);
    return [...set].sort();
  }, [teachers]);

  const halfHourMarks = useMemo(() => buildHalfHourMarks(dayEndTime, dayStartTime), [dayEndTime, dayStartTime]);

  // The pre-selected department can turn out to have no candidates at all
  // (e.g. every teacher for this subject is tagged for a different
  // department than the section's own) — and when there's only one
  // department total, no chip row renders to click out of it. Fall back to
  // showing everyone rather than leaving the admin stuck on an empty list
  // with no visible way to fix it. Derived at render time, not via an
  // effect + setDept, so it can never trigger an extra render pass.
  const effectiveDept = (teachers.length > 0 && dept && !departments.includes(dept)) ? null : dept;

  // A complete, valid day/time query — all three picked and end after start.
  const slotActive = slotDay != null && Boolean(slotStart) && Boolean(slotEnd) && slotStart < slotEnd;

  // Department + name filter first, then — only once a slot query is
  // actually complete — tag each remaining teacher with isFreeAtSlot and
  // bubble the free ones to the top. No day/time picked yet just leaves the
  // list in its original hasOpenTime-sorted order from the fetch above.
  const filtered = useMemo(() => {
    const base = teachers.filter(t => {
      if (effectiveDept && !t.departmentTags.includes(effectiveDept)) return false;
      const name = `${t.teacher.first_name} ${t.teacher.middle_name ?? ""} ${t.teacher.last_name}`.toLowerCase();
      return name.includes(query.toLowerCase());
    });
    if (!slotActive) return base;
    return base
      .map(t => ({ ...t, isFreeAtSlot: isTeacherFreeAtSlot(t, slotDay, slotStart, slotEnd) }))
      .sort((a, b) => {
        if (a.isFreeAtSlot !== b.isFreeAtSlot) return a.isFreeAtSlot ? -1 : 1;
        return (a.teacher.last_name ?? "").localeCompare(b.teacher.last_name ?? "");
      });
  }, [teachers, effectiveDept, query, slotActive, slotDay, slotStart, slotEnd]);

  if (!state) return null;

  // Fixed footprint, centered on the Unscheduled panel (state.rect is that
  // panel's own bounding rect — see handleOpenTeacherPicker in
  // ManagePanel.jsx) instead of anchored below whichever pool card was
  // clicked. Also always the same size regardless of how many teachers
  // come back, or whether the time-search section is open — the teacher
  // list below (flex: 1) is what absorbs the difference via its own
  // internal scroll, not the popover itself.
  const { rect } = state;
  const POPOVER_WIDTH  = 290;
  const POPOVER_HEIGHT = 480;
  const top  = Math.max(8, Math.min(rect.top  + (rect.height - POPOVER_HEIGHT) / 2, window.innerHeight - POPOVER_HEIGHT - 8));
  const left = Math.max(8, Math.min(rect.left + (rect.width  - POPOVER_WIDTH)  / 2, window.innerWidth  - POPOVER_WIDTH  - 8));

  function clearSlot() {
    setSlotDay(null);
    setSlotStart("");
    setSlotEnd("");
  }

  const toggleLabel = slotActive
    ? `${DAYS.find(d => d.value === slotDay)?.label} ${fmt12(slotStart)} – ${fmt12(slotEnd)}`
    : "Check a specific time";

  return (
    <div
      ref={ref}
      className={styles.venuePop}
      style={{
        top, left, position: "fixed",
        width: POPOVER_WIDTH, height: POPOVER_HEIGHT,
        display: "flex", flexDirection: "column",
      }}
    >
      {/* Header */}
      <div className={styles.venuePopHeader} style={{ flexShrink: 0 }}>
        <p className={styles.venuePopTitle}>Claim Teacher</p>
        <p className={styles.venuePopSub}>
          {state.item.subject?.subject_code ?? "—"} · Unscheduled
        </p>
      </div>

      {/* Department filter */}
      {departments.length > 1 && (
        <div
          className={styles.filterChips}
          style={{ padding: "0 10px 8px", flexWrap: "nowrap", justifyContent: "center", flexShrink: 0 }}
        >
          {departments.map(d => (
            <button
              key={d}
              type="button"
              className={`${styles.filterChip} ${effectiveDept === d ? styles.filterChipActive : ""}`}
              // Slightly tighter than the shared .filterChip padding so all
              // 4 department codes fit one row at this popover's width —
              // scoped here only, other filterChip usages keep their own spacing.
              style={{ padding: "0 9px" }}
              onClick={() => setDept(d)}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {/* Check a specific time — collapsed by default */}
      <button
        type="button"
        className={`${styles.slotToggle} ${slotActive ? styles.slotToggleActive : ""}`}
        onClick={() => setSlotOpen(o => !o)}
      >
        <svg className={styles.slotToggleIcon} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
        </svg>
        <span className={styles.slotToggleLabel}>{toggleLabel}</span>
        <svg
          className={`${styles.slotToggleChevron} ${slotOpen ? styles.slotToggleChevronOpen : ""}`}
          width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {slotOpen && (
        <div className={styles.slotPickerBody}>
          <div className={styles.slotDayRow}>
            {DAYS.map(d => (
              <button
                key={d.value}
                type="button"
                className={`${styles.slotDayChip} ${slotDay === d.value ? styles.slotDayChipActive : ""}`}
                onClick={() => setSlotDay(d.value)}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div className={styles.slotTimeRow}>
            <select
              className={styles.slotTimeInput}
              value={slotStart}
              onChange={e => setSlotStart(e.target.value)}
              aria-label="Start time"
            >
              <option value="">Start</option>
              {halfHourMarks.map(t => (
                <option key={t} value={t}>{fmt12(t)}</option>
              ))}
            </select>
            <span className={styles.slotTimeSep}>to</span>
            <select
              className={styles.slotTimeInput}
              value={slotEnd}
              onChange={e => setSlotEnd(e.target.value)}
              aria-label="End time"
            >
              <option value="">End</option>
              {halfHourMarks.map(t => (
                <option key={t} value={t}>{fmt12(t)}</option>
              ))}
            </select>
          </div>
          {(slotDay != null || slotStart || slotEnd) && (
            <div className={styles.slotFooterRow}>
              <span className={styles.slotError}>
                {slotStart && slotEnd && slotStart >= slotEnd ? "End must be after start" : ""}
              </span>
              <button type="button" className={styles.slotClearBtn} onClick={clearSlot}>
                Clear
              </button>
            </div>
          )}
        </div>
      )}

      {/* Search */}
      <input
        ref={inputRef}
        className={styles.venuePopSearch}
        style={{ flexShrink: 0 }}
        placeholder="Search teacher…"
        value={query}
        onChange={e => setQuery(e.target.value)}
      />

      {/* List — flex: 1 fills whatever height remains in the fixed-size
          popover and scrolls internally, so the overall size never changes
          with the result count (overrides the shared class's max-height). */}
      <div className={styles.venuePopList} style={{ flex: 1, maxHeight: "none" }}>
        {loading && (
          <div className={styles.venuePopLoading}>
            <div className={styles.loadingSpinner} style={{ margin: "0 auto 8px" }} />
            Loading teachers…
          </div>
        )}
        {error && (
          <div className={styles.venuePopEmpty} style={{ color: "#dc2626" }}>{error}</div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className={styles.venuePopEmpty}>
            {teachers.length === 0
              ? "No active teachers found."
              : "No teacher matches the current filter."}
          </div>
        )}
        {!loading && !error && filtered.map(teacher => {
          // When a specific day/time is set, that's the dimension that
          // matters most — it overrides the general hasOpenTime pre-screen
          // rather than stacking with it, since "has SOME open time
          // somewhere" is moot once the admin has picked an exact slot.
          const isDisabled = teacher.atCapacity || (slotActive ? !teacher.isFreeAtSlot : !teacher.hasOpenTime);
          const badgeLabel = teacher.atCapacity
            ? "At Capacity"
            : slotActive
            ? (teacher.isFreeAtSlot ? "Free Then" : "Busy Then")
            : teacher.hasOpenTime
            ? "Has Open Time"
            : "Fully Booked";
          return (
            <button
              key={teacher.teacherId}
              type="button"
              className={`${styles.venuePopItem} ${isDisabled ? styles.venuePopItemDisabled : ""}`}
              onClick={() => !isDisabled && onSelect(state.item, teacher)}
              disabled={isDisabled}
              title={
                teacher.atCapacity
                  ? "Already at their section limit for this subject"
                  : slotActive && !teacher.isFreeAtSlot
                  ? "Not available at the selected day and time"
                  : !slotActive && !teacher.hasOpenTime
                  ? "No open block this term long enough for this subject"
                  : undefined
              }
            >
              <div>
                <div className={styles.venuePopItemName}>{teacher.teacher.last_name}, {teacher.teacher.first_name}</div>
                <div className={styles.venuePopItemType}>
                  {teacher.departmentTags.join(", ") || "—"}
                  {teacher.isAssigned && (
                    <span className={styles.venuePopItemAssignedTag} title="Officially assigned to teach this subject">
                      Assigned
                    </span>
                  )}
                </div>
              </div>
              <span className={`${styles.venuePopItemBadge} ${
                teacher.atCapacity                         ? styles.venuePopItemBadgeBusy :
                slotActive ? (teacher.isFreeAtSlot          ? styles.venuePopItemBadgeAvail : styles.venuePopItemBadgeBusy) :
                teacher.hasOpenTime                         ? styles.venuePopItemBadgeAvail : styles.venuePopItemBadgeBusy
              }`}>
                {badgeLabel}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
