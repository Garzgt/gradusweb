// GRADUS scheduling — delivery pattern resolver
// Returns session blueprints ready for engine to commit

import { findFreeSlots, getEndTime } from './timeSlotUtils.js';
import { shouldSkipSubject, isSaturdayAllowedForSection, getAllowedDaysForSection } from './restrictions.js';
import { findAvailableVenue } from './venueMapper.js';
import { selectBestTeacher, checkTeacherEligibility, getTeacherOccupiedSlots } from './loadBalancer.js';

// ── Blueprint factory ─────────────────────────────────────────

export function makeBlueprint(subject, section, teacher, venue, day, startTime, endTime, sessionPart) {
  return {
    subject_id   : subject.id,
    section_id   : section.id,
    teacher_id   : teacher ? teacher.id   : null,
    venue_id     : venue   ? venue.id     : null,
    day,
    start_time   : startTime,
    end_time     : endTime,
    session_part : sessionPart,
    status       : 'generated',
    // enrichment (stripped before DB insert)
    _subject     : subject,
    _section     : section,
    _teacher     : teacher,
    _venue       : venue,
  };
}

export function cleanBlueprint(bp) {
  const { _subject, _section, _teacher, _venue, day, session_part, status, ...clean } = bp;
  const programId = _section?.program_id || null;
  if (!programId) {
    throw new Error('Cannot insert schedule entry without section program_id.');
  }

  return {
    ...clean,
    program_id: programId,
    curriculum_version_id: _section?.curriculum_version_id || null,
    day_of_week: day,
    session_type: session_part,
    schedule_status: 'draft',
  };
}

export function cleanBlueprints(blueprints) {
  return blueprints.map(cleanBlueprint);
}

// Convert blueprint to a projected entry for in-flight overlap checks
export function toProjectedEntry(bp) {
  return {
    ...bp,
    subject : bp._subject || null,
    section : bp._section || null,
    teacher : bp._teacher || null,
    venue   : bp._venue   || null,
  };
}

// ── Section occupied slots helper ─────────────────────────────

export function getSectionOccupied(sectionId, day, existingEntries) {
  return existingEntries
    .filter((e) => e.section_id === sectionId && Number(e.day) === Number(day))
    .map((e) => ({ start_time: e.start_time, end_time: e.end_time }));
}

// ── Allowed days with load-balancing sort ─────────────────────
// Prefer days with fewer total entries (spreads load across the week)

function sortDaysByLoad(days, existingEntries) {
  return [...days].sort((a, b) => {
    const loadA = existingEntries.filter((e) => Number(e.day) === Number(a)).length;
    const loadB = existingEntries.filter((e) => Number(e.day) === Number(b)).length;
    return loadA - loadB;
  });
}

// Prefer days where the section already has fewer subjects (gap / density)
function sortDaysByGap(days, sectionId, existingEntries) {
  return [...days].sort((a, b) => {
    const countA = existingEntries.filter(
      (e) => e.section_id === sectionId && Number(e.day) === Number(a)
    ).length;
    const countB = existingEntries.filter(
      (e) => e.section_id === sectionId && Number(e.day) === Number(b)
    ).length;
    return countA - countB;
  });
}

function getCandidateDays(section, existingEntries) {
  const allowed = getAllowedDaysForSection(section);
  return sortDaysByGap(sortDaysByLoad(allowed, existingEntries), section.id, existingEntries);
}

// ── Main router ───────────────────────────────────────────────

export function resolvePattern(
  subject, section, termId, programCode,
  teachers, assignments, availability,
  venues, existingEntries
) {
  if (shouldSkipSubject(subject)) {
    return { blueprints: [], unassigned: false, reason: 'NSTP skipped.' };
  }

  const { subject_type, delivery_pattern } = subject;

  if (subject_type === 'pe' || delivery_pattern === 'single_day') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries
    );
  }

  if (subject_type === 'lecture_lab') {
    if (delivery_pattern === 'combined_lec_lab') {
      return resolveCombinedLecLab(
        subject, section, termId, programCode,
        teachers, assignments, availability, venues, existingEntries
      );
    }
    return resolveSplitLecLab(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries
    );
  }

  if (delivery_pattern === 'split_lecture_only') {
    return resolveSplitLectureOnly(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries
    );
  }

  // Default: flexible (lecture_only and anything else)
  return resolveFlexible(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries
  );
}

// ── Flexible (lecture_only) ───────────────────────────────────
// Option A: 3h straight; Option B fallback: 1.5h × 2 separate days

function resolveFlexible(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries
) {
  const days = getCandidateDays(section, existingEntries);

  // Option A — 3h single block
  for (const day of days) {
    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(3, occupied);

    for (const slot of freeSlots) {
      const teacher = selectBestTeacher(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (!teacher) continue;

      const venue = findAvailableVenue(
        subject, 'lecture', programCode, section.program_id,
        day, slot.start, slot.end, venues, existingEntries
      );
      if (!venue) continue;

      return {
        blueprints: [makeBlueprint(subject, section, teacher, venue, day, slot.start, slot.end, 'lecture')],
        unassigned: false,
        reason    : null,
      };
    }
  }

  // Option B — 1.5h × 2 separate days
  return resolveFlexibleSplit(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries, days
  );
}

function resolveFlexibleSplit(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries, allowedDays
) {
  const found          = [];
  const workingEntries = [...existingEntries];
  const usedDays       = new Set();

  for (const day of allowedDays) {
    if (usedDays.has(Number(day))) continue;
    if (found.length >= 2) break;

    const occupied  = getSectionOccupied(section.id, day, workingEntries);
    const freeSlots = findFreeSlots(1.5, occupied);

    for (const slot of freeSlots) {
      const teacher = selectBestTeacher(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, workingEntries,
        { sectionId: section.id }
      );
      if (!teacher) continue;

      // For the second session, the same teacher must also be eligible
      if (found.length === 1) {
        const firstBp = found[0];
        if (firstBp._teacher && firstBp._teacher.id !== teacher.id) continue;
      }

      const venue = findAvailableVenue(
        subject, 'lecture', programCode, section.program_id,
        day, slot.start, slot.end, venues, workingEntries
      );
      if (!venue) continue;

      const bp = makeBlueprint(subject, section, teacher, venue, day, slot.start, slot.end, 'lecture');
      found.push(bp);
      workingEntries.push(toProjectedEntry(bp));
      usedDays.add(Number(day));
      break;
    }
  }

  if (found.length === 2) {
    return { blueprints: found, unassigned: false, reason: null };
  }

  return {
    blueprints: [],
    unassigned: true,
    reason    : `No valid slot found for ${subject.subject_code} (flexible). No 3h block or 1.5h×2 available.`,
  };
}

// ── Split lecture only — always 1.5h × 2 separate days ────────

function resolveSplitLectureOnly(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries
) {
  const days = getCandidateDays(section, existingEntries);
  return resolveFlexibleSplit(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries, days
  );
}

// ── Single day ────────────────────────────────────────────────
// PE = 2h, OJT = 6h (no venue)

function resolveSingleDay(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries
) {
  const durationHours = subject.subject_type === 'pe'  ? 2
                      : subject.subject_type === 'ojt' ? 6
                      : 2;
  const sessionPart   = subject.subject_type === 'ojt' ? 'ojt' : 'pe';
  const days          = getCandidateDays(section, existingEntries);

  for (const day of days) {
    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(durationHours, occupied);

    for (const slot of freeSlots) {
      // OJT: teacher optional, no venue
      if (subject.subject_type === 'ojt') {
        const teacher = selectBestTeacher(
          subject, day, slot.start, slot.end,
          termId, teachers, assignments, availability, existingEntries,
          { sectionId: section.id }
        );
        // teacher may be null for OJT
        return {
          blueprints: [makeBlueprint(subject, section, teacher, null, day, slot.start, slot.end, 'ojt')],
          unassigned: false,
          reason    : null,
        };
      }

      // PE
      const teacher = selectBestTeacher(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (!teacher) continue;

      const venue = findAvailableVenue(
        subject, sessionPart, programCode, section.program_id,
        day, slot.start, slot.end, venues, existingEntries
      );
      if (!venue) continue;

      return {
        blueprints: [makeBlueprint(subject, section, teacher, venue, day, slot.start, slot.end, sessionPart)],
        unassigned: false,
        reason    : null,
      };
    }
  }

  return {
    blueprints: [],
    unassigned: true,
    reason    : `No valid slot found for ${subject.subject_code} (${subject.subject_type} single_day).`,
  };
}

// ── Split lec+lab — lecture (2h) and lab (3h) on separate days ─

function resolveSplitLecLab(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries
) {
  const days = getCandidateDays(section, existingEntries);

  // Try lecture-first then lab-first
  const result =
    trySplitLecLabOrder('lecture_first', subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, days) ||
    trySplitLecLabOrder('lab_first', subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, days) ||
    trySplitLecLabCoTeach(subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, days);

  if (result) return result;

  return {
    blueprints: [],
    unassigned: true,
    reason    : `No valid lec+lab day combination found for ${subject.subject_code} (split_lec_lab).`,
  };
}

function trySplitLecLabOrder(
  mode, subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries, allowedDays
) {
  const primaryHours  = mode === 'lecture_first' ? 2 : 3;
  const primaryPart   = mode === 'lecture_first' ? 'lecture' : 'lab';
  const secondaryHours = mode === 'lecture_first' ? 3 : 2;
  const secondaryPart  = mode === 'lecture_first' ? 'lab' : 'lecture';

  for (const primaryDay of allowedDays) {
    const primaryOccupied  = getSectionOccupied(section.id, primaryDay, existingEntries);
    const primaryFreeSlots = findFreeSlots(primaryHours, primaryOccupied);

    for (const primarySlot of primaryFreeSlots) {
      const teacher = selectBestTeacher(
        subject, primaryDay, primarySlot.start, primarySlot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (!teacher) continue;

      const primaryVenue = findAvailableVenue(
        subject, primaryPart, programCode, section.program_id,
        primaryDay, primarySlot.start, primarySlot.end, venues, existingEntries
      );
      if (!primaryVenue) continue;

      const primaryBp = makeBlueprint(
        subject, section, teacher, primaryVenue,
        primaryDay, primarySlot.start, primarySlot.end, primaryPart
      );
      const projected = [...existingEntries, toProjectedEntry(primaryBp)];

      // Try secondary day — must be different from primary
      const secondaryDays = getCandidateDays(section, projected)
        .filter((d) => Number(d) !== Number(primaryDay));

      for (const secondaryDay of secondaryDays) {
        // Teacher must also be eligible on the secondary day
        const secondaryOccupied  = getSectionOccupied(section.id, secondaryDay, projected);
        const secondaryFreeSlots = findFreeSlots(secondaryHours, secondaryOccupied);

        for (const secondarySlot of secondaryFreeSlots) {
          const elig = checkTeacherEligibility(
            teacher, subject, secondaryDay,
            secondarySlot.start, secondarySlot.end,
            termId, assignments, availability, projected,
            { sectionId: section.id }
          );
          if (!elig.eligible) continue;

          const secondaryVenue = findAvailableVenue(
            subject, secondaryPart, programCode, section.program_id,
            secondaryDay, secondarySlot.start, secondarySlot.end, venues, projected
          );
          if (!secondaryVenue) continue;

          const secondaryBp = makeBlueprint(
            subject, section, teacher, secondaryVenue,
            secondaryDay, secondarySlot.start, secondarySlot.end, secondaryPart
          );

          const blueprints = mode === 'lecture_first'
            ? [primaryBp, secondaryBp]
            : [secondaryBp, primaryBp];

          return { blueprints, unassigned: false, reason: null };
        }
      }
    }
  }

  return null;
}

// Co-teach fallback: different teachers for lecture and lab
function trySplitLecLabCoTeach(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries, allowedDays
) {
  for (const lecDay of allowedDays) {
    const lecOccupied  = getSectionOccupied(section.id, lecDay, existingEntries);
    const lecFreeSlots = findFreeSlots(2, lecOccupied);

    for (const lecSlot of lecFreeSlots) {
      const lecTeacher = selectBestTeacher(
        subject, lecDay, lecSlot.start, lecSlot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (!lecTeacher) continue;

      const lecVenue = findAvailableVenue(
        subject, 'lecture', programCode, section.program_id,
        lecDay, lecSlot.start, lecSlot.end, venues, existingEntries
      );
      if (!lecVenue) continue;

      const lecBp     = makeBlueprint(subject, section, lecTeacher, lecVenue, lecDay, lecSlot.start, lecSlot.end, 'lecture');
      const projected = [...existingEntries, toProjectedEntry(lecBp)];

      const labDays = getCandidateDays(section, projected)
        .filter((d) => Number(d) !== Number(lecDay));

      for (const labDay of labDays) {
        const labOccupied  = getSectionOccupied(section.id, labDay, projected);
        const labFreeSlots = findFreeSlots(3, labOccupied);

        for (const labSlot of labFreeSlots) {
          const labTeacher = selectBestTeacher(
            subject, labDay, labSlot.start, labSlot.end,
            termId, teachers, assignments, availability, projected,
            { sectionId: section.id }
          );
          if (!labTeacher) continue;

          const labVenue = findAvailableVenue(
            subject, 'lab', programCode, section.program_id,
            labDay, labSlot.start, labSlot.end, venues, projected
          );
          if (!labVenue) continue;

          const labBp = makeBlueprint(subject, section, labTeacher, labVenue, labDay, labSlot.start, labSlot.end, 'lab');
          return {
            blueprints: [lecBp, labBp],
            unassigned: false,
            reason    : null,
          };
        }
      }
    }
  }

  return null;
}

// ── Combined lec+lab — 5h straight, single day ────────────────

function resolveCombinedLecLab(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries
) {
  const days = getCandidateDays(section, existingEntries);

  for (const day of days) {
    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(5, occupied);

    for (const slot of freeSlots) {
      const teacher = selectBestTeacher(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (!teacher) continue;

      const venue = findAvailableVenue(
        subject, 'combined', programCode, section.program_id,
        day, slot.start, slot.end, venues, existingEntries
      );
      if (!venue) continue;

      return {
        blueprints: [makeBlueprint(subject, section, teacher, venue, day, slot.start, slot.end, 'combined')],
        unassigned: false,
        reason    : null,
      };
    }
  }

  return {
    blueprints: [],
    unassigned: true,
    reason    : `No 5h block available for ${subject.subject_code} (combined_lec_lab).`,
  };
}
