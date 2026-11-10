"use client";
import { useCallback, useEffect, useState } from "react";
import styles from "../page.module.css";
import ViewScheduleTable from "./ViewScheduleTable";
import { getEntriesForTeacher, getTeacherBreaksForDisplay, getTeacherAvailabilityWindows } from "../../../reports/teacher-schedules/actions/reportActions";
import { getEntriesForVenue } from "../../../reports/room-venue-schedules/actions/reportActions";
import TeacherSwitchPopover from "./TeacherSwitchPopover";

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
  // Teacher-mode only — the cross-section "Unscheduled" pool tray (see
  // ViewScheduleTable.jsx), both placing an unscheduled subject onto the
  // grid and dragging an already-scheduled one back off it. All six are
  // owned by ManagePanel.jsx and passed straight through — this modal has
  // no pool state of its own.
  sections, pooledSubjects, savingPoolItemIds, onTogglePoolPattern, onPlacePoolPart, onDropToPool, onInvalidPoolDrop,
  // Teacher-mode only — lets the admin view a different teacher's schedule
  // without closing this modal. ManagePanel.jsx owns scheduleModal itself,
  // so switching is a callback up to it (same ownership split as onClose),
  // not local state here. The popover's own open/closed anchor state DOES
  // live here though, since it's purely a UI concern of this modal's header.
  onSwitchTeacher,
}) {
  const [switchPopover, setSwitchPopover] = useState(null); // { rect, currentTeacherId } | null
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
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(null);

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
    setError(null);
    setLoading(true);
    const fetcher = state.mode === "teacher" ? getEntriesForTeacher : getEntriesForVenue;
    Promise.all([
      fetcher(state.id, termId),
      state.mode === "teacher" ? getTeacherBreaksForDisplay(state.id, termId) : Promise.resolve([]),
      state.mode === "teacher" ? getTeacherAvailabilityWindows(state.id, termId) : Promise.resolve([]),
    ])
      .then(([entryData, breakData, windowData]) => {
        setEntries(entryData);
        setBreaks(breakData);
        setWindows(windowData);
      })
      .catch(e => setError(e.message ?? "Failed to load schedule."))
      .finally(() => setLoading(false));
  }, [state?.mode, state?.id, termId]);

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
        <div className={styles.scheduleModalHeader}>
          <div className={styles.scheduleModalHeaderLeft}>
            <div>
              <p className={styles.scheduleModalKicker}>
                {state.mode === "teacher" ? "Teacher Schedule" : "Room Schedule"}
              </p>
              <h3 className={styles.scheduleModalTitle}>{state.label}</h3>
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
              sections={sections}
              pooledSubjects={pooledSubjects}
              savingPoolItemIds={savingPoolItemIds}
              onTogglePoolPattern={onTogglePoolPattern}
              onPlacePoolPart={onPlacePoolPart}
              onDropToPool={onDropToPool}
              onInvalidPoolDrop={onInvalidPoolDrop}
            />
          )}
        </div>
      </div>
    </div>
  );
}
