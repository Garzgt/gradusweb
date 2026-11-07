// GRADUS scheduling — teacher load, ranking, and selection

import {
  isTeacherQualifiedForSubject,
  isTeacherAvailableOnDay,
  isWithinTeacherAvailability,
  isTeacherWithinMaxDays,
  isTeacherWithinMaxLoad,
  getTeacherAvailableDays,
  getQualifiedTeachers,
} from './restrictions.js';

import { isTimeOverlap, violatesEarlyDayCutoff } from './timeSlotUtils.js';

// ── Load snapshots ────────────────────────────────────────────

export function getTeacherScheduledUnits(teacherId, existingEntries, idx = null) {
  if (idx?.teacherLoad) return idx.teacherLoad.get(teacherId)?.units || 0;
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

export function getTeacherDayCount(teacherId, existingEntries, idx = null) {
  if (idx?.teacherDays) return idx.teacherDays.get(teacherId)?.size || 0;
  const days = existingEntries
    .filter((e) => e.teacher_id === teacherId)
    .map((e) => Number(e.day));
  return new Set(days).size;
}

export function getTeacherScheduledDaysList(teacherId, existingEntries, idx = null) {
  if (idx?.teacherDays) return [...(idx.teacherDays.get(teacherId) || new Set())];
  const days = existingEntries
    .filter((e) => e.teacher_id === teacherId)
    .map((e) => Number(e.day));
  return [...new Set(days)];
}

function isExactTeacherDaysPolicyEnabled(options = {}) {
  const flag = options?.enforceExactTeacherDaysPerWeek;
  if (flag === undefined || flag === null) return false;
  return Boolean(flag);
}

function getTeacherEffectiveDayTarget(teacher, availability, options = {}, idx = null) {
  if (!teacher) return null;
  if (!isExactTeacherDaysPolicyEnabled(options)) return null;

  const rawTarget = Number(teacher.max_teaching_days);
  if (!Number.isFinite(rawTarget) || rawTarget <= 0) return null;

  const cappedTarget = Math.max(1, Math.min(6, Math.floor(rawTarget)));
  const availableDayCount = new Set(
    getTeacherAvailableDays(teacher.id, availability, idx)
  ).size;

  if (!Number.isFinite(availableDayCount) || availableDayCount <= 0) {
    return cappedTarget;
  }

  return Math.max(1, Math.min(cappedTarget, availableDayCount));
}

export function getTeacherDayTargetSnapshot(
  teacher,
  day,
  availability,
  existingEntries,
  options = {},
  idx = null
) {
  const targetDays = getTeacherEffectiveDayTarget(teacher, availability, options, idx);

  if (!targetDays) {
    return { enabled: false, progressionRank: 0, remainingTargetDays: 0 };
  }

  const scheduledDays = idx?.teacherDays
    ? (idx.teacherDays.get(teacher.id) || new Set())
    : new Set(getTeacherScheduledDaysList(teacher.id, existingEntries));
  const currentDayCount = scheduledDays.size;
  const remainingTargetDays = Math.max(0, targetDays - currentDayCount);
  const wouldOpenNewDay = !scheduledDays.has(Number(day));

  const progressionRank = remainingTargetDays > 0
    ? (wouldOpenNewDay ? 0 : 1)
    : (wouldOpenNewDay ? 1 : 0);

  return { enabled: true, progressionRank, remainingTargetDays };
}

export function getTeacherOccupiedSlots(teacherId, day, existingEntries, idx = null) {
  if (idx?.byTeacherDay) {
    return idx.byTeacherDay.get(`${teacherId}|${Number(day)}`) || [];
  }
  return existingEntries
    .filter((e) => e.teacher_id === teacherId && Number(e.day) === Number(day))
    .map((e) => ({ start_time: e.start_time, end_time: e.end_time }));
}

// ── Per-subject section quota ──────────────────────────────────
// Optional admin preference (teacher_subject_assignments.max_sections):
// a soft cap on how many sections of THIS subject a teacher should teach.
// Never excludes a teacher — only ranks under-cap teachers ahead of
// at/over-cap ones, so a subject can never fail to schedule purely because
// everyone assigned to it has hit their cap. No cap set = always under.

function getAssignmentRow(teacherId, subjectId, assignments, idx = null) {
  if (!teacherId || !subjectId) return null;
  if (idx?.assignmentByTeacherSubject) {
    return idx.assignmentByTeacherSubject.get(`${teacherId}|${subjectId}`) || null;
  }
  return (assignments || []).find(
    (a) => a?.teacher_id === teacherId && a?.subject_id === subjectId
  ) || null;
}

function getTeacherSubjectSectionUsage(teacherId, subjectId, idx = null) {
  if (!idx?.teacherSubjectSections) return 0;
  return idx.teacherSubjectSections.get(`${teacherId}|${subjectId}`)?.size || 0;
}

// 0 = under cap (or no cap set) — preferred; 1 = at/over cap.
function getTeacherSectionQuotaRank(teacherId, subjectId, assignments, idx = null) {
  const assignmentRow = getAssignmentRow(teacherId, subjectId, assignments, idx);
  const maxSections = Number(assignmentRow?.max_sections);
  if (!Number.isFinite(maxSections) || maxSections <= 0) return 0;
  const used = getTeacherSubjectSectionUsage(teacherId, subjectId, idx);
  return used < maxSections ? 0 : 1;
}

function buildTeacherLoadSnapshot(teacher, existingEntries, idx = null) {
  const scheduledUnits = getTeacherScheduledUnits(teacher.id, existingEntries, idx);
  const scheduledDays  = getTeacherDayCount(teacher.id, existingEntries, idx);
  const maxLoad        = Number(teacher.max_load_units) || 0;
  return {
    scheduled_units : scheduledUnits,
    scheduled_days  : scheduledDays,
    load_percentage : maxLoad > 0 ? (scheduledUnits / maxLoad) * 100 : 0,
  };
}

// ── Teacher ranking ───────────────────────────────────────────

export function rankTeachersByLoad(teachers, existingEntries, idx = null) {
  return [...teachers].sort((a, b) => {
    const snapA = buildTeacherLoadSnapshot(a, existingEntries, idx);
    const snapB = buildTeacherLoadSnapshot(b, existingEntries, idx);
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
  options = {},
  idx = null
) {
  const sectionId = options.sectionId || null;
  const ignoreMaxDays = options.ignoreMaxDays === true;
  const ignoreMaxLoad = options.ignoreMaxLoad === true;
  const ignoreAvailability = options.ignoreAvailability === true;
  // Narrower than ignoreAvailability (which bypasses day-level + window +
  // breaks entirely) — this only lifts the END bound of a teacher's own
  // configured window, leaving start time, day-level availability, and
  // breaks fully enforced. See lib/schedulingHours.js's
  // getIgnoreTeacherWindowEnd for where this is admin-configured.
  const ignoreTeacherWindowEnd = options.ignoreTeacherWindowEnd === true;
  // Break Override — last resort only (see engine.js's runBreakOverlapFallbackRescue).
  // options.allowBreakOverride is set true only inside that one retry call, and
  // even then only actually bypasses the break for THIS teacher if they've opted
  // in (teachers.break_override_enabled) — a teacher who hasn't opted in is
  // unaffected even when the retry flag is set, same as every other teacher's
  // break stays fully enforced during every normal placement pass.
  const ignoreBreaksForThisTeacher = options.allowBreakOverride === true && teacher.break_override_enabled === true;

  // 1. Qualified for subject this term
  if (!isTeacherQualifiedForSubject(teacher.id, subject.id, termId, assignments, idx)) {
    return { eligible: false, reason: `Not assigned to teach ${subject.subject_code} this term.` };
  }

  // 2. Available on day
  if (!ignoreAvailability && !isTeacherAvailableOnDay(teacher.id, day, availability, idx)) {
    return { eligible: false, reason: `Not available on day ${day}.` };
  }

  // 3. Within availability window
  if (!ignoreAvailability && !isWithinTeacherAvailability(teacher.id, day, startTime, endTime, availability, idx, ignoreTeacherWindowEnd, ignoreBreaksForThisTeacher)) {
    return { eligible: false, reason: `Proposed time outside availability window on day ${day}.` };
  }

  // 4. No overlap with existing assignments — always use existingEntries for correctness
  // (idx.byTeacherDay may be stale in multi-session resolver contexts)
  const occupied = getTeacherOccupiedSlots(teacher.id, day, existingEntries, idx);
  const overlaps = occupied.some((slot) =>
    isTimeOverlap(startTime, endTime, slot.start_time, slot.end_time)
  );
  if (overlaps) {
    return { eligible: false, reason: `Already scheduled on day ${day} at overlapping time.` };
  }

  // 4b. Early Start, Early End — opt-in per teacher (teachers.early_day_cutoff_enabled,
  // set in Teacher Availability), not a global rule, so a teacher who hasn't
  // opted in is completely unaffected regardless of the configured cutoff
  // time. Reuses the same `occupied` slots just computed above.
  if (teacher.early_day_cutoff_enabled && violatesEarlyDayCutoff(startTime, endTime, occupied, options.earlyDayCutoff, options.scheduleStart)) {
    return { eligible: false, reason: `Would violate this teacher's early-day cutoff (${options.earlyDayCutoff}) on day ${day}.` };
  }

  // 5. Max teaching days — OK if teacher is already on this day
  const scheduledDaySet = idx?.teacherDays
    ? (idx.teacherDays.get(teacher.id) || new Set())
    : new Set(getTeacherScheduledDaysList(teacher.id, existingEntries));
  const alreadyOnDay = scheduledDaySet.has(Number(day));
  if (!ignoreMaxDays) {
    if (!alreadyOnDay && !isTeacherWithinMaxDays(teacher.id, teacher.max_teaching_days, existingEntries, idx)) {
      return { eligible: false, reason: `Reached max teaching days (${teacher.max_teaching_days}).` };
    }
  }

  // 6. Max load units — count units only once per section-subject pair
  let alreadyCounted = false;
  if (sectionId) {
    if (idx?.teacherLoad) {
      const loadData = idx.teacherLoad.get(teacher.id);
      alreadyCounted = loadData?.counted?.has(`${sectionId}_${subject.id}`) || false;
    } else {
      alreadyCounted = existingEntries.some(
        (e) =>
          e.teacher_id === teacher.id &&
          e.subject_id === subject.id &&
          e.section_id === sectionId
      );
    }
  }
  const unitsToAdd = alreadyCounted ? 0 : Number(subject.credit_units || 0);

  if (!ignoreMaxLoad) {
    if (!isTeacherWithinMaxLoad(teacher.id, teacher.max_load_units, unitsToAdd, existingEntries, idx)) {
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
  options = {},
  idx = null
) {
  const qualifiedIds = getQualifiedTeachers(subject.id, termId, assignments, idx);
  if (qualifiedIds.length === 0) return null;

  const qualified = teachers.filter(
    (t) => qualifiedIds.includes(t.id) && t.is_active !== false
  );
  if (qualified.length === 0) return null;

  const eligible = qualified.filter((teacher) =>
    checkTeacherEligibility(
      teacher, subject, day, startTime, endTime,
      termId, assignments, availability, existingEntries, options, idx
    ).eligible
  );
  if (eligible.length === 0) return null;

  const prioritizePartTime = shouldPrioritizePartTime(subject);

  const ranked = [...eligible].sort((a, b) => {
    // Explicit admin intent (section quota) outranks the automatic
    // heuristics below it — an admin who capped a teacher at N sections
    // for this subject meant it, even if it disagrees with load balancing.
    const aQuotaRank = getTeacherSectionQuotaRank(a.id, subject.id, assignments, idx);
    const bQuotaRank = getTeacherSectionQuotaRank(b.id, subject.id, assignments, idx);
    if (aQuotaRank !== bQuotaRank) return aQuotaRank - bQuotaRank;

    // Refines the binary rank above: among teachers tied on quota-rank (most
    // often both simply under cap), prefer whichever has taken fewer
    // sections of THIS subject so far. Without this, two under-cap teachers
    // fall straight through to generic load-balancing criteria that know
    // nothing about this subject specifically — an early, perfectly fair
    // tie can let one of them "run ahead" here, using up a slot that, once
    // the other's remaining picks turn out to be blocked elsewhere, produces
    // a needlessly lopsided split instead of the balanced one that was
    // actually achievable. Also a reasonable default for uncapped subjects
    // shared by several teachers — spreads sections round-robin rather than
    // piling onto whoever wins the first tie.
    const aUsage = getTeacherSubjectSectionUsage(a.id, subject.id, idx);
    const bUsage = getTeacherSubjectSectionUsage(b.id, subject.id, idx);
    if (aUsage !== bUsage) return aUsage - bUsage;

    if (prioritizePartTime) {
      const aPT = a.employment_type === 'part_time' ? 0 : 1;
      const bPT = b.employment_type === 'part_time' ? 0 : 1;
      if (aPT !== bPT) return aPT - bPT;
    }

    if (isExactTeacherDaysPolicyEnabled(options)) {
      const aDayTarget = getTeacherDayTargetSnapshot(a, day, availability, existingEntries, options, idx);
      const bDayTarget = getTeacherDayTargetSnapshot(b, day, availability, existingEntries, options, idx);

      if (aDayTarget.progressionRank !== bDayTarget.progressionRank) {
        return aDayTarget.progressionRank - bDayTarget.progressionRank;
      }
      if (aDayTarget.remainingTargetDays !== bDayTarget.remainingTargetDays) {
        return bDayTarget.remainingTargetDays - aDayTarget.remainingTargetDays;
      }
    }

    const aAvail = getTeacherAvailableDays(a.id, availability, idx).length;
    const bAvail = getTeacherAvailableDays(b.id, availability, idx).length;
    if (aAvail !== bAvail) return aAvail - bAvail;

    const snapA = buildTeacherLoadSnapshot(a, existingEntries, idx);
    const snapB = buildTeacherLoadSnapshot(b, existingEntries, idx);
    if (snapA.load_percentage !== snapB.load_percentage) {
      return snapA.load_percentage - snapB.load_percentage;
    }

    return snapA.scheduled_days - snapB.scheduled_days;
  });

  return ranked[0] || null;
}

function shouldPrioritizePartTime(subject) {
  return true;
}

export function hasTeacherAssignment(subjectId, termId, assignments, idx = null) {
  return getQualifiedTeachers(subjectId, termId, assignments, idx).length > 0;
}
