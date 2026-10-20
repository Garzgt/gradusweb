// Shared time-grid math for Manage and the report pages — NOT the
// generation engine (see lib/scheduling/timeSlotUtils.js for that, which
// stays on its own fixed 07:00-17:30 window regardless of what admins
// configure here; the two are deliberately independent). The day's start is
// always 07:00 — only the end time is ever admin-configurable (see
// lib/schedulingHours.js) — so these helpers take dayEndTime as a
// parameter instead of hardcoding it like the several independent copies
// of this same math used to.

export const GRID_ROW_START = 3; // rows 1-2 are header rows
const DAY_START_MINS = 7 * 60;   // 07:00, fixed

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

// Total 30-min data rows between 07:00 and dayEndTime.
export function getRowCount(dayEndTime) {
  return Math.max(1, Math.round((toMins(dayEndTime) - DAY_START_MINS) / 30));
}

export function buildTimeSlots(dayEndTime) {
  const count = getRowCount(dayEndTime);
  return Array.from({ length: count }, (_, i) => {
    const startMins = DAY_START_MINS + i * 30;
    const endMins   = startMins + 30;
    return {
      label:  `${fmtGridTime(startMins)} -${fmtGridTime(endMins)}`,
      isHour: startMins % 60 === 0,
      row:    i + GRID_ROW_START,
    };
  });
}

// Row index -> "HH:MM" start time. Doesn't need dayEndTime — purely a
// function of the (fixed) start and the row offset.
export function rowToTime(row) {
  const slotIndex = row - GRID_ROW_START;
  const total = DAY_START_MINS + slotIndex * 30;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function timeToGridRow(timeStr, dayEndTime) {
  const [h, m] = timeStr.split(":").map(Number);
  const slotIndex = (h - 7) * 2 + (m >= 30 ? 1 : 0);
  // One past the last valid data row — same clamp ceiling the original
  // hardcoded "24" meant (GRID_ROW_START=3 + rowCount=21 for the 17:30 default).
  const rowCeiling = GRID_ROW_START + getRowCount(dayEndTime);
  return Math.max(GRID_ROW_START, Math.min(slotIndex + GRID_ROW_START, rowCeiling));
}
