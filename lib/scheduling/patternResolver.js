// GRADUS scheduling — delivery pattern resolver
// Returns session blueprints ready for engine to commit

import { findFreeSlots } from './timeSlotUtils.js';
import {
  shouldSkipSubject,
  getAllowedDaysForSection,
  filterDaysBySectionDayCap,
  isDayAllowedForSection,
} from './restrictions.js';
import { findAvailableVenue } from './venueMapper.js';
import { selectBestTeacher, checkTeacherEligibility, hasTeacherAssignment } from './loadBalancer.js';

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
  const withinDayCap = filterDaysBySectionDayCap(section, allowed, existingEntries);
  return sortDaysByGap(sortDaysByLoad(withinDayCap, existingEntries), section.id, existingEntries);
}

function selectTeacherOrNull(
  subject,
  day,
  startTime,
  endTime,
  termId,
  teachers,
  assignments,
  availability,
  existingEntries,
  options = {}
) {
  const teacher = selectBestTeacher(
    subject,
    day,
    startTime,
    endTime,
    termId,
    teachers,
    assignments,
    availability,
    existingEntries,
    options
  );

  if (teacher) return teacher;

  // Spec: if no teacher assignment exists for the subject in this term,
  // still place the entry as unassigned (teacher_id = null).
  return hasTeacherAssignment(subject.id, termId, assignments) ? undefined : null;
}

function isTwoOneLectureLab(subject) {
  const lecUnits = Number(subject?.lec_units);
  const labUnits = Number(subject?.lab_units);
  return Math.abs(lecUnits - 2) < 0.01 && Math.abs(labUnits - 1) < 0.01;
}

function getSplitLecLabHours(subject) {
  const lectureHoursRaw = Number(subject?.lec_units);
  const labUnitsRaw = Number(subject?.lab_units);

  const lectureHours = Number.isFinite(lectureHoursRaw) && lectureHoursRaw > 0
    ? lectureHoursRaw
    : 2;
  const labHours = Number.isFinite(labUnitsRaw) && labUnitsRaw > 0
    ? labUnitsRaw * 3
    : 3;

  return { lectureHours, labHours };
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

  if (subject_type === 'lecture_lab') {
    // Policy: 2(1) lecture+lab subjects must always be split as 2h lecture + 3h lab.
    const forceSplitForTwoOne = isTwoOneLectureLab(subject);

    if (delivery_pattern === 'combined_lec_lab' && !forceSplitForTwoOne) {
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

  if (subject_type === 'pe') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { durationHours: 2, sessionPart: 'pe', requiresVenue: true }
    );
  }

  if (subject_type === 'ojt') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { durationHours: 6, sessionPart: 'ojt', requiresVenue: false }
    );
  }

  if (subject_type === 'lecture_only' && delivery_pattern === 'single_day') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { durationHours: 3, sessionPart: 'lecture', requiresVenue: true }
    );
  }

  if (delivery_pattern === 'single_day') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { durationHours: 3, sessionPart: 'lecture', requiresVenue: true }
    );
  }

  if (
    subject_type === 'lecture_only' &&
    (delivery_pattern === 'split_lec_lab' || delivery_pattern === 'split_lecture_only')
  ) {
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
    if (!isDayAllowedForSection(section, day, existingEntries)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(3, occupied);

    for (const slot of freeSlots) {
      const teacher = selectTeacherOrNull(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (teacher === undefined) continue;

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
    if (!isDayAllowedForSection(section, day, workingEntries)) continue;

    const occupied  = getSectionOccupied(section.id, day, workingEntries);
    const freeSlots = findFreeSlots(1.5, occupied);

    for (const slot of freeSlots) {
      let teacher;

      // Multi-session lecture-only subjects must keep the same teacher across both sessions.
      // Validate the first-session teacher first instead of re-ranking and skipping on mismatch.
      if (found.length === 1) {
        const firstTeacher = found[0]._teacher || null;

        if (firstTeacher) {
          const elig = checkTeacherEligibility(
            firstTeacher,
            subject,
            day,
            slot.start,
            slot.end,
            termId,
            assignments,
            availability,
            workingEntries,
            { sectionId: section.id }
          );
          if (!elig.eligible) continue;
          teacher = firstTeacher;
        } else {
          teacher = selectTeacherOrNull(
            subject,
            day,
            slot.start,
            slot.end,
            termId,
            teachers,
            assignments,
            availability,
            workingEntries,
            { sectionId: section.id }
          );
          if (teacher === undefined) continue;
          if (teacher) continue;
        }
      } else {
        teacher = selectTeacherOrNull(
          subject,
          day,
          slot.start,
          slot.end,
          termId,
          teachers,
          assignments,
          availability,
          workingEntries,
          { sectionId: section.id }
        );
        if (teacher === undefined) continue;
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
  teachers, assignments, availability, venues, existingEntries,
  options = {}
) {
  const durationHours = options.durationHours
    ?? (subject.subject_type === 'lecture_only' ? 3
      : subject.subject_type === 'pe' ? 2
      : subject.subject_type === 'ojt' ? 6
      : 3);
  const sessionPart = options.sessionPart
    ?? (subject.subject_type === 'lecture_only' ? 'lecture'
      : subject.subject_type === 'ojt' ? 'ojt'
      : 'pe');
  const requiresVenue = options.requiresVenue ?? (subject.subject_type !== 'ojt');
  const days          = getCandidateDays(section, existingEntries);

  for (const day of days) {
    if (!isDayAllowedForSection(section, day, existingEntries)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(durationHours, occupied);

    for (const slot of freeSlots) {
      const teacher = selectTeacherOrNull(
        subject,
        day,
        slot.start,
        slot.end,
        termId,
        teachers,
        assignments,
        availability,
        existingEntries,
        { sectionId: section.id }
      );

      if (teacher === undefined) continue;

      if (!requiresVenue) {
        return {
          blueprints: [makeBlueprint(subject, section, teacher, null, day, slot.start, slot.end, sessionPart)],
          unassigned: false,
          reason    : null,
        };
      }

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
  const { lectureHours, labHours } = getSplitLecLabHours(subject);

  // Try lecture-first then lab-first
  const result =
    trySplitLecLabOrder('lecture_first', subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, days, lectureHours, labHours) ||
    trySplitLecLabOrder('lab_first', subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, days, lectureHours, labHours) ||
    trySplitLecLabCoTeach(subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, days, lectureHours, labHours);

  if (result) return result;

  return {
    blueprints: [],
    unassigned: true,
    reason    : `No valid lec+lab day combination found for ${subject.subject_code} (split_lec_lab).`,
  };
}

function trySplitLecLabOrder(
  mode, subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries, allowedDays,
  lectureHours, labHours
) {
  const primaryHours  = mode === 'lecture_first' ? lectureHours : labHours;
  const primaryPart   = mode === 'lecture_first' ? 'lecture' : 'lab';
  const secondaryHours = mode === 'lecture_first' ? labHours : lectureHours;
  const secondaryPart  = mode === 'lecture_first' ? 'lab' : 'lecture';

  for (const primaryDay of allowedDays) {
    if (!isDayAllowedForSection(section, primaryDay, existingEntries)) continue;

    const primaryOccupied  = getSectionOccupied(section.id, primaryDay, existingEntries);
    const primaryFreeSlots = findFreeSlots(primaryHours, primaryOccupied);

    for (const primarySlot of primaryFreeSlots) {
      const teacher = selectTeacherOrNull(
        subject, primaryDay, primarySlot.start, primarySlot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (teacher === undefined) continue;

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
          let secondaryTeacher = teacher;

          if (teacher) {
            const elig = checkTeacherEligibility(
              teacher, subject, secondaryDay,
              secondarySlot.start, secondarySlot.end,
              termId, assignments, availability, projected,
              { sectionId: section.id }
            );
            if (!elig.eligible) continue;
          } else {
            secondaryTeacher = selectTeacherOrNull(
              subject,
              secondaryDay,
              secondarySlot.start,
              secondarySlot.end,
              termId,
              teachers,
              assignments,
              availability,
              projected,
              { sectionId: section.id }
            );
            if (secondaryTeacher === undefined) continue;
            if (secondaryTeacher) continue;
          }

          const secondaryVenue = findAvailableVenue(
            subject, secondaryPart, programCode, section.program_id,
            secondaryDay, secondarySlot.start, secondarySlot.end, venues, projected
          );
          if (!secondaryVenue) continue;

          const secondaryBp = makeBlueprint(
            subject, section, secondaryTeacher, secondaryVenue,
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
  teachers, assignments, availability, venues, existingEntries, allowedDays,
  lectureHours, labHours
) {
  for (const lecDay of allowedDays) {
    if (!isDayAllowedForSection(section, lecDay, existingEntries)) continue;

    const lecOccupied  = getSectionOccupied(section.id, lecDay, existingEntries);
    const lecFreeSlots = findFreeSlots(lectureHours, lecOccupied);

    for (const lecSlot of lecFreeSlots) {
      const lecTeacher = selectTeacherOrNull(
        subject, lecDay, lecSlot.start, lecSlot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (lecTeacher === undefined) continue;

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
        const labFreeSlots = findFreeSlots(labHours, labOccupied);

        for (const labSlot of labFreeSlots) {
          const labTeacher = selectTeacherOrNull(
            subject, labDay, labSlot.start, labSlot.end,
            termId, teachers, assignments, availability, projected,
            { sectionId: section.id }
          );
          if (labTeacher === undefined) continue;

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
    if (!isDayAllowedForSection(section, day, existingEntries)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(5, occupied);

    for (const slot of freeSlots) {
      const teacher = selectTeacherOrNull(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, existingEntries,
        { sectionId: section.id }
      );
      if (teacher === undefined) continue;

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
