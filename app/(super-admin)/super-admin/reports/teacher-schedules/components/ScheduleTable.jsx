"use client";
import styles from "../page.module.css";
import ScheduleBlock from "./ScheduleBlock";
import { buildTimeSlots, timeToGridRow, GRID_ROW_START, buildHourLabel } from "../../../../../../lib/timeGrid.js";

const DAYS = [
  { label: "Monday",    col: 2, value: 1 },
  { label: "Tuesday",   col: 3, value: 2 },
  { label: "Wednesday", col: 4, value: 3 },
  { label: "Thursday",  col: 5, value: 4 },
  { label: "Friday",    col: 6, value: 5 },
  { label: "Saturday",  col: 7, value: 6 },
];

// dayStartTime/dayEndTime here are already the DISPLAY bounds — the
// service layer passes getTermScheduleDisplayBounds' result, reconstructed
// from the whole term's actual schedule_entries, not the live Generation
// Start/End Time config and not just this one teacher/section/venue's own
// entries. No further derivation needed in this component.
export default function ScheduleTable({ entries, breaks = [], dayEndTime = "17:30", dayStartTime = "07:00", gridHourlyView = false }) {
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
          <div
            key={day.value}
            className={styles.dayHeader}
            style={{ gridColumn: day.col, gridRow: 2 }}
          >
            {day.label}
          </div>
        ))}

        {TIME_SLOTS.map((slot) => {
          // See Manage's DraggableScheduleTable.jsx/ViewScheduleTable.jsx
          // for the full "border-bottom falls on the NEXT boundary, not
          // this row's own start" geometry explanation — merging a pair
          // into one hour box means suppressing the isHour row's own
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
          // just this row's own 25px half.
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
          // matching comment in Manage's DraggableScheduleTable.jsx.
          const rowEndExclusive = timeToGridRow(entry.end_time, dayEndTime, dayStartTime);
          const rowSpan  = Math.max(1, rowEndExclusive - rowStart);
          const colNum   = entry.day_of_week + 1;
          return (
            <ScheduleBlock
              key={entry.id}
              entry={entry}
              style={{ gridRow: `${rowStart} / span ${rowSpan}`, gridColumn: colNum }}
            />
          );
        })}

        {breaks.map((brk) => {
          const rowStart = timeToGridRow(brk.start_time, dayEndTime, dayStartTime);
          const rowEndExclusive = timeToGridRow(brk.end_time, dayEndTime, dayStartTime);
          const rowSpan = Math.max(1, rowEndExclusive - rowStart);
          if (rowSpan <= 0 || rowStart > lastRow) return null;
          const gridRow = `${rowStart} / span ${rowSpan}`;
          const gridColumn = brk.day_of_week + 1;
          return (
            <div
              key={brk.id}
              className={styles.breakBlock}
              style={{ gridRow, gridColumn }}
              title={`Break time · ${brk.start_time}–${brk.end_time}`}
            >
              <span className={styles.breakBlockLabel}>Break Time</span>
            </div>
          );
        })}

      </div>
    </div>
  );
}
