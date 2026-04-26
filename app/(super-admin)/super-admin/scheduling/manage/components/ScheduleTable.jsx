"use client";
import styles from "../page.module.css";
import ScheduleBlock from "./ScheduleBlock";

const DAYS = [
  { label: "Mon", col: 2, value: 1 },
  { label: "Tue", col: 3, value: 2 },
  { label: "Wed", col: 4, value: 3 },
  { label: "Thu", col: 5, value: 4 },
  { label: "Fri", col: 6, value: 5 },
  { label: "Sat", col: 7, value: 6 },
];

/* 28 slots: 07:00 → 20:30 */
const TIME_SLOTS = Array.from({ length: 28 }, (_, i) => {
  const totalMins = 7 * 60 + i * 30;
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return {
    label: `${String(h).padStart(2, "0")}:${m === 0 ? "00" : "30"}`,
    isHour: m === 0,
    row: i + 2,
  };
});

function timeToGridRow(timeStr) {
  const parts = timeStr.split(":");
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  const slotIndex = (h - 7) * 2 + (m >= 30 ? 1 : 0);
  return Math.max(2, Math.min(slotIndex + 2, 29));
}

export default function ScheduleTable({ entries, saturdayBlocked, onEntryClick }) {
  return (
    <div className={styles.tableWrap}>
      <div className={styles.grid}>

        {/* Corner */}
        <div className={styles.timeCorner} />

        {/* Day headers */}
        {DAYS.map((day) => {
          const isSat = day.value === 6;
          const blocked = isSat && saturdayBlocked;
          return (
            <div
              key={day.value}
              className={`${styles.dayHeader} ${isSat ? styles.dayHeaderSat : ""} ${blocked ? styles.dayHeaderBlocked : ""}`}
              style={{ gridColumn: day.col, gridRow: 1 }}
            >
              {day.label}
              {blocked && <span className={styles.dayHeaderBlockedNote}>blocked</span>}
            </div>
          );
        })}

        {/* Time labels + background cells */}
        {TIME_SLOTS.map((slot) => (
          <>
            <div
              key={`t-${slot.row}`}
              className={`${styles.timeLabel} ${slot.isHour ? "" : styles.timeLabelHalf}`}
              style={{ gridRow: slot.row }}
            >
              {slot.label}
            </div>
            {DAYS.map((day) => {
              const isSat = day.value === 6;
              const blocked = isSat && saturdayBlocked;
              return (
                <div
                  key={`bg-${slot.row}-${day.value}`}
                  className={`${styles.bgCell} ${slot.isHour ? styles.bgCellHour : ""} ${blocked ? styles.bgCellBlocked : ""}`}
                  style={{ gridRow: slot.row, gridColumn: day.col }}
                />
              );
            })}
          </>
        ))}

        {/* Schedule entry blocks */}
        {entries.map((entry) => {
          const rowStart = timeToGridRow(entry.start_time);
          const rowSpan  = Math.max(1, Math.round((entry.duration_minutes ?? 30) / 30));
          const colNum   = entry.day_of_week + 1;
          return (
            <ScheduleBlock
              key={entry.id}
              entry={entry}
              style={{ gridRow: `${rowStart} / span ${rowSpan}`, gridColumn: colNum }}
              onClick={() => onEntryClick?.(entry)}
            />
          );
        })}

      </div>
    </div>
  );
}
