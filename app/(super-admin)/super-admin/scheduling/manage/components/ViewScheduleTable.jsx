"use client";
import styles from "../page.module.css";
import { colorForSubject, formatTeacherShortName } from "./ScheduleBlock";
import { buildTimeSlots, timeToGridRow } from "../../../../../../lib/timeGrid.js";

const DAYS = [
  { label: "Monday",    col: 2, value: 1 },
  { label: "Tuesday",   col: 3, value: 2 },
  { label: "Wednesday", col: 4, value: 3 },
  { label: "Thursday",  col: 5, value: 4 },
  { label: "Friday",    col: 6, value: 5 },
  { label: "Saturday",  col: 7, value: 6 },
];

function toMins(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

// Read-only weekly grid for one teacher's or one room's full-term schedule
// (every section, not just whatever section Manage currently has open).
// `mode` picks which secondary label a block shows — the identity already
// fixed by the modal's own header (teacher name, or room name) doesn't need
// repeating on every block, so the other side shows instead: venue name in
// "teacher" mode, teacher short name in "room" mode. Section code always
// shows, since a cross-section view is the whole point of this table.
export default function ViewScheduleTable({ entries, dayEndTime, dayStartTime = "07:00", mode }) {
  const TIME_SLOTS = buildTimeSlots(dayEndTime, dayStartTime);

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

        {TIME_SLOTS.map((slot) => (
          <div key={`row-${slot.row}`} style={{ display: "contents" }}>
            <div
              className={`${styles.timeLabel} ${slot.isHour ? styles.timeLabelHour : ""}`}
              style={{ gridRow: slot.row, gridColumn: 1 }}
            >
              <span className={styles.timeLabelText}>{slot.label}</span>
            </div>
            {DAYS.map((day) => (
              <div
                key={`bg-${slot.row}-${day.value}`}
                className={`${styles.bgCell} ${slot.isHour ? styles.bgCellHour : ""}`}
                style={{ gridRow: slot.row, gridColumn: day.col }}
              />
            ))}
          </div>
        ))}

        {entries.map((entry) => {
          const rowStart = timeToGridRow(entry.start_time, dayEndTime, dayStartTime);
          const durMins  = entry.duration_minutes ?? (toMins(entry.end_time) - toMins(entry.start_time));
          const rowSpan  = Math.max(1, Math.round(durMins / 30));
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
