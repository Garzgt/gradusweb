// GRADUS scheduling — teacher load, ranking, and selection

import {
  isTeacherQualifiedForSubject,
  isTeacherAvailableOnDay,
  isWithinTeacherAvailability,
  isTeacherWithinMaxDays,
  isTeacherWithinMaxLoad,
  getTeacherCurrentLoad,
  getTeacherAvailableDays,
  getQualifiedTeachers,
} from './restrictions.js';

import { isTimeOverlap } from './timeSlotUtils.js';

// ── Load snapshots ────────────────────────────────────────────

export function getTeacherScheduledUnits(teacherId, existingEntries) {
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

export function getTeacherDayCount(teacherId, existingEntries) {
  const days = existingEntries
    .filter((e) => e.teacher_id === teacherId)
    .map((e) => Number(e.day));
  return new Set(days).size;
}

export function getTeacherScheduledDaysList(teacherId, existingEntries) {
  const days = existingEntries
    .filter((e) => e.teacher_id === teacherId)
    .map((e) => Number(e.day));
  return [...new Set(days)];
}

export function getTeacherOccupiedSlots(teacherId, day, existingEntries) {
  return existingEntries
    .filter((e) => e.teacher_id === teacherId && Number(e.day) === Number(day))
    .map((e) => ({ start_time: e.start_time, end_time: e.end_time }));
}

function buildTeacherLoadSnapshot(teacher, existingEntries) {
  const scheduledUnits = getTeacherScheduledUnits(teacher.id, existingEntries);
  const scheduledDays  = getTeacherDayCount(teacher.id, existingEntries);
  const maxLoad        = Number(teacher.max_load_units) || 0;
  return {
    scheduled_units : scheduledUnits,
    scheduled_days  : scheduledDays,
    load_percentage : maxLoad > 0 ? (scheduledUnits / maxLoad) * 100 : 0,
  };
}

// ── Teacher ranking ───────────────────────────────────────────

export function rankTeachersByLoad(teachers, existingEntries) {
  return [...teachers].sort((a, b) => {
    const snapA = buildTeacherLoadSnapshot(a, existingEntries);
    const snapB = buildTeacherLoadSnapshot(b, existingEntries);
    if (snapA.load_percentage !== snapB.load_percentage) {
      return snapA.load_percentage - snapB.load_percentage;
    }
    return snapA.scheduled_days - snapB.scheduled_days;
  });
}

// ── Teacher eligibility ───────────────────────────────────────

export function checkTeacherEligibility(
  teacher,
  subject,
  day,
  startTime,
  endTime,
  termId,
  assignments,
  availability,
  existingEntries,
  options = {}
) {
  const sectionId = options.sectionId || null;
  const ignoreMaxDays = options.ignoreMaxDays === true;
  const ignoreMaxLoad = options.ignoreMaxLoad === true;

  // 1. Qualified for subject this term
  if (!isTeacherQualifiedForSubject(teacher.id, subject.id, termId, assignments)) {
    return { eligible: false, reason: `Not assigned to teach ${subject.subject_code} this term.` };
  }

  // 2. Available on day
  if (!isTeacherAvailableOnDay(teacher.id, day, availability)) {
    return { eligible: false, reason: `Not available on day ${day}.` };
  }

  // 3. Within availability window
  if (!isWithinTeacherAvailability(teacher.id, day, startTime, endTime, availability)) {
    return { eligible: false, reason: `Proposed time outside availability window on day ${day}.` };
  }

  // 4. No overlap with existing assignments
  const occupied = getTeacherOccupiedSlots(teacher.id, day, existingEntries);
  const overlaps = occupied.some((slot) =>
    isTimeOverlap(startTime, endTime, slot.start_time, slot.end_time)
  );
  if (overlaps) {
    return { eligible: false, reason: `Already scheduled on day ${day} at overlapping time.` };
  }

  // 5. Max teaching days — OK if teacher is already on this day
  const scheduledDays = getTeacherScheduledDaysList(teacher.id, existingEntries);
  const alreadyOnDay  = scheduledDays.includes(Number(day));
  if (!ignoreMaxDays) {
    if (!alreadyOnDay && !isTeacherWithinMaxDays(teacher.id, teacher.max_teaching_days, existingEntries)) {
      return { eligible: false, reason: `Reached max teaching days (${teacher.max_teaching_days}).` };
    }
  }

  // 6. Max load units
  // Multi-session subjects: count units only once per section-subject pair
  const alreadyCounted = sectionId
    ? existingEntries.some(
        (e) =>
          e.teacher_id === teacher.id &&
          e.subject_id === subject.id &&
          e.section_id === sectionId
      )
    : false;
  const unitsToAdd = alreadyCounted ? 0 : Number(subject.credit_units || 0);

  if (!ignoreMaxLoad) {
    if (!isTeacherWithinMaxLoad(teacher.id, teacher.max_load_units, unitsToAdd, existingEntries)) {
      return { eligible: false, reason: `Reached max load units (${teacher.max_load_units}).` };
    }
  }

  return { eligible: true, reason: null };
}

// ── Teacher selection ─────────────────────────────────────────

export function selectBestTeacher(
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
  const qualifiedIds = getQualifiedTeachers(subject.id, termId, assignments);
  if (qualifiedIds.length === 0) return null;

  const qualified = teachers.filter(
    (t) => qualifiedIds.includes(t.id) && t.is_active !== false
  );
  if (qualified.length === 0) return null;

  const eligible = qualified.filter((teacher) =>
    checkTeacherEligibility(
      teacher, subject, day, startTime, endTime,
      termId, assignments, availability, existingEntries, options
    ).eligible
  );
  if (eligible.length === 0) return null;

  // Prioritise part-time teachers for single-day and combined patterns
  // (they have fewer available days and are harder to place)
  const prioritisePartTime =
    subject.delivery_pattern === 'single_day' ||
    subject.delivery_pattern === 'combined_lec_lab';

  const ranked = rankTeachersByLoad(eligible, existingEntries).sort((a, b) => {
    if (prioritisePartTime) {
      const aPT = a.employment_type === 'part_time' ? 0 : 1;
      const bPT = b.employment_type === 'part_time' ? 0 : 1;
      if (aPT !== bPT) return aPT - bPT;
    }
    // Fewer available days → harder to place → schedule first
    const aAvail = getTeacherAvailableDays(a.id, availability).length;
    const bAvail = getTeacherAvailableDays(b.id, availability).length;
    if (aAvail !== bAvail) return aAvail - bAvail;
    return 0;
  });

  return ranked[0] || null;
}

export function hasTeacherAssignment(subjectId, termId, assignments) {
  return getQualifiedTeachers(subjectId, termId, assignments).length > 0;
}
