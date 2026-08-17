// GRADUS scheduling — venue requirements and availability

import { isTimeOverlap } from './timeSlotUtils.js';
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

function findFirstFreeVenue(candidates, day, startTime, endTime, existingEntries, idx = null) {
  for (const venue of candidates) {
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
// configurable): only Year 4 sections, only single_day subjects — one clean
// block, easiest to justify in a non-ideal room — and each venue absorbs at
// most this many such placements before it's excluded from further use.
const LECTURE_FALLBACK_MAX_SUBJECTS = 2;
const LECTURE_FALLBACK_YEAR_LEVEL = 4;

function countLectureFallbackUsage(venueId, existingEntries) {
  return (existingEntries || []).filter(
    (entry) => entry.venue_id === venueId && entry.session_part === 'lecture'
  ).length;
}

// Absolute last resort: an open_area venue the admin has explicitly opted in
// (venues.lecture_fallback_enabled) may be borrowed as a lecture room once
// every regular lecture room, COMLAB, and Library are already full. Fully
// data-driven — no venue name is hardcoded — and gated by the same
// venue_program_restrictions department check every other venue uses.
function findOpenAreaLectureFallback(subject, section, programCode, programId, venues, day, startTime, endTime, existingEntries, idx = null) {
  if (subject?.delivery_pattern !== 'single_day') return null;
  if (Number(section?.year_level) !== LECTURE_FALLBACK_YEAR_LEVEL) return null;

  const candidates = filterProgramAllowedVenues(
    venues.filter((v) => {
      if (!v.is_active || v.venue_type !== VENUE_TYPES.OPEN_AREA || !v.lecture_fallback_enabled) return false;
      return countLectureFallbackUsage(v.id, existingEntries) < LECTURE_FALLBACK_MAX_SUBJECTS;
    }),
    programCode,
    programId,
    'lecture'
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
  // 1) regular lecture rooms first (Library excluded from this tier),
  // 2) COMLAB 1/2 as lecture fallback — lecture_lab subjects only (their lab session
  //    already lives in a comlab, so overflowing their lecture session there too is
  //    reasonable; a pure lecture_only subject has no legitimate reason to ever land
  //    in a comlab and must skip this tier entirely),
  // 3) Library — only when both tiers above are full,
  // 4) an opted-in open_area venue — absolute last resort.
  // Which programs may reach Library/open_area fallback is admin-configured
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

    const lectureRoom = findFirstFreeVenue(lectureRooms, day, startTime, endTime, existingEntries, idx);
    if (lectureRoom) return lectureRoom;

    if (subject.subject_type === 'lecture_lab') {
      const comlabFallbackCandidates = filterProgramAllowedVenues(
        getComputerLabs(venues),
        programCode,
        programId
      )
        .filter((venue) => isBSITComputerLabVenueName(venue.name))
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

    const libraryResult = findFirstFreeVenue(libraryFallback, day, startTime, endTime, existingEntries, idx);
    if (libraryResult) return libraryResult;

    return findOpenAreaLectureFallback(subject, section, programCode, programId, venues, day, startTime, endTime, existingEntries, idx);
  }

  const candidates = filterVenuesForSubject(venues, programCode, programId, req.venue_type, req.venue_subtype);
  const found = findFirstFreeVenuePreferNonLibrary(candidates, day, startTime, endTime, existingEntries, idx);
  if (found) return found;

  if (req.venue_type === VENUE_TYPES.LECTURE) {
    return findOpenAreaLectureFallback(subject, section, programCode, programId, venues, day, startTime, endTime, existingEntries, idx);
  }

  return null;
}
