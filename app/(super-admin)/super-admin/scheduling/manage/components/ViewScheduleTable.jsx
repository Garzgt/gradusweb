"use client";
import styles from "../page.module.css";
import { colorForSubject, formatTeacherShortName } from "./ScheduleBlock";
import { buildTimeSlots, timeToGridRow, GRID_ROW_START, buildHourLabel } from "../../../../../../lib/timeGrid.js";

const DAYS = [
  { label: "Monday",    col: 2, value: 1 },
  { label: "Tuesday",   col: 3, value: 2 },
  { label: "Wednesday", col: 4, value: 3 },
  { label: "Thursday",  col: 5, value: 4 },
  { label: "Friday",    col: 6, value: 5 },
  { label: "Saturday",  col: 7, value: 6 },
];

// Read-only weekly grid for one teacher's or one room's full-term schedule
// (every section, not just whatever section Manage currently has open).
// `mode` picks which secondary label a block shows — the identity already
// fixed by the modal's own header (teacher name, or room name) doesn't need
// repeating on every block, so the other side shows instead: venue name in
// "teacher" mode, teacher short name in "room" mode. Section code always
// shows, since a cross-section view is the whole point of this table.
// dayStartTime/dayEndTime here are already the DISPLAY bounds — the
// caller (ManagePanel.jsx) passes getTermScheduleDisplayBounds' result,
// reconstructed from the whole term's actual schedule_entries, not the
// live Generation Start/End Time config and not just this teacher/room's
// own entries. No further derivation needed in this component.
export default function ViewScheduleTable({ entries, dayEndTime = "17:30", dayStartTime = "07:00", mode, gridHourlyView = false }) {
  const TIME_SLOTS = buildTimeSlots(dayEndTime, dayStartTime);
  // Last real row index — used by canMerge below to detect the trailing-
  // orphan case (an isHour row with no next row to merge into).
  const lastRow = GRID_ROW_START + TIME_SLOTS.length - 1;

  return (
    <div className={styles.tableWrap}>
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

          // The merged label is rendered separately below, spanning both
          // real rows, so it centers across the full merged box instead of
          // just this row's own 25px half — see DraggableScheduleTable.jsx's
          // matching comment.
          const labelText = !gridHourlyView
            ? slot.label
            : canMerge
              ? ""
              : (slot.isHour || slot.row === GRID_ROW_START ? slot.label : "");

          return (
            <div key={`row-${slot.row}`} style={{ display: "contents" }}>
              <div
                className={`${styles.timeLabel} ${timeLabelHourClass}`}
                style={{ gridRow: slot.row, gridColumn: 1 }}
              >
                <span className={styles.timeLabelText}>{labelText}</span>
              </div>
              {gridHourlyView && canMerge && (
                <div
                  className={styles.timeLabelMerged}
                  style={{ gridRow: `${slot.row} / span 2`, gridColumn: 1 }}
                >
                  <span className={styles.timeLabelText}>{buildHourLabel(slot.row, dayStartTime)}</span>
                </div>
              )}
              {DAYS.map((day) => (
                <div
                  key={`bg-${slot.row}-${day.value}`}
                  className={`${styles.bgCell} ${bgCellHourClass}`}
                  style={{ gridRow: slot.row, gridColumn: day.col }}
                />
              ))}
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

          return (
            <div
              key={entry.id}
              className={`${styles.block} ${hasConflict ? styles.blockConflict : ""} ${entry.is_manual ? styles.blockManual : ""}`}
              style={{
                gridRow:         `${rowStart} / span ${rowSpan}`,
                gridColumn:      colNum,
                backgroundColor: color.bg,
                borderColor:     hasConflict ? "#dc2626" : "#111111",
                color:           "#111111",
              }}
              title={`${entry.subjects?.title ?? "—"} · ${sectionCode} · ${entry.start_time}–${entry.end_time}`}
            >
              {hasConflict && <span className={styles.blockConflictDot} />}
              <span className={styles.blockCode}>{entry.subjects?.subject_code ?? "—"}</span>
              <span className={styles.blockSection}>{sectionCode}</span>
              <span className={styles.blockVenue}>{secondary}</span>
            </div>
          );
        })}

      </div>
    </div>
  );
}
