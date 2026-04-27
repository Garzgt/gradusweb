// GRADUS scheduling — post-placement conflict detection
// Conflict types and severities match the schedule_conflicts DB enum

import { isTimeOverlap } from './timeSlotUtils.js';
import { isVenueAllowedForProgram, isBSITComputerLabVenueName } from './restrictions.js';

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

function checkTeacherOverlap(entries) {
  const conflicts = [];
  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    if (!a.teacher_id) continue;
    for (let j = i + 1; j < entries.length; j++) {
      const b = entries[j];
      if (b.teacher_id !== a.teacher_id)      continue;
      if (Number(b.day) !== Number(a.day))     continue;
      if (!isTimeOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) continue;
      conflicts.push(makeConflict(
        'teacher_overlap', a.id, b.id,
        `Teacher double-booked on day ${a.day} ${a.start_time}–${a.end_time}`
      ));
    }
  }
  return conflicts;
}

function checkSectionOverlap(entries) {
  const conflicts = [];
  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    for (let j = i + 1; j < entries.length; j++) {
      const b = entries[j];
      if (b.section_id !== a.section_id)   continue;
      if (Number(b.day) !== Number(a.day)) continue;
      if (!isTimeOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) continue;
      conflicts.push(makeConflict(
        'section_overlap', a.id, b.id,
        `Section has overlapping entries on day ${a.day} ${a.start_time}–${a.end_time}`
      ));
    }
  }
  return conflicts;
}

function checkRoomOverlap(entries) {
  const conflicts = [];
  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    if (!a.venue_id) continue;
    for (let j = i + 1; j < entries.length; j++) {
      const b = entries[j];
      if (!b.venue_id)                        continue;
      if (b.venue_id !== a.venue_id)           continue;
      if (Number(b.day) !== Number(a.day))     continue;
      if (!isTimeOverlap(a.start_time, a.end_time, b.start_time, b.end_time)) continue;
      conflicts.push(makeConflict(
        'room_overlap', a.id, b.id,
        `Venue double-booked on day ${a.day} ${a.start_time}–${a.end_time}`
      ));
    }
  }
  return conflicts;
}

// Resolve enrichment — works for both in-memory (_field) and DB-joined (field) entries
function getSubject(entry) { return entry._subject ?? entry.subject ?? null; }
function getSection(entry) { return entry._section ?? entry.section ?? null; }
function getVenue(entry)   { return entry._venue   ?? entry.venue   ?? null; }

function checkSaturdayViolations(entries) {
  const conflicts = [];
  for (const entry of entries) {
    if (Number(entry.day) !== 6) continue;
    const section = getSection(entry);
    if (!section) continue;
    const yearLevel = Number(section.year_level);
    const blocked   = yearLevel === 1 || section.saturday_blocked;
    if (!blocked) continue;
    conflicts.push(makeConflict(
      'saturday_violation', entry.id, null,
      `Entry placed on Saturday for a Saturday-blocked section (year ${yearLevel})`
    ));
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

    const isBsitComlabLectureFallback =
      requiredType === 'lecture' &&
      programCode === 'BSIT' &&
      venue.venue_type === 'lab' &&
      isBSITComputerLabVenueName(venue.name);

    if (venue.venue_type !== requiredType && !isBsitComlabLectureFallback) {
      conflicts.push(makeConflict(
        'venue_mismatch', entry.id, null,
        `Venue type mismatch: subject requires "${requiredType}" but venue is "${venue.venue_type}"`
      ));
      continue;
    }

    if (
      subject.required_venue_subtype &&
      !(st === 'lecture_lab' && sp === 'lecture') &&
      venue.venue_subtype !== subject.required_venue_subtype
    ) {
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
    const venue   = getVenue(entry);
    const section = getSection(entry);
    if (!venue || !section) continue;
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
    ...checkSaturdayViolations(entries),
    ...checkVenueMismatch(entries),
    ...checkVenueProgramRestrictions(entries),
  ];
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
