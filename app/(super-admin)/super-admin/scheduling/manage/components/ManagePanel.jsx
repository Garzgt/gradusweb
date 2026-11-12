"use client";
/* eslint-disable react-hooks/set-state-in-effect */

import { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import styles from "../page.module.css";
import ScheduleFilterBar       from "./ScheduleFilterBar";
import DraggableScheduleTable, { POOL_ELIGIBLE_SUBJECT_TYPES } from "./DraggableScheduleTable";
import CourseTable             from "./CourseTable";
import FloatingSaveBar         from "./FloatingSaveBar";
import VenueEditPopover        from "./VenueEditPopover";
import ViewSchedulePopover     from "./ViewSchedulePopover";
import ViewScheduleModal       from "./ViewScheduleModal";
import PoolTeacherPopover      from "./PoolTeacherPopover";
import TeacherSwitchPopover    from "./TeacherSwitchPopover";
import FindAvailabilityModal   from "../../../rooms-venues/components/FindAvailabilityModal";
import {
  getEntriesForSection,
  getSubjectsForSection,
  deleteSchedulesByScope,
  checkDropConflicts,
  checkNewEntryConflicts,
  batchSaveEntryMoves,
  getEntryAvailabilityMap,
  getAvailableVenues,
  setDayEndTime,
  getDisplayBounds,
  setGridHourlyView,
  getPoolItemsForTerm,
  savePoolItems,
} from "../actions/manageActions";
// pickAutoVenue (room-conflict auto-switch) and describeConflicts (hard-block
// toast wording) now live in ../lib/dragShared.js, shared with
// ViewScheduleTable.jsx's own smaller drag feature in the Teacher Schedule
// modal, so both reproduce the exact same auto-switch/block behavior.
import { pickAutoVenue, describeConflicts } from "../lib/dragShared.js";

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

// ── Stepper ───────────────────────────────────────────────────────────────────
const STEPS = [
  { label: "Setup",        num: 1, state: "done"    },
  { label: "Generate",     num: 2, state: "done"    },
  { label: "Manage",       num: 3, state: "active"  },
  { label: "Conflicts",    num: 4, state: "pending" },
  { label: "Publish",      num: 5, state: "pending" },
  { label: "Gen. History", num: 6, state: "pending" },
];

function Stepper() {
  return (
    <div className={styles.stepper}>
      {STEPS.map((step, i) => (
        <div key={step.num} className={styles.stepItem}>
          <div className={styles.stepContent}>
            <div className={`${styles.stepDot} ${
              step.state === "done"   ? styles.stepDotDone   :
              step.state === "active" ? styles.stepDotActive :
                                        styles.stepDotPending
            }`}>
              {step.state === "done" ? "✓" : step.num}
            </div>
            <span className={`${styles.stepLabel} ${
              step.state === "done"   ? styles.stepLabelDone   :
              step.state === "active" ? styles.stepLabelActive :
                                        styles.stepLabelPending
            }`}>
              {step.label}
            </span>
          </div>
          {i < STEPS.length - 1 && (
            <div className={`${styles.stepConnector} ${step.state === "done" ? styles.stepConnectorDone : ""}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ── Section info bar ──────────────────────────────────────────────────────────
function SectionInfoBar({ section, entries, activeTerm }) {
  const conflictCount   = entries.filter(e => e.conflict_flag).length;
  const totalMinutes    = entries.reduce((a, e) => a + (e.duration_minutes ?? 0), 0);
  const totalHours      = (totalMinutes / 60).toFixed(1);

  return (
    <div className={styles.sectionInfoBar}>
      <div className={styles.sectionInfoLeft}>
        <span className={styles.sectionCodeBadge}>{section.section_code}</span>
        <div className={styles.sectionMeta}>
          <p className={styles.sectionMetaTitle}>
            {section.programs?.name ?? section.programs?.code ?? "—"} · Year {section.year_level}
          </p>
          <p className={styles.sectionMetaSub}>
            {activeTerm?.school_year ?? "—"} · Semester {activeTerm?.semester ?? "—"}
          </p>
        </div>
      </div>
      <div className={styles.sectionInfoStats}>
        <div className={styles.sectionStat}>
          <span className={styles.sectionStatValue}>{entries.length}</span>
          <span className={styles.sectionStatLabel}>Scheduled</span>
        </div>
        <div className={styles.sectionStat}>
          <span className={`${styles.sectionStatValue} ${conflictCount > 0 ? styles.sectionStatValueConflict : ""}`}>
            {conflictCount}
          </span>
          <span className={styles.sectionStatLabel}>Conflicts</span>
        </div>
        <div className={styles.sectionStat}>
          <span className={styles.sectionStatValue}>{totalHours}h</span>
          <span className={styles.sectionStatLabel}>Weekly Hrs</span>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ManagePanel({
  activeTerm,
  programs,
  sections,
  totalEntries,
  totalConflicts,
  dayEndTime: initialDayEndTime,
  dayStartTime = "07:00",
  // Day end time's own real floor (updateDayEndTime can never shrink it
  // below this) — see the "Day ends at" dropdown's own comment for why
  // this is fetched instead of a fixed constant.
  generationEndTime = "17:30",
  // The real window to DISPLAY — reconstructed from the whole term's
  // actual schedule_entries (see getTermScheduleDisplayBounds), not the
  // live dayStartTime/dayEndTime policy above. Those two stay exactly
  // what they were — the current config, used only for drag/drop/resize
  // legality — this pair is new and separate, used only for the grid's
  // shape and for positioning already-placed entries.
  displayDayStartTime: initialDisplayDayStartTime = "07:00",
  displayDayEndTime: initialDisplayDayEndTime = "17:30",
  // Manage grid display toggle — purely visual (see
  // lib/timeGrid.js's buildHourLabel), never affects row math/positioning.
  gridHourlyView: initialGridHourlyView = false,
}) {
  // Filter state
  const [filterProgram,     setFilterProgram]     = useState("");
  const [filterYear,        setFilterYear]        = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState("");

  // Admin-configurable grid end time (Manage-only — lib/schedulingHours.js).
  // Lives in local state, not just the server-fetched prop, so the
  // dropdown control can update it immediately without a full page reload.
  const [dayEndTime, setDayEndTimeState] = useState(initialDayEndTime);
  const [isAdjustingDayEnd, setIsAdjustingDayEnd] = useState(false);
  // The grid's actually-rendered window — same local-state treatment as
  // dayEndTime above, and for the same reason: setDayEndTime's server
  // action now returns the freshly-recomputed display bounds alongside the
  // raw value, so the grid can grow/shrink immediately instead of only
  // updating after a full page reload re-fetches getManagePageData.
  const [displayDayStartTime, setDisplayDayStartTimeState] = useState(initialDisplayDayStartTime);
  const [displayDayEndTime, setDisplayDayEndTimeState] = useState(initialDisplayDayEndTime);
  // Grid display toggle (By 30 min / By hour) — same local-state treatment
  // so the ruler updates immediately without a page reload.
  const [gridHourlyView, setGridHourlyViewState] = useState(initialGridHourlyView);
  const [isAdjustingGridView, setIsAdjustingGridView] = useState(false);

  // Data state
  const [entries,       setEntries]       = useState([]);
  const [savedEntries,  setSavedEntries]  = useState([]); // last persisted snapshot
  const [subjects,      setSubjects]      = useState([]);
  const [isFetching,    setIsFetching]    = useState(false);
  const [fetchError,    setFetchError]    = useState(null);

  // Pending drag-drop changes
  const [pendingChanges, setPendingChanges] = useState([]);
  const [isSaving,       setIsSaving]       = useState(false);
  const [saveError,      setSaveError]      = useState(null);
  // "Unschedule All" (current section's whole timetable, moved to the
  // Unscheduled pool in one action) — own loading flag, separate from the
  // generic isSaving above, so the toolbar button's own spinner/disabled
  // state doesn't get tangled up with unrelated single-entry saves.
  const [isUnschedulingAll, setIsUnschedulingAll] = useState(false);
  // Entry ids currently mid-autoSaveChange — lets the specific block(s)
  // being saved show their own loading effect, instead of only the
  // page-wide isSaving flag the floating save bar already shows.
  const [savingEntryIds, setSavingEntryIds] = useState(() => new Set());
  // Pool item ids currently mid-autoSaveChange for an unschedule/reopen.
  // handleDropToPool removes the dragged block from `entries` (and adds its
  // pool card) BEFORE the save even starts, so by the time savingEntryIds
  // above would mark that entry id, there's no block left on the grid to
  // show it on — this tracks the pool CARD instead, the thing that's
  // actually still visible while the save is in flight.
  const [savingPoolItemIds, setSavingPoolItemIds] = useState(() => new Set());
  // Two autoSaveChange calls can overlap (e.g. dragging a second subject to
  // Unscheduled before the first one's save round trip has returned, on a
  // slow connection). A sequence-number guard alone ("only apply a refetch
  // if no later-STARTED call's refetch already landed") isn't actually
  // enough — it only orders refetches by which call started first, not by
  // which writes have actually committed. A real, confirmed case: call A
  // starts, call B starts before A's write finishes, A's write (and
  // refetch) resolves FIRST — a sequence guard happily applies it, but
  // that snapshot was taken before B's own delete committed, so B's
  // just-unscheduled block comes right back onto the grid even though it's
  // also now sitting correctly in the pool — a visible duplicate. The fix
  // is to count in-flight saves instead: only the call that brings the
  // count back to 0 (i.e. genuinely the LAST one to finish writing, not
  // just the last one to have started) does the one refetch, which by
  // construction can only run after every overlapping write has landed.
  const inFlightSavesRef = useRef(0);
  // Synchronous mirror of pendingChanges, same reasoning as
  // pooledSubjectsRef below — autoSaveChange reads/writes this instead of
  // the closed-over pendingChanges state so two overlapping calls can't
  // undo each other's pending-change cleanup with a stale snapshot.
  const pendingChangesRef = useRef(pendingChanges);
  useEffect(() => { pendingChangesRef.current = pendingChanges; });

  // Venue edit popover
  const [venuePopover, setVenuePopover] = useState(null);
  // { entry, rect }

  // View teacher/room schedule — the small 2-choice popover opened from a
  // block's view-schedule button, and the read-only weekly-grid modal
  // opened once a choice is made.
  const [viewSchedulePopover, setViewSchedulePopover] = useState(null);
  // { entry, rect }
  const [scheduleModal, setScheduleModal] = useState(null);
  // { mode: "teacher" | "room", id, label, entry }

  // "View Teacher Schedule" header button — opens the same teacher picker
  // TeacherSwitchPopover already provides (reused as-is), anchored to the
  // header button instead of a switch-teacher control inside an
  // already-open modal. Picking a teacher opens scheduleModal in "teacher"
  // mode exactly like any other entry point into it.
  const [teacherSchedulePicker, setTeacherSchedulePicker] = useState(null);
  // { rect, currentTeacherId: null }

  // "Find Room Availability" header button — reuses the exact modal from
  // the Rooms & Venues page (FindAvailabilityModal.jsx) as-is, same reason
  // as reusing TeacherSwitchPopover above: one query/UI to maintain instead
  // of a second copy drifting out of sync. Its own CSS module import
  // resolves relative to where that file lives, not where it's rendered
  // from, so no style changes were needed to use it here.
  const [showRoomAvailability, setShowRoomAvailability] = useState(false);

  // Pool teacher picker popover (claiming a teacher for an unscheduled subject)
  const [poolTeacherPopover, setPoolTeacherPopover] = useState(null);
  // { item, rect }

  // Drag availability map (fetched on drag start)
  const [dragAvailability, setDragAvailability] = useState(null);
  // True from the instant a drag/click-to-move begins until the fetch
  // above actually resolves or fails — distinct from dragAvailability
  // being null, since that stays null for the whole gap too. Gates
  // DraggableScheduleTable's drop handlers against completing a placement
  // before the color guide has loaded (see handleDragStarted below), and
  // drives the "checking…" visuals instead of a misleading default.
  const [isDragAvailabilityLoading, setIsDragAvailabilityLoading] = useState(false);
  // Invalidates a cancelled drag's late-resolving fetch so it can't clobber
  // a newer drag's own in-flight loading state (see handleDragStarted).
  const dragRequestIdRef = useRef(0);

  // Room change toast
  const [roomChangeToast, setRoomChangeToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Unscheduled pool (drag-out of the table) — lecture_only, lecture_lab,
  // and pe subjects (see POOL_ELIGIBLE_SUBJECT_TYPES).
  const [pooledSubjects, setPooledSubjects] = useState([]);
  const [poolToast,      setPoolToast]      = useState(null); // { message }
  const poolToastTimerRef = useRef(null);

  // A setState updater function does NOT run synchronously at the call
  // site — React only invokes it during the next render — so code right
  // after a setPooledSubjects(prev => ...) call can't rely on reading
  // anything that updater decided. This ref is a synchronous mirror kept
  // current after every render (covers the general case) AND written to
  // directly, in the same breath as setPooledSubjects, by handleDropToPool
  // itself (closes the one race that actually matters here: two rapid
  // drags of different parts of the same split subject into Unscheduled,
  // where the second call needs to see the pool item the first call just
  // created before React has had any chance to re-render in between).
  const pooledSubjectsRef = useRef(pooledSubjects);
  useEffect(() => { pooledSubjectsRef.current = pooledSubjects; });

  // Cleanup toast timers on unmount
  useEffect(() => () => {
    clearTimeout(toastTimerRef.current);
    clearTimeout(poolToastTimerRef.current);
  }, []);

  // Warn before the browser tab closes, reloads, or navigates away while
  // something is only sitting in local state, not yet in the database — a
  // queued but unsaved move/placement (pendingChanges), or worse, a pool
  // part that was already unscheduled (its old database row is gone) but
  // not yet placed back and saved. That second case has no database record
  // of the subject still needing a session at all — it exists only in this
  // browser tab's memory — so losing the tab loses the subject with no way
  // back through the UI.
  useEffect(() => {
    const hasUnplacedPoolPart = pooledSubjects.some(item => item.parts.some(p => !p.placed));
    if (pendingChanges.length === 0 && !hasUnplacedPoolPart) return;
    function handleBeforeUnload(e) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [pendingChanges, pooledSubjects]);

  // Load any pool items already persisted for this term (see
  // schedule_pool_items / getPoolItemsForTerm in manageActions.js) — a
  // subject some earlier, possibly now-closed browser tab unscheduled but
  // never finished re-placing. poolSyncArmedRef only flips to true on a
  // SUCCESSFUL fetch, never in a catch or finally — the sync effect below
  // refuses to run otherwise, since writing back whatever pooledSubjects
  // happens to hold (its empty initial value, on a failed fetch) would
  // delete every already-persisted row for this term instead of restoring
  // them, which is exactly the data loss this feature exists to prevent.
  // `cancelled` guards against React Strict Mode's dev-only double-invoke of
  // effects (mount, cleanup, mount again) — without it, both invocations'
  // fetches resolve and both append the same hydrated items into
  // pooledSubjects, producing duplicate poolItemIds (surfaced as a React
  // "two children with the same key" warning, and as a hard Postgres error
  // from savePoolItems's own upsert, which can't update the same row twice
  // in one statement). The cleanup from the first, superseded invocation
  // flips `cancelled` before its own fetch resolves, so only the second,
  // real invocation's result is ever applied.
  const poolSyncArmedRef = useRef(false);
  useEffect(() => {
    if (!activeTerm?.id) return;
    let cancelled = false;
    getPoolItemsForTerm(activeTerm.id)
      .then(items => {
        if (cancelled) return;
        // _fromHydration marks an item as loaded from the database rather
        // than created by something the admin just did this session — see
        // the staleness-reconciliation effect below for why that
        // distinction matters.
        if (items.length > 0) setPooledSubjects(prev => [...prev, ...items.map(item => ({ ...item, _fromHydration: true }))]);
        poolSyncArmedRef.current = true;
      })
      .catch(() => {
        // Leave poolSyncArmedRef false for this session — see comment above.
      });
    return () => { cancelled = true; };
  }, [activeTerm?.id]);

  // Mirrors pooledSubjects into the database on every change, debounced so
  // a quick sequence of pool actions doesn't fire one save per keystroke-
  // equivalent. One effect covers every pool mutation (unschedule, reopen,
  // merge, place, claim, pattern toggle) instead of a persistence call
  // threaded into each handler individually, so none of that existing logic
  // needed to change. Best-effort — a failed sync here just retries on the
  // next pooledSubjects change; Part 1's page-leave warning and
  // save-failure rollback already cover the more acute risks.
  const poolSyncTimerRef = useRef(null);
  useEffect(() => {
    if (!activeTerm?.id || !poolSyncArmedRef.current) return;
    clearTimeout(poolSyncTimerRef.current);
    poolSyncTimerRef.current = setTimeout(() => {
      savePoolItems({ termId: activeTerm.id, items: pooledSubjects }).catch(() => {});
    }, 800);
    return () => clearTimeout(poolSyncTimerRef.current);
  }, [pooledSubjects, activeTerm?.id]);

  // Delete modal
  const [deleteScope,     setDeleteScope]     = useState("single_section");
  const [deleteProgramId, setDeleteProgramId] = useState("");
  const [isDeleting,      setIsDeleting]      = useState(false);
  const [deleteError,     setDeleteError]     = useState(null);
  const [deleteFeedback,  setDeleteFeedback]  = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  // In-app confirm step for the Delete button — replaces the native
  // window.confirm() popup. First click arms it (button becomes "Confirm
  // Delete", summary box turns into an explicit warning); only the second
  // click actually deletes. Reset any time what's about to be deleted could
  // have changed, so an old confirm can't silently apply to a new scope.
  const [deleteArmed, setDeleteArmed] = useState(false);

  // Live counters
  const [liveTotalEntries, setLiveTotalEntries] = useState(totalEntries ?? 0);
  const [liveConflicts,    setLiveConflicts]    = useState(totalConflicts ?? 0);

  const selectedSection  = sections.find(s => s.id === selectedSectionId) ?? null;
  const hasSubjects      = subjects.length > 0;
  const selectedProgram  = programs.find(p => p.id === deleteProgramId) ?? null;

  const sectionsById = useMemo(() => new Map(sections.map(s => [s.id, s])), [sections]);

  // pooledSubjects holds items for every section visited this session (each
  // tagged with sectionId) — nothing about a pooled-but-not-yet-replaced
  // item is ever persisted until it's placed back and saved, so switching
  // sections must only change what's *displayed*, never drop the array
  // itself, or an unschedule-then-save-then-switch-away loses the subject
  // with no way back.
  //
  // hasSiblingOnGrid: each half of a split subject can be pulled in
  // independently (see handleDropToPool) — while the OTHER half is still a
  // real, untouched entry on the grid, toggling Single Day/Split on the
  // pooled half would be incoherent (it'd produce e.g. a fresh 3h single
  // block *plus* the 1.5h sibling still sitting elsewhere, not a valid
  // shape either way). Computed fresh each render, not stored, so it
  // updates the instant the sibling is placed back or pulled in too.
  const manuallyPooledSubjects = pooledSubjects
    .filter(item => item.sectionId === selectedSectionId)
    .map(item => ({
      ...item,
      hasSiblingOnGrid: entries.some(e => e.subject_id === item.subject?.id),
    }));

  // Manual scheduling: any required subject with no real schedule row shows
  // up as a claimable pool card too — whether that's a lone straggler after
  // generation, or every subject on a section that's never been generated
  // at all. Live-derived, not stored — self-heals the instant something's
  // placed and saved. The second filter stops a subject the admin just
  // dragged its only entry out of (0 real entries, but already has a manual
  // pool item) from also rendering as a duplicate gap card.
  const gapSubjects = hasSubjects
    ? subjects
        .filter(s => POOL_ELIGIBLE_SUBJECT_TYPES.has(s.subject_type))
        .filter(s => !entries.some(e => e.subject_id === s.id))
        .filter(s => !manuallyPooledSubjects.some(p => p.subject?.id === s.id))
    : [];

  const generationGapItems = gapSubjects.map(s => ({
    poolItemId: `gap-${s.id}`,
    subject: s,
    sectionId: selectedSectionId,
    teacherId: null,
    teacher: null,
    sourceEntryIds: [],
    parts: [],
  }));

  const visiblePooledSubjects = [...manuallyPooledSubjects, ...generationGapItems];

  // "Unschedule All" eligibility — mirrors the same rules a single
  // drag-to-pool already enforces: published/locked entries can't be
  // dragged at all (see ScheduleBlock.jsx's DraggableBlock), so bulk must
  // skip them too rather than force something a single drag can't do.
  // _isPoolPart entries are excluded — see handleUnscheduleAllOnScreen's
  // own comment for why that's safe to leave untouched here.
  const unscheduleAllTargets = entries.filter(e =>
    !e._isPoolPart &&
    e.schedule_status !== "published" &&
    POOL_ELIGIBLE_SUBJECT_TYPES.has(e.subjects?.subject_type)
  );
  const unscheduleAllSkippedCount = entries.filter(e =>
    !e._isPoolPart && e.schedule_status === "published"
  ).length;

  // Keeps displayDayStartTime/displayDayEndTime (the bounds the grid/color
  // guide actually render against) from going stale whenever the set of
  // schedule_entries for the term changes — handleSetDayEndTime below
  // already does this as a side effect of its own write, but any save
  // (autoSaveChange, covering drop/pool-place/unschedule), a manual batch
  // Save (handleSaveAll), or a schedule delete (handleScopedDelete) changes
  // that same underlying data without ever touching day_end_time, so each
  // of those calls this too. Best-effort: a failure here just leaves the
  // bounds as they were, same as not calling it at all — never worth
  // surfacing an error for or blocking the save/delete that triggered it.
  async function refreshDisplayBounds() {
    if (!activeTerm?.id) return;
    try {
      const bounds = await getDisplayBounds(activeTerm.id);
      if (bounds.displayDayStartTime !== undefined) setDisplayDayStartTimeState(bounds.displayDayStartTime);
      if (bounds.displayDayEndTime !== undefined) setDisplayDayEndTimeState(bounds.displayDayEndTime);
    } catch {
      // Stale bounds are a cosmetic risk, not a data-integrity one — every
      // real drop is still independently re-validated server-side at save
      // time regardless of what the preview shows.
    }
  }

  // ── Grid end time (Manage-only — never affects auto-generation) ────────────
  async function handleSetDayEndTime(newEndTime) {
    const previous = dayEndTime;
    setDayEndTimeState(newEndTime); // optimistic
    setIsAdjustingDayEnd(true);
    const result = await setDayEndTime(newEndTime, activeTerm?.id);
    setIsAdjustingDayEnd(false);
    if (!result.success) {
      setDayEndTimeState(previous);
      if (result.message) showPoolToast(result.message);
      return;
    }
    // Not optimistic (unlike dayEndTime above) — the action returns the
    // freshly-recomputed bounds, so this is already the real server answer,
    // not a guess. Undefined only if activeTerm.id was missing; fall back
    // to the existing value rather than clobbering a known-good one.
    if (result.displayDayEndTime !== undefined) setDisplayDayEndTimeState(result.displayDayEndTime);
    if (result.displayDayStartTime !== undefined) setDisplayDayStartTimeState(result.displayDayStartTime);
  }

  // ── Grid display toggle (Manage-only, purely visual) ────────────────────────
  async function handleSetGridHourlyView(value) {
    const previous = gridHourlyView;
    setGridHourlyViewState(value); // optimistic
    setIsAdjustingGridView(true);
    const result = await setGridHourlyView(value);
    setIsAdjustingGridView(false);
    if (!result.success) {
      setGridHourlyViewState(previous);
      if (result.message) showPoolToast(result.message);
    }
  }

  // ── Section change ──────────────────────────────────────────────────────────
  function handleSectionChange(id) {
    // Discard pending changes when switching sections — must reconcile
    // pooledSubjects the exact same way handleDiscardAll does, or a
    // placed-but-unsaved pool part gets orphaned (see
    // reconcilePooledSubjectsForDiscard for why).
    reconcilePooledSubjectsForDiscard(pendingChanges);
    setPendingChanges([]);
    setVenuePopover(null);
    setSaveError(null);
    setSelectedSectionId(id);
    setDeleteFeedback(null);
    setDeleteError(null);
    setDragAvailability(null);
    setIsDragAvailabilityLoading(false);
    setRoomChangeToast(null);
    setPoolToast(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    if (poolToastTimerRef.current) clearTimeout(poolToastTimerRef.current);
    if (!id) {
      setEntries([]);
      setSavedEntries([]);
      setSubjects([]);
      setFetchError(null);
      return;
    }
    setIsFetching(true);
    setFetchError(null);
  }

  useEffect(() => {
    if (!selectedSectionId || !activeTerm?.id) return;
    const sectionId = selectedSectionId;
    const termId    = activeTerm.id;
    Promise.all([
      getEntriesForSection(sectionId, termId),
      getSubjectsForSection(sectionId),
    ])
      .then(([entryData, subjectData]) => {
        if (selectedSectionId === sectionId) {
          setEntries(entryData);
          setSavedEntries(entryData);
          setSubjects(subjectData);
          setIsFetching(false);
        }
      })
      .catch(err => {
        if (selectedSectionId === sectionId) {
          setFetchError(err.message ?? "Failed to load schedule.");
          setIsFetching(false);
        }
      });
  }, [selectedSectionId, activeTerm?.id]);

  // Prune pool items that are stale leftovers from a sync that failed
  // AFTER their placing save already succeeded (e.g. the duplicate-
  // poolItemId bug that used to make every schedule_pool_items sync
  // crash) — the database still says "needs placing" for something
  // that's actually already fully scheduled.
  //
  // Tried comparing a pool item's parts against real grid entries by
  // subject + session_type + duration first, and that was wrong in a
  // different, worse way: a split subject's two sessions (or BSHM OJT's
  // three) are often IDENTICAL in shape — same session_type, same
  // duration — so a genuinely still-unplaced part and its sibling still
  // sitting normally on the grid are indistinguishable by shape alone.
  // That matched the sibling and pruned the brand new pool item the
  // instant it was created, before it was ever visible — dragging one
  // part of a split subject out "disappeared" it entirely.
  //
  // This only prunes an item when BOTH are true: it came from the
  // database on page load (_fromHydration), never one created by
  // something the admin just did this session, AND every part it
  // tracks is already marked placed in that loaded record. Nothing
  // happening live in this session can ever satisfy both — a pool item
  // this session creates never carries _fromHydration, and
  // autoSaveChange's own cleanup already removes a freshly-resolved item
  // the moment its own placing save completes — so this can only ever
  // catch a genuinely orphaned row inherited from a previous, already-
  // broken session, never something currently in progress.
  useEffect(() => {
    if (!selectedSectionId) return;
    const staleIds = pooledSubjects
      .filter(item =>
        item.sectionId === selectedSectionId &&
        item._fromHydration &&
        item.parts?.length > 0 &&
        item.parts.every(p => p.placed)
      )
      .map(item => item.poolItemId);
    if (staleIds.length === 0) return;
    setPooledSubjects(prev => prev.filter(item => !staleIds.includes(item.poolItemId)));
  }, [pooledSubjects, selectedSectionId]);

  // ── Pre-drag: fetch slot availability map ──────────────────────────────────
  async function handleDragStarted(entry) {
    setDragAvailability(null);
    if (!activeTerm?.id || !entry) { setIsDragAvailabilityLoading(false); return; }
    const requestId = ++dragRequestIdRef.current;
    setIsDragAvailabilityLoading(true);
    try {
      // A pool part has no real DB row of its own (entry.id is synthetic) —
      // exclude its pool item's actual source rows instead, which are still
      // physically present (pending deletion) until the next Save. Without
      // this the guide sees the teacher's own about-to-be-replaced session
      // and shows red, even at that session's own original slot.
      const excludeEntryIds = entry._isPoolPart
        ? (pooledSubjects.find(item => item.poolItemId === entry._poolItemId)?.sourceEntryIds ?? [])
        : [entry.id];
      const map = await getEntryAvailabilityMap({
        termId:          activeTerm.id,
        entryId:         entry.id,
        excludeEntryIds,
        teacherId:       entry.teacher_id,
        venueId:         entry.venue_id,
        sectionId:       entry.section_id,
        subjectType:     entry.subjects?.subject_type ?? "",
        sessionType:     entry.session_type ?? "",
        programCode:     selectedSection?.programs?.code ?? "",
        deliveryPattern: entry.subjects?.delivery_pattern ?? "",
        requiredVenueSubtype: entry.subjects?.required_venue_subtype ?? null,
        durationMinutes: entry.duration_minutes ?? 30,
      });
      // Superseded by a newer drag started after this one was cancelled —
      // a stale resolution must not overwrite that newer drag's own state.
      if (dragRequestIdRef.current !== requestId) return;
      setDragAvailability(map);
    } catch {
      // Silently fail — grid just shows no availability hints
    } finally {
      if (dragRequestIdRef.current === requestId) setIsDragAvailabilityLoading(false);
    }
  }

  function handleDragEnded() {
    setDragAvailability(null);
    setIsDragAvailabilityLoading(false);
  }

  function handleDropRejectedWhileLoading() {
    showPoolToast("Still checking availability — try again in a moment.");
  }

  function showRoomChangeToast(fromName, toName) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setRoomChangeToast({ from: fromName, to: toName });
    toastTimerRef.current = setTimeout(() => setRoomChangeToast(null), 3800);
  }

  function showPoolToast(message) {
    if (poolToastTimerRef.current) clearTimeout(poolToastTimerRef.current);
    setPoolToast({ message });
    poolToastTimerRef.current = setTimeout(() => setPoolToast(null), 3200);
  }

  // ── Drag & drop handler ─────────────────────────────────────────────────────
  async function handleDrop({ entry, newDayOfWeek, newStartTime, newEndTime }) {
    // A placed-but-unsaved pool part re-dragged to a different cell — it has
    // no DB row yet, so this goes through the same insert-shaped path as a
    // fresh placement, not the update-shaped checkDropConflicts path below.
    if (entry._isPoolPart) {
      return handlePoolPlace({ part: entry, newDayOfWeek, newStartTime, newEndTime });
    }

    if (!activeTerm?.id) return;

    const newDurMins      = toMins(newEndTime) - toMins(newStartTime);
    const existingPending = pendingChanges.find(p => p.entryId === entry.id) ?? null;

    // Puts the grid back exactly how it looked before this drop, for both a
    // thrown error (the existing catch below) and a save that completes but
    // genuinely fails (autoSaveChange returns false instead of throwing —
    // without this, that case left the screen showing the moved block as if
    // it had saved, when the database was never actually touched).
    function revertDrop() {
      setEntries(prev => prev.map(e => e.id === entry.id ? entry : e));
      if (existingPending) addPendingChange(existingPending);
    }

    // Optimistic update
    const updatedEntry = {
      ...entry,
      day_of_week:      newDayOfWeek,
      start_time:       newStartTime,
      end_time:         newEndTime,
      duration_minutes: newDurMins,
      is_manual:        true,
    };
    setEntries(prev => prev.map(e => e.id === entry.id ? updatedEntry : e));

    try {
      const conflicts = await checkDropConflicts({
        entryId:      entry.id,
        termId:       activeTerm.id,
        newDayOfWeek,
        newStartTime,
        newEndTime,
      });

      const maxSeverity = conflicts.length > 0
        ? Math.min(...conflicts.map(c => c.severity))
        : 999;

      // ── Auto-venue assignment: if room is the ONLY blocking conflict ──────
      // Teacher and section are free, but current venue is busy.
      // Try to silently find and assign an available compatible room.
      const hasOnlyRoomConflict =
        conflicts.length > 0 &&
        conflicts.every(c => c.type === "room_overlap") &&
        maxSeverity === 2;

      if (hasOnlyRoomConflict && entry.venue_id) {
        const programCode = selectedSection?.programs?.code ?? "";
        try {
          const venues    = await getAvailableVenues({
            termId:          activeTerm.id,
            dayOfWeek:       newDayOfWeek,
            startTime:       newStartTime,
            endTime:         newEndTime,
            excludeEntryId:  entry.id,
            subjectType:     entry.subjects?.subject_type ?? "",
            sessionType:     entry.session_type ?? "",
            deliveryPattern: entry.subjects?.delivery_pattern ?? "",
            requiredVenueSubtype: entry.subjects?.required_venue_subtype ?? null,
            programCode,
          });
          const freeVenue = pickAutoVenue(venues, entry.venue_id);

          if (freeVenue) {
            // Silently switch venue, then auto-save immediately — "room
            // auto-switch" (orange) has nothing left to review.
            setEntries(prev => prev.map(e =>
              e.id === entry.id
                ? { ...e, venue_id: freeVenue.id, venues: { id: freeVenue.id, name: freeVenue.name, venue_type: freeVenue.venue_type } }
                : e
            ));
            showRoomChangeToast(entry.venues?.name ?? "Previous room", freeVenue.name);
            const ok = await autoSaveChange({
              entryId:       entry.id,
              originalEntry: entry,
              dayOfWeek:     newDayOfWeek,
              startTime:     newStartTime,
              endTime:       newEndTime,
              venueId:       freeVenue.id,
              hasConflict:   false,
            });
            if (!ok) {
              revertDrop();
              showPoolToast("Save failed. The move was not applied. Please try again.");
            }
            return;
          }
          // No free venue found → fall through to the block below
        } catch {
          // Venue fetch failed → fall through to the block below
        }
      }

      if (conflicts.length === 0) {
        // "Free slot" (green) — nothing to review, save immediately.
        const ok = await autoSaveChange({ entryId: entry.id, originalEntry: entry, dayOfWeek: newDayOfWeek, startTime: newStartTime, endTime: newEndTime, hasConflict: false });
        if (!ok) {
          revertDrop();
          showPoolToast("Save failed. The move was not applied. Please try again.");
        }
      } else {
        // Blue/violet/cyan/red — blocked outright, no override. Snap back
        // to where it was dragged from and say why, instead of opening a
        // confirm dialog that let the admin force a real conflict in.
        revertDrop();
        showPoolToast(describeConflicts(conflicts));
      }
    } catch {
      revertDrop();
    }
  }

  // "unschedule" changes carry entryIds (plural); "move"/"place" carry a
  // single entryId — dedup by whichever id(s) a change touches so e.g. a
  // block dragged then pooled in the same session doesn't leave a stale
  // "move" queued alongside its "unschedule".
  function changeIdsOf(change) {
    return (change.type === "unschedule" || change.type === "reopen") ? change.entryIds : [change.entryId];
  }

  function addPendingChange(change) {
    const changeIds = changeIdsOf(change);
    setPendingChanges(prev => {
      const filtered = prev.filter(p => !changeIdsOf(p).some(id => changeIds.includes(id)));
      return [...filtered, change];
    });
  }

  // Same shape handleSaveAll's moves.map used inline — extracted so
  // autoSaveChange (below) can save a single change through the identical
  // server payload shape without duplicating the place/move/unschedule
  // branching.
  function pendingChangeToMove(p) {
    if (p.type === "unschedule" || p.type === "reopen") {
      return { type: "unschedule", entryIds: p.entryIds };
    }
    if (p.type === "place") {
      return {
        type:        "place",
        sectionId:   p.sectionId,
        subjectId:   p.subjectId,
        teacherId:   p.teacherId,
        venueId:     p.venueId,
        dayOfWeek:   p.dayOfWeek,
        startTime:   p.startTime,
        endTime:     p.endTime,
        sessionType: p.sessionType,
        hasConflict: p.hasConflict ?? false,
        conflicts:   p.conflicts ?? [],
      };
    }
    return {
      type:        "move",
      entryId:     p.entryId,
      dayOfWeek:   p.dayOfWeek,
      startTime:   p.startTime,
      endTime:     p.endTime,
      hasConflict: p.hasConflict ?? false,
      conflicts:   p.conflicts ?? [],
      ...(p.venueId !== undefined   ? { venueId: p.venueId }     : {}),
      ...(p.teacherId !== undefined ? { teacherId: p.teacherId } : {}),
    };
  }

  // Immediately persists ONE accepted drop — used only for the two "safe"
  // Drop Guide outcomes (green "free slot" and orange "room auto-switch")
  // instead of queuing it in pendingChanges for a later manual Save click.
  // Those two outcomes have no unresolved conflict left to review (that's
  // the whole reason they skip the confirm dialog), so there's nothing a
  // Save-time re-check would catch that checkDropConflicts/
  // checkNewEntryConflicts didn't already clear up front. Every other
  // outcome (teacher busy, no room, section conflict) still goes
  // through the existing conflict dialog + pendingChanges + manual Save
  // flow, completely unchanged.
  async function autoSaveChange(change, poolItemId = null) {
    if (!activeTerm?.id) return false;
    const changeIds = changeIdsOf(change);
    setSavingEntryIds(prev => new Set([...prev, ...changeIds]));
    setIsSaving(true);
    inFlightSavesRef.current += 1;
    // Guards against double-decrementing — the success path settles right
    // after its own write commits (see below), so the finally block's
    // settle() becomes a no-op there; on a thrown error it's the finally
    // block that actually decrements, since the success path's call is
    // never reached.
    let settled = false;
    const settle = () => { if (!settled) { settled = true; inFlightSavesRef.current -= 1; } };
    try {
      await batchSaveEntryMoves({ termId: activeTerm.id, moves: [pendingChangeToMove(change)] });

      // This call's own write just committed — settle it now, before the
      // refetch, not in the shared finally below. If inFlightSavesRef is
      // still above 0 here, some sibling call's write hasn't landed yet;
      // skip refetching entirely and let THAT call's own eventual settle()
      // (whichever one actually brings the count to 0) do the one refetch
      // guaranteed to reflect every overlapping write, this one included —
      // see inFlightSavesRef's own comment for the duplicate-block bug this
      // replaced.
      settle();
      if (inFlightSavesRef.current === 0) {
        const entryData = await getEntriesForSection(selectedSectionId, activeTerm.id);
        setEntries(entryData);
        setSavedEntries(entryData);
        refreshDisplayBounds();
      }

      // Drop any stale pending record this save supersedes (e.g. the same
      // entry had an earlier unsaved move queued up). Reads/writes the ref
      // mirror, not the closed-over pendingChanges state, so this can't
      // lose a concurrent call's own cleanup to a stale snapshot either.
      const remaining = pendingChangesRef.current.filter(p => !changeIdsOf(p).some(id => changeIds.includes(id)));
      pendingChangesRef.current = remaining;
      setPendingChanges(remaining);

      if (poolItemId) {
        // Only drop the pool item once every one of its parts is both
        // placed AND has nothing left pending — a sibling part (e.g. the
        // other half of a split lecture/lab) might still be mid-placement
        // or queued for manual Save; see the big comment on handleSaveAll's
        // own cleanup below for why removing it too early loses data.
        setPooledSubjects(prev => prev.filter(item => {
          if (item.poolItemId !== poolItemId) return true;
          const stillPending = remaining.some(p => item.parts.some(pt => pt.id === p.entryId));
          return !(item.parts.every(p => p.placed) && !stillPending);
        }));
      }
      return true;
    } catch (err) {
      setSaveError(err.message ?? "Failed to save changes.");
      return false;
    } finally {
      settle();
      setIsSaving(false);
      setSavingEntryIds(prev => {
        const next = new Set(prev);
        changeIds.forEach(id => next.delete(id));
        return next;
      });
    }
  }

  // ── Unscheduled pool handlers ───────────────────────────────────────────────

  function markPoolPartPlaced(poolItemId, partId, placed) {
    setPooledSubjects(prev => prev.map(item =>
      item.poolItemId === poolItemId
        ? {
            ...item,
            // Dropping _fromHydration here is what keeps the staleness
            // reconciliation effect above from ever seeing this item again —
            // it matters specifically for the OPTIMISTIC placed:true this
            // gets called with before a drop's conflict check has actually
            // resolved. For a single-part item loaded from the database,
            // that optimistic flag alone used to satisfy "every part
            // placed," deleting the card outright before the conflict
            // check could reject the drop and put it back — there was
            // nothing left to put back into. Once a hydrated item is
            // actively being placed (successfully or not), its correctness
            // is already handled by the normal optimistic-update + revert-
            // on-failure + autoSaveChange-cleanup flow, so it no longer
            // needs or should be subject to that separate check at all.
            _fromHydration: false,
            parts: item.parts.map(p => p.partId === partId ? { ...p, placed } : p),
          }
        : item
    ));
  }

  function handleInvalidPoolDrop() {
    showPoolToast("Only Lecture, Lecture+Lab, PE, or OJT subjects can be unscheduled this way.");
  }

  function part(sessionType, durationMinutes) {
    return { partId: crypto.randomUUID(), sessionType, durationMinutes, venueId: null, venue: null, placed: false };
  }

  // Default part shape for a subject with no existing entry to copy hours
  // from (manual, from-scratch scheduling). Mirrors
  // lib/scheduling/patternResolver.js's own defaults — read, not imported,
  // matching how this session's other engine-mirroring fixes (BSHM comlab
  // routing, OJT max-days exemption) were done, to avoid a new cross-module
  // import path into the generation engine. Numbers: resolveSingleDay
  // (lecture_only=3h/pe=2h/ojt=6h), resolveFlexibleSplit/
  // resolveSplitLectureOnly (1.5h×2), getSplitLecLabHours (BSIT 2h/3h, else
  // lec_units/lab_units*3), resolveCombinedLecLab (fixed 5h),
  // resolveBSHMOjtSplit (3×3h, 3 different days).
  function getDefaultPartsForSubject(subject, programCode) {
    const prog = String(programCode || "").trim().toUpperCase();

    if (subject.subject_type === "lecture_lab") {
      if (subject.delivery_pattern === "combined_lec_lab") {
        return { pattern: "combined_lec_lab", parts: [part("lecture", 300)] };
      }
      const { lectureHours, labHours } = prog === "BSIT"
        ? { lectureHours: 2, labHours: 3 }
        : {
            lectureHours: subject.lec_units > 0 ? subject.lec_units : 2,
            labHours: subject.lab_units > 0 ? subject.lab_units * 3 : 3,
          };
      return {
        pattern: "split_lec_lab",
        parts: [part("lecture", lectureHours * 60), part("lab", labHours * 60)],
      };
    }

    if (subject.subject_type === "pe") {
      return { pattern: "pe", parts: [part("pe", 120)] };
    }

    if (subject.subject_type === "ojt") {
      return prog === "BSHM"
        ? { pattern: "ojt", parts: [part("ojt", 180), part("ojt", 180), part("ojt", 180)] }
        : { pattern: "ojt", parts: [part("ojt", 360)] };
    }

    // lecture_only
    return subject.delivery_pattern === "split_lec_lab" || subject.delivery_pattern === "split_lecture_only"
      ? { pattern: "split", parts: [part("lecture", 90), part("lecture", 90)] }
      : { pattern: "single_day", parts: [part("lecture", 180)] };
  }

  // A Summer section's roster (see SectionSubjectPicker.jsx) may already
  // have a teacher picked for a subject — getSubjectsForSection carries that
  // as _summerTeacherId/_summerTeacher (see manageActions.js). Rather than
  // pre-filling the transient generationGapItems entry (which would LOOK
  // claimed but isn't real pooledSubjects state — handlePoolPlace and every
  // other pool interaction resolve items by looking them up in that state
  // array, so a merely-rendered-as-claimed item would silently fail to
  // drag), auto-promote it into real pooledSubjects the same way
  // handleClaimGapSubject does on a manual claim. From that point on it's
  // indistinguishable from any other claimed pool item to every existing
  // handler — no drag/drop/click-move code needed to learn about this case.
  useEffect(() => {
    if (!selectedSectionId) return;
    const toAutoClaim = gapSubjects.filter(s => s._summerTeacherId);
    if (toAutoClaim.length === 0) return;
    const programCode = selectedSection?.programs?.code ?? "";
    setPooledSubjects(prev => {
      const alreadyPooledIds = new Set(
        prev.filter(item => item.sectionId === selectedSectionId).map(item => item.subject?.id)
      );
      const additions = toAutoClaim
        .filter(s => !alreadyPooledIds.has(s.id))
        .map(s => {
          const { pattern, parts } = getDefaultPartsForSubject(s, programCode);
          return {
            poolItemId: crypto.randomUUID(),
            subject: s,
            sectionId: selectedSectionId,
            teacherId: s._summerTeacherId,
            teacher: s._summerTeacher,
            pattern,
            sourceEntryIds: [],
            parts,
          };
        });
      return additions.length > 0 ? [...prev, ...additions] : prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjects, entries, selectedSectionId]);

  function handleOpenTeacherPicker(item, rect) {
    // Centers on the Unscheduled panel itself, not the clicked button — a
    // button-anchored popover shifts around depending on which pool card
    // was clicked and can drift away from its trigger on scroll. Falls
    // back to the button's own rect if the pool tray node isn't found for
    // some reason, so this never breaks the picker outright.
    const poolRect = document.querySelector("[data-pool-tray]")?.getBoundingClientRect() ?? rect;
    // Pre-selects the picker's department filter to the section actually
    // being worked on (e.g. BSIT 1-A opens straight to the BSIT chip)
    // instead of making the admin click past "All" every time.
    setPoolTeacherPopover({ item, rect: poolRect, programCode: selectedSection?.programs?.code ?? null });
  }

  // Picking a teacher — either for a freshly-derived gap card (poolItemId
  // "gap-<subjectId>", not yet real state: compute a default shape and
  // append a real pooledSubjects entry), or re-picking one for an item that
  // already exists in pooledSubjects (its teacher was just cleared via
  // "Change" — see handleUnclaimGapSubject). The existing-item case must
  // update in place, not append a second card: it already carries the
  // correct sourceEntryIds (a real dragged-out entry's original row, still
  // queued for deletion on save either way) and parts (either the real
  // entry's own shape, or whatever was computed the first time it was
  // claimed) — only who teaches it is being redone, not what shape it is.
  function handleClaimGapSubject(item, teacher) {
    setPoolTeacherPopover(null);
    const isExistingPoolItem = pooledSubjects.some(i => i.poolItemId === item.poolItemId);
    if (isExistingPoolItem) {
      setPooledSubjects(prev => prev.map(i =>
        i.poolItemId === item.poolItemId
          ? { ...i, teacherId: teacher.teacherId, teacher: teacher.teacher }
          : i
      ));
      return;
    }
    const programCode = sectionsById.get(item.sectionId)?.programs?.code ?? "";
    const { pattern, parts } = getDefaultPartsForSubject(item.subject, programCode);
    setPooledSubjects(prev => [...prev, {
      poolItemId: crypto.randomUUID(),
      subject: item.subject,
      sectionId: item.sectionId,
      teacherId: teacher.teacherId,
      teacher:   teacher.teacher,
      pattern,
      sourceEntryIds: [],
      parts,
    }]);
  }

  // Change teacher — works the same for any pool item with nothing placed
  // yet, regardless of where it came from: a fresh claim (sourceEntryIds
  // []), or a real subject dragged out of the grid (sourceEntryIds carries
  // the row queued for deletion — that queued deletion is untouched here,
  // only the *new* teacher choice is being redone). Roll back any placed
  // parts first (a part's synthetic entry id IS its partId — see
  // PoolPart's onArmPart payload and handlePoolPlace's syntheticId — so
  // this removes the optimistic grid entry and its pending "place" change
  // together), then clear the teacher so the card re-renders as GapPoolItem
  // (any item with teacherId == null), which fetches its own candidate list
  // on demand when the picker is opened — not a "no teacher assigned" dead end.
  function handleUnclaimGapSubject(poolItemId) {
    const item = pooledSubjects.find(i => i.poolItemId === poolItemId);
    if (!item) return;
    const placedPartIds = item.parts.filter(p => p.placed).map(p => p.partId);
    if (placedPartIds.length > 0) {
      setEntries(prev => prev.filter(e => !placedPartIds.includes(e.id)));
      setPendingChanges(prev => prev.filter(p => !placedPartIds.includes(p.entryId)));
    }
    setPooledSubjects(prev => prev.map(i =>
      i.poolItemId === poolItemId
        ? { ...i, teacherId: null, teacher: null, parts: i.parts.map(p => ({ ...p, placed: false })) }
        : i
    ));
  }

  // Single Day / Split is only a real choice for lecture_only — lecture_lab
  // (split_lec_lab vs combined_lec_lab) and pe are unscheduled/rescheduled
  // in whatever fixed shape they already have, no toggle.
  function handleTogglePoolPattern(poolItemId, nextPattern) {
    setPooledSubjects(prev => prev.map(item => {
      if (item.poolItemId !== poolItemId) return item;
      if (item.subject?.subject_type !== "lecture_only") return item;
      if (item.pattern === nextPattern) return item;
      if (item.parts.some(p => p.placed)) return item; // guarded in the UI too
      // Guarded in the UI too — the other half is still a real entry on the
      // grid, not tracked by this pool item, so toggling here would produce
      // an incoherent shape (see visiblePooledSubjects' hasSiblingOnGrid).
      // section_id must match too — two parallel sections of the same
      // program/year share the same subjects rows, so without it, this
      // sibling check could false-positive off an unrelated section's own
      // entry for the same subject_id (only reachable once pool items can
      // belong to sections other than selectedSectionId).
      if (entries.some(e => e.section_id === item.sectionId && e.subject_id === item.subject?.id)) return item;
      const carriedVenueId = item.parts[0]?.venueId ?? null;
      const carriedVenue   = item.parts[0]?.venue ?? null;
      const parts = nextPattern === "split"
        ? [
            { partId: crypto.randomUUID(), sessionType: "lecture", durationMinutes: 90, venueId: carriedVenueId, venue: carriedVenue, placed: false },
            { partId: crypto.randomUUID(), sessionType: "lecture", durationMinutes: 90, venueId: carriedVenueId, venue: carriedVenue, placed: false },
          ]
        : [
            { partId: crypto.randomUUID(), sessionType: "lecture", durationMinutes: 180, venueId: carriedVenueId, venue: carriedVenue, placed: false },
          ];
      return { ...item, pattern: nextPattern, parts };
    }));
  }

  // Dragging a block out of the grid: a re-drag of a pool part placed
  // earlier this session but never saved; a re-drag of an already-saved
  // part back out (re-merges into its existing pool item); a second,
  // separately-dragged sibling of a subject that already has one half
  // pooled (merges in as a new, additional part); or a genuinely fresh
  // pull with no existing pool item at all. Each half of a split subject
  // is pulled independently — dragging one never forces its sibling along,
  // so the other half stays right where it is on the grid unless the admin
  // deliberately drags it out too.
  //
  // siblingEntries defaults to this component's own (single-section)
  // entries — the main grid's only ever caller. The Teacher Schedule
  // modal's own drag-to-unschedule (ViewScheduleTable.jsx) passes its own
  // cross-section entries explicitly instead, since a dragged-off entry
  // there can belong to a section other than selectedSectionId, and this
  // component has no visibility into that teacher's other sections' rows.
  async function handleDropToPool(entry, siblingEntries = entries) {
    if (entry._isPoolPart) {
      setEntries(prev => prev.filter(e => e.id !== entry.id));
      markPoolPartPlaced(entry._poolItemId, entry.id, false);
      setPendingChanges(prev => prev.filter(p => p.entryId !== entry.id));
      return;
    }

    // Decide which of the three shapes applies — reopening a previously-
    // placed sibling part, merging a new part into an existing-but-not-yet-
    // placed pool item, or starting fresh — by reading pooledSubjectsRef,
    // not the `pooledSubjects` closure or a setState updater's return
    // value (a setState updater does NOT run synchronously at the call
    // site — React only invokes it during the next render — so there's no
    // way to reliably read back what it decided from the very next line;
    // an earlier version of this function tried exactly that and crashed
    // with "Cannot read properties of null," since the updater genuinely
    // hadn't run yet). The ref is read AND written synchronously right
    // here, which is what actually matters: when both halves of a split
    // subject get dragged out in quick succession, the second call needs
    // to see the pool item the first call just created, even though React
    // hasn't re-rendered in between yet — a closure or state read would
    // miss it and wrongly start a second, separate item instead of merging
    // into it (one half vanishing, the other showing the wrong duration).
    const prevPool = pooledSubjectsRef.current;
    const existingPoolItem = prevPool.find(item =>
      item.sectionId === entry.section_id && item.subject?.id === entry.subject_id
    );
    // Match by session_type + duration, not just "any placed part" — a
    // lecture_lab pool item can have its lecture AND lab halves placed
    // simultaneously, and they're not interchangeable (different venue
    // types), so grabbing the wrong one would silently mismatch them.
    const reopenedPart = existingPoolItem?.parts.find(p =>
      p.placed &&
      p.sessionType === entry.session_type &&
      p.durationMinutes === (entry.duration_minutes ?? 0)
    );

    let decision, nextPool;
    if (existingPoolItem && reopenedPart) {
      decision = { type: "reopen", poolItemId: existingPoolItem.poolItemId, partId: reopenedPart.partId, before: existingPoolItem };
      nextPool = prevPool.map(item =>
        item.poolItemId === existingPoolItem.poolItemId
          ? {
              ...item,
              sourceEntryIds: [...new Set([...item.sourceEntryIds, entry.id])],
              // Drop the old room — unscheduling starts the part fresh, so
              // placing it back anywhere later always does a brand new
              // room search at that exact day/time instead of first
              // trying the old room (which can be taken by then) and
              // surfacing a confusing "room auto-switch" never asked for.
              parts: item.parts.map(p => p.partId === reopenedPart.partId
                ? { ...p, placed: false, venueId: null, venue: null }
                : p),
            }
          : item
      );
    } else if (existingPoolItem) {
      // The subject already has a pool item (its other half was dragged
      // out separately), and this entry isn't reopening a placed part —
      // it's a genuinely new, not-yet-pooled sibling. Merge it into the
      // SAME card as a new part rather than spawning a duplicate.
      const newPart = {
        partId:          crypto.randomUUID(),
        sessionType:     entry.session_type,
        durationMinutes: entry.duration_minutes,
        venueId:         null,
        venue:           null,
        placed:          false,
      };
      decision = { type: "merge", poolItemId: existingPoolItem.poolItemId, before: existingPoolItem };
      nextPool = prevPool.map(item =>
        item.poolItemId === existingPoolItem.poolItemId
          ? { ...item, sourceEntryIds: [...new Set([...item.sourceEntryIds, entry.id])], parts: [...item.parts, newPart] }
          : item
      );
    } else {
      // Nothing pooled for this subject yet — start a fresh pool item with
      // just this one entry. pattern reflects how many sessions the
      // subject currently has on the grid overall (used to pick a sensible
      // label/toggle default), not what gets pulled in — that's this entry
      // alone. Reading siblingEntries here (this component's own entries by
      // default, or the caller's own cross-section entries — see this
      // function's own comment) is safe precisely because this branch only
      // runs the FIRST time a subject is pulled out — by construction
      // nothing else can have raced ahead of it to mutate entries first.
      // section_id must match too, not just subject_id — two parallel
      // sections of the same program/year share the same subjects row, so
      // without it, a teacher-wide drag-off could miscount an unrelated
      // section's own session of the same subject as this entry's sibling
      // (same bug class as handleTogglePoolPattern's own fix).
      const siblingCount = siblingEntries.filter(e => e.section_id === entry.section_id && e.subject_id === entry.subject_id).length;
      const subjectType  = entry.subjects?.subject_type;
      const pattern = subjectType === "lecture_only"
        ? (siblingCount >= 2 ? "split" : "single_day")
        : subjectType === "lecture_lab"
          ? (siblingCount >= 2 ? "split_lec_lab" : "combined_lec_lab")
          : subjectType === "ojt"
            ? "ojt"
            : "pe";
      const poolItemId = crypto.randomUUID();
      decision = { type: "fresh", poolItemId };
      nextPool = [...prevPool, {
        poolItemId,
        subject:    entry.subjects,
        sectionId:  entry.section_id,
        teacherId:  entry.teacher_id,
        teacher:    entry.teachers,
        pattern,
        sourceEntryIds: [entry.id],
        // No venueId/venue carried over — same fresh-start reasoning as
        // the reopen/merge branches above.
        parts: [{
          partId:          crypto.randomUUID(),
          sessionType:     entry.session_type,
          durationMinutes: entry.duration_minutes,
          venueId:         null,
          venue:           null,
          placed:          false,
        }],
      }];
    }

    pooledSubjectsRef.current = nextPool;
    setPooledSubjects(nextPool);
    setEntries(prev => prev.filter(e => e.id !== entry.id));

    const revert = () => {
      // Only restore onto the main grid's own entries when this entry
      // actually belongs to the section it's currently showing — the same
      // guard handlePoolPlace's own optimistic updates needed, for the
      // same reason: a failed save from the Teacher Schedule modal must
      // put the block back on THAT modal's own grid (it refetches via
      // getEntriesForTeacher regardless of what this call does), not
      // inject a foreign section's row into whatever the main page happens
      // to be showing.
      if (entry.section_id === selectedSectionId) {
        setEntries(prev => [...prev, entry]);
      }
      const reverted = decision.type === "fresh"
        ? pooledSubjectsRef.current.filter(item => item.poolItemId !== decision.poolItemId)
        : pooledSubjectsRef.current.map(item => item.poolItemId === decision.poolItemId ? decision.before : item);
      pooledSubjectsRef.current = reverted;
      setPooledSubjects(reverted);
      showPoolToast("Save failed. This subject was not unscheduled. Please try again.");
    };

    setSavingPoolItemIds(prev => new Set([...prev, decision.poolItemId]));
    let ok = false;
    try {
      ok = decision.type === "reopen"
        ? await autoSaveChange({ type: "reopen", entryIds: [entry.id], poolItemId: decision.poolItemId, partId: decision.partId })
        // "reopen"/"unschedule" both delete a real row — nothing left to
        // review, so this auto-saves immediately instead of queuing for a
        // manual Save click, same as every other pool unschedule.
        : await autoSaveChange({ type: "unschedule", entryIds: [entry.id], poolItemId: decision.poolItemId });
    } finally {
      setSavingPoolItemIds(prev => {
        const next = new Set(prev);
        next.delete(decision.poolItemId);
        return next;
      });
    }
    if (!ok) revert();
  }

  // Bulk version of handleDropToPool — moves every eligible subject
  // currently shown for the selected section back to the Unscheduled pool
  // in one action, instead of dragging each block out individually.
  // Builds all the pool-item state itself (reusing the exact same
  // pattern-detection and existing-item-merge logic handleDropToPool uses
  // for one entry at a time, just grouped per subject), then saves with a
  // SINGLE call to autoSaveChange carrying every target id — one network
  // round trip no matter how many subjects are being unscheduled, instead
  // of one round trip per subject.
  //
  // _isPoolPart entries are excluded from the target set entirely (see
  // unscheduleAllTargets above) rather than handled here — tracing every
  // placement path (handlePoolPlace) shows an unsaved pool part on the
  // grid always either auto-saves immediately or fully reverts on any
  // conflict, so there's no steady-state case of one sitting around
  // waiting for a manual save. Re-deriving handleDropToPool's
  // reopen-vs-merge-vs-fresh branching for a state that doesn't
  // realistically occur here isn't worth the complexity; a stray one (only
  // possible mid-flight during another save) is simply left on the grid
  // untouched, same as a published entry.
  async function handleUnscheduleAllOnScreen() {
    if (!activeTerm?.id || !selectedSectionId || unscheduleAllTargets.length === 0) return;

    const bySubject = new Map();
    for (const e of unscheduleAllTargets) {
      if (!bySubject.has(e.subject_id)) bySubject.set(e.subject_id, []);
      bySubject.get(e.subject_id).push(e);
    }

    const prevPool = pooledSubjectsRef.current;
    let nextPool = prevPool;
    for (const [subjectId, group] of bySubject) {
      const existing = nextPool.find(item =>
        item.sectionId === selectedSectionId && item.subject?.id === subjectId
      );
      // Drop the old room for every part — unscheduling starts fresh, same
      // reasoning as handleDropToPool's own "reopen" branch: placing it
      // back anywhere later always does a brand new room search instead of
      // first trying a room that may be taken by then.
      const newParts = group.map(e => ({
        partId: crypto.randomUUID(), sessionType: e.session_type,
        durationMinutes: e.duration_minutes, venueId: null, venue: null, placed: false,
      }));
      if (existing) {
        nextPool = nextPool.map(item => item.poolItemId === existing.poolItemId
          ? {
              ...item,
              sourceEntryIds: [...new Set([...item.sourceEntryIds, ...group.map(e => e.id)])],
              // Drop every currently-placed part before appending the fresh
              // replacements below — this is the part of a split/multi-part
              // subject whose grid row IS one of this group's entries, about
              // to be deleted by the "unschedule" save just below. Appending
              // onto the untouched array used to leave that stale
              // placed:true part sitting there forever (its real row gone,
              // nothing left pointing back to it), which kept anyPlaced
              // stuck true — "Placed" pill and disabled duration buttons
              // never cleared even once everything was genuinely back in
              // the pool. A part already sitting unplaced (this subject's
              // other, never-dragged-out session) is untouched by the
              // filter, same as before.
              parts: [...item.parts.filter((p) => !p.placed), ...newParts],
            }
          : item);
      } else {
        const first = group[0];
        const t = first.subjects?.subject_type;
        const pattern = t === "lecture_only" ? (group.length >= 2 ? "split" : "single_day")
          : t === "lecture_lab" ? (group.length >= 2 ? "split_lec_lab" : "combined_lec_lab")
          : t === "ojt" ? "ojt" : "pe";
        nextPool = [...nextPool, {
          poolItemId: crypto.randomUUID(), subject: first.subjects, sectionId: selectedSectionId,
          teacherId: first.teacher_id, teacher: first.teachers, pattern,
          sourceEntryIds: group.map(e => e.id), parts: newParts,
        }];
      }
    }

    const prevEntries = entries;
    const targetIds = new Set(unscheduleAllTargets.map(e => e.id));
    pooledSubjectsRef.current = nextPool;
    setPooledSubjects(nextPool);
    setEntries(prev => prev.filter(e => !targetIds.has(e.id)));
    setIsUnschedulingAll(true);

    const ok = await autoSaveChange({ type: "unschedule", entryIds: [...targetIds] });
    setIsUnschedulingAll(false);

    if (!ok) {
      pooledSubjectsRef.current = prevPool;
      setPooledSubjects(prevPool);
      setEntries(prevEntries);
      showPoolToast("Failed to unschedule — nothing was changed. Please try again.");
      return;
    }
    const n = targetIds.size;
    showPoolToast(
      `Moved ${n} subject${n === 1 ? "" : "s"} to Unscheduled` +
      (unscheduleAllSkippedCount > 0 ? ` (${unscheduleAllSkippedCount} published ${unscheduleAllSkippedCount === 1 ? "entry stays" : "entries stay"} locked).` : ".")
    );
  }

  // Placing a pool part onto the grid — mirrors handleDrop, but the entry
  // doesn't exist in the DB yet (checkNewEntryConflicts + an insert-shaped
  // pending change, instead of checkDropConflicts + an update).
  async function handlePoolPlace({ part, newDayOfWeek, newStartTime, newEndTime }) {
    if (!activeTerm?.id) return;
    const poolItemId = part._poolItemId;
    const poolItem    = pooledSubjects.find(item => item.poolItemId === poolItemId);
    if (!poolItem) return;

    const newDurMins  = toMins(newEndTime) - toMins(newStartTime);
    const syntheticId = part.id;

    // A claimed-from-scratch part (see handleClaimGapSubject) has no venue
    // yet — day/time wasn't known until this click. Auto-resolve the first
    // available qualifying venue for this exact slot, same subject-type-aware
    // lookup already used everywhere else in this feature. No match just
    // leaves it unset — a valid, already-handled state, not an error (a real
    // non-BSHM OJT entry looks the same way).
    let resolvedVenueId = part.venue_id;
    let resolvedVenue   = part.venues;
    // Whether "no venue found" should actually be surfaced as a conflict for
    // confirmation below — OJT legitimately has no venue at all (see
    // filterVenuesByContext), so an empty result there is expected, not a
    // failure to warn about.
    let noVenueAvailable = false;
    if (resolvedVenueId == null) {
      const isOjt = part.subjects?.subject_type === "ojt";
      try {
        const programCode = sectionsById.get(part.section_id)?.programs?.code ?? "";
        const venues = await getAvailableVenues({
          termId:          activeTerm.id,
          dayOfWeek:       newDayOfWeek,
          startTime:       newStartTime,
          endTime:         newEndTime,
          excludeEntryIds: poolItem.sourceEntryIds,
          subjectType:     part.subjects?.subject_type ?? "",
          sessionType:     part.session_type ?? "",
          deliveryPattern: part.subjects?.delivery_pattern ?? "",
          requiredVenueSubtype: part.subjects?.required_venue_subtype ?? null,
          programCode,
        });
        const freeVenue = pickAutoVenue(venues, null);
        if (freeVenue) {
          resolvedVenueId = freeVenue.id;
          resolvedVenue   = { id: freeVenue.id, name: freeVenue.name, venue_type: freeVenue.venue_type };
        } else if (!isOjt) {
          noVenueAvailable = true;
        }
      } catch {
        // Auto-resolve failed — proceed venue-less, same fallback as below.
        if (!isOjt) noVenueAvailable = true;
      }
    }

    const optimisticEntry = {
      ...part,
      venue_id:          resolvedVenueId,
      venues:            resolvedVenue,
      day_of_week:      newDayOfWeek,
      start_time:        newStartTime,
      end_time:          newEndTime,
      duration_minutes: newDurMins,
    };
    // Only touch the main grid's own entries when this part actually
    // belongs to the section it's currently showing — a cross-section part
    // (the Teacher Schedule modal's own teacher-wide pool tray) would
    // otherwise inject a foreign section's row into the wrong grid. That
    // modal's own grid is a completely separate entries array
    // (ViewScheduleTable.jsx), refreshed via its own onEntryMoved callback
    // instead — see that file's pool-part drop branch.
    //
    // Handles both a fresh placement from the pool AND a re-drag of an
    // already-placed-but-unsaved part to a different cell (same code path,
    // routed here from handleDrop below) — replace if already present.
    if (part.section_id === selectedSectionId) {
      setEntries(prev => prev.some(e => e.id === syntheticId)
        ? prev.map(e => e.id === syntheticId ? optimisticEntry : e)
        : [...prev, optimisticEntry]);
    }
    markPoolPartPlaced(poolItemId, syntheticId, true);

    try {
      const rawConflicts = await checkNewEntryConflicts({
        termId:          activeTerm.id,
        teacherId:       part.teacher_id,
        venueId:         resolvedVenueId,
        sectionId:       part.section_id,
        subjectType:     part.subjects?.subject_type,
        excludeEntryIds: poolItem.sourceEntryIds,
        dayOfWeek:       newDayOfWeek,
        startTime:       newStartTime,
        endTime:         newEndTime,
      });
      // Surfaced as an actual conflict rather than silently placing with no
      // room — checkNewEntryConflicts only checks a *specific* venueId, so
      // with none resolved it would otherwise report nothing at all and the
      // drop would go through with no room ever assigned.
      const conflicts = noVenueAvailable
        ? [...rawConflicts, { type: "venue_unavailable", severity: 2, description: "No available room matches this subject at this time" }]
        : rawConflicts;

      const maxSeverity = conflicts.length > 0
        ? Math.min(...conflicts.map(c => c.severity))
        : 999;

      const hasOnlyRoomConflict =
        conflicts.length > 0 &&
        conflicts.every(c => c.type === "room_overlap") &&
        maxSeverity === 2;

      if (hasOnlyRoomConflict && resolvedVenueId) {
        const programCode = sectionsById.get(part.section_id)?.programs?.code ?? "";
        try {
          const venues = await getAvailableVenues({
            termId:          activeTerm.id,
            dayOfWeek:       newDayOfWeek,
            startTime:       newStartTime,
            endTime:         newEndTime,
            excludeEntryIds: poolItem.sourceEntryIds,
            subjectType:     part.subjects?.subject_type ?? "",
            sessionType:     part.session_type ?? "",
            deliveryPattern: part.subjects?.delivery_pattern ?? "",
            requiredVenueSubtype: part.subjects?.required_venue_subtype ?? null,
            programCode,
          });
          const freeVenue = pickAutoVenue(venues, resolvedVenueId);

          if (freeVenue) {
            if (part.section_id === selectedSectionId) {
              setEntries(prev => prev.map(e =>
                e.id === syntheticId
                  ? { ...e, venue_id: freeVenue.id, venues: { id: freeVenue.id, name: freeVenue.name, venue_type: freeVenue.venue_type } }
                  : e
              ));
            }
            showRoomChangeToast(resolvedVenue?.name ?? "Previous room", freeVenue.name);
            // "Room auto-switch" (orange) — nothing left to review, save
            // immediately rather than queuing for a manual Save click.
            const ok = await autoSaveChange({
              type:        "place",
              entryId:     syntheticId,
              poolItemId,
              sectionId:   part.section_id,
              subjectId:   part.subject_id,
              teacherId:   part.teacher_id,
              venueId:     freeVenue.id,
              dayOfWeek:   newDayOfWeek,
              startTime:   newStartTime,
              endTime:     newEndTime,
              sessionType: part.session_type,
              hasConflict: false,
            }, poolItemId);
            if (!ok) {
              revertPoolPlace();
              showPoolToast("Save failed. The subject was not placed. Please try again.");
            }
            return;
          }
        } catch {
          // Venue fetch failed → fall through to the block below
        }
      }

      if (conflicts.length === 0) {
        // "Free slot" (green) — nothing to review, save immediately.
        const ok = await autoSaveChange({
          type:        "place",
          entryId:     syntheticId,
          poolItemId,
          sectionId:   part.section_id,
          subjectId:   part.subject_id,
          teacherId:   part.teacher_id,
          venueId:     resolvedVenueId,
          dayOfWeek:   newDayOfWeek,
          startTime:   newStartTime,
          endTime:     newEndTime,
          sessionType: part.session_type,
          hasConflict: false,
        }, poolItemId);
        if (!ok) {
          revertPoolPlace();
          showPoolToast("Save failed. The subject was not placed. Please try again.");
        }
      } else {
        // Blue/violet/cyan/red — blocked outright, no override. Drop it
        // back into the pool and say why, instead of opening a confirm
        // dialog that let the admin force a real conflict in.
        revertPoolPlace();
        showPoolToast(describeConflicts(conflicts));
      }
    } catch {
      revertPoolPlace();
    }

    // Puts a placed-but-unsaved part back into the pool exactly as it was —
    // shared by every failure path above (blocked, thrown error, and a save
    // that completes but genuinely fails rather than throwing). Without the
    // last case handled too, a failed save left the subject looking placed
    // on screen while the database never got a row for it at all.
    function revertPoolPlace() {
      if (part.section_id === selectedSectionId) {
        setEntries(prev => prev.filter(e => e.id !== syntheticId));
      }
      markPoolPartPlaced(poolItemId, syntheticId, false);
    }
  }

  // ── Venue edit handlers ─────────────────────────────────────────────────────
  function handleVenueEdit(entry, rect) {
    const programCode = selectedSection?.programs?.code ?? "";
    setVenuePopover({ entry, rect, programCode });
  }

  // Venue is always free here (busy rooms are disabled in the popover) —
  // nothing left to review, so this saves immediately like every other
  // "nothing left to review" outcome (green drop, orange auto-switch,
  // teacher change), instead of queuing for a manual Save click.
  async function handleVenueSelect(entry, venue) {
    // Strip any stale room_overlap conflict carried over from an earlier
    // unsaved change on this same entry — everything else about that
    // change (day/time) is already reflected in `entry` itself, since any
    // prior optimistic update already applied it there.
    const existingPending = pendingChanges.find(p => p.entryId === entry.id) ?? null;
    const newConflicts = (existingPending?.conflicts ?? []).filter(c => c.type !== "room_overlap");
    const hasConflict = newConflicts.length > 0;

    setEntries(prev => prev.map(e =>
      e.id === entry.id
        ? { ...e, venue_id: venue.id, venues: { id: venue.id, name: venue.name, venue_type: venue.venue_type }, conflict_flag: hasConflict }
        : e
    ));
    setVenuePopover(null);

    const ok = await autoSaveChange({
      entryId:       entry.id,
      originalEntry: entry,
      dayOfWeek:     entry.day_of_week,
      startTime:     entry.start_time,
      endTime:       entry.end_time,
      venueId:       venue.id,
      hasConflict,
      conflicts:     newConflicts,
    });
    if (!ok) {
      setEntries(prev => prev.map(e => e.id === entry.id ? entry : e));
      if (existingPending) addPendingChange(existingPending);
      showPoolToast("Save failed. The room change was not applied. Please try again.");
    }
  }

  // ── View teacher/room schedule handlers ─────────────────────────────────────
  function handleViewSchedule(entry, rect) {
    setViewSchedulePopover({ entry, rect });
  }

  // A subject's color (subjects.color_hex) was just changed from a block's
  // own eye-icon menu (ViewSchedulePopover.jsx's "Change Subject Color" —
  // it owns its own save, this just refreshes what's on screen afterward).
  // Re-runs the exact same two fetchers the initial section-load effect
  // above already uses, rather than inventing a new one — refreshes the
  // main grid's own blocks (entries) and the Unscheduled pool's gap-card
  // colors (subjects) in one shot. Best-effort: a failed refetch here just
  // leaves the stale color on screen until the next natural refresh (e.g.
  // switching sections), not worth a dedicated error UI for.
  function handleSubjectColorChanged() {
    if (!selectedSectionId || !activeTerm?.id) return;
    const sectionId = selectedSectionId;
    const termId    = activeTerm.id;
    Promise.all([
      getEntriesForSection(sectionId, termId),
      getSubjectsForSection(sectionId),
    ])
      .then(([entryData, subjectData]) => {
        if (selectedSectionId === sectionId) {
          setEntries(entryData);
          setSavedEntries(entryData);
          setSubjects(subjectData);
        }
      })
      .catch(() => {});
  }

  function handleViewScheduleSelect(entry, mode) {
    setViewSchedulePopover(null);
    if (mode === "teacher") {
      const t = entry.teachers;
      setScheduleModal({
        mode,
        id:    entry.teacher_id,
        label: t ? [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" ") : "Unknown Teacher",
        teacher: t ?? null,
      });
    } else {
      setScheduleModal({
        mode,
        id:    entry.venue_id,
        label: entry.venues?.name ?? "Unknown Room",
      });
    }
  }

  // A pool item has no venue yet (unplaced — day/time isn't known until it's
  // dropped onto a cell), so there's only ever one thing to view: the
  // teacher's own schedule. No 2-choice popover needed — opens the same
  // scheduleModal/ViewScheduleModal directly.
  function handleViewTeacherSchedule(item) {
    const t = item.teacher;
    setScheduleModal({
      mode:  "teacher",
      id:    item.teacherId,
      label: t ? [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" ") : "Unknown Teacher",
      teacher: t ?? null,
    });
  }

  // Teacher Schedule modal's own "Switch Teacher" picker — keeps the modal
  // open (mode stays "teacher"), just points it at a different id/label/
  // teacher. ViewScheduleModal.jsx's own data-loading effect is already
  // keyed on state?.id, so this alone is enough to make it refetch entries/
  // breaks/windows for the new teacher.
  function handleSwitchTeacher(teacher) {
    setScheduleModal(prev => prev && {
      mode:  "teacher",
      id:    teacher.id,
      label: [teacher.first_name, teacher.middle_name, teacher.last_name].filter(Boolean).join(" "),
      teacher,
    });
  }

  // Header's own "View Teacher Schedule" entry point — no teacher
  // pre-selected (unlike handleViewScheduleSelect/handleViewTeacherSchedule
  // above, both of which already have one from the entry/pool item they
  // were opened from). Opens the same teacher picker TeacherSwitchPopover
  // already provides, anchored to the header button itself.
  function handleOpenTeacherSchedulePicker(e) {
    setTeacherSchedulePicker({ rect: e.currentTarget.getBoundingClientRect(), currentTeacherId: null });
  }

  // A move made inside the Teacher Schedule modal (ViewScheduleTable.jsx's
  // performMove) saves straight to the DB, but only refreshes that modal's
  // own cross-section `entries` (getEntriesForTeacher) via its `onEntryMoved`
  // callback — the main grid's own `entries`, scoped to selectedSectionId,
  // never hears about it. Without this, the main grid stayed stale until a
  // hard refresh or switching sections and back. Re-fetches on close rather
  // than on every move so an admin moving several classes in a row isn't
  // paying for a refetch after each one — same unconditional
  // refresh-from-DB-for-this-section pattern handleSaveAll already uses.
  // Skipped for room mode, which is read-only and can never have changed
  // anything.
  function handleCloseScheduleModal() {
    const wasTeacherMode = scheduleModal?.mode === "teacher";
    setScheduleModal(null);
    if (wasTeacherMode && selectedSectionId && activeTerm?.id) {
      getEntriesForSection(selectedSectionId, activeTerm.id)
        .then(entryData => {
          setEntries(entryData);
          setSavedEntries(entryData);
          refreshDisplayBounds();
        })
        .catch(() => {});
    }
  }

  function handlePickTeacherForSchedule(teacher) {
    setTeacherSchedulePicker(null);
    setScheduleModal({
      mode:  "teacher",
      id:    teacher.id,
      label: [teacher.first_name, teacher.middle_name, teacher.last_name].filter(Boolean).join(" "),
      teacher,
    });
  }

  // ── Save / Discard ──────────────────────────────────────────────────────────
  async function handleSaveAll() {
    if (!activeTerm?.id || pendingChanges.length === 0) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      const moves = pendingChanges.map(pendingChangeToMove);
      await batchSaveEntryMoves({ termId: activeTerm.id, moves });

      // Refresh from DB
      const [entryData] = await Promise.all([
        getEntriesForSection(selectedSectionId, activeTerm.id),
      ]);
      setEntries(entryData);
      setSavedEntries(entryData);
      setPendingChanges([]);
      refreshDisplayBounds();
      // Only now is it safe to drop a fully-placed pool item — every part's
      // placement just became real, persisted rows, so there's nothing left
      // to lose. Doing this before a successful save (e.g. at placement
      // time) would delete the item's only record the moment Discard ran
      // instead of Save.
      setPooledSubjects(prev => prev.filter(item => !item.parts.every(p => p.placed)));
    } catch (err) {
      setSaveError(err.message ?? "Failed to save changes.");
    } finally {
      setIsSaving(false);
    }
  }

  // Undoes pooledSubjects' side of a set of about-to-be-discarded pending
  // changes — shared by handleDiscardAll (explicit Discard click) and
  // handleSectionChange (an implicit discard: switching sections abandons
  // whatever wasn't saved). Both must reconcile the pool the same way, or a
  // placed-but-unsaved part left stranded by one path and not the other
  // ends up permanently marked placed:true with nothing backing it — on the
  // grid it never existed (never saved), and in the pool it looks
  // unavailable (already "placed"), so it's effectively lost either way.
  //
  // A pool item is only "undo-able" if it still has a pending change
  // attached — an "unschedule" that was already saved in an earlier
  // Save click has no pending change left by the time a *later* discard
  // runs, so it must be left alone (its subject is genuinely, permanently
  // unscheduled — the pool tray is the only place left to see/replace it).
  //
  // Only a genuinely fresh "unschedule" (the pool item didn't exist
  // before this drag-out) removes the whole item — its original entries
  // are restored separately (setEntries(savedEntries)), so there's nothing
  // left for the pool to track. A "reopen" (re-dragging an already-saved
  // part of an EXISTING pool item back out — see handleDropToPool) must NOT
  // remove the item wholesale: that item may still be legitimately
  // tracking an unrelated, never-placed sibling part, so discarding a
  // reopen only puts that one part back to placed:true. A still-pending
  // "place" on any part similarly just un-places that one part.
  //
  // A claim (handleClaimGapSubject — sourceEntryIds []) is deliberately
  // NEVER dropped here, on either call path — only undoing the placement,
  // not the teacher choice, is what both Discard and a plain section
  // revisit are expected to do; the teacher pick is undone only by an
  // explicit "Change" click (handleUnclaimGapSubject). An earlier version
  // dropped it on Discard specifically, but that check read item.parts
  // AFTER this same function had already reverted the just-discarded
  // placement back to placed:false — so a claim with one legitimately
  // placed-then-discarded part always looked "never placed" and got wiped
  // along with it, re-prompting for a teacher pick that had already been
  // made.
  function reconcilePooledSubjectsForDiscard(pending) {
    const poolItemIdsToRemove = new Set(
      pending.filter(p => p.type === "unschedule").map(p => p.poolItemId).filter(Boolean)
    );
    setPooledSubjects(prev => prev
      .filter(item => !poolItemIdsToRemove.has(item.poolItemId))
      .map(item => {
        let nextParts = item.parts;

        const reopenPartIds = new Set(
          pending
            .filter(p => p.type === "reopen" && p.poolItemId === item.poolItemId)
            .map(p => p.partId)
        );
        if (reopenPartIds.size > 0) {
          nextParts = nextParts.map(p => reopenPartIds.has(p.partId) ? { ...p, placed: true } : p);
        }

        const placedIds = new Set(
          pending
            .filter(p => p.type === "place" && p.poolItemId === item.poolItemId)
            .map(p => p.entryId)
        );
        if (placedIds.size > 0) {
          nextParts = nextParts.map(p => placedIds.has(p.partId) ? { ...p, placed: false } : p);
        }

        if (nextParts === item.parts) return item;
        return { ...item, parts: nextParts };
      })
    );
  }

  function handleDiscardAll() {
    setEntries(savedEntries);
    reconcilePooledSubjectsForDiscard(pendingChanges);
    setPendingChanges([]);
    setSaveError(null);
  }

  // ── Delete modal helpers ────────────────────────────────────────────────────
  function openDeleteModal() {
    setDeleteError(null);
    setDeleteFeedback(null);
    setDeleteArmed(false);
    setShowDeleteModal(true);
  }
  function closeDeleteModal() {
    if (isDeleting) return;
    setShowDeleteModal(false);
    setDeleteError(null);
    setDeleteFeedback(null);
    setDeleteArmed(false);
  }

  // First click arms the in-modal confirm step; the second (now-relabeled
  // "Confirm Delete") click actually runs it.
  function handleDeleteButtonClick() {
    if (!deleteArmed) {
      setDeleteArmed(true);
      return;
    }
    handleScopedDelete();
  }

  function getDeleteLabel() {
    if (deleteScope === "whole_term")    return `all generated schedules for AY ${activeTerm?.school_year ?? "—"} Sem ${activeTerm?.semester ?? "—"}`;
    if (deleteScope === "program")       return `all generated schedules for ${selectedProgram?.code ?? "the selected program"}`;
    return `generated schedules for section ${selectedSection?.section_code ?? "the selected section"}`;
  }

  async function handleScopedDelete() {
    setDeleteError(null);
    setDeleteFeedback(null);
    setDeleteArmed(false);
    if (!activeTerm?.id)                                   { setDeleteError("No active term found."); return; }
    if (deleteScope === "program" && !deleteProgramId)     { setDeleteError("Select a program before deleting."); return; }
    if (deleteScope === "single_section" && !selectedSectionId) { setDeleteError("Select a section before deleting."); return; }

    setIsDeleting(true);
    try {
      const result = await deleteSchedulesByScope({
        termId:    activeTerm.id,
        scope:     deleteScope,
        programId: deleteScope === "program" ? deleteProgramId : null,
        sectionId: deleteScope === "single_section" ? selectedSectionId : null,
      });
      setLiveTotalEntries(result.remaining_entries ?? 0);
      setLiveConflicts(result.remaining_conflicts ?? 0);
      setDeleteFeedback(`Deleted ${result.deleted_entries ?? 0} entries and ${result.deleted_conflicts ?? 0} conflicts.`);
      if (deleteScope === "whole_term") {
        setEntries([]);
        setSavedEntries([]);
        setPendingChanges([]);
      } else {
        const [entryData] = await Promise.all([getEntriesForSection(selectedSectionId, activeTerm.id)]);
        setEntries(entryData);
        setSavedEntries(entryData);
        setPendingChanges([]);
      }
      // The whole reason this exists: deleting schedules changes exactly
      // the data getTermScheduleDisplayBounds reconstructs the grid's
      // start/end time from, and until this call it was never re-fetched
      // here — the client kept rendering with whatever bounds were true at
      // page load while the drag color guide recomputed fresh bounds live
      // on every drag, silently shifting every row's color to the wrong
      // time as soon as the two diverged.
      refreshDisplayBounds();
    } catch (err) {
      setDeleteError(err.message ?? "Failed to delete schedules.");
    } finally {
      setIsDeleting(false);
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className={styles.page}>

      {/* Page header */}
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderLeft}>
          <span className={styles.pageEyebrow}>Scheduling</span>
          <h1 className={styles.pageTitle}>Manage Schedule</h1>
          <p className={styles.pageSubtitle}>
            Drag blocks to reschedule. Hover a block and click the pencil to change its venue.
          </p>
          <div className={styles.metaRow}>
            {activeTerm ? (
              <span className={`${styles.metaPill} ${styles.metaPillActive}`}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                {activeTerm.school_year} · Sem {activeTerm.semester}
              </span>
            ) : (
              <span className={styles.metaPill}>No active term</span>
            )}
            <span className={styles.metaPill}>{sections.length} sections</span>
            <span className={styles.metaPill}>{liveTotalEntries} entries</span>
            {liveConflicts > 0 && (
              <span className={styles.metaPill} style={{ background: "#fef2f2", borderColor: "#fcd5d5", color: "#dc2626" }}>
                {liveConflicts} conflict{liveConflicts !== 1 ? "s" : ""}
              </span>
            )}
            {pendingChanges.length > 0 && (
              <span className={styles.metaPill} style={{ background: "#fffbeb", borderColor: "#fde68a", color: "#d97706" }}>
                {pendingChanges.length} unsaved
              </span>
            )}
          </div>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className={styles.btnHeaderBack} onClick={handleOpenTeacherSchedulePicker}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            View Teacher Schedule
          </button>
          <button
            type="button"
            className={styles.btnHeaderBack}
            onClick={() => setShowRoomAvailability(true)}
            disabled={!activeTerm}
            title={!activeTerm ? "No active term — availability can't be checked." : undefined}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              <polyline points="11 8 11 11 13 12.5"/>
            </svg>
            Find Room Availability
          </button>
          <button type="button" className={styles.btnHeaderDanger} onClick={openDeleteModal}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
            </svg>
            Delete Schedules
          </button>
          <Link href="/super-admin/scheduling/generate" className={styles.btnHeaderBack}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
            Back to Generate
          </Link>
        </div>
      </div>

      {/* Stepper */}
      <Stepper />

      {/* Filter bar */}
      <ScheduleFilterBar
        programs={programs}
        sections={sections}
        filterProgram={filterProgram}
        filterYear={filterYear}
        selectedSectionId={selectedSectionId}
        onFilterProgram={setFilterProgram}
        onFilterYear={setFilterYear}
        onSelectSection={handleSectionChange}
      />

      {/* ── Delete Modal ── */}
      {showDeleteModal && (
        <div
          className={styles.deleteModalOverlay}
          onClick={e => e.target === e.currentTarget && closeDeleteModal()}
        >
          <div className={styles.deleteModal}>
            <div className={styles.deleteModalHeader}>
              <div className={styles.deleteModalHeaderLeft}>
                <span className={styles.deleteCardHeaderIcon}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                    <path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                  </svg>
                </span>
                <div>
                  <p className={styles.deleteCardTitle}>Delete Schedules</p>
                  <p className={styles.deleteCardSub}>Removes generated entries and conflicts — irreversible.</p>
                </div>
              </div>
              <button className={styles.deleteModalClose} onClick={closeDeleteModal} disabled={isDeleting} aria-label="Close">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <div className={styles.deleteModalBody}>
              <div className={styles.deleteGroup}>
                <span className={styles.deleteLabel}>Scope</span>
                <div className={styles.deleteScopeChips}>
                  {[
                    { value: "single_section", label: "By Section" },
                    { value: "program",        label: "By Program" },
                    { value: "whole_term",     label: "Whole Term" },
                  ].map(opt => (
                    <button
                      key={opt.value}
                      type="button"
                      className={`${styles.deleteScopeChip} ${deleteScope === opt.value ? styles.deleteScopeChipActive : ""}`}
                      onClick={() => { setDeleteScope(opt.value); setDeleteError(null); setDeleteFeedback(null); setDeleteArmed(false); }}
                      disabled={isDeleting}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              {deleteScope === "program" && (
                <div className={styles.deleteGroup}>
                  <span className={styles.deleteLabel}>Program</span>
                  <div className={styles.deleteScopeChips}>
                    {programs.map(p => (
                      <button
                        key={p.id}
                        type="button"
                        className={`${styles.deleteScopeChip} ${deleteProgramId === p.id ? styles.deleteScopeChipActive : ""}`}
                        onClick={() => { setDeleteProgramId(p.id); setDeleteError(null); setDeleteFeedback(null); setDeleteArmed(false); }}
                        disabled={isDeleting}
                      >
                        {p.code}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className={`${styles.deleteModalSummary} ${deleteArmed ? styles.deleteModalSummaryArmed : ""}`}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  {deleteArmed
                    ? <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4m0 4h.01"/>
                    : <><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>}
                </svg>
                <p className={styles.deleteHint}>
                  {deleteArmed
                    ? <>Click <strong>Confirm Delete</strong> to permanently remove <strong>{getDeleteLabel()}</strong> — this can&apos;t be undone.</>
                    : <>Will delete: <strong>{getDeleteLabel()}</strong></>}
                </p>
              </div>
            </div>
            <div className={styles.deleteModalFooter}>
              <button type="button" className={styles.deleteModalCancelBtn} onClick={closeDeleteModal} disabled={isDeleting}>Cancel</button>
              <button
                type="button"
                className={`${styles.btnDangerDelete} ${deleteArmed ? styles.btnDangerDeleteArmed : ""}`}
                onClick={handleDeleteButtonClick}
                disabled={isDeleting || !activeTerm?.id || (deleteScope === "single_section" && !selectedSectionId) || (deleteScope === "program" && !deleteProgramId)}
              >
                {isDeleting ? <><span className={styles.deleteBtnSpinner} />Deleting…</> : <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  </svg>
                  {deleteArmed ? "Confirm Delete" : "Delete"}
                </>}
              </button>
            </div>
            {deleteError && (
              <div className={styles.deleteFeedbackRow}>
                <span className={styles.deleteFeedbackIcon}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></span>
                <span className={styles.deleteError}>{deleteError}</span>
              </div>
            )}
            {deleteFeedback && (
              <div className={`${styles.deleteFeedbackRow} ${styles.deleteFeedbackRowSuccess}`}>
                <span className={`${styles.deleteFeedbackIcon} ${styles.deleteFeedbackIconSuccess}`}><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>
                <span className={styles.deleteFeedback}>{deleteFeedback}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Content area ── */}
      {!selectedSectionId ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconBlue}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </div>
          <p className={styles.emptyTitle}>Select a section to view its timetable</p>
          <p className={styles.emptySub}>Use the filters above to narrow down by department and year level, then tap a section chip to view its timetable.</p>
        </div>
      ) : isFetching ? (
        <div className={styles.emptyCard}>
          <div className={styles.loadingWrap}>
            <div className={styles.loadingSpinner} />
            Loading timetable…
          </div>
        </div>
      ) : fetchError ? (
        <div className={styles.emptyCard}>
          <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </div>
          <p className={styles.emptyTitle}>Failed to load timetable</p>
          <p className={styles.emptySub}>{fetchError}</p>
        </div>
      ) : (
        <>
          <SectionInfoBar section={selectedSection} entries={entries} activeTerm={activeTerm} />

          {!hasSubjects ? (
            <div className={styles.emptyCard}>
              <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </div>
              <p className={styles.emptyTitle}>No courses to schedule</p>
              <p className={styles.emptySub}>
                No active subjects match this section&apos;s curriculum/year/semester, so there&apos;s nothing to generate or configure.
              </p>
            </div>
          ) : (
            <>
              {saveError && (
                <div className={styles.saveErrorBanner}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  {saveError}
                </div>
              )}
              <div className={styles.tableCard}>
                <DraggableScheduleTable
                  entries={entries}
                  pendingChanges={pendingChanges}
                  savingEntryIds={savingEntryIds}
                  onDrop={handleDrop}
                  onVenueEdit={handleVenueEdit}
                  onViewSchedule={handleViewSchedule}
                  onViewTeacherSchedule={handleViewTeacherSchedule}
                  availabilityMap={dragAvailability}
                  isDragAvailabilityLoading={isDragAvailabilityLoading}
                  onDragStarted={handleDragStarted}
                  onDragEnded={handleDragEnded}
                  onDropRejectedWhileLoading={handleDropRejectedWhileLoading}
                  pooledSubjects={visiblePooledSubjects}
                  savingPoolItemIds={savingPoolItemIds}
                  onDropToPool={handleDropToPool}
                  onInvalidPoolDrop={handleInvalidPoolDrop}
                  onTogglePoolPattern={handleTogglePoolPattern}
                  onPlacePoolPart={handlePoolPlace}
                  onOpenTeacherPicker={handleOpenTeacherPicker}
                  onUnclaimGapSubject={handleUnclaimGapSubject}
                  dayEndTime={dayEndTime}
                  generationEndTime={generationEndTime}
                  displayDayStartTime={displayDayStartTime}
                  displayDayEndTime={displayDayEndTime}
                  isAdjustingDayEnd={isAdjustingDayEnd}
                  onSetDayEndTime={handleSetDayEndTime}
                  gridHourlyView={gridHourlyView}
                  isAdjustingGridView={isAdjustingGridView}
                  onSetGridHourlyView={handleSetGridHourlyView}
                  onUnscheduleAll={handleUnscheduleAllOnScreen}
                  isUnschedulingAll={isUnschedulingAll}
                  unscheduleAllEligibleCount={unscheduleAllTargets.length}
                  unscheduleAllSkippedCount={unscheduleAllSkippedCount}
                  sectionCode={selectedSection?.section_code ?? ""}
                />
              </div>
            </>
          )}

          <CourseTable subjects={subjects} entries={entries} onColorChanged={handleSubjectColorChanged} />
        </>
      )}

      {/* Footer */}
      <div className={styles.pageFooter}>
        <Link href="/super-admin/scheduling/generate" className={styles.btnFooterBack}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
          Back to Generate
        </Link>
        <Link href="/super-admin/scheduling/conflicts" className={styles.btnFooterNext}>
          Proceed to Conflicts
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>
        </Link>
      </div>

      {/* ── Floating overlays ── */}
      <FloatingSaveBar
        pendingCount={pendingChanges.length}
        isSaving={isSaving}
        onSave={handleSaveAll}
        onDiscard={handleDiscardAll}
      />

      <VenueEditPopover
        state={venuePopover}
        termId={activeTerm?.id}
        onSelect={handleVenueSelect}
        onClose={() => setVenuePopover(null)}
      />

      <ViewSchedulePopover
        state={viewSchedulePopover}
        onSelect={handleViewScheduleSelect}
        onColorChanged={handleSubjectColorChanged}
        onClose={() => setViewSchedulePopover(null)}
      />

      <ViewScheduleModal
        state={scheduleModal}
        termId={activeTerm?.id}
        dayEndTime={displayDayEndTime}
        dayStartTime={displayDayStartTime}
        gridHourlyView={gridHourlyView}
        onSwitchTeacher={handleSwitchTeacher}
        onClose={handleCloseScheduleModal}
      />

      <TeacherSwitchPopover
        state={teacherSchedulePicker}
        title="View Teacher Schedule"
        subtitle="Select a teacher to view their schedule"
        onSelect={handlePickTeacherForSchedule}
        onClose={() => setTeacherSchedulePicker(null)}
      />

      {showRoomAvailability && (
        <FindAvailabilityModal
          termId={activeTerm?.id ?? null}
          onClose={() => setShowRoomAvailability(false)}
        />
      )}

      <PoolTeacherPopover
        key={poolTeacherPopover?.item?.poolItemId}
        state={poolTeacherPopover}
        termId={activeTerm?.id}
        dayEndTime={dayEndTime}
        dayStartTime={dayStartTime}
        onSelect={handleClaimGapSubject}
        onClose={() => setPoolTeacherPopover(null)}
      />

      {/* ── Room change toast (auto-venue assignment notification) ── */}
      {roomChangeToast && (
        <div className={styles.roomChangeToast}>
          <span className={styles.roomChangeToastIcon}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
          </span>
          <span className={styles.roomChangeToastLabel}>Room auto-changed:</span>
          <span className={styles.roomChangeToastFrom}>{roomChangeToast.from}</span>
          <span className={styles.roomChangeToastArrow}>→</span>
          <span className={styles.roomChangeToastTo}>{roomChangeToast.to}</span>
        </div>
      )}

      {/* ── Pool action toast (unschedule/invalid-drop notices) ── */}
      {poolToast && (
        <div className={styles.poolActionToast}>
          {poolToast.message}
        </div>
      )}

    </div>
  );
}
