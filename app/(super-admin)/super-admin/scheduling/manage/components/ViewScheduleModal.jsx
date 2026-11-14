"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import styles from "../page.module.css";
import ViewScheduleTable from "./ViewScheduleTable";
import { getEntriesForTeacher, getTeacherBreaksForDisplay, getTeacherAvailabilityWindows, getTeacherLoadCaps, getTeacherAssignedUnits } from "../../../reports/teacher-schedules/actions/reportActions";
import { getEntriesForVenue } from "../../../reports/room-venue-schedules/actions/reportActions";
import TeacherSwitchPopover from "./TeacherSwitchPopover";
import BreakHelpPopover from "./BreakHelpPopover";

// Avatar gradients — a small fixed palette, picked deterministically per
// teacher id (not name, which can collide) so the same teacher always gets
// the same color across opens/switches, and adjacent teachers in
// TeacherSwitchPopover's list are visually distinguishable at a glance.
const AVATAR_GRADIENTS = [
  ["#4a87d0", "#2f5fa8"], // blue
  ["#8b5cf6", "#6d28d9"], // violet
  ["#14b8a6", "#0d7d70"], // teal
  ["#f59e0b", "#b45309"], // amber
  ["#fb7185", "#be123c"], // rose
  ["#6366f1", "#4338ca"], // indigo
];
function avatarGradientFor(id) {
  if (!id) return AVATAR_GRADIENTS[0];
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
}

// Teacher-mode grid is editable — see ViewScheduleTable.jsx — so a drag
// save needs a way to refresh this modal's own `entries` afterward instead
// of hand-rolling an optimistic patch here; room mode stays fully
// read-only. "Is this teacher/room busy elsewhere" is reachable straight
// from a subject block instead of having to leave Manage and generate a
// full report under Reports and Export. Reuses the exact same per-entity
// fetchers those report pages already use (getEntriesForTeacher/
// getEntriesForVenue) — no new query, no new server action.
export default function ViewScheduleModal({
  state, termId, dayEndTime, dayStartTime, gridHourlyView, onClose,
  // Teacher-mode only — lets the admin view a different teacher's schedule
  // without closing this modal. ManagePanel.jsx owns scheduleModal itself,
  // so switching is a callback up to it (same ownership split as onClose),
  // not local state here. The popover's own open/closed anchor state DOES
  // live here though, since it's purely a UI concern of this modal's header.
  onSwitchTeacher,
}) {
  const [switchPopover, setSwitchPopover] = useState(null); // { rect, currentTeacherId } | null
  // "?" button's own anchor state next to Switch Teacher — same local-only
  // ownership as switchPopover above, for the same reason (purely a UI
  // concern of this modal's header, not something ManagePanel needs to know
  // about).
  const [helpPopover, setHelpPopover] = useState(null); // { rect } | null
  // Tracks the last `state` this component actually rendered, purely so the
  // render-phase check below it can tell an open/close/switch transition
  // apart from an ordinary re-render — see that check's own comment.
  const [prevModalState, setPrevModalState] = useState(state);
  const [entries, setEntries] = useState([]);
  // Teacher-mode only — permanent "Break Time" blocks on the grid (see
  // ViewScheduleTable.jsx), not fetched at all for room mode (a room has no
  // break windows of its own).
  const [breaks, setBreaks] = useState([]);
  // Teacher-mode only — every availability window configured for this
  // teacher this term (id + day + bounds), regardless of whether it has any
  // breaks yet. Lets the grid's "click an empty slot" Add Break popover
  // know which availability_id a new break on that day attaches to. See
  // getTeacherAvailabilityWindows' own comment in reportActions.js.
  const [windows, setWindows] = useState([]);
  // Teacher-mode only — this teacher's own configured caps/profile fields,
  // for the header indicators below.
  const [loadCaps, setLoadCaps] = useState({ max_load_units: null, max_teaching_hours: null, max_teaching_days: null, employment_type: null, department_tags: [] });
  // Teacher-mode only — same figure the Subject Assignments page shows as
  // "Credit Units" (see getTeacherAssignedUnits' own comment) — kept in sync
  // with that page on purpose, not derived from this modal's own `entries`.
  const [assignedUnits, setAssignedUnits] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);
  // Fallback max-hours-per-week by employment type, used only when this
  // teacher has no personal max_teaching_hours override — same source
  // (localStorage, configured via Subject Assignments' gear icon) and same
  // defaults (34/18) as that page's own getTeachingHoursLimit, so this
  // modal's Hours cap never disagrees with what Subject Assignments shows
  // for the same teacher. Read once via a lazy initializer rather than an
  // effect — avoids a render where the pill briefly shows the hardcoded
  // default before the real configured value loads in.
  const [hoursPolicies] = useState(() => {
    try {
      const raw = localStorage.getItem("gradus_scheduling_policies");
      if (raw) {
        const p = JSON.parse(raw);
        return {
          maxTeachingHoursFullTime: p.maxTeachingHoursFullTime ?? 34,
          maxTeachingHoursPartTime: p.maxTeachingHoursPartTime ?? 18,
        };
      }
    } catch {}
    return { maxTeachingHoursFullTime: 34, maxTeachingHoursPartTime: 18 };
  });

  const refetch = useCallback(() => {
    if (!state || !termId) return;
    setError(null);
    const fetcher = state.mode === "teacher" ? getEntriesForTeacher : getEntriesForVenue;
    return fetcher(state.id, termId)
      .then(setEntries)
      .catch(e => setError(e.message ?? "Failed to load schedule."));
  }, [state?.mode, state?.id, termId]);

  // A break move/add/delete only ever touches teacher_availability_breaks,
  // not schedule_entries — separate from `refetch` above so a break change
  // doesn't need to needlessly re-fetch entries too.
  const refetchBreaks = useCallback(() => {
    if (!state || !termId || state.mode !== "teacher") return;
    return getTeacherBreaksForDisplay(state.id, termId)
      .then(setBreaks)
      .catch(e => setError(e.message ?? "Failed to load schedule."));
  }, [state?.mode, state?.id, termId]);

  useEffect(() => {
    if (!state || !termId) return;
    setEntries([]);
    setBreaks([]);
    setWindows([]);
    setLoadCaps({ max_load_units: null, max_teaching_hours: null, max_teaching_days: null, employment_type: null, department_tags: [] });
    setAssignedUnits(0);
    setError(null);
    setLoading(true);
    const fetcher = state.mode === "teacher" ? getEntriesForTeacher : getEntriesForVenue;
    Promise.all([
      fetcher(state.id, termId),
      state.mode === "teacher" ? getTeacherBreaksForDisplay(state.id, termId) : Promise.resolve([]),
      state.mode === "teacher" ? getTeacherAvailabilityWindows(state.id, termId) : Promise.resolve([]),
      state.mode === "teacher" ? getTeacherLoadCaps(state.id) : Promise.resolve({ max_load_units: null, max_teaching_hours: null, max_teaching_days: null, employment_type: null, department_tags: [] }),
      state.mode === "teacher" ? getTeacherAssignedUnits(state.id, termId) : Promise.resolve(0),
    ])
      .then(([entryData, breakData, windowData, capsData, unitsData]) => {
        setEntries(entryData);
        setBreaks(breakData);
        setWindows(windowData);
        setLoadCaps(capsData);
        setAssignedUnits(unitsData);
      })
      .catch(e => setError(e.message ?? "Failed to load schedule."))
      .finally(() => setLoading(false));
  }, [state?.mode, state?.id, termId]);

  // Header indicators — teacher mode only. Hours is plain duration_minutes,
  // summed per entry straight from this modal's own `entries` (a split
  // subject's lecture and lab blocks are separate clock hours, both real
  // teaching time), split into lecture vs. lab by session_type — anything
  // not explicitly 'lab' (lecture, pe, ojt) is bucketed under lecture, so
  // lecture+lab always reconstructs the same total shown on its own pill.
  // Units intentionally is NOT derived from `entries` — see
  // getTeacherAssignedUnits' own comment for why it matches the Subject
  // Assignments page's figure instead of the actual scheduled load. Days is
  // the count of distinct weekdays this teacher is actually scheduled on;
  // Conflicts mirrors the same conflict_flag the grid itself paints red.
  const loadSummary = useMemo(() => {
    if (state?.mode !== "teacher") return null;
    let lectureMinutes = 0;
    let labMinutes = 0;
    for (const e of entries) {
      if (e.session_type === "lab") labMinutes += e.duration_minutes ?? 0;
      else lectureMinutes += e.duration_minutes ?? 0;
    }
    const scheduledDays = new Set(entries.map((e) => e.day_of_week)).size;
    const conflictCount = entries.filter((e) => e.conflict_flag).length;
    const effectiveMaxHours = loadCaps.max_teaching_hours != null
      ? Number(loadCaps.max_teaching_hours)
      : loadCaps.employment_type === "full_time"
        ? hoursPolicies.maxTeachingHoursFullTime
        : loadCaps.employment_type === "part_time"
          ? hoursPolicies.maxTeachingHoursPartTime
          : null;
    return {
      units: assignedUnits,
      maxUnits: loadCaps.max_load_units,
      lectureHours: lectureMinutes / 60,
      labHours: labMinutes / 60,
      hours: (lectureMinutes + labMinutes) / 60,
      maxHours: effectiveMaxHours,
      days: scheduledDays,
      maxDays: loadCaps.max_teaching_days,
      conflicts: conflictCount,
    };
  }, [state?.mode, entries, loadCaps, assignedUnits, hoursPolicies]);

  const teacherInitials = state?.mode === "teacher"
    ? state.label.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()
    : "";
  const EMPLOYMENT_LABEL = { full_time: "Full Time", part_time: "Part Time" };

  useEffect(() => {
    function handler(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // This component stays mounted (ManagePanel.jsx always renders it; `state`
  // just toggles whether it draws anything) — so without resetting this,
  // closing the whole modal with the switch-teacher popover still open
  // would leave it open, misplaced, for whatever this modal shows next.
  // React's own "adjust state when a prop changes" pattern (comparing
  // during render, not in an effect) — `scheduleModal` only ever gets a new
  // object identity from an explicit setScheduleModal call in
  // ManagePanel.jsx, never from an unrelated re-render, so this can't
  // mis-fire on every render. A legitimate switch (onSwitchTeacher below)
  // already closes the popover explicitly too, so this re-running then is
  // harmless, not a conflict.
  if (state !== prevModalState) {
    setPrevModalState(state);
    setSwitchPopover(null);
    setHelpPopover(null);
  }

  if (!state) return null;

  function handleSwitchTeacherSelect(teacher) {
    setSwitchPopover(null);
    onSwitchTeacher?.(teacher);
  }

  return (
    <div className={styles.scheduleModalOverlay} onClick={onClose}>
      <div
        className={`${styles.scheduleModalDialog} ${state.mode === "teacher" ? styles.scheduleModalDialogWide : ""}`}
        onClick={e => e.stopPropagation()}
      >
        <div className={`${styles.scheduleModalHeader} ${state.mode === "teacher" ? styles.scheduleModalHeaderTeacher : ""}`}>
          <div className={styles.scheduleModalHeaderLeft}>
            <div className={styles.scheduleModalHeaderTop}>
              {state.mode === "teacher" && (
                <div
                  className={styles.teacherAvatar}
                  style={{ background: `linear-gradient(135deg, ${avatarGradientFor(state.id).join(", ")})` }}
                  aria-hidden="true"
                >
                  {teacherInitials}
                </div>
              )}
              <div>
                <p className={styles.scheduleModalKicker}>
                  {state.mode === "teacher" ? "Teacher Schedule" : "Room Schedule"}
                </p>
                <div className={styles.scheduleModalTitleRow}>
                  <h3 className={styles.scheduleModalTitle}>{state.label}</h3>
                  {state.mode === "teacher" && !loading && loadCaps.employment_type && (
                    <span
                      className={`${styles.employmentBadge} ${
                        loadCaps.employment_type === "full_time" ? styles.employmentBadgeFull : styles.employmentBadgePart
                      }`}
                    >
                      {EMPLOYMENT_LABEL[loadCaps.employment_type] ?? loadCaps.employment_type}
                    </span>
                  )}
                  {state.mode === "teacher" && (loadCaps.department_tags ?? []).map((d) => (
                    <span key={d} className={styles.deptBadgeSmall}>{d}</span>
                  ))}
                </div>
              </div>
              {state.mode === "teacher" && onSwitchTeacher && (
                <button
                  type="button"
                  className={styles.switchTeacherBtn}
                  onClick={e => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setSwitchPopover(prev => prev ? null : { rect, currentTeacherId: state.id });
                  }}
                >
                  Switch Teacher
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 12 15 18 9"/>
                  </svg>
                </button>
              )}
            </div>
            {state.mode === "teacher" && !loading && !error && loadSummary && (
              <div className={styles.teacherLoadStats}>
                <span
                  className={`${styles.statPill} ${styles.statPillLecture}`}
                  title="Lecture (and PE/OJT) hours this term"
                >
                  <LectureStatIcon />
                  <span className={styles.statPillBody}>
                    <span className={styles.statPillValue}>{loadSummary.lectureHours.toFixed(1)}</span>
                    <span className={styles.statPillLabel}>Lecture</span>
                  </span>
                </span>
                <span
                  className={`${styles.statPill} ${styles.statPillLab}`}
                  title="Laboratory hours this term"
                >
                  <LabStatIcon />
                  <span className={styles.statPillBody}>
                    <span className={styles.statPillValue}>{loadSummary.labHours.toFixed(1)}</span>
                    <span className={styles.statPillLabel}>Lab</span>
                  </span>
                </span>
                <span
                  className={`${styles.statPill} ${styles.statPillHours} ${loadSummary.maxHours != null && loadSummary.hours > loadSummary.maxHours ? styles.statPillOver : ""}`}
                  title="Scheduled teaching hours this term vs. this teacher's configured max"
                >
                  <ClockStatIcon />
                  <span className={styles.statPillBody}>
                    <span className={styles.statPillValue}>
                      {loadSummary.hours.toFixed(1)}{loadSummary.maxHours != null ? `/${loadSummary.maxHours}` : ""}
                    </span>
                    <span className={styles.statPillLabel}>Hours</span>
                  </span>
                </span>
                <span
                  className={`${styles.statPill} ${styles.statPillUnits} ${loadSummary.maxUnits != null && loadSummary.units > loadSummary.maxUnits ? styles.statPillOver : ""}`}
                  title="Assigned load units this term vs. this teacher's max load units (matches Subject Assignments)"
                >
                  <StackStatIcon />
                  <span className={styles.statPillBody}>
                    <span className={styles.statPillValue}>
                      {loadSummary.units}{loadSummary.maxUnits != null ? `/${loadSummary.maxUnits}` : ""}
                    </span>
                    <span className={styles.statPillLabel}>Units</span>
                  </span>
                </span>
                <span
                  className={`${styles.statPill} ${styles.statPillDays} ${loadSummary.maxDays != null && loadSummary.days > loadSummary.maxDays ? styles.statPillOver : ""}`}
                  title="Distinct days this teacher is scheduled vs. their max teaching days"
                >
                  <CalendarStatIcon />
                  <span className={styles.statPillBody}>
                    <span className={styles.statPillValue}>
                      {loadSummary.days}{loadSummary.maxDays != null ? `/${loadSummary.maxDays}` : ""}
                    </span>
                    <span className={styles.statPillLabel}>Days</span>
                  </span>
                </span>
                <span
                  className={`${styles.statPill} ${loadSummary.conflicts > 0 ? styles.statPillDanger : styles.statPillGood}`}
                  title="Scheduling conflicts on this teacher's calendar"
                >
                  {loadSummary.conflicts > 0 ? <AlertStatIcon /> : <CheckStatIcon />}
                  <span className={styles.statPillBody}>
                    <span className={styles.statPillValue}>{loadSummary.conflicts}</span>
                    <span className={styles.statPillLabel}>Conflicts</span>
                  </span>
                </span>
                <button
                  type="button"
                  className={styles.breakHelpTextBtn}
                  onClick={e => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setHelpPopover(prev => prev ? null : { rect });
                  }}
                >
                  How to add break time
                  <span className={styles.breakHelpTextBtnMark} aria-hidden="true">?</span>
                </button>
              </div>
            )}
          </div>
          <button type="button" className={styles.scheduleModalCloseBtn} onClick={onClose} title="Close">
            ✕
          </button>
        </div>

        {switchPopover && (
          <TeacherSwitchPopover
            state={switchPopover}
            onSelect={handleSwitchTeacherSelect}
            onClose={() => setSwitchPopover(null)}
          />
        )}

        {helpPopover && (
          <BreakHelpPopover
            state={helpPopover}
            onClose={() => setHelpPopover(null)}
          />
        )}

        <div className={styles.scheduleModalBody}>
          {loading && (
            <div className={styles.venuePopLoading}>
              <div className={styles.loadingSpinner} style={{ margin: "0 auto 8px" }} />
              Loading schedule…
            </div>
          )}
          {error && <p style={{ color: "#dc2626" }}>{error}</p>}
          {!loading && !error && (
            <ViewScheduleTable
              entries={entries}
              breaks={breaks}
              windows={windows}
              dayEndTime={dayEndTime}
              dayStartTime={dayStartTime}
              mode={state.mode}
              gridHourlyView={gridHourlyView}
              termId={termId}
              onEntryMoved={refetch}
              onBreakMoved={refetchBreaks}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ── Header stat icons ────────────────────────────────────────────────────
function ClockStatIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 16 14" />
    </svg>
  );
}

function LectureStatIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 10v6M2 10l10-5 10 5-10 5-10-5z" />
      <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
    </svg>
  );
}

function LabStatIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 2v6.5L4.5 17a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L15 8.5V2" />
      <path d="M8 2h8" />
      <path d="M7 15h10" />
    </svg>
  );
}

function StackStatIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
    </svg>
  );
}

function CalendarStatIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function AlertStatIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function CheckStatIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polyline points="8 12.5 10.8 15.5 16 9.5" />
    </svg>
  );
}
