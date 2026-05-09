"use client";
import { useState, useMemo } from "react";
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
import ScheduleBlock, { colorForSubject } from "./ScheduleBlock";

// ── Grid constants (must match page.module.css grid-template-rows) ────────────
const GRID_ROW_START = 3;   // first time-slot row
const GRID_ROW_PX   = 25;   // each row is 25 px (from CSS repeat(21, 25px))
const GRID_COL_PX   = 114;  // approximate column width for the overlay ghost

const DAYS = [
  { label: "Monday",    col: 2, value: 1 },
  { label: "Tuesday",   col: 3, value: 2 },
  { label: "Wednesday", col: 4, value: 3 },
  { label: "Thursday",  col: 5, value: 4 },
  { label: "Friday",    col: 6, value: 5 },
  { label: "Saturday",  col: 7, value: 6 },
];

function fmtGridTime(totalMins) {
  const h  = Math.floor(totalMins / 60);
  const m  = totalMins % 60;
  const h12 = h % 12 || 12;
  return `${h12}:${m === 0 ? "00" : "30"}`;
}

const TIME_SLOTS = Array.from({ length: 21 }, (_, i) => {
  const startMins = 7 * 60 + i * 30;
  const endMins   = startMins + 30;
  return {
    label:  `${fmtGridTime(startMins)} -${fmtGridTime(endMins)}`,
    isHour: startMins % 60 === 0,
    row:    i + GRID_ROW_START,
  };
});

// ── Time helpers ──────────────────────────────────────────────────────────────
function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function rowToTime(row) {
  const slotIndex = row - GRID_ROW_START;
  const total = 7 * 60 + slotIndex * 30;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function timeToGridRow(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const slotIndex = (h - 7) * 2 + (m >= 30 ? 1 : 0);
  return Math.max(GRID_ROW_START, Math.min(slotIndex + GRID_ROW_START, 24));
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

// ── DropCell ─────────────────────────────────────────────────────────────────
function DropCell({ id, baseClass, extraClass, style }) {
  const { setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${baseClass}${extraClass ? ` ${extraClass}` : ""}`}
      style={style}
    />
  );
}

// ── DraggableBlock ────────────────────────────────────────────────────────────
function DraggableBlock({ entry, gridRow, gridColumn, isDragging, isPending, isLocked, onVenueEdit }) {
  const { setNodeRef, attributes, listeners } = useDraggable({
    id:       entry.id,
    disabled: isLocked,
    data:     { entry },
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{
        gridRow,
        gridColumn,
        position:    "relative",
        zIndex:      isDragging ? 1 : 2,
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
        isLocked={isLocked}
        onVenueEdit={onVenueEdit}
      />
    </div>
  );
}

// ── Drag ghost overlay (follows cursor) ───────────────────────────────────────
function DragGhost({ entry }) {
  const color  = colorForSubject(entry.subjects);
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
      <span className={styles.blockCode}  style={{ color: color.text }}>
        {entry.subjects?.subject_code ?? "—"}
      </span>
      <span className={styles.blockTeacher} style={{ color: color.text, opacity: 0.85 }}>
        {entry.teachers?.last_name ?? "TBA"}
      </span>
      <span className={styles.blockVenue} style={{ color: color.text, opacity: 0.75 }}>
        {entry.venues?.name ?? "TBA"}
      </span>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function DraggableScheduleTable({
  entries,
  saturdayBlocked,
  pendingChanges,
  onDrop,
  onVenueEdit,
}) {
  const [activeId, setActiveId] = useState(null);
  const [overId,   setOverId]   = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const activeEntry = useMemo(
    () => entries.find(e => e.id === activeId) ?? null,
    [entries, activeId]
  );

  const pendingIds = useMemo(
    () => new Set(pendingChanges.map(p => p.entryId)),
    [pendingChanges]
  );

  // ── Drop zone state map (client-side only, instant visual) ────────────────
  const dropZoneMap = useMemo(() => {
    const map = new Map();
    if (!activeEntry || !overId) return map;

    const parts = overId.split("-");
    if (parts.length < 3) return map;
    const overDay = Number(parts[1]);
    const overRow = Number(parts[2]);

    const durMins  = activeEntry.duration_minutes ?? 30;
    const rowSpan  = Math.max(1, Math.round(durMins / 30));
    const newStart = rowToTime(overRow);
    const newEnd   = addMinsToTime(newStart, durMins);

    // Clamp: don't allow drop if it would overflow the grid
    if (toMins(newEnd) > toMins("17:30")) return map;

    // Quick client-side check against visible entries of this section
    let state = "valid";
    for (const e of entries) {
      if (e.id === activeEntry.id) continue;
      if (e.day_of_week !== overDay) continue;
      if (!timesOverlap(newStart, newEnd, e.start_time, e.end_time)) continue;
      state = "conflict";
      break;
    }

    // Same subject already on this day (soft warning, doesn't override a time-overlap conflict)
    if (state === "valid" && activeEntry.subject_id) {
      for (const e of entries) {
        if (e.id === activeEntry.id) continue;
        if (e.day_of_week !== overDay) continue;
        if (e.subject_id === activeEntry.subject_id) {
          state = "warn";
          break;
        }
      }
    }

    for (let r = overRow; r < overRow + rowSpan; r++) {
      map.set(`cell-${overDay}-${r}`, state);
    }
    return map;
  }, [activeEntry, overId, entries]);

  function handleDragStart({ active }) {
    setActiveId(active.id);
    document.body.style.userSelect = "none";
  }

  function handleDragOver({ over }) {
    setOverId(over?.id ?? null);
  }

  function handleDragEnd({ active, over }) {
    setActiveId(null);
    setOverId(null);
    document.body.style.userSelect = "";

    if (!over || !activeEntry) return;

    const parts = over.id.split("-");
    if (parts.length < 3) return;
    const newDay = Number(parts[1]);
    const newRow = Number(parts[2]);
    const newStartTime = rowToTime(newRow);
    const durMins      = activeEntry.duration_minutes ?? 30;
    const newEndTime   = addMinsToTime(newStartTime, durMins);

    // Overflow guard
    if (toMins(newEndTime) > toMins("17:30")) return;

    // No-op if dropped on same position
    if (newDay === activeEntry.day_of_week && newStartTime === activeEntry.start_time) return;

    onDrop({ entry: activeEntry, newDayOfWeek: newDay, newStartTime, newEndTime });
  }

  function handleDragCancel() {
    setActiveId(null);
    setOverId(null);
    document.body.style.userSelect = "";
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={handleDragCancel}
    >
      <div className={styles.tableWrap}>
        <div className={styles.grid}>

          {/* ── Row 1: Time corner + Day super-header ── */}
          <div className={styles.timeCorner} style={{ gridRow: "1 / span 2", gridColumn: 1 }}>
            <span className={styles.timeCornerLabel}>Time</span>
          </div>
          <div className={styles.daySuper} style={{ gridRow: 1, gridColumn: "2 / span 6" }}>
            Day
          </div>

          {/* ── Row 2: Day name headers ── */}
          {DAYS.map((day) => {
            const isSat   = day.value === 6;
            const blocked = isSat && saturdayBlocked;
            return (
              <div
                key={day.value}
                className={`${styles.dayHeader} ${isSat ? styles.dayHeaderSat : ""} ${blocked ? styles.dayHeaderBlocked : ""}`}
                style={{ gridColumn: day.col, gridRow: 2 }}
                title={blocked ? "Saturday blocked for this section" : day.label}
              >
                {day.label}
              </div>
            );
          })}

          {/* ── Rows 3–23: Time labels + droppable background cells ── */}
          {TIME_SLOTS.map((slot) => (
            <div key={`row-${slot.row}`} style={{ display: "contents" }}>
              <div
                className={`${styles.timeLabel} ${slot.isHour ? styles.timeLabelHour : ""}`}
                style={{ gridRow: slot.row, gridColumn: 1 }}
              >
                <span className={styles.timeLabelText}>{slot.label}</span>
              </div>
              {DAYS.map((day) => {
                const isSat   = day.value === 6;
                const blocked = isSat && saturdayBlocked;
                const cellId  = `cell-${day.value}-${slot.row}`;
                const dz      = dropZoneMap.get(cellId);
                const dzClass =
                  dz === "valid"    ? styles.dropZoneValid :
                  dz === "conflict" ? styles.dropZoneConflict :
                  dz === "warn"     ? styles.dropZoneWarn : null;

                return (
                  <DropCell
                    key={cellId}
                    id={cellId}
                    baseClass={`${styles.bgCell} ${slot.isHour ? styles.bgCellHour : ""} ${blocked ? styles.bgCellBlocked : ""}`}
                    extraClass={dzClass}
                    style={{ gridRow: slot.row, gridColumn: day.col }}
                  />
                );
              })}
            </div>
          ))}

          {/* ── Draggable schedule blocks ── */}
          {entries.map((entry) => {
            const rowStart = timeToGridRow(entry.start_time);
            const durMins  = entry.duration_minutes
              ?? (toMins(entry.end_time) - toMins(entry.start_time));
            const rowSpan  = Math.max(1, Math.round(durMins / 30));
            const colNum   = entry.day_of_week + 1;
            const isLocked = entry.schedule_status === "published";
            const isDragging = entry.id === activeId;
            const isPending  = pendingIds.has(entry.id);

            return (
              <DraggableBlock
                key={entry.id}
                entry={entry}
                gridRow={`${rowStart} / span ${rowSpan}`}
                gridColumn={colNum}
                isLocked={isLocked}
                isDragging={isDragging}
                isPending={isPending}
                onVenueEdit={onVenueEdit}
              />
            );
          })}

        </div>
      </div>

      {/* ── Ghost that follows the cursor while dragging ── */}
      <DragOverlay dropAnimation={null}>
        {activeEntry ? <DragGhost entry={activeEntry} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
