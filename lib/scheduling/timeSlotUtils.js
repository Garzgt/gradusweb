// GRADUS scheduling — time grid constants and utilities
// Days stored as integers: 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
// Grid: 07:00–17:30, 30-min intervals, 21 slots

export const SCHEDULE_START  = '07:00';
export const SCHEDULE_END    = '17:30';
export const INTERVAL_MINS   = 30;

export const DAYS_OF_WEEK = [1, 2, 3, 4, 5, 6];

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

// scheduleEnd defaults to the module constant so every existing caller that
// doesn't pass it keeps today's exact 07:00-17:30 behavior — only a caller
// that explicitly passes a later bound (the admin-configurable generation
// end time, see lib/schedulingHours.js) ever sees a different window.
export function isWithinScheduleBounds(startTime, endTime, scheduleEnd = SCHEDULE_END) {
  const startMins  = timeToMinutes(startTime);
  const endMins    = timeToMinutes(endTime);
  const schedStart = timeToMinutes(SCHEDULE_START);
  const schedEnd   = timeToMinutes(scheduleEnd);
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
export function generateValidTimeBlocks(durationHours, scheduleEnd = SCHEDULE_END) {
  const blocks      = [];
  const startMins   = timeToMinutes(SCHEDULE_START);
  const endMins     = timeToMinutes(scheduleEnd);
  const durMins     = durationHours * 60;

  for (let m = startMins; m + durMins <= endMins; m += INTERVAL_MINS) {
    blocks.push({
      start: minutesToTime(m),
      end:   minutesToTime(m + durMins),
    });
  }

  return blocks;
}

// "Early Start, Early End" (admin-configurable, see lib/schedulingHours.js's
// getEarlyDayCutoffEnabled/getEarlyDayCutoffTime): when a section already
// has (or is about to have) a class starting at exactly SCHEDULE_START on a
// day, nothing for that same section may be IN SESSION at/after
// earlyDayCutoff on that same day. Checked by END time, not start time — a
// class that starts before the cutoff but runs past it (e.g. 1:00-4:00 PM
// against a 3:00 PM cutoff) is just as much a violation as one that starts
// late. Bidirectional and order-independent: a 7am entry already present
// means nothing (including the candidate) may end past cutoff; a late
// entry already present (by the same end-time test) blocks a 7am
// candidate. timeToMinutes used throughout since DB-sourced entries carry
// "HH:MM:SS" while in-memory blueprint slots carry "HH:MM".
function violatesEarlyDayCutoff(startTime, endTime, occupiedSlots, earlyDayCutoff) {
  if (!earlyDayCutoff) return false;
  const cutoffMins         = timeToMinutes(earlyDayCutoff);
  const scheduleStartMins  = timeToMinutes(SCHEDULE_START);
  const candidateStartMins = timeToMinutes(startTime);
  const candidateEndMins   = timeToMinutes(endTime);

  const candidateIsSevenAm = candidateStartMins === scheduleStartMins;
  const hasSevenAmEntry = candidateIsSevenAm ||
    occupiedSlots.some((s) => timeToMinutes(s.start_time) === scheduleStartMins);
  if (!hasSevenAmEntry) return false;

  if (candidateEndMins > cutoffMins) return true;
  if (occupiedSlots.some((s) => timeToMinutes(s.end_time) > cutoffMins)) return true;

  return false;
}

// All free blocks of durationHours on a day given occupied slots.
// earlyDayCutoff defaults to null so every existing caller that doesn't
// pass it keeps today's exact behavior — only a caller that explicitly
// passes the admin-configured cutoff ever sees a different filter.
export function findFreeSlots(durationHours, occupiedSlots, scheduleEnd = SCHEDULE_END, earlyDayCutoff = null) {
  return generateValidTimeBlocks(durationHours, scheduleEnd).filter(({ start, end }) =>
    isSlotFree(start, end, occupiedSlots) &&
    isWithinScheduleBounds(start, end, scheduleEnd) &&
    !violatesEarlyDayCutoff(start, end, occupiedSlots, earlyDayCutoff)
  );
}

