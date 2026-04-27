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
    .in('semester', [1, 2]);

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

function getSubjectsForSection(section, subjectsByCv) {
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
    .eq('term_id', termId);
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

// ── Main generation function ──────────────────────────────────

export async function runScheduleGeneration({ logId, termId, scope, regenerationMode, programId, sectionId }) {
  const startTime = Date.now();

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

  // ── 4. Sort sections: ascending year_level ──────────────────
  const sections = [...ctx.sections].sort(
    (a, b) => Number(a.year_level) - Number(b.year_level)
  );

  const allBlueprints = [];
  const unscheduled   = [];
  let sectionsCovered = 0;

  // ── 5. Process each section ─────────────────────────────────
  for (const section of sections) {
    await assertNotCancelled(logId);

    const programCode = section.programs?.code || '';
    const subjects    = getSubjectsForSection(section, ctx.subjectsByCv);

    let sectionHasAny = false;

    for (const subject of subjects) {
      if (shouldSkipSubject(subject)) continue;

      // generate_unscheduled: skip subjects already in the schedule
      if (
        regenerationMode === 'generate_unscheduled' &&
        alreadyScheduled.has(`${section.id}_${subject.id}`)
      ) continue;

      const result = resolvePattern(
        subject, section, termId, programCode,
        ctx.teachers, ctx.assignments, ctx.availability,
        ctx.venues,
        [...workingEntries, ...allBlueprints.map(toProjectedEntry)]
      );

      if (result.blueprints.length > 0) {
        allBlueprints.push(...result.blueprints);
        sectionHasAny = true;
      } else if (result.unassigned) {
        unscheduled.push({ subject_id: subject.id, section_id: section.id, reason: result.reason });
      }
    }

    if (sectionHasAny) sectionsCovered++;
  }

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

  return {
    entries_created    : savedCount,
    sections_covered   : sectionsCovered,
    sections_total     : sections.length,
    unscheduled_count  : unscheduled.length,
    conflicts_found    : conflicts.length,
    conflict_by_severity: conflictBySeverity,
    duration_ms        : durationMs,
    error              : null,
  };
}
