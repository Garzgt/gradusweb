// GRADUS scheduling — section, teacher, and venue restriction helpers

import {
  DAYS_OF_WEEK,
  timeToMinutes,
  isTimeOverlap,
} from './timeSlotUtils.js';

// ── Subject skip ──────────────────────────────────────────────

export function shouldSkipSubject(subject) {
  return subject.subject_type === 'nstp';
}

// ── Section day-blocking rules ─────────────────────────────────
// Admin selects, per section, which of Mon(1)–Sat(6) are blocked
// (sections.blocked_days). No year-level special-casing.

export function getBlockedDaysForSection(section) {
  const raw = Array.isArray(section?.blocked_days) ? section.blocked_days : [];
  return new Set(raw.map((d) => Number(d)).filter((d) => Number.isFinite(d)));
}

export function isDayBlockedForSection(section, day) {
  return getBlockedDaysForSection(section).has(Number(day));
}

export function getAllowedDaysForSection(section) {
  const blocked = getBlockedDaysForSection(section);
  return DAYS_OF_WEEK.filter((d) => !blocked.has(d));
}

export function getSectionMaxClassDaysPerWeek(section) {
  const raw = Number(section?.max_class_days_per_week);
  if (!Number.isFinite(raw)) return null;

  const capped = Math.max(1, Math.min(6, Math.trunc(raw)));
  const openDays = DAYS_OF_WEEK.length - getBlockedDaysForSection(section).size;
  return Math.min(capped, openDays);
}

export function getSectionScheduledDays(sectionId, existingEntries = [], idx = null) {
  if (idx?.bySection) {
    const entries = idx.bySection.get(sectionId) || [];
    return new Set(entries.map((e) => Number(e.day)).filter((d) => Number.isFinite(d)));
  }
  return new Set(
    (existingEntries || [])
      .filter((entry) => entry.section_id === sectionId)
      .map((entry) => Number(entry.day))
      .filter((day) => Number.isFinite(day))
  );
}

// Section day-cap (Setup → Weekly Class Days) is a hard ceiling — it has no
// override option, unlike the teacher max-days cap, which callers may relax
// via options.ignoreMaxDays. A subject that can't fit within the cap is left
// unscheduled rather than allowed to silently exceed it.
export function isDayAllowedForSection(section, day, existingEntries = [], options = {}, idx = null) {
  const dayNumber = Number(day);
  const allowedDays = getAllowedDaysForSection(section);
  if (!allowedDays.includes(dayNumber)) return false;

  const maxClassDaysPerWeek = getSectionMaxClassDaysPerWeek(section);
  if (!maxClassDaysPerWeek || !section?.id) return true;

  const scheduledDays = getSectionScheduledDays(section.id, existingEntries, idx);
  if (scheduledDays.has(dayNumber)) return true;

  return scheduledDays.size < maxClassDaysPerWeek;
}

export function filterDaysBySectionDayCap(section, days = [], existingEntries = [], options = {}, idx = null) {
  return (days || []).filter((day) => isDayAllowedForSection(section, day, existingEntries, options, idx));
}

// ── Teacher availability ──────────────────────────────────────

// availability rows: { teacher_id, day_of_week (integer), start_time, end_time }

function getAvailabilityRowsForTeacher(teacherId, availability, idx = null) {
  if (idx?.availabilityByTeacher) return idx.availabilityByTeacher.get(teacherId) || [];
  return (availability || []).filter((row) => row.teacher_id === teacherId);
}

export function isTeacherAvailableOnDay(teacherId, day, availability, idx = null) {
  if (!availability || availability.length === 0) return true; // no rows = any time
  const rows = getAvailabilityRowsForTeacher(teacherId, availability, idx);
  if (rows.length === 0) return true; // teacher has no rows => default to open
  return rows.some((row) => Number(row.day_of_week) === Number(day));
}

export function getTeacherAvailabilityWindow(teacherId, day, availability, idx = null) {
  if (!availability || availability.length === 0) return null;
  const rows = getAvailabilityRowsForTeacher(teacherId, availability, idx);
  if (rows.length === 0) return null;
  return rows.find((row) => Number(row.day_of_week) === Number(day)) || null;
}

// ignoreWindow (admin-configurable, see lib/schedulingHours.js's
// getIgnoreTeacherWindow) lets a teacher be scheduled outside their own
// configured window, both earlier than their start and later than their
// end — the global schedule bounds (findFreeSlots' scheduleStart/scheduleEnd)
// are still enforced separately, so this just removes the per-teacher cap
// without removing the day's actual floor/ceiling. Breaks are never
// affected by this flag — only the two window-bound comparisons are.
// ignoreBreaks (last resort only — see engine.js's runBreakOverlapFallbackRescue)
// lets a specific retry cross a break; the caller is responsible for only
// setting this true for a teacher who's actually opted in
// (teachers.break_override_enabled) — this function itself has no opinion
// on who's allowed, it just applies whatever the caller decided.
export function isWithinTeacherAvailability(teacherId, day, startTime, endTime, availability, idx = null, ignoreWindow = false, ignoreBreaks = false) {
  if (!availability || availability.length === 0) return true; // no rows = available any time
  const rows = getAvailabilityRowsForTeacher(teacherId, availability, idx);
  if (rows.length === 0) return true; // teacher has no rows => default to open
  const window = rows.find((row) => Number(row.day_of_week) === Number(day)) || null;
  if (!window) return false;

  const slotStart  = timeToMinutes(startTime);
  const slotEnd    = timeToMinutes(endTime);
  const availStart = timeToMinutes(window.start_time);
  const availEnd   = timeToMinutes(window.end_time);

  if (!ignoreWindow && slotStart < availStart) return false;
  if (!ignoreWindow && slotEnd > availEnd) return false;

  if (!ignoreBreaks) {
    const breaks = window.breaks ?? [];
    if (breaks.some((b) => isTimeOverlap(startTime, endTime, b.start_time, b.end_time))) return false;
  }

  return true;
}

// Returns the specific break row overlapping the given time, or null — lets a
// caller distinguish "break overlap" from "outside window hours" (both make
// isWithinTeacherAvailability return false) when the two need different UI treatment.
export function getOverlappingTeacherBreak(teacherId, day, startTime, endTime, availability, idx = null) {
  if (!availability || availability.length === 0) return null;
  const rows = getAvailabilityRowsForTeacher(teacherId, availability, idx);
  const window = rows.find((row) => Number(row.day_of_week) === Number(day)) || null;
  if (!window) return null;
  const breaks = window.breaks ?? [];
  return breaks.find((b) => isTimeOverlap(startTime, endTime, b.start_time, b.end_time)) || null;
}

export function getTeacherAvailableDays(teacherId, availability, idx = null) {
  if (!availability || availability.length === 0) return [...DAYS_OF_WEEK];
  const rows = getAvailabilityRowsForTeacher(teacherId, availability, idx);
  if (rows.length === 0) return [...DAYS_OF_WEEK];
  return rows.map((row) => Number(row.day_of_week));
}

// Days valid for both teacher and section
export function getValidDaysForAssignment(teacherId, section, availability, idx = null) {
  const teacherDays = getTeacherAvailableDays(teacherId, availability, idx);
  const sectionDays = getAllowedDaysForSection(section);
  return sectionDays.filter((d) => teacherDays.includes(d));
}

// ── Teacher load limits ───────────────────────────────────────

export function getTeacherScheduledDays(teacherId, existingEntries, idx = null) {
  if (idx?.teacherDays) return idx.teacherDays.get(teacherId)?.size || 0;
  const days = existingEntries
    .filter((e) => e.teacher_id === teacherId)
    .map((e) => Number(e.day));
  return new Set(days).size;
}

export function isTeacherWithinMaxDays(teacherId, maxTeachingDays, existingEntries, idx = null) {
  if (!maxTeachingDays) return true;
  const count = idx?.teacherDays
    ? (idx.teacherDays.get(teacherId)?.size || 0)
    : getTeacherScheduledDays(teacherId, existingEntries);
  return count < Number(maxTeachingDays);
}

// Units counted once per section+subject pair (multi-session subjects)
export function getTeacherCurrentLoad(teacherId, existingEntries, idx = null) {
  if (idx?.teacherLoad) return idx.teacherLoad.get(teacherId)?.units || 0;
  const counted = new Set();
  let total = 0;
  for (const entry of existingEntries) {
    if (entry.teacher_id !== teacherId) continue;
    const key = `${entry.section_id}_${entry.subject_id}`;
    if (counted.has(key)) continue;
    counted.add(key);
    total += Number(entry.subject?.credit_units || 0);
  }
  return total;
}

export function isTeacherWithinMaxLoad(teacherId, maxLoadUnits, unitsToAdd, existingEntries, idx = null) {
  if (!maxLoadUnits) return true;
  const current = getTeacherCurrentLoad(teacherId, existingEntries, idx);
  return current + unitsToAdd <= Number(maxLoadUnits);
}

// ── Teacher qualification ─────────────────────────────────────

export function isTeacherQualifiedForSubject(teacherId, subjectId, termId, assignments, idx = null) {
  if (idx?.assignmentSet) return idx.assignmentSet.has(`${teacherId}|${subjectId}`);
  return assignments.some(
    (a) =>
      a.teacher_id === teacherId &&
      a.subject_id === subjectId &&
      a.term_id    === termId
  );
}

export function getQualifiedTeachers(subjectId, termId, assignments, idx = null) {
  if (idx?.qualifiedBySubject) return idx.qualifiedBySubject.get(subjectId) || [];
  return assignments
    .filter((a) => a.subject_id === subjectId && a.term_id === termId)
    .map((a) => a.teacher_id);
}

// ── Venue program restrictions ────────────────────────────────
// blocked = program CANNOT use this venue
// allowed = ONLY these programs can use this venue

export const VENUE_PROGRAM_RESTRICTIONS = {
  'COMLAB 1'     : { allowed: ['BSIT', 'BSHM'] },
  'COMLAB 2'     : { allowed: ['BSIT', 'BSHM'] },
  'CL 1'         : { allowed: ['BSIT', 'BSHM'] },
  'CL 2'         : { allowed: ['BSIT', 'BSHM'] },
  'KITCHEN'      : { allowed: ['BSHM'] },
  'FUNCTION HALL': { allowed: ['BSHM'] },
};

export function isVenueAllowedForProgram(venueName, programCode) {
  const key     = String(venueName    || '').trim().toUpperCase();
  const program = String(programCode  || '').trim().toUpperCase();
  const rule    = VENUE_PROGRAM_RESTRICTIONS[key];

  if (!rule) return true;

  const blocked = (rule.blocked || []).map((c) => c.toUpperCase());
  const allowed = (rule.allowed || []).map((c) => c.toUpperCase());

  if (blocked.includes(program)) return false;
  if (allowed.length > 0 && !allowed.includes(program)) return false;

  return true;
}

// ── Venue helper getters ──────────────────────────────────────

export function getPEVenues(venues) {
  const peArea         = venues.find((v) => v.is_active && v.name === 'PE AREA');
  const conferenceHall = venues.find((v) => v.is_active && v.name === 'CONFERENCE HALL');
  const result = [];
  if (peArea)         result.push(peArea);
  if (conferenceHall) result.push(conferenceHall);
  return result;
}

export function getOffCampusVenue(venues) {
  return venues.find((v) => v.is_active && v.name === 'OFF CAMPUS') || null;
}

function normalizeVenueSubtype(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s-]+/g, ' ');
}

function normalizeVenueName(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

const BSIT_COMPUTER_LAB_NAMES = new Set([
  'COMLAB 1',
  'COMLAB 2',
  'COM LAB 1',
  'COM LAB 2',
  'CL 1',
  'CL 2',
  'CL1',
  'CL2',
]);

export function isBSITComputerLabVenueName(venueName) {
  return BSIT_COMPUTER_LAB_NAMES.has(normalizeVenueName(venueName));
}

const LIBRARY_VENUE_NAMES = new Set([
  'LIBRARY',
]);

// Library is always a last-resort lecture room — tried only once every other
// qualifying lecture room is unavailable, regardless of which programs are
// allowed to use it (see venueMapper.js's Library-last ordering).
export function isLibraryVenueName(venueName) {
  return LIBRARY_VENUE_NAMES.has(normalizeVenueName(venueName));
}

export function getComputerLabs(venues) {
  return venues.filter((v) => {
    if (!v.is_active || v.venue_type !== 'lab') return false;
    return isBSITComputerLabVenueName(v.name);
  });
}

const BSHM_LAB_VENUE_NAMES = new Set(['KITCHEN', 'FUNCTION HALL']);

export function getBSHMLabVenues(venues) {
  return venues.filter(
    (v) =>
      v.is_active &&
      v.venue_type === 'lab' &&
      BSHM_LAB_VENUE_NAMES.has(normalizeVenueName(v.name))
  );
}
