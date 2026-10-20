// GRADUS scheduling — post-placement conflict detection
// Conflict types and severities match the schedule_conflicts DB enum

import { isTimeOverlap } from './timeSlotUtils.js';
import { isVenueAllowedForProgram, isBSITComputerLabVenueName, isDayBlockedForSection } from './restrictions.js';

// Severity scale: 1=Critical (blocks publish), 2=Hard (blocks publish),
//                 3=Medium, 4=Low
export const CONFLICT_SEVERITY = {
  teacher_overlap           : 1,
  section_overlap           : 1,
  room_overlap              : 2,
  saturday_violation        : 2,
  venue_mismatch            : 3,
  venue_program_restriction : 3,
  other                     : 4,
};

// ── Individual checks ─────────────────────────────────────────

function makeConflict(type, entryIdA, entryIdB, description) {
  return {
    conflict_type : type,
    severity      : CONFLICT_SEVERITY[type] ?? 4,
    entry_id_a    : entryIdA,
    entry_id_b    : entryIdB || null,
    description,
  };
}

function groupEntriesByKey(entries, keyFn) {
  const map = new Map();
  for (const entry of entries) {
    const key = keyFn(entry);
    if (key === null) continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(entry);
  }
  return map;
}

function checkOverlapsInGroup(group, conflictType, descFn) {
  const conflicts = [];
  for (let i = 0; i < group.length - 1; i++) {
    const a = group[i];
    for (let j = i + 1; j < group.length; j++) {
      const b = group[j];
      if (!isTimeOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) continue;
      conflicts.push(makeConflict(conflictType, a.id, b.id, descFn(a)));
    }
  }
  return conflicts;
}

function checkTeacherOverlap(entries) {
  const conflicts = [];
  const groups = groupEntriesByKey(
    entries,
    (e) => e.teacher_id ? `${e.teacher_id}|${Number(e.day)}` : null
  );
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    conflicts.push(...checkOverlapsInGroup(
      group, 'teacher_overlap',
      (a) => `Teacher double-booked on day ${a.day} ${a.start_time}–${a.end_time}`
    ));
  }
  return conflicts;
}

function checkSectionOverlap(entries) {
  const conflicts = [];
  const groups = groupEntriesByKey(
    entries,
    (e) => e.section_id ? `${e.section_id}|${Number(e.day)}` : null
  );
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    conflicts.push(...checkOverlapsInGroup(
      group, 'section_overlap',
      (a) => `Section has overlapping entries on day ${a.day} ${a.start_time}–${a.end_time}`
    ));
  }
  return conflicts;
}

function checkRoomOverlap(entries) {
  const conflicts = [];
  const groups = groupEntriesByKey(
    entries,
    (e) => {
      if (!e.venue_id) return null;
      // OFF CAMPUS is a virtual, unlimited venue — never a real room conflict
      const subject = getSubject(e);
      if (subject?.subject_type === 'ojt') return null;
      const venue = getVenue(e);
      if (venue && String(venue.name || '').trim().toUpperCase() === 'OFF CAMPUS') return null;
      return `${e.venue_id}|${Number(e.day)}`;
    }
  );
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    conflicts.push(...checkOverlapsInGroup(
      group, 'room_overlap',
      (a) => `Venue double-booked on day ${a.day} ${a.start_time}–${a.end_time}`
    ));
  }
  return conflicts;
}

// Resolve enrichment — works for both in-memory (_field) and DB-joined (field) entries
function getSubject(entry) { return entry._subject ?? entry.subject ?? null; }
function getSection(entry) { return entry._section ?? entry.section ?? null; }
function getVenue(entry)   { return entry._venue   ?? entry.venue   ?? null; }
function getTeacher(entry) { return entry._teacher ?? entry.teacher ?? null; }

function checkBlockedDayViolations(entries) {
  const conflicts = [];
  for (const entry of entries) {
    const section = getSection(entry);
    if (!section) continue;
    if (!isDayBlockedForSection(section, entry.day)) continue;
    conflicts.push(makeConflict(
      'saturday_violation', entry.id, null,
      `Entry placed on day ${Number(entry.day)}, which is blocked for this section`
    ));
  }
  return conflicts;
}

// Placement logic (patternResolver.js/loadBalancer.js) enforces max_teaching_days
// while resolving a single attempt, but that guarantee doesn't automatically carry
// through later passes that merge a scoped re-run back into the full schedule (e.g.
// engine.js's runFullTermNeighborRescue) — this is the ground-truth check on the
// FINAL merged result, independent of how it was assembled.
function checkTeacherMaxDaysViolations(entries) {
  const conflicts = [];
  const daysByTeacher = new Map();
  const capByTeacher   = new Map();

  for (const entry of entries) {
    const teacherId = entry.teacher_id;
    if (!teacherId) continue;
    const teacher = getTeacher(entry);
    const maxDays = Number(teacher?.max_teaching_days);
    if (!maxDays) continue; // no cap configured — nothing to enforce
    capByTeacher.set(teacherId, maxDays);
    if (!daysByTeacher.has(teacherId)) daysByTeacher.set(teacherId, new Set());
    daysByTeacher.get(teacherId).add(Number(entry.day));
  }

  for (const [teacherId, days] of daysByTeacher.entries()) {
    const cap = capByTeacher.get(teacherId);
    if (days.size <= cap) continue;

    const teacherEntries = entries.filter((e) => e.teacher_id === teacherId);
    const teacher = getTeacher(teacherEntries[0]);
    const name = teacher ? `${teacher.first_name ?? ''} ${teacher.last_name ?? ''}`.trim() : 'Teacher';
    conflicts.push(makeConflict(
      'other', teacherEntries[0]?.id ?? null, null,
      `${name} is scheduled on ${days.size} distinct days, exceeding their max of ${cap}`
    ));
  }
  return conflicts;
}

// Same precedent as checkTeacherMaxDaysViolations above: teacher availability
// (with nested breaks) rides on the entry's embedded teacher object
// (engine.js's loadContext/fetchEntriesForConflict attach it there), so this
// needs no extra parameter and detectAllConflicts' signature/call sites don't change.
function checkTeacherBreakViolations(entries) {
  const conflicts = [];
  for (const entry of entries) {
    if (!entry.teacher_id) continue;
    const teacher = getTeacher(entry);
    const dayRow = teacher?.availability?.find(
      (a) => Number(a.day_of_week) === Number(entry.day)
    );
    for (const brk of dayRow?.breaks ?? []) {
      if (!isTimeOverlap(entry.start_time, entry.end_time, brk.start_time, brk.end_time)) continue;
      const name = teacher ? `${teacher.first_name ?? ''} ${teacher.last_name ?? ''}`.trim() : 'Teacher';
      conflicts.push(makeConflict(
        'other', entry.id, null,
        `${name} is scheduled during their break on day ${Number(entry.day)} (${brk.start_time}–${brk.end_time})`
      ));
      break; // one conflict per entry is enough even if it spans multiple breaks
    }
  }
  return conflicts;
}

function checkVenueMismatch(entries) {
  const conflicts = [];
  for (const entry of entries) {
    const subject = getSubject(entry);
    const venue   = getVenue(entry);
    if (!subject || !venue)             continue;
    if (subject.subject_type === 'ojt') continue;

    let requiredType = null;
    const sp = entry.session_part;
    const st = subject.subject_type;

    if (st === 'lecture_only')                                     requiredType = 'lecture';
    else if (st === 'pe')                                          requiredType = 'open_area';
    else if (st === 'lecture_lab' && sp === 'lecture')             requiredType = 'lecture';
    else if (st === 'lecture_lab' && (sp === 'lab' || sp === 'combined')) requiredType = 'lab';

    if (subject.required_venue_type && !(st === 'lecture_lab' && sp === 'lecture')) {
      requiredType = subject.required_venue_type;
    }

    if (!requiredType) continue;

    const section = getSection(entry);
    const programCode = String(section?.programs?.code || '').toUpperCase();
    const requiredSubtype = String(subject.required_venue_subtype || '').trim().toUpperCase().replace(/\s+/g, '');
    const isKitchenRequired = requiredSubtype === 'KITCHEN';

    // Comlab-as-lecture-fallback is only legitimate for lecture_lab subjects (their lab
    // session already lives in a comlab); a lecture_only subject has no reason to ever
    // land there, so it's deliberately excluded here and still flagged as a mismatch.
    const isBsitComlabLectureFallback =
      requiredType === 'lecture' &&
      st === 'lecture_lab' &&
      programCode === 'BSIT' &&
      venue.venue_type === 'lab' &&
      isBSITComputerLabVenueName(venue.name);

    // BSHM combined sessions may legitimately land in any lecture room
    // when Function Hall is full — this is an intentional fallback, not a conflict.
    const isBshmCombinedLectureFallback =
      requiredType === 'lab' &&
      sp === 'combined' &&
      programCode === 'BSHM' &&
      venue.venue_type === 'lecture';

    const isBshmLabLectureFallback =
      requiredType === 'lab' &&
      sp === 'lab' &&
      programCode === 'BSHM' &&
      venue.venue_type === 'lecture' &&
      !isKitchenRequired;

    // Open-area venue explicitly opted in (Rooms & Venues → Lecture Fallback)
    // as an absolute-last-resort lecture room — intentional, not a conflict.
    const isOpenAreaLectureFallback =
      requiredType === 'lecture' &&
      venue.venue_type === 'open_area' &&
      venue.lecture_fallback_enabled === true;

    if (
      venue.venue_type !== requiredType &&
      !isBsitComlabLectureFallback &&
      !isBshmCombinedLectureFallback &&
      !isBshmLabLectureFallback &&
      !isOpenAreaLectureFallback
    ) {
      conflicts.push(makeConflict(
        'venue_mismatch', entry.id, null,
        `Venue type mismatch: subject requires "${requiredType}" but venue is "${venue.venue_type}"`
      ));
      continue;
    }

    if (
      subject.required_venue_subtype &&
      !(st === 'lecture_lab' && sp === 'lecture') &&
      !isBsitComlabLectureFallback &&
      !isBshmCombinedLectureFallback &&
      !isBshmLabLectureFallback &&
      !isOpenAreaLectureFallback &&
      venue.venue_subtype !== subject.required_venue_subtype
    ) {
      // Some venues store the venue NAME in required_venue_subtype rather than the DB
      // venue_subtype column (e.g. 'Kitchen'/'Function Hall' vs 'Computer Lab').
      // Accept the placement when the venue name normalizes to the required value.
      const reqNorm = String(subject.required_venue_subtype).trim().toUpperCase().replace(/\s+/g, '');
      const venNorm = String(venue.name || '').trim().toUpperCase().replace(/\s+/g, '');
      if (reqNorm && venNorm && reqNorm === venNorm) continue;

      conflicts.push(makeConflict(
        'venue_mismatch', entry.id, null,
        `Venue subtype mismatch: requires "${subject.required_venue_subtype}" but venue is "${venue.venue_subtype}"`
      ));
    }
  }
  return conflicts;
}

function checkVenueProgramRestrictions(entries) {
  const conflicts = [];
  for (const entry of entries) {
    const subject = getSubject(entry);
    if (subject?.subject_type === 'ojt') continue;
    const venue   = getVenue(entry);
    const section = getSection(entry);
    if (!venue || !section) continue;
    // OFF CAMPUS is allowed for every program — skip it
    if (String(venue.name || '').trim().toUpperCase() === 'OFF CAMPUS') continue;
    const programCode = section.programs?.code || null;
    if (!programCode) continue;
    if (!isVenueAllowedForProgram(venue.name, programCode)) {
      conflicts.push(makeConflict(
        'venue_program_restriction', entry.id, null,
        `Venue "${venue.name}" is not allowed for program ${programCode}`
      ));
    }
  }
  return conflicts;
}

// ── Main post-placement conflict scan ────────────────────────
// entries must carry _subject, _section, _venue enrichment

export function detectAllConflicts(entries) {
  return [
    ...checkTeacherOverlap(entries),
    ...checkSectionOverlap(entries),
    ...checkRoomOverlap(entries),
    ...checkBlockedDayViolations(entries),
    ...checkVenueMismatch(entries),
    ...checkVenueProgramRestrictions(entries),
    ...checkTeacherMaxDaysViolations(entries),
    ...checkTeacherBreakViolations(entries),
  ];
}

// ── Incremental conflict detection ───────────────────────────
// Only checks pairs where at least one entry is from newEntries.
// Skips base-vs-base pairs (already known). Entries must carry enrichment.

function checkOverlapsIncremental(allEntries, newSet, conflictType, keyFn, descFn) {
  const conflicts = [];
  const groups = groupEntriesByKey(allEntries, keyFn);
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (let i = 0; i < group.length - 1; i++) {
      const a = group[i];
      for (let j = i + 1; j < group.length; j++) {
        const b = group[j];
        if (!newSet.has(a) && !newSet.has(b)) continue; // both base — skip
        if (!isTimeOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) continue;
        conflicts.push(makeConflict(conflictType, a.id, b.id, descFn(a)));
      }
    }
  }
  return conflicts;
}

export function detectIncrementalConflicts(newEntries, baseEntries) {
  if (!newEntries || newEntries.length === 0) return [];

  const newSet = new Set(newEntries);
  const allEntries = baseEntries ? [...baseEntries, ...newEntries] : newEntries;

  const perEntry = [
    ...checkBlockedDayViolations(newEntries),
    ...checkVenueMismatch(newEntries),
    ...checkVenueProgramRestrictions(newEntries),
  ];

  const crossEntity = [
    ...checkOverlapsIncremental(
      allEntries, newSet, 'teacher_overlap',
      (e) => e.teacher_id ? `${e.teacher_id}|${Number(e.day)}` : null,
      (a) => `Teacher double-booked on day ${a.day} ${a.start_time}–${a.end_time}`
    ),
    ...checkOverlapsIncremental(
      allEntries, newSet, 'section_overlap',
      (e) => e.section_id ? `${e.section_id}|${Number(e.day)}` : null,
      (a) => `Section has overlapping entries on day ${a.day} ${a.start_time}–${a.end_time}`
    ),
    ...checkOverlapsIncremental(
      allEntries, newSet, 'room_overlap',
      (e) => {
        if (!e.venue_id) return null;
        const subject = getSubject(e);
        if (subject?.subject_type === 'ojt') return null;
        const venue = getVenue(e);
        if (venue && String(venue.name || '').trim().toUpperCase() === 'OFF CAMPUS') return null;
        return `${e.venue_id}|${Number(e.day)}`;
      },
      (a) => `Venue double-booked on day ${a.day} ${a.start_time}–${a.end_time}`
    ),
  ];

  return [...perEntry, ...crossEntity];
}

// Summary keyed by severity for the generation log
export function buildConflictBySeverity(conflicts) {
  const result = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };
  for (const c of conflicts) {
    const key = String(c.severity ?? 4);
    result[key] = (result[key] || 0) + 1;
  }
  return result;
}
