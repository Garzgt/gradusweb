// GRADUS scheduling — delivery pattern resolver
// Returns session blueprints ready for engine to commit

import { findFreeSlots, timeToMinutes, isTimeOverlap, violatesEarlyDayCutoff, DAYS_OF_WEEK } from './timeSlotUtils.js';
import {
  shouldSkipSubject,
  getAllowedDaysForSection,
  filterDaysBySectionDayCap,
  isDayAllowedForSection,
  getSectionMaxClassDaysPerWeek,
  getQualifiedTeachers,
  getTeacherAvailableDays,
  isTeacherAvailableOnDay,
  isWithinTeacherAvailability,
  isTeacherWithinMaxDays,
  isTeacherWithinMaxLoad,
} from './restrictions.js';
import { findAvailableVenue, findAvailableVenueWithPreference, isVenueFree } from './venueMapper.js';
import { getOffCampusVenue } from './restrictions.js';
import { selectBestTeacher, checkTeacherEligibility, getTeacherOccupiedSlots } from './loadBalancer.js';

// Optional admin preference (teacher_subject_assignments.preferred_venue_id) —
// looked up right after a teacher is selected, so findAvailableVenueWithPreference
// can try that specific room first for this teacher's sessions of this subject.
function getPreferredVenueId(teacherId, subjectId, assignments, idx = null) {
  if (!teacherId || !subjectId) return null;
  if (idx?.assignmentByTeacherSubject) {
    return idx.assignmentByTeacherSubject.get(`${teacherId}|${subjectId}`)?.preferred_venue_id || null;
  }
  return (assignments || []).find(
    (a) => a?.teacher_id === teacherId && a?.subject_id === subjectId
  )?.preferred_venue_id || null;
}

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
    // Explicit on every row, never just absent — a bulk insert batch where
    // only SOME rows carry this key sends NULL for the rest instead of
    // letting the column default apply (PostgREST derives one consistent
    // column list across the whole batch), which trips the NOT NULL
    // constraint. Only runEarlyCutoffFallbackRescue in engine.js ever sets
    // this true; every other blueprint explicitly gets false here.
    early_cutoff_flagged: Boolean(clean.early_cutoff_flagged),
    // Same deal, set by runBreakOverlapFallbackRescue.
    break_overlap_flagged: Boolean(clean.break_overlap_flagged),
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

export function getSectionOccupied(sectionId, day, existingEntries, idx = null) {
  if (idx?.bySectionDay) {
    return idx.bySectionDay.get(`${sectionId}|${Number(day)}`) || [];
  }
  return existingEntries
    .filter((e) => e.section_id === sectionId && Number(e.day) === Number(day))
    .map((e) => ({ start_time: e.start_time, end_time: e.end_time }));
}

// ── Lightweight idx updater for multi-session local state ─────
// Updates only the dynamic running fields; used inside multi-session resolvers
// to keep local idx in sync with locally-placed blueprints.

function addProjectedToLocalIdx(idx, entry) {
  if (!idx || !entry) return;
  const teacherId = entry.teacher_id;
  const sectionId = entry.section_id;
  const subjectId = entry.subject_id || null;
  const day       = Number(entry.day);
  if (!Number.isFinite(day)) return;

  const slot = { start_time: entry.start_time, end_time: entry.end_time };

  if (teacherId && idx.byTeacherDay) {
    const key = `${teacherId}|${day}`;
    if (!idx.byTeacherDay.has(key)) idx.byTeacherDay.set(key, []);
    idx.byTeacherDay.get(key).push(slot);
  }
  if (teacherId && idx.teacherDays) {
    if (!idx.teacherDays.has(teacherId)) idx.teacherDays.set(teacherId, new Set());
    idx.teacherDays.get(teacherId).add(day);
  }
  if (teacherId && sectionId && subjectId && idx.teacherLoad) {
    if (!idx.teacherLoad.has(teacherId)) idx.teacherLoad.set(teacherId, { units: 0, counted: new Set() });
    const loadData = idx.teacherLoad.get(teacherId);
    const key = `${sectionId}_${subjectId}`;
    if (!loadData.counted.has(key)) {
      loadData.counted.add(key);
      const units = Number(entry._subject?.credit_units || entry.subject?.credit_units || 0);
      loadData.units += units;
    }
  }
  if (teacherId && sectionId && subjectId && idx.teacherSubjectSections) {
    const tsKey = `${teacherId}|${subjectId}`;
    if (!idx.teacherSubjectSections.has(tsKey)) idx.teacherSubjectSections.set(tsKey, new Set());
    idx.teacherSubjectSections.get(tsKey).add(sectionId);
  }
  if (sectionId && idx.bySection) {
    if (!idx.bySection.has(sectionId)) idx.bySection.set(sectionId, []);
    idx.bySection.get(sectionId).push(entry);
  }
  if (sectionId && idx.bySectionDay) {
    const key = `${sectionId}|${day}`;
    if (!idx.bySectionDay.has(key)) idx.bySectionDay.set(key, []);
    idx.bySectionDay.get(key).push(slot);
  }

  if (idx.byDay) idx.byDay.set(day, (idx.byDay.get(day) || 0) + 1);

  const venueId = entry.venue_id;
  if (venueId && idx.byVenueDay) {
    const vdKey = `${venueId}|${day}`;
    if (!idx.byVenueDay.has(vdKey)) idx.byVenueDay.set(vdKey, []);
    idx.byVenueDay.get(vdKey).push(slot);
  }
}

function cloneLocalIdx(idx) {
  if (!idx) return null;
  return {
    availabilityByTeacher: idx.availabilityByTeacher,
    qualifiedBySubject   : idx.qualifiedBySubject,
    assignmentSet        : idx.assignmentSet,
    assignmentByTeacherSubject: idx.assignmentByTeacherSubject,
    byTeacherDay : idx.byTeacherDay ? new Map([...idx.byTeacherDay].map(([k, v]) => [k, [...v]])) : undefined,
    teacherDays  : idx.teacherDays  ? new Map([...idx.teacherDays].map(([k, v]) => [k, new Set(v)])) : undefined,
    teacherLoad  : idx.teacherLoad  ? new Map([...idx.teacherLoad].map(([k, v]) => [k, { units: v.units, counted: new Set(v.counted) }])) : undefined,
    teacherSubjectSections: idx.teacherSubjectSections ? new Map([...idx.teacherSubjectSections].map(([k, v]) => [k, new Set(v)])) : undefined,
    bySection    : idx.bySection    ? new Map([...idx.bySection].map(([k, v]) => [k, [...v]])) : undefined,
    bySectionDay : idx.bySectionDay ? new Map([...idx.bySectionDay].map(([k, v]) => [k, [...v]])) : undefined,
    byDay        : idx.byDay        ? new Map(idx.byDay) : undefined,
    byVenueDay   : idx.byVenueDay   ? new Map([...idx.byVenueDay].map(([k, v]) => [k, [...v]])) : undefined,
  };
}

// ── Allowed days with load-balancing sort ─────────────────────
// Prefer days with fewer total entries (spreads load across the week)

function sortDaysByLoad(days, existingEntries, idx = null) {
  if (idx?.byDay) {
    return [...days].sort((a, b) => (idx.byDay.get(Number(a)) || 0) - (idx.byDay.get(Number(b)) || 0));
  }
  const loadByDay = new Map();
  for (const e of existingEntries) {
    const d = Number(e.day);
    loadByDay.set(d, (loadByDay.get(d) || 0) + 1);
  }
  return [...days].sort((a, b) => (loadByDay.get(Number(a)) || 0) - (loadByDay.get(Number(b)) || 0));
}

// Prefer days where the section already has fewer subjects (gap / density)
function sortDaysByGap(days, sectionId, existingEntries, idx = null) {
  if (idx?.bySectionDay) {
    return [...days].sort((a, b) =>
      (idx.bySectionDay.get(`${sectionId}|${Number(a)}`)?.length || 0) -
      (idx.bySectionDay.get(`${sectionId}|${Number(b)}`)?.length || 0)
    );
  }
  const countByDay = new Map();
  for (const e of existingEntries) {
    if (e.section_id !== sectionId) continue;
    const d = Number(e.day);
    countByDay.set(d, (countByDay.get(d) || 0) + 1);
  }
  return [...days].sort((a, b) => (countByDay.get(Number(a)) || 0) - (countByDay.get(Number(b)) || 0));
}

const DEFAULT_LONG_VACANT_THRESHOLD_MINUTES = 180;

function shouldEnforceExactClassDays(options = {}) {
  const flag = options?.enforceExactClassDaysPerWeek;
  if (flag === undefined || flag === null) return true;
  return Boolean(flag);
}

function shouldEnforceMaxSubjectsPerDay(options = {}) {
  const flag = options?.enforceMaxSubjectsPerDay;
  if (flag === undefined || flag === null) return false;
  return Boolean(flag);
}

function getMaxSubjectsPerDay(options = {}, section = null) {
  const raw =
    options?.maxSubjectsPerDay ??
    section?.max_subjects_per_day ??
    section?.maxSubjectsPerDay ??
    null;

  if (raw === null || raw === undefined || raw === '') {
    return null;
  }

  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return Math.floor(parsed);
}

function getSectionScheduledDays(sectionId, existingEntries = [], idx = null) {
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

function getSectionScheduledSubjectsOnDay(sectionId, day, existingEntries = [], idx = null) {
  const subjects = new Set();
  const targetDay = Number(day);

  if (idx?.bySection) {
    for (const entry of idx.bySection.get(sectionId) || []) {
      if (Number(entry.day) !== targetDay) continue;
      const subjectId = entry.subject_id || entry.subject?.id || null;
      if (subjectId) subjects.add(subjectId);
    }
    return subjects;
  }

  for (const entry of existingEntries || []) {
    if (entry.section_id !== sectionId) continue;
    if (Number(entry.day) !== targetDay) continue;
    const subjectId = entry.subject_id || entry.subject?.id || null;
    if (!subjectId) continue;
    subjects.add(subjectId);
  }

  return subjects;
}

function getSectionEntryCountOnDay(sectionId, day, existingEntries = [], idx = null) {
  if (idx?.bySectionDay) {
    return (idx.bySectionDay.get(`${sectionId}|${Number(day)}`) || []).length;
  }
  return (existingEntries || []).filter(
    (entry) => entry.section_id === sectionId && Number(entry.day) === Number(day)
  ).length;
}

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

function shouldEnforceMaxVacantGap(options = {}) {
  const flag = options?.enforceMaxVacantGap;
  if (flag === undefined || flag === null) return false;
  return Boolean(flag);
}

function shouldPreferEarlySlots(options = {}) {
  const flag = options?.preferEarlySlots;
  if (flag === undefined || flag === null) return false;
  return Boolean(flag);
}

function shouldPreferEarlySlotsForSingleDayPartTime(options = {}) {
  const flag = options?.preferEarlySlotsForSingleDayPartTime;
  if (flag === undefined || flag === null) return false;
  return Boolean(flag);
}

function buildSubjectSlotOptions(
  subject,
  termId,
  teachers,
  assignments,
  availability,
  options = {}
) {
  // Preferred rooms configured for THIS subject
  // (teacher_subject_assignments.preferred_venue_id), threaded into options so
  // prioritizeSlotsBySectionGap can try the day/time slots where the preferred
  // room is genuinely free BEFORE the ones where it isn't. Computed up front
  // because every early return below belongs to the unrelated part-time branch,
  // which bails out for almost every subject.
  const preferredVenueIds = [
    ...new Set(
      (assignments || [])
        .filter((a) => a.subject_id === subject?.id && a.preferred_venue_id)
        .map((a) => a.preferred_venue_id)
    ),
  ];
  const base = preferredVenueIds.length > 0
    ? { ...options, preferredVenueIds }
    : options;

  if (!shouldPreferEarlySlotsForSingleDayPartTime(base)) return base;
  if (!subject?.id || !termId) return base;

  const qualifiedIds = getQualifiedTeachers(subject.id, termId, assignments);
  if (qualifiedIds.length === 0) return base;

  const qualified = (teachers || []).filter(
    (teacher) => qualifiedIds.includes(teacher.id) && teacher.is_active !== false
  );
  if (qualified.length === 0) return base;

  const partTimeCandidates = qualified.filter(
    (teacher) => String(teacher.employment_type || '') === 'part_time'
  );
  if (partTimeCandidates.length === 0) return base;

  const hasSingleDayPartTime = partTimeCandidates.some((teacher) => {
    const maxDays = Number(teacher.max_teaching_days);
    if (!Number.isFinite(maxDays) || maxDays !== 1) return false;
    const availableDays = new Set(getTeacherAvailableDays(teacher.id, availability));
    return availableDays.size === 1;
  });

  if (!hasSingleDayPartTime) return base;

  return { ...base, preferEarlySlots: true };
}

function getMaxVacantGapMinutes(options = {}) {
  const parsed = Number(options?.maxVacantGapMinutes);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return getLongVacantThresholdMinutes(options);
  }

  return Math.floor(parsed);
}

function shouldForceLectureOnlyFlexible(options = {}) {
  const flag = options?.forceLectureOnlyFlexible;
  if (flag === undefined || flag === null) return false;
  return Boolean(flag);
}

function getSectionScheduledSubjectDays(sectionId, subjectId, existingEntries = [], idx = null) {
  if (idx?.bySection) {
    const entries = idx.bySection.get(sectionId) || [];
    return new Set(
      entries
        .filter((e) => e.subject_id === subjectId)
        .map((e) => Number(e.day))
        .filter((d) => Number.isFinite(d))
    );
  }
  return new Set(
    (existingEntries || [])
      .filter((entry) => entry.section_id === sectionId && entry.subject_id === subjectId)
      .map((entry) => Number(entry.day))
      .filter((day) => Number.isFinite(day))
  );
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
  options = {},
  idx = null
) {
  if (!Array.isArray(days) || days.length === 0) return [];
  if (!subjectId || !shouldPreferNonConsecutiveSubjectDays(options)) {
    return [...days];
  }

  const subjectDays = getSectionScheduledSubjectDays(
    sectionId,
    subjectId,
    existingEntries,
    idx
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

function prioritizeDaysBySectionDayTarget(
  section,
  days,
  existingEntries,
  options = {},
  idx = null
) {
  if (!Array.isArray(days) || days.length === 0) return [];

  const maxDays = getSectionMaxClassDaysPerWeek(section);
  if (!maxDays || !shouldEnforceExactClassDays(options)) {
    return [...days];
  }

  const scheduledDays = getSectionScheduledDays(section.id, existingEntries, idx);
  const existing = [];
  const newDays = [];

  for (const day of days) {
    if (scheduledDays.has(Number(day))) {
      existing.push(day);
    } else {
      newDays.push(day);
    }
  }

  if (scheduledDays.size >= maxDays) {
    return [...existing, ...newDays];
  }

  return [...newDays, ...existing];
}

function prioritizeDaysBySubjectCap(
  section,
  subjectId,
  days,
  existingEntries,
  options = {},
  idx = null
) {
  if (!Array.isArray(days) || days.length === 0) return [];

  const maxSubjects = getMaxSubjectsPerDay(options, section);
  if (!maxSubjects) return [...days];

  const underCap = [];
  const atCap = [];

  for (const day of days) {
    const subjectsOnDay = getSectionScheduledSubjectsOnDay(
      section.id,
      day,
      existingEntries,
      idx
    );
    const alreadyCounts = subjectId ? subjectsOnDay.has(subjectId) : false;

    if (!alreadyCounts && subjectsOnDay.size >= maxSubjects) {
      atCap.push(day);
    } else {
      underCap.push(day);
    }
  }

  if (shouldEnforceMaxSubjectsPerDay(options)) {
    return underCap;
  }

  return [...underCap, ...atCap];
}

function prioritizeDaysForSessionDuration(
  section,
  days,
  existingEntries,
  durationHours,
  options = {}
) {
  if (!Array.isArray(days) || days.length === 0) return [];
  return [...days];
}

function scoreProjectedDayVacantGaps(
  sectionId,
  day,
  slot,
  existingEntries = [],
  options = {},
  idx = null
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

  const dayEntries = idx?.bySectionDay
    ? [...(idx.bySectionDay.get(`${sectionId}|${Number(day)}`) || [])]
    : (existingEntries || [])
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

function getProjectedMaxVacantGapMinutes(
  sectionId,
  day,
  slot,
  existingEntries = [],
  idx = null
) {
  if (!slot?.start || !slot?.end) return 0;

  const dayEntries = idx?.bySectionDay
    ? [...(idx.bySectionDay.get(`${sectionId}|${Number(day)}`) || [])]
    : (existingEntries || [])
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

  let maxGap = 0;

  for (let index = 0; index < dayEntries.length - 1; index += 1) {
    const current = dayEntries[index];
    const next = dayEntries[index + 1];
    const gapMinutes =
      timeToMinutes(next.start_time) - timeToMinutes(current.end_time);

    if (!Number.isFinite(gapMinutes) || gapMinutes <= 0) continue;
    if (gapMinutes > maxGap) maxGap = gapMinutes;
  }

  return maxGap;
}

function prioritizeSlotsBySectionGap(
  sectionId,
  day,
  slots,
  existingEntries,
  options = {},
  idx = null,
  subjectId = null
) {
  const list = Array.isArray(slots) ? slots : [];
  const enforceMaxGap = shouldEnforceMaxVacantGap(options);
  const maxGapMinutes = enforceMaxGap ? getMaxVacantGapMinutes(options) : null;
  const filteredSlots = enforceMaxGap
    ? list.filter((slot) =>
        getProjectedMaxVacantGapMinutes(sectionId, day, slot, existingEntries, idx) <= maxGapMinutes
      )
    : list;

  let result;
  if (filteredSlots.length <= 1) {
    result = [...filteredSlots];
  } else if (shouldPreferEarlySlots(options)) {
    result = [...filteredSlots].sort(
      (left, right) => timeToMinutes(left.start) - timeToMinutes(right.start)
    );
  } else if (!shouldReduceLongVacantGaps(options)) {
    result = [...filteredSlots];
  } else {
    result = [...filteredSlots]
      .map((slot, index) => ({
        slot,
        index,
        gapPenalty: scoreProjectedDayVacantGaps(
          sectionId,
          day,
          slot,
          existingEntries,
          options,
          idx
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

  return prioritizeSlotsByPreferredVenue(
    prioritizeSlotsByQuotaPreferredTeacher(result, day, subjectId, existingEntries, idx),
    day,
    existingEntries,
    options,
    idx
  );
}

// When a subject has an admin-configured preferred room, try the slots where
// that room is genuinely free BEFORE the ones where it isn't. Without this the
// day/time is chosen blind and the preference is only consulted afterwards, by
// findAvailableVenueWithPreference — at which point the room is often already
// taken, leaving the preference to be fought for after the fact by
// runRoomPreferenceRescue, which can only win if whoever got there first
// happens to be relocatable (frequently they are not: teacher day caps,
// section weekly-day caps and the split-pattern different-days rule routinely
// leave a blocker with no legal alternative).
//
// Runs LAST so it outranks the gap/teacher orderings above — a configured
// preferred room is an explicit admin instruction, whereas those are
// heuristics. Trade-off: for these subjects it can pick a slot that leaves a
// larger vacant gap in the section's day than the gap heuristic would have.
//
// Stable partition of already-valid candidates: nothing is filtered out, so a
// session that could be placed before can still be placed now — only the order
// of equally-valid attempts changes. Free no-op for the overwhelming majority
// of subjects, which have no preferred room set. Config-driven: the venue ids
// come from teacher_subject_assignments, nothing is named here.
function prioritizeSlotsByPreferredVenue(slots, day, existingEntries, options = {}, idx = null) {
  const preferredVenueIds = options?.preferredVenueIds;
  if (!preferredVenueIds?.length) return slots;

  const list = Array.isArray(slots) ? slots : [];
  if (list.length <= 1) return slots;

  const roomFree = [];
  const roomBusy = [];
  for (const slot of list) {
    const free = preferredVenueIds.some((venueId) =>
      isVenueFree(venueId, day, slot.start, slot.end, existingEntries, idx)
    );
    (free ? roomFree : roomBusy).push(slot);
  }
  if (roomFree.length === 0 || roomBusy.length === 0) return slots;
  return [...roomFree, ...roomBusy];
}

// Deeper sibling of prioritizeDaysByQuotaPreferredTeacher: two teachers can
// share the exact same available DAYS (making that reorder a no-op) yet still
// differ in which TIME-OF-DAY slots are actually free once their other
// existing classes are counted. Without this, the slot search still locks in
// whichever teacher is free at the first slot tried — same failure shape,
// one layer down. Sourced entirely from idx (not the flat availability array,
// which most callers here don't have in scope) so it degrades to a safe
// no-op wherever idx lacks the maps it needs.
function isTeacherFreeForSlotViaIdx(teacherId, day, startTime, endTime, existingEntries, idx) {
  const rows = idx.availabilityByTeacher?.get(teacherId) || [];
  if (rows.length > 0) {
    const window = rows.find((row) => Number(row.day_of_week) === Number(day));
    if (!window) return false;

    const slotStart = timeToMinutes(startTime);
    const slotEnd = timeToMinutes(endTime);
    if (slotStart < timeToMinutes(window.start_time) || slotEnd > timeToMinutes(window.end_time)) {
      return false;
    }
  }

  return !hasTeacherOverlap(teacherId, day, startTime, endTime, existingEntries, idx);
}

// Stable partition, never removes a slot — an over-cap teacher (or the only
// remaining eligible one) can still win on a later slot, so this can only
// help a capped subject land its split, never block it.
function prioritizeSlotsByQuotaPreferredTeacher(slots, day, subjectId, existingEntries, idx = null) {
  if (!Array.isArray(slots) || slots.length <= 1) return slots;
  if (!subjectId || !idx?.qualifiedBySubject || !idx?.assignmentByTeacherSubject) return slots;

  const teacherIds = idx.qualifiedBySubject.get(subjectId) || [];
  if (teacherIds.length < 2) return slots;

  const preferredTeacherIds = [];
  for (const teacherId of teacherIds) {
    const assignmentRow = idx.assignmentByTeacherSubject.get(`${teacherId}|${subjectId}`);
    const maxSections = Number(assignmentRow?.max_sections);
    if (!Number.isFinite(maxSections) || maxSections <= 0) continue;

    const used = idx.teacherSubjectSections?.get(`${teacherId}|${subjectId}`)?.size || 0;
    if (used < maxSections) preferredTeacherIds.push(teacherId);
  }
  if (preferredTeacherIds.length === 0) return slots;

  const isPreferredSlot = (slot) => preferredTeacherIds.some((teacherId) =>
    isTeacherFreeForSlotViaIdx(teacherId, day, slot.start, slot.end, existingEntries, idx)
  );

  const preferred = slots.filter(isPreferredSlot);
  const rest = slots.filter((slot) => !isPreferredSlot(slot));
  return [...preferred, ...rest];
}

// When a subject has 2+ assigned teachers and at least one carries a
// max_sections cap, the day/slot search elsewhere in this file tries days in
// section-load order only — it has no notion of "which teacher would even be
// free on this day." Whichever teacher happens to be free on the first day
// tried gets locked in for the whole subject placement (the resolver returns
// as soon as one full placement succeeds), so an at-cap teacher can end up
// covering every section simply because the under-cap teacher was busy on
// day 1 specifically, even though a day exists where the under-cap teacher
// IS free. Returns the set of days the still-under-cap teacher(s) are
// available on, so the caller can try those days first — or null when there's
// nothing to prefer (no cap configured, or nobody left under cap).
function getPreferredTeacherDaysForQuota(subjectId, idx = null) {
  if (!subjectId || !idx?.qualifiedBySubject || !idx?.assignmentByTeacherSubject) return null;

  const teacherIds = idx.qualifiedBySubject.get(subjectId) || [];
  if (teacherIds.length < 2) return null;

  let anyCapped = false;
  const preferredDays = new Set();
  for (const teacherId of teacherIds) {
    const assignmentRow = idx.assignmentByTeacherSubject.get(`${teacherId}|${subjectId}`);
    const maxSections = Number(assignmentRow?.max_sections);
    if (!Number.isFinite(maxSections) || maxSections <= 0) continue;
    anyCapped = true;

    const used = idx.teacherSubjectSections?.get(`${teacherId}|${subjectId}`)?.size || 0;
    if (used >= maxSections) continue;

    const rows = idx.availabilityByTeacher?.get(teacherId) || [];
    if (rows.length === 0) {
      DAYS_OF_WEEK.forEach((d) => preferredDays.add(d));
    } else {
      for (const row of rows) {
        const day = Number(row.day_of_week);
        if (Number.isFinite(day)) preferredDays.add(day);
      }
    }
  }

  return anyCapped ? preferredDays : null;
}

// Stable partition, never removes a day — an over-cap teacher (or the only
// remaining eligible one) can still win on a later day in the list, so this
// can only help a capped subject land its 1-and-1 split, never block it.
function prioritizeDaysByQuotaPreferredTeacher(days, subjectId, idx = null) {
  const preferredDays = getPreferredTeacherDaysForQuota(subjectId, idx);
  if (!preferredDays || preferredDays.size === 0) return days;

  const preferred = days.filter((d) => preferredDays.has(Number(d)));
  const rest = days.filter((d) => !preferredDays.has(Number(d)));
  return [...preferred, ...rest];
}

function getCandidateDays(section, existingEntries, options = {}, subjectId = null, idx = null) {
  const allowed = getAllowedDaysForSection(section);
  const withinDayCap = filterDaysBySectionDayCap(section, allowed, existingEntries, options, idx);
  const loadSorted = sortDaysByLoad(withinDayCap, existingEntries, idx);
  const gapSorted = sortDaysByGap(loadSorted, section.id, existingEntries, idx);
  const subjectCapOrdered = prioritizeDaysBySubjectCap(
    section,
    subjectId,
    gapSorted,
    existingEntries,
    options,
    idx
  );
  const targetOrdered = prioritizeDaysBySectionDayTarget(
    section,
    subjectCapOrdered,
    existingEntries,
    options,
    idx
  );

  return prioritizeDaysByQuotaPreferredTeacher(targetOrdered, subjectId, idx);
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
  options = {},
  idx = null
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
    eligibilityOptions,
    idx
  );

  if (teacher) return teacher;

  return undefined;
}

export function getSplitLecLabHours(subject, programCode) {
  const normalizedProgram = String(programCode || '').trim().toUpperCase();
  if (normalizedProgram === 'BSIT') {
    return { lectureHours: 2, labHours: 3 };
  }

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

function getTeacherScheduledDaysListForDiagnostics(teacherId, existingEntries) {
  const days = (existingEntries || [])
    .filter((entry) => entry.teacher_id === teacherId)
    .map((entry) => Number(entry.day));
  return [...new Set(days)];
}

function hasTeacherOverlap(teacherId, day, startTime, endTime, existingEntries, idx = null) {
  if (idx?.byTeacherDay) {
    const slots = idx.byTeacherDay.get(`${teacherId}|${Number(day)}`) || [];
    return slots.some((slot) => isTimeOverlap(startTime, endTime, slot.start_time, slot.end_time));
  }
  return (existingEntries || []).some(
    (entry) =>
      entry.teacher_id === teacherId &&
      Number(entry.day) === Number(day) &&
      isTimeOverlap(startTime, endTime, entry.start_time, entry.end_time)
  );
}

function countSlotCandidates({
  durationHours,
  subject,
  section,
  termId,
  programCode,
  teachers,
  assignments,
  availability,
  venues,
  existingEntries,
  sessionPart = 'lecture',
  requiresVenue = true,
  allowMaxOverload = false,
  options = {},
}) {
  const days = getCandidateDays(section, existingEntries, options, subject?.id);
  const assignedTeacherIds = [...new Set(
    getQualifiedTeachers(subject.id, termId, assignments).filter(Boolean)
  )];
  const qualifiedTeachers = teachers.filter(
    (teacher) => assignedTeacherIds.includes(teacher.id) && teacher.is_active !== false
  );
  const assignedTeacherCount = assignedTeacherIds.length;
  const qualifiedTeacherCount = qualifiedTeachers.length;
  const ignoreAvailability = options?.ignoreAvailability === true;
  // Mirrors checkTeacherEligibility's own flag (loadBalancer.js) — kept in
  // sync here so this diagnostics-only pass doesn't report a slot as
  // "outside availability window" when real placement would actually have
  // allowed it.
  const ignoreTeacherWindow = options?.ignoreTeacherWindow === true;
  const ignoreMaxDays = allowMaxOverload === true || options?.ignoreMaxDays === true;
  const ignoreMaxLoad = allowMaxOverload === true || options?.ignoreMaxLoad === true;
  let sectionSlots = 0;
  let teacherSlots = 0;
  let venueSlots = 0;
  let sectionDays = 0;
  let teacherDays = 0;
  let venueDays = 0;
  const teacherBlockReasons = {
    no_assignment: 0,
    no_active_teachers: 0,
    day_unavailable: 0,
    outside_window: 0,
    overlap: 0,
    early_cutoff: 0,
    max_days: 0,
    max_load: 0,
  };

  for (const day of days) {
    const occupied = getSectionOccupied(section.id, day, existingEntries);
    const freeSlots = findFreeSlots(durationHours, occupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
    const candidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      day,
      freeSlots,
      existingEntries,
      options
    );

    let daySectionSlots = 0;
    let dayTeacherSlots = 0;
    let dayVenueSlots = 0;

    for (const slot of candidateSlots) {
      sectionSlots += 1;
      daySectionSlots += 1;

      if (assignedTeacherCount === 0) {
        teacherBlockReasons.no_assignment += 1;
        continue;
      }

      if (qualifiedTeacherCount === 0) {
        teacherBlockReasons.no_active_teachers += 1;
        continue;
      }

      let passDay = 0;
      let passWindow = 0;
      let passOverlap = 0;
      let passEarlyCutoff = 0;
      let passMaxDays = 0;
      let passMaxLoad = 0;

      for (const teacher of qualifiedTeachers) {
        if (ignoreAvailability) {
          passDay += 1;
          passWindow += 1;
        } else {
          if (!isTeacherAvailableOnDay(teacher.id, day, availability)) {
            continue;
          }
          passDay += 1;

          if (!isWithinTeacherAvailability(teacher.id, day, slot.start, slot.end, availability, null, ignoreTeacherWindow)) {
            continue;
          }
          passWindow += 1;
        }

        if (hasTeacherOverlap(teacher.id, day, slot.start, slot.end, existingEntries)) {
          continue;
        }
        passOverlap += 1;

        // Mirrors checkTeacherEligibility's own early-day-cutoff check
        // (loadBalancer.js) — opt-in per teacher, so this diagnostics-only
        // pass doesn't report a slot as available when real placement would
        // have rejected it, nor penalize a teacher who never opted in.
        if (teacher.early_day_cutoff_enabled) {
          const teacherOccupied = getTeacherOccupiedSlots(teacher.id, day, existingEntries);
          if (violatesEarlyDayCutoff(slot.start, slot.end, teacherOccupied, options.earlyDayCutoff, options.scheduleStart)) {
            continue;
          }
        }
        passEarlyCutoff += 1;

        if (!ignoreMaxDays) {
          const scheduledDays = getTeacherScheduledDaysListForDiagnostics(teacher.id, existingEntries);
          const alreadyOnDay = scheduledDays.includes(Number(day));
          if (!alreadyOnDay && !isTeacherWithinMaxDays(teacher.id, teacher.max_teaching_days, existingEntries)) {
            continue;
          }
        }
        passMaxDays += 1;

        if (!ignoreMaxLoad) {
          const alreadyCounted = existingEntries.some(
            (entry) =>
              entry.teacher_id === teacher.id &&
              entry.subject_id === subject.id &&
              entry.section_id === section.id
          );
          const unitsToAdd = alreadyCounted ? 0 : Number(subject.credit_units || 0);
          if (!isTeacherWithinMaxLoad(teacher.id, teacher.max_load_units, unitsToAdd, existingEntries)) {
            continue;
          }
        }
        passMaxLoad += 1;
      }

      if (passMaxLoad === 0) {
        if (passDay === 0) teacherBlockReasons.day_unavailable += 1;
        else if (passWindow === 0) teacherBlockReasons.outside_window += 1;
        else if (passOverlap === 0) teacherBlockReasons.overlap += 1;
        else if (passEarlyCutoff === 0) teacherBlockReasons.early_cutoff += 1;
        else if (!ignoreMaxDays && passMaxDays === 0) teacherBlockReasons.max_days += 1;
        else if (!ignoreMaxLoad && passMaxLoad === 0) teacherBlockReasons.max_load += 1;
        else teacherBlockReasons.max_load += 1;
        continue;
      }
      teacherSlots += 1;
      dayTeacherSlots += 1;

      if (!requiresVenue) {
        venueSlots += 1;
        dayVenueSlots += 1;
        continue;
      }

      const venue = findAvailableVenue(
        subject,
        section,
        sessionPart,
        programCode,
        section.program_id,
        day,
        slot.start,
        slot.end,
        venues,
        existingEntries
      );
      if (!venue) continue;

      venueSlots += 1;
      dayVenueSlots += 1;
    }

    if (daySectionSlots > 0) sectionDays += 1;
    if (dayTeacherSlots > 0) teacherDays += 1;
    if (dayVenueSlots > 0) venueDays += 1;
  }

  // Named, per-teacher load snapshot — this is the part a diagnostic report
  // can't explain with counts alone: WHO the qualified teacher(s) actually
  // are, and how much of their week is already spoken for. Answers "who is
  // the bottleneck" without needing a separate database query to find out.
  const teacherSummaries = qualifiedTeachers.map((teacher) => {
    const scheduledDays = getTeacherScheduledDaysListForDiagnostics(teacher.id, existingEntries);
    return {
      name: [teacher.last_name, teacher.first_name].filter(Boolean).join(', ') || teacher.id,
      scheduled_day_count: scheduledDays.length,
      scheduled_days: [...scheduledDays].sort((a, b) => a - b),
      max_teaching_days: teacher.max_teaching_days ?? null,
    };
  });

  // Same idea for the section's own day cap — makes a case like "BEED Year 4
  // capped at 1 day/week" visible directly on the unscheduled item, instead
  // of requiring a cross-reference against the separate day-cap table.
  const sectionScheduledDayCount = new Set(
    (existingEntries || [])
      .filter((entry) => entry.section_id === section.id)
      .map((entry) => Number(entry.day))
  ).size;

  return {
    section_slots: sectionSlots,
    teacher_slots: teacherSlots,
    venue_slots: venueSlots,
    section_days: sectionDays,
    teacher_days: teacherDays,
    venue_days: venueDays,
    assigned_teachers: assignedTeacherCount,
    qualified_teachers: qualifiedTeacherCount,
    teacher_block_reasons: teacherBlockReasons,
    ignore_max_days: ignoreMaxDays,
    ignore_max_load: ignoreMaxLoad,
    teacher_summaries: teacherSummaries,
    section_max_days_per_week: getSectionMaxClassDaysPerWeek(section),
    section_scheduled_day_count: sectionScheduledDayCount,
  };
}

export function getUnscheduledSlotDiagnostics({
  subject,
  section,
  termId,
  programCode,
  teachers,
  assignments,
  availability,
  venues,
  existingEntries,
  options = {},
}) {
  if (!subject || !section) return null;

  const subjectType = String(subject.subject_type || '').toLowerCase();
  // getEffectiveDeliveryPattern, not the raw subject row — keeps this
  // diagnostics path consistent with resolvePattern's own "Lecture Subjects
  // Stay Single Day" override, so a toggled subject's "why wasn't this
  // scheduled" report describes the real pattern it was actually resolved
  // against, not the stale pre-override one.
  const deliveryPattern = String(getEffectiveDeliveryPattern(subject, options) || '').toLowerCase();
  const allowMaxOverload = subjectType === 'ojt';
  const forceLectureOnlyFlexible = !options?.forceLectureSingleDay && shouldForceLectureOnlyFlexible(options);
  const isSplitLecturePattern = deliveryPattern === 'split_lecture_only' || deliveryPattern === 'split_lec_lab';
  const isSingleDayPattern = deliveryPattern === 'single_day';

  if (forceLectureOnlyFlexible && subjectType === 'lecture_only' && !isSplitLecturePattern && !isSingleDayPattern) {
    return {
      pattern: 'flexible',
      duration_hours: 3,
      slot_counts_3h: countSlotCandidates({
        durationHours: 3,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lecture',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
      slot_counts_1_5h: countSlotCandidates({
        durationHours: 1.5,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lecture',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
    };
  }

  if (subjectType === 'lecture_only' && deliveryPattern === 'single_day') {
    return {
      pattern: 'single_day',
      duration_hours: 3,
      slot_counts: countSlotCandidates({
        durationHours: 3,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lecture',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
    };
  }

  // lecture_only subjects use 'split_lec_lab'/'split_lecture_only' to mean
  // "split into two 1.5h blocks" (resolveSplitLectureOnly) — a different
  // meaning than the same strings have for lecture_lab subjects below.
  if (
    subjectType === 'lecture_only' &&
    (deliveryPattern === 'split_lec_lab' || deliveryPattern === 'split_lecture_only')
  ) {
    return {
      pattern: 'split_lecture_only',
      duration_hours: 1.5,
      slot_counts: countSlotCandidates({
        durationHours: 1.5,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lecture',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
    };
  }

  // lecture_lab + split_lec_lab: lecture and lab are separate sessions on
  // separate days (resolveSplitLecLab), each with its own duration/venue —
  // report both halves so it's clear which side is the actual blocker.
  if (subjectType === 'lecture_lab' && deliveryPattern === 'split_lec_lab') {
    const { lectureHours, labHours } = getSplitLecLabHours(subject, programCode);
    return {
      pattern: 'split_lec_lab',
      slot_counts_lecture: countSlotCandidates({
        durationHours: lectureHours,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lecture',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
      slot_counts_lab: countSlotCandidates({
        durationHours: labHours,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lab',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
    };
  }

  if (subjectType === 'pe') {
    return {
      pattern: 'single_day',
      duration_hours: 2,
      slot_counts: countSlotCandidates({
        durationHours: 2,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'pe',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
    };
  }

  const isFlexiblePattern =
    deliveryPattern !== 'split_lec_lab' &&
    deliveryPattern !== 'split_lecture_only' &&
    deliveryPattern !== 'single_day';
  const isDefaultFlexibleType = !['lecture_lab', 'pe', 'ojt'].includes(subjectType);

  if (isDefaultFlexibleType && isFlexiblePattern) {
    return {
      pattern: 'flexible',
      duration_hours: 3,
      slot_counts_3h: countSlotCandidates({
        durationHours: 3,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lecture',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
      slot_counts_1_5h: countSlotCandidates({
        durationHours: 1.5,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'lecture',
        requiresVenue: true,
        allowMaxOverload,
        options,
      }),
    };
  }

  if (subjectType === 'ojt') {
    const durationHours = String(programCode || '').toUpperCase() === 'BSHM' ? 3 : 6;
    return {
      pattern: 'ojt',
      duration_hours: durationHours,
      slot_counts: countSlotCandidates({
        durationHours,
        subject,
        section,
        termId,
        programCode,
        teachers,
        assignments,
        availability,
        venues,
        existingEntries,
        sessionPart: 'ojt',
        requiresVenue: false,
        allowMaxOverload: true,
        options,
      }),
    };
  }

  return null;
}

// ── Main router ───────────────────────────────────────────────

// Effective delivery pattern for dispatch purposes — the admin-configurable
// "Lecture Subjects Stay Single Day" setting (lib/schedulingHours.js's
// force_lecture_single_day) overrides lecture_only subjects to always
// resolve as single_day, regardless of what's actually stored on the
// subject row. Deliberately scoped to subject_type === 'lecture_only' only
// — lecture_lab (comlab) subjects are explicitly out of scope for this
// setting, by request, and their split/combined pattern is never touched.
// Exported so engine.js's scoring and rescue-tier-eligibility code (which
// read delivery_pattern independently of resolvePattern) can stay
// consistent with the same override rather than seeing the stale raw value.
export function getEffectiveDeliveryPattern(subject, options = {}) {
  if (subject?.subject_type === 'lecture_only' && options?.forceLectureSingleDay) {
    return 'single_day';
  }
  return subject?.delivery_pattern;
}

export function resolvePattern(
  subject, section, termId, programCode,
  teachers, assignments, availability,
  venues, existingEntries,
  options = {},
  idx = null
) {
  const subjectOptions = buildSubjectSlotOptions(
    subject,
    termId,
    teachers,
    assignments,
    availability,
    options
  );

  if (shouldSkipSubject(subject)) {
    return { blueprints: [], unassigned: false, reason: 'NSTP skipped.' };
  }

  const { subject_type } = subject;
  const delivery_pattern = getEffectiveDeliveryPattern(subject, options);

  if (subject_type === 'lecture_lab') {
    if (delivery_pattern === 'combined_lec_lab') {
      return resolveCombinedLecLab(
        subject, section, termId, programCode,
        teachers, assignments, availability, venues, existingEntries, subjectOptions, idx
      );
    }
    return resolveSplitLecLab(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, subjectOptions, idx
    );
  }

  if (subject_type === 'pe') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { ...subjectOptions, durationHours: 2, sessionPart: 'pe', requiresVenue: true },
      idx
    );
  }

  if (subject_type === 'ojt') {
    return resolveOjt(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      subjectOptions, idx
    );
  }

  if (
    subject_type === 'lecture_only' &&
    !options?.forceLectureSingleDay &&
    shouldForceLectureOnlyFlexible(options) &&
    delivery_pattern !== 'split_lecture_only' &&
    delivery_pattern !== 'split_lec_lab' &&
    delivery_pattern !== 'single_day'
  ) {
    const flexibleResult = resolveFlexible(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, subjectOptions, idx
    );

    if (flexibleResult?.blueprints?.length > 0) {
      return flexibleResult;
    }
  }

  if (delivery_pattern === 'single_day') {
    return resolveSingleDay(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries,
      { ...subjectOptions, durationHours: 3, sessionPart: 'lecture', requiresVenue: true },
      idx
    );
  }

  if (
    subject_type === 'lecture_only' &&
    (delivery_pattern === 'split_lec_lab' || delivery_pattern === 'split_lecture_only')
  ) {
    return resolveSplitLectureOnly(
      subject, section, termId, programCode,
      teachers, assignments, availability, venues, existingEntries, subjectOptions, idx
    );
  }

  // Default: flexible (lecture_only and anything else)
  return resolveFlexible(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries, subjectOptions, idx
  );
}

// ── Flexible (lecture_only) ───────────────────────────────────
// Option A: 3h straight; Option B fallback: 1.5h × 2 separate days

function resolveFlexible(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries,
  options = {},
  idx = null
) {
  const days = getCandidateDays(section, existingEntries, options, subject.id, idx);
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options,
    idx
  );

  // Option A — 3h single block (uses 1 day, preserves day cap for other subjects)
  for (const day of spacingPreferredDays) {
    if (!isDayAllowedForSection(section, day, existingEntries, options, idx)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries, idx);
    const freeSlots = findFreeSlots(3, occupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
    const candidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      day,
      freeSlots,
      existingEntries,
      options,
      idx,
      subject.id
    );

    for (const slot of candidateSlots) {
      const teacher = selectTeacherOrNull(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, existingEntries,
        { ...options, sectionId: section.id }, idx
      );
      if (teacher === undefined) continue;

      const preferredVenueId = getPreferredVenueId(teacher?.id, subject.id, assignments, idx);
      const venue = findAvailableVenueWithPreference(
        preferredVenueId,
        subject, section, 'lecture', programCode, section.program_id,
        day, slot.start, slot.end, venues, existingEntries, idx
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
    teachers, assignments, availability, venues, existingEntries, days, options, idx
  );
}

function resolveFlexibleSplit(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries, allowedDays,
  options = {},
  idx = null
) {
  const found          = [];
  const workingEntries = [...existingEntries];
  const localIdx       = cloneLocalIdx(idx); // local clone kept in sync with workingEntries
  const usedDays       = new Set();
  const attemptedDays  = new Set();

  while (found.length < 2) {
    const remainingDays = allowedDays.filter(
      (day) => !attemptedDays.has(Number(day)) && !usedDays.has(Number(day))
    );
    if (remainingDays.length === 0) break;

    const subjectCapOrdered = prioritizeDaysBySubjectCap(
      section,
      subject.id,
      remainingDays,
      workingEntries,
      options,
      localIdx
    );
    const dayTargeted = prioritizeDaysBySectionDayTarget(
      section,
      subjectCapOrdered,
      workingEntries,
      options,
      localIdx
    );
    const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
      section.id,
      subject.id,
      dayTargeted,
      workingEntries,
      options,
      localIdx
    );
    const candidateDays = prioritizeDaysForSessionDuration(
      section,
      spacingPreferredDays,
      workingEntries,
      1.5,
      options
    );

    let placedInPass = false;

    for (const day of candidateDays) {
      attemptedDays.add(Number(day));
      if (usedDays.has(Number(day))) continue;
      if (!isDayAllowedForSection(section, day, workingEntries, options, localIdx)) continue;

      const occupied  = getSectionOccupied(section.id, day, workingEntries, localIdx);
      const freeSlots = findFreeSlots(1.5, occupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
      const candidateSlots = prioritizeSlotsBySectionGap(
        section.id,
        day,
        freeSlots,
        workingEntries,
        options,
        localIdx,
        subject.id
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
              { ...options, sectionId: section.id },
              localIdx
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
              { ...options, sectionId: section.id },
              localIdx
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
            { ...options, sectionId: section.id },
            localIdx
          );
          if (teacher === undefined) continue;
        }

        const preferredVenueId = getPreferredVenueId(teacher?.id, subject.id, assignments, localIdx);
        const venue = findAvailableVenueWithPreference(
          preferredVenueId,
          subject, section, 'lecture', programCode, section.program_id,
          day, slot.start, slot.end, venues, workingEntries, localIdx
        );
        if (!venue) continue;

        const bp = makeBlueprint(subject, section, teacher, venue, day, slot.start, slot.end, 'lecture');
        found.push(bp);
        const projected = toProjectedEntry(bp);
        workingEntries.push(projected);
        addProjectedToLocalIdx(localIdx, projected);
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
  options = {},
  idx = null
) {
  const days = getCandidateDays(section, existingEntries, options, subject.id, idx);
  return resolveFlexibleSplit(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries, days, options, idx
  );
}

// ── Single day ────────────────────────────────────────────────
// PE = 2h, OJT = 6h (no venue)

function resolveOjt(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries,
  options = {},
  idx = null
) {
  const normalizedProgramCode = String(programCode || '').trim().toUpperCase();
  const ojtOptions = { ...options, allowMaxOverload: true };

  if (normalizedProgramCode === 'BSHM') {
    return resolveBSHMOjtSplit(
      subject, section, termId,
      teachers, assignments, availability, venues, existingEntries,
      ojtOptions, idx
    );
  }

  return resolveSingleDay(
    subject, section, termId, programCode,
    teachers, assignments, availability, venues, existingEntries,
    { ...ojtOptions, durationHours: 6, sessionPart: 'ojt', requiresVenue: false },
    idx
  );
}

function resolveBSHMOjtSplit(
  subject, section, termId,
  teachers, assignments, availability, venues, existingEntries,
  options = {},
  idx = null
) {
  const sessionsNeeded = 3;
  const sessionHours = 3;
  const offCampusVenue = getOffCampusVenue(venues);
  const allowMaxOverload = options.allowMaxOverload === true || subject?.subject_type === 'ojt';
  const eligibilityOptions = allowMaxOverload
    ? { ...options, sectionId: section.id, ignoreMaxDays: true, ignoreMaxLoad: true }
    : { ...options, sectionId: section.id };
  const found = [];
  const usedDays = new Set();
  const workingEntries = [...existingEntries];
  const localIdx = cloneLocalIdx(idx);

  while (found.length < sessionsNeeded) {
    const candidateDays = prioritizeDaysBySubjectSpacing(
      section.id,
      subject.id,
      getCandidateDays(section, workingEntries, options, subject.id, localIdx).filter(
        (day) => !usedDays.has(Number(day))
      ),
      workingEntries,
      options,
      localIdx
    );

    if (candidateDays.length === 0) break;

    let placedInPass = false;

    for (const day of candidateDays) {
      if (!isDayAllowedForSection(section, day, workingEntries, options, localIdx)) continue;

      const occupied = getSectionOccupied(section.id, day, workingEntries, localIdx);
      const freeSlots = findFreeSlots(sessionHours, occupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
      const candidateSlots = prioritizeSlotsBySectionGap(
        section.id,
        day,
        freeSlots,
        workingEntries,
        options,
        localIdx,
        subject.id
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
              eligibilityOptions,
              localIdx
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
              { ...options, sectionId: section.id, allowMaxOverload },
              localIdx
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
            { ...options, sectionId: section.id, allowMaxOverload },
            localIdx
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
        const projected = toProjectedEntry(bp);
        workingEntries.push(projected);
        addProjectedToLocalIdx(localIdx, projected);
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
  options = {},
  idx = null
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
  const days          = getCandidateDays(section, existingEntries, options, subject.id, idx);
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options,
    idx
  );
  let candidateDays = prioritizeDaysForSessionDuration(
    section,
    spacingPreferredDays,
    existingEntries,
    durationHours,
    options
  );

  if (String(subject.subject_type || '').toLowerCase() === 'pe') {
    candidateDays = candidateDays.filter(
      (day) => getSectionEntryCountOnDay(section.id, day, existingEntries, idx) > 0
    );
  }

  for (const day of candidateDays) {
    if (!isDayAllowedForSection(section, day, existingEntries, options, idx)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries, idx);
    const freeSlots = findFreeSlots(durationHours, occupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
    const candidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      day,
      freeSlots,
      existingEntries,
      options,
      idx,
      subject.id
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
        { ...options, sectionId: section.id, allowMaxOverload: options.allowMaxOverload },
        idx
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

      const preferredVenueId = getPreferredVenueId(teacher?.id, subject.id, assignments, idx);
      const venue = findAvailableVenueWithPreference(
        preferredVenueId,
        subject, section, sessionPart, programCode, section.program_id,
        day, slot.start, slot.end, venues, existingEntries, idx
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
  options = {},
  idx = null
) {
  const days = getCandidateDays(section, existingEntries, options, subject.id, idx);
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options,
    idx
  );
  const { lectureHours, labHours } = getSplitLecLabHours(subject, programCode);

  const dayOrders = [spacingPreferredDays];
  const reversedDays = [...spacingPreferredDays].reverse();
  if (reversedDays.join('|') !== spacingPreferredDays.join('|')) {
    dayOrders.push(reversedDays);
  }

  for (const allowedDays of dayOrders) {
    // lab_first tried before lecture_first: the lab block is longer (typically
    // 3h vs 2h) and, for subjects like ITELEC 2, locked to the same scarce
    // Computer Lab pool the lecture would otherwise also be free to use a
    // regular room instead. Placing the harder-to-fit, resource-locked half
    // first means it gets first pick of what's open; lecture — with more
    // candidate slots per unit of time and often more room-type flexibility —
    // fills in around whatever's left rather than the other way around.
    const result =
      trySplitLecLabOrder('lab_first', subject, section, termId, programCode,
        teachers, assignments, availability, venues, existingEntries, allowedDays, lectureHours, labHours, options, idx) ||
      trySplitLecLabOrder('lecture_first', subject, section, termId, programCode,
        teachers, assignments, availability, venues, existingEntries, allowedDays, lectureHours, labHours, options, idx) ||
      trySplitLecLabCoTeachOrder('lab_first', subject, section, termId, programCode,
        teachers, assignments, availability, venues, existingEntries, allowedDays, lectureHours, labHours, options, idx) ||
      trySplitLecLabCoTeachOrder('lecture_first', subject, section, termId, programCode,
        teachers, assignments, availability, venues, existingEntries, allowedDays, lectureHours, labHours, options, idx);

    if (result) return result;
  }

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
  options = {},
  idx = null
) {
  const primaryHours   = mode === 'lecture_first' ? lectureHours : labHours;
  const primaryPart    = mode === 'lecture_first' ? 'lecture' : 'lab';
  const secondaryHours = mode === 'lecture_first' ? labHours : lectureHours;
  const secondaryPart  = mode === 'lecture_first' ? 'lab' : 'lecture';
  const primaryDays = prioritizeDaysForSessionDuration(
    section,
    allowedDays,
    existingEntries,
    primaryHours,
    options
  );

  for (const primaryDay of primaryDays) {
    if (!isDayAllowedForSection(section, primaryDay, existingEntries, options, idx)) continue;

    const primaryOccupied  = getSectionOccupied(section.id, primaryDay, existingEntries, idx);
    const primaryFreeSlots = findFreeSlots(primaryHours, primaryOccupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
    const primaryCandidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      primaryDay,
      primaryFreeSlots,
      existingEntries,
      options,
      idx,
      subject.id
    );

    for (const primarySlot of primaryCandidateSlots) {
      const teacher = selectTeacherOrNull(
        subject, primaryDay, primarySlot.start, primarySlot.end,
        termId, teachers, assignments, availability, existingEntries,
        { ...options, sectionId: section.id }, idx
      );
      if (teacher === undefined) continue;

      const preferredVenueId = getPreferredVenueId(teacher?.id, subject.id, assignments, idx);
      const primaryVenue = findAvailableVenueWithPreference(
        preferredVenueId,
        subject, section, primaryPart, programCode, section.program_id,
        primaryDay, primarySlot.start, primarySlot.end, venues, existingEntries, idx
      );
      if (!primaryVenue) continue;

      const primaryBp = makeBlueprint(
        subject, section, teacher, primaryVenue,
        primaryDay, primarySlot.start, primarySlot.end, primaryPart
      );
      // Build a local idx clone that includes the primary blueprint
      const localIdx = cloneLocalIdx(idx);
      const primaryProjected = toProjectedEntry(primaryBp);
      addProjectedToLocalIdx(localIdx, primaryProjected);
      const projected = [...existingEntries, primaryProjected];

      // Try secondary day — must be different from primary
      const secondaryDays = getCandidateDays(section, projected, options, subject.id, localIdx)
        .filter((d) => Number(d) !== Number(primaryDay));
      const spacingPreferredSecondaryDays = prioritizeDaysBySubjectSpacing(
        section.id,
        subject.id,
        secondaryDays,
        projected,
        options,
        localIdx
      );
      const candidateSecondaryDays = prioritizeDaysForSessionDuration(
        section,
        spacingPreferredSecondaryDays,
        projected,
        secondaryHours,
        options
      );

      for (const secondaryDay of candidateSecondaryDays) {
        const secondaryOccupied  = getSectionOccupied(section.id, secondaryDay, projected, localIdx);
        const secondaryFreeSlots = findFreeSlots(secondaryHours, secondaryOccupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
        const secondaryCandidateSlots = prioritizeSlotsBySectionGap(
          section.id,
          secondaryDay,
          secondaryFreeSlots,
          projected,
          options,
          localIdx,
          subject.id
        );

        for (const secondarySlot of secondaryCandidateSlots) {
          let secondaryTeacher = teacher;

          if (teacher) {
            const elig = checkTeacherEligibility(
              teacher, subject, secondaryDay,
              secondarySlot.start, secondarySlot.end,
              termId, assignments, availability, projected,
              { ...options, sectionId: section.id }, localIdx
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
              { ...options, sectionId: section.id },
              localIdx
            );
            if (secondaryTeacher === undefined) continue;
            if (secondaryTeacher) continue;
          }

          const secondaryPreferredVenueId = getPreferredVenueId(secondaryTeacher?.id, subject.id, assignments, localIdx);
          const secondaryVenue = findAvailableVenueWithPreference(
            secondaryPreferredVenueId,
            subject, section, secondaryPart, programCode, section.program_id,
            secondaryDay, secondarySlot.start, secondarySlot.end, venues, projected, localIdx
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

// Co-teach fallback: allow different teachers for lecture and lab
function trySplitLecLabCoTeachOrder(
  mode, subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries, allowedDays,
  lectureHours, labHours,
  options = {}, idx = null
) {
  const primaryHours  = mode === 'lecture_first' ? lectureHours : labHours;
  const primaryPart   = mode === 'lecture_first' ? 'lecture' : 'lab';
  const secondaryHours = mode === 'lecture_first' ? labHours : lectureHours;
  const secondaryPart  = mode === 'lecture_first' ? 'lab' : 'lecture';

  const spacingPreferredPrimaryDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    allowedDays,
    existingEntries,
    options,
    idx
  );
  const candidatePrimaryDays = prioritizeDaysForSessionDuration(
    section,
    spacingPreferredPrimaryDays,
    existingEntries,
    primaryHours,
    options
  );

  for (const primaryDay of candidatePrimaryDays) {
    if (!isDayAllowedForSection(section, primaryDay, existingEntries, options, idx)) continue;

    const primaryOccupied  = getSectionOccupied(section.id, primaryDay, existingEntries, idx);
    const primaryFreeSlots = findFreeSlots(primaryHours, primaryOccupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
    const primaryCandidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      primaryDay,
      primaryFreeSlots,
      existingEntries,
      options,
      idx,
      subject.id
    );

    for (const primarySlot of primaryCandidateSlots) {
      const primaryTeacher = selectTeacherOrNull(
        subject, primaryDay, primarySlot.start, primarySlot.end,
        termId, teachers, assignments, availability, existingEntries,
        { ...options, sectionId: section.id }, idx
      );
      if (primaryTeacher === undefined) continue;

      const primaryPreferredVenueId = getPreferredVenueId(primaryTeacher?.id, subject.id, assignments, idx);
      const primaryVenue = findAvailableVenueWithPreference(
        primaryPreferredVenueId,
        subject, section, primaryPart, programCode, section.program_id,
        primaryDay, primarySlot.start, primarySlot.end, venues, existingEntries, idx
      );
      if (!primaryVenue) continue;

      const primaryBp = makeBlueprint(
        subject,
        section,
        primaryTeacher,
        primaryVenue,
        primaryDay,
        primarySlot.start,
        primarySlot.end,
        primaryPart
      );
      const primaryProjected = toProjectedEntry(primaryBp);
      const projected = [...existingEntries, primaryProjected];

      // Clone idx and add primary blueprint so secondary session sees it
      const localIdx = cloneLocalIdx(idx);
      if (localIdx) addProjectedToLocalIdx(localIdx, primaryProjected);

      const secondaryDays = getCandidateDays(section, projected, options, subject.id, localIdx)
        .filter((d) => Number(d) !== Number(primaryDay));
      const spacingPreferredSecondaryDays = prioritizeDaysBySubjectSpacing(
        section.id,
        subject.id,
        secondaryDays,
        projected,
        options,
        localIdx
      );
      const candidateSecondaryDays = prioritizeDaysForSessionDuration(
        section,
        spacingPreferredSecondaryDays,
        projected,
        secondaryHours,
        options
      );

      for (const secondaryDay of candidateSecondaryDays) {
        const secondaryOccupied  = getSectionOccupied(section.id, secondaryDay, projected, localIdx);
        const secondaryFreeSlots = findFreeSlots(secondaryHours, secondaryOccupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
        const secondaryCandidateSlots = prioritizeSlotsBySectionGap(
          section.id,
          secondaryDay,
          secondaryFreeSlots,
          projected,
          options,
          localIdx,
          subject.id
        );

        for (const secondarySlot of secondaryCandidateSlots) {
          const secondaryTeacher = selectTeacherOrNull(
            subject, secondaryDay, secondarySlot.start, secondarySlot.end,
            termId, teachers, assignments, availability, projected,
            { ...options, sectionId: section.id }, localIdx
          );
          if (secondaryTeacher === undefined) continue;

          const secondaryPreferredVenueId = getPreferredVenueId(secondaryTeacher?.id, subject.id, assignments, localIdx);
          const secondaryVenue = findAvailableVenueWithPreference(
            secondaryPreferredVenueId,
            subject, section, secondaryPart, programCode, section.program_id,
            secondaryDay, secondarySlot.start, secondarySlot.end, venues, projected, localIdx
          );
          if (!secondaryVenue) continue;

          const secondaryBp = makeBlueprint(
            subject,
            section,
            secondaryTeacher,
            secondaryVenue,
            secondaryDay,
            secondarySlot.start,
            secondarySlot.end,
            secondaryPart
          );

          const blueprints = mode === 'lecture_first'
            ? [primaryBp, secondaryBp]
            : [secondaryBp, primaryBp];

          return {
            blueprints,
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
  options = {},
  idx = null
) {
  const days = getCandidateDays(section, existingEntries, options, subject.id, idx);
  const spacingPreferredDays = prioritizeDaysBySubjectSpacing(
    section.id,
    subject.id,
    days,
    existingEntries,
    options,
    idx
  );

  for (const day of spacingPreferredDays) {
    if (!isDayAllowedForSection(section, day, existingEntries, options, idx)) continue;

    const occupied  = getSectionOccupied(section.id, day, existingEntries, idx);
    const freeSlots = findFreeSlots(5, occupied, options.scheduleEnd, options.scheduleStart, options.onTheHourOnly);
    const candidateSlots = prioritizeSlotsBySectionGap(
      section.id,
      day,
      freeSlots,
      existingEntries,
      options,
      idx,
      subject.id
    );

    for (const slot of candidateSlots) {
      const teacher = selectTeacherOrNull(
        subject, day, slot.start, slot.end,
        termId, teachers, assignments, availability, existingEntries,
        { ...options, sectionId: section.id }, idx
      );
      if (teacher === undefined) continue;

      const preferredVenueId = getPreferredVenueId(teacher?.id, subject.id, assignments, idx);
      const venue = findAvailableVenueWithPreference(
        preferredVenueId,
        subject, section, 'combined', programCode, section.program_id,
        day, slot.start, slot.end, venues, existingEntries, idx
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
