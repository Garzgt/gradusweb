// GRADUS scheduling — time grid constants and utilities
// Days stored as integers: 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
// Grid: 07:00–17:30, 30-min intervals, 21 slots

export const SCHEDULE_START  = '07:00';
export const SCHEDULE_END    = '17:30';
export const INTERVAL_MINS   = 30;

export const DAYS_OF_WEEK = [1, 2, 3, 4, 5, 6];
export const DAYS_MON_FRI = [1, 2, 3, 4, 5];

// ── Time conversion ───────────────────────────────────────────

export function timeToMinutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addMinutesToTime(time, minutes) {
  return minutesToTime(timeToMinutes(time) + minutes);
}

export function getEndTime(startTime, durationHours) {
  return addMinutesToTime(startTime, durationHours * 60);
}

export function getDurationMinutes(startTime, endTime) {
  return timeToMinutes(endTime) - timeToMinutes(startTime);
}

// ── Bounds & overlap ──────────────────────────────────────────

export function isWithinScheduleBounds(startTime, endTime) {
  const startMins  = timeToMinutes(startTime);
  const endMins    = timeToMinutes(endTime);
  const schedStart = timeToMinutes(SCHEDULE_START);
  const schedEnd   = timeToMinutes(SCHEDULE_END);
  return startMins >= schedStart && endMins <= schedEnd;
}

// Returns true when the two ranges overlap (touching boundaries do NOT overlap)
export function isTimeOverlap(startA, endA, startB, endB) {
  return timeToMinutes(startA) < timeToMinutes(endB) &&
         timeToMinutes(endA)   > timeToMinutes(startB);
}

// occupiedSlots = [{ start_time, end_time }, ...]
export function isSlotFree(startTime, endTime, occupiedSlots) {
  return !occupiedSlots.some((slot) =>
    isTimeOverlap(startTime, endTime, slot.start_time, slot.end_time)
  );
}

// ── Slot generation ───────────────────────────────────────────

// All valid {start, end} blocks of durationHours that fit within the grid
export function generateValidTimeBlocks(durationHours) {
  const blocks      = [];
  const startMins   = timeToMinutes(SCHEDULE_START);
  const endMins     = timeToMinutes(SCHEDULE_END);
  const durMins     = durationHours * 60;

  for (let m = startMins; m + durMins <= endMins; m += INTERVAL_MINS) {
    blocks.push({
      start: minutesToTime(m),
      end:   minutesToTime(m + durMins),
    });
  }

  return blocks;
}

// All free blocks of durationHours on a day given occupied slots
export function findFreeSlots(durationHours, occupiedSlots) {
  return generateValidTimeBlocks(durationHours).filter(({ start, end }) =>
    isSlotFree(start, end, occupiedSlots) &&
    isWithinScheduleBounds(start, end)
  );
}

// ── Saturday / day helpers ────────────────────────────────────

// Year 1 is always Saturday-blocked (NSTP day)
export function isSaturdayAllowed(yearLevel) {
  return Number(yearLevel) !== 1;
}

// Returns integer days allowed for a year level
export function getAllowedDays(yearLevel) {
  return Number(yearLevel) === 1 ? [...DAYS_MON_FRI] : [...DAYS_OF_WEEK];
}
