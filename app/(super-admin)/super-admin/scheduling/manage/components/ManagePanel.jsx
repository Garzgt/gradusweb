"use client";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import styles from "../page.module.css";
import ScheduleFilterBar       from "./ScheduleFilterBar";
import DraggableScheduleTable  from "./DraggableScheduleTable";
import CourseTable             from "./CourseTable";
import FloatingSaveBar         from "./FloatingSaveBar";
import ConflictDropPanel       from "./ConflictDropPanel";
import VenueEditPopover        from "./VenueEditPopover";
import {
  getEntriesForSection,
  getSubjectsForSection,
  deleteSchedulesByScope,
  checkDropConflicts,
  batchSaveEntryMoves,
  getEntryAvailabilityMap,
  getAvailableVenues,
} from "../actions/manageActions";

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

const DAY_SHORT_LABEL = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat" };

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
  const blockedDays     = section?.blocked_days ?? [];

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
        {blockedDays.length > 0 && (
          <span className={styles.satBlockedBadge}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
            {blockedDays.map((d) => DAY_SHORT_LABEL[d]).join(", ")} blocked
          </span>
        )}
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
}) {
  // Filter state
  const [filterProgram,     setFilterProgram]     = useState("");
  const [filterYear,        setFilterYear]        = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState("");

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

  // Conflict dialog (shown after a drop)
  const [conflictDialog, setConflictDialog] = useState(null);
  // { entryId, originalEntry, conflicts, maxSeverity, newDayOfWeek, newStartTime, newEndTime, autoClose }

  // Venue edit popover
  const [venuePopover, setVenuePopover] = useState(null);
  // { entry, rect }

  // Drag availability map (fetched on drag start)
  const [dragAvailability, setDragAvailability] = useState(null);

  // Room change toast
  const [roomChangeToast, setRoomChangeToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Cleanup toast timer on unmount
  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  // Delete modal
  const [deleteScope,     setDeleteScope]     = useState("single_section");
  const [deleteProgramId, setDeleteProgramId] = useState("");
  const [isDeleting,      setIsDeleting]      = useState(false);
  const [deleteError,     setDeleteError]     = useState(null);
  const [deleteFeedback,  setDeleteFeedback]  = useState(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Live counters
  const [liveTotalEntries, setLiveTotalEntries] = useState(totalEntries ?? 0);
  const [liveConflicts,    setLiveConflicts]    = useState(totalConflicts ?? 0);

  const selectedSection  = sections.find(s => s.id === selectedSectionId) ?? null;
  const blockedDays      = selectedSection?.blocked_days ?? [];
  const hasEntries       = entries.length > 0;
  const hasSubjects      = subjects.length > 0;
  const selectedProgram  = programs.find(p => p.id === deleteProgramId) ?? null;

  // ── Section change ──────────────────────────────────────────────────────────
  function handleSectionChange(id) {
    // Discard pending changes when switching sections
    setPendingChanges([]);
    setConflictDialog(null);
    setVenuePopover(null);
    setSaveError(null);
    setSelectedSectionId(id);
    setDeleteFeedback(null);
    setDeleteError(null);
    setDragAvailability(null);
    setRoomChangeToast(null);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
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

  // ── Pre-drag: fetch slot availability map ──────────────────────────────────
  async function handleDragStarted(entry) {
    setDragAvailability(null);
    if (!activeTerm?.id || !entry) return;
    try {
      const map = await getEntryAvailabilityMap({
        termId:          activeTerm.id,
        entryId:         entry.id,
        teacherId:       entry.teacher_id,
        venueId:         entry.venue_id,
        sectionId:       entry.section_id,
        subjectId:       entry.subject_id,
        subjectType:     entry.subjects?.subject_type ?? "",
        durationMinutes: entry.duration_minutes ?? 30,
        blockedDays:     blockedDays,
      });
      setDragAvailability(map);
    } catch {
      // Silently fail — grid just shows no availability hints
    }
  }

  function handleDragEnded() {
    setDragAvailability(null);
  }

  function showRoomChangeToast(fromName, toName) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setRoomChangeToast({ from: fromName, to: toName });
    toastTimerRef.current = setTimeout(() => setRoomChangeToast(null), 3800);
  }

  // ── Drag & drop handler ─────────────────────────────────────────────────────
  async function handleDrop({ entry, newDayOfWeek, newStartTime, newEndTime }) {
    if (!activeTerm?.id) return;

    const newDurMins          = toMins(newEndTime) - toMins(newStartTime);
    const originalHadConflict = entry.conflict_flag === true;
    const existingPending     = pendingChanges.find(p => p.entryId === entry.id) ?? null;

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
            termId:         activeTerm.id,
            dayOfWeek:      newDayOfWeek,
            startTime:      newStartTime,
            endTime:        newEndTime,
            excludeEntryId: entry.id,
            subjectType:    entry.subjects?.subject_type ?? "",
            sessionType:    entry.session_type ?? "",
            programCode,
          });
          const freeVenue = venues.find(v => v.isAvailable && v.id !== entry.venue_id);

          if (freeVenue) {
            // Silently switch venue: update optimistic state + add pending
            setEntries(prev => prev.map(e =>
              e.id === entry.id
                ? { ...e, venue_id: freeVenue.id, venues: { id: freeVenue.id, name: freeVenue.name, venue_type: freeVenue.venue_type } }
                : e
            ));
            addPendingChange({
              entryId:       entry.id,
              originalEntry: entry,
              dayOfWeek:     newDayOfWeek,
              startTime:     newStartTime,
              endTime:       newEndTime,
              venueId:       freeVenue.id,
              hasConflict:   false,
            });
            showRoomChangeToast(entry.venues?.name ?? "Previous room", freeVenue.name);
            return;
          }
          // No free venue found → fall through to conflict dialog
        } catch {
          // Venue fetch failed → fall through to conflict dialog
        }
      }

      if (conflicts.length === 0) {
        addPendingChange({ entryId: entry.id, originalEntry: entry, dayOfWeek: newDayOfWeek, startTime: newStartTime, endTime: newEndTime, hasConflict: false });
      } else if (maxSeverity <= 2) {
        setConflictDialog({ entryId: entry.id, originalEntry: entry, conflicts, maxSeverity, newDayOfWeek, newStartTime, newEndTime, autoClose: false, originalHadConflict, existingPending });
      } else {
        setEntries(prev => prev.map(e => e.id === entry.id ? { ...e, conflict_flag: true } : e));
        addPendingChange({ entryId: entry.id, originalEntry: entry, dayOfWeek: newDayOfWeek, startTime: newStartTime, endTime: newEndTime, conflicts, hasConflict: true });
        setConflictDialog({ entryId: entry.id, originalEntry: entry, conflicts, maxSeverity, newDayOfWeek, newStartTime, newEndTime, autoClose: true, originalHadConflict, existingPending });
      }
    } catch {
      setEntries(prev => prev.map(e => e.id === entry.id ? entry : e));
      if (existingPending) addPendingChange(existingPending);
    }
  }

  function addPendingChange(change) {
    setPendingChanges(prev => {
      const filtered = prev.filter(p => p.entryId !== change.entryId);
      return [...filtered, change];
    });
  }

  // ── Conflict dialog handlers ────────────────────────────────────────────────
  function handleConflictConfirm() {
    const d = conflictDialog;
    setConflictDialog(null);
    if (!d) return;
    const hasConflict = d.conflicts?.length > 0;
    // Mark the entry with conflict_flag in the optimistic state so the red dot shows immediately
    if (hasConflict) {
      setEntries(prev => prev.map(e =>
        e.id === d.entryId ? { ...e, conflict_flag: true } : e
      ));
    }
    addPendingChange({ entryId: d.entryId, originalEntry: d.originalEntry, dayOfWeek: d.newDayOfWeek, startTime: d.newStartTime, endTime: d.newEndTime, conflicts: d.conflicts, hasConflict });
  }

  function handleConflictCancel() {
    const d = conflictDialog;
    setConflictDialog(null);
    if (!d) return;
    // Revert the optimistic update to the entry's state before this drag
    setEntries(prev => prev.map(e => e.id === d.entryId ? d.originalEntry : e));
    // Restore or remove the pending change:
    // - If a clean pending change existed BEFORE this drag, put it back
    // - Otherwise remove entirely (this drag was the only thing pending)
    if (d.existingPending) {
      setPendingChanges(prev => [
        ...prev.filter(p => p.entryId !== d.entryId),
        d.existingPending,
      ]);
    } else {
      setPendingChanges(prev => prev.filter(p => p.entryId !== d.entryId));
    }
  }

  // ── Venue edit handlers ─────────────────────────────────────────────────────
  function handleVenueEdit(entry, rect) {
    const programCode = selectedSection?.programs?.code ?? "";
    setVenuePopover({ entry, rect, programCode });
  }

  function handleVenueSelect(entry, venue) {
    // Venue is always free here (busy rooms are disabled in the popover).
    // Strip any stale room_overlap conflict from the pending change.
    const existing = pendingChanges.find(p => p.entryId === entry.id);
    const newConflicts = (existing?.conflicts ?? []).filter(c => c.type !== "room_overlap");
    const hasConflict = newConflicts.length > 0;

    // Optimistic update — also clear conflict_flag if no conflicts remain
    setEntries(prev => prev.map(e =>
      e.id === entry.id
        ? { ...e, venue_id: venue.id, venues: { id: venue.id, name: venue.name, venue_type: venue.venue_type }, conflict_flag: hasConflict }
        : e
    ));

    // Merge into pending changes
    setPendingChanges(prev => {
      const ex = prev.find(p => p.entryId === entry.id);
      if (ex) {
        return prev.map(p =>
          p.entryId === entry.id
            ? { ...p, venueId: venue.id, conflicts: newConflicts, hasConflict }
            : p
        );
      }
      return [...prev, {
        entryId:       entry.id,
        originalEntry: entry,
        dayOfWeek:     entry.day_of_week,
        startTime:     entry.start_time,
        endTime:       entry.end_time,
        venueId:       venue.id,
      }];
    });
    setVenuePopover(null);
  }

  // ── Save / Discard ──────────────────────────────────────────────────────────
  async function handleSaveAll() {
    if (!activeTerm?.id || pendingChanges.length === 0) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      const moves = pendingChanges.map(p => ({
        entryId:     p.entryId,
        dayOfWeek:   p.dayOfWeek,
        startTime:   p.startTime,
        endTime:     p.endTime,
        hasConflict: p.hasConflict ?? false,
        conflicts:   p.conflicts ?? [],
        ...(p.venueId !== undefined ? { venueId: p.venueId } : {}),
      }));
      await batchSaveEntryMoves({ termId: activeTerm.id, moves });

      // Refresh from DB
      const [entryData] = await Promise.all([
        getEntriesForSection(selectedSectionId, activeTerm.id),
      ]);
      setEntries(entryData);
      setSavedEntries(entryData);
      setPendingChanges([]);
    } catch (err) {
      setSaveError(err.message ?? "Failed to save changes.");
    } finally {
      setIsSaving(false);
    }
  }

  function handleDiscardAll() {
    setEntries(savedEntries);
    setPendingChanges([]);
    setConflictDialog(null);
    setSaveError(null);
  }

  // ── Delete modal helpers ────────────────────────────────────────────────────
  function openDeleteModal() {
    setDeleteError(null);
    setDeleteFeedback(null);
    setShowDeleteModal(true);
  }
  function closeDeleteModal() {
    if (isDeleting) return;
    setShowDeleteModal(false);
    setDeleteError(null);
    setDeleteFeedback(null);
  }

  function getDeleteLabel() {
    if (deleteScope === "whole_term")    return `all generated schedules for AY ${activeTerm?.school_year ?? "—"} Sem ${activeTerm?.semester ?? "—"}`;
    if (deleteScope === "program")       return `all generated schedules for ${selectedProgram?.code ?? "the selected program"}`;
    return `generated schedules for section ${selectedSection?.section_code ?? "the selected section"}`;
  }

  async function handleScopedDelete() {
    setDeleteError(null);
    setDeleteFeedback(null);
    if (!activeTerm?.id)                                   { setDeleteError("No active term found."); return; }
    if (deleteScope === "program" && !deleteProgramId)     { setDeleteError("Select a program before deleting."); return; }
    if (deleteScope === "single_section" && !selectedSectionId) { setDeleteError("Select a section before deleting."); return; }

    const confirmed = window.confirm(`Delete ${getDeleteLabel()}?\n\nThis action removes schedule entries and related conflicts for the selected scope.`);
    if (!confirmed) return;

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
                      onClick={() => { setDeleteScope(opt.value); setDeleteError(null); setDeleteFeedback(null); }}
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
                        onClick={() => { setDeleteProgramId(p.id); setDeleteError(null); setDeleteFeedback(null); }}
                        disabled={isDeleting}
                      >
                        {p.code}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className={styles.deleteModalSummary}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
                <p className={styles.deleteHint}>Will delete: <strong>{getDeleteLabel()}</strong></p>
              </div>
            </div>
            <div className={styles.deleteModalFooter}>
              <button type="button" className={styles.deleteModalCancelBtn} onClick={closeDeleteModal} disabled={isDeleting}>Cancel</button>
              <button
                type="button"
                className={styles.btnDangerDelete}
                onClick={handleScopedDelete}
                disabled={isDeleting || !activeTerm?.id || (deleteScope === "single_section" && !selectedSectionId) || (deleteScope === "program" && !deleteProgramId)}
              >
                {isDeleting ? <><span className={styles.deleteBtnSpinner} />Deleting…</> : <>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  </svg>
                  Delete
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

          {!hasEntries ? (
            <div className={styles.emptyCard}>
              <div className={`${styles.emptyIconWrap} ${styles.emptyIconGray}`}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
                  <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </div>
              <p className={styles.emptyTitle}>No schedule entries yet</p>
              <p className={styles.emptySub}>
                {hasSubjects
                  ? "This section has courses, but no timetable rows were generated yet."
                  : "No active subjects match this section's curriculum/year/semester, so nothing can be generated."}
              </p>
              <Link href="/super-admin/scheduling/generate" className={styles.emptyLink}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>
                Back to Generate
              </Link>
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
                  blockedDays={blockedDays}
                  pendingChanges={pendingChanges}
                  onDrop={handleDrop}
                  onVenueEdit={handleVenueEdit}
                  availabilityMap={dragAvailability}
                  onDragStarted={handleDragStarted}
                  onDragEnded={handleDragEnded}
                />
              </div>
            </>
          )}

          <CourseTable subjects={subjects} entries={entries} />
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

      <ConflictDropPanel
        dialog={conflictDialog}
        onConfirm={handleConflictConfirm}
        onCancel={handleConflictCancel}
      />

      <VenueEditPopover
        state={venuePopover}
        termId={activeTerm?.id}
        onSelect={handleVenueSelect}
        onClose={() => setVenuePopover(null)}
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

    </div>
  );
}
