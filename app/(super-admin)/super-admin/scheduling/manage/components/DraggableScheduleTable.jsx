"use client";
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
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
import ScheduleBlock, { colorForSubject, formatTeacherShortName } from "./ScheduleBlock";
import ManualSubjectPool from "./ManualSubjectPool";
import { buildTimeSlots, rowToTime, timeToGridRow, getRowCount, GRID_ROW_START, buildHourLabel } from "../../../../../../lib/timeGrid.js";

export const UNSCHEDULE_POOL_ID = "unschedule-pool";

// Subjects whose schedule can be pulled into the pool and rearranged.
// lecture_only genuinely has 2 valid shapes (single_day/split), lecture_lab,
// pe, and ojt each have exactly one fixed (program-determined) shape — no
// toggle for those, just unschedule/reschedule as-is. ojt in particular can
// be 1 session (most programs, 6h) or 3 separate-day sessions (BSHM, 3h
// each) — both handled generically since parts are already derived from
// however many real sibling entries exist, not a hardcoded count.
export const POOL_ELIGIBLE_SUBJECT_TYPES = new Set(["lecture_only", "lecture_lab", "pe", "ojt"]);

// ── Grid constants ────────────────────────────────────────────────────────────
// GRID_ROW_START, rowToTime, timeToGridRow, and the TIME_SLOTS builder
// (buildTimeSlots) now come from lib/timeGrid.js, shared with the report
// pages, and parameterized by dayEndTime (the admin-configurable grid end
// time — see lib/schedulingHours.js) instead of each file hardcoding its
// own copy of "7:00 start, 21 rows, ends 17:30."
const GRID_ROW_PX = 25;
const GRID_COL_PX = 114;

// Mirrors lib/schedulingHours.js's MAX_DAY_END_TIME/MIN_GENERATION_GAP_MINUTES
// — duplicated here the same way Setup's GenerationWindowControl.jsx
// duplicates its own constants, since this is a plain client component with
// no DB access of its own. The floor for the "Day ends at" dropdown isn't a
// bare constant — see dayEndFloor's own comment below, where it's computed.
const MAX_DAY_END_TIME = "20:30";
const MIN_GENERATION_GAP_MINUTES = 630; // 10h30m

const DAYS = [
  { label: "Monday",    col: 2, value: 1 },
  { label: "Tuesday",   col: 3, value: 2 },
  { label: "Wednesday", col: 4, value: 3 },
  { label: "Thursday",  col: 5, value: 4 },
  { label: "Friday",    col: 6, value: 5 },
  { label: "Saturday",  col: 7, value: 6 },
];

// ── Resting background color visibility ────────────────────────────────────
// Toggling a color off makes bgAvailMap skip painting any row whose own
// real candidate has that color — that row just goes blank, nothing else
// is shown in its place (see bgAvailMap's own comment for why it was built
// this strict: an earlier, more "helpful" version let a different row's
// status bleed in as a substitute, which could show a conflict color on a
// row that would genuinely succeed if dropped, or vice versa). This only
// affects the IDLE grid (not hovered, not loading) — hover and the Drop
// Guide legend are untouched, hover has never been found wrong, this
// control only exists for the resting preview. Order matches the Drop
// Guide legend below exactly, so the toggle box and the legend always read
// as the same 5 things.
const COLOR_TOGGLE_DEFS = [
  { key: "free",            label: "Free slot",             bg: "rgba(21,128,61,0.55)",  border: "#16a34a" },
  { key: "venueConflict",   label: "Room auto-switch",       bg: "rgba(217,119,6,0.55)",  border: "#d97706" },
  { key: "teacherRoomOk",   label: "Teacher busy, room OK",  bg: "rgba(139,92,246,0.55)", border: "#8b5cf6" },
  { key: "roomUnavailable", label: "No room available",      bg: "rgba(8,145,178,0.55)",  border: "#0891b2" },
  { key: "blocked",         label: "Blocked",                bg: "rgba(220,38,38,0.55)",  border: "#dc2626" },
];
const DEFAULT_COLOR_VISIBILITY = Object.fromEntries(COLOR_TOGGLE_DEFS.map((d) => [d.key, true]));
const COLOR_VISIBILITY_STORAGE_KEY = "gradus-manage-color-visibility-v1";

function loadColorVisibility() {
  if (typeof window === "undefined") return DEFAULT_COLOR_VISIBILITY;
  try {
    const raw = window.localStorage.getItem(COLOR_VISIBILITY_STORAGE_KEY);
    if (!raw) return DEFAULT_COLOR_VISIBILITY;
    return { ...DEFAULT_COLOR_VISIBILITY, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_COLOR_VISIBILITY;
  }
}

// ── Custom color values (right-click a swatch to recolor it) ───────────────
// Every place a status's color shows up — the toggle swatch, the resting
// grid fill, the hover highlight while dragging, and the Drop Guide legend
// — is driven from the SAME rgb triplet, via the --status-KEY-bg-rgb /
// --status-KEY-border-rgb custom properties set on both DOM roots this
// component renders into (the main tree AND the portal, since a plain
// inline style only cascades to actual descendants — see where these are
// applied below). Defaults below are the exact rgb components the five
// colors already used, hardcoded, throughout page.module.css — matching
// them exactly means an admin who's never customized anything sees pixel-
// identical output to before this feature existed. "free" (green) is the
// one color whose default fill and border were already two distinct
// shades (a deliberate two-tone); picking a custom color collapses that
// back to one shade for both, the native color picker only returns one.
const DEFAULT_COLOR_RGB = {
  free:            { bgRgb: "21,128,61",  borderRgb: "22,163,74" },
  venueConflict:   { bgRgb: "217,119,6",  borderRgb: "217,119,6" },
  teacherRoomOk:   { bgRgb: "139,92,246", borderRgb: "139,92,246" },
  roomUnavailable: { bgRgb: "8,145,178",  borderRgb: "8,145,178" },
  blocked:         { bgRgb: "220,38,38",  borderRgb: "220,38,38" },
};
// The solid hex a swatch's border already renders as by default — also
// what a right-click color picker opens pre-set to, so it starts on the
// color actually on screen rather than some arbitrary neutral.
const DEFAULT_COLOR_HEX = {
  free: "#16a34a", venueConflict: "#d97706", teacherRoomOk: "#8b5cf6", roomUnavailable: "#0891b2", blocked: "#dc2626",
};
const COLOR_VALUES_STORAGE_KEY = "gradus-manage-color-values-v1";

function loadCustomColors() {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(COLOR_VALUES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    // Defend against a stale key no longer in DEFAULT_COLOR_HEX (a status
    // that no longer exists) rather than carrying dead entries forward.
    return Object.fromEntries(Object.entries(parsed).filter(([k]) => k in DEFAULT_COLOR_HEX));
  } catch {
    return {};
  }
}

function hexToRgbTriplet(hex) {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  if (!m) return null;
  return `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}`;
}

// Effective rgb triplets for one status — the custom pick (same shade for
// both roles) if set, otherwise the exact original two-role default.
function effectiveColorRgb(key, customColors) {
  const customHex = customColors[key];
  const customRgb = customHex ? hexToRgbTriplet(customHex) : null;
  if (customRgb) return { bgRgb: customRgb, borderRgb: customRgb };
  return DEFAULT_COLOR_RGB[key] ?? { bgRgb: "0,0,0", borderRgb: "0,0,0" };
}

// Same bucketing the idle-cell render branch already uses to pick a CSS
// class from bgStatus (see the bgStatus === … chain below) — kept as one
// shared function so the toggle box and the actual paint logic can never
// drift out of sync with each other.
function colorKeyForBgStatus(status) {
  if (status === "available")      return "free";
  if (status === "venue-conflict") return "venueConflict";
  if (status === "conflict-teacher-roomok" || status === "conflict-teacher-unavail-roomok" || status === "overflow")
    return "teacherRoomOk";
  if (status === "conflict-room")  return "roomUnavailable";
  if (status === "conflict" || status?.startsWith("conflict-")) return "blocked";
  return null;
}

// Drop Guide legend swatch style — reads the same --status-KEY-*-rgb custom
// properties colorCssVars sets on an ancestor (see its own comment), so a
// custom color picked via right-click reaches the legend automatically with
// no extra plumbing. Pure CSS var() lookups, no customColors dependency
// needed here at all.
function legendSwatchStyle(key) {
  return {
    background: `rgba(var(--status-${key}-bg-rgb), 0.55)`,
    border: `2px solid rgb(var(--status-${key}-border-rgb))`,
  };
}

// ── Resting grid display mode ───────────────────────────────────────────────
// "per-row" (default): bgAvailMap's single native pass — every row shows
// only its own real candidate, exact, always matching hover. "per-subject":
// adds a second pass that spans EVERY color across the dragged subject's
// full duration footprint (not just its own starting row), matching how
// the grid looked before this file ever filtered anything — easier to read
// as solid blocks, at the cost of a block occasionally covering a row whose
// own real answer differs (hover always still tells the truth for that
// exact row; a real drop is always independently re-checked at save time
// regardless of what any preview shows, so this can never cause a bad
// placement, only a misleading shape). Persisted the same way as
// COLOR_VISIBILITY_STORAGE_KEY, a personal display preference.
const ROW_DISPLAY_MODE_STORAGE_KEY = "gradus-manage-row-display-mode-v1";

function loadRowDisplayMode() {
  if (typeof window === "undefined") return "per-row";
  try {
    return window.localStorage.getItem(ROW_DISPLAY_MODE_STORAGE_KEY) === "per-subject" ? "per-subject" : "per-row";
  } catch {
    return "per-row";
  }
}

// ── Time helpers ──────────────────────────────────────────────────────────────
function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function addMinsToTime(timeStr, mins) {
  const total = toMins(timeStr) + mins;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function timesOverlap(s1, e1, s2, e2) {
  return toMins(s1) < toMins(e2) && toMins(s2) < toMins(e1);
}

// Every half-hour mark in [minTime, maxTime], inclusive — same helper
// Setup's GenerationWindowControl.jsx already uses for its own dropdowns.
function marksBetween(minTime, maxTime) {
  const marks = [];
  for (let m = toMins(minTime); m <= toMins(maxTime); m += 30) {
    marks.push(addMinsToTime(minTime, m - toMins(minTime)));
  }
  return marks;
}

function fmt12(t) {
  const [h, m] = t.split(":").map(Number);
  const h12 = h % 12 || 12;
  const ampm = h < 12 ? "AM" : "PM";
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

// ── DropCell ──────────────────────────────────────────────────────────────────
function DropCell({ id, baseClass, extraClass, style, onClickDrop, onCellEnter, onCellLeave, clickMoveActive }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${baseClass}${extraClass ? ` ${extraClass}` : ""}`}
      style={{
        ...style,
        cursor: clickMoveActive ? "crosshair" : undefined,
      }}
      onClick={onClickDrop ? () => onClickDrop(id) : undefined}
      onMouseEnter={onCellEnter ? () => onCellEnter(id) : undefined}
      onMouseLeave={onCellLeave ?? undefined}
    />
  );
}

// ── DraggableBlock ────────────────────────────────────────────────────────────
function DraggableBlock({ entry, gridRow, gridColumn, isDragging, isPending, isSaving, isLocked, isClickSelected, disableDrag, onVenueEdit, onViewSchedule, onClickMove }) {
  const { setNodeRef, attributes, listeners } = useDraggable({
    id:       entry.id,
    // Click-move already captured a block via double-click — a second,
    // overlapping native (press-and-hold) drag starting on top of that
    // state is exactly the combination that let a block vanish instead of
    // landing in either place (see handleDragStart's own clickMoveEntry
    // clear). The two modes are mutually exclusive now: nothing can be
    // natively dragged while any block is still click-move armed, so they
    // can never be half-active at the same time.
    disabled: isLocked || disableDrag,
    data:     { entry },
  });

  function handleDoubleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (isLocked || !onClickMove) return;
    onClickMove(entry);
  }

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onDoubleClick={handleDoubleClick}
      className={isClickSelected ? styles.blockClickSelectedWrapper : undefined}
      style={{
        gridRow,
        gridColumn,
        position:    "relative",
        zIndex:      isDragging ? 1 : isClickSelected ? 4 : 2,
        opacity:     isDragging ? 0.25 : 1,
        transition:  "opacity 150ms ease",
        touchAction: "none",
        cursor:      isLocked ? "default" : "grab",
        display:     "flex",
      }}
    >
      <ScheduleBlock
        entry={entry}
        style={{ flex: 1, alignSelf: "stretch" }}
        isPending={isPending}
        isSaving={isSaving}
        isLocked={isLocked}
        onVenueEdit={onVenueEdit}
        onViewSchedule={onViewSchedule}
      />
    </div>
  );
}

// ── Drag ghost overlay (follows cursor during native drag) ────────────────────
function DragGhost({ entry }) {
  const color   = colorForSubject(entry.subjects);
  const rowSpan = Math.max(1, Math.round((entry.duration_minutes ?? 30) / 30));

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
      <span className={styles.blockCode}    style={{ color: color.text }}>
        {entry.subjects?.subject_code ?? "—"}
      </span>
      <span className={styles.blockTeacher} style={{ color: color.text, opacity: 0.85 }}>
        {formatTeacherShortName(entry.teachers) ?? "TBA"}
      </span>
      <span className={styles.blockVenue}   style={{ color: color.text, opacity: 0.75 }}>
        {entry.venues?.name ?? "TBA"}
      </span>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DraggableScheduleTable({
  entries,
  pendingChanges,
  savingEntryIds,    // Set<string> | undefined — entry ids currently mid-autoSaveChange
  onDrop,
  onVenueEdit,
  onViewSchedule,    // (entry, rect) => void — open the view-teacher/room-schedule popover
  availabilityMap,   // { slots: { "day-startRow": { status, currentVenueFree } }, preciseFacts: { "day-startRow": { teacherBlocked, sectionBusy } } } | null
  isDragAvailabilityLoading, // boolean — true while availabilityMap's fetch is still in flight for the active drag
  onDragStarted,     // (entry) => void
  onDragEnded,       // () => void
  onDropRejectedWhileLoading, // () => void — a drop/click-place was attempted before availabilityMap finished loading
  pooledSubjects,    // [{ poolItemId, subject, pattern, parts: [...] }]
  onDropToPool,      // (entry) => void — native drag ended on the pool zone
  onInvalidPoolDrop, // () => void — wrong subject type dropped on the pool zone
  onTogglePoolPattern, // (poolItemId) => void
  onPlacePoolPart,   // ({ part, newDayOfWeek, newStartTime, newEndTime }) => void
  onOpenTeacherPicker, // (item, rect) => void — open the teacher picker for a from-scratch gap card
  onUnclaimGapSubject, // (poolItemId) => void — undo a still-unplaced claim
  onViewTeacherSchedule, // (item) => void — open the read-only teacher schedule modal for a pooled item
  dayEndTime,        // "HH:MM" — LIVE policy end time (lib/schedulingHours.js). Every drag/drop/resize overflow
                     // check in this component uses this raw value, unchanged, since a brand-new placement
                     // should respect the CURRENT config. There's no symmetric start-side policy check — only
                     // an end/overflow guard has ever existed here — so no raw dayStartTime prop is needed.
  // Display-only bounds — the real window to render the grid in and to
  // position EXISTING entries within (see getTermScheduleDisplayBounds's
  // own comment: reconstructed from the whole term's actual data, not the
  // live config and not this section's own narrower range). Named
  // "effective" to match every existing internal usage below.
  displayDayStartTime: effectiveDayStartTime = "07:00",
  displayDayEndTime: effectiveDayEndTime = "17:30",
  // updateDayEndTime (lib/schedulingHours.js) can never shrink dayEndTime
  // below this — the DB enforces day_end_time >= generation_end_time
  // regardless of what the dropdown offers. Only used as a safety clamp on
  // dayEndFloor below (see its own comment) now that the dropdown's real
  // floor tracks the displayed grid's start time instead.
  generationEndTime = "17:30",
  // Live generation_start_time — informational only, NOT used in any grid
  // math or in dayEndFloor (effectiveDayStartTime is what both of those
  // use). Setup can change this without regenerating, so it can disagree
  // with what the grid is actually showing (reconstructed from the last
  // real run) — the one thing this prop exists for is to surface that
  // disagreement in the "Day ends at" hint below.
  generationStartTime = "07:00",
  isAdjustingDayEnd, // boolean — true while a dropdown-pick request is in flight
  onSetDayEndTime, // (newEndTime) => void
  gridHourlyView, // boolean — "By hour" ruler display is active (purely visual, see lib/timeGrid.js's buildHourLabel)
  isAdjustingGridView, // boolean — true while a grid-view toggle request is in flight
  onSetGridHourlyView, // (value) => void
  onUnscheduleAll,     // () => void — move every eligible subject on screen back to the Unscheduled pool
  isUnschedulingAll,   // boolean — true while that bulk save is in flight
  unscheduleAllEligibleCount, // number — how many subjects would actually move
  unscheduleAllSkippedCount,  // number — published/locked entries that won't move
  sectionCode,         // "BSIT 1-A" — named in the confirm text so it's unambiguous which section is affected
}) {
  // ── State ─────────────────────────────────────────────────────────────────
  const [activeId,        setActiveId]        = useState(null);  // dnd-kit drag id
  const [overId,          setOverId]          = useState(null);  // dnd-kit hovered cell
  const [clickMoveEntry,  setClickMoveEntry]  = useState(null);  // click-to-move selected entry
  const [hoverCellId,     setHoverCellId]     = useState(null);  // cell hovered during click-move
  const [cursorPos,       setCursorPos]       = useState({ x: 0, y: 0 });
  // A pool part being natively dragged has no row in `entries` yet (it's
  // never been placed), so activeEntry below can't look it up by id the way
  // it does for a real grid block — this is that payload, captured once at
  // drag-start from the draggable's own data (see PoolPart in
  // ManualSubjectPool.jsx).
  const [activeDragPart,  setActiveDragPart]  = useState(null);

  // "Unschedule All" confirmation modal — local UI state only, the actual
  // move happens in onUnscheduleAll (ManagePanel.jsx) once confirmed. Used
  // to be an inline arm-then-auto-expire row swap in the toolbar itself;
  // replaced with a real modal (same shell as ManagePanel.jsx's Delete
  // Schedules modal) so it doesn't resize the toolbar and doesn't need a
  // timeout — a modal just stays open until the admin explicitly acts.
  const [unscheduleAllConfirmOpen, setUnscheduleAllConfirmOpen] = useState(false);

  // Resting background color visibility toggles — a personal display
  // preference, not schedule data, so it's kept in localStorage rather than
  // the DB and intentionally NOT scoped to section/term/sectionCode (unlike
  // unscheduleAllConfirmOpen just above) — an admin's choice to hide a color
  // should stick no matter which section they're looking at.
  const [visibleColors, setVisibleColors] = useState(loadColorVisibility);
  useEffect(() => {
    try { window.localStorage.setItem(COLOR_VISIBILITY_STORAGE_KEY, JSON.stringify(visibleColors)); } catch { /* ignore */ }
  }, [visibleColors]);
  const toggleColorVisibility = useCallback((key) => {
    setVisibleColors((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Custom color values — right-click a swatch to recolor it, same
  // persistence pattern as visibleColors above. One real <input
  // type="color"> per status (colorPickerRefs, keyed by color key) rather
  // than a single shared input re-targeted on every right-click — a
  // native color picker popup is effectively modal, and re-pointing one
  // shared input at a new key while the browser is still in the middle of
  // dismissing the PREVIOUS popup proved unreliable (right-clicking a
  // second swatch while the first one's picker was still up silently did
  // nothing, needing an unrelated click elsewhere first to "reset" it).
  // Five independent inputs don't have that hand-off at all — each one's
  // open/close lifecycle is its own.
  const [customColors, setCustomColors] = useState(loadCustomColors);
  useEffect(() => {
    try { window.localStorage.setItem(COLOR_VALUES_STORAGE_KEY, JSON.stringify(customColors)); } catch { /* ignore */ }
  }, [customColors]);
  const colorPickerRefs = useRef({});
  const openColorPicker = useCallback((key) => {
    const input = colorPickerRefs.current[key];
    if (!input) return;
    input.value = customColors[key] ?? DEFAULT_COLOR_HEX[key] ?? "#000000";
    input.click();
  }, [customColors]);
  const handleColorPickerChange = useCallback((key, e) => {
    setCustomColors((prev) => ({ ...prev, [key]: e.target.value }));
  }, []);
  // One combined reset for all 5 colors — a per-swatch reset icon used to
  // sit on each customized swatch individually; replaced with a single
  // button after the swatches instead, so resetting is one click regardless
  // of how many colors were changed.
  const resetAllCustomColors = useCallback(() => setCustomColors({}), []);

  // CSS custom properties for every status's effective color, applied on
  // BOTH DOM roots this component renders into (see the two style={colorCssVars}
  // usages below) — a plain inline style only cascades to real descendants,
  // and the Drop Guide legend/tooltip render through a separate createPortal
  // tree, so the main grid root alone wouldn't reach it. page.module.css's
  // .bgAvailFree/.dropZoneValid/etc. and the legend's own swatch style all
  // read these instead of a hardcoded rgb triplet now.
  const colorCssVars = useMemo(() => {
    const vars = {};
    for (const key of Object.keys(DEFAULT_COLOR_RGB)) {
      const { bgRgb, borderRgb } = effectiveColorRgb(key, customColors);
      vars[`--status-${key}-bg-rgb`]     = bgRgb;
      vars[`--status-${key}-border-rgb`] = borderRgb;
    }
    return vars;
  }, [customColors]);

  // Resting grid display mode — same persistence pattern as visibleColors
  // above, see ROW_DISPLAY_MODE_STORAGE_KEY's own comment for what each
  // mode actually does.
  const [rowDisplayMode, setRowDisplayMode] = useState(loadRowDisplayMode);
  useEffect(() => {
    try { window.localStorage.setItem(ROW_DISPLAY_MODE_STORAGE_KEY, rowDisplayMode); } catch { /* ignore */ }
  }, [rowDisplayMode]);

  const TIME_SLOTS   = useMemo(() => buildTimeSlots(effectiveDayEndTime, effectiveDayStartTime), [effectiveDayEndTime, effectiveDayStartTime]);
  const lastRow       = GRID_ROW_START + getRowCount(effectiveDayEndTime, effectiveDayStartTime) - 1;

  // "Day ends at" dropdown floor — tracks the TIME TABLE'S own start time
  // (effectiveDayStartTime, the real start shown in the grid above) rather
  // than Setup's live generationEndTime alone: start 6:00 AM -> floor 4:30
  // PM, start 7:00 AM -> floor 5:30 PM (always start + 10h30m), matching
  // what's actually on screen instead of whatever Setup currently says.
  // Still clamped up to generationEndTime so a value this dropdown offers
  // can never violate the DB's own day_end_time >= generation_end_time
  // constraint — only matters when Setup's live window has drifted higher
  // than what's displayed (the same drift dayEndDriftNotice warns about
  // below); in the common case the two agree and this is a no-op.
  const displayBasedDayEndFloor = addMinsToTime(effectiveDayStartTime, MIN_GENERATION_GAP_MINUTES);
  const dayEndFloor = toMins(displayBasedDayEndFloor) > toMins(generationEndTime)
    ? displayBasedDayEndFloor
    : generationEndTime;
  // Two 30px header rows + one 25px row per data row, +2px border, plus the
  // day-end-time control stacked below the grid (its own ~46px — 8+8
  // padding, 1+1 border, 28px button row — plus .tableColumn's 10px gap)
  // — kept in sync with page.module.css. The pool tray's max-height is
  // capped to this same value so it stretches to match the WHOLE table
  // column (grid + control), not just the grid alone, instead of either
  // leaving dead space or overflowing it (see the comment on .poolTray in
  // page.module.css).
  const DAY_END_CONTROL_PLUS_GAP_PX = 56;
  const tableColumnHeightPx = 30 + 30 + TIME_SLOTS.length * GRID_ROW_PX + 2 + DAY_END_CONTROL_PLUS_GAP_PX;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  // The "active" entry — either being dragged OR held in click-move mode.
  // A dragged pool part isn't in `entries` (never placed), so it falls back
  // to the payload captured at drag-start.
  const activeEntry = useMemo(() => {
    if (activeId) {
      const found = entries.find(e => e.id === activeId);
      if (found) return found;
      if (activeDragPart?.id === activeId) return activeDragPart;
      return null;
    }
    if (clickMoveEntry) return clickMoveEntry;
    return null;
  }, [entries, activeId, clickMoveEntry, activeDragPart]);

  const pendingIds = useMemo(
    () => new Set(pendingChanges.map(p => p.entryId)),
    [pendingChanges]
  );

  // The "effective" hovered cell — from dnd-kit during drag, or manual during click-move
  const effectiveOverId = overId ?? hoverCellId;

  // ── Cursor tracking (for tooltip position) ────────────────────────────────
  useEffect(() => {
    if (!activeId && !clickMoveEntry) return;
    function onMove(e) {
      setCursorPos({ x: e.clientX, y: e.clientY });
    }
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => window.removeEventListener("mousemove", onMove);
  }, [activeId, clickMoveEntry]);

  // ── Escape key cancels click-move ─────────────────────────────────────────
  useEffect(() => {
    if (!clickMoveEntry) return;
    function handler(e) {
      if (e.key === "Escape") cancelClickMove();
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [clickMoveEntry]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── "Unschedule All" confirmation modal lifecycle ─────────────────────────
  // Switching sections always closes it — a confirm open for one section's
  // count/code can never be fired against a different one.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUnscheduleAllConfirmOpen(false);
  }, [sectionCode]);

  // Escape closes it too, same affordance already trained for every other
  // in-progress action in this component.
  useEffect(() => {
    if (!unscheduleAllConfirmOpen) return;
    function handler(e) {
      if (e.key === "Escape") setUnscheduleAllConfirmOpen(false);
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [unscheduleAllConfirmOpen]);

  // ── Right-click also cancels — either click-move or an in-progress native
  // (press-and-hold) drag. preventDefault suppresses the browser's own
  // context menu — a right click here means "cancel," not "show me a menu."
  // Right-clicking doesn't release the left button, so dnd-kit's own drag
  // keeps running underneath until that eventually happens — but resetting
  // activeId here immediately hides the ghost and every other bit of UI
  // that derives from it, and handleDragEnd's own `!activeEntry` guard then
  // naturally no-ops whenever dnd-kit's real onDragEnd finally does fire,
  // since activeEntry's memo will have already gone null by then — no
  // separate "ignore the next drag end" flag needed.
  useEffect(() => {
    if (!clickMoveEntry && !activeId) return;
    function handler(e) {
      e.preventDefault();
      if (clickMoveEntry) cancelClickMove();
      else handleDragCancel();
    }
    window.addEventListener("contextmenu", handler);
    return () => window.removeEventListener("contextmenu", handler);
  }, [clickMoveEntry, activeId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Background availability map ───────────────────────────────────────────
  // Pass 1 (always runs, both modes) — NATIVE: every row shows its own real
  // candidate's status (the one whose own start row IS this row — the exact
  // same thing hover reads for that row) if its color is currently visible,
  // otherwise the cell is left blank. No other, differently-starting
  // candidate claims a row it doesn't own here. This is deliberate — an
  // earlier version let a longer/different candidate's status "bleed" onto
  // rows it merely passed through, which could paint a cell as blocked even
  // though dropping exactly there would genuinely succeed (confirmed live:
  // a cell showing "No room available" while its own real candidate was
  // actually available, since the cyan was borrowed from a neighbor). In
  // "per-row" mode (the default) this is the whole story — resting color,
  // whenever shown, always exactly matches hover for that same row.
  //
  // Pass 2 (only in "per-subject" mode) — every color spans its full
  // duration footprint instead of just its own row, same best-wins order
  // the app originally used (available > venue-conflict > teacher-roomok >
  // room-unavailable > blocked) when two different spans overlap one row.
  // See ROW_DISPLAY_MODE_STORAGE_KEY's own comment for why this trade-off
  // is acceptable when the admin opts into it — a real drop is always
  // independently re-checked at save time, so this pass can only ever
  // change what shape you SEE, never what a drop actually does.
  const bgAvailMap = useMemo(() => {
    const map = new Map();
    if (!activeEntry || !availabilityMap) return map;

    for (const [key, info] of Object.entries(availabilityMap.slots)) {
      const colorKey = colorKeyForBgStatus(info.status);
      if (colorKey && visibleColors[colorKey] === false) continue;
      const [dayStr, rowStr] = key.split("-");
      const day = Number(dayStr);
      const row = Number(rowStr);
      if (row > lastRow) continue;
      map.set(`cell-${day}-${row}`, info);
    }

    if (rowDisplayMode !== "per-subject") return map;

    const durMins = activeEntry.duration_minutes ?? 30;
    const rowSpan = Math.max(1, Math.round(durMins / 30));
    function spanScore(s) {
      if (s === "available")             return 6;
      if (s === "venue-conflict")        return 5;
      if (s === "conflict-teacher-roomok" || s === "conflict-teacher-unavail-roomok") return 3;
      if (s === "conflict-room")          return 2;
      if (s === "conflict" || s?.startsWith("conflict-")) return 1; // conflict-blocked, conflict-section
      return 0; // overflow / unknown
    }
    for (const [key, info] of Object.entries(availabilityMap.slots)) {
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

  // ── Server status of the actual hovered START row ────────────────────────
  // Used to colour the entire hover span uniformly (not each cell's own status).
  const overStartInfo = useMemo(() => {
    if (!effectiveOverId || !availabilityMap) return null;
    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return null;
    return availabilityMap.slots[`${Number(parts[1])}-${Number(parts[2])}`] ?? null;
  }, [effectiveOverId, availabilityMap]);

  // ── Hover drop zone map (client-side instant visual) ─────────────────────
  const dropZoneMap = useMemo(() => {
    const map = new Map();
    if (!activeEntry || !effectiveOverId) return map;

    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return map;
    const overDay = Number(parts[1]);
    const overRow = Number(parts[2]);

    const durMins  = activeEntry.duration_minutes ?? 30;
    const rowSpan  = Math.max(1, Math.round(durMins / 30));
    // effectiveDayStartTime, not the raw prop — overRow is a row index into
    // the actually-rendered (possibly widened) grid, so converting it back
    // to a real time has to use the same bounds the grid itself was built
    // with, or the computed time would be wrong whenever they differ.
    const newStart = rowToTime(overRow, effectiveDayStartTime);
    const newEnd   = addMinsToTime(newStart, durMins);

    // Used to bail out here entirely when the block wouldn't fit before day
    // end — which left the row un-hovered as far as the render loop below
    // was concerned (isHovered = dz !== undefined), so none of the other
    // hover feedback (tooltip, cell color, time-ruler glow) showed either,
    // even though they all already have correct handling for this exact
    // case. Letting it through here is what makes that reachable — see the
    // matching comment on tooltipInfo below.
    let state = "valid";
    for (const e of entries) {
      if (e.id === activeEntry.id) continue;
      if (e.day_of_week !== overDay) continue;
      if (!timesOverlap(newStart, newEnd, e.start_time, e.end_time)) continue;
      state = "conflict";
      break;
    }

    for (let r = overRow; r < overRow + rowSpan; r++) {
      map.set(`cell-${overDay}-${r}`, state);
    }
    return map;
  }, [activeEntry, effectiveOverId, entries, effectiveDayStartTime]);

  // ── Rows the Time column (left ruler) should glow while dragging ─────────
  // Same row-span math as dropZoneMap above, but keyed by row only (not day)
  // so every day column's hover lines up with one highlighted time label —
  // lets the admin read the exact target range straight off the ruler
  // instead of having to scan across the grid.
  const hoveredTimeRows = useMemo(() => {
    const set = new Set();
    if (!activeEntry) return set;

    let overRow;
    if (effectiveOverId) {
      const parts = effectiveOverId.split("-");
      if (parts.length < 3) return set;
      overRow = Number(parts[2]);
    } else if (activeEntry.start_time) {
      // No hover yet — e.g. just double-clicked to arm click-to-move but
      // haven't moved the mouse over a cell. Default to the entry's own
      // current position so the admin sees where it already sits instead
      // of a blank ruler. A freshly-armed pool part has no current
      // position yet (never placed), so it stays blank until hovered.
      overRow = timeToGridRow(activeEntry.start_time, effectiveDayEndTime, effectiveDayStartTime);
    } else {
      return set;
    }

    const durMins  = activeEntry.duration_minutes ?? 30;
    const rowSpan  = Math.max(1, Math.round(durMins / 30));

    for (let r = overRow; r < overRow + rowSpan; r++) set.add(r);
    return set;
  }, [activeEntry, effectiveOverId, effectiveDayEndTime, effectiveDayStartTime]);

  // ── Tooltip data ──────────────────────────────────────────────────────────
  const tooltipInfo = useMemo(() => {
    if (!activeEntry || !effectiveOverId) return null;
    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return null;
    const overDay = Number(parts[1]);
    const overRow = Number(parts[2]);
    const durMins  = activeEntry.duration_minutes ?? 30;
    const start    = rowToTime(overRow, effectiveDayStartTime);
    const end      = addMinsToTime(start, durMins);
    // Used to bail out to null here when the block wouldn't fit before day
    // end, which meant the "overflow" branch a few lines below — already
    // written, already correct, already styled as blocked/red — could
    // never actually run. Removed so it's reachable; see dropZoneMap's
    // matching comment for the same fix applied to the cell color.

    const slotInfo         = availabilityMap?.slots?.[`${overDay}-${overRow}`] ?? null;
    // While the color-guide fetch is still in flight, never fall back to
    // "available" — that silently shows a confident green signal the
    // server hasn't actually confirmed yet. An explicit "checking" status
    // is honest about not knowing instead.
    const status           = isDragAvailabilityLoading ? "checking" : (slotInfo?.status ?? "available");
    const currentVenueFree = slotInfo?.currentVenueFree ?? true;
    const venueName        = activeEntry.venues?.name ?? null;
    const timeRange        = `${fmt12(start)} – ${fmt12(end)}`;

    // Each variant returns: { state, icon, iconClass, bgClass, main, sub }
    if (status === "checking") {
      return { state: "checking", isSpinner: true, bgClass: styles.dragTooltipChecking,
               main: "Checking availability…", sub: timeRange };
    }
    if (status === "conflict-teacher-roomok") {
      return { state: "teacher-roomok", icon: "⚠", iconClass: styles.dragTooltipIconTeacherRoomOk, bgClass: styles.dragTooltipTeacherRoomOk,
               main: "Teacher has a class here — but a room is free", sub: timeRange };
    }
    if (status === "conflict-teacher-unavail-roomok") {
      return { state: "teacher-roomok", icon: "⚠", iconClass: styles.dragTooltipIconTeacherRoomOk, bgClass: styles.dragTooltipTeacherRoomOk,
               main: "Teacher not available — but a room is free", sub: timeRange };
    }
    if (status === "conflict-section") {
      return { state: "blocked",  icon: "✕", iconClass: styles.dragTooltipIconBlocked, bgClass: styles.dragTooltipBlocked,
               main: "Section already has a class here", sub: timeRange };
    }
    if (status === "conflict-room") {
      return { state: "room-unavailable", icon: "⚠", iconClass: styles.dragTooltipIconRoomUnavailable, bgClass: styles.dragTooltipRoomUnavailable,
               main: "No room available — teacher is free", sub: timeRange };
    }
    if (status === "conflict-blocked" || status === "conflict") {
      return { state: "blocked",  icon: "✕", iconClass: styles.dragTooltipIconBlocked, bgClass: styles.dragTooltipBlocked,
               main: "Neither the teacher nor a room works here", sub: timeRange };
    }
    if (status === "overflow") {
      return { state: "blocked",  icon: "✕", iconClass: styles.dragTooltipIconBlocked, bgClass: styles.dragTooltipBlocked,
               main: `Extends past ${fmt12(dayEndTime)}`, sub: null };
    }
    if (status === "venue-conflict") {
      return { state: "auto",     icon: "↻", iconClass: styles.dragTooltipIconAuto,    bgClass: styles.dragTooltipAutoState,
               main: timeRange,   sub: "Room busy — will auto-assign a free room" };
    }
    // available
    const sub = currentVenueFree && venueName ? venueName : (venueName ? "Auto-assign room" : null);
    return { state: "available",  icon: "✓", iconClass: styles.dragTooltipIconAvail,   bgClass: styles.dragTooltipAvailable,
             main: timeRange,     sub };
  }, [activeEntry, effectiveOverId, availabilityMap, dayEndTime, effectiveDayStartTime, isDragAvailabilityLoading]);

  // ── Hover ghost info ──────────────────────────────────────────────────────
  // The ghost renders ON TOP of cells (z-index 3), so its own color must
  // reflect the drop status — otherwise the amber/red cell backgrounds are
  // invisible under the ghost and the user only sees the subject color.
  const hoverGhost = useMemo(() => {
    if (!activeEntry || !effectiveOverId) return null;
    const parts = effectiveOverId.split("-");
    if (parts.length < 3) return null;
    const overDay  = Number(parts[1]);
    const overRow  = Number(parts[2]);
    const durMins  = activeEntry.duration_minutes ?? 30;
    const rowSpan  = Math.max(1, Math.round(durMins / 30));
    const newStart = rowToTime(overRow, effectiveDayStartTime);
    const newEnd   = addMinsToTime(newStart, durMins);
    if (toMins(newEnd) > toMins(dayEndTime)) return null;
    // Same "don't default to available while still loading" fix as tooltipInfo.
    const slotStatus = isDragAvailabilityLoading ? "checking" : (availabilityMap?.slots?.[`${overDay}-${overRow}`]?.status ?? "available");
    if (slotStatus === "overflow") return null;

    const isChecking       = slotStatus === "checking";
    const isTeacherRoomOk  = slotStatus === "conflict-teacher-roomok" || slotStatus === "conflict-teacher-unavail-roomok";
    const isRoomUnavail    = slotStatus === "conflict-room";
    const isHardBlock      = !isTeacherRoomOk && !isRoomUnavail &&
      (slotStatus === "conflict" || slotStatus.startsWith("conflict-"));
    const isRoomSwitch     = slotStatus === "venue-conflict";

    return {
      gridRow:      `${overRow} / span ${rowSpan}`,
      gridColumn:   overDay + 1,
      color:        isChecking      ? "rgba(74,135,208,0.42)"
                  : isTeacherRoomOk ? "rgba(139,92,246,0.52)"
                  : isRoomUnavail   ? "rgba(8,145,178,0.52)"
                  : isHardBlock     ? "rgba(220,38,38,0.52)"
                  : isRoomSwitch    ? "rgba(217,119,6,0.55)"
                  : colorForSubject(activeEntry.subjects).bg,
      borderColor:  isChecking      ? "#4a87d0"
                  : isTeacherRoomOk ? "#8b5cf6"
                  : isRoomUnavail   ? "#0891b2"
                  : isHardBlock     ? "#dc2626"
                  : isRoomSwitch    ? "#d97706"
                  : "rgba(0,0,0,0.30)",
      borderStyle:  (isTeacherRoomOk || isRoomUnavail || isHardBlock || isRoomSwitch) ? "solid" : "dashed",
    };
  }, [activeEntry, effectiveOverId, availabilityMap, dayEndTime, effectiveDayStartTime, isDragAvailabilityLoading]);

  // ── Click-to-move handlers ────────────────────────────────────────────────
  function startClickMove(entry) {
    // Toggle off if same block double-clicked again
    if (clickMoveEntry?.id === entry.id) {
      cancelClickMove();
      return;
    }
    setClickMoveEntry(entry);
    setHoverCellId(null);
    if (onDragStarted) onDragStarted(entry);
  }

  function cancelClickMove() {
    setClickMoveEntry(null);
    setHoverCellId(null);
    if (onDragEnded) onDragEnded();
  }

  function handleClickDrop(cellId) {
    if (!clickMoveEntry) return;
    const parts = cellId.split("-");
    if (parts.length < 3) return;
    const newDay       = Number(parts[1]);
    const newRow       = Number(parts[2]);
    const newStartTime = rowToTime(newRow, effectiveDayStartTime);
    const durMins      = clickMoveEntry.duration_minutes ?? 30;
    const newEndTime   = addMinsToTime(newStartTime, durMins);

    if (toMins(newEndTime) > toMins(dayEndTime)) return;

    // Same gate as handleDragEnd — but deliberately does NOT cancel the
    // armed click-move: the item stays armed so the admin can just click
    // again a moment later, instead of having to re-arm it from scratch
    // just to retry.
    if (isDragAvailabilityLoading) {
      onDropRejectedWhileLoading?.();
      return;
    }

    // A pool part being placed for the first time — no prior position to
    // compare against, and it goes through onPlacePoolPart (insert), not
    // onDrop (update an existing entry).
    if (clickMoveEntry._isPoolPart) {
      const part = clickMoveEntry;
      cancelClickMove();
      onPlacePoolPart?.({ part, newDayOfWeek: newDay, newStartTime, newEndTime });
      return;
    }

    // Same position → just cancel
    if (newDay === clickMoveEntry.day_of_week && newStartTime === clickMoveEntry.start_time) {
      cancelClickMove();
      return;
    }

    const entry = clickMoveEntry;
    cancelClickMove();
    onDrop({ entry, newDayOfWeek: newDay, newStartTime, newEndTime });
  }

  const handleCellEnter = useCallback((cellId) => {
    if (clickMoveEntry) setHoverCellId(cellId);
  }, [clickMoveEntry]);

  const handleCellLeave = useCallback(() => {
    if (clickMoveEntry) setHoverCellId(null);
  }, [clickMoveEntry]);

  // ── dnd-kit event handlers ────────────────────────────────────────────────
  function handleDragStart({ active }) {
    // Cancel any active click-move when native drag begins
    if (clickMoveEntry) {
      setClickMoveEntry(null);
      setHoverCellId(null);
    }
    setActiveId(active.id);
    document.body.style.userSelect = "none";
    // Either a real grid block (data.entry) or a pool part being dragged
    // straight onto the grid for the first time (data.part) — see PoolPart.
    const poolPart = active.data?.current?.part ?? null;
    const entry    = active.data?.current?.entry ?? poolPart;
    setActiveDragPart(poolPart);
    if (entry && onDragStarted) onDragStarted(entry);
  }

  function handleDragOver({ over }) {
    setOverId(over?.id ?? null);
  }

  function handleDragEnd({ active, over }) {
    setActiveId(null);
    setOverId(null);
    setActiveDragPart(null);
    document.body.style.userSelect = "";
    if (onDragEnded) onDragEnded();

    if (!over || !activeEntry) return;

    if (over.id === UNSCHEDULE_POOL_ID) {
      // A pool part dragged back onto the pool it already lives in —
      // handleDropToPool already no-ops safely on _isPoolPart entries, so
      // no special-casing needed here beyond letting the normal call through.
      if (POOL_ELIGIBLE_SUBJECT_TYPES.has(activeEntry.subjects?.subject_type)) {
        onDropToPool?.(activeEntry);
      } else {
        onInvalidPoolDrop?.();
      }
      return;
    }

    const parts = over.id.split("-");
    if (parts.length < 3) return;
    const newDay       = Number(parts[1]);
    const newRow       = Number(parts[2]);
    const newStartTime = rowToTime(newRow, effectiveDayStartTime);
    const durMins      = activeEntry.duration_minutes ?? 30;
    const newEndTime   = addMinsToTime(newStartTime, durMins);

    if (toMins(newEndTime) > toMins(dayEndTime)) return;

    // Reject the drop outright if the color-guide fetch hasn't resolved
    // yet — checkDropConflicts/checkNewEntryConflicts at save time already
    // guarantee nothing invalid can be PERMANENTLY placed even without
    // this, but letting the drop through here would silently skip the one
    // signal (the per-cell color guide) the admin was actually looking at
    // while deciding where to drop. All drag-active state was already
    // reset above, so the block visually "snaps back" for free — entries
    // was never mutated here, so there's nothing left to revert. Not
    // applied to the drop-to-unschedule branch above: unscheduling has
    // nothing to do with the color guide.
    if (isDragAvailabilityLoading) {
      onDropRejectedWhileLoading?.();
      return;
    }

    // A pool part placed for the first time — no prior position to compare
    // against, and it goes through onPlacePoolPart (insert), not onDrop
    // (update an existing entry). Mirrors handleClickDrop's same branch.
    if (activeEntry._isPoolPart) {
      onPlacePoolPart?.({ part: activeEntry, newDayOfWeek: newDay, newStartTime, newEndTime });
      return;
    }

    if (newDay === activeEntry.day_of_week && newStartTime === activeEntry.start_time) return;

    onDrop({ entry: activeEntry, newDayOfWeek: newDay, newStartTime, newEndTime });
  }

  function handleDragCancel() {
    setActiveId(null);
    setOverId(null);
    setActiveDragPart(null);
    document.body.style.userSelect = "";
    if (onDragEnded) onDragEnded();
  }

  const isClickMoveActive = Boolean(clickMoveEntry);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className={styles.tableAndPoolRow} style={colorCssVars}>
      <div className={styles.tableColumn}>
      <div className={styles.tableWrap}>
        <div className={styles.grid} style={{ gridTemplateRows: `30px 30px repeat(${TIME_SLOTS.length}, ${GRID_ROW_PX}px)` }}>

          {/* ── Row 1: Time corner + Day super-header ── */}
          <div className={styles.timeCorner} style={{ gridRow: "1 / span 2", gridColumn: 1 }}>
            <span className={styles.timeCornerLabel}>Time</span>
          </div>
          <div className={styles.daySuper} style={{ gridRow: 1, gridColumn: "2 / span 6" }}>
            Day
          </div>

          {/* ── Row 2: Day name headers ── */}
          {DAYS.map((day) => {
            const isSat = day.value === 6;
            return (
              <div
                key={day.value}
                className={`${styles.dayHeader} ${isSat ? styles.dayHeaderSat : ""}`}
                style={{ gridColumn: day.col, gridRow: 2 }}
                title={day.label}
              >
                {day.label}
              </div>
            );
          })}

          {/* ── Rows 3–23: Time labels + droppable background cells ── */}
          {TIME_SLOTS.map((slot) => {
            // "By hour" display toggle — purely visual, computed once per
            // slot, never read by anything below that computes activeClass/
            // dz/bg/cellId (the color guide), so it cannot affect those.
            // See lib/timeGrid.js's buildHourLabel and this file's own
            // header comment on MIN_GENERATION_GAP_MINUTES-adjacent
            // constants for the full "border-bottom falls on the NEXT
            // boundary, not this row's own start" geometry explanation —
            // merging a pair into one hour box means suppressing the
            // isHour row's own border (canMerge) and promoting the OTHER
            // row's border to the strong style instead.
            const canMerge = slot.isHour && slot.row < lastRow;

            const timeLabelHourClass = !gridHourlyView
              ? (slot.isHour ? styles.timeLabelHour : "")
              : (canMerge ? styles.timeLabelHourSuppressed : styles.timeLabelHour);

            const bgCellHourClass = !gridHourlyView
              ? (slot.isHour ? styles.bgCellHour : "")
              : (canMerge ? styles.bgCellHourSuppressed : styles.bgCellHour);

            // The merged "H:00 -H:00" label is rendered separately below,
            // spanning both of the pair's real rows, so it can sit
            // vertically centered across the FULL merged box instead of
            // being centered inside just this row's own 25px half (which
            // would read as sitting near the top of the box). This row's
            // own .timeLabel stays blank but still present — it still owns
            // the suppressed/promoted border and (if hovered mid-drag) the
            // .timeLabelActive highlight for this exact 30-min row.
            const labelText = !gridHourlyView
              ? slot.label
              : canMerge
                ? ""
                : (slot.isHour || slot.row === GRID_ROW_START ? slot.label : "");

            // In hourly mode, a merged pair's two real rows should light up
            // together as one unit — hovering/dragging over EITHER half of
            // an "H:00 -H:00" box should highlight the whole box, not just
            // whichever 25px half the cursor happens to be precisely over.
            // This is ruler-only (hoveredTimeRows never feeds the actual
            // drop-target cells below, which stay exactly as precise as
            // before — the tooltip and cell color guide still key off the
            // real 30-min row regardless of this). mergePartnerRow is null
            // outside hourly mode, which collapses isRowActive back to
            // exactly today's hoveredTimeRows.has(slot.row) check.
            let mergePartnerRow = null;
            if (gridHourlyView) {
              if (slot.isHour && slot.row < lastRow) mergePartnerRow = slot.row + 1;
              else if (!slot.isHour && slot.row > GRID_ROW_START) mergePartnerRow = slot.row - 1;
            }
            const isRowActive = hoveredTimeRows.has(slot.row) || (mergePartnerRow !== null && hoveredTimeRows.has(mergePartnerRow));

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
                  <span className={styles.timeLabelText}>{buildHourLabel(slot.row, effectiveDayStartTime)}</span>
                </div>
              )}
              {DAYS.map((day) => {
                const cellId  = `cell-${day.value}-${slot.row}`;

                const dz = dropZoneMap.get(cellId);
                const bg = bgAvailMap.get(cellId);

                const bgStatus   = bg?.status;
                const isHovered  = dz !== undefined;

                // For the hover span, use the START ROW's server status for every cell in the span.
                // This prevents sub-rows showing red when the valid start row is venue-conflict (orange).
                // Same "don't default to available while loading" fix as tooltipInfo/hoverGhost — this
                // is a SEPARATE code path from those two, easy to miss, so it needs the identical guard.
                const hoverServerStatus = isDragAvailabilityLoading ? "checking" : (overStartInfo?.status ?? "available");
                // "overflow" — the dragged block wouldn't fit before day end starting here —
                // gets the purple "teacher-roomok" look in the static guide (bgStatus below),
                // but once actually hovered it's a real hard stop (the drop will be rejected),
                // so the hover-specific color still reads as red like other true conflicts.
                const hoverIsOverflow      = hoverServerStatus === "overflow";
                const hoverIsTeacherRoomOk = hoverServerStatus === "conflict-teacher-roomok" || hoverServerStatus === "conflict-teacher-unavail-roomok";
                const hoverIsRoomUnavail   = hoverServerStatus === "conflict-room";
                const hoverHardBlocked     = !hoverIsTeacherRoomOk && !hoverIsRoomUnavail && !hoverIsOverflow &&
                  (hoverServerStatus === "conflict" || hoverServerStatus?.startsWith("conflict-"));

                let activeClass;
                if (isHovered) {
                  // "checking" only pre-empts the real-signal branches below when there's no
                  // already-known client-side conflict (dz, computed instantly with no server
                  // dependency) — a genuine same-section overlap is true information and should
                  // still win over "we don't know yet," same priority order the non-loading
                  // chain below already gives it relative to the other branches.
                  if (hoverServerStatus === "checking" && dz !== "conflict")           activeClass = styles.dropZonePending;
                  else if (hoverIsTeacherRoomOk)                                       activeClass = styles.dropZoneTeacherRoomOk;
                  else if (hoverIsRoomUnavail)                                         activeClass = styles.dropZoneRoomUnavailable;
                  else if (dz === "conflict" || hoverHardBlocked || hoverIsOverflow)   activeClass = styles.dropZoneConflict;
                  else if (hoverServerStatus === "venue-conflict")                     activeClass = styles.dropZoneWarn;
                  else                                                                 activeClass = styles.dropZoneValid;
                } else if (isDragAvailabilityLoading) {
                  activeClass = styles.bgAvailPending;
                } else {
                  // bgAvailMap itself already excludes any candidate whose
                  // color is toggled off (see visibleColors inside that
                  // useMemo), so bgStatus here can never be a hidden color —
                  // it's either the next-best VISIBLE status that fell
                  // through to win instead, or no candidate at all (blank).
                  if (bgStatus === "available")                                          activeClass = styles.bgAvailFree;
                  else if (bgStatus === "venue-conflict")                                activeClass = styles.bgAvailVenueConflict;
                  else if (bgStatus === "conflict-teacher-roomok" || bgStatus === "conflict-teacher-unavail-roomok" || bgStatus === "overflow")
                                                                                          activeClass = styles.bgAvailTeacherRoomOk;
                  else if (bgStatus === "conflict-room")                                 activeClass = styles.bgAvailRoomUnavailable;
                  else if (bgStatus === "conflict" || bgStatus?.startsWith("conflict-"))
                                                                                          activeClass = styles.bgAvailConflict;
                  else                                                                   activeClass = null;
                }

                return (
                  <DropCell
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

          {/* ── Hover ghost preview at target position ── */}
          {hoverGhost && (
            <div
              className={styles.hoverGhost}
              style={{
                gridRow:         hoverGhost.gridRow,
                gridColumn:      hoverGhost.gridColumn,
                backgroundColor: hoverGhost.color,
                borderColor:     hoverGhost.borderColor,
                borderStyle:     hoverGhost.borderStyle,
                pointerEvents:   "none",
              }}
            />
          )}

          {/* ── Draggable schedule blocks ── */}
          {entries.map((entry) => {
            // effectiveDayStartTime/effectiveDayEndTime (not the raw props)
            // so an entry outside the CURRENT config's window still gets a
            // real, non-clamped position instead of clipping into whatever
            // comes next in that day's column.
            const rowStart        = timeToGridRow(entry.start_time, effectiveDayEndTime, effectiveDayStartTime);
            const rowEndExclusive = timeToGridRow(entry.end_time, effectiveDayEndTime, effectiveDayStartTime);
            const rowSpan         = Math.max(1, rowEndExclusive - rowStart);
            const colNum          = entry.day_of_week + 1;
            const isLocked        = entry.schedule_status === "published";
            const isDragging      = entry.id === activeId;
            const isPending       = pendingIds.has(entry.id);
            const isEntrySaving   = savingEntryIds?.has(entry.id) ?? false;
            const isClickSelected = clickMoveEntry?.id === entry.id;

            return (
              <DraggableBlock
                key={entry.id}
                entry={entry}
                gridRow={`${rowStart} / span ${rowSpan}`}
                gridColumn={colNum}
                isLocked={isLocked}
                isDragging={isDragging}
                isPending={isPending}
                isSaving={isEntrySaving}
                isClickSelected={isClickSelected}
                disableDrag={isClickMoveActive}
                onVenueEdit={onVenueEdit}
                onViewSchedule={onViewSchedule}
                onClickMove={startClickMove}
              />
            );
          })}

        </div>
      </div>

      {/* Same width as the grid above it — both are plain block children of
          .tableColumn, which owns the flex sizing .tableWrap alone used to
          have (see page.module.css). */}
      <div className={styles.tableControlsRow}>
      <div className={styles.colorToggleControl} role="group" aria-label="Resting grid color visibility">
        <span className={styles.dayEndControlLabel}>Show colors</span>
        <div className={styles.colorToggleSwatches}>
          {COLOR_TOGGLE_DEFS.map((def) => {
            const isOn = visibleColors[def.key] !== false;
            const { bgRgb, borderRgb } = effectiveColorRgb(def.key, customColors);
            return (
              <div key={def.key} className={styles.colorToggleSwatchWrap}>
                <button
                  type="button"
                  className={`${styles.colorToggleSwatch} ${isOn ? styles.colorToggleSwatchOn : styles.colorToggleSwatchOff}`}
                  style={{ "--swatch-bg": `rgba(${bgRgb},0.55)`, "--swatch-border": `rgb(${borderRgb})` }}
                  onClick={() => toggleColorVisibility(def.key)}
                  onContextMenu={(e) => { e.preventDefault(); openColorPicker(def.key); }}
                  aria-pressed={isOn}
                  aria-label={`${def.label} — ${isOn ? "shown" : "hidden"} on the resting grid. Click to ${isOn ? "hide" : "show"}. Right-click to recolor.`}
                  title={`${def.label} — click to ${isOn ? "hide" : "show"}, right-click to recolor`}
                />
                {/* This swatch's own native color picker — right-click above
                    opens it pre-set to the current color (see
                    openColorPicker). One per swatch, not shared, so right-
                    clicking a different swatch while this one's popup is
                    still open doesn't need an unrelated click first to
                    reset it (see colorPickerRefs' own comment). Visually
                    hidden but still clickable, not display:none or zero-
                    size, either of which silently no-ops .click() in some
                    browsers. */}
                <input
                  ref={(el) => { colorPickerRefs.current[def.key] = el; }}
                  type="color"
                  className={styles.colorPickerHiddenInput}
                  onChange={(e) => handleColorPickerChange(def.key, e)}
                  aria-hidden="true"
                  tabIndex={-1}
                />
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className={styles.colorResetAllBtn}
          onClick={resetAllCustomColors}
          disabled={Object.keys(customColors).length === 0}
          aria-label="Reset all colors to their defaults"
          title="Reset all colors to their defaults"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
          </svg>
        </button>
      </div>

      <div className={styles.rowDisplayModeControl} role="group" aria-label="Resting grid display mode">
        {[
          { key: "per-row",     label: "Per Row",     title: "Every row shows only its own real answer, always exact, matching hover" },
          { key: "per-subject", label: "Per Subject", title: "Every color spans the subject's full duration as a block, can occasionally cover a row's own different real answer (hover still tells the truth, a real drop always re-checks regardless)" },
        ].map((opt) => (
          <button
            key={opt.key}
            type="button"
            className={`${styles.rowDisplayModeBtn} ${rowDisplayMode === opt.key ? styles.rowDisplayModeBtnActive : ""}`}
            onClick={() => setRowDisplayMode(opt.key)}
            aria-pressed={rowDisplayMode === opt.key}
            title={opt.title}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className={styles.dayEndControl}>
        <span className={styles.dayEndControlLabel}>
          Day ends at <strong>{fmt12(dayEndTime)}</strong>
          {/* Only shown when Setup's live generation window has drifted from
              what's actually on screen (reconstructed from the last real
              Generate run) — e.g. Setup was changed but not regenerated
              yet. Explains why this dropdown's floor can look inconsistent
              with the start time visible in the grid above. */}
          {(generationStartTime !== effectiveDayStartTime || generationEndTime !== effectiveDayEndTime) && (
            <span
              className={styles.dayEndDriftNotice}
              title={`Setup is currently configured for ${fmt12(generationStartTime)}–${fmt12(generationEndTime)}, different from the ${fmt12(effectiveDayStartTime)}–${fmt12(effectiveDayEndTime)} schedule shown above (last Generate run). Regenerate to apply the new window.`}
              aria-label={`Note: Setup is currently configured for ${fmt12(generationStartTime)} to ${fmt12(generationEndTime)}, different from the ${fmt12(effectiveDayStartTime)} to ${fmt12(effectiveDayEndTime)} schedule shown above from the last Generate run. Regenerate to apply the new window.`}
            >
              ⓘ
            </span>
          )}
        </span>
        <select
          className={styles.dayEndSelect}
          value={dayEndTime}
          disabled={isAdjustingDayEnd}
          onChange={(e) => onSetDayEndTime?.(e.target.value)}
          aria-label="Day end time"
        >
          {marksBetween(dayEndFloor, MAX_DAY_END_TIME).map((t) => (
            <option key={t} value={t}>{fmt12(t)}</option>
          ))}
        </select>
      </div>

      <div className={styles.dayEndControl}>
        <span className={styles.dayEndControlLabel}>Grid view</span>
        <select
          className={styles.dayEndSelect}
          value={gridHourlyView ? "hour" : "half"}
          disabled={isAdjustingGridView}
          onChange={(e) => onSetGridHourlyView?.(e.target.value === "hour")}
          aria-label="Grid time display"
        >
          <option value="half">By 30 min</option>
          <option value="hour">By hour</option>
        </select>
      </div>

      <div className={styles.unscheduleAllControl}>
        <button
          type="button"
          className={styles.unscheduleAllBtn}
          disabled={isUnschedulingAll || Boolean(activeId) || Boolean(clickMoveEntry) || !unscheduleAllEligibleCount}
          title={
            !unscheduleAllEligibleCount
              ? "Nothing on this screen can be moved to Unscheduled right now."
              : `Move all ${unscheduleAllEligibleCount} subject(s) in ${sectionCode} back to Unscheduled.`
          }
          onClick={() => setUnscheduleAllConfirmOpen(true)}
        >
          {isUnschedulingAll && <span className={styles.unscheduleAllSpinner} />}
          {isUnschedulingAll ? "Unscheduling…" : "Unschedule All"}
        </button>
      </div>
      </div>
      </div>

      {/* ── "Unschedule All" confirm modal — same shell ManagePanel.jsx's own
          Delete Schedules modal uses (deleteModal*), so a bulk action on
          this page always looks like the same kind of decision, not two
          different patterns. Doesn't need a portal — position: fixed
          escapes this component's own DOM nesting regardless, same as
          ViewScheduleModal.jsx elsewhere in Manage. */}
      {unscheduleAllConfirmOpen && (
        <div
          className={styles.deleteModalOverlay}
          onClick={(e) => e.target === e.currentTarget && setUnscheduleAllConfirmOpen(false)}
        >
          <div className={styles.deleteModal}>
            <div className={styles.deleteModalHeader}>
              <div className={styles.deleteModalHeaderLeft}>
                <span className={styles.deleteCardHeaderIcon}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
                  </svg>
                </span>
                <div>
                  <p className={styles.deleteCardTitle}>Unschedule All</p>
                  <p className={styles.deleteCardSub}>Moves every eligible subject in this section back to Unscheduled.</p>
                </div>
              </div>
              <button className={styles.deleteModalClose} onClick={() => setUnscheduleAllConfirmOpen(false)} aria-label="Close">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            <div className={styles.deleteModalBody}>
              <div className={styles.deleteModalSummary}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <p className={styles.deleteHint}>
                  Move all <strong>{unscheduleAllEligibleCount}</strong> subject{unscheduleAllEligibleCount === 1 ? "" : "s"} in{" "}
                  <strong>{sectionCode}</strong> back to Unscheduled?
                  {unscheduleAllSkippedCount > 0 ? ` ${unscheduleAllSkippedCount} published will stay.` : ""}
                </p>
              </div>
            </div>
            <div className={styles.deleteModalFooter}>
              <button type="button" className={styles.deleteModalCancelBtn} onClick={() => setUnscheduleAllConfirmOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className={styles.unscheduleAllConfirmOk}
                onClick={() => { setUnscheduleAllConfirmOpen(false); onUnscheduleAll?.(); }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Unscheduled pool — lives inside DndContext so the drag-out gesture works ── */}
      <ManualSubjectPool
        items={pooledSubjects}
        onTogglePattern={onTogglePoolPattern}
        onArmPart={startClickMove}
        onOpenTeacherPicker={onOpenTeacherPicker}
        onUnclaimGapSubject={onUnclaimGapSubject}
        onViewTeacherSchedule={onViewTeacherSchedule}
        armedPartId={clickMoveEntry?._isPoolPart ? clickMoveEntry.id : null}
        isDragActive={Boolean(activeId)}
        isValidDropTarget={Boolean(activeId) && POOL_ELIGIBLE_SUBJECT_TYPES.has(activeEntry?.subjects?.subject_type)}
        isHovering={overId === UNSCHEDULE_POOL_ID}
        maxHeight={tableColumnHeightPx}
      />
      </div>

      {/* ── Ghost that follows cursor during native drag ── */}
      <DragOverlay dropAnimation={null}>
        {activeId && activeEntry ? <DragGhost entry={activeEntry} /> : null}
      </DragOverlay>

      {/* ── Portals: tooltip + legend + click-move banner ── */}
      {typeof document !== "undefined" && activeEntry && createPortal(
        // A real element (not a bare fragment) so colorCssVars can be set
        // here too — this portal renders straight into document.body, a
        // separate DOM subtree from the main grid root above, so the
        // legend below needs its own copy of the same custom properties.
        <div style={colorCssVars}>
          {/* Drop indicator tooltip near cursor */}
          {tooltipInfo && cursorPos.x > 0 && (
            <div
              className={`${styles.dragTooltip} ${tooltipInfo.bgClass}`}
              style={{
                left: cursorPos.x + 16,
                top:  Math.max(8, cursorPos.y - 62),
              }}
            >
              {tooltipInfo.isSpinner ? (
                <span className={styles.dragTooltipSpinner} />
              ) : (
                <span className={`${styles.dragTooltipIcon} ${tooltipInfo.iconClass}`}>
                  {tooltipInfo.icon}
                </span>
              )}
              <div className={styles.dragTooltipBody}>
                <span className={styles.dragTooltipMain}>{tooltipInfo.main}</span>
                {tooltipInfo.sub && (
                  <span className={styles.dragTooltipSub}>{tooltipInfo.sub}</span>
                )}
              </div>
            </div>
          )}

          {/* Drag legend */}
          <div className={styles.dragLegend}>
            <div className={styles.dragLegendTitle}>Drop Guide</div>

            {isDragAvailabilityLoading && (
              <div className={styles.dragLegendLoading}>
                <span className={styles.dragLegendSpinner} />
                Checking availability…
              </div>
            )}

            <div className={styles.dragLegendItem}>
              <span className={styles.dragLegendSwatch} style={legendSwatchStyle("free")} />
              <div className={styles.dragLegendItemBody}>
                <span className={styles.dragLegendItemLabel}>Free slot</span>
                <span className={styles.dragLegendItemSub}>Teacher, section &amp; room available</span>
              </div>
            </div>

            <div className={styles.dragLegendItem}>
              <span className={styles.dragLegendSwatch} style={legendSwatchStyle("venueConflict")} />
              <div className={styles.dragLegendItemBody}>
                <span className={styles.dragLegendItemLabel}>Room auto-switch</span>
                <span className={styles.dragLegendItemSub}>Room busy — a free room is assigned</span>
              </div>
            </div>

            <div className={styles.dragLegendItem}>
              <span className={styles.dragLegendSwatch} style={legendSwatchStyle("teacherRoomOk")} />
              <div className={styles.dragLegendItemBody}>
                <span className={styles.dragLegendItemLabel}>Teacher busy, room OK</span>
                <span className={styles.dragLegendItemSub}>Teacher can&apos;t make it, but a room is free</span>
              </div>
            </div>

            <div className={styles.dragLegendItem}>
              <span className={styles.dragLegendSwatch} style={legendSwatchStyle("roomUnavailable")} />
              <div className={styles.dragLegendItemBody}>
                <span className={styles.dragLegendItemLabel}>No room available</span>
                <span className={styles.dragLegendItemSub}>Teacher is free, but no room fits</span>
              </div>
            </div>

            <div className={styles.dragLegendItem}>
              <span className={styles.dragLegendSwatch} style={legendSwatchStyle("blocked")} />
              <div className={styles.dragLegendItemBody}>
                <span className={styles.dragLegendItemLabel}>Blocked</span>
                <span className={styles.dragLegendItemSub}>Neither teacher nor room works, or section conflict</span>
              </div>
            </div>

          </div>

          {/* Click-to-move instruction banner */}
          {isClickMoveActive && (
            <div className={styles.clickMoveBanner}>
              <span className={styles.clickMoveBannerDot} />
              Click a slot to place&nbsp;
              <span className={styles.clickMoveBannerKey}>Esc</span>
              &nbsp;to cancel
            </div>
          )}
        </div>,
        document.body
      )}
    </DndContext>
  );
}
