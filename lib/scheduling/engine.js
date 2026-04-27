// GRADUS scheduling engine — main orchestrator

import { supabaseAdmin } from '@/lib/supabaseAdmin';
import { resolvePattern, cleanBlueprints, toProjectedEntry } from './patternResolver.js';
import { detectAllConflicts, buildConflictBySeverity } from './conflictChecker.js';
import { shouldSkipSubject } from './restrictions.js';
import { isCancelled } from './generationCancellation.js';

// ── Cancellation guard ────────────────────────────────────────

async function assertNotCancelled(logId) {
  if (await isCancelled(logId)) {
    const err = new Error('Generation cancelled.');
    err.code  = 'GENERATION_CANCELLED';
    throw err;
  }
}

// ── Data loading ──────────────────────────────────────────────

async function loadContext(termId, scope, programId, sectionId) {
  const { data: termMeta, error: termError } = await supabaseAdmin
    .from('academic_terms')
    .select('id, semester')
    .eq('id', termId)
    .in('semester', [1, 2])
    .maybeSingle();

  if (termError) throw termError;
  if (!termMeta) throw new Error('Active term not found or semester is invalid.');

  // Sections
  let sectionsQuery = supabaseAdmin
    .from('sections')
    .select(`
      id, section_code, year_level, semester, saturday_blocked,
      curriculum_version_id, program_id, is_active,
      programs:program_id ( id, code, name )
    `)
    .eq('term_id', termId)
    .eq('is_active', true)
    .eq('semester', termMeta.semester);

  if (scope === 'single_section') {
    if (!sectionId) throw new Error('sectionId is required for single_section scope.');
    sectionsQuery = sectionsQuery.eq('id', sectionId);
  } else if (scope === 'program' && programId) {
    sectionsQuery = sectionsQuery.eq('program_id', programId);
  }
  // whole_term: no extra filter

  const { data: sections, error: sectErr } = await sectionsQuery;
  if (sectErr) throw sectErr;
  if (!sections || sections.length === 0) throw new Error('No active sections found for this term.');

  const cvIds      = [...new Set(sections.map((s) => s.curriculum_version_id).filter(Boolean))];
  const sectionIds = sections.map((s) => s.id);

  const [
    subjectsRes,
    teachersRes,
    assignmentsRes,
    availabilityRes,
    venuesRes,
    existingRes,
  ] = await Promise.all([
    // Subjects grouped by curriculum_version_id
    cvIds.length > 0
      ? supabaseAdmin.from('subjects').select('*').in('curriculum_version_id', cvIds)
      : Promise.resolve({ data: [], error: null }),

    // Teachers (active)
    supabaseAdmin
      .from('teachers')
      .select('id, first_name, middle_name, last_name, employment_type, max_load_units, max_teaching_days, is_active')
      .eq('is_active', true),

    // Teacher-subject assignments for this term
    supabaseAdmin
      .from('teacher_subject_assignments')
      .select('teacher_id, subject_id, term_id')
      .eq('term_id', termId),

    // Teacher availability for this term
    supabaseAdmin
      .from('teacher_availability')
      .select('teacher_id, day_of_week, start_time, end_time')
      .eq('term_id', termId),

    // All active venues (with program restriction rows joined)
    supabaseAdmin
      .from('venues')
      .select(`
        id, name, venue_type, venue_subtype, is_active,
        venue_program_restrictions ( program_id, is_allowed )
      `)
      .eq('is_active', true),

    // Existing schedule entries for this term (needed for generate_unscheduled / replace_section)
    supabaseAdmin
      .from('schedule_entries')
      .select(`
        id, subject_id, section_id, teacher_id, venue_id,
        day:day_of_week, start_time, end_time,
        session_part:session_type,
        status:schedule_status,
        subject:subject_id ( credit_units )
      `)
      .eq('term_id', termId)
      .in('section_id', sectionIds),
  ]);

  if (subjectsRes.error)    throw subjectsRes.error;
  if (teachersRes.error)    throw teachersRes.error;
  if (assignmentsRes.error) throw assignmentsRes.error;
  if (availabilityRes.error) throw availabilityRes.error;
  if (venuesRes.error)      throw venuesRes.error;
  if (existingRes.error)    throw existingRes.error;

  // Group subjects by curriculum_version_id
  const subjectsByCv = {};
  for (const subj of (subjectsRes.data || [])) {
    const cvId = subj.curriculum_version_id;
    if (!subjectsByCv[cvId]) subjectsByCv[cvId] = [];
    subjectsByCv[cvId].push(subj);
  }

  return {
    termSemester: termMeta.semester,
    sections    : sections,
    subjectsByCv,
    teachers    : teachersRes.data    || [],
    assignments : assignmentsRes.data || [],
    availability: availabilityRes.data || [],
    venues      : venuesRes.data      || [],
    existingEntries: existingRes.data || [],
  };
}

// ── Subjects for a section, sorted desc by credit_units ───────

function getSubjectsForSection(section, subjectsByCv, termSemester) {
  if (Number(section.semester) !== Number(termSemester)) return [];

  const cvId    = section.curriculum_version_id;
  const subjects = subjectsByCv[cvId] || [];
  // Filter by semester and year_level matching section
  return subjects
    .filter(
      (s) =>
        Number(s.year_level) === Number(section.year_level) &&
        Number(s.semester)   === Number(section.semester)
    )
    .sort((a, b) => Number(b.credit_units) - Number(a.credit_units));
}

const STRATEGY_PROFILES = [
  {
    id: 'baseline',
    label: 'Baseline (year asc / credit desc)',
    sectionOrder: 'year_asc',
    subjectOrder: 'credit_desc',
    teacherOrder: 'default',
  },
  {
    id: 'dense-first',
    label: 'Dense sections first',
    sectionOrder: 'subject_count_desc',
    subjectOrder: 'difficulty_desc',
    teacherOrder: 'part_time_first',
  },
  {
    id: 'lab-priority',
    label: 'Lab priority ordering',
    sectionOrder: 'year_desc',
    subjectOrder: 'lecture_lab_first',
    teacherOrder: 'reverse',
  },
  {
    id: 'explore-a',
    label: 'Exploration A (seeded shuffle)',
    sectionOrder: 'seeded_shuffle',
    subjectOrder: 'difficulty_desc',
    teacherOrder: 'seeded_shuffle',
  },
  {
    id: 'explore-b',
    label: 'Exploration B (seeded shuffle)',
    sectionOrder: 'seeded_shuffle',
    subjectOrder: 'seeded_shuffle',
    teacherOrder: 'seeded_shuffle',
  },
];

function normalizeText(value) {
  return String(value || '').trim().toLowerCase();
}

function hashText(text) {
  let hash = 2166136261;
  const input = String(text || '');
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createSeededRng(seedInput) {
  let state = (Number(seedInput) >>> 0) || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffleWithSeed(items, seedInput) {
  const list = [...items];
  const rand = createSeededRng(seedInput);
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = list[i];
    list[i] = list[j];
    list[j] = tmp;
  }
  return list;
}

function sectionLabel(section) {
  return String(section?.section_code || '').trim();
}

function getSubjectDifficulty(subject) {
  const credit = Number(subject?.credit_units || 0);
  const st = normalizeText(subject?.subject_type);
  const dp = normalizeText(subject?.delivery_pattern);

  let score = credit * 10;
  if (st === 'lecture_lab') score += 120;
  if (dp === 'combined_lec_lab') score += 110;
  if (dp === 'split_lec_lab') score += 90;
  if (st === 'lecture_only' && dp === 'flexible') score += 40;
  if (st === 'ojt') score += 70;
  if (st === 'pe') score += 30;

  return score;
}

function buildSectionSubjectCountMap(sections, subjectsByCv, termSemester) {
  const result = {};
  for (const section of sections) {
    const count = getSubjectsForSection(section, subjectsByCv, termSemester).length;
    result[section.id] = count;
  }
  return result;
}

function orderSectionsForStrategy(sections, strategy, sectionSubjectCountMap, seedInput) {
  const list = [...sections];

  if (strategy.sectionOrder === 'seeded_shuffle') {
    return shuffleWithSeed(list, seedInput);
  }

  if (strategy.sectionOrder === 'subject_count_desc') {
    return list.sort((a, b) => {
      const countA = Number(sectionSubjectCountMap[a.id] || 0);
      const countB = Number(sectionSubjectCountMap[b.id] || 0);
      if (countA !== countB) return countB - countA;
      const yearA = Number(a.year_level || 0);
      const yearB = Number(b.year_level || 0);
      if (yearA !== yearB) return yearA - yearB;
      return sectionLabel(a).localeCompare(sectionLabel(b));
    });
  }

  if (strategy.sectionOrder === 'year_desc') {
    return list.sort((a, b) => {
      const yearA = Number(a.year_level || 0);
      const yearB = Number(b.year_level || 0);
      if (yearA !== yearB) return yearB - yearA;
      return sectionLabel(a).localeCompare(sectionLabel(b));
    });
  }

  // default: year_asc
  return list.sort((a, b) => {
    const yearA = Number(a.year_level || 0);
    const yearB = Number(b.year_level || 0);
    if (yearA !== yearB) return yearA - yearB;
    return sectionLabel(a).localeCompare(sectionLabel(b));
  });
}

function orderSubjectsForStrategy(subjects, strategy, seedInput) {
  const list = [...subjects];

  if (strategy.subjectOrder === 'seeded_shuffle') {
    return shuffleWithSeed(list, seedInput);
  }

  if (strategy.subjectOrder === 'lecture_lab_first') {
    return list.sort((a, b) => {
      const aLab = normalizeText(a.subject_type) === 'lecture_lab' ? 0 : 1;
      const bLab = normalizeText(b.subject_type) === 'lecture_lab' ? 0 : 1;
      if (aLab !== bLab) return aLab - bLab;
      const creditA = Number(a.credit_units || 0);
      const creditB = Number(b.credit_units || 0);
      if (creditA !== creditB) return creditB - creditA;
      return String(a.subject_code || '').localeCompare(String(b.subject_code || ''));
    });
  }

  if (strategy.subjectOrder === 'difficulty_desc') {
    return list.sort((a, b) => {
      const diffA = getSubjectDifficulty(a);
      const diffB = getSubjectDifficulty(b);
      if (diffA !== diffB) return diffB - diffA;
      const creditA = Number(a.credit_units || 0);
      const creditB = Number(b.credit_units || 0);
      if (creditA !== creditB) return creditB - creditA;
      return String(a.subject_code || '').localeCompare(String(b.subject_code || ''));
    });
  }

  // default: credit_desc
  return list.sort((a, b) => {
    const creditA = Number(a.credit_units || 0);
    const creditB = Number(b.credit_units || 0);
    if (creditA !== creditB) return creditB - creditA;
    return String(a.subject_code || '').localeCompare(String(b.subject_code || ''));
  });
}

function orderTeachersForStrategy(teachers, strategy, seedInput) {
  const list = [...teachers];

  if (strategy.teacherOrder === 'seeded_shuffle') {
    return shuffleWithSeed(list, seedInput);
  }

  if (strategy.teacherOrder === 'part_time_first') {
    return list.sort((a, b) => {
      const aType = normalizeText(a.employment_type);
      const bType = normalizeText(b.employment_type);
      const aRank = aType === 'part_time' ? 0 : 1;
      const bRank = bType === 'part_time' ? 0 : 1;
      if (aRank !== bRank) return aRank - bRank;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });
  }

  if (strategy.teacherOrder === 'reverse') {
    return list.reverse();
  }

  // default: keep source order
  return list;
}

function isBetterStrategyAttempt(candidate, currentBest) {
  if (!currentBest) return true;

  if (candidate.unscheduled_count !== currentBest.unscheduled_count) {
    return candidate.unscheduled_count < currentBest.unscheduled_count;
  }

  if (candidate.projected_conflicts_delta !== currentBest.projected_conflicts_delta) {
    return candidate.projected_conflicts_delta < currentBest.projected_conflicts_delta;
  }

  if (candidate.entries_created !== currentBest.entries_created) {
    return candidate.entries_created > currentBest.entries_created;
  }

  if (candidate.sections_covered !== currentBest.sections_covered) {
    return candidate.sections_covered > currentBest.sections_covered;
  }

  if (candidate.projected_conflicts !== currentBest.projected_conflicts) {
    return candidate.projected_conflicts < currentBest.projected_conflicts;
  }

  return candidate.priority < currentBest.priority;
}

// ── DB helpers ────────────────────────────────────────────────

async function clearEntriesForTerm(termId) {
  const { error } = await supabaseAdmin
    .from('schedule_entries')
    .delete()
    .eq('term_id', termId);
  if (error) throw error;
}

async function clearEntriesForSections(termId, sectionIds) {
  if (!sectionIds || sectionIds.length === 0) return;
  const { error } = await supabaseAdmin
    .from('schedule_entries')
    .delete()
    .eq('term_id', termId)
    .in('section_id', sectionIds);
  if (error) throw error;
}

async function clearConflictsForTerm(termId) {
  const { error } = await supabaseAdmin
    .from('schedule_conflicts')
    .delete()
    .eq('term_id', termId);
  if (error) throw error;
}

async function insertEntries(blueprints, termId, logId) {
  if (blueprints.length === 0) return 0;
  const rows = cleanBlueprints(blueprints).map((bp) => ({
    ...bp,
    term_id: termId,
    generation_log_id: logId || null,
  }));

  let inserted = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500);
    const { error } = await supabaseAdmin.from('schedule_entries').insert(batch);
    if (error) throw error;
    inserted += batch.length;
  }
  return inserted;
}

// Fetch inserted entries with enrichment so conflict checker has real IDs
async function fetchEntriesForConflict(termId) {
  const { data, error } = await supabaseAdmin
    .from('schedule_entries')
    .select(`
      id, subject_id, section_id, teacher_id, venue_id,
      day:day_of_week, start_time, end_time,
      session_part:session_type,
      subject:subject_id ( id, subject_type, required_venue_type, required_venue_subtype, credit_units ),
      section:section_id ( id, year_level, saturday_blocked, programs:program_id ( code ) ),
      venue:venue_id ( id, name, venue_type, venue_subtype )
    `)
    .eq('term_id', termId)
    .eq('schedule_status', 'draft');
  if (error) throw error;
  return data || [];
}

async function insertConflicts(conflicts, termId, logId) {
  if (conflicts.length === 0) return;
  const rows = conflicts.map((c) => ({
    term_id: termId,
    generation_log_id: logId || null,
    schedule_entry_id: c.entry_id_a ?? null,
    conflict_type: c.conflict_type,
    severity: c.severity ?? 4,
    description: c.description ?? 'Conflict detected',
    metadata: {
      entry_id_a: c.entry_id_a ?? null,
      entry_id_b: c.entry_id_b ?? null,
    },
  }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabaseAdmin
      .from('schedule_conflicts')
      .insert(rows.slice(i, i + 500));
    if (error) throw error;
  }
}

function getUnscheduledAdjustment(reason) {
  const text = String(reason || '').toLowerCase();

  if (text.includes('lec+lab') || text.includes('split_lec_lab')) {
    return 'Check lab venue availability and keep at least two separate days open for lecture and lab sessions.';
  }

  if (text.includes('5h block') || text.includes('combined_lec_lab')) {
    return 'Switch to split delivery or open one continuous 5-hour block in section and teacher schedules.';
  }

  if (text.includes('single_day')) {
    return 'Free one continuous block for single-day subjects or revise the delivery pattern where allowed.';
  }

  if (text.includes('no valid slot')) {
    return 'Reduce section congestion, widen teacher availability, and review blocked-day constraints.';
  }

  if (text.includes('teacher')) {
    return 'Review teacher-subject assignments and ensure teacher availability is defined for this term.';
  }

  return 'Review subject pattern, teacher assignment, and required venue settings for this subject.';
}

function getConflictAdjustment(conflictType) {
  switch (String(conflictType || 'other')) {
    case 'teacher_overlap':
      return 'Adjust teacher availability, reduce same-time assignments, or reassign one overlapping subject.';
    case 'section_overlap':
      return 'Move one overlapping class block so the section has only one class at a time.';
    case 'room_overlap':
      return 'Reassign one class to another room or open additional venue availability at that timeslot.';
    case 'saturday_violation':
      return 'Move the class to Monday-Friday, or review Saturday blocking policy for this section.';
    case 'venue_mismatch':
      return 'Match the subject required venue type/subtype with the assigned room and venue metadata.';
    case 'venue_program_restriction':
      return 'Use a venue allowed for the section program, or update venue-program restriction settings.';
    default:
      return 'Review the conflict details and adjust section time, teacher, or venue constraints.';
  }
}

function formatConflictTypeLabel(conflictType) {
  const value = String(conflictType || 'other');
  const labels = {
    teacher_overlap: 'Teacher Overlap',
    section_overlap: 'Section Overlap',
    room_overlap: 'Room Overlap',
    saturday_violation: 'Saturday Violation',
    venue_mismatch: 'Venue Mismatch',
    venue_program_restriction: 'Venue Program Restriction',
    other: 'Other',
  };
  if (labels[value]) return labels[value];
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function buildGenerationNotes(unscheduled, conflicts, strategyMeta = null) {
  const MAX_UNSCHEDULED_DETAILS = 120;
  const MAX_CONFLICT_DETAILS = 120;

  const unscheduledReasonMap = new Map();
  for (const item of unscheduled) {
    const reason = item.reason || 'No placement reason was provided.';
    unscheduledReasonMap.set(reason, (unscheduledReasonMap.get(reason) || 0) + 1);
  }

  const unscheduledByReason = [...unscheduledReasonMap.entries()]
    .map(([reason, count]) => ({
      reason,
      count,
      adjustment: getUnscheduledAdjustment(reason),
    }))
    .sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason));

  const unscheduledDetails = unscheduled
    .slice(0, MAX_UNSCHEDULED_DETAILS)
    .map((item) => ({
      section_code: item.section_code || 'N/A',
      subject_code: item.subject_code || 'N/A',
      subject_title: item.subject_title || null,
      program_code: item.program_code || null,
      year_level: item.year_level ?? null,
      semester: item.semester ?? null,
      reason: item.reason || 'No placement reason was provided.',
      adjustment: getUnscheduledAdjustment(item.reason),
    }));

  const conflictTypeMap = new Map();
  for (const conflict of conflicts) {
    const type = conflict.conflict_type || 'other';
    conflictTypeMap.set(type, (conflictTypeMap.get(type) || 0) + 1);
  }

  const conflictByType = [...conflictTypeMap.entries()]
    .map(([type, count]) => ({
      type,
      type_label: formatConflictTypeLabel(type),
      count,
      adjustment: getConflictAdjustment(type),
    }))
    .sort((a, b) => b.count - a.count || a.type_label.localeCompare(b.type_label));

  const conflictDetails = conflicts
    .slice(0, MAX_CONFLICT_DETAILS)
    .map((conflict) => ({
      type: conflict.conflict_type || 'other',
      type_label: formatConflictTypeLabel(conflict.conflict_type),
      severity: Number(conflict.severity ?? 4),
      description: conflict.description || 'Conflict detected.',
      adjustment: getConflictAdjustment(conflict.conflict_type),
    }));

  const recommendationSet = new Set();
  for (const item of unscheduledByReason) recommendationSet.add(item.adjustment);
  for (const item of conflictByType) recommendationSet.add(item.adjustment);

  return {
    strategy: strategyMeta,
    unscheduled: {
      total: unscheduled.length,
      by_reason: unscheduledByReason,
      details: unscheduledDetails,
      details_truncated: Math.max(unscheduled.length - MAX_UNSCHEDULED_DETAILS, 0),
    },
    conflicts: {
      total: conflicts.length,
      by_type: conflictByType,
      details: conflictDetails,
      details_truncated: Math.max(conflicts.length - MAX_CONFLICT_DETAILS, 0),
    },
    recommendations: [...recommendationSet],
  };
}

// ── Main generation function ──────────────────────────────────

export async function runScheduleGeneration({ logId, termId, scope, regenerationMode, programId, sectionId }) {
  const startTime = Date.now();

  if (regenerationMode === 'full_regeneration' && scope !== 'whole_term') {
    throw new Error('full_regeneration is only allowed for whole_term scope.');
  }

  // ── 1. Load all data ────────────────────────────────────────
  const ctx = await loadContext(termId, scope, programId, sectionId);
  await assertNotCancelled(logId);

  // ── 2. Handle mode — clear entries as needed ────────────────
  let workingEntries = [...ctx.existingEntries];

  if (regenerationMode === 'full_regeneration') {
    workingEntries = [];
    // actual DB clear happens after generation (before commit)
  } else if (regenerationMode === 'replace_section') {
    const targetIds = new Set(ctx.sections.map((s) => s.id));
    workingEntries  = workingEntries.filter((e) => !targetIds.has(e.section_id));
  }
  // generate_unscheduled: keep existing entries as-is

  // ── 3. Build set of already-scheduled subject-section pairs ─
  //       (for generate_unscheduled mode)
  const alreadyScheduled = new Set(
    workingEntries.map((e) => `${e.section_id}_${e.subject_id}`)
  );

  // ── 4. Explore multiple strategy attempts and keep the best ─
  const sectionSubjectCountMap = buildSectionSubjectCountMap(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester
  );

  const baselineConflictCount = detectAllConflicts(workingEntries).length;
  const strategySummaries = [];
  let bestAttempt = null;

  for (let index = 0; index < STRATEGY_PROFILES.length; index += 1) {
    await assertNotCancelled(logId);

    const strategy = STRATEGY_PROFILES[index];
    const strategySeed = hashText(`${termId}:${strategy.id}:${index + 1}`);

    const teachersForAttempt = orderTeachersForStrategy(
      ctx.teachers,
      strategy,
      strategySeed ^ 0x9e3779b9
    );
    const sectionsForAttempt = orderSectionsForStrategy(
      ctx.sections,
      strategy,
      sectionSubjectCountMap,
      strategySeed ^ 0x85ebca6b
    );

    const attemptBlueprints = [];
    const attemptUnscheduled = [];
    let attemptSectionsCovered = 0;

    for (const section of sectionsForAttempt) {
      await assertNotCancelled(logId);

      const programCode = section.programs?.code || '';
      const baseSubjects = getSubjectsForSection(section, ctx.subjectsByCv, ctx.termSemester);
      const subjects = orderSubjectsForStrategy(
        baseSubjects,
        strategy,
        hashText(`${strategySeed}:${section.id}:subjects`)
      );

      let sectionHasAny = false;

      for (const subject of subjects) {
        if (shouldSkipSubject(subject)) continue;

        // generate_unscheduled: skip subjects already in the schedule
        if (
          regenerationMode === 'generate_unscheduled' &&
          alreadyScheduled.has(`${section.id}_${subject.id}`)
        ) {
          continue;
        }

        const result = resolvePattern(
          subject,
          section,
          termId,
          programCode,
          teachersForAttempt,
          ctx.assignments,
          ctx.availability,
          ctx.venues,
          [...workingEntries, ...attemptBlueprints.map(toProjectedEntry)]
        );

        if (result.blueprints.length > 0) {
          attemptBlueprints.push(...result.blueprints);
          sectionHasAny = true;
        } else if (result.unassigned) {
          attemptUnscheduled.push({
            subject_id: subject.id,
            section_id: section.id,
            subject_code: subject.subject_code,
            subject_title: subject.title,
            section_code: section.section_code,
            program_code: programCode || null,
            year_level: section.year_level,
            semester: section.semester,
            reason: result.reason,
          });
        }
      }

      if (sectionHasAny) attemptSectionsCovered += 1;
    }

    const projectedEntries = [
      ...workingEntries,
      ...attemptBlueprints.map(toProjectedEntry),
    ];
    const projectedConflictCount = detectAllConflicts(projectedEntries).length;
    const projectedConflictDelta = Math.max(0, projectedConflictCount - baselineConflictCount);

    const candidateAttempt = {
      strategy_id: strategy.id,
      strategy_label: strategy.label,
      priority: index,
      blueprints: attemptBlueprints,
      unscheduled: attemptUnscheduled,
      sections_covered: attemptSectionsCovered,
      entries_created: attemptBlueprints.length,
      projected_conflicts: projectedConflictCount,
      projected_conflicts_delta: projectedConflictDelta,
    };

    strategySummaries.push({
      id: strategy.id,
      label: strategy.label,
      unscheduled_count: candidateAttempt.unscheduled.length,
      projected_conflicts: projectedConflictCount,
      projected_conflicts_delta: projectedConflictDelta,
      entries_created: candidateAttempt.entries_created,
      sections_covered: candidateAttempt.sections_covered,
    });

    if (isBetterStrategyAttempt(candidateAttempt, bestAttempt)) {
      bestAttempt = candidateAttempt;
    }

    // Early stop if a strategy reaches the ideal target.
    if (candidateAttempt.unscheduled.length === 0 && projectedConflictDelta === 0) {
      break;
    }
  }

  const selectedAttempt = bestAttempt || {
    strategy_id: STRATEGY_PROFILES[0].id,
    strategy_label: STRATEGY_PROFILES[0].label,
    priority: 0,
    blueprints: [],
    unscheduled: [],
    sections_covered: 0,
    entries_created: 0,
    projected_conflicts: baselineConflictCount,
    projected_conflicts_delta: 0,
  };

  const allBlueprints = selectedAttempt.blueprints;
  const unscheduled = selectedAttempt.unscheduled;
  const sectionsCovered = selectedAttempt.sections_covered;

  const strategyMeta = {
    enabled: true,
    attempts_considered: strategySummaries.length,
    selected: {
      id: selectedAttempt.strategy_id,
      label: selectedAttempt.strategy_label,
      unscheduled_count: unscheduled.length,
      projected_conflicts: selectedAttempt.projected_conflicts,
      projected_conflicts_delta: selectedAttempt.projected_conflicts_delta,
      entries_created: selectedAttempt.entries_created,
      sections_covered: sectionsCovered,
    },
    attempts: strategySummaries,
    zero_unassigned_zero_projected_conflicts:
      unscheduled.length === 0 && selectedAttempt.projected_conflicts_delta === 0,
  };

  await assertNotCancelled(logId);

  // ── 6. Commit entries to DB ───────────────────────────────────
  if (regenerationMode === 'full_regeneration') {
    await clearEntriesForTerm(termId);
    await clearConflictsForTerm(termId);
  } else if (regenerationMode === 'replace_section') {
    await clearEntriesForSections(termId, ctx.sections.map((s) => s.id));
    await clearConflictsForTerm(termId);
  } else {
    // generate_unscheduled: clear old conflicts, re-detect after new entries added
    await clearConflictsForTerm(termId);
  }

  const savedCount = await insertEntries(allBlueprints, termId, logId);

  // ── 7. Conflict detection — run on DB entries so IDs exist ───
  const entriesForConflict = await fetchEntriesForConflict(termId);
  const conflicts          = detectAllConflicts(entriesForConflict);
  await insertConflicts(conflicts, termId, logId);

  // ── 8. Build summary ─────────────────────────────────────────
  const durationMs         = Date.now() - startTime;
  const conflictBySeverity = buildConflictBySeverity(conflicts);
  const generationNotes    = buildGenerationNotes(unscheduled, conflicts, strategyMeta);

  return {
    entries_created    : savedCount,
    sections_covered   : sectionsCovered,
    sections_total     : ctx.sections.length,
    unscheduled_count  : unscheduled.length,
    conflicts_found    : conflicts.length,
    conflict_by_severity: conflictBySeverity,
    generation_notes   : generationNotes,
    strategy_selected  : strategyMeta.selected,
    strategy_attempts  : strategySummaries,
    duration_ms        : durationMs,
    error              : null,
  };
}
