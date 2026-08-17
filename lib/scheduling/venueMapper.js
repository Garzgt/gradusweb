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

function filterVenuesForSubject(venues, programCode, programId, venueType, venueSubtype = null) {
  return venues.filter((v) => {
    if (!v.is_active)                  return false;
    if (v.venue_type !== venueType)    return false;
    if (venueSubtype && v.venue_subtype !== venueSubtype) return false;
    if (!isVenueAllowedForProgram(v.name, programCode))   return false;

    // Also check venue_program_restrictions table rows if present
    if (programId && Array.isArray(v.venue_program_restrictions) && v.venue_program_restrictions.length > 0) {
      const allowed = v.venue_program_restrictions.some(
        (r) => r.program_id === programId && r.is_allowed === true
      );
      if (!allowed) return false;
    }

    return true;
  });
}

function isVenueAllowedByProgramRows(venue, programId) {
  if (!programId) return true;
  if (!Array.isArray(venue?.venue_program_restrictions) || venue.venue_program_restrictions.length === 0) {
    return true;
  }

  return venue.venue_program_restrictions.some(
    (row) => row.program_id === programId && row.is_allowed === true
  );
}

function filterProgramAllowedVenues(candidates, programCode, programId) {
  return (candidates || []).filter((venue) => {
    if (!venue?.is_active) return false;
    if (!isVenueAllowedForProgram(venue.name, programCode)) return false;
    if (!isVenueAllowedByProgramRows(venue, programId)) return false;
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

// ── Main venue finder ─────────────────────────────────────────

export function findAvailableVenue(
  subject,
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

  // PE — open_area venues in priority order
  if (subject_type === 'pe') {
    const peVenues = getPEVenues(venues);
    return findFirstFreeVenue(peVenues, day, startTime, endTime, existingEntries, idx);
  }

  // BSHM combined lec+lab — kitchen first, then function_hall, then lecture fallback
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
    return findFirstFreeVenuePreferNonLibrary(lectureFallback, day, startTime, endTime, existingEntries, idx);
  }

  // BSHM lab session — kitchen or function_hall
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
    return findFirstFreeVenuePreferNonLibrary(lectureFallback, day, startTime, endTime, existingEntries, idx);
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
  // 2) COMLAB 1/2 as lecture fallback,
  // 3) Library — absolute last resort, only when both tiers above are full.
  // Which programs may reach Library at all is admin-configured via
  // venue_program_restrictions (Rooms & Venues), not hardcoded.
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

    return findFirstFreeVenue(libraryFallback, day, startTime, endTime, existingEntries, idx);
  }

  const candidates = filterVenuesForSubject(venues, programCode, programId, req.venue_type, req.venue_subtype);
  const found = findFirstFreeVenuePreferNonLibrary(candidates, day, startTime, endTime, existingEntries, idx);
  if (found) return found;

  return null;
}
