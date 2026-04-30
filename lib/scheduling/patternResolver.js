// GRADUS scheduling — delivery pattern resolver
// Returns session blueprints ready for engine to commit

import { findFreeSlots, timeToMinutes } from './timeSlotUtils.js';
import {
  shouldSkipSubject,
  getAllowedDaysForSection,
  filterDaysBySectionDayCap,
  isDayAllowedForSection,
} from './restrictions.js';
import { findAvailableVenue } from './venueMapper.js';
import { getOffCampusVenue } from './restrictions.js';
import { selectBestTeacher, checkTeacherEligibility } from './loadBalancer.js';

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
  const loadByDay = new Map();
  for (const e of existingEntries) {
    const d = Number(e.day);
    loadByDay.set(d, (loadByDay.get(d) || 0) + 1);
  }
  return [...days].sort((a, b) => (loadByDay.get(Number(a)) || 0) - (loadByDay.get(Number(b)) || 0));
}

// Prefer days where the section already has fewer subjects (gap / density)
function sortDaysByGap(days, sectionId, existingEntries) {
  const countByDay = new Map();
  for (const e of existingEntries) {
    if (e.section_id !== sectionId) continue;
    const d = Number(e.day);
    countByDay.set(d, (countByDay.get(d) || 0) + 1);
  }
  return [...days].sort((a, b) => (countByDay.get(Number(a)) || 0) - (countByDay.get(Number(b)) || 0));
}

const DEFAULT_LONG_VACANT_THRESHOLD_MINUTES = 180;

function shouldPreferNonConsecutiveSubjectDays(options = {}) {
  const flag = options?.preferNonConsecutiveSubjectDays;
  if (flag === undefined || flag === null) return true;
  return Boolean(flag);
}

function shouldReduceLongVacantGaps(options = {}) {
  const flag = options?.reduceLongVacantGaps;
  if (flag === undefined || flag === null) return true;
  return Boolean(flag);
}

function getLongVacantGapMode(options = {}) {
  const mode = String(options?.longVacantGapMode || 'balanced').toLowerCase();
  return mode === 'strong' ? 'strong' : 'balanced';
}

function getLongVacantThresholdMinutes(options = {}) {
  const parsed = Number(options?.longVacantThresholdMinutes);
  if (!Number.isFinite(parsed) || parsed < 60) {
    return DEFAULT_LONG_VACANT_THRESHOLD_MINUTES;
  }

  return Math.floor(parsed);
}

function getSectionScheduledSubjectDays(sectionId, subjectId, existingEntries = []) {
  const days = (existingEntries || [])
    .filter(
      (entry) =>
        entry.section_id === sectionId &&
        entry.subject_id === subjectId
    )
    .map((entry) => Number(entry.day))
    .filter((day) => Number.isFinite(day));

  return new Set(days);
}

function getDayDistance(dayA, dayB) {
  const left = Number(dayA);
  const right = Number(dayB);
  if (!Number.isFinite(left) || !Number.isFinite(right)) return null;
  return Math.abs(left - right);
}

function prioritizeDaysBySubjectSpacing(
  sectionId,
  subjectId,
  days,
  existingEntries,
  options = {}
) {
  if (!Array.isArray(days) || days.length === 0) return [];
  if (!subjectId || !shouldPreferNonConsecutiveSubjectDays(options)) {
    return [...days];
  }

  const subjectDays = getSectionScheduledSubjectDays(
    sectionId,
    subjectId,
    existingEntries
  );

  if (subjectDays.size === 0) return [...days];

  return days
    .map((day, index) => {
      const distances = [...subjectDays]
        .map((subjectDay) => getDayDistance(subjectDay, day))
        .filter((distance) => Number.isFinite(distance));

      const minDistance = distances.length > 0
        ? Math.min(...distances)
        : null;

      // Soft preference: prioritize non-consecutive same-subject days when possible.
      let spacingRank = 2;
      if (minDistance !== null) {
        if (minDistance >= 2) spacingRank = 0;
        else if (minDistance === 1) spacingRank = 1;
      }

      return { day, index, spacingRank };
    })
    .sort((left, right) => {
      if (left.spacingRank !== right.spacingRank) {
        return left.spacingRank - right.spacingRank;
      }

      return left.index - right.index;
    })
    .map((entry) => entry.day);
}

function scoreProjectedDayVacantGaps(
  sectionId,
  day,
  slot,
  existingEntries = [],
  options = {}
) {
  if (!slot?.start || !slot?.end) return 0;

  const mode = getLongVacantGapMode(options);
  const thresholdMinutes = getLongVacantThresholdMinutes(options);
  const mediumGapMinutes = Math.max(60, thresholdMinutes - 60);

  const largeBase = mode === 'strong' ? 900 : 300;
  const largeSlope = mode === 'strong' ? 6 : 2.2;
  const mediumBase = mode === 'strong' ? 140 : 45;
  const mediumSlope = mode === 'strong' ? 1.6 : 0.8;
  const microSlope = mode === 'strong' ? 0.05 : 0.02;

  const dayEntries = (existingEntries || [])
    .filter(
      (entry) =>
        entry.section_id === sectionId &&
        Number(entry.day) === Number(day) &&
        entry.start_time &&
        entry.end_time
    )
    .map((entry) => ({
      start_time: entry.start_time,
      end_time: entry.end_time,
    }));

  dayEntries.push({
    start_time: slot.start,
    end_time: slot.end,
  });

  dayEntries.sort(
    (left, right) =>
      timeToMinutes(left.start_time) - timeToMinutes(right.start_time)
  );

  let penalty = 0;

  for (let index = 0; index < dayEntries.length - 1; index += 1) {
    const current = dayEntries[index];
    const next = dayEntries[index + 1];
    const gapMinutes =
      timeToMinutes(next.start_time) - timeToMinutes(current.end_time);

    if (!Number.isFinite(gapMinutes) || gapMinutes <= 0) continue;

    if (gapMinutes >= thresholdMinutes) {
      penalty += largeBase + (gapMinutes - thresholdMinutes) * largeSlope;
      continue;
    }

    if (gapMinutes >= mediumGapMinutes) {
      penalty += mediumBase + (gapMinutes - mediumGapMinutes) * mediumSlope;
      continue;
    }

    penalty += gapMinutes * microSlope;
  }

  return penalty;
}

function prioritizeSlotsBySectionGap(
  sectionId,
  day,
  slots,
  existingEntries,
  options = {}
) {
  if (!Array.isArray(slots) || slots.length <= 1) {
    return [...(slots || [])];
  }

  if (!shouldReduceLongVacantGaps(options)) {
    return [...slots];
  }

  return [...slots]
    .map((slot, index) => ({
      slot,
      index,
      gapPenalty: scoreProjectedDayVacantGaps(
        sectionId,
        day,
        slot,
        existingEntries,
        options
      ),
    }))
    .sort((left, right) => {
      if (left.gapPenalty !== right.gapPenalty) {
        return left.gapPenalty - right.gapPenalty;
      }

      const timeDiff = timeToMinutes(left.slot.start) - timeToMinutes(right.slot.start);
      if (timeDiff !== 0) return timeDiff;

      return left.index - right.index;
    })
    .map((entry) => entry.slot);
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
  const allowMaxOverload = options.allowMaxOverload === true || subject?.subject_type === 'ojt';
  const eligibilityOptions = allowMaxOverload
    ? { ...options, ignoreMaxDays: true, ignoreMaxLoad: true }
    : options;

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
    eligibilityOptions
  );

  if (teacher) return teacher;

  return undefined;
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
  venues, existingEntries,
  options = {}
) {
  if (shouldSkipSubject(subject)) {
    return { blueprints: [], unassigned: false, reason: 'NSTP skipped.' };
  }

  const { subject_type, delivery_pattern } = subject;

  if (subject_type === 'lecture_lab') {
    if (delivery_pattern === 'combined_lec_lab') {
      return resolveCombinedLecLab(
        subject, section, termId, programCode,
        teachers, assignments, availability, venues, existingEntries, options
      );
    }
    return resolveSplitLecLab(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, options
    );
  }

  if (subject_type === 'pe') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { ...options, durationHours: 2, sessionPart: 'pe', requiresVenue: true }
    );
  }

  if (subject_type === 'ojt') {
    return resolveOjt(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      options
    );
  }

  if (delivery_pattern === 'single_day') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { ...options, durationHours: 3, sessionPart: 'lecture', requiresVenue: true }
    );
  }

  if (
    subject_type === 'lecture_only' &&
    (delivery_pattern === 'split_lec_lab' || delivery_pattern === 'split_lecture_only')
  ) {
    return resolveSplitLectureOnly(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, options
    );
  }

  // Default: flexible (lecture_only and anything else)
  return resolveFlexible(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries, options
  );
}

// ── Flexible (lecture_only) ───────────────────────────────────
// Option A: 3h straight; Option B fallback: 1.5h × 2 separate days

function resolveFlexible(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries,
  options = {}
) {
  const days = getCandidateDays(section, existingEntries);
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options
  );

  // Option A — 3h single block (uses 1 day, preserves day cap for other subjects)
  for (const day of spacingPreferredDays) {
    if (!isDayAllowedForSection(section, day, existingEntries)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(3, occupied);
    const candidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      day,
      freeSlots,
      existingEntries,
      options
    );

    for (const slot of candidateSlots) {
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

  // Option B — 1.5h × 2 separate days fallback
  return resolveFlexibleSplit(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries, days, options
  );
}

function resolveFlexibleSplit(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries, allowedDays,
  options = {}
) {
  const found          = [];
  const workingEntries = [...existingEntries];
  const usedDays       = new Set();
  const attemptedDays  = new Set();

  while (found.length < 2) {
    const remainingDays = allowedDays.filter(
      (day) => !attemptedDays.has(Number(day)) && !usedDays.has(Number(day))
    );
    if (remainingDays.length === 0) break;

    const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
      section.id,
      subject.id,
      remainingDays,
      workingEntries,
      options
    );

    let placedInPass = false;

    for (const day of spacingPreferredDays) {
      attemptedDays.add(Number(day));
      if (usedDays.has(Number(day))) continue;
      if (!isDayAllowedForSection(section, day, workingEntries)) continue;

      const occupied  = getSectionOccupied(section.id, day, workingEntries);
      const freeSlots = findFreeSlots(1.5, occupied);
      const candidateSlots = prioritizeSlotsBySectionGap(
        section.id,
        day,
        freeSlots,
        workingEntries,
        options
      );

      for (const slot of candidateSlots) {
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
        placedInPass = true;
        break;
      }

      if (placedInPass) break;
    }

    if (!placedInPass) break;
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
  teachers, assignments, availability, venues, existingEntries,
  options = {}
) {
  const days = getCandidateDays(section, existingEntries);
  return resolveFlexibleSplit(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries, days, options
  );
}

// ── Single day ────────────────────────────────────────────────
// PE = 2h, OJT = 6h (no venue)

function resolveOjt(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries,
  options = {}
) {
  const normalizedProgramCode = String(programCode || '').trim().toUpperCase();
  const ojtOptions = { ...options, allowMaxOverload: true };

  // OJT policy:
  // - BSIT/BSBA/BEED: 6 hours straight, once a week.
  // - BSHM: 3 hours per day, 3 times a week.
  // OJT is off-campus and must never consume in-campus venues.
  if (normalizedProgramCode === 'BSHM') {
    return resolveBSHMOjtSplit(
      subject,
      section,
      termId,
      teachers,
      assignments,
      availability,
      venues,
      existingEntries,
      ojtOptions
    );
  }

  return resolveSingleDay(
    subject,
    section,
    termId,
    programCode,
    teachers,
    assignments,
    availability,
    venues,
    existingEntries,
    {
      ...ojtOptions,
      durationHours: 6,
      sessionPart: 'ojt',
      requiresVenue: false,
    }
  );
}

function resolveBSHMOjtSplit(
  subject, section, termId,
  teachers, assignments, availability, venues, existingEntries,
  options = {}
) {
  const sessionsNeeded = 3;
  const sessionHours = 3;
  const offCampusVenue = getOffCampusVenue(venues);
  const allowMaxOverload = options.allowMaxOverload === true || subject?.subject_type === 'ojt';
  const eligibilityOptions = allowMaxOverload
    ? { sectionId: section.id, ignoreMaxDays: true, ignoreMaxLoad: true }
    : { sectionId: section.id };
  const found = [];
  const usedDays = new Set();
  const workingEntries = [...existingEntries];

  while (found.length < sessionsNeeded) {
    const candidateDays = prioritizeDaysBySubjectSpacing(
      section.id,
      subject.id,
      getCandidateDays(section, workingEntries).filter(
        (day) => !usedDays.has(Number(day))
      ),
      workingEntries,
      options
    );

    if (candidateDays.length === 0) break;

    let placedInPass = false;

    for (const day of candidateDays) {
      if (!isDayAllowedForSection(section, day, workingEntries)) continue;

      const occupied = getSectionOccupied(section.id, day, workingEntries);
      const freeSlots = findFreeSlots(sessionHours, occupied);
      const candidateSlots = prioritizeSlotsBySectionGap(
        section.id,
        day,
        freeSlots,
        workingEntries,
        options
      );

      for (const slot of candidateSlots) {
        let teacher;

        // Keep the same teacher across all OJT sessions for the same subject-section.
        if (found.length > 0) {
          const firstTeacher = found[0]._teacher || null;

          if (firstTeacher) {
            const eligibility = checkTeacherEligibility(
              firstTeacher,
              subject,
              day,
              slot.start,
              slot.end,
              termId,
              assignments,
              availability,
              workingEntries,
              eligibilityOptions
            );
            if (!eligibility.eligible) continue;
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
              { sectionId: section.id, allowMaxOverload }
            );
            if (teacher === undefined) continue;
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
            { sectionId: section.id, allowMaxOverload }
          );
          if (teacher === undefined) continue;
        }

        const bp = makeBlueprint(
          subject,
          section,
          teacher,
          offCampusVenue || null,
          day,
          slot.start,
          slot.end,
          'ojt'
        );

        found.push(bp);
        workingEntries.push(toProjectedEntry(bp));
        usedDays.add(Number(day));
        placedInPass = true;
        break;
      }

      if (placedInPass) break;
    }

    if (!placedInPass) break;
  }

  if (found.length === sessionsNeeded) {
    return { blueprints: found, unassigned: false, reason: null };
  }

  return {
    blueprints: [],
    unassigned: true,
    reason:
      `No valid slot combination found for ${subject.subject_code} ` +
      '(BSHM OJT requires 3h per day, 3 times a week, with no venue).',
  };
}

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
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options
  );

  for (const day of spacingPreferredDays) {
    if (!isDayAllowedForSection(section, day, existingEntries)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(durationHours, occupied);
    const candidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      day,
      freeSlots,
      existingEntries,
      options
    );

    for (const slot of candidateSlots) {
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
        { sectionId: section.id, allowMaxOverload: options.allowMaxOverload }
      );

      if (teacher === undefined) continue;

      if (!requiresVenue) {
        const offCampusVenue = getOffCampusVenue(venues);
        return {
          blueprints: [makeBlueprint(subject, section, teacher, offCampusVenue || null, day, slot.start, slot.end, sessionPart)],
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
  teachers, assignments, availability, venues, existingEntries,
  options = {}
) {
  const days = getCandidateDays(section, existingEntries);
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options
  );
  const { lectureHours, labHours } = getSplitLecLabHours(subject);

  // Try lecture-first then lab-first
  const result =
    trySplitLecLabOrder('lecture_first', subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, spacingPreferredDays, lectureHours, labHours, options) ||
    trySplitLecLabOrder('lab_first', subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, spacingPreferredDays, lectureHours, labHours, options) ||
    trySplitLecLabCoTeach(subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, spacingPreferredDays, lectureHours, labHours, options);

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
  lectureHours, labHours,
  options = {}
) {
  const primaryHours  = mode === 'lecture_first' ? lectureHours : labHours;
  const primaryPart   = mode === 'lecture_first' ? 'lecture' : 'lab';
  const secondaryHours = mode === 'lecture_first' ? labHours : lectureHours;
  const secondaryPart  = mode === 'lecture_first' ? 'lab' : 'lecture';

  for (const primaryDay of allowedDays) {
    if (!isDayAllowedForSection(section, primaryDay, existingEntries)) continue;

    const primaryOccupied  = getSectionOccupied(section.id, primaryDay, existingEntries);
    const primaryFreeSlots = findFreeSlots(primaryHours, primaryOccupied);
    const primaryCandidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      primaryDay,
      primaryFreeSlots,
      existingEntries,
      options
    );

    for (const primarySlot of primaryCandidateSlots) {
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
      const spacingPreferredSecondaryDays = prioritizeDaysBySubjectSpacing(
        section.id,
        subject.id,
        secondaryDays,
        projected,
        options
      );

      for (const secondaryDay of spacingPreferredSecondaryDays) {
        // Teacher must also be eligible on the secondary day
        const secondaryOccupied  = getSectionOccupied(section.id, secondaryDay, projected);
        const secondaryFreeSlots = findFreeSlots(secondaryHours, secondaryOccupied);
        const secondaryCandidateSlots = prioritizeSlotsBySectionGap(
          section.id,
          secondaryDay,
          secondaryFreeSlots,
          projected,
          options
        );

        for (const secondarySlot of secondaryCandidateSlots) {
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
  lectureHours, labHours,
  options = {}
) {
  const spacingPreferredLecDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    allowedDays,
    existingEntries,
    options
  );

  for (const lecDay of spacingPreferredLecDays) {
    if (!isDayAllowedForSection(section, lecDay, existingEntries)) continue;

    const lecOccupied  = getSectionOccupied(section.id, lecDay, existingEntries);
    const lecFreeSlots = findFreeSlots(lectureHours, lecOccupied);
    const lecCandidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      lecDay,
      lecFreeSlots,
      existingEntries,
      options
    );

    for (const lecSlot of lecCandidateSlots) {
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
      const spacingPreferredLabDays = prioritizeDaysBySubjectSpacing(
        section.id,
        subject.id,
        labDays,
        projected,
        options
      );

      for (const labDay of spacingPreferredLabDays) {
        const labOccupied  = getSectionOccupied(section.id, labDay, projected);
        const labFreeSlots = findFreeSlots(labHours, labOccupied);
        const labCandidateSlots = prioritizeSlotsBySectionGap(
          section.id,
          labDay,
          labFreeSlots,
          projected,
          options
        );

        for (const labSlot of labCandidateSlots) {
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
  teachers, assignments, availability, venues, existingEntries,
  options = {}
) {
  const days = getCandidateDays(section, existingEntries);
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options
  );

  for (const day of spacingPreferredDays) {
    if (!isDayAllowedForSection(section, day, existingEntries)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(5, occupied);
    const candidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      day,
      freeSlots,
      existingEntries,
      options
    );

    for (const slot of candidateSlots) {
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
