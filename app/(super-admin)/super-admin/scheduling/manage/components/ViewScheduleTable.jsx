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
  loadColorVisibility, loadCustomColors, colorKeyForBgStatus,
  buildColorCssVars, effectiveColorRgb, pickAutoVenue, describeConflicts, toMins, addMinsToTime,
  fmt12, loadRowDisplayMode, spanScore,
} from "../lib/dragShared.js";
import {
  getEntryAvailabilityMap, checkDropConflicts, getAvailableVenues, batchSaveEntryMoves,
} from "../actions/manageActions";
import { moveAvailabilityBreakAction, createAvailabilityBreakAction, deleteAvailabilityBreakAction } from "../../../teachers/availability/actions/availabilityActions";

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

function ViewDropCell({ id, baseClass, extraClass, style, onClickDrop, onDoubleClick, onCellEnter, onCellLeave, clickMoveActive }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${baseClass}${extraClass ? ` ${extraClass}` : ""}`}
      style={{ ...style, cursor: clickMoveActive ? "crosshair" : undefined }}
      onClick={onClickDrop ? () => onClickDrop(id) : undefined}
      onDoubleClick={onDoubleClick ? () => onDoubleClick(id) : undefined}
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
function BreakDraggableBlock({ brk, gridRow, gridColumn, isDragging, isSaving, title, onDeleteClick }) {
  const { setNodeRef, attributes, listeners } = useDraggable({
    id: `break-${brk.id}`,
    disabled: isSaving,
    data: { break: brk },
  });

  function handleDeleteClick(e) {
    e.stopPropagation();
    e.preventDefault();
    onDeleteClick?.(brk);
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
      {/* Same bottom-edge loading bar a class block shows mid-save (see
          performMove/isSavingThis above) — a break move previously only
          dimmed the block, with nothing to tell a quick save apart from a
          slow one still in flight. Fixed slate shades instead of a
          per-subject color, since a break has none of its own. */}
      {isSaving && (
        <span
          className={styles.blockSavingBar}
          style={{ backgroundColor: lightenHexColor("#64748b", 0.75) }}
          aria-hidden="true"
        >
          <span
            className={styles.blockSavingBarFill}
            style={{ backgroundColor: lightenHexColor("#64748b", 0.3) }}
          />
        </span>
      )}
      {/* One click, no confirm, no menu — replaces the old "..." options
          button that opened an Edit/Delete popover. Editing a break's time
          is still done by dragging it (see handleBreakDrop); this is only
          ever a delete now. */}
      {onDeleteClick && (
        <button
          type="button"
          className={styles.breakDeleteBtn}
          onClick={handleDeleteClick}
          disabled={isSaving}
          title="Delete this break"
          tabIndex={-1}
          aria-label="Delete this break"
        >
          <TrashIcon />
        </button>
      )}
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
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
// this smaller modal. "room" mode stays fully read-only, unchanged.
//
// dayStartTime/dayEndTime here are already the DISPLAY bounds — the caller
// (ViewScheduleModal.jsx) passes getTermScheduleDisplayBounds' result,
// reconstructed from the whole term's actual schedule_entries. No further
// derivation needed in this component.
export default function ViewScheduleTable({
  entries, breaks = [], windows = [], dayEndTime = "17:30", dayStartTime = "07:00", mode, gridHourlyView = false,
  termId, onEntryMoved, onBreakMoved,
}) {
  const editable = mode === "teacher" && !!termId;

  const TIME_SLOTS = buildTimeSlots(dayEndTime, dayStartTime);
  // Last real row index — used by canMerge below to detect the trailing-
  // orphan case (an isHour row with no next row to merge into), and by
  // bgMap/hoverGhost/hoveredTimeRows to ignore any candidate past the
  // visible grid.
  const lastRow = GRID_ROW_START + TIME_SLOTS.length - 1;

  const [visibleColors] = useState(loadColorVisibility);
  const [customColors]  = useState(loadCustomColors);
  const [rowDisplayMode] = useState(loadRowDisplayMode);
  const colorCssVars = useMemo(() => buildColorCssVars(customColors), [customColors]);

  const [activeId, setActiveId]             = useState(null); // dnd-kit native drag id
  const [overId, setOverId]                 = useState(null); // dnd-kit hovered cell
  const [clickMoveEntry, setClickMoveEntry] = useState(null); // click-to-move armed entry
  const [hoverCellId, setHoverCellId]       = useState(null); // cell hovered during click-move
  const [cursorPos, setCursorPos]           = useState({ x: 0, y: 0 });
  const [availabilityMap, setAvailabilityMap] = useState(null);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [savingEntryId, setSavingEntryId]   = useState(null);
  const [savingBreakId, setSavingBreakId]   = useState(null);
  // A break being created has no id yet to key savingBreakId off of, so its
  // own in-flight indicator is a one-off ghost block positioned from the
  // grid coordinates instead — see handleBreakAddEndClick/the "Saving…"
  // render block below.
  const [addingBreak, setAddingBreak]       = useState(null); // { day, row, rowSpan } | null
  const [toast, setToast]                   = useState(null); // { message, type }
  // Add-break-by-click, replacing the old day-header +/- buttons: double-
  // clicking an empty cell arms this with the clicked day+row+availability
  // window, then a single click on a later cell in the same day saves the
  // break immediately (see handleCellDoubleClick/handleBreakAddEndClick
  // below). Reset to null on any outcome — success, rejection, Escape, or
  // right-click — never stays armed for a second add.
  const [breakAddStart, setBreakAddStart]   = useState(null); // { day, row, window } | null
  const toastTimerRef = useRef(null);

  // windows is only re-fetched (new array identity) on initial load or a
  // teacher switch — never on an ordinary break add/edit/move, which only
  // touches `breaks`. Safety net so an armed-but-abandoned break-add from
  // one teacher can't survive into a just-switched-to teacher's grid.
  useEffect(() => {
    setBreakAddStart(null);
    setHoverCellId(null);
  }, [windows]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  // One-click delete from the break block's own trash icon — no confirm,
  // no menu. Reuses savingBreakId as the in-flight indicator, same as a
  // drag-move, since both are "this one break row is busy right now".
  async function handleDeleteBreak(brk) {
    setSavingBreakId(brk.id);
    try {
      const result = await deleteAvailabilityBreakAction(brk.id);
      if (result.success) {
        onBreakMoved?.();
      } else {
        showToast(result.message || "Failed to delete break.", "error");
      }
    } catch {
      showToast("Something went wrong — the break was not deleted.", "error");
    } finally {
      setSavingBreakId(null);
    }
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
  const activeEntry = useMemo(() => {
    if (activeId) return entries.find(e => e.id === activeId) ?? null;
    return clickMoveEntry;
  }, [entries, activeId, clickMoveEntry]);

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
      const map = await getEntryAvailabilityMap({
        termId,
        entryId:         entry.id,
        excludeEntryIds: [entry.id],
        teacherId:       entry.teacher_id,
        venueId:         entry.venue_id,
        sectionId:       entry.section_id,
        subjectType:     entry.subjects?.subject_type ?? "",
        sessionType:     entry.session_type ?? "",
        programCode:     entry.sections?.programs?.code ?? "",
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

  // Informational only — not a conflict, so no conflict_flag and nothing
  // turns red. A split_lec_lab subject's lecture and lab are meant to land
  // on different days; this just nudges the admin that a move put them on
  // the same one, without blocking it. A split pair always shares both
  // subject_id and section_id across exactly two rows, so checking against
  // the teacher's own already-loaded `entries` catches it without a new
  // server round trip. Shared by both of performMove's success paths below
  // (plain move and the silent auto-room-switch) so neither one misses it.
  function siblingSameDayReminder(movedEntry, day) {
    const hasSibling = entries.some((e) =>
      e.id !== movedEntry.id && e.subject_id === movedEntry.subject_id &&
      e.section_id === movedEntry.section_id && e.day_of_week === day
    );
    return hasSibling ? "Reminder: you put the same subject's section on the same day." : null;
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
            const roomSwitchReminder = siblingSameDayReminder(entry, newDay);
            const roomMsg = `Room switched: ${entry.venues?.name ?? "previous room"} → ${freeVenue.name}`;
            showToast(roomSwitchReminder ? `${roomMsg}\n${roomSwitchReminder}` : roomMsg);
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

        const reminder = siblingSameDayReminder(entry, newDay);
        if (reminder) showToast(reminder);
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
    // A break drag has no server availability preview to fetch at all —
    // see handleBreakDrop's own comment.
    const entry = active.data?.current?.entry ?? null;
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
    setAvailabilityMap(null);
    setIsLoadingAvailability(false);
    if (!entry || !over) return;

    const parts = String(over.id).split("-");
    if (parts.length < 3) return;
    const newDay = Number(parts[1]);
    const newRow = Number(parts[2]);
    const newStartTime = rowToTime(newRow, dayStartTime);
    const durMins = entry.duration_minutes ?? 30;
    const newEndTime = addMinsToTime(newStartTime, durMins);
    if (toMins(newEndTime) > toMins(dayEndTime)) return;

    if (newDay === entry.day_of_week && newStartTime === entry.start_time) return;

    await performMove(entry, newDay, newStartTime, newEndTime);
  }

  function handleDragCancel() {
    setActiveId(null);
    setOverId(null);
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

    if (newDay === clickMoveEntry.day_of_week && newStartTime === clickMoveEntry.start_time) {
      cancelClickMove();
      return;
    }

    const entry = clickMoveEntry;
    cancelClickMove();
    await performMove(entry, newDay, newStartTime, newEndTime);
  }

  const handleCellEnter = useCallback((cellId) => {
    if (clickMoveEntry || breakAddStart) setHoverCellId(cellId);
  }, [clickMoveEntry, breakAddStart]);

  const handleCellLeave = useCallback(() => {
    if (clickMoveEntry || breakAddStart) setHoverCellId(null);
  }, [clickMoveEntry, breakAddStart]);

  // ── Add-break-by-click (double-click an empty cell to start, click a
  // later cell on the same day to finish and auto-save) ───────────────────
  function handleCellDoubleClick(cellId) {
    const parts = cellId.split("-");
    if (parts.length < 3) return;
    const day = Number(parts[1]);
    const row = Number(parts[2]);

    // Double-clicking the exact cell that's already armed cancels it —
    // same toggle-off convention as a class block's own double-click arm.
    if (breakAddStart && breakAddStart.day === day && breakAddStart.row === row) {
      setBreakAddStart(null);
      setHoverCellId(null);
      return;
    }

    const win = windows.find((w) => w.day_of_week === day) ?? null;
    if (!win) {
      showToast("No availability configured for this day.", "error");
      return;
    }

    // Mutually exclusive with class click-to-move, same as native drag vs.
    // click-to-move already are.
    if (clickMoveEntry) cancelClickMove();
    setBreakAddStart({ day, row, window: win });
    // Seed the hover to the cell just double-clicked (not null) so the
    // green preview shows immediately on arm, instead of staying blank
    // until the mouse physically moves to trigger a fresh mouseEnter.
    setHoverCellId(cellId);
  }

  async function handleBreakAddEndClick(cellId) {
    if (!breakAddStart) return;
    const parts = cellId.split("-");
    if (parts.length < 3) return;
    const day = Number(parts[1]);
    const row = Number(parts[2]);
    const win = breakAddStart.window;

    // Un-arm immediately regardless of outcome — this is a single
    // deliberate action, not a mode that stays open for a second add.
    setBreakAddStart(null);
    setHoverCellId(null);

    if (day !== breakAddStart.day) {
      showToast("Break end must be on the same day.", "error");
      return;
    }
    if (row < breakAddStart.row) {
      showToast("End time can't be before the start time.", "error");
      return;
    }

    // Inclusive — the clicked cell is the LAST 30-min slot in the break, so
    // the real end time is one slot past it. Clicking the same cell twice
    // (once to arm, once to end) makes a single 30-min break; see
    // breakAddPreview's matching comment for why this has to be inclusive.
    const newStartTime = rowToTime(breakAddStart.row, dayStartTime);
    const newEndTime    = rowToTime(row + 1, dayStartTime);

    // Deliberately NOT checked against win.start_time/win.end_time here —
    // by request, this flow lets the admin mark a break outside the
    // teacher's own configured availability hours (e.g. a before-shift
    // errand). A real scheduled class is still a hard block below, and
    // skipWindowBoundsCheck carries the same exemption through to the
    // server save so it can't bounce off the same rule there.
    const hasClassConflict = entries.some((e) =>
      e.day_of_week === day && toMins(newStartTime) < toMins(e.end_time) && toMins(e.start_time) < toMins(newEndTime)
    );
    if (hasClassConflict) {
      showToast("Teacher already has a class at this time.", "error");
      return;
    }

    setAddingBreak({ day, row: breakAddStart.row, rowSpan: row - breakAddStart.row + 1 });
    try {
      const result = await createAvailabilityBreakAction({
        availability_id: win.id,
        start_time: newStartTime,
        end_time: newEndTime,
        skipWindowBoundsCheck: true,
      });
      if (result.success) {
        onBreakMoved?.();
      } else {
        showToast(result.message || "Failed to add break.", "error");
      }
    } catch {
      showToast("Something went wrong — the break was not added.", "error");
    } finally {
      setAddingBreak(null);
    }
  }

  // ── Cursor tracking (for tooltip position) ──────────────────────────────
  useEffect(() => {
    if (!activeId && !clickMoveEntry && !breakAddStart) return;
    function onMove(e) { setCursorPos({ x: e.clientX, y: e.clientY }); }
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [activeId, clickMoveEntry, breakAddStart]);

  // Latest-value refs for the permanent Escape handler right below — kept
  // in sync on every render (a standard "ref mirrors the latest value for
  // use inside an event callback" pattern; safe to write during render
  // since nothing reads it back for THIS render's own output).
  const clickMoveEntryRef = useRef(clickMoveEntry);
  clickMoveEntryRef.current = clickMoveEntry;
  const breakAddStartRef = useRef(breakAddStart);
  breakAddStartRef.current = breakAddStart;

  // ── Escape cancels click-move or an armed break-add. Registered on the
  // CAPTURE phase — not bubble — because ViewScheduleModal.jsx has its own
  // permanent "Escape closes the modal" listener on `document`, and that
  // listener is registered the moment the modal first renders (it stays
  // mounted at the ManagePanel level, only toggling what it draws), which
  // is long before this table ever exists in the DOM at all. So the modal's
  // bubble-phase listener is always registered first in plain chronological
  // terms — registration-order tricks can't win here. Capture sidesteps
  // that entirely: capture always runs before bubble for a single dispatch,
  // regardless of which listener was attached first, so this still gets
  // first look at every Escape press. stopPropagation (called only when
  // something was actually armed) halts the event before it ever reaches
  // document's bubble phase, where the modal's own handler lives — a plain
  // Escape with nothing armed is left alone and still closes the modal.
  useEffect(() => {
    function handler(e) {
      if (e.key !== "Escape") return;
      if (clickMoveEntryRef.current) {
        e.stopPropagation();
        cancelClickMove();
      } else if (breakAddStartRef.current) {
        e.stopPropagation();
        setBreakAddStart(null);
        setHoverCellId(null);
      }
    }
    document.addEventListener("keydown", handler, { capture: true });
    return () => document.removeEventListener("keydown", handler, { capture: true });
  }, []);

  // ── Right-click cancels any active mode — a context menu here means
  // "cancel," not "show me a menu." Right-clicking doesn't release the left
  // mouse button, so a native drag keeps running underneath until that
  // happens — resetting activeId here immediately hides the ghost and
  // everything else that derives from it, and handleDragEnd's own `!entry`
  // guard then naturally no-ops whenever dnd-kit's real onDragEnd eventually
  // fires.
  useEffect(() => {
    if (!clickMoveEntry && !activeId && !breakAddStart) return;
    function handler(e) {
      e.preventDefault();
      if (clickMoveEntry) cancelClickMove();
      else if (breakAddStart) { setBreakAddStart(null); setHoverCellId(null); }
      else handleDragCancel();
    }
    window.addEventListener("contextmenu", handler);
    return () => window.removeEventListener("contextmenu", handler);
  }, [clickMoveEntry, activeId, breakAddStart]);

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
    if (active) {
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
    }

    // An armed break-add has no duration yet — glow from its fixed start
    // row through wherever the mouse currently is, inclusive (or just the
    // start row alone until the mouse moves after arming) — same inclusive
    // convention as breakAddPreview, so the ruler glow and the ghost always
    // agree on which row the cursor is actually over.
    if (breakAddStart) {
      let endRow = breakAddStart.row + 1;
      if (effectiveOverId) {
        const parts = effectiveOverId.split("-");
        if (parts.length >= 3) {
          const overDay = Number(parts[1]);
          const overRow = Number(parts[2]);
          if (overDay === breakAddStart.day && overRow >= breakAddStart.row) endRow = overRow + 1;
        }
      }
      for (let r = breakAddStart.row; r < endRow; r++) set.add(r);
    }
    return set;
  }, [activeEntry, activeDraggedBreak, breakAddStart, effectiveOverId, dayEndTime, dayStartTime]);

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

  // Add-break-by-click's own landing preview, drawn while a start cell is
  // armed and the mouse is over a candidate end cell — same shape as
  // breakHoverPreview above (gridRow/gridColumn/bg/border/timeRange/valid/
  // reason) so both share the one ghost+tooltip render below. Unlike a
  // drag, there's no fixed duration yet: the span grows from the armed
  // start row out to wherever the mouse currently is. Deliberately does NOT
  // check breakAddStart.window's own bounds (see handleBreakAddEndClick's
  // matching comment) — only a real class on the calendar blocks this.
  const breakAddPreview = useMemo(() => {
    if (!breakAddStart || !effectiveOverId) return null;
    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return null;
    const overDay = Number(parts[1]);
    const overRow = Number(parts[2]);
    if (overDay !== breakAddStart.day || overRow > lastRow) return null;

    let valid = true, reason = "", rowSpan = 1, timeRange;

    if (overRow < breakAddStart.row) {
      valid = false;
      reason = "End time can't be before the start time";
      timeRange = fmt12(rowToTime(breakAddStart.row, dayStartTime));
    } else {
      // Inclusive — the hovered row is the LAST slot the break would cover,
      // not a boundary one cell past it. Keeping it inclusive is what makes
      // the highlighted span always reach exactly the cell under the mouse,
      // instead of stopping one cell short of the cursor.
      rowSpan = overRow - breakAddStart.row + 1;
      const newStartTime = rowToTime(breakAddStart.row, dayStartTime);
      const newEndTime   = rowToTime(overRow + 1, dayStartTime);
      timeRange = `${fmt12(newStartTime)} – ${fmt12(newEndTime)}`;
      const hasClassConflict = entries.some((e) =>
        e.day_of_week === overDay && toMins(newStartTime) < toMins(e.end_time) && toMins(e.start_time) < toMins(newEndTime)
      );
      if (hasClassConflict) { valid = false; reason = "Teacher already has a class at this time"; }
    }

    const { bgRgb, borderRgb } = effectiveColorRgb(valid ? "free" : "blocked", customColors);
    return {
      gridRow:   `${breakAddStart.row} / span ${rowSpan}`,
      gridColumn: breakAddStart.day + 1,
      bg:        `rgba(${bgRgb}, 0.55)`,
      border:    `rgb(${borderRgb})`,
      timeRange,
      valid,
      reason,
    };
  }, [breakAddStart, effectiveOverId, entries, customColors, dayStartTime, lastRow]);

  // One break being moved by drag and one break being newly drawn by
  // click-to-add can never both be active at once, so the two previews
  // share a single ghost + tooltip render below instead of duplicating it.
  const activeBreakPreview = breakHoverPreview ?? breakAddPreview;

  const gridContent = (
    <div className={styles.grid} style={{ gridTemplateRows: `30px 30px repeat(${TIME_SLOTS.length}, 25px)` }}>

          <div className={styles.timeCorner} style={{ gridRow: "1 / span 2", gridColumn: 1 }}>
            <span className={styles.timeCornerLabel}>Time</span>
          </div>
          <div className={styles.daySuper} style={{ gridRow: 1, gridColumn: "2 / span 6" }}>
            Day
          </div>

          {DAYS.map((day) => (
            <div key={day.value} className={styles.dayHeader} style={{ gridColumn: day.col, gridRow: 2 }}>
              {day.label}
            </div>
          ))}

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
                      clickMoveActive={isClickMoveActive || Boolean(breakAddStart)}
                      onClickDrop={isClickMoveActive ? handleClickDrop : breakAddStart ? handleBreakAddEndClick : null}
                      onDoubleClick={handleCellDoubleClick}
                      onCellEnter={isClickMoveActive || breakAddStart ? handleCellEnter : null}
                      onCellLeave={isClickMoveActive || breakAddStart ? handleCellLeave : null}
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
                    ScheduleBlock — shown while this exact block's move is
                    mid-save (see performMove above). */}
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
                onDeleteClick={handleDeleteBreak}
              />
            );
          })}

          {/* A break being created has no row in `breaks` yet to render as
              a real BreakDraggableBlock — this stands in at the same grid
              position from the moment the end click is accepted until the
              server call resolves, so there's no dead gap after the preview
              ghost disappears and before the real block (or an error toast)
              shows up. Same slate saving-bar treatment as an existing
              break's own isSaving state, for visual consistency. */}
          {editable && addingBreak && (
            <div
              className={styles.breakBlock}
              style={{
                gridRow:    `${addingBreak.row} / span ${addingBreak.rowSpan}`,
                gridColumn: addingBreak.day + 1,
                position:   "relative",
                opacity:    0.7,
              }}
            >
              <span className={styles.breakBlockLabel}>Saving…</span>
              <span
                className={styles.blockSavingBar}
                style={{ backgroundColor: lightenHexColor("#64748b", 0.75) }}
                aria-hidden="true"
              >
                <span
                  className={styles.blockSavingBarFill}
                  style={{ backgroundColor: lightenHexColor("#64748b", 0.3) }}
                />
              </span>
            </div>
          )}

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

          {editable && activeBreakPreview && (
            <div
              className={styles.hoverGhost}
              style={{
                gridRow:         activeBreakPreview.gridRow,
                gridColumn:      activeBreakPreview.gridColumn,
                backgroundColor: activeBreakPreview.bg,
                borderColor:     activeBreakPreview.border,
                pointerEvents:   "none",
              }}
            />
          )}

    </div>
  );

  return (
    <div className={styles.tableWrap} style={colorCssVars}>
      <DndContext
        sensors={sensors}
        onDragStart={editable ? handleDragStart : undefined}
        onDragOver={editable ? handleDragOver : undefined}
        onDragEnd={editable ? handleDragEnd : undefined}
        onDragCancel={editable ? handleDragCancel : undefined}
      >
        {gridContent}

        {editable && (
          <DragOverlay dropAnimation={null}>
            {activeDraggedBreak
              ? <BreakDragGhost brk={activeDraggedBreak} />
              : (activeId && activeEntry
                  ? <DragGhost entry={activeEntry} sectionCode={activeEntry.sections?.section_code ?? "—"} />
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

      {editable && activeBreakPreview && cursorPos.x > 0 && (
        <div
          className={`${styles.dragTooltip} ${activeBreakPreview.valid ? styles.dragTooltipAvailable : styles.dragTooltipBlocked}`}
          style={{ left: cursorPos.x + 16, top: Math.max(8, cursorPos.y - 62), position: "fixed" }}
        >
          <span className={`${styles.dragTooltipIcon} ${activeBreakPreview.valid ? styles.dragTooltipIconAvail : styles.dragTooltipIconBlocked}`}>
            {activeBreakPreview.valid ? "✓" : "✕"}
          </span>
          <div className={styles.dragTooltipBody}>
            <span className={styles.dragTooltipMain}>{activeBreakPreview.timeRange}</span>
            {!activeBreakPreview.valid && <span className={styles.dragTooltipSub}>{activeBreakPreview.reason}</span>}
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

      {editable && breakAddStart && (
        <div className={styles.clickMoveBanner}>
          <span className={styles.clickMoveBannerDot} />
          Click the end time to add a break&nbsp;
          <span className={styles.clickMoveBannerKey}>Esc</span>
          &nbsp;or right-click to cancel
        </div>
      )}

      {editable && toast && (
        <div className={`${styles.viewScheduleToast} ${toast.type === "error" ? styles.viewScheduleToastError : ""}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
