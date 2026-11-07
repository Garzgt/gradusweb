"use client";
import styles from "../page.module.css";
import ScheduleBlock from "./ScheduleBlock";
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

export default function ScheduleTable({ entries, blockedDays, dayEndTime = "17:30", dayStartTime = "07:00" }) {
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

        {DAYS.map((day) => {
          const isSat   = day.value === 6;
          const blocked = (blockedDays || []).includes(day.value);
          return (
            <div
              key={day.value}
              className={`${styles.dayHeader} ${isSat ? styles.dayHeaderSat : ""} ${blocked ? styles.dayHeaderBlocked : ""}`}
              style={{ gridColumn: day.col, gridRow: 2 }}
              title={blocked ? `${day.label} is blocked for this section` : day.label}
            >
              {day.label}
            </div>
          );
        })}

        {TIME_SLOTS.map((slot) => (
          <div key={`row-${slot.row}`} style={{ display: "contents" }}>
            <div
              className={`${styles.timeLabel} ${slot.isHour ? styles.timeLabelHour : ""}`}
              style={{ gridRow: slot.row, gridColumn: 1 }}
            >
              <span className={styles.timeLabelText}>{slot.label}</span>
            </div>
            {DAYS.map((day) => {
              const blocked = (blockedDays || []).includes(day.value);
              return (
                <div
                  key={`bg-${slot.row}-${day.value}`}
                  className={`${styles.bgCell} ${slot.isHour ? styles.bgCellHour : ""} ${blocked ? styles.bgCellBlocked : ""}`}
                  style={{ gridRow: slot.row, gridColumn: day.col }}
                />
              );
            })}
          </div>
        ))}

        {entries.map((entry) => {
          const rowStart = timeToGridRow(entry.start_time, dayEndTime, dayStartTime);
          const durMins  = entry.duration_minutes ?? (toMins(entry.end_time) - toMins(entry.start_time));
          const rowSpan  = Math.max(1, Math.round(durMins / 30));
          const colNum   = entry.day_of_week + 1;
          return (
            <ScheduleBlock
              key={entry.id}
              entry={entry}
              style={{ gridRow: `${rowStart} / span ${rowSpan}`, gridColumn: colNum }}
            />
          );
        })}

      </div>
    </div>
  );
}
