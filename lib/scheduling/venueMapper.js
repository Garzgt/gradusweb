// GRADUS scheduling — venue requirements and availability

import { isTimeOverlap, timeToMinutes } from './timeSlotUtils.js';
import {
  isVenueAllowedForProgram,
  getPEVenues,
  getOffCampusVenue,
  getComputerLabs,
  getBSHMLabVenues,
  isBSITComputerLabVenueName,
  isLibraryVenueName,
} from './restrictions.js';

// GRADUS venue_type enum values are lowercase
export const VENUE_TYPES = {
  LECTURE   : 'lecture',
  LAB       : 'lab',
  OPEN_AREA : 'open_area',
};

function normalizeVenueNameCompact(value) {
  return String(value || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

// ── Venue availability ────────────────────────────────────────

export function isVenueFree(venueId, day, startTime, endTime, existingEntries, idx = null) {
  if (idx?.byVenueDay) {
    const slots = idx.byVenueDay.get(`${venueId}|${Number(day)}`) || [];
    return !slots.some((s) => isTimeOverlap(startTime, endTime, s.start_time, s.end_time));
  }
  return !existingEntries.some(
    (e) =>
      e.venue_id === venueId &&
      Number(e.day) === Number(day) &&
      isTimeOverlap(startTime, endTime, e.start_time, e.end_time)
  );
}

// ── Venue requirements by subject / session_part / program ────

export function getVenueRequirements(subject, sessionPart, programCode) {
  const { subject_type } = subject;

  // If subject has an explicit required_venue_type, honour it —
  // except lecture_lab lecture sessions always use a lecture room.
  if (
    subject.required_venue_type &&
    !(subject_type === 'lecture_lab' && sessionPart === 'lecture')
  ) {
    return {
      venue_type   : subject.required_venue_type,
      venue_subtype: subject.required_venue_subtype || null,
    };
  }

  switch (subject_type) {
    case 'lecture_only':
      return { venue_type: VENUE_TYPES.LECTURE, venue_subtype: null };

    case 'lecture_lab':
      if (sessionPart === 'lecture') {
        return { venue_type: VENUE_TYPES.LECTURE, venue_subtype: null };
      }
      if (sessionPart === 'lab' || sessionPart === 'combined') {
        return getLecLabVenueByProgram(programCode);
      }
      return { venue_type: VENUE_TYPES.LECTURE, venue_subtype: null };

    case 'pe':
      return { venue_type: VENUE_TYPES.OPEN_AREA, venue_subtype: null };

    case 'ojt':
      return null; // no venue

    case 'nstp':
      return null; // skipped before reaching here

    default:
      return { venue_type: VENUE_TYPES.LECTURE, venue_subtype: null };
  }
}

function getLecLabVenueByProgram(programCode) {
  switch (String(programCode || '').toUpperCase()) {
    case 'BSIT':
      return { venue_type: VENUE_TYPES.LAB, venue_subtype: 'computer_lab' };
    case 'BSHM':
      return { venue_type: VENUE_TYPES.LAB, venue_subtype: null }; // kitchen or function_hall resolved below
    default:
      return { venue_type: VENUE_TYPES.LECTURE, venue_subtype: null };
  }
}

// ── Venue filter helpers ──────────────────────────────────────

// restrictionType distinguishes independently-configurable roles the same
// venue can have — e.g. Conference Hall's "who may use it for PE" list is
// separate from its "who may use it as a lecture fallback" list. Rows with
// no restriction_type (legacy) are treated as 'lecture'.
function isVenueAllowedByProgramRows(venue, programId, restrictionType = 'lecture') {
  if (!programId) return true;
  const rows = (venue?.venue_program_restrictions || []).filter(
    (row) => (row.restriction_type ?? 'lecture') === restrictionType
  );
  if (rows.length === 0) return true;

  return rows.some((row) => row.program_id === programId && row.is_allowed === true);
}

function filterVenuesForSubject(venues, programCode, programId, venueType, venueSubtype = null) {
  return venues.filter((v) => {
    if (!v.is_active)                  return false;
    if (v.venue_type !== venueType)    return false;
    if (venueSubtype && v.venue_subtype !== venueSubtype) return false;
    if (!isVenueAllowedForProgram(v.name, programCode))   return false;
    if (!isVenueAllowedByProgramRows(v, programId, 'lecture')) return false;

    return true;
  });
}

function filterProgramAllowedVenues(candidates, programCode, programId, restrictionType = 'lecture') {
  return (candidates || []).filter((venue) => {
    if (!venue?.is_active) return false;
    if (!isVenueAllowedForProgram(venue.name, programCode)) return false;
    if (!isVenueAllowedByProgramRows(venue, programId, restrictionType)) return false;
    return true;
  });
}

// A venue some teacher+subject assignment names as its preferred room
// (venues.is_reserved_by_preference, set in engine.js from preferred_venue_id)
// is spoken for: within any pool of otherwise-equally-valid candidates it goes
// LAST, so a subject that doesn't prefer it only lands there once every
// unreserved room in the same pool is busy. Without this, a preferred room is
// just an ordinary room to everyone else and gets consumed first-come-first-
// served, leaving the preference to be fought for after the fact by
// runRoomPreferenceRescue — which can only win if the squatter happens to be
// relocatable.
//
// Stable partition, and a no-op when nothing in the pool is reserved (the
// common case), so it only ever reorders candidates that were already
// interchangeable for this session — it can never make a session unplaceable.
function reservedLast(candidates) {
  let hasReserved = false;
  for (const venue of candidates) {
    if (venue?.is_reserved_by_preference) { hasReserved = true; break; }
  }
  if (!hasReserved) return candidates;

  const open = [];
  const reserved = [];
  for (const venue of candidates) {
    (venue.is_reserved_by_preference ? reserved : open).push(venue);
  }
  return [...open, ...reserved];
}

function findFirstFreeVenue(candidates, day, startTime, endTime, existingEntries, idx = null) {
  for (const venue of reservedLast(candidates)) {
    if (isVenueFree(venue.id, day, startTime, endTime, existingEntries, idx)) {
      return venue;
    }
  }
  return null;
}

// Library is a sub room — within any pool of lecture-room candidates, it's only
// ever tried once every other lecture room in that same pool is unavailable.
// Applies uniformly regardless of program, since Library's allowed-programs
// list is admin-configured (venue_program_restrictions), not hardcoded.
function splitLibraryLast(candidates) {
  const nonLibrary = candidates.filter((venue) => !isLibraryVenueName(venue.name));
  const libraryOnly = candidates.filter((venue) => isLibraryVenueName(venue.name));
  return [nonLibrary, libraryOnly];
}

function findFirstFreeVenuePreferNonLibrary(candidates, day, startTime, endTime, existingEntries, idx = null) {
  const [nonLibrary, libraryOnly] = splitLibraryLast(candidates);
  const found = findFirstFreeVenue(nonLibrary, day, startTime, endTime, existingEntries, idx);
  if (found) return found;
  return findFirstFreeVenue(libraryOnly, day, startTime, endTime, existingEntries, idx);
}

// Hardcoded guardrails on the open-area lecture fallback (not admin-
// configurable): only Year 4 sections, only single-block lecture sessions —
// one clean block, easiest to justify in a non-ideal room — and each venue
// absorbs at most this many such placements before it's excluded from
// further use. "Single-block" covers delivery_pattern === 'single_day' AND
// a lecture_only subject's flexible Option A attempt (3h in one day) — both
// resolve to the same one-block shape. The two 1.5h legs of flexible
// Option B / split_lecture_only stay excluded on purpose: parking a split
// subject here would burn 2 of the venue's limited slots on one subject.
const LECTURE_FALLBACK_MAX_SUBJECTS = 2;
const LECTURE_FALLBACK_YEAR_LEVEL = 4;
const LECTURE_FALLBACK_MIN_BLOCK_MINUTES = 180;
// Hardcoded cap on the BSIT lecture_lab lecture-session-into-COMLAB fallback
// (see the BSIT lecture policy branch below) — each COMLAB room independently
// absorbs at most this many lecture-session placements before it's excluded
// from that tier, so overflow lecture sessions can't crowd out the room's
// actual purpose (lab sessions).
// Lowered 3 -> 1 (2026-08-20): compared against the real campus schedule
// (sampleSchedule/Schedule/secondSem), which uses this overflow exactly once
// across the whole term for BSIT — our generation was using it 4x more,
// all stacked onto one day, eating into lab-room capacity that later left a
// split_lec_lab subject (ITELEC 4, BSIT 3-A) with no workable lab slot
// anywhere in the week. This is still a real fallback, not a hard block —
// the day/slot search this feeds just keeps trying other days/rooms once a
// venue hits the cap, same as before, so it shouldn't create new
// unscheduled items on its own; only makes the search lean on it less.
const COMLAB_LECTURE_FALLBACK_MAX_SUBJECTS = 1;
// Cap on BSIT's lecture overflow into Library (see the BSIT lecture policy
// branch below) — compared against the real campus schedule
// (sampleSchedule/Schedule/firstSem/BSIT), which uses Library exactly twice
// across the whole week (F.C. Sitchon's CAP 413, Mon+Wed). Our generation
// was landing BSIT there 11 times while BSBA — whose real schedule uses
// Library 6 times — got zero, because Library had no program-of-record
// tracking anything: uncapped, BSIT (which is scheduled through this same
// dedicated branch) exhausted it on its own overflow before other programs
// (routed through the separate general-case branch) ever got a look. Same
// shape as COMLAB_LECTURE_FALLBACK_MAX_SUBJECTS above — still a real
// fallback, not a hard block, so this doesn't create new unscheduled items
// on its own; it just makes BSIT's search try harder elsewhere first.
const LIBRARY_FALLBACK_MAX_SUBJECTS = 2;

function countLectureFallbackUsage(venueId, existingEntries) {
  return (existingEntries || []).filter(
    (entry) => entry.venue_id === venueId && entry.session_part === 'lecture'
  ).length;
}

function isSingleBlockLectureSession(subject, startTime, endTime) {
  if (subject?.delivery_pattern === 'single_day') return true;
  if (subject?.subject_type !== 'lecture_only') return false;
  return timeToMinutes(endTime) - timeToMinutes(startTime) >= LECTURE_FALLBACK_MIN_BLOCK_MINUTES;
}

// Opted-in open_area venues (venues.lecture_fallback_enabled) that qualify to
// stand in as a lecture room for this specific session — same Year 4 +
// single-block guardrails as always, gated by the same venue_program_restrictions
// department check every other venue uses. Returned as a plain candidate pool
// (no free/busy check yet) so callers can merge it into their normal lecture
// search instead of only reaching it once every other room has already failed.
function getOpenAreaLectureFallbackCandidates(subject, section, programCode, programId, venues, existingEntries, startTime, endTime) {
  if (!isSingleBlockLectureSession(subject, startTime, endTime)) return [];
  if (Number(section?.year_level) !== LECTURE_FALLBACK_YEAR_LEVEL) return [];

  return filterProgramAllowedVenues(
    venues.filter((v) => {
      if (!v.is_active || v.venue_type !== VENUE_TYPES.OPEN_AREA || !v.lecture_fallback_enabled) return false;
      return countLectureFallbackUsage(v.id, existingEntries) < LECTURE_FALLBACK_MAX_SUBJECTS;
    }),
    programCode,
    programId,
    'lecture'
  );
}

// Still last-resort for the BSHM combined/lab fallback call sites below (only
// reached there once Function Hall + regular lecture rooms are both full).
// The BSIT and general lecture paths no longer call this — they merge
// getOpenAreaLectureFallbackCandidates() directly into their normal search.
function findOpenAreaLectureFallback(subject, section, programCode, programId, venues, day, startTime, endTime, existingEntries, idx = null) {
  const candidates = getOpenAreaLectureFallbackCandidates(
    subject, section, programCode, programId, venues, existingEntries, startTime, endTime
  );
  return findFirstFreeVenue(candidates, day, startTime, endTime, existingEntries, idx);
}

// ── Main venue finder ─────────────────────────────────────────

export function findAvailableVenue(
  subject,
  section,
  sessionPart,
  programCode,
  programId,
  day,
  startTime,
  endTime,
  venues,
  existingEntries,
  idx = null
) {
  const { subject_type } = subject;

  // OJT — no venue
  if (subject_type === 'ojt') return null;

  // NSTP — skipped before this point, but guard anyway
  if (subject_type === 'nstp') return null;

  // PE — open_area venues in priority order, gated by each venue's own
  // "PE" department list (independent from its "lecture fallback" list).
  if (subject_type === 'pe') {
    const peVenues = filterProgramAllowedVenues(getPEVenues(venues), programCode, programId, 'pe');
    return findFirstFreeVenue(peVenues, day, startTime, endTime, existingEntries, idx);
  }

  // BSHM combined lec+lab — kitchen, computer lab, or function_hall, then lecture fallback
  if (
    subject_type === 'lecture_lab' &&
    String(programCode || '').toUpperCase() === 'BSHM' &&
    sessionPart === 'combined'
  ) {
    const requiredSubtype = String(subject.required_venue_subtype || '').toLowerCase();

    if (requiredSubtype === 'kitchen') {
      const kitchens = filterProgramAllowedVenues(
        venues.filter((v) => normalizeVenueNameCompact(v.name) === 'KITCHEN'),
        programCode,
        programId
      );
      return findFirstFreeVenue(kitchens, day, startTime, endTime, existingEntries, idx);
    }

    if (requiredSubtype === 'computer lab') {
      const comlabs = getComputerLabs(venues).sort((a, b) => a.name.localeCompare(b.name));
      return findFirstFreeVenue(comlabs, day, startTime, endTime, existingEntries, idx);
    }

    const preferred = filterProgramAllowedVenues(
      venues.filter((v) => normalizeVenueNameCompact(v.name) === 'FUNCTIONHALL'),
      programCode,
      programId
    );
    const found = findFirstFreeVenue(preferred, day, startTime, endTime, existingEntries, idx);
    if (found) return found;

    // Fallback for BSHM combined lec+lab:
    // when Function Hall is full, use any available lecture room.
    const lectureFallback = filterVenuesForSubject(
      venues,
      programCode,
      programId,
      VENUE_TYPES.LECTURE
    ).sort((left, right) => String(left.name || '').localeCompare(String(right.name || '')));
    const lectureFallbackResult = findFirstFreeVenuePreferNonLibrary(lectureFallback, day, startTime, endTime, existingEntries, idx);
    if (lectureFallbackResult) return lectureFallbackResult;
    return findOpenAreaLectureFallback(subject, section, programCode, programId, venues, day, startTime, endTime, existingEntries, idx);
  }

  // BSHM lab session — kitchen, computer lab, or function_hall
  if (
    subject_type === 'lecture_lab' &&
    String(programCode || '').toUpperCase() === 'BSHM' &&
    sessionPart === 'lab'
  ) {
    const allBshmLabs = getBSHMLabVenues(venues).sort((a, b) => a.name.localeCompare(b.name));
    const requiredSubtype = subject.required_venue_subtype || null;
    const normalizedRequired = requiredSubtype
      ? normalizeVenueNameCompact(requiredSubtype)
      : null;

    const kitchens = filterProgramAllowedVenues(
      allBshmLabs.filter((v) => normalizeVenueNameCompact(v.name) === 'KITCHEN'),
      programCode,
      programId
    );
    const functionHalls = filterProgramAllowedVenues(
      allBshmLabs.filter((v) => normalizeVenueNameCompact(v.name) === 'FUNCTIONHALL'),
      programCode,
      programId
    );

    if (normalizedRequired === 'KITCHEN') {
      return findFirstFreeVenue(kitchens, day, startTime, endTime, existingEntries, idx);
    }

    if (normalizedRequired === 'COMPUTERLAB') {
      const comlabs = getComputerLabs(venues).sort((a, b) => a.name.localeCompare(b.name));
      return findFirstFreeVenue(comlabs, day, startTime, endTime, existingEntries, idx);
    }

    if (normalizedRequired === 'FUNCTIONHALL') {
      const hall = findFirstFreeVenue(functionHalls, day, startTime, endTime, existingEntries, idx);
      if (hall) return hall;
    } else if (normalizedRequired) {
      const byName = allBshmLabs.filter(
        (v) => normalizeVenueNameCompact(v.name) === normalizedRequired
      );
      if (byName.length > 0) {
        return findFirstFreeVenue(byName, day, startTime, endTime, existingEntries, idx);
      }
    } else {
      const hall = findFirstFreeVenue(functionHalls, day, startTime, endTime, existingEntries, idx);
      if (hall) return hall;
    }

    // Fallback for BSHM lab session:
    // when Function Hall is full, use any available lecture room.
    const lectureFallback = filterVenuesForSubject(
      venues,
      programCode,
      programId,
      VENUE_TYPES.LECTURE
    ).sort((left, right) => String(left.name || '').localeCompare(String(right.name || '')));
    const lectureFallbackResult = findFirstFreeVenuePreferNonLibrary(lectureFallback, day, startTime, endTime, existingEntries, idx);
    if (lectureFallbackResult) return lectureFallbackResult;
    return findOpenAreaLectureFallback(subject, section, programCode, programId, venues, day, startTime, endTime, existingEntries, idx);
  }

  // BSIT lab session — computer labs
  if (
    subject_type === 'lecture_lab' &&
    String(programCode || '').toUpperCase() === 'BSIT' &&
    sessionPart === 'lab'
  ) {
    const labs = getComputerLabs(venues).sort((a, b) => a.name.localeCompare(b.name));
    return findFirstFreeVenue(labs, day, startTime, endTime, existingEntries, idx);
  }

  // General case — derive requirements then find a free matching venue
  const req = getVenueRequirements(subject, sessionPart, programCode);
  if (!req) return null;

  // BSIT lecture policy:
  // 1) any opted-in open_area venue (e.g. Conference Hall) that qualifies for
  //    this session is tried FIRST, ahead of regular lecture rooms — this is
  //    deliberate load-shedding, not overflow-only: it proactively takes
  //    eligible sessions off regular rooms (up to LECTURE_FALLBACK_MAX_SUBJECTS
  //    per venue) rather than waiting for them to fill up. Year 4 + single-block
  //    guardrails still apply, see getOpenAreaLectureFallbackCandidates. Falls
  //    through to regular lecture rooms once busy/excluded — Library excluded
  //    from this tier,
  // 2) COMLAB 1/2 as lecture fallback — lecture_lab subjects only (their lab session
  //    already lives in a comlab, so overflowing their lecture session there too is
  //    reasonable; a pure lecture_only subject has no legitimate reason to ever land
  //    in a comlab and must skip this tier entirely). Capped per-room at
  //    COMLAB_LECTURE_FALLBACK_MAX_SUBJECTS so lecture overflow can't crowd out
  //    the room's real purpose (lab sessions),
  // 3) Library — only when both tiers above are full.
  // Which programs may reach the open_area / Library fallback is admin-configured
  // via venue_program_restrictions (Rooms & Venues), not hardcoded.
  if (
    req.venue_type === VENUE_TYPES.LECTURE &&
    String(programCode || '').toUpperCase() === 'BSIT'
  ) {
    const lectureCandidates = filterVenuesForSubject(
      venues,
      programCode,
      programId,
      VENUE_TYPES.LECTURE,
      null
    );
    const [lectureRooms, libraryFallback] = splitLibraryLast(lectureCandidates);
    const openAreaLectureCandidates = getOpenAreaLectureFallbackCandidates(
      subject, section, programCode, programId, venues, existingEntries, startTime, endTime
    );

    const lectureRoom = findFirstFreeVenue(
      [...openAreaLectureCandidates, ...lectureRooms],
      day, startTime, endTime, existingEntries, idx
    );
    if (lectureRoom) return lectureRoom;

    if (subject.subject_type === 'lecture_lab') {
      const comlabFallbackCandidates = filterProgramAllowedVenues(
        getComputerLabs(venues),
        programCode,
        programId
      )
        .filter((venue) => isBSITComputerLabVenueName(venue.name))
        .filter((venue) => countLectureFallbackUsage(venue.id, existingEntries) < COMLAB_LECTURE_FALLBACK_MAX_SUBJECTS)
        .sort((left, right) => String(left.name || '').localeCompare(String(right.name || '')));
      const comlabFallback = findFirstFreeVenue(
        comlabFallbackCandidates,
        day,
        startTime,
        endTime,
        existingEntries,
        idx
      );
      if (comlabFallback) return comlabFallback;
    }

    const cappedLibraryFallback = libraryFallback.filter(
      (venue) => countLectureFallbackUsage(venue.id, existingEntries) < LIBRARY_FALLBACK_MAX_SUBJECTS
    );
    return findFirstFreeVenue(cappedLibraryFallback, day, startTime, endTime, existingEntries, idx);
  }

  const candidates = filterVenuesForSubject(venues, programCode, programId, req.venue_type, req.venue_subtype);
  // Any opted-in open_area venue (e.g. Conference Hall) that qualifies for this
  // session is tried FIRST, ahead of regular lecture rooms — deliberate
  // load-shedding (up to LECTURE_FALLBACK_MAX_SUBJECTS per venue), not
  // overflow-only. See getOpenAreaLectureFallbackCandidates for guardrails.
  const openAreaLectureCandidates = req.venue_type === VENUE_TYPES.LECTURE
    ? getOpenAreaLectureFallbackCandidates(subject, section, programCode, programId, venues, existingEntries, startTime, endTime)
    : [];
  const found = findFirstFreeVenuePreferNonLibrary(
    [...openAreaLectureCandidates, ...candidates],
    day, startTime, endTime, existingEntries, idx
  );
  if (found) return found;

  return null;
}

// ── Preferred-room wrapper ─────────────────────────────────────
// Optional admin preference (teacher_subject_assignments.preferred_venue_id):
// try this specific room first for this teacher's sessions of this subject,
// falling back to the normal findAvailableVenue search unchanged if the
// preferred room doesn't apply (wrong type/subtype for this session) or
// isn't free at this day/time. Soft preference only — never excludes a
// session from placing just because its preferred room was unavailable.
export function findAvailableVenueWithPreference(
  preferredVenueId,
  subject,
  section,
  sessionPart,
  programCode,
  programId,
  day,
  startTime,
  endTime,
  venues,
  existingEntries,
  idx = null
) {
  if (preferredVenueId) {
    const preferred = venues.find((v) => v.id === preferredVenueId && v.is_active);
    if (preferred) {
      const req = getVenueRequirements(subject, sessionPart, programCode);
      const matchesType =
        req &&
        preferred.venue_type === req.venue_type &&
        (!req.venue_subtype || preferred.venue_subtype === req.venue_subtype);
      if (matchesType && isVenueFree(preferred.id, day, startTime, endTime, existingEntries, idx)) {
        return preferred;
      }
    }
  }

  return findAvailableVenue(
    subject, section, sessionPart, programCode, programId,
    day, startTime, endTime, venues, existingEntries, idx
  );
}
