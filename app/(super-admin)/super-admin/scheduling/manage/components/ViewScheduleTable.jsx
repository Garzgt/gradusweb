"use client";
import { useState, useMemo, useRef, useEffect, useCallback } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
} from "@dnd-kit/core";
import styles from "../page.module.css";
import { colorForSubject, formatTeacherShortName, lightenHexColor } from "./ScheduleBlock";
import { buildTimeSlots, timeToGridRow, rowToTime, GRID_ROW_START, buildHourLabel } from "../../../../../../lib/timeGrid.js";
import {
  loadColorVisibility, loadCustomColors, colorKeyForBgStatus, legendSwatchStyle,
  buildColorCssVars, effectiveColorRgb, pickAutoVenue, describeConflicts, toMins, addMinsToTime,
  fmt12, loadRowDisplayMode, spanScore, COLOR_TOGGLE_DEFS,
} from "../lib/dragShared.js";
import {
  getEntryAvailabilityMap, checkDropConflicts, getAvailableVenues, batchSaveEntryMoves,
} from "../actions/manageActions";
import { moveAvailabilityBreakAction } from "../../../teachers/availability/actions/availabilityActions";
import BreakOptionsPopover from "./BreakOptionsPopover";
import AddBreakPopover from "./AddBreakPopover";
import ClearDayBreaksPopover from "./ClearDayBreaksPopover";
import ManualSubjectPool from "./ManualSubjectPool";
import { UNSCHEDULE_POOL_ID, POOL_ELIGIBLE_SUBJECT_TYPES } from "./DraggableScheduleTable";

const DAYS = [
  { label: "Monday",    col: 2, value: 1 },
  { label: "Tuesday",   col: 3, value: 2 },
  { label: "Wednesday", col: 4, value: 3 },
  { label: "Thursday",  col: 5, value: 4 },
  { label: "Friday",    col: 6, value: 5 },
  { label: "Saturday",  col: 7, value: 6 },
];

// Matches DraggableScheduleTable.jsx's own grid cell size — same .grid/.block
// CSS classes, shared via page.module.css, so the two grids' columns/rows
// are always the same pixel size.
const GRID_ROW_PX = 25;
const GRID_COL_PX = 114;

function ViewDropCell({ id, baseClass, extraClass, style, onClickDrop, onCellEnter, onCellLeave, clickMoveActive }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${baseClass}${extraClass ? ` ${extraClass}` : ""}`}
      style={{ ...style, cursor: clickMoveActive ? "crosshair" : undefined }}
      onClick={onClickDrop ? () => onClickDrop(id) : undefined}
      onMouseEnter={onCellEnter ? () => onCellEnter(id) : undefined}
      onMouseLeave={onCellLeave ?? undefined}
    />
  );
}

function ViewDraggableBlock({
  entry, gridRow, gridColumn, isDragging, isSaving, isClickSelected, disableDrag,
  className, style, title, onClickMove, children,
}) {
  const { setNodeRef, attributes, listeners } = useDraggable({
    id: entry.id,
    disabled: isSaving || disableDrag,
    data: { entry },
  });

  function handleDoubleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (isSaving || !onClickMove) return;
    onClickMove(entry);
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onDoubleClick={handleDoubleClick}
      className={`${className}${isClickSelected ? ` ${styles.blockClickSelectedWrapper}` : ""}`}
      title={title}
      style={{
        ...style,
        gridRow,
        gridColumn,
        position:    "relative",
        zIndex:      isDragging ? 1 : isClickSelected ? 4 : 2,
        opacity:     isDragging ? 0.25 : isSaving ? 0.55 : 1,
        cursor:      isSaving ? "wait" : "grab",
        touchAction: "none",
        transition:  "opacity 150ms ease",
      }}
    >
      {children}
    </div>
  );
}

// Permanent "Break Time" block, made draggable — native drag only, no
// click-to-move (keeping this smaller than a real class block's two-mode
// support; see ViewScheduleTable's own top-of-file comment for the full
// scope). id is prefixed "break-" so it can never collide with a real
// schedule_entries uuid in the same drag id space, and so handleDragStart/
// handleDragEnd below can tell the two apart from the id alone if needed —
// though both actually branch on the richer `active.data.current` payload.
function BreakDraggableBlock({ brk, gridRow, gridColumn, isDragging, isSaving, title, onOptionsClick }) {
  const { setNodeRef, attributes, listeners } = useDraggable({
    id: `break-${brk.id}`,
    disabled: isSaving,
    data: { break: brk },
  });

  function handleOptionsClick(e) {
    e.stopPropagation();
    e.preventDefault();
    onOptionsClick?.(brk, e.currentTarget.getBoundingClientRect());
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={styles.breakBlock}
      title={title}
      style={{
        gridRow,
        gridColumn,
        position:    "relative",
        zIndex:      1,
        opacity:     isDragging ? 0.3 : isSaving ? 0.55 : 1,
        cursor:      isSaving ? "wait" : "grab",
        touchAction: "none",
        transition:  "opacity 150ms ease",
      }}
    >
      <span className={styles.breakBlockLabel}>Break Time</span>
      {onOptionsClick && (
        <button
          type="button"
          className={styles.breakOptionsBtn}
          onClick={handleOptionsClick}
          title="Edit or delete this break"
          tabIndex={-1}
          aria-label="Break options"
        >
          <OptionsIcon />
        </button>
      )}
    </div>
  );
}

function OptionsIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="2.2" />
      <circle cx="12" cy="12" r="2.2" />
      <circle cx="19" cy="12" r="2.2" />
    </svg>
  );
}

function BreakDragGhost({ brk }) {
  const rowSpan = Math.max(1, Math.round((toMins(brk.end_time) - toMins(brk.start_time)) / 30));
  return (
    <div
      className={styles.breakBlock}
      style={{ width: GRID_COL_PX, height: rowSpan * GRID_ROW_PX, position: "relative" }}
    >
      <span className={styles.breakBlockLabel}>Break Time</span>
    </div>
  );
}

// Cursor-following preview shown while a block is being natively dragged —
// simplified version of DraggableScheduleTable.jsx's own DragGhost (section
// code instead of teacher name, since the teacher here is already fixed by
// the modal itself). Click-to-move has no cursor-following ghost — the
// armed block itself gets a highlighted border instead (isClickSelected).
function DragGhost({ entry, sectionCode }) {
  const color      = colorForSubject(entry.subjects);
  const rowSpan    = Math.max(1, Math.round((entry.duration_minutes ?? 30) / 30));
  return (
    <div
      className={styles.dragOverlay}
      style={{
        width:           GRID_COL_PX,
        height:          rowSpan * GRID_ROW_PX,
        backgroundColor: color.bg,
        borderColor:     entry.conflict_flag ? "#dc2626" : "#111111",
      }}
    >
      <span className={styles.blockCode}    style={{ color: color.text }}>{entry.subjects?.subject_code ?? "—"}</span>
      <span className={styles.blockSection} style={{ color: color.text, opacity: 0.85 }}>{sectionCode}</span>
    </div>
  );
}

// Hover-ghost color for one candidate status — reuses the same
// effectiveColorRgb/DEFAULT_COLOR_RGB source as the resting cells and the
// legend (dragShared.js), rather than a separate hardcoded palette, so a
// custom color picked on the main Manage grid is reflected here too.
// "overflow" (the dragged block wouldn't fit before day end starting here)
// reads as a hard block here, same override DraggableScheduleTable.jsx's
// own hover logic applies — it shows purple in the ambient/resting guide,
// but hovering it directly means the drop really would fail.
function ghostColorForStatus(status, customColors) {
  if (status === "checking") return { bg: "rgba(74,135,208,0.42)", border: "#4a87d0" };
  const isOverflow      = status === "overflow";
  const isTeacherRoomOk = !isOverflow && (status === "conflict-teacher-roomok" || status === "conflict-teacher-unavail-roomok");
  const isRoomUnavail   = status === "conflict-room";
  const isHardBlock     = isOverflow || (!isTeacherRoomOk && !isRoomUnavail && (status === "conflict" || status?.startsWith("conflict-")));
  const isRoomSwitch    = !isOverflow && status === "venue-conflict";
  const key = isTeacherRoomOk ? "teacherRoomOk" : isRoomUnavail ? "roomUnavailable" : isHardBlock ? "blocked" : isRoomSwitch ? "venueConflict" : "free";
  const { bgRgb, borderRgb } = effectiveColorRgb(key, customColors);
  return { bg: `rgba(${bgRgb}, 0.55)`, border: `rgb(${borderRgb})` };
}

// Weekly grid for one teacher's or one room's full-term schedule (every
// section, not just whatever section Manage currently has open). `mode`
// picks which secondary label a block shows (venue in "teacher" mode,
// teacher short name in "room" mode) AND whether the grid is editable —
// "teacher" mode supports moving an existing block to a new slot, either by
// native drag or by double-clicking to arm it then clicking a target cell
// (same two mutually-exclusive modes as the main Manage grid), with the
// same 5-status color guide, hover tooltip, and Time-column ruler shading —
// reusing the main grid's saved visibility/custom-color/display-mode
// preferences (see ../lib/dragShared.js) rather than duplicating that UI in
// this smaller modal. "teacher" mode also gets its own cross-section
// "Unscheduled" tray (ManualSubjectPool, reused as-is) — claim-free
// placement of a subject this teacher is assigned to anywhere, and
// drag-to-unschedule for an already-placed one, both routed through
// ManagePanel.jsx's own pool handlers so every duplicate-subject
// protection that pool already has applies here too. "room" mode stays
// fully read-only, unchanged.
//
// dayStartTime/dayEndTime here are already the DISPLAY bounds — the caller
// (ViewScheduleModal.jsx) passes getTermScheduleDisplayBounds' result,
// reconstructed from the whole term's actual schedule_entries. No further
// derivation needed in this component.
export default function ViewScheduleTable({
  entries, breaks = [], windows = [], dayEndTime = "17:30", dayStartTime = "07:00", mode, gridHourlyView = false,
  termId, onEntryMoved, onBreakMoved,
  // Teacher-mode only — the cross-section "Unscheduled" pool tray (see
  // ManagePanel.jsx, which owns this state and the handlers below — this
  // component has no pool state of its own, same as every other shared
  // pool mechanic reused here).
  sections = [], pooledSubjects = [], savingPoolItemIds, onTogglePoolPattern, onPlacePoolPart,
  onDropToPool, onInvalidPoolDrop,
}) {
  const editable = mode === "teacher" && !!termId;

  const TIME_SLOTS = buildTimeSlots(dayEndTime, dayStartTime);
  // Last real row index — used by canMerge below to detect the trailing-
  // orphan case (an isHour row with no next row to merge into), and by
  // bgMap/hoverGhost/hoveredTimeRows to ignore any candidate past the
  // visible grid.
  const lastRow = GRID_ROW_START + TIME_SLOTS.length - 1;

  // Resolves a pool part's OWN section — a pool-part payload carries no
  // `.sections` relation at all (unlike a real entry, see getEntriesForTeacher's
  // own join), and a teacher-wide pool item can belong to a section other
  // than any single one this component otherwise knows about.
  const sectionsById = useMemo(() => new Map(sections.map(s => [s.id, s])), [sections]);

  const [visibleColors] = useState(loadColorVisibility);
  const [customColors]  = useState(loadCustomColors);
  const [rowDisplayMode] = useState(loadRowDisplayMode);
  const colorCssVars = useMemo(() => buildColorCssVars(customColors), [customColors]);

  const [activeId, setActiveId]             = useState(null); // dnd-kit native drag id
  const [activeDragPart, setActiveDragPart] = useState(null); // pool-part payload being natively dragged, or null
  const [overId, setOverId]                 = useState(null); // dnd-kit hovered cell
  const [clickMoveEntry, setClickMoveEntry] = useState(null); // click-to-move armed entry
  const [hoverCellId, setHoverCellId]       = useState(null); // cell hovered during click-move
  const [cursorPos, setCursorPos]           = useState({ x: 0, y: 0 });
  const [availabilityMap, setAvailabilityMap] = useState(null);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [savingEntryId, setSavingEntryId]   = useState(null);
  const [savingBreakId, setSavingBreakId]   = useState(null);
  // A pool part being placed (native drag or click-to-move) has no row in
  // `entries` yet to attach a per-block saving indicator to — this modal's
  // `entries` only changes after the parent's own refetch (see onPlacePoolPart's
  // call sites below), unlike the main grid which optimistically inserts one.
  // Holds { part, gridRow, gridColumn } for exactly as long as that save is
  // in flight, so a ghost block carrying the same saving-bar treatment as a
  // real block can render at the drop target meanwhile.
  const [placingPoolPart, setPlacingPoolPart] = useState(null);
  const [toast, setToast]                   = useState(null); // { message, type }
  const [breakOptionsState, setBreakOptionsState] = useState(null); // { break, rect } | null
  const [addBreakState, setAddBreakState]   = useState(null); // { day, dayLabel, window, rect } | null — set by a day header's own "+" button
  const [clearDayState, setClearDayState]   = useState(null); // { day, dayLabel, availabilityId, count, rect } | null — set by a day header's own "–" button
  const toastTimerRef = useRef(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  function handleBreakOptionsClick(brk, rect) {
    setBreakOptionsState({ break: brk, rect });
  }

  function showToast(message, type = "info") {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3800);
  }

  // The "active" entry — either natively dragged or click-move armed. Stays
  // null during a break drag (activeId is "break-<id>", matching no real
  // entry) — see activeDraggedBreak below for that case instead, and
  // handleBreakDrop's own comment for why breaks don't get click-to-move.
  // A natively-dragged pool part has no row in `entries` to be found by id
  // (it's never been placed yet) — falls back to activeDragPart, the exact
  // payload handleDragStart captured, same as DraggableScheduleTable.jsx's
  // own equivalent lookup.
  const activeEntry = useMemo(() => {
    if (activeId) {
      const found = entries.find(e => e.id === activeId);
      if (found) return found;
      if (activeDragPart?.id === activeId) return activeDragPart;
      return null;
    }
    return clickMoveEntry;
  }, [entries, activeId, clickMoveEntry, activeDragPart]);

  const activeDraggedBreak = useMemo(() => {
    if (!activeId?.startsWith?.("break-")) return null;
    return breaks.find(b => `break-${b.id}` === activeId) ?? null;
  }, [breaks, activeId]);

  const effectiveOverId   = overId ?? hoverCellId;
  const isClickMoveActive = Boolean(clickMoveEntry);

  async function fetchAvailabilityFor(entry) {
    setAvailabilityMap(null);
    setIsLoadingAvailability(true);
    try {
      // A pool part's own source rows (if any — a teacher-wide gap item
      // always has none, but one claimed via the main per-section pool and
      // surfaced here too can carry real rows still pending deletion) must
      // be excluded by THEIR ids, not the part's own synthetic partId —
      // otherwise a still-physically-present old row would read back as
      // "teacher busy" at the exact slot it's about to vacate. Falls back
      // to the entry's own id for a real (non-pool) entry, unchanged.
      const poolItem = entry._isPoolPart
        ? pooledSubjects.find(i => i.poolItemId === entry._poolItemId)
        : null;
      const map = await getEntryAvailabilityMap({
        termId,
        entryId:         entry.id,
        excludeEntryIds: poolItem ? poolItem.sourceEntryIds : [entry.id],
        teacherId:       entry.teacher_id,
        venueId:         entry.venue_id,
        sectionId:       entry.section_id,
        subjectType:     entry.subjects?.subject_type ?? "",
        sessionType:     entry.session_type ?? "",
        programCode:     entry.sections?.programs?.code ?? sectionsById.get(entry.section_id)?.programs?.code ?? "",
        deliveryPattern: entry.subjects?.delivery_pattern ?? "",
        requiredVenueSubtype: entry.subjects?.required_venue_subtype ?? null,
        durationMinutes: entry.duration_minutes ?? 30,
      });
      setAvailabilityMap(map);
    } catch {
      setAvailabilityMap(null);
    } finally {
      setIsLoadingAvailability(false);
    }
  }

  // ── Shared save path — used by both a native drop and a click-move drop ──
  async function performMove(entry, newDay, newStartTime, newEndTime) {
    setSavingEntryId(entry.id);
    try {
      const conflicts = await checkDropConflicts({ entryId: entry.id, termId, newDayOfWeek: newDay, newStartTime, newEndTime });
      const maxSeverity = conflicts.length > 0 ? Math.min(...conflicts.map(c => c.severity)) : 999;

      // Teacher and section are free, but current venue is busy — try to
      // silently find and assign an available compatible room, same rule
      // the main Manage grid's handleDrop uses.
      const hasOnlyRoomConflict =
        conflicts.length > 0 &&
        conflicts.every(c => c.type === "room_overlap") &&
        maxSeverity === 2;

      if (hasOnlyRoomConflict && entry.venue_id) {
        try {
          const venues = await getAvailableVenues({
            termId, dayOfWeek: newDay, startTime: newStartTime, endTime: newEndTime,
            excludeEntryId:  entry.id,
            subjectType:     entry.subjects?.subject_type ?? "",
            sessionType:     entry.session_type ?? "",
            deliveryPattern: entry.subjects?.delivery_pattern ?? "",
            requiredVenueSubtype: entry.subjects?.required_venue_subtype ?? null,
            programCode:     entry.sections?.programs?.code ?? "",
          });
          const freeVenue = pickAutoVenue(venues, entry.venue_id);
          if (freeVenue) {
            await batchSaveEntryMoves({
              termId,
              moves: [{
                type: "move", entryId: entry.id, dayOfWeek: newDay, startTime: newStartTime, endTime: newEndTime,
                hasConflict: false, conflicts: [], venueId: freeVenue.id,
              }],
            });
            showToast(`Room switched: ${entry.venues?.name ?? "previous room"} → ${freeVenue.name}`);
            onEntryMoved?.();
            return;
          }
          // No free venue found — fall through to the blocked message below.
        } catch {
          // Venue fetch failed — fall through to the blocked message below.
        }
      }

      if (conflicts.length === 0) {
        await batchSaveEntryMoves({
          termId,
          moves: [{ type: "move", entryId: entry.id, dayOfWeek: newDay, startTime: newStartTime, endTime: newEndTime, hasConflict: false, conflicts: [] }],
        });
        onEntryMoved?.();
      } else {
        // Blocked outright, no override — same as the main grid: snaps back
        // and says why instead of letting a real conflict through.
        showToast(describeConflicts(conflicts), "error");
      }
    } catch {
      showToast("Something went wrong — the move was not saved.", "error");
    } finally {
      setSavingEntryId(null);
    }
  }

  // A break move only ever touches teacher_availability_breaks (same-day
  // only, see moveAvailabilityBreak's own comment in availabilityService.js)
  // — entirely separate validation/save path from a class entry's move,
  // deliberately simpler: no server-side availability-map preview, just an
  // instant client-side check against the day's own window and this
  // teacher's real classes (already in `entries`). Pure function so the
  // exact same rules drive both the actual drop (handleBreakDrop) and the
  // live hover preview (breakHoverPreview) — the ghost/tooltip shown while
  // dragging can never promise something the drop itself would reject.
  function validateBreakMove(brk, newDay, newStartTime, newEndTime) {
    if (newDay !== brk.day_of_week) return { valid: false, reason: "Can't move to a different day" };
    if (toMins(newEndTime) > toMins(dayEndTime)) return { valid: false, reason: `Extends past ${fmt12(dayEndTime)}` };
    if (toMins(newStartTime) < toMins(brk.window_start_time) || toMins(newEndTime) > toMins(brk.window_end_time)) {
      return { valid: false, reason: `Outside available hours (${fmt12(brk.window_start_time)} – ${fmt12(brk.window_end_time)})` };
    }
    const hasClassConflict = entries.some(e =>
      e.day_of_week === newDay && toMins(newStartTime) < toMins(e.end_time) && toMins(e.start_time) < toMins(newEndTime)
    );
    if (hasClassConflict) return { valid: false, reason: "Teacher already has a class at this time" };
    return { valid: true };
  }

  async function handleBreakDrop(brk, over) {
    if (!over) return;
    const parts = String(over.id).split("-");
    if (parts.length < 3) return;
    const newDay = Number(parts[1]);
    const newRow = Number(parts[2]);

    const newStartTime = rowToTime(newRow, dayStartTime);
    const durMins = toMins(brk.end_time) - toMins(brk.start_time);
    const newEndTime = addMinsToTime(newStartTime, durMins);
    if (newDay === brk.day_of_week && newStartTime === brk.start_time && newEndTime === brk.end_time) return;

    const { valid, reason } = validateBreakMove(brk, newDay, newStartTime, newEndTime);
    if (!valid) {
      showToast(reason + ".", "error");
      return;
    }

    setSavingBreakId(brk.id);
    try {
      const result = await moveAvailabilityBreakAction(brk.id, { start_time: newStartTime, end_time: newEndTime });
      if (result.success) {
        onBreakMoved?.();
      } else {
        showToast(result.message || "Failed to move break.", "error");
      }
    } catch {
      showToast("Something went wrong — the break was not moved.", "error");
    } finally {
      setSavingBreakId(null);
    }
  }

  // ── dnd-kit (native drag) handlers ──────────────────────────────────────
  function handleDragStart({ active }) {
    // Cancel any active click-move when native drag begins — the two modes
    // are mutually exclusive, same as the main grid.
    if (clickMoveEntry) {
      setClickMoveEntry(null);
      setHoverCellId(null);
    }
    setActiveId(active.id);
    // Either a real grid block (data.entry) or a pool part being dragged
    // straight onto the grid for the first time (data.part) — see
    // DraggablePoolPart in ManualSubjectPool.jsx, mirrors
    // DraggableScheduleTable.jsx's own equivalent handler exactly. A break
    // drag has no server availability preview to fetch at all — see
    // handleBreakDrop's own comment.
    const poolPart = active.data?.current?.part ?? null;
    const entry    = active.data?.current?.entry ?? poolPart;
    setActiveDragPart(poolPart);
    if (entry) fetchAvailabilityFor(entry);
  }

  function handleDragOver({ over }) {
    setOverId(over?.id ?? null);
  }

  async function handleDragEnd({ active, over }) {
    const brk = active?.data?.current?.break;
    if (brk) {
      setActiveId(null);
      setOverId(null);
      await handleBreakDrop(brk, over);
      return;
    }

    const entry = activeEntry;
    setActiveId(null);
    setOverId(null);
    setActiveDragPart(null);
    setAvailabilityMap(null);
    setIsLoadingAvailability(false);
    if (!entry || !over) return;

    // Dragging an already-scheduled class off this teacher's own grid back
    // into the Unscheduled tray — reuses the main grid's exact
    // handleDropToPool (ManagePanel.jsx), just passing this modal's own
    // cross-section entries as the sibling set (see that function's own
    // comment for why that matters for a split lecture_only subject's
    // default pattern). Checked before the cell-id parsing below, same
    // ordering as DraggableScheduleTable.jsx's own equivalent branch —
    // UNSCHEDULE_POOL_ID doesn't match the "cell-{day}-{row}" shape anyway,
    // so this used to just silently no-op here; now it actually unschedules.
    if (over.id === UNSCHEDULE_POOL_ID) {
      if (POOL_ELIGIBLE_SUBJECT_TYPES.has(entry.subjects?.subject_type)) {
        // entry stays in `entries` until the parent's post-await refetch
        // replaces the array, so marking it saving here shows the same
        // bottom-edge loading bar a real move/place shows, instead of the
        // block just sitting there inert for the length of the save.
        setSavingEntryId(entry.id);
        try {
          await onDropToPool?.(entry, entries);
        } finally {
          setSavingEntryId(null);
        }
        onEntryMoved?.();
      } else {
        onInvalidPoolDrop?.();
      }
      return;
    }

    const parts = String(over.id).split("-");
    if (parts.length < 3) return;
    const newDay = Number(parts[1]);
    const newRow = Number(parts[2]);
    const newStartTime = rowToTime(newRow, dayStartTime);
    const durMins = entry.duration_minutes ?? 30;
    const newEndTime = addMinsToTime(newStartTime, durMins);
    if (toMins(newEndTime) > toMins(dayEndTime)) return;

    if (entry._isPoolPart) {
      // handlePoolPlace (ManagePanel.jsx) is reused as-is — it already
      // handles its own optimistic UI for the main grid's section and
      // simply skips it for a foreign one (see that function's own
      // comment). This modal's entries are a completely separate array
      // (getEntriesForTeacher), refreshed via onEntryMoved regardless of
      // whether the save succeeded, failed, or was blocked — a wasted
      // refetch on failure is harmless, same as this modal's existing
      // move-an-entry flow (performMove) already being refetch-based
      // rather than optimistic. A brand-new part has no row in `entries`
      // at all until that refetch lands, so `placingPoolPart` renders a
      // ghost block at the drop target in the meantime (see its render
      // below) instead of the drop looking like it did nothing.
      const rowStart = timeToGridRow(newStartTime, dayEndTime, dayStartTime);
      const rowEndExclusive = timeToGridRow(newEndTime, dayEndTime, dayStartTime);
      const rowSpan = Math.max(1, rowEndExclusive - rowStart);
      setPlacingPoolPart({ part: entry, gridRow: `${rowStart} / span ${rowSpan}`, gridColumn: newDay + 1 });
      try {
        await onPlacePoolPart?.({ part: entry, newDayOfWeek: newDay, newStartTime, newEndTime });
      } finally {
        setPlacingPoolPart(null);
      }
      onEntryMoved?.();
      return;
    }

    if (newDay === entry.day_of_week && newStartTime === entry.start_time) return;

    await performMove(entry, newDay, newStartTime, newEndTime);
  }

  function handleDragCancel() {
    setActiveId(null);
    setOverId(null);
    setActiveDragPart(null);
    setAvailabilityMap(null);
    setIsLoadingAvailability(false);
  }

  // ── Click-to-move (double-click to arm, then click a cell) ─────────────
  function startClickMove(entry) {
    // Toggle off if the same block is double-clicked again.
    if (clickMoveEntry?.id === entry.id) {
      cancelClickMove();
      return;
    }
    setClickMoveEntry(entry);
    setHoverCellId(null);
    fetchAvailabilityFor(entry);
  }

  function cancelClickMove() {
    setClickMoveEntry(null);
    setHoverCellId(null);
    setAvailabilityMap(null);
    setIsLoadingAvailability(false);
  }

  async function handleClickDrop(cellId) {
    if (!clickMoveEntry) return;
    const parts = cellId.split("-");
    if (parts.length < 3) return;
    const newDay = Number(parts[1]);
    const newRow = Number(parts[2]);
    const newStartTime = rowToTime(newRow, dayStartTime);
    const durMins = clickMoveEntry.duration_minutes ?? 30;
    const newEndTime = addMinsToTime(newStartTime, durMins);
    if (toMins(newEndTime) > toMins(dayEndTime)) return;

    // Deliberately does NOT cancel the armed click-move here — the item
    // stays armed so the admin can just click again a moment later.
    if (isLoadingAvailability) {
      showToast("Still checking availability — try again in a moment.");
      return;
    }

    if (clickMoveEntry._isPoolPart) {
      const part = clickMoveEntry;
      cancelClickMove();
      const rowStart = timeToGridRow(newStartTime, dayEndTime, dayStartTime);
      const rowEndExclusive = timeToGridRow(newEndTime, dayEndTime, dayStartTime);
      const rowSpan = Math.max(1, rowEndExclusive - rowStart);
      setPlacingPoolPart({ part, gridRow: `${rowStart} / span ${rowSpan}`, gridColumn: newDay + 1 });
      try {
        await onPlacePoolPart?.({ part, newDayOfWeek: newDay, newStartTime, newEndTime });
      } finally {
        setPlacingPoolPart(null);
      }
      onEntryMoved?.();
      return;
    }

    if (newDay === clickMoveEntry.day_of_week && newStartTime === clickMoveEntry.start_time) {
      cancelClickMove();
      return;
    }

    const entry = clickMoveEntry;
    cancelClickMove();
    await performMove(entry, newDay, newStartTime, newEndTime);
  }

  const handleCellEnter = useCallback((cellId) => {
    if (clickMoveEntry) setHoverCellId(cellId);
  }, [clickMoveEntry]);

  const handleCellLeave = useCallback(() => {
    if (clickMoveEntry) setHoverCellId(null);
  }, [clickMoveEntry]);

  // ── Cursor tracking (for tooltip position) ──────────────────────────────
  useEffect(() => {
    if (!activeId && !clickMoveEntry) return;
    function onMove(e) { setCursorPos({ x: e.clientX, y: e.clientY }); }
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [activeId, clickMoveEntry]);

  // ── Escape cancels click-move ────────────────────────────────────────────
  useEffect(() => {
    if (!clickMoveEntry) return;
    function handler(e) { if (e.key === "Escape") cancelClickMove(); }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [clickMoveEntry]);

  // ── Right-click cancels either mode — a context menu here means "cancel,"
  // not "show me a menu." Right-clicking doesn't release the left mouse
  // button, so a native drag keeps running underneath until that happens —
  // resetting activeId here immediately hides the ghost and everything else
  // that derives from it, and handleDragEnd's own `!entry` guard then
  // naturally no-ops whenever dnd-kit's real onDragEnd eventually fires.
  useEffect(() => {
    if (!clickMoveEntry && !activeId) return;
    function handler(e) {
      e.preventDefault();
      if (clickMoveEntry) cancelClickMove();
      else handleDragCancel();
    }
    window.addEventListener("contextmenu", handler);
    return () => window.removeEventListener("contextmenu", handler);
  }, [clickMoveEntry, activeId]);

  // Ambient resting-color guide for every candidate the server returned,
  // filtered by whatever colors the admin already hid on the main grid.
  // "per-subject" mode (rowDisplayMode) adds a second pass spanning the
  // dragged subject's full duration footprint — same two modes the main
  // grid offers, just without a toggle control inside this smaller modal.
  const bgMap = useMemo(() => {
    const map = new Map();
    if (!activeEntry || !availabilityMap) return map;
    for (const [key, info] of Object.entries(availabilityMap.slots ?? {})) {
      const colorKey = colorKeyForBgStatus(info.status);
      if (colorKey && visibleColors[colorKey] === false) continue;
      const [dayStr, rowStr] = key.split("-");
      const row = Number(rowStr);
      if (row > lastRow) continue;
      map.set(`cell-${dayStr}-${rowStr}`, info);
    }
    if (rowDisplayMode !== "per-subject") return map;

    const durMins = activeEntry.duration_minutes ?? 30;
    const rowSpan = Math.max(1, Math.round(durMins / 30));
    for (const [key, info] of Object.entries(availabilityMap.slots ?? {})) {
      const colorKey = colorKeyForBgStatus(info.status);
      if (colorKey && visibleColors[colorKey] === false) continue;
      const [dayStr, rowStr] = key.split("-");
      const day      = Number(dayStr);
      const startRow = Number(rowStr);
      for (let r = startRow + 1; r < startRow + rowSpan && r <= lastRow; r++) {
        const cellId   = `cell-${day}-${r}`;
        const existing = map.get(cellId);
        if (existing && spanScore(existing.status) >= spanScore(info.status)) continue;
        map.set(cellId, info);
      }
    }
    return map;
  }, [activeEntry, availabilityMap, lastRow, visibleColors, rowDisplayMode]);

  // Rows the Time column (left ruler) should glow while dragging/holding —
  // keyed by row only (not day), so every day column's hover lines up with
  // one highlighted time label.
  const hoveredTimeRows = useMemo(() => {
    const set = new Set();
    // Either a class entry (native drag or click-move) or a break being
    // dragged — same ruler-glow treatment either way, just a different
    // source for the duration/current-position fallback.
    const active = activeEntry ?? activeDraggedBreak;
    if (!active) return set;
    const durMins = activeEntry
      ? (activeEntry.duration_minutes ?? 30)
      : (toMins(activeDraggedBreak.end_time) - toMins(activeDraggedBreak.start_time));

    let overRow;
    if (effectiveOverId) {
      const parts = effectiveOverId.split("-");
      if (parts.length < 3) return set;
      overRow = Number(parts[2]);
    } else if (active.start_time) {
      // No hover yet — e.g. just double-clicked to arm but haven't moved
      // the mouse over a cell. Default to the entry's own current position.
      overRow = timeToGridRow(active.start_time, dayEndTime, dayStartTime);
    } else {
      return set;
    }
    const rowSpan = Math.max(1, Math.round(durMins / 30));
    for (let r = overRow; r < overRow + rowSpan; r++) set.add(r);
    return set;
  }, [activeEntry, activeDraggedBreak, effectiveOverId, dayEndTime, dayStartTime]);

  // Drop indicator tooltip text, shown near the cursor.
  const tooltipInfo = useMemo(() => {
    if (!activeEntry || !effectiveOverId) return null;
    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return null;
    const overDay = Number(parts[1]);
    const overRow = Number(parts[2]);
    const durMins = activeEntry.duration_minutes ?? 30;
    const start   = rowToTime(overRow, dayStartTime);
    const end     = addMinsToTime(start, durMins);

    const slotInfo = availabilityMap?.slots?.[`${overDay}-${overRow}`] ?? null;
    const status           = isLoadingAvailability ? "checking" : (slotInfo?.status ?? "available");
    const currentVenueFree = slotInfo?.currentVenueFree ?? true;
    const venueName        = activeEntry.venues?.name ?? null;
    const timeRange        = `${fmt12(start)} – ${fmt12(end)}`;

    if (status === "checking")
      return { isSpinner: true, bgClass: styles.dragTooltipChecking, main: "Checking availability…", sub: timeRange };
    if (status === "conflict-teacher-roomok")
      return { icon: "⚠", iconClass: styles.dragTooltipIconTeacherRoomOk, bgClass: styles.dragTooltipTeacherRoomOk, main: "Teacher has a class here — but a room is free", sub: timeRange };
    if (status === "conflict-teacher-unavail-roomok")
      return { icon: "⚠", iconClass: styles.dragTooltipIconTeacherRoomOk, bgClass: styles.dragTooltipTeacherRoomOk, main: "Teacher not available — but a room is free", sub: timeRange };
    if (status === "conflict-section")
      return { icon: "✕", iconClass: styles.dragTooltipIconBlocked, bgClass: styles.dragTooltipBlocked, main: "Section already has a class here", sub: timeRange };
    if (status === "conflict-room")
      return { icon: "⚠", iconClass: styles.dragTooltipIconRoomUnavailable, bgClass: styles.dragTooltipRoomUnavailable, main: "No room available — teacher is free", sub: timeRange };
    if (status === "conflict-blocked" || status === "conflict")
      return { icon: "✕", iconClass: styles.dragTooltipIconBlocked, bgClass: styles.dragTooltipBlocked, main: "Neither the teacher nor a room works here", sub: timeRange };
    if (status === "overflow")
      return { icon: "✕", iconClass: styles.dragTooltipIconBlocked, bgClass: styles.dragTooltipBlocked, main: `Extends past ${fmt12(dayEndTime)}`, sub: null };
    if (status === "venue-conflict")
      return { icon: "↻", iconClass: styles.dragTooltipIconAuto, bgClass: styles.dragTooltipAutoState, main: timeRange, sub: "Room busy — will auto-assign a free room" };
    const sub = currentVenueFree && venueName ? venueName : (venueName ? "Auto-assign room" : null);
    return { icon: "✓", iconClass: styles.dragTooltipIconAvail, bgClass: styles.dragTooltipAvailable, main: timeRange, sub };
  }, [activeEntry, effectiveOverId, availabilityMap, dayEndTime, dayStartTime, isLoadingAvailability]);

  // The live hover preview overlay — never filtered by visibleColors,
  // always tells the truth, same rule as the main grid.
  const hoverGhost = useMemo(() => {
    if (!activeEntry || !effectiveOverId) return null;
    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return null;
    const overDay = Number(parts[1]);
    const overRow = Number(parts[2]);
    const rowSpan = Math.max(1, Math.round((activeEntry.duration_minutes ?? 30) / 30));
    if (overRow + rowSpan - 1 > lastRow) return null;

    const key = `${overDay}-${overRow}`;
    const status = isLoadingAvailability ? "checking" : (availabilityMap?.slots?.[key]?.status ?? "available");
    const { bg, border } = ghostColorForStatus(status, customColors);
    return { gridRow: `${overRow} / span ${rowSpan}`, gridColumn: overDay + 1, bg, border };
  }, [activeEntry, effectiveOverId, availabilityMap, isLoadingAvailability, customColors, lastRow]);

  // Break drag's own landing preview — green/red (reusing the same
  // free/blocked colors the class color guide uses) computed from
  // validateBreakMove, the exact same rule handleBreakDrop saves against,
  // plus the candidate time range for the tooltip below.
  const breakHoverPreview = useMemo(() => {
    if (!activeDraggedBreak || !effectiveOverId) return null;
    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return null;
    const overDay = Number(parts[1]);
    const overRow = Number(parts[2]);
    const durMins = toMins(activeDraggedBreak.end_time) - toMins(activeDraggedBreak.start_time);
    const rowSpan = Math.max(1, Math.round(durMins / 30));
    if (overRow + rowSpan - 1 > lastRow) return null;

    const newStartTime = rowToTime(overRow, dayStartTime);
    const newEndTime = addMinsToTime(newStartTime, durMins);
    const { valid, reason } = validateBreakMove(activeDraggedBreak, overDay, newStartTime, newEndTime);
    const { bgRgb, borderRgb } = effectiveColorRgb(valid ? "free" : "blocked", customColors);

    return {
      gridRow:   `${overRow} / span ${rowSpan}`,
      gridColumn: overDay + 1,
      bg:        `rgba(${bgRgb}, 0.55)`,
      border:    `rgb(${borderRgb})`,
      timeRange: `${fmt12(newStartTime)} – ${fmt12(newEndTime)}`,
      valid,
      reason,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDraggedBreak, effectiveOverId, dayStartTime, dayEndTime, entries, customColors, lastRow]);

  // hasSiblingOnGrid can't be computed in ManagePanel.jsx (it only ever
  // sees ONE section's entries, not this teacher's full cross-section
  // list) — this is actually the more accurate source for it than
  // anything the main page could compute for a foreign section, so it
  // drives the Single-Day/Split toggle's enabled state for every item
  // shown here. sectionCode is attached too — the same subject can
  // legitimately appear more than once (different sections, same
  // teacher), so two otherwise-identical cards need to be distinguishable
  // before dragging either one.
  const teacherPoolItems = useMemo(() => pooledSubjects.map(item => ({
    ...item,
    hasSiblingOnGrid: entries.some(e => e.section_id === item.sectionId && e.subject_id === item.subject?.id),
    sectionCode: sectionsById.get(item.sectionId)?.section_code,
  })), [pooledSubjects, entries, sectionsById]);

  // Extracted so the SAME grid markup can be used either bare (room mode,
  // unchanged) or wrapped in .tableAndPoolRow/.tableColumn alongside the
  // new Unscheduled pool tray (teacher mode) — a JSX ternary can't share
  // children between its two branches any other way, and duplicating ~260
  // lines of markup per branch would be a real maintenance hazard.
  const gridContent = (
    <div className={styles.grid} style={{ gridTemplateRows: `30px 30px repeat(${TIME_SLOTS.length}, 25px)` }}>

          <div className={styles.timeCorner} style={{ gridRow: "1 / span 2", gridColumn: 1 }}>
            <span className={styles.timeCornerLabel}>Time</span>
          </div>
          <div className={styles.daySuper} style={{ gridRow: 1, gridColumn: "2 / span 6" }}>
            Day
          </div>

          {DAYS.map((day) => {
            const win = windows.find((w) => w.day_of_week === day.value) ?? null;
            const dayBreakCount = breaks.filter((b) => b.day_of_week === day.value).length;
            return (
              <div key={day.value} className={styles.dayHeader} style={{ gridColumn: day.col, gridRow: 2 }}>
                {editable && win && dayBreakCount > 0 && (
                  <button
                    type="button"
                    className={styles.dayHeaderClearBreaksBtn}
                    title={`Remove all breaks — ${day.label}`}
                    onClick={(e) => setClearDayState({
                      day: day.value, dayLabel: day.label, availabilityId: win.id, count: dayBreakCount,
                      rect: e.currentTarget.getBoundingClientRect(),
                    })}
                  >
                    −
                  </button>
                )}
                {day.label}
                {editable && win && (
                  <button
                    type="button"
                    className={styles.dayHeaderAddBreakBtn}
                    title={`Add break time — ${day.label}`}
                    onClick={(e) => setAddBreakState({ day: day.value, dayLabel: day.label, window: win, rect: e.currentTarget.getBoundingClientRect() })}
                  >
                    +
                  </button>
                )}
              </div>
            );
          })}

          {TIME_SLOTS.map((slot) => {
            // See DraggableScheduleTable.jsx's matching logic for the full
            // "non-obvious geometry trap" explanation: isHour's border-bottom
            // falls at the HALF-hour mark, not the true hour mark, so merging
            // a pair into one hour box means suppressing the isHour row's own
            // border (canMerge) and promoting the OTHER row's to the strong
            // style instead.
            const canMerge = slot.isHour && slot.row < lastRow;

            const timeLabelHourClass = !gridHourlyView
              ? (slot.isHour ? styles.timeLabelHour : "")
              : (canMerge ? styles.timeLabelHourSuppressed : styles.timeLabelHour);

            const bgCellHourClass = !gridHourlyView
              ? (slot.isHour ? styles.bgCellHour : "")
              : (canMerge ? styles.bgCellHourSuppressed : styles.bgCellHour);

            const labelText = !gridHourlyView
              ? slot.label
              : canMerge
                ? ""
                : (slot.isHour || slot.row === GRID_ROW_START ? slot.label : "");

            // In hourly mode, a merged pair's two real rows should light up
            // together as one unit — hovering/holding over EITHER half of an
            // "H:00 -H:00" box highlights the whole box.
            let mergePartnerRow = null;
            if (gridHourlyView) {
              if (slot.isHour && slot.row < lastRow) mergePartnerRow = slot.row + 1;
              else if (!slot.isHour && slot.row > GRID_ROW_START) mergePartnerRow = slot.row - 1;
            }
            const isRowActive = editable && (hoveredTimeRows.has(slot.row) || (mergePartnerRow !== null && hoveredTimeRows.has(mergePartnerRow)));

            return (
              <div key={`row-${slot.row}`} style={{ display: "contents" }}>
                <div
                  className={`${styles.timeLabel} ${timeLabelHourClass} ${isRowActive ? styles.timeLabelActive : ""}`}
                  style={{ gridRow: slot.row, gridColumn: 1 }}
                >
                  <span className={styles.timeLabelText}>{labelText}</span>
                </div>
                {gridHourlyView && canMerge && (
                  <div
                    className={`${styles.timeLabelMerged} ${isRowActive ? styles.timeLabelMergedActive : ""}`}
                    style={{ gridRow: `${slot.row} / span 2`, gridColumn: 1 }}
                  >
                    <span className={styles.timeLabelText}>{buildHourLabel(slot.row, dayStartTime)}</span>
                  </div>
                )}
                {DAYS.map((day) => {
                  if (!editable) {
                    return (
                      <div
                        key={`bg-${slot.row}-${day.value}`}
                        className={`${styles.bgCell} ${bgCellHourClass}`}
                        style={{ gridRow: slot.row, gridColumn: day.col }}
                      />
                    );
                  }
                  const cellId = `cell-${day.value}-${slot.row}`;
                  let activeClass = "";
                  if (isLoadingAvailability) {
                    activeClass = styles.bgAvailPending;
                  } else {
                    const bgStatus = bgMap.get(cellId)?.status;
                    if (bgStatus === "available")                                          activeClass = styles.bgAvailFree;
                    else if (bgStatus === "venue-conflict")                                activeClass = styles.bgAvailVenueConflict;
                    else if (bgStatus === "conflict-teacher-roomok" || bgStatus === "conflict-teacher-unavail-roomok" || bgStatus === "overflow")
                                                                                            activeClass = styles.bgAvailTeacherRoomOk;
                    else if (bgStatus === "conflict-room")                                 activeClass = styles.bgAvailRoomUnavailable;
                    else if (bgStatus === "conflict" || bgStatus?.startsWith("conflict-")) activeClass = styles.bgAvailConflict;
                  }
                  return (
                    <ViewDropCell
                      key={cellId}
                      id={cellId}
                      baseClass={`${styles.bgCell} ${bgCellHourClass}`}
                      extraClass={activeClass}
                      style={{ gridRow: slot.row, gridColumn: day.col }}
                      clickMoveActive={isClickMoveActive}
                      onClickDrop={isClickMoveActive ? handleClickDrop : null}
                      onCellEnter={isClickMoveActive ? handleCellEnter : null}
                      onCellLeave={isClickMoveActive ? handleCellLeave : null}
                    />
                  );
                })}
              </div>
            );
          })}

          {entries.map((entry) => {
            const rowStart = timeToGridRow(entry.start_time, dayEndTime, dayStartTime);
            // Derived from the clamped end row, not raw duration — see the
            // matching comment in DraggableScheduleTable.jsx.
            const rowEndExclusive = timeToGridRow(entry.end_time, dayEndTime, dayStartTime);
            const rowSpan  = Math.max(1, rowEndExclusive - rowStart);
            const colNum   = entry.day_of_week + 1;
            const color    = colorForSubject(entry.subjects);
            const hasConflict  = entry.conflict_flag;
            const sectionCode  = entry.sections?.section_code ?? "—";
            const secondary    = mode === "teacher"
              ? (entry.venues?.name ?? "TBA")
              : (formatTeacherShortName(entry.teachers) ?? "TBA");

            const blockClassName = `${styles.block} ${hasConflict ? styles.blockConflict : ""} ${entry.is_manual ? styles.blockManual : ""}`;
            const blockStyle = {
              backgroundColor: color.bg,
              borderColor:     hasConflict ? "#dc2626" : "#111111",
              color:           "#111111",
            };
            const blockTitle = `${entry.subjects?.title ?? "—"} · ${sectionCode} · ${entry.start_time}–${entry.end_time}`;
            const isSavingThis = editable && savingEntryId === entry.id;
            const blockContent = (
              <>
                {hasConflict && <span className={styles.blockConflictDot} />}
                <span className={styles.blockCode}>{entry.subjects?.subject_code ?? "—"}</span>
                <span className={styles.blockSection}>{sectionCode}</span>
                <span className={styles.blockVenue}>{secondary}</span>
                {/* Same bottom-edge loading bar as the main Manage grid's
                    ScheduleBlock — shown while this exact block's move or
                    drop-to-unschedule is mid-save (see performMove and the
                    UNSCHEDULE_POOL_ID branch of handleDragEnd above). */}
                {isSavingThis && (
                  <span
                    className={styles.blockSavingBar}
                    style={{ backgroundColor: lightenHexColor(color.bg, 0.75) }}
                    aria-hidden="true"
                  >
                    <span
                      className={styles.blockSavingBarFill}
                      style={{ backgroundColor: lightenHexColor(color.bg, 0.3) }}
                    />
                  </span>
                )}
              </>
            );

            if (!editable) {
              return (
                <div
                  key={entry.id}
                  className={blockClassName}
                  style={{ gridRow: `${rowStart} / span ${rowSpan}`, gridColumn: colNum, ...blockStyle }}
                  title={blockTitle}
                >
                  {blockContent}
                </div>
              );
            }

            return (
              <ViewDraggableBlock
                key={entry.id}
                entry={entry}
                gridRow={`${rowStart} / span ${rowSpan}`}
                gridColumn={colNum}
                isDragging={activeId === entry.id}
                isSaving={savingEntryId === entry.id}
                isClickSelected={clickMoveEntry?.id === entry.id}
                disableDrag={isClickMoveActive}
                className={blockClassName}
                style={blockStyle}
                title={blockTitle}
                onClickMove={startClickMove}
              >
                {blockContent}
              </ViewDraggableBlock>
            );
          })}

          {/* Ghost block for a pool part mid-placement — see placingPoolPart's
              own comment above. Non-interactive (no drag listeners, nothing
              in `entries` yet to attach them to) and shown only for exactly
              as long as onPlacePoolPart's save is in flight, then replaced by
              the parent's refetch (success) or simply removed (failure,
              already toasted by the pool-place handler itself). */}
          {placingPoolPart && (() => {
            const part  = placingPoolPart.part;
            const color = colorForSubject(part.subjects);
            const sectionCode = sectionsById.get(part.section_id)?.section_code ?? "—";
            return (
              <div
                key="placing-pool-part"
                className={styles.block}
                style={{
                  gridRow:    placingPoolPart.gridRow,
                  gridColumn: placingPoolPart.gridColumn,
                  backgroundColor: color.bg,
                  borderColor:     "#111111",
                  color:           "#111111",
                  position: "relative",
                  zIndex:   2,
                  opacity:  0.85,
                }}
                title={`${part.subjects?.title ?? "—"} · Saving…`}
              >
                <span className={styles.blockCode}>{part.subjects?.subject_code ?? "—"}</span>
                <span className={styles.blockSection}>{sectionCode}</span>
                <span className={styles.blockVenue}>{part.venues?.name ?? "TBA"}</span>
                <span
                  className={styles.blockSavingBar}
                  style={{ backgroundColor: lightenHexColor(color.bg, 0.75) }}
                  aria-hidden="true"
                >
                  <span
                    className={styles.blockSavingBarFill}
                    style={{ backgroundColor: lightenHexColor(color.bg, 0.3) }}
                  />
                </span>
              </div>
            );
          })()}

          {/* Permanent "Break Time" blocks — teacher mode only, visible at
              rest (not just as a purple hint while dragging). Sits at a
              lower z-index than a real entry block (2) so an actual class
              would still win if the two ever visually overlapped, which
              shouldn't happen now that a break is a real hard block at
              save time (see manageActions.js). Non-interactive: no drag,
              no click. */}
          {mode === "teacher" && breaks.map((brk) => {
            const rowStart = timeToGridRow(brk.start_time, dayEndTime, dayStartTime);
            const rowEndExclusive = timeToGridRow(brk.end_time, dayEndTime, dayStartTime);
            const rowSpan = Math.max(1, rowEndExclusive - rowStart);
            if (rowSpan <= 0 || rowStart > lastRow) return null;
            const gridRow = `${rowStart} / span ${rowSpan}`;
            const gridColumn = brk.day_of_week + 1;
            const title = `Break time · ${brk.start_time}–${brk.end_time}`;

            if (!editable) {
              return (
                <div key={brk.id} className={styles.breakBlock} style={{ gridRow, gridColumn }} title={title}>
                  <span className={styles.breakBlockLabel}>Break Time</span>
                </div>
              );
            }

            return (
              <BreakDraggableBlock
                key={brk.id}
                brk={brk}
                gridRow={gridRow}
                gridColumn={gridColumn}
                isDragging={activeId === `break-${brk.id}`}
                isSaving={savingBreakId === brk.id}
                title={title}
                onOptionsClick={handleBreakOptionsClick}
              />
            );
          })}

          {editable && hoverGhost && (
            <div
              className={styles.hoverGhost}
              style={{
                gridRow:         hoverGhost.gridRow,
                gridColumn:      hoverGhost.gridColumn,
                backgroundColor: hoverGhost.bg,
                borderColor:     hoverGhost.border,
                pointerEvents:   "none",
              }}
            />
          )}

          {editable && breakHoverPreview && (
            <div
              className={styles.hoverGhost}
              style={{
                gridRow:         breakHoverPreview.gridRow,
                gridColumn:      breakHoverPreview.gridColumn,
                backgroundColor: breakHoverPreview.bg,
                borderColor:     breakHoverPreview.border,
                pointerEvents:   "none",
              }}
            />
          )}

    </div>
  );

  return (
    <div className={styles.tableWrap} style={colorCssVars}>
      {editable && (
        <div className={styles.viewScheduleLegend}>
          {COLOR_TOGGLE_DEFS.map((def) => (
            <span key={def.key} className={styles.viewScheduleLegendItem}>
              <span className={styles.viewScheduleLegendSwatch} style={legendSwatchStyle(def.key)} />
              {def.label}
            </span>
          ))}
        </div>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={editable ? handleDragStart : undefined}
        onDragOver={editable ? handleDragOver : undefined}
        onDragEnd={editable ? handleDragEnd : undefined}
        onDragCancel={editable ? handleDragCancel : undefined}
      >
        {editable ? (
          <div className={styles.tableAndPoolRow}>
            <div className={styles.tableColumn}>
              {gridContent}
            </div>
            {/* Dropping an already-scheduled class here unschedules it (see
                handleDragEnd's own UNSCHEDULE_POOL_ID branch) — same
                affordance the main grid's own tray shows, excluding a
                break drag (never poolable; breaks have their own separate
                removal control, the day header's "−" button). */}
            <ManualSubjectPool
              items={teacherPoolItems}
              savingPoolItemIds={savingPoolItemIds}
              onTogglePattern={onTogglePoolPattern}
              onArmPart={startClickMove}
              armedPartId={clickMoveEntry?._isPoolPart ? clickMoveEntry.id : null}
              isDragActive={Boolean(activeId) && !activeDraggedBreak}
              isValidDropTarget={Boolean(activeId) && !activeDraggedBreak && POOL_ELIGIBLE_SUBJECT_TYPES.has(activeEntry?.subjects?.subject_type)}
              isHovering={overId === UNSCHEDULE_POOL_ID}
            />
          </div>
        ) : gridContent}

        {editable && (
          <DragOverlay dropAnimation={null}>
            {activeDraggedBreak
              ? <BreakDragGhost brk={activeDraggedBreak} />
              : (activeId && activeEntry
                  ? <DragGhost entry={activeEntry} sectionCode={activeEntry.sections?.section_code ?? sectionsById.get(activeEntry.section_id)?.section_code ?? "—"} />
                  : null)}
          </DragOverlay>
        )}
      </DndContext>

      {editable && tooltipInfo && cursorPos.x > 0 && (
        <div
          className={`${styles.dragTooltip} ${tooltipInfo.bgClass}`}
          style={{ left: cursorPos.x + 16, top: Math.max(8, cursorPos.y - 62), position: "fixed" }}
        >
          {tooltipInfo.isSpinner ? (
            <span className={styles.dragTooltipSpinner} />
          ) : (
            <span className={`${styles.dragTooltipIcon} ${tooltipInfo.iconClass}`}>{tooltipInfo.icon}</span>
          )}
          <div className={styles.dragTooltipBody}>
            <span className={styles.dragTooltipMain}>{tooltipInfo.main}</span>
            {tooltipInfo.sub && <span className={styles.dragTooltipSub}>{tooltipInfo.sub}</span>}
          </div>
        </div>
      )}

      {editable && breakHoverPreview && cursorPos.x > 0 && (
        <div
          className={`${styles.dragTooltip} ${breakHoverPreview.valid ? styles.dragTooltipAvailable : styles.dragTooltipBlocked}`}
          style={{ left: cursorPos.x + 16, top: Math.max(8, cursorPos.y - 62), position: "fixed" }}
        >
          <span className={`${styles.dragTooltipIcon} ${breakHoverPreview.valid ? styles.dragTooltipIconAvail : styles.dragTooltipIconBlocked}`}>
            {breakHoverPreview.valid ? "✓" : "✕"}
          </span>
          <div className={styles.dragTooltipBody}>
            <span className={styles.dragTooltipMain}>{breakHoverPreview.timeRange}</span>
            {!breakHoverPreview.valid && <span className={styles.dragTooltipSub}>{breakHoverPreview.reason}</span>}
          </div>
        </div>
      )}

      {editable && isClickMoveActive && (
        <div className={styles.clickMoveBanner}>
          <span className={styles.clickMoveBannerDot} />
          Click a slot to place&nbsp;
          <span className={styles.clickMoveBannerKey}>Esc</span>
          &nbsp;to cancel
        </div>
      )}

      {editable && toast && (
        <div className={`${styles.viewScheduleToast} ${toast.type === "error" ? styles.viewScheduleToastError : ""}`}>
          {toast.message}
        </div>
      )}

      {editable && (
        <BreakOptionsPopover
          state={breakOptionsState}
          onClose={() => setBreakOptionsState(null)}
          onChanged={onBreakMoved}
        />
      )}

      {editable && (
        <AddBreakPopover
          state={addBreakState}
          onClose={() => setAddBreakState(null)}
          onChanged={onBreakMoved}
        />
      )}

      {editable && (
        <ClearDayBreaksPopover
          state={clearDayState}
          onClose={() => setClearDayState(null)}
          onChanged={onBreakMoved}
        />
      )}
    </div>
  );
}
