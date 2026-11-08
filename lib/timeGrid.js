// Shared time-grid math for Manage and the report pages — NOT the
// generation engine (see lib/scheduling/timeSlotUtils.js for that, which
// has its own independent scheduleStart/scheduleEnd pair; the two are
// deliberately independent data paths even though they're normally kept in
// sync by reading the same generation_start_time/generation_end_time
// values). Both the start and end of the day are admin-configurable (see
// lib/schedulingHours.js) — these helpers take dayStartTime/dayEndTime as
// parameters instead of hardcoding either, like the several independent
// copies of this same math used to.

export const GRID_ROW_START = 3; // rows 1-2 are header rows
const DEFAULT_DAY_START_TIME = "07:00";

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function fmtGridTime(totalMins) {
  const h   = Math.floor(totalMins / 60);
  const m   = totalMins % 60;
  const h12 = h % 12 || 12;
  return `${h12}:${m === 0 ? "00" : "30"}`;
}

// Total 30-min data rows between dayStartTime and dayEndTime.
export function getRowCount(dayEndTime, dayStartTime = DEFAULT_DAY_START_TIME) {
  return Math.max(1, Math.round((toMins(dayEndTime) - toMins(dayStartTime)) / 30));
}

export function buildTimeSlots(dayEndTime, dayStartTime = DEFAULT_DAY_START_TIME) {
  const startBase = toMins(dayStartTime);
  const count = getRowCount(dayEndTime, dayStartTime);
  return Array.from({ length: count }, (_, i) => {
    const startMins = startBase + i * 30;
    const endMins   = startMins + 30;
    return {
      label:  `${fmtGridTime(startMins)} -${fmtGridTime(endMins)}`,
      isHour: startMins % 60 === 0,
      row:    i + GRID_ROW_START,
    };
  });
}

// Row index -> "HH:MM" start time. Purely a function of the start and the
// row offset — doesn't need dayEndTime.
export function rowToTime(row, dayStartTime = DEFAULT_DAY_START_TIME) {
  const slotIndex = row - GRID_ROW_START;
  const total = toMins(dayStartTime) + slotIndex * 30;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function timeToGridRow(timeStr, dayEndTime, dayStartTime = DEFAULT_DAY_START_TIME) {
  const startBase = toMins(dayStartTime);
  const slotIndex = Math.round((toMins(timeStr) - startBase) / 30);
  // One past the last valid data row — same clamp ceiling the original
  // hardcoded "24" meant (GRID_ROW_START=3 + rowCount=21 for the 07:00-17:30 default).
  const rowCeiling = GRID_ROW_START + getRowCount(dayEndTime, dayStartTime);
  return Math.max(GRID_ROW_START, Math.min(slotIndex + GRID_ROW_START, rowCeiling));
}

// Merged "H:00 -H:00" label for one hour, used only by the rendering
// layer when grid_hourly_view is on — buildTimeSlots/rowToTime/
// timeToGridRow/getRowCount/GRID_ROW_START all stay untouched and remain
// the single source of truth for row math; this just formats a wider
// label for display.
export function buildHourLabel(row, dayStartTime = DEFAULT_DAY_START_TIME) {
  const startMins = toMins(rowToTime(row, dayStartTime));
  return `${fmtGridTime(startMins)} -${fmtGridTime(startMins + 60)}`;
}
