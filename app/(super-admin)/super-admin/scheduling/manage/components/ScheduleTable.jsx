"use client";
import styles from "../page.module.css";
import ScheduleBlock from "./ScheduleBlock";

const DAYS = [
  { label: "Monday",    col: 2, value: 1 },
  { label: "Tuesday",   col: 3, value: 2 },
  { label: "Wednesday", col: 4, value: 3 },
  { label: "Thursday",  col: 5, value: 4 },
  { label: "Friday",    col: 6, value: 5 },
  { label: "Saturday",  col: 7, value: 6 },
];

/* 21 slots: 07:00 → 17:00 (last slot ends at 17:30) */
function fmt12(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  const h12 = h % 12 || 12;
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h12}:${m === 0 ? "00" : "30"} ${ampm}`;
}

const TIME_SLOTS = Array.from({ length: 21 }, (_, i) => {
  const startMins = 7 * 60 + i * 30;
  const endMins   = startMins + 30;
  return {
    startLabel: fmt12(startMins),
    endLabel:   fmt12(endMins),
    isHour:     startMins % 60 === 0,
    row:        i + 3,  /* rows 3–23, after 2 header rows */
  };
});

function toMins(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

/* Map "HH:MM" → CSS grid row (rows 3–23) */
function timeToGridRow(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const slotIndex = (h - 7) * 2 + (m >= 30 ? 1 : 0);
  return Math.max(3, Math.min(slotIndex + 3, 24));
}

export default function ScheduleTable({ entries, saturdayBlocked, onEntryClick }) {
  return (
    <div className={styles.tableWrap}>
      <div className={styles.grid}>

        {/* ── Row 1: "Time" corner (spans 2 header rows) + "Day" super-header ── */}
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
            >
              {day.label}
              {blocked && <span className={styles.dayHeaderBlockedNote}>blocked</span>}
            </div>
          );
        })}

        {/* ── Rows 3–23: Time labels + background cells ── */}
        {TIME_SLOTS.map((slot) => (
          <div key={`row-${slot.row}`} style={{ display: "contents" }}>
            <div
              className={`${styles.timeLabel} ${slot.isHour ? styles.timeLabelHour : ""}`}
              style={{ gridRow: slot.row, gridColumn: 1 }}
            >
              <span className={styles.timeLabelStart}>{slot.startLabel}</span>
              <span className={styles.timeLabelEnd}>{slot.endLabel}</span>
            </div>
            {DAYS.map((day) => {
              const isSat   = day.value === 6;
              const blocked = isSat && saturdayBlocked;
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

        {/* ── Schedule entry blocks ── */}
        {entries.map((entry) => {
          const rowStart  = timeToGridRow(entry.start_time);
          const durMins   = entry.duration_minutes
            ?? (toMins(entry.end_time) - toMins(entry.start_time));
          const rowSpan   = Math.max(1, Math.round(durMins / 30));
          const colNum    = entry.day_of_week + 1;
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
