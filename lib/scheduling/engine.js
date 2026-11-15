// GRADUS scheduling engine — main orchestrator

import { supabaseAdmin } from '@/lib/supabaseAdmin';
import {
  resolvePattern,
  cleanBlueprints,
  toProjectedEntry,
  getUnscheduledSlotDiagnostics,
  getSectionOccupied,
  makeBlueprint,
  getSplitLecLabHours,
  getEffectiveDeliveryPattern,
} from './patternResolver.js';
import { detectAllConflicts, detectIncrementalConflicts, buildConflictBySeverity } from './conflictChecker.js';
import {
  shouldSkipSubject,
  getValidDaysForAssignment,
  getBlockedDaysForSection,
  getAllowedDaysForSection,
  isDayAllowedForSection,
  getComputerLabs,
  getBSHMLabVenues,
  getOverlappingTeacherBreak,
} from './restrictions.js';
import { isCancelled } from './generationCancellation.js';
import { isTimeOverlap, findFreeSlots, timeToMinutes, SCHEDULE_END, SCHEDULE_START, violatesEarlyDayCutoff } from './timeSlotUtils.js';
import { checkTeacherEligibility, getTeacherOccupiedSlots } from './loadBalancer.js';
import { getVenueRequirements, isVenueFree, findAvailableVenue } from './venueMapper.js';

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
    .select('id, semester, is_summer')
    .eq('id', termId)
    .in('semester', [1, 2])
    .maybeSingle();

  if (termError) throw termError;
  if (!termMeta) throw new Error('Active term not found or semester is invalid.');

  // Sections
  let sectionsQuery = supabaseAdmin
    .from('sections')
    .select(`
      id, section_code, year_level, semester, blocked_days,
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

  const cvIds = [...new Set(sections.map((s) => s.curriculum_version_id).filter(Boolean))];

  const [
    subjectsRes,
    teachersRes,
    assignmentsRes,
    availabilityRes,
    venuesRes,
    venueRestrictionsRes,
    existingRes,
    summerOfferingsRes,
  ] = await Promise.all([
    // Subjects grouped by curriculum_version_id
    cvIds.length > 0
      ? supabaseAdmin.from('subjects').select('*').in('curriculum_version_id', cvIds)
      : Promise.resolve({ data: [], error: null }),

    // Teachers (active)
    supabaseAdmin
      .from('teachers')
      .select('id, first_name, middle_name, last_name, employment_type, max_load_units, max_teaching_days, early_day_cutoff_enabled, break_override_enabled, is_active')
      .eq('is_active', true),

    // Teacher-subject assignments for this term
    supabaseAdmin
      .from('teacher_subject_assignments')
      .select('teacher_id, subject_id, term_id, max_sections, preferred_venue_id')
      .eq('term_id', termId),

    // Teacher availability for this term, with each day's break windows
    // embedded via FK (teacher_availability_breaks.availability_id ->
    // teacher_availability.id). Safe as a direct nested embed, unlike
    // venue_program_restrictions below, because this query is already
    // scoped by .eq('term_id', termId) at the top level.
    supabaseAdmin
      .from('teacher_availability')
      .select('id, teacher_id, day_of_week, start_time, end_time, teacher_availability_breaks(start_time, end_time)')
      .eq('term_id', termId),

    // All active venues
    supabaseAdmin
      .from('venues')
      .select('id, name, venue_type, venue_subtype, is_active, lecture_fallback_enabled')
      .eq('is_active', true),

    // Program restrictions for this term only — venue_program_restrictions is
    // scoped per term (each semester keeps its own independent "Allowed
    // Programs" config), so this can't be a nested select off venues above:
    // a nested select has no per-row term filter of its own and would either
    // pull every term's rows together or (with !inner) silently drop venues
    // that have no rows for THIS term. Fetched separately and merged below.
    supabaseAdmin
      .from('venue_program_restrictions')
      .select('venue_id, program_id, is_allowed, restriction_type')
      .eq('term_id', termId),

    // Existing schedule entries for this term (campus-wide for conflict-aware scoped generation)
    supabaseAdmin
      .from('schedule_entries')
      .select(`
        id, subject_id, section_id, teacher_id, venue_id,
        day:day_of_week, start_time, end_time,
        session_part:session_type,
        status:schedule_status,
        subject:subject_id ( id, subject_type, required_venue_type, required_venue_subtype, credit_units ),
        section:section_id ( id, section_code, year_level, blocked_days, programs:program_id ( code ) ),
        venue:venue_id ( id, name, venue_type, venue_subtype, lecture_fallback_enabled ),
        teacher:teacher_id ( id, first_name, last_name, max_teaching_days )
      `)
      .eq('term_id', termId),

    // Summer sections' manually-assigned subject+teacher roster (see
    // SectionSubjectPicker.jsx) — only fetched for a Summer term, so normal
    // semester runs pay zero extra cost for this.
    termMeta.is_summer
      ? supabaseAdmin
          .from('section_subject_offerings')
          .select('section_id, subject_id, subjects:subject_id(*)')
          .eq('term_id', termId)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (subjectsRes.error)    throw subjectsRes.error;
  if (teachersRes.error)    throw teachersRes.error;
  if (assignmentsRes.error) throw assignmentsRes.error;
  if (availabilityRes.error) throw availabilityRes.error;
  if (venuesRes.error)      throw venuesRes.error;
  if (venueRestrictionsRes.error) throw venueRestrictionsRes.error;
  if (existingRes.error)    throw existingRes.error;
  if (summerOfferingsRes.error) throw summerOfferingsRes.error;

  // Group Summer sections' manual roster by section_id, each subject's full
  // row embedded (same shape the curriculum-join subjectsByCv already
  // provides), sorted desc by credit_units to match getSubjectsForSection's
  // existing convention for the normal curriculum-join path.
  const summerOfferingsBySection = new Map();
  for (const row of (summerOfferingsRes.data || [])) {
    if (!row.subjects) continue; // subject_id FK target was deleted/inactive
    if (!summerOfferingsBySection.has(row.section_id)) summerOfferingsBySection.set(row.section_id, []);
    summerOfferingsBySection.get(row.section_id).push(row.subjects);
  }
  for (const subjs of summerOfferingsBySection.values()) {
    subjs.sort((a, b) => Number(b.credit_units) - Number(a.credit_units));
  }

  // Group subjects by curriculum_version_id
  const subjectsByCv = {};
  for (const subj of (subjectsRes.data || [])) {
    const cvId = subj.curriculum_version_id;
    if (!subjectsByCv[cvId]) subjectsByCv[cvId] = [];
    subjectsByCv[cvId].push(subj);
  }

  // Re-attach this term's program restrictions onto each venue, matching the
  // shape every consumer (venueMapper.js etc.) already expects from the old
  // nested-select form.
  const restrictionsByVenue = new Map();
  for (const r of (venueRestrictionsRes.data || [])) {
    if (!restrictionsByVenue.has(r.venue_id)) restrictionsByVenue.set(r.venue_id, []);
    restrictionsByVenue.get(r.venue_id).push({
      program_id: r.program_id,
      is_allowed: r.is_allowed,
      restriction_type: r.restriction_type,
    });
  }
  // A venue that any teacher_subject_assignment names as its preferred_venue_id
  // is "spoken for". Flagging it here lets venueMapper.js sort it to the BACK of
  // every candidate pool for sessions that DON'T prefer it (see reservedLast),
  // so ordinary subjects stop consuming a room an admin explicitly reserved
  // before the preferring subject's own sessions get a chance at it. Carried on
  // the venue object rather than threaded through findAvailableVenue's already
  // long parameter list — same trick venue_program_restrictions uses above, and
  // it keeps all 9 findAvailableVenue* call sites untouched.
  // Ordering-only: a reserved room is still taken when nothing else is free, so
  // this cannot make a session unplaceable. Config-driven — which venues are
  // reserved comes entirely from preferred_venue_id, nothing is named here.
  const reservedVenueIds = new Set(
    (assignmentsRes.data || []).map((a) => a.preferred_venue_id).filter(Boolean)
  );
  const venues = (venuesRes.data || []).map((v) => ({
    ...v,
    venue_program_restrictions: restrictionsByVenue.get(v.id) ?? [],
    is_reserved_by_preference: reservedVenueIds.has(v.id),
  }));

  // Rename the embed's raw relation key to `breaks` so restrictions.js's
  // isWithinTeacherAvailability doesn't need to know the Supabase embed shape.
  const availability = (availabilityRes.data || []).map((row) => ({
    ...row,
    breaks: row.teacher_availability_breaks ?? [],
  }));

  // Attach each teacher's own availability (with nested breaks) directly onto
  // their teacher object. Blueprint/projected entries carry a reference to this
  // same object as _teacher/teacher (see makeBlueprint in patternResolver.js),
  // which is how checkTeacherMaxDaysViolations already reads max_teaching_days
  // in conflictChecker.js with zero parameter-threading — this gives
  // checkTeacherBreakViolations the same free ride.
  const availabilityByTeacher = new Map();
  for (const row of availability) {
    if (!availabilityByTeacher.has(row.teacher_id)) availabilityByTeacher.set(row.teacher_id, []);
    availabilityByTeacher.get(row.teacher_id).push(row);
  }
  const teachers = (teachersRes.data || []).map((t) => ({
    ...t,
    availability: availabilityByTeacher.get(t.id) ?? [],
  }));

  // existingEntries' nested teacher objects come from a separate join (not
  // shared references with `teachers` above), same situation max_teaching_days
  // is already in via that join's own `max_teaching_days` column — enrich them
  // the same way so mid-run conflict gates (not just the final post-commit
  // check) can also see break violations on already-committed entries.
  for (const e of (existingRes.data || [])) {
    if (e.teacher) e.teacher.availability = availabilityByTeacher.get(e.teacher.id) ?? [];
  }

  // Carried directly on each section object (same trick as
  // is_reserved_by_preference on venues above) rather than threaded through
  // getSubjectsForSection's parameter list — that function has ~24 call
  // sites, all of which already resolve back to this same sections array, so
  // this reaches every one of them for free.
  const enrichedSections = sections.map((s) => ({
    ...s,
    is_summer: termMeta.is_summer,
    summerOfferings: summerOfferingsBySection.get(s.id) ?? [],
  }));

  return {
    termSemester: termMeta.semester,
    isSummer    : termMeta.is_summer,
    sections    : enrichedSections,
    subjectsByCv,
    teachers,
    assignments : assignmentsRes.data || [],
    availability,
    venues,
    existingEntries: existingRes.data || [],
  };
}

// ── Subjects for a section, sorted desc by credit_units ───────

function getSubjectsForSection(section, subjectsByCv, termSemester) {
  // Summer sections skip the curriculum join entirely — their subjects are
  // manually picked per section (SectionSubjectPicker.jsx, saved into
  // section_subject_offerings), since backlog/retake subjects span multiple
  // year levels and can't be expressed as one curriculum_version_id +
  // year_level + semester triple. Already sorted desc by credit_units by
  // loadContext, matching this function's own convention below.
  if (section.is_summer) return section.summerOfferings ?? [];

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

function normalizeSectionDayCapRules(rawRules = []) {
  if (!Array.isArray(rawRules) || rawRules.length === 0) return [];

  const byProgramYear = new Map();

  for (const rule of rawRules) {
    const programId = rule?.program_id || rule?.programId;
    const yearLevel = Number(rule?.year_level ?? rule?.yearLevel);
    const rawMaxDays = Number(rule?.max_days_per_week ?? rule?.maxDaysPerWeek);

    if (!programId) continue;
    if (!Number.isFinite(yearLevel) || yearLevel < 1 || yearLevel > 4) continue;
    if (!Number.isFinite(rawMaxDays)) continue;

    const maxDaysPerWeek = Math.max(1, Math.min(6, Math.trunc(rawMaxDays)));
    const key = `${programId}|${yearLevel}`;

    byProgramYear.set(key, {
      program_id: programId,
      year_level: yearLevel,
      max_days_per_week: maxDaysPerWeek,
    });
  }

  return [...byProgramYear.values()];
}

function buildSectionDayCapByProgramYear(sectionDayCapRules = []) {
  const byProgramYear = new Map();

  for (const rule of sectionDayCapRules) {
    byProgramYear.set(
      `${rule.program_id}|${Number(rule.year_level)}`,
      Number(rule.max_days_per_week)
    );
  }

  return byProgramYear;
}

function applySectionDayCapsToSections(sections = [], sectionDayCapByProgramYear = new Map()) {
  return (sections || []).map((section) => {
    const key = `${section.program_id}|${Number(section.year_level)}`;
    const rawCap = Number(sectionDayCapByProgramYear.get(key));
    const maxClassDaysPerWeek = Number.isFinite(rawCap)
      ? Math.max(1, Math.min(6, Math.trunc(rawCap)))
      : null;

    return {
      ...section,
      max_class_days_per_week: maxClassDaysPerWeek,
    };
  });
}

function getEffectiveSectionDayCap(section) {
  const rawCap = Number(section?.max_class_days_per_week);
  const normalizedCap = Number.isFinite(rawCap)
    ? Math.max(1, Math.min(6, Math.trunc(rawCap)))
    : 6;

  const openDays = 6 - getBlockedDaysForSection(section).size;
  return Math.min(normalizedCap, openDays);
}

function getExplicitSectionDayCap(section) {
  const rawCap = Number(section?.max_class_days_per_week);
  if (!Number.isFinite(rawCap)) return null;
  return Math.max(1, Math.min(6, Math.trunc(rawCap)));
}

const STRATEGY_PRESETS = {
  year_desc_constraints: {
    label: 'Year 4 -> 1 (Constrained)',
    sectionSort: 'year_desc_constraints',
    subjectOrder: 'normal',
  },
  constraints_only: {
    label: 'Most Constrained First',
    sectionSort: 'constraints_only',
    subjectOrder: 'normal',
  },
  constraints_reverse_subjects: {
    label: 'Most Constrained First (Reverse Subjects)',
    sectionSort: 'constraints_only',
    subjectOrder: 'reverse',
  },
  year_asc_constraints: {
    label: 'Year 1 -> 4 (Constrained)',
    sectionSort: 'year_asc_constraints',
    subjectOrder: 'normal',
  },
  year_asc_reverse_subjects: {
    label: 'Year 1 -> 4 (Reverse Subjects)',
    sectionSort: 'year_asc_constraints',
    subjectOrder: 'reverse',
  },
  year_desc_reverse_subjects: {
    label: 'Year 4 -> 1 (Reverse Subjects)',
    sectionSort: 'year_desc_constraints',
    subjectOrder: 'reverse',
  },
  venue_pressure_constraints: {
    label: 'Venue Pressure First',
    sectionSort: 'venue_pressure_constraints',
    subjectOrder: 'normal',
  },
  day_cap_tightest_first: {
    label: 'Day Cap Tightest First',
    sectionSort: 'day_cap_tightest_first',
    subjectOrder: 'normal',
  },
  session_density_first: {
    label: 'Session Density First (1.5h + Gap Smoothing)',
    sectionSort: 'session_density_first',
    subjectOrder: 'normal',
  },
  bottleneck_rescue: {
    label: 'Bottleneck Rescue (Long Block + Split)',
    sectionSort: 'bottleneck_rescue',
    subjectOrder: 'normal',
  },
  scarcity_driven: {
    label: 'Teacher Scarcity First',
    sectionSort: 'scarcity_driven',
    subjectOrder: 'scarcity_first',
  },
  multi_signal: {
    label: 'Multi-Signal Composite',
    sectionSort: 'multi_signal',
    subjectOrder: 'normal',
  },
  long_block_priority: {
    label: 'Long Block Priority (Combined > Split > Single > Flexible > Split Lec)',
    sectionSort: 'scarcity_driven',
    subjectOrder: 'priority_blocks',
  },
  long_block_rescue: {
    label: 'Long Block Rescue (Bottleneck + Priority Blocks)',
    sectionSort: 'bottleneck_rescue',
    subjectOrder: 'priority_blocks',
  },
  flex_rescue: {
    label: 'Flex Rescue (Strict)',
    sectionSort: 'bottleneck_rescue',
    subjectOrder: 'priority_blocks',
  },
  venue_pressure_blocks: {
    label: 'Venue Pressure + Priority Blocks',
    sectionSort: 'venue_pressure_constraints',
    subjectOrder: 'priority_blocks',
  },
  day_cap_blocks: {
    label: 'Day Cap + Priority Blocks',
    sectionSort: 'day_cap_tightest_first',
    subjectOrder: 'priority_blocks',
  },
};

const AUTO_BEST_STRATEGIES = [
  'scarcity_driven',
  'bottleneck_rescue',
  'day_cap_tightest_first',
  'day_cap_blocks',
  'multi_signal',
  'session_density_first',
  'year_desc_constraints',
  'venue_pressure_constraints',
  'constraints_only',
  'constraints_reverse_subjects',
  'year_desc_reverse_subjects',
  'year_asc_constraints',
  'year_asc_reverse_subjects',
];

const AUTO_BEST_MAX_STRATEGIES = 6;

const ACCURACY_STRATEGIES = [
  ...AUTO_BEST_STRATEGIES,
  'long_block_priority',
  'long_block_rescue',
  'venue_pressure_blocks',
];

const ACCURACY_MAX_STRATEGIES = ACCURACY_STRATEGIES.length;

// Safety valves for the full-term neighbor rescue pass (see runFullTermNeighborRescue).
// This runs automatically on every full regeneration that still has unscheduled subjects,
// unlike the replace_section neighbor-rebalance it's modeled on (which an admin triggers
// deliberately and can afford to run wide/slow). Each attempt rebuilds score context and
// re-resolves patterns across target+neighbor sections, so cost scales fast with both
// dimensions below — kept deliberately tight so a run that finds nothing stays a small
// fraction of total generation time rather than doubling it.
// Beyond MAX_TARGET_SECTIONS distinct stuck sections, bundling them all plus neighbors
// stops being "targeted" and starts looking like another whole-term reshuffle — skip
// rather than balloon runtime.
const FULL_TERM_NEIGHBOR_RESCUE_MAX_TARGET_SECTIONS = 20;
// Briefly trimmed to 10 (2026-11-06) when the Vercel ceiling was believed to
// be ~100s — restored to 16 the same day once Fluid Compute was confirmed
// active (real ceiling 300s), removing the reason for the cut. A past real
// run once needed close to the full 16-attempt budget to reach 0
// unscheduled, so starving this tier trades away genuine correctness margin
// — not worth it now that there's no longer a tight ceiling to protect.
const FULL_TERM_NEIGHBOR_RESCUE_MAX_ATTEMPTS = 16;
const FULL_TERM_NEIGHBOR_RESCUE_MAX_NEIGHBOR_SECTIONS = 5;
const FULL_TERM_NEIGHBOR_RESCUE_MAX_CANDIDATE_SETS = 8;
const FULL_TERM_NEIGHBOR_RESCUE_MAX_NEIGHBOR_SIZE = 3;
// A teacher near/at max_teaching_days who already teaches several other sections tends
// to score identically across all of them in selectNeighborSectionIdsForRebalance (same
// +4 "shares a qualified teacher" bonus each), so the tie-break-and-budget-limited
// sampling in buildNeighborCandidateSets can silently never construct a set covering
// that teacher's later-ranked sections — the fix for "one maxed-out teacher blocks an
// otherwise-open day" almost always requires reshuffling ALL of that teacher's own
// sections at once, not a small sampled subset of them. See buildTeacherCoverageCandidateSets.
const NEIGHBOR_RESCUE_TEACHER_COVERAGE_MAX_SIZE = 6;

const PATTERN_RESOLVER_OPTIONS = Object.freeze({
  preferNonConsecutiveSubjectDays: true,
  reduceLongVacantGaps: true,
  longVacantGapMode: 'balanced',
  longVacantThresholdMinutes: 180,
  enforceMaxVacantGap: true,
  maxVacantGapMinutes: 180,
  enforceExactClassDaysPerWeek: true,
  enforceExactTeacherDaysPerWeek: true,
  preferEarlySlotsForSingleDayPartTime: true,
  avoidSingleSubjectOnePointFiveHourDay: false,
  onePointFivePackingMode: 'strong',
  maxSubjectsPerDay: 5,
  enforceMaxSubjectsPerDay: true,
  ignoreMaxLoad: true,
  forceLectureOnlyFlexible: false,
});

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

function compareByVariationKey(leftId, rightId, seedBase, keyPrefix = 'variation') {
  if (!seedBase) return 0;

  const leftScore = hashText(`${seedBase}|${keyPrefix}|${leftId}`);
  const rightScore = hashText(`${seedBase}|${keyPrefix}|${rightId}`);

  if (leftScore === rightScore) {
    return String(leftId || '').localeCompare(String(rightId || ''));
  }

  return leftScore - rightScore;
}

function normalizeVariationIteration(rawValue) {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.floor(parsed);
}

function getVariationSeedBase({ termId, scope, regenerationMode, variationIteration }) {
  const iteration = normalizeVariationIteration(variationIteration);
  if (!iteration) return '';
  if (scope !== 'whole_term' || regenerationMode !== 'full_regeneration') return '';
  return `${termId}|variation|${iteration}`;
}

function applyStrategyOrderVariation(strategies = [], seedBase = '') {
  if (!seedBase || !Array.isArray(strategies) || strategies.length <= 1) {
    return [...(strategies || [])];
  }

  return [...strategies].sort((left, right) =>
    compareByVariationKey(left, right, seedBase, 'strategy_order')
  );
}

function compareSectionCode(sectionA, sectionB) {
  const a = String(sectionA?.section_code || '');
  const b = String(sectionB?.section_code || '');
  return a.localeCompare(b);
}

function normalizeDeliveryPatternForScoring(subject = {}) {
  const subjectType = normalizeText(subject.subject_type);
  const deliveryPattern = normalizeText(subject.delivery_pattern);

  if (subjectType === 'lecture_lab') {
    if (deliveryPattern === 'combined_lec_lab') return 'combined_lec_lab';
    return 'split_lec_lab';
  }

  if (subjectType === 'lecture_only') {
    if (deliveryPattern === 'split_lecture_only') return 'split_lecture_only';
    if (deliveryPattern === 'single_day') return 'single_day';
    return 'flexible';
  }

  return deliveryPattern || 'single_day';
}

function getPatternPriorityRank(subject = {}) {
  const pattern = normalizeDeliveryPatternForScoring(subject);
  const ranks = {
    combined_lec_lab: 0,
    split_lec_lab: 1,
    single_day: 2,
    flexible: 3,
    split_lecture_only: 4,
  };

  return Number.isFinite(ranks[pattern]) ? ranks[pattern] : 5;
}

function getSubjectDifficulty(subject) {
  const credit = Number(subject?.credit_units || 0);
  const subjectType = normalizeText(subject?.subject_type);
  const pattern = normalizeDeliveryPatternForScoring(subject);

  // Priority order: combined > split lec/lab > single-day lecture > flexible > split lecture-only.
  const patternPriority = {
    combined_lec_lab : 120,
    split_lec_lab    : 100,
    single_day       : 80,
    flexible         : 60,
    split_lecture_only: 40,
  };

  let score = credit * 10;
  if (patternPriority[pattern]) score += patternPriority[pattern];
  if (subjectType === 'lecture_lab') score += 20;
  if (subjectType === 'ojt') score += 110;   // long blocks + multi-day slots
  if (subjectType === 'pe') score += 20;

  return score;
}

function buildSubjectDifficultyBoostMap({
  subjects,
  section,
  teachers,
  assignments,
  availability,
}) {
  const boosts = new Map();
  if (!section?.id || !Array.isArray(subjects) || subjects.length === 0) return boosts;

  const activeTeacherIds = new Set(
    (teachers || [])
      .filter((teacher) => teacher && teacher.is_active !== false)
      .map((teacher) => teacher.id)
  );
  if (activeTeacherIds.size === 0) return boosts;

  const assignmentsBySubject = new Map();
  for (const assignment of assignments || []) {
    const subjectId = assignment?.subject_id;
    const teacherId = assignment?.teacher_id;
    if (!subjectId || !teacherId) continue;

    if (!assignmentsBySubject.has(subjectId)) {
      assignmentsBySubject.set(subjectId, new Set());
    }
    assignmentsBySubject.get(subjectId).add(teacherId);
  }

  for (const subject of subjects) {
    const subjectId = subject?.id;
    if (!subjectId) continue;

    const qualifiedIds = assignmentsBySubject.get(subjectId);
    if (!qualifiedIds || qualifiedIds.size === 0) continue;

    const qualifiedActive = [...qualifiedIds].filter((id) => activeTeacherIds.has(id));
    if (qualifiedActive.length === 0) continue;

    let minAvailableDays = null;
    for (const teacherId of qualifiedActive) {
      const validDays = getValidDaysForAssignment(teacherId, section, availability);
      const dayCount = Array.isArray(validDays) ? validDays.length : 0;
      if (minAvailableDays === null || dayCount < minAvailableDays) {
        minAvailableDays = dayCount;
      }
    }

    let boost = 0;
    if (qualifiedActive.length === 1) boost += 35;
    if (minAvailableDays !== null) {
      if (minAvailableDays <= 1) boost += 70;
      else if (minAvailableDays === 2) boost += 40;
      else if (minAvailableDays === 3) boost += 20;
      else if (minAvailableDays === 4) boost += 10;
    }

    if (boost > 0) boosts.set(subjectId, boost);
  }

  return boosts;
}

function buildSubjectAvailabilityPriorityMap({
  subjects,
  section,
  teachers,
  assignments,
  availability,
}) {
  const priorities = new Map();
  if (!section?.id || !Array.isArray(subjects) || subjects.length === 0) return priorities;

  const activeTeacherIds = new Set(
    (teachers || [])
      .filter((teacher) => teacher && teacher.is_active !== false)
      .map((teacher) => teacher.id)
  );
  if (activeTeacherIds.size === 0) return priorities;

  const assignmentsBySubject = new Map();
  for (const assignment of assignments || []) {
    const subjectId = assignment?.subject_id;
    const teacherId = assignment?.teacher_id;
    if (!subjectId || !teacherId) continue;

    if (!assignmentsBySubject.has(subjectId)) {
      assignmentsBySubject.set(subjectId, new Set());
    }
    assignmentsBySubject.get(subjectId).add(teacherId);
  }

  for (const subject of subjects) {
    const subjectId = subject?.id;
    if (!subjectId) continue;

    const qualifiedIds = assignmentsBySubject.get(subjectId);
    if (!qualifiedIds || qualifiedIds.size === 0) continue;

    const qualifiedActive = [...qualifiedIds].filter((id) => activeTeacherIds.has(id));
    if (qualifiedActive.length === 0) continue;

    let minAvailableDays = null;
    for (const teacherId of qualifiedActive) {
      const validDays = getValidDaysForAssignment(teacherId, section, availability);
      const dayCount = Array.isArray(validDays) ? validDays.length : 0;
      if (minAvailableDays === null || dayCount < minAvailableDays) {
        minAvailableDays = dayCount;
      }
    }

    if (minAvailableDays !== null && minAvailableDays <= 1) {
      priorities.set(subjectId, 0);
    }
  }

  return priorities;
}

function buildSectionBoostsCache(sections, subjectsByCv, termSemester, teachers, assignments, availability) {
  const cache = new Map();
  for (const section of sections || []) {
    const subjects = getSubjectsForSection(section, subjectsByCv, termSemester);
    cache.set(section.id, {
      difficultyBoosts: buildSubjectDifficultyBoostMap({ subjects, section, teachers, assignments, availability }),
      availabilityPriority: buildSubjectAvailabilityPriorityMap({ subjects, section, teachers, assignments, availability }),
    });
  }
  return cache;
}

// ── Static scheduling index ────────────────────────────────────
// Built once per generation run from static availability + assignment rows.
// Enables O(1) lookups in restrictions.js and loadBalancer.js.

function buildStaticSchedulingIndexes(availability, assignments) {
  const availabilityByTeacher = new Map();
  for (const row of availability || []) {
    if (!row?.teacher_id) continue;
    if (!availabilityByTeacher.has(row.teacher_id)) availabilityByTeacher.set(row.teacher_id, []);
    availabilityByTeacher.get(row.teacher_id).push(row);
  }

  const qualifiedBySubject = new Map();
  const assignmentSet = new Set();
  // teacherId|subjectId -> full assignment row, for reading max_sections /
  // preferred_venue_id without re-scanning the flat assignments array.
  const assignmentByTeacherSubject = new Map();
  for (const a of assignments || []) {
    if (!a?.teacher_id || !a?.subject_id) continue;
    if (!qualifiedBySubject.has(a.subject_id)) qualifiedBySubject.set(a.subject_id, []);
    qualifiedBySubject.get(a.subject_id).push(a.teacher_id);
    assignmentSet.add(`${a.teacher_id}|${a.subject_id}`);
    assignmentByTeacherSubject.set(`${a.teacher_id}|${a.subject_id}`, a);
  }

  return { availabilityByTeacher, qualifiedBySubject, assignmentSet, assignmentByTeacherSubject };
}

// ── Running entry index ────────────────────────────────────────
// Incrementally maintained as blueprints are committed each section loop.
// Enables O(1) teacher-overlap, section-occupied, and load lookups.

function buildRunningEntryIndex(entries) {
  const byTeacherDay = new Map(); // `${teacherId}|${day}` → [{start_time,end_time}]
  const teacherDays  = new Map(); // teacherId → Set<day>
  const teacherLoad  = new Map(); // teacherId → {units,counted:Set<sectionId_subjectId>}
  const bySection    = new Map(); // sectionId → [entry]
  const bySectionDay = new Map(); // `${sectionId}|${day}` → [{start_time,end_time}]
  const byDay        = new Map(); // day → total entry count (all sections)
  const byVenueDay   = new Map(); // `${venueId}|${day}` → [{start_time,end_time}]
  const teacherSubjectSections = new Map(); // `${teacherId}|${subjectId}` → Set<sectionId>

  for (const entry of entries || []) {
    addEntryToRunningIndex({ byTeacherDay, teacherDays, teacherLoad, bySection, bySectionDay, byDay, byVenueDay, teacherSubjectSections }, entry);
  }

  return { byTeacherDay, teacherDays, teacherLoad, bySection, bySectionDay, byDay, byVenueDay, teacherSubjectSections };
}

function addEntryToRunningIndex(idx, entry) {
  if (!entry) return;
  const teacherId = entry.teacher_id;
  const sectionId = entry.section_id;
  const subjectId = entry.subject_id || null;
  const day       = Number(entry.day ?? entry.day_of_week);
  if (!Number.isFinite(day)) return;

  const slot = { start_time: entry.start_time, end_time: entry.end_time };

  if (teacherId) {
    const tdKey = `${teacherId}|${day}`;
    if (!idx.byTeacherDay.has(tdKey)) idx.byTeacherDay.set(tdKey, []);
    idx.byTeacherDay.get(tdKey).push(slot);

    if (!idx.teacherDays.has(teacherId)) idx.teacherDays.set(teacherId, new Set());
    idx.teacherDays.get(teacherId).add(day);

    if (sectionId && subjectId) {
      if (!idx.teacherLoad.has(teacherId)) idx.teacherLoad.set(teacherId, { units: 0, counted: new Set() });
      const loadData = idx.teacherLoad.get(teacherId);
      const key = `${sectionId}_${subjectId}`;
      if (!loadData.counted.has(key)) {
        loadData.counted.add(key);
        const units = Number(entry.subject?.credit_units || entry._subject?.credit_units || 0);
        loadData.units += units;
      }

      if (idx.teacherSubjectSections) {
        const tsKey = `${teacherId}|${subjectId}`;
        if (!idx.teacherSubjectSections.has(tsKey)) idx.teacherSubjectSections.set(tsKey, new Set());
        idx.teacherSubjectSections.get(tsKey).add(sectionId);
      }
    }
  }

  if (sectionId) {
    if (!idx.bySection.has(sectionId)) idx.bySection.set(sectionId, []);
    idx.bySection.get(sectionId).push(entry);

    const sdKey = `${sectionId}|${day}`;
    if (!idx.bySectionDay.has(sdKey)) idx.bySectionDay.set(sdKey, []);
    idx.bySectionDay.get(sdKey).push(slot);
  }

  if (idx.byDay) idx.byDay.set(day, (idx.byDay.get(day) || 0) + 1);

  const venueId = entry.venue_id;
  if (venueId && idx.byVenueDay) {
    const vdKey = `${venueId}|${day}`;
    if (!idx.byVenueDay.has(vdKey)) idx.byVenueDay.set(vdKey, []);
    idx.byVenueDay.get(vdKey).push(slot);
  }
}

// Rescue tiers call the pattern resolver directly (not through
// runStrategyAttempt, which builds and incrementally maintains its own
// combinedIdx) — without this, they'd pass bare staticIdx, which lacks
// byTeacherDay/bySection/byVenueDay/etc, forcing every occupancy check
// inside the resolver to fall back to an O(n) scan of the projected-entries
// array instead of an O(1) map lookup. Rebuilding fresh here (rather than
// incrementally patching staticIdx across evictions) is deliberate: these
// tiers evict blueprints as part of their own loops, there's no
// remove-from-index counterpart to addEntryToRunningIndex, and the final
// commit in every tier is already independently gated by detectAllConflicts
// on the raw entries array — so a rebuild-fresh index can only ever cause a
// missed opportunity, never a wrong accepted result.
function combineIdx(staticIdx, projectedEntries) {
  const runIdx = buildRunningEntryIndex(projectedEntries);
  return staticIdx ? { ...staticIdx, ...runIdx } : runIdx;
}

function buildQualifiedTeacherCountMap(assignments = []) {

  const map = new Map();

  for (const assignment of assignments) {
    const subjectId = assignment?.subject_id;
    if (!subjectId) continue;

    map.set(subjectId, (map.get(subjectId) || 0) + 1);
  }

  return map;
}

function buildSectionConstraintScores(sections, subjectsByCv, termSemester, assignments) {
  const scores = new Map();
  const qualifiedCountBySubject = buildQualifiedTeacherCountMap(assignments);

  for (const section of sections) {
    const sectionSubjects = getSubjectsForSection(section, subjectsByCv, termSemester)
      .filter((subject) => !shouldSkipSubject(subject));

    const sectionScore = sectionSubjects.reduce((total, subject) => {
      const pattern = normalizeDeliveryPatternForScoring(subject);
      const subjectType = normalizeText(subject.subject_type);
      const qualifiedCount = qualifiedCountBySubject.get(subject.id) || 0;

      let score = 0;
      if (pattern === 'combined_lec_lab') score += 12;
      if (pattern === 'split_lec_lab') score += 10;
      if (pattern === 'split_lecture_only') score += 6;
      if (pattern === 'single_day') score += 6;
      if (pattern === 'flexible') score += 4;
      if (subjectType === 'lecture_lab') score += 4;

      if (qualifiedCount <= 1) score += 10;
      else if (qualifiedCount === 2) score += 6;
      else if (qualifiedCount === 3) score += 3;

      return total + score;
    }, 0);

    scores.set(section.id, sectionScore);
  }

  return scores;
}

function buildSectionVenuePressureScores(sections, subjectsByCv, termSemester) {
  const scores = new Map();

  for (const section of sections) {
    const sectionSubjects = getSubjectsForSection(section, subjectsByCv, termSemester)
      .filter((subject) => !shouldSkipSubject(subject));

    const pressure = sectionSubjects.reduce((total, subject) => {
      const pattern = normalizeDeliveryPatternForScoring(subject);
      const requiredVenueType = normalizeText(subject.required_venue_type);
      const hasSpecializedVenueType = requiredVenueType && requiredVenueType !== 'classroom';
      const hasVenueSubtype = Boolean(subject.required_venue_subtype);
      const creditUnits = Number(subject.credit_units || 0);
      const subjectType = normalizeText(subject.subject_type);

      let score = 0;
      if (pattern === 'combined_lec_lab') score += 16;
      if (pattern === 'split_lec_lab') score += 14;
      if (subjectType === 'lecture_lab') score += 8;
      if (subjectType === 'ojt') score += 12;
      if (hasSpecializedVenueType) score += 8;
      if (hasVenueSubtype) score += 3;
      if (creditUnits >= 4) score += 4;

      return total + score;
    }, 0);

    scores.set(section.id, pressure);
  }

  return scores;
}

function buildSectionBottleneckScores(
  sections,
  subjectsByCv,
  termSemester,
  assignments,
  teachers,
  availability
) {
  const scores = new Map();
  const qualifiedCountBySubject = buildQualifiedTeacherCountMap(assignments);
  const activeTeacherIds = new Set(
    (teachers || [])
      .filter((teacher) => teacher && teacher.is_active !== false)
      .map((teacher) => teacher.id)
  );
  const assignmentsBySubject = new Map();
  for (const assignment of assignments || []) {
    const subjectId = assignment?.subject_id;
    const teacherId = assignment?.teacher_id;
    if (!subjectId || !teacherId) continue;

    if (!assignmentsBySubject.has(subjectId)) {
      assignmentsBySubject.set(subjectId, new Set());
    }
    assignmentsBySubject.get(subjectId).add(teacherId);
  }

  for (const section of sections) {
    const sectionSubjects = getSubjectsForSection(section, subjectsByCv, termSemester)
      .filter((subject) => !shouldSkipSubject(subject));

    const sectionScore = sectionSubjects.reduce((total, subject) => {
      const pattern = normalizeDeliveryPatternForScoring(subject);
      const requiredVenueType = normalizeText(subject.required_venue_type);
      const hasSpecializedVenueType = requiredVenueType && requiredVenueType !== 'classroom';
      const hasVenueSubtype = Boolean(subject.required_venue_subtype);
      const creditUnits = Number(subject.credit_units || 0);
      const subjectType = normalizeText(subject.subject_type);
      const qualifiedCount = qualifiedCountBySubject.get(subject.id) || 0;

      let score = 0;

      if (pattern === 'combined_lec_lab') score += 30;
      else if (pattern === 'split_lec_lab') score += 24;
      else if (pattern === 'split_lecture_only') score += 10;
      else if (pattern === 'flexible') score += 6;

      if (subjectType === 'ojt') score += 32;

      if (creditUnits >= 5) score += 10;
      else if (creditUnits >= 4) score += 5;

      if (qualifiedCount <= 1) score += 18;
      else if (qualifiedCount === 2) score += 11;
      else if (qualifiedCount === 3) score += 5;

      const qualifiedIds = assignmentsBySubject.get(subject.id);
      if (qualifiedIds && qualifiedIds.size > 0 && activeTeacherIds.size > 0) {
        const qualifiedActive = [...qualifiedIds].filter((id) => activeTeacherIds.has(id));
        if (qualifiedActive.length > 0) {
          let minAvailableDays = null;
          for (const teacherId of qualifiedActive) {
            const validDays = getValidDaysForAssignment(teacherId, section, availability);
            const dayCount = Array.isArray(validDays) ? validDays.length : 0;
            if (minAvailableDays === null || dayCount < minAvailableDays) {
              minAvailableDays = dayCount;
            }
          }

          if (minAvailableDays !== null) {
            if (minAvailableDays <= 1) score += 26;
            else if (minAvailableDays === 2) score += 14;
            else if (minAvailableDays === 3) score += 8;
            else if (minAvailableDays === 4) score += 4;
          }
        }
      }

      if (hasSpecializedVenueType) score += 10;
      if (hasVenueSubtype) score += 4;

      return total + score;
    }, 0);

    let finalScore = sectionScore;
    const dayCap = getExplicitSectionDayCap(section);
    if (Number.isFinite(dayCap)) {
      if (dayCap <= 4) finalScore += 16;
      else if (dayCap === 5) finalScore += 8;
    }
    if (Number(section.year_level || 0) >= 3) finalScore += 3;

    scores.set(section.id, finalScore);
  }

  return scores;
}

function buildSectionSessionDensityScores(sections, subjectsByCv, termSemester) {
  const scores = new Map();

  for (const section of sections) {
    const sectionSubjects = getSubjectsForSection(section, subjectsByCv, termSemester)
      .filter((subject) => !shouldSkipSubject(subject));

    let score = 0;
    for (const subject of sectionSubjects) {
      const pattern = normalizeDeliveryPatternForScoring(subject);
      if (pattern === 'split_lecture_only') score += 18;
      else if (pattern === 'flexible') score += 7;
    }

    score += getBlockedDaysForSection(section).size * 10;
    scores.set(section.id, score);
  }

  return scores;
}

function buildSectionTeacherScarcityScores(sections, subjectsByCv, termSemester, assignments) {
  const scores = new Map();
  const qualifiedCountBySubject = buildQualifiedTeacherCountMap(assignments);

  for (const section of sections) {
    const sectionSubjects = getSubjectsForSection(section, subjectsByCv, termSemester)
      .filter((subject) => !shouldSkipSubject(subject));

    let score = sectionSubjects.reduce((total, subject) => {
      const subjectType = normalizeText(subject.subject_type);
      const qualifiedCount = qualifiedCountBySubject.get(subject.id) || 0;
      const creditUnits = Number(subject.credit_units || 0);

      let s = 0;
      if (qualifiedCount === 0)      s += 50;
      else if (qualifiedCount === 1) s += 35;
      else if (qualifiedCount === 2) s += 14;
      else if (qualifiedCount === 3) s += 5;

      if (subjectType === 'ojt') s += 20;
      if (subjectType === 'pe')  s += 10;
      if (creditUnits >= 5) s += 8;
      else if (creditUnits >= 4) s += 4;

      return total + s;
    }, 0);

    score += getBlockedDaysForSection(section).size * 15;
    if (Number(section.year_level || 0) >= 4)   score += 5;

    scores.set(section.id, score);
  }

  return scores;
}

function getConstraintScore(section, scores) {
  return Number(scores?.get(section.id) || 0);
}

function getVenuePressureScore(section, scores) {
  return Number(scores?.get(section.id) || 0);
}

function getBottleneckScore(section, scores) {
  return Number(scores?.get(section.id) || 0);
}

function getSessionDensityScore(section, scores) {
  return Number(scores?.get(section.id) || 0);
}

function getScarcityScore(section, scores) {
  return Number(scores?.get(section.id) || 0);
}

function sortSectionsByStrategy(sections, sectionSort, scoreContext, seedBase = '') {
  const {
    sectionConstraintScores,
    sectionVenuePressureScores,
    sectionBottleneckScores,
    sectionSessionDensityScores,
    sectionTeacherScarcityScores,
  } = scoreContext;

  const list = [...sections];

  switch (sectionSort) {
    case 'day_cap_tightest_first':
      return list.sort((a, b) => {
        const dayCapA = getEffectiveSectionDayCap(a);
        const dayCapB = getEffectiveSectionDayCap(b);

        if (dayCapA !== dayCapB) return dayCapA - dayCapB;

        const constraintDiff =
          getConstraintScore(b, sectionConstraintScores) -
          getConstraintScore(a, sectionConstraintScores);
        if (constraintDiff !== 0) return constraintDiff;

        const yearDiff = Number(b.year_level || 0) - Number(a.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const variationDiff = compareByVariationKey(
          a.id,
          b.id,
          seedBase,
          'day_cap_tightest_first_tie'
        );
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'bottleneck_rescue':
      return list.sort((a, b) => {
        const bottleneckDiff =
          getBottleneckScore(b, sectionBottleneckScores) -
          getBottleneckScore(a, sectionBottleneckScores);
        if (bottleneckDiff !== 0) return bottleneckDiff;

        const venueDiff =
          getVenuePressureScore(b, sectionVenuePressureScores) -
          getVenuePressureScore(a, sectionVenuePressureScores);
        if (venueDiff !== 0) return venueDiff;

        const constraintDiff =
          getConstraintScore(b, sectionConstraintScores) -
          getConstraintScore(a, sectionConstraintScores);
        if (constraintDiff !== 0) return constraintDiff;

        const yearDiff = Number(b.year_level || 0) - Number(a.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'bottleneck_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'session_density_first':
      return list.sort((a, b) => {
        const densityDiff =
          getSessionDensityScore(b, sectionSessionDensityScores) -
          getSessionDensityScore(a, sectionSessionDensityScores);
        if (densityDiff !== 0) return densityDiff;

        const dayCapA = getEffectiveSectionDayCap(a);
        const dayCapB = getEffectiveSectionDayCap(b);
        if (dayCapA !== dayCapB) return dayCapA - dayCapB;

        const constraintDiff =
          getConstraintScore(b, sectionConstraintScores) -
          getConstraintScore(a, sectionConstraintScores);
        if (constraintDiff !== 0) return constraintDiff;

        const yearDiff = Number(b.year_level || 0) - Number(a.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'session_density_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'venue_pressure_constraints':
      return list.sort((a, b) => {
        const venueDiff =
          getVenuePressureScore(b, sectionVenuePressureScores) -
          getVenuePressureScore(a, sectionVenuePressureScores);
        if (venueDiff !== 0) return venueDiff;

        const constraintDiff =
          getConstraintScore(b, sectionConstraintScores) -
          getConstraintScore(a, sectionConstraintScores);
        if (constraintDiff !== 0) return constraintDiff;

        const yearDiff = Number(b.year_level || 0) - Number(a.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'venue_pressure_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'constraints_only':
      return list.sort((a, b) => {
        const constraintDiff =
          getConstraintScore(b, sectionConstraintScores) -
          getConstraintScore(a, sectionConstraintScores);
        if (constraintDiff !== 0) return constraintDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'constraints_only_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'year_asc_constraints':
      return list.sort((a, b) => {
        const yearDiff = Number(a.year_level || 0) - Number(b.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const constraintDiff =
          getConstraintScore(b, sectionConstraintScores) -
          getConstraintScore(a, sectionConstraintScores);
        if (constraintDiff !== 0) return constraintDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'year_asc_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'scarcity_driven':
      return list.sort((a, b) => {
        const scarcityDiff =
          getScarcityScore(b, sectionTeacherScarcityScores) -
          getScarcityScore(a, sectionTeacherScarcityScores);
        if (scarcityDiff !== 0) return scarcityDiff;

        const dayCapA = getEffectiveSectionDayCap(a);
        const dayCapB = getEffectiveSectionDayCap(b);
        if (dayCapA !== dayCapB) return dayCapA - dayCapB;

        const bottleneckDiff =
          getBottleneckScore(b, sectionBottleneckScores) -
          getBottleneckScore(a, sectionBottleneckScores);
        if (bottleneckDiff !== 0) return bottleneckDiff;

        const yearDiff = Number(b.year_level || 0) - Number(a.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'scarcity_driven_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'multi_signal':
      return list.sort((a, b) => {
        const signalA =
          getBottleneckScore(a, sectionBottleneckScores)         * 0.40 +
          getVenuePressureScore(a, sectionVenuePressureScores)   * 0.25 +
          getConstraintScore(a, sectionConstraintScores)         * 0.20 +
          getScarcityScore(a, sectionTeacherScarcityScores)      * 0.15;
        const signalB =
          getBottleneckScore(b, sectionBottleneckScores)         * 0.40 +
          getVenuePressureScore(b, sectionVenuePressureScores)   * 0.25 +
          getConstraintScore(b, sectionConstraintScores)         * 0.20 +
          getScarcityScore(b, sectionTeacherScarcityScores)      * 0.15;
        if (Math.abs(signalA - signalB) > 0.5) return signalB - signalA;

        const dayCapA = getEffectiveSectionDayCap(a);
        const dayCapB = getEffectiveSectionDayCap(b);
        if (dayCapA !== dayCapB) return dayCapA - dayCapB;

        const yearDiff = Number(b.year_level || 0) - Number(a.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'multi_signal_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });

    case 'year_desc_constraints':
    default:
      return list.sort((a, b) => {
        const yearDiff = Number(b.year_level || 0) - Number(a.year_level || 0);
        if (yearDiff !== 0) return yearDiff;

        const constraintDiff =
          getConstraintScore(b, sectionConstraintScores) -
          getConstraintScore(a, sectionConstraintScores);
        if (constraintDiff !== 0) return constraintDiff;

        const variationDiff = compareByVariationKey(a.id, b.id, seedBase, 'year_desc_tie');
        if (variationDiff !== 0) return variationDiff;

        return compareSectionCode(a, b);
      });
  }
}

function orderSubjectsForStrategy(
  subjects,
  subjectOrder = 'normal',
  seedBase = '',
  difficultyBoosts = null,
  availabilityPriorityMap = null
) {
  const usePriorityBlocks = subjectOrder === 'priority_blocks';
  const useScarcityFirst = subjectOrder === 'scarcity_first';
  const ordered = [...subjects].sort((a, b) => {
    const peRankA = normalizeText(a?.subject_type) === 'pe' ? 1 : 0;
    const peRankB = normalizeText(b?.subject_type) === 'pe' ? 1 : 0;
    if (peRankA !== peRankB) return peRankA - peRankB;

    const availabilityRankA = availabilityPriorityMap?.get(a.id) ?? 1;
    const availabilityRankB = availabilityPriorityMap?.get(b.id) ?? 1;
    if (availabilityRankA !== availabilityRankB) return availabilityRankA - availabilityRankB;

    const boostA = difficultyBoosts?.get(a.id) || 0;
    const boostB = difficultyBoosts?.get(b.id) || 0;
    if (useScarcityFirst && boostA !== boostB) return boostB - boostA;
    if (usePriorityBlocks) {
      const rankA = getPatternPriorityRank(a);
      const rankB = getPatternPriorityRank(b);
      if (rankA !== rankB) return rankA - rankB;
    }
    const difficultyDiff =
      (getSubjectDifficulty(b) + boostB) -
      (getSubjectDifficulty(a) + boostA);
    if (difficultyDiff !== 0) return difficultyDiff;

    const creditDiff = Number(b.credit_units || 0) - Number(a.credit_units || 0);
    if (creditDiff !== 0) return creditDiff;

    const variationDiff = compareByVariationKey(
      a.id || a.subject_code,
      b.id || b.subject_code,
      seedBase,
      'subject_order_tie'
    );
    if (variationDiff !== 0) return variationDiff;

    return String(a.subject_code || '').localeCompare(String(b.subject_code || ''));
  });

  if (subjectOrder === 'reverse') {
    return ordered.reverse();
  }

  return ordered;
}

function orderTeachersForStrategy(teachers) {
  return [...teachers];
}

function resolveStrategyKey(strategy) {
  if (
    strategy === 'auto_best' ||
    strategy === 'auto_best_priority' ||
    strategy === 'accuracy_first' ||
    strategy === 'scarcity_accuracy' ||
    strategy === 'multi_signal_accuracy'
  ) {
    return strategy;
  }
  if (STRATEGY_PRESETS[strategy]) return strategy;
  return 'auto_best';
}

function resolveSubjectOrderOverride(strategyId, subjectOrderOverride) {
  if (!subjectOrderOverride) return null;
  if (subjectOrderOverride === 'priority_blocks' && strategyId === 'scarcity_driven') {
    return null;
  }
  return subjectOrderOverride;
}

function getStrategyLabel(strategy) {
  if (strategy === 'auto_best') return 'Auto Best';
  if (strategy === 'auto_best_priority') return 'Auto Best + Priority Blocks';
  if (strategy === 'accuracy_first') return 'Max Accuracy (Exhaustive Rebalance)';
  if (strategy === 'scarcity_accuracy') return 'Scarcity Max Accuracy (Exhaustive Rebalance)';
  if (strategy === 'multi_signal_accuracy') return 'Multi-Signal Max Accuracy (Exhaustive Rebalance)';
  return STRATEGY_PRESETS[strategy]?.label || strategy;
}

function analyzeGenerationPressure(sections, subjectsByCv, termSemester, sectionConstraintScores, assignments = []) {
  const sectionCount = Math.max(sections.length, 1);
  const qualifiedCountBySubject = buildQualifiedTeacherCountMap(assignments);

  let totalSubjects = 0;
  let splitCombinedSubjects = 0;
  let venueHeavySubjects = 0;
  let longBlockSubjects = 0;
  let shortSessionSubjects = 0;
  let teacherScarceSubjects = 0;
  let highYearSections = 0;
  let lowYearSections = 0;
  const dayCaps = [];

  for (const section of sections) {
    const yearLevel = Number(section.year_level || 0);
    if (yearLevel >= 3) highYearSections += 1;
    if (yearLevel <= 2) lowYearSections += 1;

    const explicitDayCap = getExplicitSectionDayCap(section);
    if (Number.isFinite(explicitDayCap)) {
      dayCaps.push(explicitDayCap);
    }

    const sectionSubjects = getSubjectsForSection(section, subjectsByCv, termSemester)
      .filter((subject) => !shouldSkipSubject(subject));

    totalSubjects += sectionSubjects.length;
    for (const subject of sectionSubjects) {
      const pattern = normalizeDeliveryPatternForScoring(subject);
      const requiredVenueType = normalizeText(subject.required_venue_type);
      const creditUnits = Number(subject.credit_units || 0);
      const subjectType = normalizeText(subject.subject_type);
      const qualifiedCount = qualifiedCountBySubject.get(subject.id) || 0;

      if (pattern === 'split_lec_lab' || pattern === 'combined_lec_lab') {
        splitCombinedSubjects += 1;
      }

      if ((requiredVenueType && requiredVenueType !== 'classroom') || subject.required_venue_subtype) {
        venueHeavySubjects += 1;
      }

      if (
        pattern === 'combined_lec_lab' ||
        subjectType === 'ojt' ||
        creditUnits >= 5
      ) {
        longBlockSubjects += 1;
      }

      if (pattern === 'split_lecture_only') shortSessionSubjects += 1;
      else if (pattern === 'flexible') shortSessionSubjects += 0.5;

      if (qualifiedCount <= 1) teacherScarceSubjects += 1;
    }
  }

  const safeSubjectCount = Math.max(totalSubjects, 1);
  const constraintTotal = [...(sectionConstraintScores?.values() || [])]
    .reduce((sum, value) => sum + Number(value || 0), 0);

  const strictDayCapCount = dayCaps.filter((value) => value <= 4).length;
  const safeDayCapCount = Math.max(dayCaps.length, 1);

  return {
    totalSections: sections.length,
    splitCombinedRatio: splitCombinedSubjects / safeSubjectCount,
    shortSessionRatio: shortSessionSubjects / safeSubjectCount,
    venueHeavyRatio: venueHeavySubjects / safeSubjectCount,
    longBlockRatio: longBlockSubjects / safeSubjectCount,
    teacherScarcityRatio: teacherScarceSubjects / safeSubjectCount,
    highYearRatio: highYearSections / sectionCount,
    lowYearRatio: lowYearSections / sectionCount,
    hasSectionDayCaps: dayCaps.length > 0,
    strictDayCapRatio: strictDayCapCount / safeDayCapCount,
    averageConstraintScore: sections.length > 0 ? constraintTotal / sections.length : 0,
  };
}

function getStrategyHeuristicScore(strategy, pressure) {
  const baseScores = {
    scarcity_driven           : 60,
    bottleneck_rescue         : 58,
    day_cap_tightest_first    : 55,
    multi_signal              : 54,
    session_density_first     : 52,
    year_desc_constraints     : 50,
    venue_pressure_constraints: 49,
    constraints_only          : 48,
    constraints_reverse_subjects: 47,
    year_desc_reverse_subjects: 46,
    year_asc_constraints       : 44,
    year_asc_reverse_subjects  : 43,
  };

  let score = baseScores[strategy] || 40;

  // Teacher scarcity pressure
  if (pressure.teacherScarcityRatio >= 0.15) {
    if (strategy === 'scarcity_driven')  score += 24;
    if (strategy === 'bottleneck_rescue') score += 10;
    if (strategy === 'multi_signal')     score += 8;
  }

  // Split / combined lab pressure
  if (pressure.splitCombinedRatio >= 0.24) {
    if (strategy === 'bottleneck_rescue')          score += 14;
    if (strategy === 'scarcity_driven')            score += 8;
    if (strategy === 'year_desc_reverse_subjects') score += 8;
    if (strategy === 'constraints_only')           score += 6;
  }

  // Day cap pressure
  if (pressure.hasSectionDayCaps) {
    if (strategy === 'day_cap_tightest_first') score += 24;
    if (strategy === 'session_density_first')  score += 10;
    if (strategy === 'multi_signal')           score += 8;

    if (pressure.strictDayCapRatio >= 0.35) {
      if (strategy === 'bottleneck_rescue')         score += 12;
      if (strategy === 'scarcity_driven')           score += 8;
      if (strategy === 'constraints_only')          score += 8;
      if (strategy === 'year_desc_constraints')     score += 6;
      if (strategy === 'year_desc_reverse_subjects') score += 6;
    }
  }

  // Short session / split-lecture pressure
  if (pressure.shortSessionRatio >= 0.14) {
    if (strategy === 'session_density_first')  score += 20;
    if (strategy === 'day_cap_tightest_first') score += 6;
  }

  // Venue-heavy / long-block pressure
  if (pressure.venueHeavyRatio >= 0.18 || pressure.longBlockRatio >= 0.12) {
    if (strategy === 'bottleneck_rescue')          score += 22;
    if (strategy === 'venue_pressure_constraints') score += 20;
    if (strategy === 'multi_signal')               score += 10;
    if (strategy === 'year_desc_reverse_subjects') score += 6;
  }

  // High year-level bias
  if (pressure.highYearRatio >= 0.45) {
    if (strategy === 'year_desc_constraints' || strategy === 'year_desc_reverse_subjects') {
      score += 8;
    }
  }

  // High average constraint score
  if (pressure.averageConstraintScore >= 70) {
    if (strategy === 'scarcity_driven')  score += 10;
    if (strategy === 'bottleneck_rescue') score += 6;
    if (strategy === 'constraints_only') score += 7;
    if (strategy === 'multi_signal')     score += 6;
  }

  // Large schedule
  if (pressure.totalSections >= 35) {
    if (strategy === 'venue_pressure_constraints') score += 6;
    if (strategy === 'bottleneck_rescue')          score += 5;
    if (strategy === 'scarcity_driven')            score += 4;
  }

  return score;
}

function getAutoBestStrategyOrder(
  sections,
  subjectsByCv,
  termSemester,
  assignments,
  strategies = AUTO_BEST_STRATEGIES,
  variationSeedBase = '',
  maxStrategies = AUTO_BEST_MAX_STRATEGIES
) {
  const constraintScores = buildSectionConstraintScores(
    sections,
    subjectsByCv,
    termSemester,
    assignments
  );
  const pressure = analyzeGenerationPressure(
    sections,
    subjectsByCv,
    termSemester,
    constraintScores,
    assignments
  );

  let candidateStrategies = pressure.hasSectionDayCaps
    ? [...strategies]
    : strategies.filter((strategy) => strategy !== 'day_cap_tightest_first');

  if (pressure.splitCombinedRatio < 0.16 && pressure.longBlockRatio < 0.1) {
    candidateStrategies = candidateStrategies.filter((strategy) => strategy !== 'bottleneck_rescue');
  }

  if (candidateStrategies.length === 0) {
    candidateStrategies = [...strategies];
  }

  const ranked = [...candidateStrategies]
    .map((strategy, index) => ({
      strategy,
      index,
      score: getStrategyHeuristicScore(strategy, pressure),
    }))
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      return left.index - right.index;
    })
    .map((item) => item.strategy);

  const selected = ranked.slice(0, Math.min(maxStrategies, ranked.length));
  return applyStrategyOrderVariation(selected, variationSeedBase);
}

function shouldRetryWithAlternateOrdering(regenerationMode, attempt) {
  if (!attempt) return false;

  if (attempt.projected_conflicts_delta > 0 || attempt.unscheduled_count > 0) {
    return true;
  }

  if (regenerationMode === 'full_regeneration' && attempt.entries_created === 0) {
    return true;
  }

  return false;
}

function chooseBetterStrategyAttempt(primaryAttempt, candidateAttempt) {
  if (!primaryAttempt) return candidateAttempt;
  if (!candidateAttempt) return primaryAttempt;

  if (candidateAttempt.projected_conflicts_delta < primaryAttempt.projected_conflicts_delta) {
    return candidateAttempt;
  }
  if (candidateAttempt.projected_conflicts_delta > primaryAttempt.projected_conflicts_delta) {
    return primaryAttempt;
  }

  if (candidateAttempt.unscheduled_count < primaryAttempt.unscheduled_count) {
    return candidateAttempt;
  }
  if (candidateAttempt.unscheduled_count > primaryAttempt.unscheduled_count) {
    return primaryAttempt;
  }

  // Tied on real scheduling quality (conflicts, unscheduled count) — now
  // prefer whichever attempt better respects configured Max Sections quotas.
  // Without this, a retry/rescue attempt built for unrelated reasons (e.g.
  // rescuing a totally different subject) could tie on every metric above
  // and still get picked over an attempt that actually honored an admin's
  // quota, purely by chance of section/subject processing order.
  const primaryQuota = Number(primaryAttempt.quota_violations || 0);
  const candidateQuota = Number(candidateAttempt.quota_violations || 0);
  if (candidateQuota < primaryQuota) {
    return candidateAttempt;
  }
  if (candidateQuota > primaryQuota) {
    return primaryAttempt;
  }

  if (candidateAttempt.entries_created > primaryAttempt.entries_created) {
    return candidateAttempt;
  }
  if (candidateAttempt.entries_created < primaryAttempt.entries_created) {
    return primaryAttempt;
  }

  if (candidateAttempt.sections_covered > primaryAttempt.sections_covered) {
    return candidateAttempt;
  }
  if (candidateAttempt.sections_covered < primaryAttempt.sections_covered) {
    return primaryAttempt;
  }

  if (candidateAttempt.projected_conflicts < primaryAttempt.projected_conflicts) {
    return candidateAttempt;
  }
  if (candidateAttempt.projected_conflicts > primaryAttempt.projected_conflicts) {
    return primaryAttempt;
  }

  return primaryAttempt;
}

function isIdealStrategyAttempt(attempt) {
  return (
    Number(attempt?.unscheduled_count || 0) === 0 &&
    Number(attempt?.projected_conflicts_delta || 0) === 0
  );
}

function isLightUnscheduledCount(count) {
  return Number(count || 0) <= 1;
}

// Flex Rescue variant: minimize unscheduled FIRST, then minimize conflicts.
function chooseBetterFlexRescueAttempt(primaryAttempt, candidateAttempt) {
  if (!primaryAttempt) return candidateAttempt;
  if (!candidateAttempt) return primaryAttempt;

  if (candidateAttempt.unscheduled_count < primaryAttempt.unscheduled_count) return candidateAttempt;
  if (candidateAttempt.unscheduled_count > primaryAttempt.unscheduled_count) return primaryAttempt;

  if (candidateAttempt.projected_conflicts_delta < primaryAttempt.projected_conflicts_delta) return candidateAttempt;
  if (candidateAttempt.projected_conflicts_delta > primaryAttempt.projected_conflicts_delta) return primaryAttempt;

  // See chooseBetterStrategyAttempt for why this matters: tied on real
  // scheduling quality, prefer whichever attempt better respects configured
  // Max Sections quotas rather than leaving it to chance.
  const primaryQuotaFR = Number(primaryAttempt.quota_violations || 0);
  const candidateQuotaFR = Number(candidateAttempt.quota_violations || 0);
  if (candidateQuotaFR < primaryQuotaFR) return candidateAttempt;
  if (candidateQuotaFR > primaryQuotaFR) return primaryAttempt;

  if (candidateAttempt.entries_created > primaryAttempt.entries_created) return candidateAttempt;
  if (candidateAttempt.entries_created < primaryAttempt.entries_created) return primaryAttempt;

  if (candidateAttempt.sections_covered > primaryAttempt.sections_covered) return candidateAttempt;
  if (candidateAttempt.sections_covered < primaryAttempt.sections_covered) return primaryAttempt;

  if (candidateAttempt.projected_conflicts < primaryAttempt.projected_conflicts) return candidateAttempt;

  return primaryAttempt;
}

function summarizeAttemptForSectionSet(attempt, sectionIdSet) {
  const scopedSectionSet = sectionIdSet instanceof Set
    ? sectionIdSet
    : new Set(sectionIdSet || []);

  const unscheduled = (attempt?.unscheduled || [])
    .filter((item) => scopedSectionSet.has(item.section_id));
  const blueprints = (attempt?.blueprints || [])
    .filter((item) => scopedSectionSet.has(item.section_id));
  const sectionsCovered = new Set(blueprints.map((item) => item.section_id)).size;

  return {
    unscheduled_count: unscheduled.length,
    entries_created: blueprints.length,
    sections_covered: sectionsCovered,
    projected_conflicts: Number(attempt?.projected_conflicts || 0),
    projected_conflicts_delta: Number(attempt?.projected_conflicts_delta || 0),
  };
}

function isScopedSummaryBetter(candidateSummary, baselineSummary) {
  if (!baselineSummary) return true;
  if (!candidateSummary) return false;

  if (candidateSummary.projected_conflicts_delta !== baselineSummary.projected_conflicts_delta) {
    return candidateSummary.projected_conflicts_delta < baselineSummary.projected_conflicts_delta;
  }

  if (candidateSummary.unscheduled_count !== baselineSummary.unscheduled_count) {
    return candidateSummary.unscheduled_count < baselineSummary.unscheduled_count;
  }

  if (candidateSummary.entries_created !== baselineSummary.entries_created) {
    return candidateSummary.entries_created > baselineSummary.entries_created;
  }

  if (candidateSummary.sections_covered !== baselineSummary.sections_covered) {
    return candidateSummary.sections_covered > baselineSummary.sections_covered;
  }

  if (candidateSummary.projected_conflicts !== baselineSummary.projected_conflicts) {
    return candidateSummary.projected_conflicts < baselineSummary.projected_conflicts;
  }

  return false;
}

async function runLocalSectionRebalance({
  logId,
  termId,
  scope,
  regenerationMode,
  selectedAttempt,
  ctx,
  workingEntries,
  scoreContext,
  patternResolverOptions,
  baselineConflictCount,
  staticIdx = null,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    target_sections: [],
  };

  if (!selectedAttempt || selectedAttempt.unscheduled_count <= 0) return result;
  if (scope !== 'whole_term' || regenerationMode !== 'full_regeneration') return result;

  const targetSectionIds = new Set(
    (selectedAttempt.unscheduled || []).map((item) => item.section_id).filter(Boolean)
  );
  if (targetSectionIds.size === 0 || targetSectionIds.size > 2) return result;

  const targetSections = (ctx.sections || []).filter((section) => targetSectionIds.has(section.id));
  if (targetSections.length === 0) return result;

  result.attempted = true;
  result.target_sections = targetSections.map((section) => section.section_code).filter(Boolean);

  const strategyId = selectedAttempt.strategy_id || 'year_desc_constraints';
  const strategyPreset = STRATEGY_PRESETS[strategyId] || STRATEGY_PRESETS.year_desc_constraints;

  const projectedEntries = [
    ...workingEntries,
    ...selectedAttempt.blueprints.map(toProjectedEntry),
  ];

  const localWorkingEntries = projectedEntries.filter(
    (entry) => !targetSectionIds.has(entry.section_id)
  );
  const localAlreadyScheduled = new Set(
    localWorkingEntries.map((entry) => `${entry.section_id}_${entry.subject_id}`)
  );

  const { finalAttempt } = await runStrategyWithRetry({
    logId,
    termId,
    strategyId,
    strategyLabel: getStrategyLabel(strategyId),
    strategyPreset,
    priority: 5000,
    sections: targetSections,
    subjectsByCv: ctx.subjectsByCv,
    termSemester: ctx.termSemester,
    teachers: ctx.teachers,
    assignments: ctx.assignments,
    availability: ctx.availability,
    venues: ctx.venues,
    workingEntries: localWorkingEntries,
    alreadyScheduled: localAlreadyScheduled,
    regenerationMode,
    scoreContext,
    patternResolverOptions,
    seedBase: `${termId}|local_rebalance|${strategyId}|${targetSectionIds.size}`,
    baselineConflictCount: detectAllConflicts(localWorkingEntries).length,
    subjectOrderOverride: selectedAttempt.subject_order,
    staticIdx,
  });

  const baselineUnscheduled = (selectedAttempt.unscheduled || [])
    .filter((item) => targetSectionIds.has(item.section_id)).length;
  const candidateUnscheduled = (finalAttempt.unscheduled || []).length;

  if (candidateUnscheduled >= baselineUnscheduled) {
    return result;
  }

  const keptBlueprints = (selectedAttempt.blueprints || [])
    .filter((bp) => !targetSectionIds.has(bp.section_id));
  const mergedBlueprints = [...keptBlueprints, ...(finalAttempt.blueprints || [])];
  const mergedUnscheduled = [
    ...(selectedAttempt.unscheduled || []).filter((item) => !targetSectionIds.has(item.section_id)),
    ...(finalAttempt.unscheduled || []),
  ];

  const mergedProjectedEntries = [
    ...workingEntries,
    ...mergedBlueprints.map(toProjectedEntry),
  ];
  const mergedConflictCount = detectAllConflicts(mergedProjectedEntries).length;
  if (mergedConflictCount > Number(selectedAttempt.projected_conflicts || 0)) {
    return result;
  }

  const mergedAttempt = {
    ...selectedAttempt,
    blueprints: mergedBlueprints,
    unscheduled: mergedUnscheduled,
    unscheduled_count: mergedUnscheduled.length,
    entries_created: mergedBlueprints.length,
    sections_covered: new Set(mergedBlueprints.map((item) => item.section_id)).size,
    projected_conflicts: mergedConflictCount,
    projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
    // Recomputed, not spread from selectedAttempt — the merge swapped in a
    // different blueprint set for the target sections, so the old count is stale.
    quota_violations: computeQuotaViolations(mergedBlueprints, workingEntries, ctx.assignments, staticIdx),
  };

  result.applied = true;
  result.attempt = mergedAttempt;
  return result;
}

function buildSectionOrderKey(sections = []) {
  const ids = (sections || []).map((section) => section?.id).filter(Boolean);
  if (ids.length === 0) return '';
  return ids.join('|');
}

function rotateSectionOrder(sections = [], offset = 0) {
  const list = [...sections];
  if (list.length === 0) return [];

  const normalizedOffset = ((offset % list.length) + list.length) % list.length;
  if (normalizedOffset === 0) return list;

  return [...list.slice(normalizedOffset), ...list.slice(0, normalizedOffset)];
}

function interleaveSectionEdges(sections = []) {
  const list = [...sections];
  if (list.length <= 2) return list;

  const ordered = [];
  let left = 0;
  let right = list.length - 1;

  while (left <= right) {
    ordered.push(list[left]);
    if (left !== right) {
      ordered.push(list[right]);
    }
    left += 1;
    right -= 1;
  }

  return ordered;
}

function buildInScopeOrderVariants(baseSections = [], maxVariants = 8, includeExtended = false) {
  const base = [...baseSections];
  if (base.length === 0) return [];

  const unique = new Map();
  const push = (sections) => {
    const key = buildSectionOrderKey(sections);
    if (!key || unique.has(key)) return;
    unique.set(key, [...sections]);
  };

  push(base);
  push([...base].reverse());
  push(interleaveSectionEdges(base));

  if (base.length >= 3) push(rotateSectionOrder(base, 1));
  if (base.length >= 4) push(rotateSectionOrder(base, 2));
  if (base.length >= 5) push(rotateSectionOrder(base, Math.floor(base.length / 2)));

  const evenFirst = [
    ...base.filter((_, index) => index % 2 === 0),
    ...base.filter((_, index) => index % 2 === 1),
  ];
  const oddFirst = [
    ...base.filter((_, index) => index % 2 === 1),
    ...base.filter((_, index) => index % 2 === 0),
  ];
  push(evenFirst);
  push(oddFirst);

  if (includeExtended) {
    if (base.length >= 6) {
      push(rotateSectionOrder([...base].reverse(), 1));
      push(rotateSectionOrder([...base].reverse(), 2));
    }
    if (base.length >= 7) push(rotateSectionOrder(base, 3));

    const center = Math.floor((base.length - 1) / 2);
    const middleOut = [base[center]];

    for (let delta = 1; middleOut.length < base.length; delta += 1) {
      const leftIndex = center - delta;
      const rightIndex = center + delta;

      if (leftIndex >= 0) middleOut.push(base[leftIndex]);
      if (rightIndex < base.length) middleOut.push(base[rightIndex]);
    }

    push(middleOut);
  }

  return [...unique.values()].slice(0, maxVariants);
}

function getScopedRebalanceStrategyCandidates(primaryStrategy, orderedStrategies = []) {
  const ordered = [primaryStrategy, ...orderedStrategies, ...AUTO_BEST_STRATEGIES];
  const seen = new Set();
  const result = [];

  for (const strategy of ordered) {
    if (!strategy || seen.has(strategy)) continue;
    if (!STRATEGY_PRESETS[strategy]) continue;

    seen.add(strategy);
    result.push(strategy);
  }

  return result;
}

function getScopedRebalanceStrategyCandidatesWithPool(
  primaryStrategy,
  orderedStrategies = [],
  strategyPool = AUTO_BEST_STRATEGIES
) {
  const ordered = [primaryStrategy, ...orderedStrategies, ...strategyPool];
  const seen = new Set();
  const result = [];

  for (const strategy of ordered) {
    if (!strategy || seen.has(strategy)) continue;
    if (!STRATEGY_PRESETS[strategy]) continue;

    seen.add(strategy);
    result.push(strategy);
  }

  return result;
}

function buildNeighborSetKey(ids = []) {
  const normalized = [...new Set(ids)].filter(Boolean);
  if (normalized.length === 0) return '';

  return [...normalized]
    .sort((left, right) => String(left).localeCompare(String(right)))
    .join('|');
}

function buildNeighborCandidateSets(rankedNeighborIds = [], options = {}) {
  const {
    maxSets = 12,
    maxNeighborSize = 4,
  } = options;

  const ranked = [...new Set(rankedNeighborIds)].filter(Boolean);
  if (ranked.length === 0) return [];

  const unique = new Map();
  const push = (ids) => {
    if (!ids || ids.length === 0) return true;

    const normalized = [...new Set(ids)].filter(Boolean);
    if (normalized.length === 0 || normalized.length > maxNeighborSize) return true;

    const key = buildNeighborSetKey(normalized);
    if (!key || unique.has(key)) return true;
    if (unique.size >= maxSets) return false;

    unique.set(key, normalized);
    return true;
  };

  ranked.slice(0, Math.min(4, ranked.length)).forEach((id) => push([id]));

  const sizePlan = [];
  for (let size = 2; size <= maxNeighborSize; size += 1) sizePlan.push(size);
  for (const size of sizePlan) {
    if (size <= maxNeighborSize && ranked.length >= size) {
      if (!push(ranked.slice(0, size))) {
        return [...unique.values()];
      }
    }
  }

  const pairLimit = Math.min(ranked.length, 6);
  for (let i = 0; i < pairLimit; i += 1) {
    for (let j = i + 1; j < pairLimit; j += 1) {
      if (!push([ranked[i], ranked[j]])) {
        return [...unique.values()];
      }
    }
  }

  return [...unique.values()];
}

function selectNeighborSectionIdsForRebalance({
  targetSections,
  unscheduled,
  assignments,
  workingEntries,
  maxNeighborSections = 8,
}) {
  const targetSectionIds = new Set((targetSections || []).map((section) => section.id));
  const targetSubjectIds = new Set((unscheduled || []).map((item) => item.subject_id).filter(Boolean));

  if (targetSubjectIds.size === 0) return [];

  const candidateTeacherIds = new Set(
    (assignments || [])
      .filter((assignment) => targetSubjectIds.has(assignment.subject_id))
      .map((assignment) => assignment.teacher_id)
      .filter(Boolean)
  );

  const scoreBySectionId = new Map();
  const sectionCodeById = new Map();

  for (const entry of (workingEntries || [])) {
    const sectionId = entry?.section_id;
    if (!sectionId || targetSectionIds.has(sectionId)) continue;

    let score = 1;
    if (targetSubjectIds.has(entry.subject_id)) score += 2;
    if (candidateTeacherIds.size > 0 && candidateTeacherIds.has(entry.teacher_id)) score += 4;
    if (entry.venue_id) score += 0.25;

    scoreBySectionId.set(sectionId, (scoreBySectionId.get(sectionId) || 0) + score);

    const sectionCode = entry.section?.section_code;
    if (sectionCode) {
      sectionCodeById.set(sectionId, String(sectionCode));
    }
  }

  return [...scoreBySectionId.entries()]
    .sort((left, right) => {
      if (right[1] !== left[1]) return right[1] - left[1];

      const leftCode = sectionCodeById.get(left[0]) || '';
      const rightCode = sectionCodeById.get(right[0]) || '';
      return leftCode.localeCompare(rightCode);
    })
    .slice(0, maxNeighborSections)
    .map(([sectionId]) => sectionId);
}

// Companion to selectNeighborSectionIdsForRebalance/buildNeighborCandidateSets: instead
// of sampling a bounded/tie-broken subset of "sections that look related", build one
// candidate set per candidate teacher containing every other section that teacher
// already has an entry in. This targets the specific recurring failure where a single
// teacher sits at their max_teaching_days cap and the only valid fix is reshuffling
// that teacher's whole week — a shape of fix the generic scored sampling can starve out
// entirely when several of that teacher's sections tie on score (see constant comment).
function buildTeacherCoverageCandidateSets({
  targetSections,
  unscheduled,
  assignments,
  workingEntries,
  maxSetSize = NEIGHBOR_RESCUE_TEACHER_COVERAGE_MAX_SIZE,
}) {
  const targetSectionIds = new Set((targetSections || []).map((section) => section.id));
  const targetSubjectIds = new Set((unscheduled || []).map((item) => item.subject_id).filter(Boolean));
  if (targetSubjectIds.size === 0) return [];

  const candidateTeacherIds = new Set(
    (assignments || [])
      .filter((assignment) => targetSubjectIds.has(assignment.subject_id))
      .map((assignment) => assignment.teacher_id)
      .filter(Boolean)
  );
  if (candidateTeacherIds.size === 0) return [];

  const sectionsByTeacher = new Map();
  const sectionCodeById = new Map();
  const otherSubjectIds = new Set();
  for (const entry of (workingEntries || [])) {
    const sectionId = entry?.section_id;
    if (!sectionId || targetSectionIds.has(sectionId)) continue;
    if (!candidateTeacherIds.has(entry.teacher_id)) continue;

    if (!sectionsByTeacher.has(entry.teacher_id)) sectionsByTeacher.set(entry.teacher_id, new Set());
    sectionsByTeacher.get(entry.teacher_id).add(sectionId);

    const sectionCode = entry.section?.section_code;
    if (sectionCode) sectionCodeById.set(sectionId, String(sectionCode));

    if (entry.subject_id && !targetSubjectIds.has(entry.subject_id)) {
      otherSubjectIds.add(entry.subject_id);
    }
  }

  // Co-teacher extension: a stuck teacher's week is often only freeable by
  // handing one of their OTHER classes to a co-teacher who shares that
  // specific subject (e.g. HECATMA has a second teacher even though the
  // unscheduled subject, HEASIAN, only has one) — not by moving the stuck
  // teacher's own commitments alone. Pull that co-teacher's sections for the
  // shared subject into the same pool, so a combined reschedule attempt can
  // try reassigning which of them covers which section, not just when/where.
  const coTeacherSectionIds = new Set();
  if (otherSubjectIds.size > 0) {
    const coTeacherIds = new Set(
      (assignments || [])
        .filter((a) => otherSubjectIds.has(a.subject_id) && !candidateTeacherIds.has(a.teacher_id))
        .map((a) => a.teacher_id)
    );
    if (coTeacherIds.size > 0) {
      for (const entry of (workingEntries || [])) {
        const sectionId = entry?.section_id;
        if (!sectionId || targetSectionIds.has(sectionId)) continue;
        if (!coTeacherIds.has(entry.teacher_id) || !otherSubjectIds.has(entry.subject_id)) continue;

        coTeacherSectionIds.add(sectionId);
        const sectionCode = entry.section?.section_code;
        if (sectionCode) sectionCodeById.set(sectionId, String(sectionCode));
      }
    }
  }

  const sets = [];
  for (const sectionIds of sectionsByTeacher.values()) {
    const combined = coTeacherSectionIds.size > 0 ? new Set([...sectionIds, ...coTeacherSectionIds]) : sectionIds;
    if (combined.size < 2) continue;

    const ordered = [...combined].sort((left, right) => {
      const leftCode = sectionCodeById.get(left) || '';
      const rightCode = sectionCodeById.get(right) || '';
      return leftCode.localeCompare(rightCode);
    });
    sets.push(ordered.slice(0, maxSetSize));
  }
  return sets;
}

// Full-term equivalent of the replace_section-only "neighbor rebalance" block below —
// see runLocalSectionRebalance for the narrower (target-only, no neighbors, max 2
// sections) sibling this generalizes. Only ever invoked for whole_term full_regeneration
// runs, after the flex_rescue loop and runLocalSectionRebalance have already run.
async function runFullTermNeighborRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  strategiesToRun,
  scopedStrategyPool,
  strategyUsed,
  generationPressure,
  staticIdx,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    strategy_id: null,
    attempts_tried: 0,
    candidate_sets_tried: 0,
    rebalance_neighbors: [],
    target_before: null,
    target_after: null,
    summary_entry: null,
  };

  if (!selectedAttempt || selectedAttempt.unscheduled_count <= 0) return result;

  const targetSectionIds = new Set(
    (selectedAttempt.unscheduled || []).map((item) => item.section_id).filter(Boolean)
  );
  if (
    targetSectionIds.size === 0 ||
    targetSectionIds.size > FULL_TERM_NEIGHBOR_RESCUE_MAX_TARGET_SECTIONS
  ) {
    return result;
  }

  const sectionsById = new Map((ctx.sections || []).map((section) => [section.id, section]));
  const targetSections = [...targetSectionIds].map((id) => sectionsById.get(id)).filter(Boolean);
  if (targetSections.length === 0) return result;

  result.attempted = true;

  const beforeSummary = summarizeAttemptForSectionSet(selectedAttempt, targetSectionIds);
  result.target_before = beforeSummary;

  // The real "rest of the term, fixed" baseline for full_regeneration — the outer
  // workingEntries stays [] for this mode, so the current schedule only lives in
  // selectedAttempt.blueprints (see runLocalSectionRebalance for the same pattern).
  const projectedEntries = [
    ...workingEntries,
    ...selectedAttempt.blueprints.map(toProjectedEntry),
  ];

  // Deliberately tighter than the replace_section neighbor-rebalance profile this
  // mirrors — that one is admin-triggered and can afford to search wide; this one
  // runs automatically on every full regeneration, so a run that finds nothing must
  // stay a small fraction of total generation time, not double it.
  const rankedNeighborIds = selectNeighborSectionIdsForRebalance({
    targetSections,
    unscheduled: selectedAttempt.unscheduled,
    assignments: ctx.assignments,
    workingEntries: projectedEntries,
    maxNeighborSections: FULL_TERM_NEIGHBOR_RESCUE_MAX_NEIGHBOR_SECTIONS,
  });

  if (rankedNeighborIds.length === 0) {
    result.target_after = beforeSummary;
    return result;
  }

  const sampledCandidateSets = buildNeighborCandidateSets(rankedNeighborIds, {
    maxSets: FULL_TERM_NEIGHBOR_RESCUE_MAX_CANDIDATE_SETS,
    maxNeighborSize: FULL_TERM_NEIGHBOR_RESCUE_MAX_NEIGHBOR_SIZE,
  });

  // Tried ahead of the sampled sets above — see buildTeacherCoverageCandidateSets for
  // why the generic sampling alone can never reach this shape of fix.
  const teacherCoverageSets = buildTeacherCoverageCandidateSets({
    targetSections,
    unscheduled: selectedAttempt.unscheduled,
    assignments: ctx.assignments,
    workingEntries: projectedEntries,
  });
  const sampledSetKeys = new Set(sampledCandidateSets.map((set) => buildNeighborSetKey(set)));
  const extraCoverageSets = teacherCoverageSets.filter(
    (set) => !sampledSetKeys.has(buildNeighborSetKey(set))
  );
  const candidateSets = [...extraCoverageSets, ...sampledCandidateSets];

  const scopedStrategyCandidates = getScopedRebalanceStrategyCandidatesWithPool(
    strategyUsed,
    strategiesToRun,
    scopedStrategyPool
  );

  const attemptBudget = FULL_TERM_NEIGHBOR_RESCUE_MAX_ATTEMPTS;

  let attemptsTried = 0;
  let candidateSetsTried = 0;
  let bestOverallAttempt = selectedAttempt;
  let bestNeighborIds = [];
  let bestStrategyId = null;
  const seenSetKeys = new Set();

  for (const rawNeighborSet of candidateSets) {
    await assertNotCancelled(logId);
    if (attemptsTried >= attemptBudget) break;

    const neighborSet = rawNeighborSet.filter(
      (sectionId) => sectionsById.has(sectionId) && !targetSectionIds.has(sectionId)
    );
    if (neighborSet.length === 0) continue;

    const setKey = buildNeighborSetKey(neighborSet);
    if (!setKey || seenSetKeys.has(setKey)) continue;
    seenSetKeys.add(setKey);
    candidateSetsTried += 1;

    const neighborSections = neighborSet.map((id) => sectionsById.get(id)).filter(Boolean);
    const combinedSectionIds = new Set([...targetSectionIds, ...neighborSet]);
    const combinedSections = [...targetSections, ...neighborSections];

    // Recomputed from bestOverallAttempt (not the static pre-loop projectedEntries) so a
    // later candidate set sees whatever an earlier one in this same pass already merged
    // in. Using the stale snapshot here let two iterations independently place the same
    // teacher without either seeing the other's placement, which could push that teacher
    // past their max_teaching_days in the final merge without ever being checked for it.
    const currentProjectedEntries = [
      ...workingEntries,
      ...bestOverallAttempt.blueprints.map(toProjectedEntry),
    ];
    const combinedWorkingEntries = currentProjectedEntries.filter(
      (entry) => !combinedSectionIds.has(entry.section_id)
    );
    const combinedAlreadyScheduled = new Set(
      combinedWorkingEntries.map((entry) => `${entry.section_id}_${entry.subject_id}`)
    );
    const combinedScoreContext = {
      sectionConstraintScores: buildSectionConstraintScores(
        combinedSections, ctx.subjectsByCv, ctx.termSemester, ctx.assignments
      ),
      sectionVenuePressureScores: buildSectionVenuePressureScores(
        combinedSections, ctx.subjectsByCv, ctx.termSemester
      ),
      sectionBottleneckScores: buildSectionBottleneckScores(
        combinedSections, ctx.subjectsByCv, ctx.termSemester, ctx.assignments, ctx.teachers, ctx.availability
      ),
      sectionSessionDensityScores: buildSectionSessionDensityScores(
        combinedSections, ctx.subjectsByCv, ctx.termSemester
      ),
      sectionTeacherScarcityScores: buildSectionTeacherScarcityScores(
        combinedSections, ctx.subjectsByCv, ctx.termSemester, ctx.assignments
      ),
    };

    for (const strategyCandidate of scopedStrategyCandidates) {
      if (attemptsTried >= attemptBudget) break;

      const preset = STRATEGY_PRESETS[strategyCandidate] || STRATEGY_PRESETS.year_desc_constraints;
      const { finalAttempt } = await runStrategyWithRetry({
        logId,
        termId,
        strategyId: strategyCandidate,
        strategyLabel: getStrategyLabel(strategyCandidate),
        strategyPreset: preset,
        priority: 6000 + attemptsTried,
        sections: combinedSections,
        subjectsByCv: ctx.subjectsByCv,
        termSemester: ctx.termSemester,
        teachers: ctx.teachers,
        assignments: ctx.assignments,
        availability: ctx.availability,
        venues: ctx.venues,
        workingEntries: combinedWorkingEntries,
        alreadyScheduled: combinedAlreadyScheduled,
        regenerationMode: 'full_regeneration',
        scoreContext: combinedScoreContext,
        patternResolverOptions,
        seedBase: `${termId}|full_term_neighbor_rescue|${strategyCandidate}|${setKey}|${attemptsTried + 1}`,
        baselineConflictCount,
        staticIdx,
      });

      attemptsTried += 1;

      // Cheap gate first: did this attempt improve the combined (target+neighbor) scope at all?
      const combinedBaselineUnscheduled = (bestOverallAttempt.unscheduled || [])
        .filter((item) => combinedSectionIds.has(item.section_id)).length;
      const combinedCandidateUnscheduled = finalAttempt.unscheduled.length;
      if (combinedCandidateUnscheduled >= combinedBaselineUnscheduled) continue;

      // Expensive gate second: merge into the full-term attempt and recheck conflicts globally.
      const keptBlueprints = (bestOverallAttempt.blueprints || [])
        .filter((bp) => !combinedSectionIds.has(bp.section_id));
      const mergedBlueprints = [...keptBlueprints, ...finalAttempt.blueprints];
      const mergedUnscheduled = [
        ...(bestOverallAttempt.unscheduled || []).filter((item) => !combinedSectionIds.has(item.section_id)),
        ...finalAttempt.unscheduled,
      ];
      const mergedProjectedEntries = [...workingEntries, ...mergedBlueprints.map(toProjectedEntry)];
      const mergedConflictCount = detectAllConflicts(mergedProjectedEntries).length;
      if (mergedConflictCount > Number(bestOverallAttempt.projected_conflicts || 0)) continue;

      bestOverallAttempt = {
        ...bestOverallAttempt,
        strategy_id: finalAttempt.strategy_id,
        strategy_label: finalAttempt.strategy_label,
        blueprints: mergedBlueprints,
        unscheduled: mergedUnscheduled,
        unscheduled_count: mergedUnscheduled.length,
        entries_created: mergedBlueprints.length,
        sections_covered: new Set(mergedBlueprints.map((item) => item.section_id)).size,
        projected_conflicts: mergedConflictCount,
        projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
        // Recomputed, not spread — the merge swapped in a different blueprint
        // set for the combined target+neighbor sections, so the old count is stale.
        quota_violations: computeQuotaViolations(mergedBlueprints, workingEntries, ctx.assignments, staticIdx),
      };
      bestNeighborIds = neighborSet;
      bestStrategyId = finalAttempt.strategy_id;

      if (isIdealStrategyAttempt(finalAttempt)) break;
    }

    // Stop early once every originally-stuck target section is clear — no need to keep
    // burning budget chasing a perfect global attempt once the actual goal is met.
    if (
      bestStrategyId &&
      targetSections.every(
        (section) => !bestOverallAttempt.unscheduled.some((item) => item.section_id === section.id)
      )
    ) {
      break;
    }
  }

  result.attempts_tried = attemptsTried;
  result.candidate_sets_tried = candidateSetsTried;

  const applied = bestOverallAttempt !== selectedAttempt;
  result.applied = applied;
  result.attempt = applied ? bestOverallAttempt : selectedAttempt;
  result.strategy_id = applied ? bestStrategyId : null;
  result.target_after = summarizeAttemptForSectionSet(result.attempt, targetSectionIds);

  if (applied) {
    result.rebalance_neighbors = bestNeighborIds
      .map((id) => sectionsById.get(id)?.section_code)
      .filter(Boolean)
      .sort((left, right) => String(left).localeCompare(String(right)));

    const heuristicScore = getStrategyHeuristicScore(bestStrategyId, generationPressure);
    result.summary_entry = {
      ...toStrategySummary(bestOverallAttempt, false, heuristicScore),
      scoped_rebalance_type: 'full_term_neighbor_rescue',
      rebalance_neighbors: bestNeighborIds.length,
    };
  }

  return result;
}

// ── Single blocking-entry swap rescue ───────────────────────────
// Last resort after runFullTermNeighborRescue: reshuffling a whole bundle of
// a teacher's sections at once is a big combinatorial search that can burn
// its whole budget finding nothing, even when the actual fix is tiny — one
// specific existing class is sitting in the exact slot the stuck subject
// needs, and moving just that one class elsewhere would free it. This tier
// is 2 placements at a time (evict one, retry both) instead of N, so it's
// far cheaper to search and much more likely to land the kind of fix a
// human scheduler makes by eye. Only runs for whole_term full_regeneration,
// same as the tier above, and only if that tier already ran and still left
// something unscheduled.
const SINGLE_ENTRY_SWAP_MAX_TARGETS = 6;
const SINGLE_ENTRY_SWAP_MAX_CANDIDATE_PLACEMENTS = 8;

async function runSingleEntrySwapRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  generationPressure,
  staticIdx,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    swaps: [],
  };

  if (!selectedAttempt || selectedAttempt.unscheduled_count <= 0) return result;

  const targetItems = (selectedAttempt.unscheduled || []).slice(0, SINGLE_ENTRY_SWAP_MAX_TARGETS);
  if (targetItems.length === 0) return result;

  result.attempted = true;

  const sectionsById = new Map((ctx.sections || []).map((section) => [section.id, section]));
  let currentBlueprints = [...selectedAttempt.blueprints];
  let currentUnscheduled = [...selectedAttempt.unscheduled];
  const swapsApplied = [];

  for (const item of targetItems) {
    await assertNotCancelled(logId);

    const targetSection = sectionsById.get(item.section_id);
    if (!targetSection) continue;

    const targetSubject = getSubjectsForSection(targetSection, ctx.subjectsByCv, ctx.termSemester)
      .find((s) => s.id === item.subject_id);
    if (!targetSubject) continue;

    const candidateTeacherIds = new Set(
      (ctx.assignments || [])
        .filter((a) => a.subject_id === item.subject_id)
        .map((a) => a.teacher_id)
        .filter(Boolean)
    );
    if (candidateTeacherIds.size === 0) continue;

    // Group this attempt's own blueprints by (teacher, subject, section) so a
    // candidate "evict" always removes a whole existing placement atomically
    // — e.g. both the lecture and lab blueprint of a split_lec_lab subject —
    // never just one session part of it.
    const placementsByKey = new Map();
    for (const bp of currentBlueprints) {
      if (!candidateTeacherIds.has(bp.teacher_id)) continue;
      if (bp.section_id === targetSection.id) continue;

      const key = `${bp.teacher_id}|${bp.subject_id}|${bp.section_id}`;
      if (!placementsByKey.has(key)) {
        placementsByKey.set(key, {
          teacherId: bp.teacher_id,
          subjectId: bp.subject_id,
          sectionId: bp.section_id,
          blueprints: [],
        });
      }
      placementsByKey.get(key).blueprints.push(bp);
    }

    const candidatePlacements = [...placementsByKey.values()]
      .slice(0, SINGLE_ENTRY_SWAP_MAX_CANDIDATE_PLACEMENTS);

    for (const placement of candidatePlacements) {
      await assertNotCancelled(logId);

      const evictedSection = sectionsById.get(placement.sectionId);
      const evictedSubject = evictedSection
        ? getSubjectsForSection(evictedSection, ctx.subjectsByCv, ctx.termSemester)
            .find((s) => s.id === placement.subjectId)
        : null;
      if (!evictedSection || !evictedSubject) continue;

      const evictedSet = new Set(placement.blueprints);
      const remainingBlueprints = currentBlueprints.filter((bp) => !evictedSet.has(bp));
      const remainingProjected = [...workingEntries, ...remainingBlueprints.map(toProjectedEntry)];

      const targetResult = resolveWithFallback(
        targetSubject, targetSection, termId, targetSection.programs?.code || '',
        ctx.teachers, ctx.assignments, ctx.availability, ctx.venues,
        remainingProjected, patternResolverOptions, combineIdx(staticIdx, remainingProjected)
      );
      if (targetResult.blueprints.length === 0) continue;

      const afterTargetBlueprints = [...remainingBlueprints, ...targetResult.blueprints];
      const afterTargetProjected = [...workingEntries, ...afterTargetBlueprints.map(toProjectedEntry)];

      // Never re-place the evicted commitment onto a teacher already at their
      // own max_sections cap for it — same exclusion runQuotaRebalanceRescue
      // uses, applied here so this tier can't introduce a fresh quota
      // violation while rescuing an unscheduled item.
      const evictedExcludedTeacherIds = excludeTeachersAtCapForSubject(
        evictedSubject.id, afterTargetBlueprints, workingEntries, ctx.assignments
      );
      const evictedEligibleTeachers = (ctx.teachers || []).filter((t) => !evictedExcludedTeacherIds.has(t.id));

      const evictedResult = resolveWithFallback(
        evictedSubject, evictedSection, termId, evictedSection.programs?.code || '',
        evictedEligibleTeachers, ctx.assignments, ctx.availability, ctx.venues,
        afterTargetProjected, patternResolverOptions, combineIdx(staticIdx, afterTargetProjected)
      );
      if (evictedResult.blueprints.length === 0) continue;

      const mergedBlueprints = [...afterTargetBlueprints, ...evictedResult.blueprints];
      const mergedProjected = [...workingEntries, ...mergedBlueprints.map(toProjectedEntry)];
      const mergedConflictCount = detectAllConflicts(mergedProjected).length;
      if (mergedConflictCount > baselineConflictCount) continue;

      currentBlueprints = mergedBlueprints;
      currentUnscheduled = currentUnscheduled.filter(
        (u) => !(u.subject_id === item.subject_id && u.section_id === item.section_id)
      );
      swapsApplied.push({
        target_section: targetSection.section_code,
        target_subject: targetSubject.subject_code,
        evicted_section: evictedSection.section_code,
        evicted_subject: evictedSubject.subject_code,
      });
      break;
    }
  }

  if (swapsApplied.length === 0) {
    return result;
  }

  const mergedProjected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCount = detectAllConflicts(mergedProjected).length;

  const mergedAttempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    unscheduled: currentUnscheduled,
    unscheduled_count: currentUnscheduled.length,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCount,
    projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
    quota_violations: computeQuotaViolations(currentBlueprints, workingEntries, ctx.assignments, staticIdx),
  };

  result.applied = true;
  result.attempt = mergedAttempt;
  result.swaps = swapsApplied;

  const heuristicScore = getStrategyHeuristicScore(mergedAttempt.strategy_id, generationPressure);
  result.summary_entry = {
    ...toStrategySummary(mergedAttempt, false, heuristicScore),
    scoped_rebalance_type: 'single_entry_swap_rescue',
    rebalance_neighbors: swapsApplied.length,
  };

  return result;
}

// ── Quota rebalance rescue ───────────────────────────────────────
// Runs once the schedule is fully placed (0 unscheduled): finds any teacher
// still exceeding their configured max_sections for a subject and tries to
// hand off ONE of their extra sections to a different, eligible teacher for
// that same subject. Exists because full generation is deterministic — when
// two under-cap teachers are tied at the very first section of a shared
// subject, whoever wins that fair coin-flip locks in an imbalance no
// same-moment tie-break can undo (see selectBestTeacher's per-subject usage
// tie-break, which only helps once usage has already diverged). This tier
// picks up what's left: evict one over-cap placement, exclude that teacher
// from the re-placement search, and only keep the swap if a different
// teacher can genuinely take it without adding conflicts and without simply
// moving the violation onto someone else.
const QUOTA_REBALANCE_MAX_PAIRS = 10;
const QUOTA_REBALANCE_RESHUFFLE_MAX_COMMITMENTS = 6;
const QUOTA_REBALANCE_RESHUFFLE_MAX_TEACHERS = 15;
const QUOTA_REBALANCE_RESHUFFLE_MAX_COMMITMENT_PAIRS = 6;

// Whoever ends up re-teaching subjectId must actually have room for it —
// otherwise the resolver can "succeed" by landing on a teacher who's
// already at their own cap for that specific subject, which just moves the
// violation sideways instead of fixing it (confirmed via a real case:
// evicting Basilio's HECOSTCON commitments to make room for a HEWEST fix
// re-placed one of them onto Abigail Isidro, who was already at 2/2 for
// HECOSTCON, creating a brand-new 3/2 violation — net violation count
// unchanged, correctly rejected, but for a fixable reason). Same shape as
// the existing exclusion built for the primary target subject; reused here
// for every subject a reshuffle needs to re-place, not just the original
// target.
function excludeTeachersAtCapForSubject(subjectId, projectedBlueprints, workingEntries, assignments, extraExcludedIds = []) {
  const usage = new Map();
  for (const entry of [...projectedBlueprints, ...workingEntries]) {
    if (entry.subject_id !== subjectId || !entry.teacher_id || !entry.section_id) continue;
    if (!usage.has(entry.teacher_id)) usage.set(entry.teacher_id, new Set());
    usage.get(entry.teacher_id).add(entry.section_id);
  }
  const excluded = new Set(extraExcludedIds);
  for (const assignmentRow of (assignments || [])) {
    if (assignmentRow.subject_id !== subjectId) continue;
    const maxSections = Number(assignmentRow.max_sections);
    if (!Number.isFinite(maxSections) || maxSections <= 0) continue;
    const used = usage.get(assignmentRow.teacher_id)?.size || 0;
    if (used >= maxSections) excluded.add(assignmentRow.teacher_id);
  }
  return excluded;
}

// Pre-check so an over-cap pair with no possible fix skips straight past the
// expensive direct-placement + reshuffle search below, instead of running it
// and failing. Reuses excludeTeachersAtCapForSubject (uncapped rows are never
// excluded, so an uncapped qualified teacher always counts as "has room").
// Confirmed against a real production case — Lacsa/HECATMA, where the only
// other qualified teacher (HM2) was already at their own cap — this exact
// situation cost ~20s/run on a reshuffle search that could never succeed,
// every single run, until the underlying data was fixed. This check makes
// that kind of waste a one-line skip instead of a full search, regardless of
// whether the data gets fixed or not.
function hasQualifiedTeacherWithRoom(subjectId, excludeTeacherId, blueprints, workingEntries, assignments) {
  const excluded = excludeTeachersAtCapForSubject(subjectId, blueprints, workingEntries, assignments, [excludeTeacherId]);
  return (assignments || []).some(
    (a) => a.subject_id === subjectId && a.teacher_id !== excludeTeacherId && !excluded.has(a.teacher_id)
  );
}

async function runQuotaRebalanceRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  generationPressure,
  staticIdx,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    swaps: [],
    debug: [],
  };

  // Deliberately NOT gated on unscheduled_count === 0 (unlike the placement-
  // focused tiers before it in the pipeline): a run that never fully
  // resolves still commits whatever quota violations exist in its final
  // blueprints, and this is the only tier that fixes them. Nothing
  // downstream of this point tries to reduce unscheduled_count further, so
  // running here regardless doesn't cost the primary goal anything — it
  // only closes a gap where an unrelated stuck section used to leave real
  // over-cap violations uncorrected and invisible (detectAllConflicts
  // doesn't check max_sections at all).
  if (!selectedAttempt) return result;

  const sectionsById = new Map((ctx.sections || []).map((section) => [section.id, section]));
  const teachersById = new Map((ctx.teachers || []).map((teacher) => [teacher.id, teacher]));
  const teacherLabel = (teacherId) => {
    const teacher = teachersById.get(teacherId);
    return teacher ? `${teacher.first_name} ${teacher.last_name}` : teacherId;
  };

  let currentBlueprints = [...selectedAttempt.blueprints];

  const findOverCapPairs = (blueprints) => {
    const usageByKey = new Map();
    for (const entry of [...blueprints, ...workingEntries]) {
      if (!entry.teacher_id || !entry.subject_id || !entry.section_id) continue;
      const key = `${entry.teacher_id}|${entry.subject_id}`;
      if (!usageByKey.has(key)) usageByKey.set(key, new Set());
      usageByKey.get(key).add(entry.section_id);
    }

    const pairs = [];
    for (const [key, sectionSet] of usageByKey) {
      const [teacherId, subjectId] = key.split('|');
      const assignmentRow = (ctx.assignments || []).find(
        (a) => a.teacher_id === teacherId && a.subject_id === subjectId
      );
      const maxSections = Number(assignmentRow?.max_sections);
      if (Number.isFinite(maxSections) && maxSections > 0 && sectionSet.size > maxSections) {
        pairs.push({ teacherId, subjectId, sectionIds: [...sectionSet] });
      }
    }
    return pairs;
  };

  const overCapPairs = findOverCapPairs(currentBlueprints).slice(0, QUOTA_REBALANCE_MAX_PAIRS);
  if (overCapPairs.length === 0) return result;

  result.attempted = true;

  const swapsApplied = [];

  for (const pair of overCapPairs) {
    await assertNotCancelled(logId);

    const assignmentRow = (ctx.assignments || []).find(
      (a) => a.teacher_id === pair.teacherId && a.subject_id === pair.subjectId
    );
    const maxSections = Number(assignmentRow?.max_sections);
    if (!Number.isFinite(maxSections) || maxSections <= 0) continue;

    const candidateSectionIds = [...pair.sectionIds].sort((a, b) => String(a).localeCompare(String(b)));

    // A teacher can be over cap by more than one section (e.g. cap=1 with 3
    // sections already assigned to them) — overCapPairs is computed once,
    // upfront, so without this the loop used to fix exactly one excess
    // section per pair and move on, leaving the rest of the violation in
    // place. Keep working this SAME pair, re-checking actual usage from
    // scratch before each attempt (an earlier swap in this loop already
    // changed it), until back within cap or no candidate section is left to
    // try.
    for (const sectionId of candidateSectionIds) {
      await assertNotCancelled(logId);

      const currentUsage = new Set(
        [...currentBlueprints, ...workingEntries]
          .filter((e) => e.teacher_id === pair.teacherId && e.subject_id === pair.subjectId)
          .map((e) => e.section_id)
      );
      if (currentUsage.size <= maxSections) break; // back within cap — done with this pair
      if (!currentUsage.has(sectionId)) continue; // already moved earlier in this same loop

      const section = sectionsById.get(sectionId);
      if (!section) continue;

      const subject = getSubjectsForSection(section, ctx.subjectsByCv, ctx.termSemester)
        .find((s) => s.id === pair.subjectId);
      if (!subject) continue;

      result.debug.push(`[pair ${teacherLabel(pair.teacherId)}/${subject.subject_code}] attempt: section=${section.section_code}, usage=${currentUsage.size}, cap=${maxSections}`);

      if (!hasQualifiedTeacherWithRoom(pair.subjectId, pair.teacherId, currentBlueprints, workingEntries, ctx.assignments)) {
        result.debug.push(`  -> skipped: no other teacher qualified for ${subject.subject_code} has remaining capacity — reassignment cannot fix this, not attempting the search`);
        continue;
      }

      const violationsBefore = computeQuotaViolations(currentBlueprints, workingEntries, ctx.assignments, staticIdx);

      const evictedSet = new Set(
        currentBlueprints.filter(
          (bp) => bp.teacher_id === pair.teacherId && bp.subject_id === pair.subjectId && bp.section_id === sectionId
        )
      );
      if (evictedSet.size === 0) continue; // this placement is pre-existing (workingEntries), not ours to move

      const remainingBlueprints = currentBlueprints.filter((bp) => !evictedSet.has(bp));
      const remainingProjected = [...workingEntries, ...remainingBlueprints.map(toProjectedEntry)];

      // Excluding just pair.teacherId isn't enough when 3+ teachers share a
      // subject: the resolver could land on a DIFFERENT teacher who's also
      // already at their own cap (whoever's eligible for the first slot it
      // tries), "succeeding" with a swap that just moves the violation
      // sideways instead of fixing it — rejected below by the before/after
      // check, but silently, with no retry. Excluding every teacher already
      // at/over their own cap for this subject (not just this one) forces
      // the search toward a genuinely under-cap candidate on the first pass.
      const excludedTeacherIds = excludeTeachersAtCapForSubject(
        pair.subjectId, remainingBlueprints, workingEntries, ctx.assignments, [pair.teacherId]
      );
      const otherTeachers = (ctx.teachers || []).filter((t) => !excludedTeacherIds.has(t.id));

      let replacementResult = resolveWithFallback(
        subject, section, termId, section.programs?.code || '',
        otherTeachers, ctx.assignments, ctx.availability, ctx.venues,
        remainingProjected, patternResolverOptions, combineIdx(staticIdx, remainingProjected)
      );
      let baseForMerge = remainingBlueprints;
      let reshuffled = null;

      result.debug.push(`  direct placement (${otherTeachers.length} candidate teachers): ${replacementResult.blueprints.length > 0 ? 'SUCCESS -> ' + teacherLabel(replacementResult.blueprints[0]?.teacher_id) : 'failed'}`);

      // Direct placement failed — every still-eligible under-cap teacher's
      // EXISTING calendar has no room as-is. Before giving up, try opening
      // more of one of their weeks: evict ONE of their OTHER commitments (a
      // different subject entirely), retry the target subject, and — only if
      // that works — try re-placing the evicted commitment elsewhere too.
      // Same evict+retry shape as runSingleEntrySwapRescue, aimed at the
      // receiving teacher's own calendar instead of a venue occupant. Only
      // ever runs when the direct attempt above already failed, so this is
      // strictly additive — it can find a fix the simple version couldn't,
      // never take away one it already had.
      if (replacementResult.blueprints.length === 0) {
        // Blindly trying every teacher's unrelated commitments here was the
        // dominant cost in this tier (46.9s in one production run) — most
        // evictions can't possibly help unless the evicted teacher is
        // themselves qualified for the target subject (frees their own
        // time) or the eviction happens to free a venue a qualified teacher
        // needs. Try subject-qualified teachers first (small set, most
        // likely to matter), then the rest, capped so an unlucky case can't
        // blow the search open again.
        const qualifiedTeacherIds = new Set(
          (ctx.assignments || [])
            .filter((a) => a.subject_id === pair.subjectId)
            .map((a) => a.teacher_id)
        );
        const reshuffleTeachers = [
          ...otherTeachers.filter((t) => qualifiedTeacherIds.has(t.id)),
          ...otherTeachers.filter((t) => !qualifiedTeacherIds.has(t.id)),
        ].slice(0, QUOTA_REBALANCE_RESHUFFLE_MAX_TEACHERS);

        result.debug.push(`  reshuffle search: trying ${reshuffleTeachers.length} teachers (qualified-first), ${qualifiedTeacherIds.size} qualified for ${subject.subject_code}`);

        reshuffleSearch:
        for (const candidateTeacher of reshuffleTeachers) {
          const otherCommitments = new Map();
          for (const bp of remainingBlueprints) {
            if (bp.teacher_id !== candidateTeacher.id || bp.subject_id === pair.subjectId) continue;
            const key = `${bp.subject_id}|${bp.section_id}`;
            if (!otherCommitments.has(key)) otherCommitments.set(key, []);
            otherCommitments.get(key).push(bp);
          }

          let tried = 0;
          for (const [key, commitmentBps] of otherCommitments) {
            if (tried >= QUOTA_REBALANCE_RESHUFFLE_MAX_COMMITMENTS) break;
            tried += 1;
            await assertNotCancelled(logId);

            const [otherSubjectId, otherSectionId] = key.split('|');
            const otherSection = sectionsById.get(otherSectionId);
            const otherSubject = otherSection
              ? getSubjectsForSection(otherSection, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === otherSubjectId)
              : null;
            if (!otherSection || !otherSubject) continue;

            const commitmentSet = new Set(commitmentBps);
            const withoutCommitment = remainingBlueprints.filter((bp) => !commitmentSet.has(bp));
            const withoutCommitmentProjected = [...workingEntries, ...withoutCommitment.map(toProjectedEntry)];

            const retryResult = resolveWithFallback(
              subject, section, termId, section.programs?.code || '',
              otherTeachers, ctx.assignments, ctx.availability, ctx.venues,
              withoutCommitmentProjected, patternResolverOptions, combineIdx(staticIdx, withoutCommitmentProjected)
            );
            if (retryResult.blueprints.length === 0) continue;

            const afterTargetBlueprints = [...withoutCommitment, ...retryResult.blueprints];
            const afterTargetProjected = [...workingEntries, ...afterTargetBlueprints.map(toProjectedEntry)];
            const commitmentExcluded = excludeTeachersAtCapForSubject(
              otherSubjectId, afterTargetBlueprints, workingEntries, ctx.assignments
            );
            const commitmentTeachers = (ctx.teachers || []).filter((t) => !commitmentExcluded.has(t.id));
            const commitmentResult = resolveWithFallback(
              otherSubject, otherSection, termId, otherSection.programs?.code || '',
              commitmentTeachers, ctx.assignments, ctx.availability, ctx.venues,
              afterTargetProjected, patternResolverOptions, combineIdx(staticIdx, afterTargetProjected)
            );
            if (commitmentResult.blueprints.length === 0) continue;

            baseForMerge = withoutCommitment;
            replacementResult = { blueprints: [...retryResult.blueprints, ...commitmentResult.blueprints] };
            reshuffled = {
              teacher: teacherLabel(candidateTeacher.id),
              subject: otherSubject.subject_code,
              section: otherSection.section_code,
            };
            break reshuffleSearch;
          }

          // Single-commitment eviction already exhausted for this teacher —
          // some blocks (e.g. two back-to-back classes on the same day) need
          // BOTH evicted together before the target has room (confirmed via
          // a real case: Basilio's HPFORLANG1 + HECOSTCON, back-to-back on
          // the same day, jointly blocking a HEWEST slot that neither alone
          // was blocking). Bounded to same-day pairs only — that's the only
          // pattern that actually frees a contiguous window — and a small
          // pair cap, since this only runs as a last resort after the
          // cheaper single-eviction pass above already failed.
          const commitmentEntries = [...otherCommitments.entries()];
          const sameDayPairs = [];
          for (let i = 0; i < commitmentEntries.length; i++) {
            for (let j = i + 1; j < commitmentEntries.length; j++) {
              if (Number(commitmentEntries[i][1][0]?.day) === Number(commitmentEntries[j][1][0]?.day)) {
                sameDayPairs.push([commitmentEntries[i], commitmentEntries[j]]);
              }
            }
          }

          let pairTried = 0;
          for (const [[keyA, bpsA], [keyB, bpsB]] of sameDayPairs) {
            if (pairTried >= QUOTA_REBALANCE_RESHUFFLE_MAX_COMMITMENT_PAIRS) break;
            pairTried += 1;
            await assertNotCancelled(logId);

            const [subjectIdA, sectionIdA] = keyA.split('|');
            const [subjectIdB, sectionIdB] = keyB.split('|');
            const sectionA = sectionsById.get(sectionIdA);
            const sectionB = sectionsById.get(sectionIdB);
            const subjA = sectionA
              ? getSubjectsForSection(sectionA, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === subjectIdA)
              : null;
            const subjB = sectionB
              ? getSubjectsForSection(sectionB, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === subjectIdB)
              : null;
            if (!sectionA || !subjA || !sectionB || !subjB) continue;

            const evictedPairSet = new Set([...bpsA, ...bpsB]);
            const withoutPair = remainingBlueprints.filter((bp) => !evictedPairSet.has(bp));
            const withoutPairProjected = [...workingEntries, ...withoutPair.map(toProjectedEntry)];

            const pairRetryResult = resolveWithFallback(
              subject, section, termId, section.programs?.code || '',
              otherTeachers, ctx.assignments, ctx.availability, ctx.venues,
              withoutPairProjected, patternResolverOptions, combineIdx(staticIdx, withoutPairProjected)
            );
            if (pairRetryResult.blueprints.length === 0) continue;

            // Re-place BOTH evicted commitments — try both orderings, since
            // one's re-placement can consume the exact slot the other needs.
            let newBlueprints = null;
            for (const ordering of [[[subjA, sectionA], [subjB, sectionB]], [[subjB, sectionB], [subjA, sectionA]]]) {
              let candidateWorking = [...withoutPair, ...pairRetryResult.blueprints];
              let placed = [...pairRetryResult.blueprints];
              let orderOk = true;
              for (const [commSubject, commSection] of ordering) {
                const workingProjected = [...workingEntries, ...candidateWorking.map(toProjectedEntry)];
                const commExcluded = excludeTeachersAtCapForSubject(
                  commSubject.id, candidateWorking, workingEntries, ctx.assignments
                );
                const commTeachers = (ctx.teachers || []).filter((t) => !commExcluded.has(t.id));
                const commResult = resolveWithFallback(
                  commSubject, commSection, termId, commSection.programs?.code || '',
                  commTeachers, ctx.assignments, ctx.availability, ctx.venues,
                  workingProjected, patternResolverOptions, combineIdx(staticIdx, workingProjected)
                );
                if (commResult.blueprints.length === 0) { orderOk = false; break; }
                candidateWorking = [...candidateWorking, ...commResult.blueprints];
                placed = [...placed, ...commResult.blueprints];
              }
              if (orderOk) { newBlueprints = placed; break; }
            }
            if (!newBlueprints) continue;

            baseForMerge = withoutPair;
            replacementResult = { blueprints: newBlueprints };
            reshuffled = {
              teacher: teacherLabel(candidateTeacher.id),
              subject: `${subjA.subject_code} + ${subjB.subject_code}`,
              section: `${sectionA.section_code} + ${sectionB.section_code}`,
            };
            break reshuffleSearch;
          }
        }
      }

      if (replacementResult.blueprints.length === 0) {
        result.debug.push(`  -> no fix found for section=${section.section_code} (direct + reshuffle both failed), trying next candidate`);
        continue;
      }

      const mergedBlueprints = [...baseForMerge, ...replacementResult.blueprints];
      const mergedProjected = [...workingEntries, ...mergedBlueprints.map(toProjectedEntry)];
      const mergedConflictCount = detectAllConflicts(mergedProjected).length;
      if (mergedConflictCount > baselineConflictCount) {
        result.debug.push(`  -> REJECTED section=${section.section_code}: conflicts ${mergedConflictCount} > baseline ${baselineConflictCount}`);
        continue;
      }

      const violationsAfter = computeQuotaViolations(mergedBlueprints, workingEntries, ctx.assignments, staticIdx);
      if (violationsAfter >= violationsBefore) {
        const candidateDay = replacementResult.blueprints[0]?.day;
        const candidateVenue = replacementResult.blueprints[0]?.venue_id;
        const describeViolations = (blueprints) => {
          const usage = new Map();
          for (const e of [...blueprints, ...workingEntries]) {
            if (!e.teacher_id || !e.subject_id || !e.section_id) continue;
            const key = `${e.teacher_id}|${e.subject_id}`;
            if (!usage.has(key)) usage.set(key, new Set());
            usage.get(key).add(e.section_id);
          }
          const lines = [];
          for (const a of (ctx.assignments || [])) {
            const used = usage.get(`${a.teacher_id}|${a.subject_id}`)?.size || 0;
            if (a.max_sections && used > a.max_sections) {
              lines.push(`${teacherLabel(a.teacher_id)}/${a.subject_id.slice(0, 8)}:${used}>${a.max_sections}`);
            }
          }
          return lines;
        };
        result.debug.push(
          `  -> REJECTED section=${section.section_code}: violations ${violationsAfter} >= before ${violationsBefore}`
          + ` | candidate placed day=${candidateDay} venue=${candidateVenue}${reshuffled ? ' via reshuffle(' + reshuffled.subject + '/' + reshuffled.section + ' from ' + reshuffled.teacher + ')' : ''}`
          + ` | before:[${describeViolations(currentBlueprints).join(',')}] after:[${describeViolations(mergedBlueprints).join(',')}]`
        );
        continue;
      }

      currentBlueprints = mergedBlueprints;
      result.debug.push(`  -> APPLIED section=${section.section_code}: -> ${teacherLabel(replacementResult.blueprints[0]?.teacher_id)}${reshuffled ? ' (via reshuffle: evicted ' + reshuffled.subject + '/' + reshuffled.section + ' from ' + reshuffled.teacher + ')' : ''}`);
      swapsApplied.push({
        subject: subject.subject_code,
        section: section.section_code,
        from_teacher: teacherLabel(pair.teacherId),
        to_teacher: teacherLabel(replacementResult.blueprints[0]?.teacher_id),
        reshuffled,
      });
    }
  }

  if (swapsApplied.length === 0) {
    return result;
  }

  const mergedProjected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCount = detectAllConflicts(mergedProjected).length;

  const mergedAttempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCount,
    projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
    quota_violations: computeQuotaViolations(currentBlueprints, workingEntries, ctx.assignments, staticIdx),
  };

  result.applied = true;
  result.attempt = mergedAttempt;
  result.swaps = swapsApplied;

  const heuristicScore = getStrategyHeuristicScore(mergedAttempt.strategy_id, generationPressure);
  result.summary_entry = {
    ...toStrategySummary(mergedAttempt, false, heuristicScore),
    scoped_rebalance_type: 'quota_rebalance_rescue',
    rebalance_neighbors: swapsApplied.length,
  };

  return result;
}

// ── Early cutoff fallback (last resort) ───────────────────────────
// Runs dead last, after every other rescue tier, targeting only whatever is
// STILL unscheduled at that point. Retries each remaining item with the
// Early Start/Early End rule switched off, so a subject that could only be
// placed by breaking an opted-in teacher's cutoff gets placed anyway instead
// of staying empty — flagged on the resulting schedule_entries row
// (early_cutoff_flagged) for the admin to approve or reject later, rather
// than silently violating the rule with no record. Every other constraint
// (overlap, availability, max days/load, venue, conflict-safety) stays
// exactly as strict as normal; only the cutoff check itself is lifted, and
// only for this one last-chance attempt per item.
const EARLY_CUTOFF_FALLBACK_MAX_TARGETS = 20;

async function runEarlyCutoffFallbackRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  staticIdx,
}) {
  const result = { attempted: false, applied: false, attempt: selectedAttempt, placed: [] };

  if (!selectedAttempt || selectedAttempt.unscheduled_count <= 0) return result;
  // Nothing to relax if the cutoff isn't even configured, or no teacher has
  // opted in — every retry would behave identically to the strict pass that
  // already failed, so this would just waste time re-trying the same thing.
  if (!patternResolverOptions?.earlyDayCutoff) return result;
  const anyTeacherOptedIn = (ctx.teachers || []).some((t) => t.early_day_cutoff_enabled);
  if (!anyTeacherOptedIn) return result;

  const targets = (selectedAttempt.unscheduled || []).slice(0, EARLY_CUTOFF_FALLBACK_MAX_TARGETS);
  if (targets.length === 0) return result;

  result.attempted = true;

  const sectionsById = new Map((ctx.sections || []).map((s) => [s.id, s]));
  let currentBlueprints = [...selectedAttempt.blueprints];
  let currentUnscheduled = [...selectedAttempt.unscheduled];
  const placed = [];
  const relaxedOptions = { ...patternResolverOptions, earlyDayCutoff: null };

  for (const item of targets) {
    await assertNotCancelled(logId);

    const section = sectionsById.get(item.section_id);
    if (!section) continue;
    const subject = getSubjectsForSection(section, ctx.subjectsByCv, ctx.termSemester)
      .find((s) => s.id === item.subject_id);
    if (!subject) continue;

    const projected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
    const retryResult = resolveWithFallback(
      subject, section, termId, section.programs?.code || '',
      ctx.teachers, ctx.assignments, ctx.availability, ctx.venues,
      projected, relaxedOptions, combineIdx(staticIdx, projected)
    );
    if (retryResult.blueprints.length === 0) continue;

    const mergedBlueprints = [...currentBlueprints, ...retryResult.blueprints];
    const mergedProjected = [...workingEntries, ...mergedBlueprints.map(toProjectedEntry)];
    const mergedConflictCount = detectAllConflicts(mergedProjected).length;
    if (mergedConflictCount > baselineConflictCount) continue;

    // Tag only the specific session(s) that actually violate an opted-in
    // teacher's cutoff — not the whole placement, since e.g. only the lab
    // half of a split pattern might be the actual violator. A retry that
    // succeeds without tripping the rule at all just means it's a genuinely
    // clean placement found on this pass; nothing to flag, place it as-is.
    for (const bp of retryResult.blueprints) {
      const teacher = (ctx.teachers || []).find((t) => t.id === bp.teacher_id);
      if (!teacher?.early_day_cutoff_enabled) continue;
      const sameTeacherDayOther = mergedBlueprints
        .filter((other) => other !== bp && other.teacher_id === bp.teacher_id && Number(other.day) === Number(bp.day))
        .map((other) => ({ start_time: other.start_time, end_time: other.end_time }));
      const existingOccupied = getTeacherOccupiedSlots(bp.teacher_id, bp.day, workingEntries);
      const occupied = [...sameTeacherDayOther, ...existingOccupied];
      if (violatesEarlyDayCutoff(bp.start_time, bp.end_time, occupied, patternResolverOptions.earlyDayCutoff, patternResolverOptions.scheduleStart)) {
        bp.early_cutoff_flagged = true;
      }
    }

    currentBlueprints = mergedBlueprints;
    currentUnscheduled = currentUnscheduled.filter(
      (u) => !(u.subject_id === item.subject_id && u.section_id === item.section_id)
    );
    placed.push({ section: section.section_code, subject: subject.subject_code });
  }

  if (placed.length === 0) return result;

  const mergedProjectedFinal = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCountFinal = detectAllConflicts(mergedProjectedFinal).length;

  result.applied = true;
  result.placed = placed;
  result.attempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    unscheduled: currentUnscheduled,
    unscheduled_count: currentUnscheduled.length,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCountFinal,
    projected_conflicts_delta: Math.max(0, mergedConflictCountFinal - baselineConflictCount),
  };

  return result;
}

// ── Break overlap fallback (last resort) ──────────────────────────
// Runs right after the early-cutoff fallback above, targeting only whatever
// is STILL unscheduled at that point. Retries each remaining item with
// options.allowBreakOverride set true — but that flag alone changes
// nothing: checkTeacherEligibility (loadBalancer.js) only actually lifts the
// break check for a teacher who has separately opted in
// (teachers.break_override_enabled), so a teacher who hasn't opted in keeps
// every break fully enforced even during this retry. Same "flag only the
// session(s) that actually needed it" discipline as the cutoff fallback:
// a retry that succeeds without landing on anyone's break is just a clean
// placement, nothing to flag. Flagged on the resulting schedule_entries row
// (break_overlap_flagged) for the admin to approve or reject later.
const BREAK_OVERLAP_FALLBACK_MAX_TARGETS = 20;

async function runBreakOverlapFallbackRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  staticIdx,
}) {
  const result = { attempted: false, applied: false, attempt: selectedAttempt, placed: [] };

  if (!selectedAttempt || selectedAttempt.unscheduled_count <= 0) return result;
  // Nothing to relax if no teacher has opted in — every retry would behave
  // identically to the strict pass that already failed.
  const anyTeacherOptedIn = (ctx.teachers || []).some((t) => t.break_override_enabled);
  if (!anyTeacherOptedIn) return result;

  const targets = (selectedAttempt.unscheduled || []).slice(0, BREAK_OVERLAP_FALLBACK_MAX_TARGETS);
  if (targets.length === 0) return result;

  result.attempted = true;

  const sectionsById = new Map((ctx.sections || []).map((s) => [s.id, s]));
  let currentBlueprints = [...selectedAttempt.blueprints];
  let currentUnscheduled = [...selectedAttempt.unscheduled];
  const placed = [];
  const relaxedOptions = { ...patternResolverOptions, allowBreakOverride: true };

  for (const item of targets) {
    await assertNotCancelled(logId);

    const section = sectionsById.get(item.section_id);
    if (!section) continue;
    const subject = getSubjectsForSection(section, ctx.subjectsByCv, ctx.termSemester)
      .find((s) => s.id === item.subject_id);
    if (!subject) continue;

    const projected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
    const retryResult = resolveWithFallback(
      subject, section, termId, section.programs?.code || '',
      ctx.teachers, ctx.assignments, ctx.availability, ctx.venues,
      projected, relaxedOptions, combineIdx(staticIdx, projected)
    );
    if (retryResult.blueprints.length === 0) continue;

    const mergedBlueprints = [...currentBlueprints, ...retryResult.blueprints];
    const mergedProjected = [...workingEntries, ...mergedBlueprints.map(toProjectedEntry)];
    const mergedConflictCount = detectAllConflicts(mergedProjected).length;
    if (mergedConflictCount > baselineConflictCount) continue;

    // Tag only the specific session(s) that actually land on an opted-in
    // teacher's break — not the whole placement, since e.g. only the lab
    // half of a split pattern might be the actual violator.
    for (const bp of retryResult.blueprints) {
      const teacher = (ctx.teachers || []).find((t) => t.id === bp.teacher_id);
      if (!teacher?.break_override_enabled) continue;
      if (getOverlappingTeacherBreak(bp.teacher_id, bp.day, bp.start_time, bp.end_time, ctx.availability)) {
        bp.break_overlap_flagged = true;
      }
    }

    currentBlueprints = mergedBlueprints;
    currentUnscheduled = currentUnscheduled.filter(
      (u) => !(u.subject_id === item.subject_id && u.section_id === item.section_id)
    );
    placed.push({ section: section.section_code, subject: subject.subject_code });
  }

  if (placed.length === 0) return result;

  const mergedProjectedFinal = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCountFinal = detectAllConflicts(mergedProjectedFinal).length;

  result.applied = true;
  result.placed = placed;
  result.attempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    unscheduled: currentUnscheduled,
    unscheduled_count: currentUnscheduled.length,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCountFinal,
    projected_conflicts_delta: Math.max(0, mergedConflictCountFinal - baselineConflictCount),
  };

  return result;
}

// ── Room preference rescue ───────────────────────────────────────
// Runs once the schedule is fully placed (0 unscheduled): finds any entry
// whose teacher+subject has a configured preferred_venue_id
// (teacher_subject_assignments.preferred_venue_id) but landed somewhere
// else. Normal generation already tries the preferred venue first (see
// findAvailableVenueWithPreference) and only falls back when it's genuinely
// busy at that moment — this tier actively contests it: it finds whatever
// else is occupying the preferred venue at the exact day/time needed,
// evicts that placement, and tries to re-place it elsewhere. Only commits
// if the displaced class can be placed somewhere else without becoming
// unscheduled, without adding conflicts, and without breaking THAT class's
// own preferred-room match in the process — so preference satisfaction can
// only go up, never sideways. Driven entirely by the configured
// preferred_venue_id on whichever teacher+subject pairs have one set — no
// subject or teacher is special-cased.
const ROOM_PREFERENCE_RESCUE_MAX_TARGETS = 20;

async function runRoomPreferenceRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  generationPressure,
  staticIdx,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    swaps: [],
  };

  if (!selectedAttempt || selectedAttempt.unscheduled_count > 0) return result;

  const sectionsById = new Map((ctx.sections || []).map((section) => [section.id, section]));
  const teachersById = new Map((ctx.teachers || []).map((teacher) => [teacher.id, teacher]));
  const teacherLabel = (teacherId) => {
    const teacher = teachersById.get(teacherId);
    return teacher ? `${teacher.first_name} ${teacher.last_name}` : teacherId;
  };
  const preferredVenueByTeacherSubject = new Map(
    (ctx.assignments || [])
      .filter((a) => a.preferred_venue_id)
      .map((a) => [`${a.teacher_id}|${a.subject_id}`, a.preferred_venue_id])
  );
  if (preferredVenueByTeacherSubject.size === 0) return result;

  const placementKey = (bp) => `${bp.teacher_id}|${bp.subject_id}|${bp.section_id}|${bp.day}|${bp.start_time}`;

  let currentBlueprints = [...selectedAttempt.blueprints];

  const findMismatches = (blueprints) => blueprints.filter((bp) => {
    if (!bp.teacher_id || !bp.subject_id) return false;
    const preferredVenueId = preferredVenueByTeacherSubject.get(`${bp.teacher_id}|${bp.subject_id}`);
    return preferredVenueId && bp.venue_id !== preferredVenueId;
  });

  const mismatchKeys = findMismatches(currentBlueprints).slice(0, ROOM_PREFERENCE_RESCUE_MAX_TARGETS).map(placementKey);
  if (mismatchKeys.length === 0) return result;

  result.attempted = true;
  const swapsApplied = [];

  for (const wanterKey of mismatchKeys) {
    await assertNotCancelled(logId);

    const wanter = currentBlueprints.find((bp) => placementKey(bp) === wanterKey);
    if (!wanter) continue; // already moved as a side effect of an earlier swap this pass

    const preferredVenueId = preferredVenueByTeacherSubject.get(`${wanter.teacher_id}|${wanter.subject_id}`);
    if (!preferredVenueId || wanter.venue_id === preferredVenueId) continue;

    const blocker = currentBlueprints.find((bp) =>
      bp !== wanter &&
      bp.venue_id === preferredVenueId &&
      Number(bp.day) === Number(wanter.day) &&
      isTimeOverlap(bp.start_time, bp.end_time, wanter.start_time, wanter.end_time)
    );
    if (!blocker) {
      // Preferred venue has no blueprint on it at this slot. That used to be
      // dismissed as "not this tier's job", but it IS reachable and worth
      // taking: findAvailableVenueWithPreference only consults the preference
      // at the moment a session is first placed, and several tiers that run
      // before this one (split_lec_lab venue, quota rebalance) relocate
      // entries afterwards — a relocated entry can easily land in a different
      // room at a slot where its preferred room happens to be free.
      // Verify against the FULL projected schedule, not just blueprints:
      // workingEntries is non-empty for scoped regeneration, and a venue busy
      // there would be invisible to the blueprint-only scan above.
      const projectedNow = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
      const venueReallyFree = !projectedNow.some(
        (e) =>
          e.venue_id === preferredVenueId &&
          Number(e.day) === Number(wanter.day) &&
          !(e.section_id === wanter.section_id && e.subject_id === wanter.subject_id && e.start_time === wanter.start_time) &&
          isTimeOverlap(e.start_time, e.end_time, wanter.start_time, wanter.end_time)
      );
      if (!venueReallyFree) continue;

      // Straight venue reassignment — same teacher, section, day and time, so
      // no teacher/section conflict is possible and the venue is provably
      // free. Nothing to evict and nothing to re-place.
      currentBlueprints = currentBlueprints.map((bp) =>
        bp === wanter ? { ...bp, venue_id: preferredVenueId } : bp
      );
      swapsApplied.push({
        subject: getSubjectsForSection(sectionsById.get(wanter.section_id), ctx.subjectsByCv, ctx.termSemester)
          .find((s) => s.id === wanter.subject_id)?.subject_code || wanter.subject_id,
        section: sectionsById.get(wanter.section_id)?.section_code || wanter.section_id,
        teacher: teacherLabel(wanter.teacher_id),
        displaced_subject: null,
        displaced_section: null,
      });
      continue;
    }

    // Don't break the blocker's OWN preferred-room match to satisfy this one.
    const blockerPreferredVenueId = preferredVenueByTeacherSubject.get(`${blocker.teacher_id}|${blocker.subject_id}`);
    if (blockerPreferredVenueId && blockerPreferredVenueId === blocker.venue_id) continue;

    const blockerSection = sectionsById.get(blocker.section_id);
    const blockerSubject = blockerSection
      ? getSubjectsForSection(blockerSection, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === blocker.subject_id)
      : null;
    if (!blockerSection || !blockerSubject) continue;

    // Evict the blocker's WHOLE placement (both session parts if split_lec_lab),
    // not just the one overlapping row — mirrors runSingleEntrySwapRescue.
    const blockerFullKey = `${blocker.teacher_id}|${blocker.subject_id}|${blocker.section_id}`;
    const blockerSet = new Set(
      currentBlueprints.filter((bp) => `${bp.teacher_id}|${bp.subject_id}|${bp.section_id}` === blockerFullKey)
    );

    const movedWanter = { ...wanter, venue_id: preferredVenueId };
    const remainingBlueprints = currentBlueprints
      .filter((bp) => bp !== wanter && !blockerSet.has(bp))
      .concat(movedWanter);
    const remainingProjected = [...workingEntries, ...remainingBlueprints.map(toProjectedEntry)];

    // Same quota-cap exclusion as runQuotaRebalanceRescue — without it this
    // tier can re-place an evicted blocker onto a teacher already at their
    // max_sections cap for that subject, creating a violation nothing
    // downstream would catch (this tier runs after quota rebalance).
    const blockerExcludedTeacherIds = excludeTeachersAtCapForSubject(
      blockerSubject.id, remainingBlueprints, workingEntries, ctx.assignments
    );
    const blockerEligibleTeachers = (ctx.teachers || []).filter((t) => !blockerExcludedTeacherIds.has(t.id));

    const blockerResult = resolveWithFallback(
      blockerSubject, blockerSection, termId, blockerSection.programs?.code || '',
      blockerEligibleTeachers, ctx.assignments, ctx.availability, ctx.venues,
      remainingProjected, patternResolverOptions, combineIdx(staticIdx, remainingProjected)
    );
    if (blockerResult.blueprints.length === 0) continue;

    const mergedBlueprints = [...remainingBlueprints, ...blockerResult.blueprints];
    const mergedProjected = [...workingEntries, ...mergedBlueprints.map(toProjectedEntry)];
    const mergedConflictCount = detectAllConflicts(mergedProjected).length;
    if (mergedConflictCount > baselineConflictCount) continue;

    currentBlueprints = mergedBlueprints;
    swapsApplied.push({
      subject: getSubjectsForSection(sectionsById.get(wanter.section_id), ctx.subjectsByCv, ctx.termSemester)
        .find((s) => s.id === wanter.subject_id)?.subject_code || wanter.subject_id,
      section: sectionsById.get(wanter.section_id)?.section_code || wanter.section_id,
      teacher: teacherLabel(wanter.teacher_id),
      displaced_subject: blockerSubject.subject_code,
      displaced_section: blockerSection.section_code,
    });
  }

  if (swapsApplied.length === 0) {
    return result;
  }

  const mergedProjected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCount = detectAllConflicts(mergedProjected).length;

  const mergedAttempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCount,
    projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
    quota_violations: computeQuotaViolations(currentBlueprints, workingEntries, ctx.assignments, staticIdx),
  };

  result.applied = true;
  result.attempt = mergedAttempt;
  result.swaps = swapsApplied;

  const heuristicScore = getStrategyHeuristicScore(mergedAttempt.strategy_id, generationPressure);
  result.summary_entry = {
    ...toStrategySummary(mergedAttempt, false, heuristicScore),
    scoped_rebalance_type: 'room_preference_rescue',
    rebalance_neighbors: swapsApplied.length,
  };

  return result;
}

// ── Max teaching days rescue ──────────────────────────────────────
// resolveWithFallback's Pass 2 (see above) deliberately relaxes a teacher's
// max_teaching_days rather than leave a subject unscheduled — a reasonable
// trade in the moment, but nothing afterward ever revisits that trade once
// the rest of the schedule has settled, even when a fix has since become
// possible (e.g. an earlier rescue tier freed up room elsewhere). This tier
// is that revisit: for each teacher over their day cap, try to walk their
// least-loaded "extra" day back off entirely by relocating every entry on
// it onto one of the teacher's OTHER already-used days — never a new day,
// or nothing was actually gained. Only ever runs after everything else, and
// only keeps a move if the whole day empties out and detectAllConflicts
// doesn't get worse, so it's strictly additive like every other tier here.
const MAX_TEACHING_DAYS_RESCUE_MAX_TEACHERS = 5;

function findTeacherMaxDaysViolations(blueprints, workingEntries, teachersById) {
  const daysByTeacher = new Map();
  for (const entry of [...blueprints, ...workingEntries]) {
    if (!entry.teacher_id) continue;
    if (!daysByTeacher.has(entry.teacher_id)) daysByTeacher.set(entry.teacher_id, new Set());
    daysByTeacher.get(entry.teacher_id).add(Number(entry.day));
  }
  const violations = [];
  for (const [teacherId, days] of daysByTeacher) {
    const cap = Number(teachersById.get(teacherId)?.max_teaching_days);
    if (!Number.isFinite(cap) || cap <= 0 || days.size <= cap) continue;
    violations.push({ teacherId, cap });
  }
  return violations;
}

// Only the BSIT/BSHM lab pool is nameable authoritatively here (via
// getSplitLecLabVenueCandidates, same helper runSplitLecLabVenueRescue
// uses) — this is deliberately scoped to that one case, not a general
// venue-blocked handler; extend it if a future case shows the lecture side
// needs the same treatment. Every room in candidateVenues must already be
// occupied at (day, slot) or findAvailableVenue would have succeeded
// without needing this at all, so evicting all of them and retrying is
// always the right move once we're here — same multi-eviction +
// permutation shape as runSplitLecLabVenueRescue, just parameterized for a
// caller that already knows who's moving in (no resolveWithFallback needed
// for that half).
function tryEvictLabBlockersAndPlace({
  day, slot, candidateVenues, workingBlueprints, workingEntries, ctx, staticIdx, patternResolverOptions, termId,
  incomingEntry,
}) {
  if (!candidateVenues || candidateVenues.length === 0) return null;
  const candidateVenueIds = new Set(candidateVenues.map((v) => v.id));

  const blockers = workingBlueprints.filter((bp) =>
    candidateVenueIds.has(bp.venue_id) &&
    Number(bp.day) === Number(day) &&
    isTimeOverlap(bp.start_time, bp.end_time, slot.start, slot.end)
  );
  if (blockers.length === 0 || blockers.length > candidateVenueIds.size) return null;

  const sectionsById = new Map((ctx.sections || []).map((s) => [s.id, s]));
  const blockerGroups = new Map();
  for (const blocker of blockers) {
    const blockerSection = sectionsById.get(blocker.section_id);
    const blockerSubject = blockerSection
      ? getSubjectsForSection(blockerSection, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === blocker.subject_id)
      : null;
    if (!blockerSection || !blockerSubject) return null;
    const key = `${blocker.teacher_id}|${blocker.subject_id}|${blocker.section_id}`;
    if (!blockerGroups.has(key)) blockerGroups.set(key, { section: blockerSection, subject: blockerSubject });
  }

  const blockerKeySet = new Set(blockerGroups.keys());
  const evictedSet = new Set(
    workingBlueprints.filter((bp) => blockerKeySet.has(`${bp.teacher_id}|${bp.subject_id}|${bp.section_id}`))
  );
  const remainingBlueprints = workingBlueprints.filter((bp) => !evictedSet.has(bp));

  // Reserve the slot incomingEntry is about to take BEFORE re-placing the
  // evicted blockers below — otherwise resolveWithFallback has no way of
  // knowing this slot is spoken for, and can legitimately re-place an
  // evicted blocker right back into the exact spot it just vacated,
  // creating a genuine double-booking once both land in the final result
  // (confirmed via a real case: SAM 413/BSIT 4-B got evicted to make room
  // for CSS 113, then re-placed straight back into the same day/time/venue
  // CSS 113 was about to take). The placeholder itself is stripped back out
  // before returning — the caller adds the real moved entry separately.
  const freedVenueId = candidateVenues[0].id;
  const reservedPlaceholder = { ...incomingEntry, day, start_time: slot.start, end_time: slot.end, venue_id: freedVenueId };
  const baseWithReservation = [...remainingBlueprints, reservedPlaceholder];

  const groupList = [...blockerGroups.values()];
  const orderings = groupList.length <= 4 ? permute(groupList) : [groupList];

  for (const ordering of orderings) {
    let candidateWorking = [...baseWithReservation];
    let orderSucceeded = true;
    const labels = [];
    for (const group of ordering) {
      const workingProjected = [...workingEntries, ...candidateWorking.map(toProjectedEntry)];
      const groupExcludedTeacherIds = excludeTeachersAtCapForSubject(
        group.subject.id, candidateWorking, workingEntries, ctx.assignments
      );
      const groupEligibleTeachers = (ctx.teachers || []).filter((t) => !groupExcludedTeacherIds.has(t.id));
      const groupResult = resolveWithFallback(
        group.subject, group.section, termId, group.section.programs?.code || '',
        groupEligibleTeachers, ctx.assignments, ctx.availability, ctx.venues,
        workingProjected, patternResolverOptions, combineIdx(staticIdx, workingProjected)
      );
      if (groupResult.blueprints.length === 0) { orderSucceeded = false; break; }
      candidateWorking = [...candidateWorking, ...groupResult.blueprints];
      labels.push(`${group.subject.subject_code} (${group.section.section_code})`);
    }
    if (orderSucceeded) {
      return {
        freedVenueId,
        updatedWorkingBlueprints: candidateWorking.filter((bp) => bp !== reservedPlaceholder),
        displacedLabels: labels,
      };
    }
  }
  return null;
}

async function runMaxTeachingDaysRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  generationPressure,
  staticIdx,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    swaps: [],
    debug: [],
  };

  if (!selectedAttempt || selectedAttempt.unscheduled_count > 0) return result;

  const teachersById = new Map((ctx.teachers || []).map((t) => [t.id, t]));
  const sectionsById = new Map((ctx.sections || []).map((s) => [s.id, s]));
  const teacherLabel = (teacherId) => {
    const t = teachersById.get(teacherId);
    return t ? `${t.first_name} ${t.last_name}` : teacherId;
  };

  let currentBlueprints = [...selectedAttempt.blueprints];

  const violations = findTeacherMaxDaysViolations(currentBlueprints, workingEntries, teachersById)
    .slice(0, MAX_TEACHING_DAYS_RESCUE_MAX_TEACHERS);
  if (violations.length === 0) return result;

  result.attempted = true;
  const swapsApplied = [];

  for (const violation of violations) {
    await assertNotCancelled(logId);
    const { teacherId, cap } = violation;

    // Recompute fresh — an earlier violation's fix in this same loop may
    // have already changed this teacher's footprint as a side effect.
    const entriesByDay = new Map();
    for (const bp of currentBlueprints) {
      if (bp.teacher_id !== teacherId) continue;
      const d = Number(bp.day);
      if (!entriesByDay.has(d)) entriesByDay.set(d, []);
      entriesByDay.get(d).push(bp);
    }
    const fixedDays = new Set();
    for (const e of workingEntries) {
      if (e.teacher_id === teacherId) fixedDays.add(Number(e.day));
    }
    const allDays = new Set([...entriesByDay.keys(), ...fixedDays]);
    if (allDays.size <= cap) continue; // already resolved as a side effect

    result.debug.push(`[${teacherLabel(teacherId)}] over cap: ${allDays.size} days used, cap=${cap}, movable entries on ${entriesByDay.size} day(s)`);

    // Try evacuating the lightest movable day first (fewest entries to
    // relocate), then the next-lightest, etc.
    const evacuationOrder = [...entriesByDay.keys()].sort(
      (a, b) => entriesByDay.get(a).length - entriesByDay.get(b).length
    );

    let fixedThisTeacher = false;
    for (const extraDay of evacuationOrder) {
      if (fixedThisTeacher) break;
      await assertNotCancelled(logId);

      const entriesToMove = entriesByDay.get(extraDay);
      const keepDays = [...allDays].filter((d) => d !== extraDay);
      result.debug.push(`  trying to evacuate day ${extraDay} (${entriesToMove.length} entries) onto days [${keepDays.join(',')}]`);

      let workingBlueprints = currentBlueprints;
      const movedLabels = [];
      let allMoved = true;

      for (const entry of entriesToMove) {
        const section = sectionsById.get(entry.section_id);
        const subject = section
          ? getSubjectsForSection(section, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === entry.subject_id)
          : null;
        if (!section || !subject) { allMoved = false; break; }

        const durationHours = (timeToMinutes(entry.end_time) - timeToMinutes(entry.start_time)) / 60;
        let moved = null;
        let evictionBase = null; // set when a venue eviction changed more than just this entry
        let evictionLabels = [];
        const perDayTrace = [];

        // Split patterns (split_lec_lab, split_lecture_only) require their
        // two session-part rows on DIFFERENT days by design (see
        // resolveSplitLecLab's explicit secondaryDay filter) — this tier
        // moves one row at a time and has no other way to know a sibling
        // row exists, so without this it can silently land both halves on
        // the same day (confirmed via a real case: CSS 113/BSIT 1-B ending
        // up with both its lecture and lab on day 5). Exclude every day a
        // same teacher+subject+section row already sits on, for ANY
        // pattern — two rows of the identical subject+section were placed
        // as separate entries in the first place because they belong on
        // separate days; collapsing them onto one is never correct.
        const siblingDays = new Set(
          [...workingBlueprints, ...workingEntries]
            .filter((e) =>
              e !== entry &&
              e.teacher_id === entry.teacher_id &&
              e.subject_id === entry.subject_id &&
              e.section_id === entry.section_id
            )
            .map((e) => Number(e.day))
        );
        const keepDaysForEntry = keepDays.filter((d) => !siblingDays.has(d));

        for (const candidateDay of keepDaysForEntry) {
          const withoutEntry = workingBlueprints.filter((bp) => bp !== entry);
          const projectedEntries = [...workingEntries, ...withoutEntry.map(toProjectedEntry)];
          const dayIdx = combineIdx(staticIdx, projectedEntries);

          if (!isDayAllowedForSection(section, candidateDay, projectedEntries, {}, dayIdx)) {
            perDayTrace.push(`d${candidateDay}:section-day-cap`);
            continue;
          }

          const occupied = getSectionOccupied(section.id, candidateDay, projectedEntries, dayIdx);
          const freeSlots = findFreeSlots(durationHours, occupied, patternResolverOptions?.scheduleEnd, patternResolverOptions?.scheduleStart, patternResolverOptions?.onTheHourOnly);
          if (freeSlots.length === 0) {
            perDayTrace.push(`d${candidateDay}:no-free-section-slot`);
            continue;
          }

          let eligibleCount = 0;
          let venueBlockedCount = 0;

          for (const slot of freeSlots) {
            const teacher = teachersById.get(teacherId);
            const eligibility = checkTeacherEligibility(
              teacher, subject, candidateDay, slot.start, slot.end, termId,
              ctx.assignments, ctx.availability, projectedEntries,
              { ...patternResolverOptions, sectionId: section.id }, dayIdx
            );
            if (!eligibility.eligible) continue;
            eligibleCount += 1;

            const venue = findAvailableVenue(
              subject, section, entry.session_part || 'lecture', section.programs?.code || '', section.program_id,
              candidateDay, slot.start, slot.end, ctx.venues, projectedEntries, dayIdx
            );
            if (!venue) {
              venueBlockedCount += 1;

              // Only the BSIT/BSHM lab pool is nameable authoritatively —
              // every room in it must already be occupied right now or
              // findAvailableVenue would have succeeded on its own, so
              // evicting is always the right move once we're here.
              if (entry.session_part === 'lab') {
                const candidateVenues = getSplitLecLabVenueCandidates(section.programs?.code || '', ctx.venues);
                const evictionResult = tryEvictLabBlockersAndPlace({
                  day: candidateDay, slot, candidateVenues,
                  workingBlueprints: withoutEntry, workingEntries, ctx, staticIdx, patternResolverOptions, termId,
                  incomingEntry: entry,
                });
                if (evictionResult) {
                  moved = { ...entry, day: candidateDay, start_time: slot.start, end_time: slot.end, venue_id: evictionResult.freedVenueId };
                  evictionBase = evictionResult.updatedWorkingBlueprints;
                  evictionLabels = evictionResult.displacedLabels;
                  break;
                }
              }

              if (!result._venueDebugLogged) {
                result._venueDebugLogged = true;
                const req = getVenueRequirements(subject, entry.session_part || 'lecture', section.programs?.code || '');
                const rawCandidates = (ctx.venues || []).filter(
                  (v) => v.is_active && v.venue_type === req?.venue_type
                );
                result.debug.push(`    [venue-debug] subject_type=${subject.subject_type} session_part=${entry.session_part} programCode="${section.programs?.code}" req.venue_type=${req?.venue_type} req.venue_subtype=${req?.venue_subtype} raw-active-venues-of-that-type=${rawCandidates.length} (${rawCandidates.map((v) => v.name).join(',')})`);
              }
              continue;
            }

            moved = { ...entry, day: candidateDay, start_time: slot.start, end_time: slot.end, venue_id: venue.id };
            break;
          }
          if (moved) break;
          perDayTrace.push(`d${candidateDay}:${freeSlots.length}free/${eligibleCount}eligible/${venueBlockedCount}venue-blocked`);
        }

        if (!moved) {
          allMoved = false;
          result.debug.push(`    -> FAILED to relocate ${subject.subject_code} (${section.section_code}) [${durationHours}h]: ${perDayTrace.join(', ')}`);
          break;
        }
        workingBlueprints = (evictionBase || workingBlueprints).filter((bp) => bp !== entry).concat(moved);
        movedLabels.push(
          `${subject.subject_code} (${section.section_code}) day ${extraDay} -> day ${moved.day}`
          + (evictionLabels.length > 0 ? ` (evicted ${evictionLabels.join(', ')})` : '')
        );
      }

      if (!allMoved) continue; // this day can't be fully evacuated — try the next-lightest

      const mergedProjected = [...workingEntries, ...workingBlueprints.map(toProjectedEntry)];
      const mergedConflictCount = detectAllConflicts(mergedProjected).length;
      if (mergedConflictCount > baselineConflictCount) {
        result.debug.push(`    -> REJECTED evacuating day ${extraDay}: conflicts ${mergedConflictCount} > baseline ${baselineConflictCount}`);
        continue;
      }

      currentBlueprints = workingBlueprints;
      result.debug.push(`    -> APPLIED: evacuated day ${extraDay} (${movedLabels.join('; ')})`);
      swapsApplied.push({
        teacher: teacherLabel(teacherId),
        evacuated_day: extraDay,
        moves: movedLabels,
      });
      fixedThisTeacher = true;
    }
  }

  if (swapsApplied.length === 0) {
    return result;
  }

  const mergedProjected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCount = detectAllConflicts(mergedProjected).length;

  const mergedAttempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCount,
    projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
    quota_violations: computeQuotaViolations(currentBlueprints, workingEntries, ctx.assignments, staticIdx),
  };

  result.applied = true;
  result.attempt = mergedAttempt;
  result.swaps = swapsApplied;

  const heuristicScore = getStrategyHeuristicScore(mergedAttempt.strategy_id, generationPressure);
  result.summary_entry = {
    ...toStrategySummary(mergedAttempt, false, heuristicScore),
    scoped_rebalance_type: 'max_teaching_days_rescue',
    rebalance_neighbors: swapsApplied.length,
  };

  return result;
}

// ── Venue congestion rescue ──────────────────────────────────────
// Last resort for a genuinely unscheduled single-block subject (single_day,
// combined_lec_lab, or PE) whose diagnostics show teacher and section both
// have room but venue=0 everywhere: some other class is simply occupying
// every compatible room at the only time that works — the same shape of
// problem runFullTermNeighborRescue and runSingleEntrySwapRescue solve for a
// STUCK TEACHER's own schedule, just caused by an unrelated class's venue
// instead. Finds the first (day, slot) where the section and a qualified
// teacher are genuinely free, looks at what's actually sitting in a
// compatible venue there, evicts that one placement, and tries to place
// both it and the stuck subject. Only commits if the evicted class finds a
// new placement (never creates a fresh unscheduled item) and conflicts
// don't increase. Deliberately scoped to single-block patterns — a
// split_lec_lab subject's two-part search is a separate, harder
// coordination problem the earlier rescue tiers already cover differently.
const VENUE_CONGESTION_RESCUE_MAX_TARGETS = 8;

function getSingleBlockShape(item) {
  if (item.subject_type === 'pe') return { durationHours: 2, sessionPart: 'pe' };
  if (item.delivery_pattern === 'single_day') return { durationHours: 3, sessionPart: 'lecture' };
  if (item.delivery_pattern === 'combined_lec_lab') return { durationHours: 5, sessionPart: 'combined' };
  return null;
}

async function runVenueCongestionRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  generationPressure,
  staticIdx,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    swaps: [],
  };

  if (!selectedAttempt || selectedAttempt.unscheduled_count <= 0) return result;

  const targets = (selectedAttempt.unscheduled || [])
    .filter((item) => getSingleBlockShape(item) !== null)
    .slice(0, VENUE_CONGESTION_RESCUE_MAX_TARGETS);
  if (targets.length === 0) return result;

  result.attempted = true;

  const sectionsById = new Map((ctx.sections || []).map((section) => [section.id, section]));

  let currentBlueprints = [...selectedAttempt.blueprints];
  let currentUnscheduled = [...selectedAttempt.unscheduled];
  const swapsApplied = [];

  for (const item of targets) {
    await assertNotCancelled(logId);

    const section = sectionsById.get(item.section_id);
    if (!section) continue;

    const subject = getSubjectsForSection(section, ctx.subjectsByCv, ctx.termSemester)
      .find((s) => s.id === item.subject_id);
    if (!subject) continue;

    const shape = getSingleBlockShape(item);
    const qualifiedTeacherIds = new Set(
      (ctx.assignments || []).filter((a) => a.subject_id === subject.id).map((a) => a.teacher_id)
    );
    if (qualifiedTeacherIds.size === 0) continue;

    const req = getVenueRequirements(subject, shape.sessionPart, section.programs?.code || '');
    if (!req) continue;
    const compatibleVenueIds = new Set(
      (ctx.venues || [])
        .filter((v) => v.is_active && v.venue_type === req.venue_type && (!req.venue_subtype || v.venue_subtype === req.venue_subtype))
        .map((v) => v.id)
    );
    if (compatibleVenueIds.size === 0) continue;

    const allowedDays = getAllowedDaysForSection(section);
    let swapped = false;

    for (const day of allowedDays) {
      if (swapped) break;
      await assertNotCancelled(logId);

      const projectedEntries = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
      const dayIdx = combineIdx(staticIdx, projectedEntries);
      if (!isDayAllowedForSection(section, day, projectedEntries, {}, dayIdx)) continue;

      const occupied = getSectionOccupied(section.id, day, projectedEntries, dayIdx);
      const freeSlots = findFreeSlots(shape.durationHours, occupied, patternResolverOptions?.scheduleEnd, patternResolverOptions?.scheduleStart, patternResolverOptions?.onTheHourOnly);

      for (const slot of freeSlots) {
        if (swapped) break;

        // Pass patternResolverOptions here, not {} — it already carries
        // ignoreMaxLoad: true (PATTERN_RESOLVER_OPTIONS' system-wide default,
        // same as every normal placement uses), and a sole-qualified teacher
        // already at their max_load_units is exactly the kind of edge case
        // this tier exists to rescue. A bare {} silently re-enables that hard
        // cap just for this eligibility check, rejecting a teacher the rest
        // of generation would have accepted.
        const eligibleTeacher = (ctx.teachers || []).find((t) =>
          qualifiedTeacherIds.has(t.id) &&
          checkTeacherEligibility(
            t, subject, day, slot.start, slot.end, termId, ctx.assignments, ctx.availability, projectedEntries,
            { ...patternResolverOptions, sectionId: section.id }, dayIdx
          ).eligible
        );
        if (!eligibleTeacher) continue;

        // Section and a qualified teacher are both free here — since this
        // subject is still unscheduled, a compatible venue must be busy at
        // every one of these slots, or a normal pass would already have used it.
        const blocker = currentBlueprints.find((bp) =>
          compatibleVenueIds.has(bp.venue_id) &&
          Number(bp.day) === Number(day) &&
          isTimeOverlap(bp.start_time, bp.end_time, slot.start, slot.end)
        );
        if (!blocker) continue; // a compatible venue really is free — not this tier's job to guess why it wasn't used

        const blockerSection = sectionsById.get(blocker.section_id);
        const blockerSubject = blockerSection
          ? getSubjectsForSection(blockerSection, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === blocker.subject_id)
          : null;
        if (!blockerSection || !blockerSubject) continue;

        const blockerFullKey = `${blocker.teacher_id}|${blocker.subject_id}|${blocker.section_id}`;
        const blockerSet = new Set(
          currentBlueprints.filter((bp) => `${bp.teacher_id}|${bp.subject_id}|${bp.section_id}` === blockerFullKey)
        );
        const remainingBlueprints = currentBlueprints.filter((bp) => !blockerSet.has(bp));
        const remainingProjected = [...workingEntries, ...remainingBlueprints.map(toProjectedEntry)];
        const remainingIdx = combineIdx(staticIdx, remainingProjected);

        const freeVenue = [...compatibleVenueIds]
          .map((id) => (ctx.venues || []).find((v) => v.id === id))
          .find((v) => v && isVenueFree(v.id, day, slot.start, slot.end, remainingProjected, remainingIdx));
        if (!freeVenue) continue;

        const targetBlueprint = makeBlueprint(subject, section, eligibleTeacher, freeVenue, day, slot.start, slot.end, shape.sessionPart);
        const withTargetPlaced = [...remainingBlueprints, targetBlueprint];
        const withTargetProjected = [...workingEntries, ...withTargetPlaced.map(toProjectedEntry)];

        const blockerExcludedTeacherIds = excludeTeachersAtCapForSubject(
          blockerSubject.id, withTargetPlaced, workingEntries, ctx.assignments
        );
        const blockerEligibleTeachers = (ctx.teachers || []).filter((t) => !blockerExcludedTeacherIds.has(t.id));

        const blockerResult = resolveWithFallback(
          blockerSubject, blockerSection, termId, blockerSection.programs?.code || '',
          blockerEligibleTeachers, ctx.assignments, ctx.availability, ctx.venues,
          withTargetProjected, patternResolverOptions, combineIdx(staticIdx, withTargetProjected)
        );
        if (blockerResult.blueprints.length === 0) continue;

        const mergedBlueprints = [...withTargetPlaced, ...blockerResult.blueprints];
        const mergedProjected = [...workingEntries, ...mergedBlueprints.map(toProjectedEntry)];
        const mergedConflictCount = detectAllConflicts(mergedProjected).length;
        if (mergedConflictCount > baselineConflictCount) continue;

        currentBlueprints = mergedBlueprints;
        currentUnscheduled = currentUnscheduled.filter(
          (u) => !(u.subject_id === item.subject_id && u.section_id === item.section_id)
        );
        swapsApplied.push({
          subject: subject.subject_code,
          section: section.section_code,
          displaced_subject: blockerSubject.subject_code,
          displaced_section: blockerSection.section_code,
        });
        swapped = true;
      }
    }
  }

  if (swapsApplied.length === 0) {
    return result;
  }

  const mergedProjected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCount = detectAllConflicts(mergedProjected).length;

  const mergedAttempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    unscheduled: currentUnscheduled,
    unscheduled_count: currentUnscheduled.length,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCount,
    projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
    quota_violations: computeQuotaViolations(currentBlueprints, workingEntries, ctx.assignments, staticIdx),
  };

  result.applied = true;
  result.attempt = mergedAttempt;
  result.swaps = swapsApplied;

  const heuristicScore = getStrategyHeuristicScore(mergedAttempt.strategy_id, generationPressure);
  result.summary_entry = {
    ...toStrategySummary(mergedAttempt, false, heuristicScore),
    scoped_rebalance_type: 'venue_congestion_rescue',
    rebalance_neighbors: swapsApplied.length,
  };

  return result;
}

// ── Split lec/lab venue rescue ────────────────────────────────────
// Companion to runVenueCongestionRescue, for the one shape that tier
// deliberately excludes: split_lec_lab. A stuck split_lec_lab subject can
// have teacher and section both genuinely free, but every compatible venue
// (typically a scarce Computer Lab pool, only 2 rooms) already booked by
// unrelated classes at every workable slot — the same "something else is
// sitting on the only open room" problem runVenueCongestionRescue solves for
// single-block subjects, just for a two-part pattern.
//
// Two earlier passes at this tier are worth recording since the failure
// modes weren't obvious upfront:
// 1. First pass filtered candidate venues by venue_type/venue_subtype
//    directly — silently wrong for BSIT computer labs, whose real matching
//    (findAvailableVenue's BSIT-lab branch) is name-based
//    (isBSITComputerLabVenueName), not venue_subtype-based. Found nothing.
// 2. Second pass deferred to findAvailableVenue correctly, but evicted only
//    ONE blocker at a time. The real case (BSIT 3-A ITELEC 4, teacher
//    Herrera) has exactly 2 computer labs, and at Herrera's one viable
//    teacher+section-free slot BOTH were occupied simultaneously by
//    different, unrelated teachers — freeing just one still left the other
//    blocking, so every single-eviction trial failed, at real cost (22-26s
//    for zero effect).
// This version evicts every blocker occupying a compatible venue at the slot
// together (bounded by how many such venues exist — 2 for BSIT/BSHM labs —
// so never unbounded), using the same authoritative venue-list functions
// findAvailableVenue itself calls for the branches this tier can reach
// (getComputerLabs for BSIT lab, getBSHMLabVenues for BSHM lab), so it can
// never drift out of sync with real matching again. Re-places each evicted
// placement one at a time afterward, folding each success into the working
// set before trying the next, so they can't collide with each other. Only
// commits if the target AND every evicted placement all find a new spot and
// conflicts don't increase.
const SPLIT_LEC_LAB_VENUE_RESCUE_ENABLED = true;
const SPLIT_LEC_LAB_VENUE_RESCUE_MAX_TARGETS = 8;

function getSplitLecLabVenueCandidates(programCode, venues) {
  const pc = String(programCode || '').toUpperCase();
  if (pc === 'BSIT') return getComputerLabs(venues || []);
  if (pc === 'BSHM') return getBSHMLabVenues(venues || []);
  return null; // this tier only covers the well-understood lab-pool shapes
}

function permute(arr) {
  if (arr.length <= 1) return [arr];
  const result = [];
  for (let i = 0; i < arr.length; i++) {
    const rest = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const restPerm of permute(rest)) {
      result.push([arr[i], ...restPerm]);
    }
  }
  return result;
}

async function runSplitLecLabVenueRescue({
  logId,
  termId,
  selectedAttempt,
  ctx,
  workingEntries,
  patternResolverOptions,
  baselineConflictCount,
  generationPressure,
  staticIdx,
}) {
  const result = {
    attempted: false,
    applied: false,
    attempt: selectedAttempt,
    swaps: [],
  };

  if (!selectedAttempt || selectedAttempt.unscheduled_count <= 0) return result;

  const targets = (selectedAttempt.unscheduled || [])
    .filter((item) => item.delivery_pattern === 'split_lec_lab')
    .slice(0, SPLIT_LEC_LAB_VENUE_RESCUE_MAX_TARGETS);
  if (targets.length === 0) return result;

  result.attempted = true;

  const sectionsById = new Map((ctx.sections || []).map((section) => [section.id, section]));
  let currentBlueprints = [...selectedAttempt.blueprints];
  let currentUnscheduled = [...selectedAttempt.unscheduled];
  const swapsApplied = [];

  for (const item of targets) {
    await assertNotCancelled(logId);

    const section = sectionsById.get(item.section_id);
    if (!section) continue;

    const subject = getSubjectsForSection(section, ctx.subjectsByCv, ctx.termSemester)
      .find((s) => s.id === item.subject_id);
    if (!subject) continue;

    const programCode = section.programs?.code || '';
    const allowedDays = getAllowedDaysForSection(section);
    const { labHours } = getSplitLecLabHours(subject, programCode);
    const qualifiedTeacherIds = new Set(
      (ctx.assignments || []).filter((a) => a.subject_id === subject.id).map((a) => a.teacher_id)
    );
    if (qualifiedTeacherIds.size === 0) continue;

    // Scoped to the lab part only: its venue pool (BSIT/BSHM computer labs)
    // is small and nameable authoritatively via getComputerLabs/
    // getBSHMLabVenues. The lecture part's real venue matching involves
    // several fallback tiers (open_area, comlab-overflow, Library) this
    // tier deliberately doesn't reach for — extend here if a future case
    // shows lecture itself, not lab, is the congested half.
    const parts = [{ sessionPart: 'lab', hours: labHours }];

    let fixed = false;

    for (const part of parts) {
      if (fixed) break;

      for (const day of allowedDays) {
        if (fixed) break;
        await assertNotCancelled(logId);

        const projectedEntries = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
        const dayIdx = combineIdx(staticIdx, projectedEntries);
        if (!isDayAllowedForSection(section, day, projectedEntries, {}, dayIdx)) continue;

        const occupied = getSectionOccupied(section.id, day, projectedEntries, dayIdx);
        const freeSlots = findFreeSlots(part.hours, occupied, patternResolverOptions?.scheduleEnd, patternResolverOptions?.scheduleStart, patternResolverOptions?.onTheHourOnly);

        for (const slot of freeSlots) {
          if (fixed) break;

          // patternResolverOptions, not {} — see the identical fix + comment
          // in runVenueCongestionRescue above (bare {} disables the system's
          // default ignoreMaxLoad: true, wrongly hard-blocking a teacher who
          // is only at their configured max_load_units, not genuinely
          // unavailable). Confirmed via a real case: Sitchon at exactly
          // 24/24 units, IT ELEC 2 for BSIT 3-B needing a 25th — day, time,
          // and venue were all fine; this was the only thing rejecting her.
          const eligibleTeacher = (ctx.teachers || []).find((t) =>
            qualifiedTeacherIds.has(t.id) &&
            checkTeacherEligibility(
              t, subject, day, slot.start, slot.end, termId, ctx.assignments, ctx.availability, projectedEntries,
              { ...patternResolverOptions, sectionId: section.id }, dayIdx
            ).eligible
          );
          if (!eligibleTeacher) continue;

          const directVenue = findAvailableVenue(
            subject, section, part.sessionPart, programCode, section.program_id,
            day, slot.start, slot.end, ctx.venues, projectedEntries, dayIdx
          );
          if (directVenue) continue; // a venue really is free here — not this tier's job to guess why it wasn't used

          // Every compatible venue is occupied. Only handle the branches
          // whose real venue pool we can name authoritatively (BSIT/BSHM
          // lab sessions) — anything else, skip rather than guess.
          if (part.sessionPart !== 'lab') continue;
          const candidateVenues = getSplitLecLabVenueCandidates(programCode, ctx.venues);
          if (!candidateVenues || candidateVenues.length === 0) continue;
          const candidateVenueIds = new Set(candidateVenues.map((v) => v.id));

          const blockers = currentBlueprints.filter((bp) =>
            candidateVenueIds.has(bp.venue_id) &&
            Number(bp.day) === Number(day) &&
            isTimeOverlap(bp.start_time, bp.end_time, slot.start, slot.end) &&
            bp.section_id !== section.id
          );
          // Can't have more distinct-venue occupants than venues that exist —
          // if this trips, the slot assumption above is somehow wrong; skip
          // defensively rather than evict something that isn't really blocking.
          if (blockers.length === 0 || blockers.length > candidateVenueIds.size) continue;

          const blockerGroups = new Map(); // "teacher|subject|section" -> { section, subject }
          let groupsValid = true;
          for (const blocker of blockers) {
            const blockerSection = sectionsById.get(blocker.section_id);
            const blockerSubject = blockerSection
              ? getSubjectsForSection(blockerSection, ctx.subjectsByCv, ctx.termSemester).find((s) => s.id === blocker.subject_id)
              : null;
            if (!blockerSection || !blockerSubject) { groupsValid = false; break; }
            const key = `${blocker.teacher_id}|${blocker.subject_id}|${blocker.section_id}`;
            if (!blockerGroups.has(key)) blockerGroups.set(key, { section: blockerSection, subject: blockerSubject });
          }
          if (!groupsValid) continue;

          await assertNotCancelled(logId);

          const blockerKeySet = new Set(blockerGroups.keys());
          const evictedSet = new Set(
            currentBlueprints.filter((bp) => blockerKeySet.has(`${bp.teacher_id}|${bp.subject_id}|${bp.section_id}`))
          );
          const remainingBlueprints = currentBlueprints.filter((bp) => !evictedSet.has(bp));
          const remainingProjected = [...workingEntries, ...remainingBlueprints.map(toProjectedEntry)];
          const remainingIdx = combineIdx(staticIdx, remainingProjected);

          const targetResult = resolveWithFallback(
            subject, section, termId, programCode,
            ctx.teachers, ctx.assignments, ctx.availability, ctx.venues,
            remainingProjected, patternResolverOptions, remainingIdx
          );
          if (targetResult.blueprints.length === 0) continue;

          // Re-place each evicted group, folding each success into the
          // working set so later re-placements can't collide with earlier
          // ones. Order matters here — one group's re-placement can consume
          // the exact slot another group needed — so try every ordering of
          // the evicted groups (bounded: this pool is capped at how many
          // compatible venues exist, realistically 2, so at most a handful
          // of permutations) rather than committing to whichever order the
          // blockers happened to be found in.
          const groupList = [...blockerGroups.values()];
          const orderings = groupList.length <= 4 ? permute(groupList) : [groupList];

          let workingBlueprints = null;
          let displacedLabels = null;

          for (const ordering of orderings) {
            let candidateWorking = [...remainingBlueprints, ...targetResult.blueprints];
            let orderSucceeded = true;
            const labels = [];
            for (const group of ordering) {
              const workingProjected = [...workingEntries, ...candidateWorking.map(toProjectedEntry)];
              const groupExcludedTeacherIds = excludeTeachersAtCapForSubject(
                group.subject.id, candidateWorking, workingEntries, ctx.assignments
              );
              const groupEligibleTeachers = (ctx.teachers || []).filter((t) => !groupExcludedTeacherIds.has(t.id));
              const groupResult = resolveWithFallback(
                group.subject, group.section, termId, group.section.programs?.code || '',
                groupEligibleTeachers, ctx.assignments, ctx.availability, ctx.venues,
                workingProjected, patternResolverOptions, combineIdx(staticIdx, workingProjected)
              );
              if (groupResult.blueprints.length === 0) { orderSucceeded = false; break; }
              candidateWorking = [...candidateWorking, ...groupResult.blueprints];
              labels.push(`${group.subject.subject_code} (${group.section.section_code})`);
            }
            if (orderSucceeded) {
              workingBlueprints = candidateWorking;
              displacedLabels = labels;
              break;
            }
          }
          if (!workingBlueprints) continue;

          const mergedProjected = [...workingEntries, ...workingBlueprints.map(toProjectedEntry)];
          const mergedConflictCount = detectAllConflicts(mergedProjected).length;
          if (mergedConflictCount > baselineConflictCount) continue;

          currentBlueprints = workingBlueprints;
          currentUnscheduled = currentUnscheduled.filter(
            (u) => !(u.subject_id === item.subject_id && u.section_id === item.section_id)
          );
          swapsApplied.push({
            subject: subject.subject_code,
            section: section.section_code,
            displaced_subject: displacedLabels.join(', '),
            displaced_section: '',
          });
          fixed = true;
        }
      }
    }
  }

  if (swapsApplied.length === 0) {
    return result;
  }

  const mergedProjected = [...workingEntries, ...currentBlueprints.map(toProjectedEntry)];
  const mergedConflictCount = detectAllConflicts(mergedProjected).length;

  const mergedAttempt = {
    ...selectedAttempt,
    blueprints: currentBlueprints,
    unscheduled: currentUnscheduled,
    unscheduled_count: currentUnscheduled.length,
    entries_created: currentBlueprints.length,
    sections_covered: new Set(currentBlueprints.map((bp) => bp.section_id)).size,
    projected_conflicts: mergedConflictCount,
    projected_conflicts_delta: Math.max(0, mergedConflictCount - baselineConflictCount),
    quota_violations: computeQuotaViolations(currentBlueprints, workingEntries, ctx.assignments, staticIdx),
  };

  result.applied = true;
  result.attempt = mergedAttempt;
  result.swaps = swapsApplied;

  const heuristicScore = getStrategyHeuristicScore(mergedAttempt.strategy_id, generationPressure);
  result.summary_entry = {
    ...toStrategySummary(mergedAttempt, false, heuristicScore),
    scoped_rebalance_type: 'split_lec_lab_venue_rescue',
    rebalance_neighbors: swapsApplied.length,
  };

  return result;
}

function mergeSubjectsByCv(baseByCv = {}, additionalRows = []) {
  const merged = { ...baseByCv };

  for (const [cvId, subjects] of Object.entries(baseByCv || {})) {
    merged[cvId] = [...subjects];
  }

  for (const subject of additionalRows || []) {
    const cvId = subject.curriculum_version_id;
    if (!cvId) continue;

    if (!merged[cvId]) merged[cvId] = [];
    if (!merged[cvId].some((item) => item.id === subject.id)) {
      merged[cvId].push(subject);
    }
  }

  return merged;
}

// ── Fallback resolver ─────────────────────────────────────────
// Retries resolvePattern with a relaxed teacher max-days limit when the
// strict pass fails. The section's weekly day cap (Setup → Weekly Class
// Days) is a hard ceiling and is never relaxed — a subject that can't fit
// within it is left unscheduled rather than silently exceeding it.

function resolveWithFallback(
  subject, section, termId, programCode,
  teachers, assignments, availability, venues, existingEntries,
  options, idx
) {
  const args = [subject, section, termId, programCode, teachers, assignments, availability, venues, existingEntries];

  // Pass 1 — strict constraints (normal attempt)
  const r1 = resolvePattern(...args, options, idx);
  if (r1.blueprints.length > 0 || !r1.unassigned) return { ...r1, fallback: null };

  // Pass 2 — relax teacher max-days limit only
  // Allows a teacher to teach one extra day beyond their configured max when
  // their window is the only fit (e.g., part-time teacher available on 1 day
  // that happens to be day 6 of their 5-day cap). Section day-cap stays intact.
  const r2 = resolvePattern(...args, { ...options, ignoreMaxDays: true }, idx);
  if (r2.blueprints.length > 0) return { ...r2, fallback: 'relax_teacher_days' };

  return { ...r1, fallback: null };
}

async function runStrategyAttempt({
  logId,
  termId,
  strategyId,
  strategyLabel,
  strategyPreset,
  priority,
  subjectOrder,
  reverseSections,
  sections,
  subjectsByCv,
  termSemester,
  teachers,
  assignments,
  availability,
  venues,
  workingEntries,
  alreadyScheduled,
  regenerationMode,
  scoreContext,
  patternResolverOptions = PATTERN_RESOLVER_OPTIONS,
  seedBase,
  sectionOrderOverride = null,
  baselineConflictCount = 0,
  enableBigRocks = true,
  precomputedSectionBoosts = null,
  staticIdx = null,
}) {
  const sortedSections = Array.isArray(sectionOrderOverride) && sectionOrderOverride.length > 0
    ? [...sectionOrderOverride]
    : sortSectionsByStrategy(sections, strategyPreset.sectionSort, scoreContext, seedBase);

  const sectionsForAttempt = reverseSections ? [...sortedSections].reverse() : sortedSections;
  const teachersForAttempt = orderTeachersForStrategy(teachers);
  const resolverOptions = { ...patternResolverOptions };

  const attemptBlueprints = [];
  const attemptUnscheduled = [];
  const fallbackCounts = { relax_teacher_days: 0 };
  let attemptSectionsCovered = 0;
  const runningEntries = [...workingEntries];

  // Build running index from initial workingEntries; keep it in sync as blueprints land.
  const runIdx = buildRunningEntryIndex(workingEntries);
  const combinedIdx = staticIdx ? { ...staticIdx, ...runIdx } : runIdx;

  for (let sIdx = 0; sIdx < sectionsForAttempt.length; sIdx++) {
    if (sIdx === 0 || sIdx % 10 === 0) await assertNotCancelled(logId);

    const section = sectionsForAttempt[sIdx];
    const programCode = section.programs?.code || '';
    const baseSubjects = getSubjectsForSection(section, subjectsByCv, termSemester);
    const cachedBoosts = precomputedSectionBoosts?.get(section.id);
    const subjectDifficultyBoosts = cachedBoosts
      ? cachedBoosts.difficultyBoosts
      : ((enableBigRocks || subjectOrder === 'scarcity_first')
          ? buildSubjectDifficultyBoostMap({
              subjects: baseSubjects,
              section,
              teachers: teachersForAttempt,
              assignments,
              availability,
            })
          : null);
    const subjectAvailabilityPriority = cachedBoosts
      ? cachedBoosts.availabilityPriority
      : ((enableBigRocks || subjectOrder === 'priority_blocks')
          ? buildSubjectAvailabilityPriorityMap({
              subjects: baseSubjects,
              section,
              teachers: teachersForAttempt,
              assignments,
              availability,
            })
          : null);
    const subjects = orderSubjectsForStrategy(
      baseSubjects,
      subjectOrder,
      `${seedBase}|section|${section.id}`,
      subjectDifficultyBoosts,
      subjectAvailabilityPriority
    );

    let sectionHasAny = false;

    for (const subject of subjects) {
      if (shouldSkipSubject(subject)) continue;

      if (
        regenerationMode === 'generate_unscheduled' &&
        alreadyScheduled.has(`${section.id}_${subject.id}`)
      ) {
        continue;
      }

      const result = resolveWithFallback(
        subject,
        section,
        termId,
        programCode,
        teachersForAttempt,
        assignments,
        availability,
        venues,
        runningEntries,
        resolverOptions,
        combinedIdx
      );

      if (result.blueprints.length > 0) {
        for (const bp of result.blueprints) {
          const projected = toProjectedEntry(bp);
          runningEntries.push(projected);
          addEntryToRunningIndex(runIdx, projected);
        }
        attemptBlueprints.push(...result.blueprints);
        sectionHasAny = true;
        if (result.fallback && fallbackCounts[result.fallback] !== undefined) {
          fallbackCounts[result.fallback] += 1;
        }
      } else if (result.unassigned) {
        attemptUnscheduled.push({
          subject_id: subject.id,
          section_id: section.id,
          subject_code: subject.subject_code,
          subject_title: subject.title,
          subject_type: subject.subject_type || null,
          // Effective pattern, not the raw subject row — so a lecture_only
          // subject forced to single_day by "Lecture Subjects Stay Single
          // Day" is correctly recognized as single-block-shaped by
          // getSingleBlockShape (runVenueCongestionRescue's eligibility
          // check) if it ends up here unscheduled, instead of still
          // carrying its stale pre-override pattern.
          delivery_pattern: getEffectiveDeliveryPattern(subject, resolverOptions) || null,
          credit_units: subject.credit_units ?? null,
          lec_units: subject.lec_units ?? null,
          lab_units: subject.lab_units ?? null,
          required_venue_type: subject.required_venue_type || null,
          required_venue_subtype: subject.required_venue_subtype || null,
          section_code: section.section_code,
          program_code: programCode || null,
          year_level: section.year_level,
          semester: section.semester,
          blocked_days: Array.isArray(section.blocked_days) ? section.blocked_days : [],
          reason: result.reason,
        });
      }
    }

    if (sectionHasAny) attemptSectionsCovered += 1;
  }

  const newProjectedEntries = attemptBlueprints.map(toProjectedEntry);
  const projectedConflictDelta = detectIncrementalConflicts(newProjectedEntries, workingEntries).length;
  const projectedConflictCount = baselineConflictCount + projectedConflictDelta;
  const quotaViolations = computeQuotaViolations(attemptBlueprints, workingEntries, assignments, combinedIdx);

  return {
    strategy_id: strategyId,
    strategy_label: strategyLabel,
    section_sort: strategyPreset.sectionSort,
    subject_order: subjectOrder,
    reverse_sections: Boolean(reverseSections),
    priority,
    section_count: sectionsForAttempt.length,
    blueprints: attemptBlueprints,
    unscheduled: attemptUnscheduled,
    unscheduled_count: attemptUnscheduled.length,
    sections_covered: attemptSectionsCovered,
    entries_created: attemptBlueprints.length,
    projected_conflicts: projectedConflictCount,
    projected_conflicts_delta: projectedConflictDelta,
    fallback_counts: fallbackCounts,
    quota_violations: quotaViolations,
  };
}

// How many section-assignments in this attempt exceed a teacher's configured
// max_sections for that subject (teacher_subject_assignments.max_sections).
// Counted across BOTH new blueprints and any pre-existing entries carried
// into the attempt (generate_unscheduled / replace_section modes keep prior
// entries), since a quota should be judged against the whole picture, not
// just what this specific attempt added. Used purely as an attempt-selection
// tie-breaker (see chooseBetterStrategyAttempt/chooseBetterFlexRescueAttempt)
// — this is what makes a configured Max Sections preference actually survive
// the primary-vs-retry-vs-rescue attempt comparison instead of being decided
// by chance, since none of the other comparison fields know quotas exist.
function computeQuotaViolations(blueprints, workingEntries, assignments, idx = null) {
  const sectionsByTeacherSubject = new Map();

  const addEntry = (teacherId, subjectId, sectionId) => {
    if (!teacherId || !subjectId || !sectionId) return;
    const key = `${teacherId}|${subjectId}`;
    if (!sectionsByTeacherSubject.has(key)) sectionsByTeacherSubject.set(key, new Set());
    sectionsByTeacherSubject.get(key).add(sectionId);
  };

  for (const entry of workingEntries || []) {
    addEntry(entry.teacher_id, entry.subject_id, entry.section_id);
  }
  for (const bp of blueprints || []) {
    addEntry(bp.teacher_id, bp.subject_id, bp.section_id);
  }

  let violations = 0;
  for (const [key, sectionSet] of sectionsByTeacherSubject) {
    const [teacherId, subjectId] = key.split('|');
    const assignmentRow = idx?.assignmentByTeacherSubject
      ? idx.assignmentByTeacherSubject.get(key)
      : (assignments || []).find((a) => a.teacher_id === teacherId && a.subject_id === subjectId);
    const maxSections = Number(assignmentRow?.max_sections);
    if (Number.isFinite(maxSections) && maxSections > 0 && sectionSet.size > maxSections) {
      violations += sectionSet.size - maxSections;
    }
  }
  return violations;
}

async function runStrategyWithRetry(params) {
  const {
    strategyPreset,
    regenerationMode,
    sectionOrderOverride,
    subjectOrderOverride,
    disableRetry = false,
    staticIdx = null,
  } = params;

  const primarySubjectOrder = subjectOrderOverride || strategyPreset.subjectOrder || 'normal';
  const primaryAttempt = await runStrategyAttempt({
    ...params,
    subjectOrder: primarySubjectOrder,
    reverseSections: false,
    staticIdx,
  });

  let finalAttempt = primaryAttempt;
  let retried = false;

  if (!disableRetry && !subjectOrderOverride && shouldRetryWithAlternateOrdering(regenerationMode, primaryAttempt)) {
    const retrySubjectOrder = primarySubjectOrder === 'reverse' ? 'normal' : 'reverse';
    const retryAttempt = await runStrategyAttempt({
      ...params,
      subjectOrder: retrySubjectOrder,
      reverseSections: sectionOrderOverride ? false : true,
      staticIdx,
    });

    finalAttempt = chooseBetterStrategyAttempt(primaryAttempt, retryAttempt);
    retried = true;
  }

  return { finalAttempt, retried };
}

function toStrategySummary(attempt, retried = false) {
  return {
    id: attempt.strategy_id,
    label: attempt.strategy_label,
    section_sort: attempt.section_sort,
    subject_order_used: attempt.subject_order,
    reverse_sections_used: attempt.reverse_sections,
    retried,
    section_count: attempt.section_count,
    unscheduled_count: attempt.unscheduled_count,
    projected_conflicts: attempt.projected_conflicts,
    projected_conflicts_delta: attempt.projected_conflicts_delta,
    entries_created: attempt.entries_created,
    sections_covered: attempt.sections_covered,
    quota_violations: attempt.quota_violations ?? 0,
  };
}

// isSummer mirrors loadContext's own enrichment (is_summer + summerOfferings
// on each section) — a second, separate place this file queries `sections`
// directly (used only by the neighbor-rescue rebalancing path below), which
// would otherwise silently fall through to the curriculum-join branch of
// getSubjectsForSection for any Summer section pulled in as a "neighbor."
async function fetchSectionsByIds(termId, termSemester, sectionIds = [], isSummer = false) {
  if (!sectionIds || sectionIds.length === 0) return [];

  const { data, error } = await supabaseAdmin
    .from('sections')
    .select(`
      id, section_code, year_level, semester, blocked_days,
      curriculum_version_id, program_id, is_active,
      programs:program_id ( id, code, name )
    `)
    .eq('term_id', termId)
    .eq('is_active', true)
    .eq('semester', termSemester)
    .in('id', sectionIds);

  if (error) throw error;
  const sections = data || [];
  if (!isSummer || sections.length === 0) {
    return sections.map((s) => ({ ...s, is_summer: isSummer, summerOfferings: [] }));
  }

  const { data: offerings, error: offErr } = await supabaseAdmin
    .from('section_subject_offerings')
    .select('section_id, subjects:subject_id(*)')
    .in('section_id', sections.map((s) => s.id));
  if (offErr) throw offErr;

  const bySection = new Map();
  for (const row of (offerings || [])) {
    if (!row.subjects) continue;
    if (!bySection.has(row.section_id)) bySection.set(row.section_id, []);
    bySection.get(row.section_id).push(row.subjects);
  }
  for (const subjs of bySection.values()) {
    subjs.sort((a, b) => Number(b.credit_units) - Number(a.credit_units));
  }

  return sections.map((s) => ({ ...s, is_summer: true, summerOfferings: bySection.get(s.id) ?? [] }));
}

async function fetchSubjectsByCurriculumIds(curriculumVersionIds = []) {
  if (!curriculumVersionIds || curriculumVersionIds.length === 0) return [];

  const { data, error } = await supabaseAdmin
    .from('subjects')
    .select('*')
    .in('curriculum_version_id', curriculumVersionIds);

  if (error) throw error;
  return data || [];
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

// schedule_pool_items (Manage's "unscheduled pool" of subjects an admin
// pulled off the grid, waiting to be manually re-placed) has no awareness
// of generation at all — this engine never reads or writes it anywhere
// else. A full regeneration wipes and rebuilds schedule_entries from
// scratch, which silently invalidates every pending pool item for the
// sections it touches: "this subject still needs manual placement" no
// longer means anything once that subject has already been freshly
// (re)placed by the run that just happened. Left uncleared, a pool item
// survives forever — confirmed live: one created a day earlier, for a
// subject a regeneration since then had already placed correctly, still
// showed up in Manage as "unscheduled" with both its parts available to
// drag, even though the real schedule already had it on the grid twice.
async function clearPoolItemsForTerm(termId) {
  const { error } = await supabaseAdmin
    .from('schedule_pool_items')
    .delete()
    .eq('term_id', termId);
  if (error) throw error;
}

async function clearPoolItemsForSections(termId, sectionIds) {
  if (!sectionIds || sectionIds.length === 0) return;
  const { error } = await supabaseAdmin
    .from('schedule_pool_items')
    .delete()
    .eq('term_id', termId)
    .in('section_id', sectionIds);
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
      section:section_id ( id, year_level, blocked_days, programs:program_id ( code ) ),
      venue:venue_id ( id, name, venue_type, venue_subtype, lecture_fallback_enabled ),
      teacher:teacher_id ( id, first_name, last_name, max_teaching_days )
    `)
    .eq('term_id', termId)
    .eq('schedule_status', 'draft');
  if (error) throw error;
  const entries = data || [];

  // Same reasoning as venue_program_restrictions in loadContext: this join
  // can't be nested-filtered by term, so breaks are fetched separately (scoped
  // to termId) and merged onto each entry's teacher object by hand.
  const { data: availRows, error: availErr } = await supabaseAdmin
    .from('teacher_availability')
    .select('teacher_id, day_of_week, start_time, end_time, teacher_availability_breaks(start_time, end_time)')
    .eq('term_id', termId);
  if (availErr) throw availErr;

  const availabilityByTeacher = new Map();
  for (const row of (availRows || [])) {
    const enriched = { ...row, breaks: row.teacher_availability_breaks ?? [] };
    if (!availabilityByTeacher.has(row.teacher_id)) availabilityByTeacher.set(row.teacher_id, []);
    availabilityByTeacher.get(row.teacher_id).push(enriched);
  }
  for (const e of entries) {
    if (e.teacher) e.teacher.availability = availabilityByTeacher.get(e.teacher.id) ?? [];
  }

  return entries;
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
      return 'Move the class to one of the section\'s open days, or review its blocked-day settings.';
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
    saturday_violation: 'Blocked Day Violation',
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

function buildSubjectLookup(subjectsByCv = {}) {
  const map = new Map();
  for (const rows of Object.values(subjectsByCv || {})) {
    for (const subject of rows || []) {
      if (!subject?.id) continue;
      map.set(subject.id, subject);
    }
  }
  return map;
}

function buildSectionLookup(sections = []) {
  return new Map((sections || []).filter((section) => section?.id).map((section) => [section.id, section]));
}

function buildUnscheduledDiagnostics(
  unscheduled = [],
  context = {},
  patternResolverOptions = PATTERN_RESOLVER_OPTIONS
) {
  const {
    termId,
    subjectsById,
    sectionsById,
    teachers,
    assignments,
    availability,
    venues,
    existingEntries,
  } = context;

  const diagnosticsByKey = new Map();

  for (const item of unscheduled || []) {
    const subject = subjectsById?.get(item.subject_id) || null;
    const section = sectionsById?.get(item.section_id) || null;
    if (!subject || !section) continue;

    const programCode = section.programs?.code || '';
    const diagnostics = getUnscheduledSlotDiagnostics({
      subject,
      section,
      termId,
      programCode,
      teachers,
      assignments,
      availability,
      venues,
      existingEntries,
      options: patternResolverOptions,
    });

    if (diagnostics) {
      diagnosticsByKey.set(`${item.section_id}|${item.subject_id}`, diagnostics);
    }
  }

  return diagnosticsByKey;
}

function pickDominantSlotCounts(diagnostics) {
  if (!diagnostics) return null;
  const candidates = [];
  if (diagnostics.slot_counts) candidates.push(diagnostics.slot_counts);
  if (diagnostics.slot_counts_3h) candidates.push(diagnostics.slot_counts_3h);
  if (diagnostics.slot_counts_1_5h) candidates.push(diagnostics.slot_counts_1_5h);
  if (diagnostics.slot_counts_lecture) candidates.push(diagnostics.slot_counts_lecture);
  if (diagnostics.slot_counts_lab) candidates.push(diagnostics.slot_counts_lab);

  if (candidates.length === 0) return null;

  return candidates.reduce((best, current) => {
    const bestScore = (best?.section_slots || 0) + (best?.teacher_slots || 0) + (best?.venue_slots || 0);
    const currentScore = (current?.section_slots || 0) + (current?.teacher_slots || 0) + (current?.venue_slots || 0);
    return currentScore > bestScore ? current : best;
  }, candidates[0]);
}

function classifyUnscheduledBlockers(unscheduledDiagnostics = new Map()) {
  const summary = {
    section: 0,
    teacher: 0,
    venue: 0,
    other: 0,
  };

  for (const diagnostics of unscheduledDiagnostics.values()) {
    const counts = pickDominantSlotCounts(diagnostics);
    if (!counts) {
      summary.other += 1;
      continue;
    }

    if (Number(counts.section_slots || 0) === 0) {
      summary.section += 1;
      continue;
    }

    if (Number(counts.teacher_slots || 0) === 0) {
      summary.teacher += 1;
      continue;
    }

    if (Number(counts.venue_slots || 0) === 0) {
      summary.venue += 1;
      continue;
    }

    summary.other += 1;
  }

  return summary;
}

function selectBlockerFocusStrategies(blockerCounts = {}, currentStrategy = '') {
  const { section = 0, teacher = 0, venue = 0 } = blockerCounts;
  const peak = Math.max(section, teacher, venue, 0);
  if (peak === 0) return [];

  const strategies = [];

  if (venue === peak) {
    strategies.push('venue_pressure_constraints', 'venue_pressure_blocks');
  }

  if (teacher === peak) {
    strategies.push('scarcity_driven', 'bottleneck_rescue');
  }

  if (section === peak) {
    strategies.push('day_cap_tightest_first', 'day_cap_blocks');
  }

  const unique = [...new Set(strategies)].filter((strategy) => strategy !== currentStrategy);
  return unique;
}

function buildGenerationNotes(unscheduled, conflicts, strategyMeta = null, unscheduledDiagnostics = null) {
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
      diagnostics: unscheduledDiagnostics?.get(`${item.section_id}|${item.subject_id}`) || null,
      section_code: item.section_code || 'N/A',
      subject_code: item.subject_code || 'N/A',
      subject_title: item.subject_title || null,
      subject_type: item.subject_type || null,
      delivery_pattern: item.delivery_pattern || null,
      credit_units: item.credit_units ?? null,
      lec_units: item.lec_units ?? null,
      lab_units: item.lab_units ?? null,
      required_venue_type: item.required_venue_type || null,
      required_venue_subtype: item.required_venue_subtype || null,
      program_code: item.program_code || null,
      year_level: item.year_level ?? null,
      semester: item.semester ?? null,
      blocked_days: Array.isArray(item.blocked_days) ? item.blocked_days : [],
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

export async function runScheduleGeneration({
  logId,
  termId,
  scope,
  regenerationMode,
  programId,
  sectionId,
  strategy = 'auto_best',
  variationIteration = 0,
  bigRocksAbTest = false,
  sectionDayCapRules = [],
  forceLectureOnlyFlexible = false,
  // Admin-configurable generation boundary (lib/schedulingHours.js's
  // getGenerationDayEndTime) — defaults to the real SCHEDULE_END constant
  // so any caller that omits it reproduces today's exact 07:00-17:30
  // behavior with zero risk of silently changing.
  scheduleEnd = SCHEDULE_END,
  // Mirror image, start side (lib/schedulingHours.js's
  // getGenerationDayStartTime) — defaults to the real SCHEDULE_START
  // constant, same zero-risk-if-omitted guarantee as scheduleEnd above.
  scheduleStart = SCHEDULE_START,
  // Admin-configurable (lib/schedulingHours.js's getIgnoreTeacherWindow) —
  // when true, a teacher can be scheduled outside their own configured
  // availability window on both ends, from scheduleStart up to scheduleEnd
  // above. Breaks are unaffected. Defaults to false so an omitting caller
  // reproduces today's exact behavior.
  ignoreTeacherWindow = false,
  // Admin-configurable cutoff TIME (lib/schedulingHours.js's
  // getEarlyDayCutoffTime) — "Early Start, Early End," a per-TEACHER
  // workload rule: a teacher with a 7am class can't also have one at/after
  // this time that same day. Enabling it per teacher is a separate flag
  // (teachers.early_day_cutoff_enabled, set in Teacher Availability) read
  // directly off each teacher object in loadBalancer.js's
  // checkTeacherEligibility — this is just the shared time value every
  // opted-in teacher uses.
  earlyDayCutoffTime = '15:00',
  // Admin-configurable (lib/schedulingHours.js's getForceLectureSingleDay) —
  // "Lecture Subjects Stay Single Day." Forces every lecture_only subject to
  // resolve as single_day regardless of its own configured delivery_pattern
  // — see patternResolver.js's getEffectiveDeliveryPattern. Deliberately
  // scoped to lecture_only only; lecture_lab (comlab) is untouched. Defaults
  // to false so an omitting caller reproduces today's exact behavior.
  forceLectureSingleDay = false,
  // Admin-configurable (lib/schedulingHours.js's getHourlyStartsOnly) —
  // "Hourly Start Times Only." Threaded through as patternResolverOptions'
  // onTheHourOnly (not "singleDay" anything — that name is already
  // overloaded three other ways in this file/patternResolver.js) so
  // generateValidTimeBlocks/findFreeSlots skip every :30 offset. Applies to
  // every subject type, including comlab. Generation-only by request — never
  // reaches Manage's own, separate placement system. Defaults to false so an
  // omitting caller reproduces today's exact behavior.
  hourlyStartsOnly = false,
}) {
  const startTime = Date.now();
  // Coarse per-phase wall-clock breakdown, surfaced in the returned summary as
  // `timings` (see the "Copy for Claude" report) — diagnostic only, never
  // read by any scheduling logic. `tMark` is a rolling cursor: each `mark()`
  // records the time since the last call and resets the cursor.
  const timings = {};
  let tMark = startTime;
  const mark = (label) => {
    const now = Date.now();
    timings[label] = now - tMark;
    tMark = now;
  };
  const variationSeedBase = getVariationSeedBase({
    termId,
    scope,
    regenerationMode,
    variationIteration,
  });

  if (regenerationMode === 'full_regeneration' && scope !== 'whole_term') {
    throw new Error('full_regeneration is only allowed for whole_term scope.');
  }

  // ── 1. Load all data ────────────────────────────────────────
  const ctx = await loadContext(termId, scope, programId, sectionId);
  const normalizedSectionDayCapRules = normalizeSectionDayCapRules(sectionDayCapRules);
  const sectionDayCapByProgramYear = buildSectionDayCapByProgramYear(normalizedSectionDayCapRules);
  ctx.sections = applySectionDayCapsToSections(ctx.sections, sectionDayCapByProgramYear);
  await assertNotCancelled(logId);
  mark('context_load_ms');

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

  // ── 4. Explore strategy presets one-by-one and keep the best ─
  let baselineConflictCount = detectAllConflicts(workingEntries).length;

  const sectionConstraintScores = buildSectionConstraintScores(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester,
    ctx.assignments
  );
  const sectionVenuePressureScores = buildSectionVenuePressureScores(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester
  );
  const sectionBottleneckScores = buildSectionBottleneckScores(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester,
    ctx.assignments,
    ctx.teachers,
    ctx.availability
  );
  const sectionSessionDensityScores = buildSectionSessionDensityScores(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester
  );
  const sectionTeacherScarcityScores = buildSectionTeacherScarcityScores(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester,
    ctx.assignments
  );
  const generationPressure = analyzeGenerationPressure(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester,
    sectionConstraintScores,
    ctx.assignments
  );

  const scoreContext = {
    sectionConstraintScores,
    sectionVenuePressureScores,
    sectionBottleneckScores,
    sectionSessionDensityScores,
    sectionTeacherScarcityScores,
  };

  const sectionBoostsCache = buildSectionBoostsCache(
    ctx.sections,
    ctx.subjectsByCv,
    ctx.termSemester,
    ctx.teachers,
    ctx.assignments,
    ctx.availability
  );

  // Build static index once — O(1) availability + qualification lookups for all attempts.
  const staticIdx = buildStaticSchedulingIndexes(ctx.availability, ctx.assignments);

  const strategyKey = resolveStrategyKey(strategy);

  const basePatternResolverOptions = {
    ...PATTERN_RESOLVER_OPTIONS,
    forceLectureOnlyFlexible: Boolean(forceLectureOnlyFlexible),
    // PATTERN_RESOLVER_OPTIONS is a frozen module constant, so a per-run
    // value like the admin-configured generation end time can't live on it
    // directly — injected here instead, once, and carried by every
    // downstream use of this options bag (resolvePattern's ~10
    // findFreeSlots call sites in patternResolver.js all read it off
    // options.scheduleEnd).
    scheduleEnd,
    // Mirror image, start side — read off options.scheduleStart by every
    // one of the same findFreeSlots/violatesEarlyDayCutoff call sites.
    scheduleStart,
    // Same deal — read off options.ignoreTeacherWindow by
    // checkTeacherEligibility (loadBalancer.js) at every one of its 6 call
    // sites, all of which already spread this exact bag through.
    ignoreTeacherWindow: Boolean(ignoreTeacherWindow),
    // "Early Start, Early End" — just the shared cutoff time; whether it
    // actually applies to a given teacher is their own
    // early_day_cutoff_enabled flag, checked in checkTeacherEligibility.
    earlyDayCutoff: earlyDayCutoffTime,
    // "Lecture Subjects Stay Single Day" — read off options.forceLectureSingleDay
    // by resolvePattern/getEffectiveDeliveryPattern (patternResolver.js) and
    // by this file's own normalizeDeliveryPatternForScoring and unscheduled-
    // pool-item population, so none of them see a stale pre-override pattern.
    forceLectureSingleDay: Boolean(forceLectureSingleDay),
    // "Hourly Start Times Only" — read off options.onTheHourOnly by every
    // one of the 13 findFreeSlots call sites across this file and
    // patternResolver.js.
    onTheHourOnly: Boolean(hourlyStartsOnly),
  };
  const flexRescuePatternResolverOptions = {
    ...basePatternResolverOptions,
    forceLectureOnlyFlexible: true,
    enforceMaxSubjectsPerDay: false,
    avoidSingleSubjectOnePointFiveHourDay: false,
    onePointFivePackingMode: 'strong',
  };
  let patternResolverOptions = basePatternResolverOptions;
  const accuracyMode =
    strategyKey === 'accuracy_first' ||
    strategyKey === 'scarcity_accuracy' ||
    strategyKey === 'multi_signal_accuracy';
  const forceScarcityAccuracy = strategyKey === 'scarcity_accuracy';
  const forceMultiSignalAccuracy = strategyKey === 'multi_signal_accuracy';
  const forceAccuracyStrategy = forceScarcityAccuracy || forceMultiSignalAccuracy;
  const usePriorityBlocksAutoBest = strategyKey === 'auto_best_priority';
  const isAutoBestFamily = strategyKey === 'auto_best' || usePriorityBlocksAutoBest || strategyKey === 'accuracy_first';
  const autoBestStrategyKey = forceScarcityAccuracy
    ? 'scarcity_driven'
    : forceMultiSignalAccuracy
      ? 'multi_signal'
      : (isAutoBestFamily ? 'auto_best' : strategyKey);
  const subjectOrderOverride = usePriorityBlocksAutoBest ? 'priority_blocks' : null;
  const autoBestStrategySet = accuracyMode ? ACCURACY_STRATEGIES : AUTO_BEST_STRATEGIES;
  const autoBestMaxStrategies = accuracyMode ? ACCURACY_MAX_STRATEGIES : AUTO_BEST_MAX_STRATEGIES;
  const scopedStrategyPool = forceScarcityAccuracy
    ? ['scarcity_driven']
    : forceMultiSignalAccuracy
      ? ['multi_signal']
      : (accuracyMode ? ACCURACY_STRATEGIES : AUTO_BEST_STRATEGIES);
  const rebalanceProfile = accuracyMode
    ? {
        inScopeCoreVariants: 14,
        inScopeExtendedVariants: 28,
        inScopeAttemptMax: 220,
        inScopeAttemptBase: 40,
        inScopeAttemptPerUnscheduled: 24,
        neighborMaxSections: 12,
        neighborCandidateSets: 36,
        neighborMaxSize: 7,
        neighborAttemptMax: 260,
        neighborAttemptBase: 48,
        neighborAttemptPerUnscheduled: 28,
      }
    : {
        inScopeCoreVariants: 8,
        inScopeExtendedVariants: 18,
        inScopeAttemptMax: 120,
        inScopeAttemptBase: 24,
        inScopeAttemptPerUnscheduled: 16,
        neighborMaxSections: 10,
        neighborCandidateSets: 24,
        neighborMaxSize: 6,
        neighborAttemptMax: 140,
        neighborAttemptBase: 36,
        neighborAttemptPerUnscheduled: 20,
      };
  let baseStrategiesToRun;
  if (forceAccuracyStrategy) {
    baseStrategiesToRun = [autoBestStrategyKey];
  } else if (autoBestStrategyKey === 'auto_best') {
    baseStrategiesToRun = getAutoBestStrategyOrder(
      ctx.sections,
      ctx.subjectsByCv,
      ctx.termSemester,
      ctx.assignments,
      autoBestStrategySet,
      variationSeedBase,
      autoBestMaxStrategies
    );
  } else {
    baseStrategiesToRun = [autoBestStrategyKey];
  }
  const strategiesToRun =
    baseStrategiesToRun.length > 0
      ? baseStrategiesToRun
      : ['year_desc_constraints'];

  const strategySummaries = [];
  let bestAttempt = null;
  let strategyUsed = strategiesToRun[0] || 'year_desc_constraints';

  const strategySeedPrefix = variationSeedBase
    ? `${variationSeedBase}|base_strategy`
    : `${termId}|base_strategy`;

  for (let index = 0; index < strategiesToRun.length; index += 1) {
    await assertNotCancelled(logId);

    const strategyId = strategiesToRun[index];
    const strategyPreset = STRATEGY_PRESETS[strategyId] || STRATEGY_PRESETS.year_desc_constraints;
    const strategyLabel = getStrategyLabel(strategyId);

    const baseRun = await runStrategyWithRetry({
      logId,
      termId,
      strategyId,
      strategyLabel,
      strategyPreset,
      priority: index,
      sections: ctx.sections,
      subjectsByCv: ctx.subjectsByCv,
      termSemester: ctx.termSemester,
      teachers: ctx.teachers,
      assignments: ctx.assignments,
      availability: ctx.availability,
      venues: ctx.venues,
      workingEntries,
      alreadyScheduled,
      regenerationMode,
      scoreContext,
      patternResolverOptions,
      seedBase: `${strategySeedPrefix}|${strategyId}|${index + 1}`,
      baselineConflictCount,
      subjectOrderOverride: resolveSubjectOrderOverride(strategyId, subjectOrderOverride),
      precomputedSectionBoosts: sectionBoostsCache,
      staticIdx,
    });

    let finalAttempt = baseRun.finalAttempt;
    let retried = baseRun.retried;
    let flexRescueApplied = false;

    if (strategyId === 'flex_rescue' && finalAttempt.unscheduled_count > 0) {
      const rescueRun = await runStrategyWithRetry({
        logId,
        termId,
        strategyId,
        strategyLabel,
        strategyPreset,
        priority: index,
        sections: ctx.sections,
        subjectsByCv: ctx.subjectsByCv,
        termSemester: ctx.termSemester,
        teachers: ctx.teachers,
        assignments: ctx.assignments,
        availability: ctx.availability,
        venues: ctx.venues,
        workingEntries,
        alreadyScheduled,
        regenerationMode,
        scoreContext,
        patternResolverOptions: flexRescuePatternResolverOptions,
        seedBase: `${strategySeedPrefix}|${strategyId}|${index + 1}|rescue`,
        baselineConflictCount,
        subjectOrderOverride: resolveSubjectOrderOverride(strategyId, subjectOrderOverride),
        precomputedSectionBoosts: sectionBoostsCache,
        staticIdx,
      });

      const rescuedAttempt = rescueRun.finalAttempt;
      if (chooseBetterFlexRescueAttempt(finalAttempt, rescuedAttempt) === rescuedAttempt) {
        finalAttempt = rescuedAttempt;
        retried = retried || rescueRun.retried;
        flexRescueApplied = true;
        patternResolverOptions = flexRescuePatternResolverOptions;
      }
    }

    const heuristicScore = getStrategyHeuristicScore(strategyId, generationPressure);
    strategySummaries.push({
      ...toStrategySummary(finalAttempt, retried, heuristicScore),
      flex_rescue_applied: flexRescueApplied || undefined,
    });

    const isFlexRescue = strategyId === 'flex_rescue';
    const chosenAttempt = isFlexRescue
      ? chooseBetterFlexRescueAttempt(bestAttempt, finalAttempt)
      : chooseBetterStrategyAttempt(bestAttempt, finalAttempt);
    if (chosenAttempt !== bestAttempt) {
      bestAttempt = chosenAttempt;
      strategyUsed = strategyId;
    }

    if (isIdealStrategyAttempt(bestAttempt)) {
      break;
    }
  }
  mark('primary_strategy_ms');

  if (
    forceMultiSignalAccuracy &&
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    bestAttempt &&
    bestAttempt.unscheduled_count > 0
  ) {
    const variantPreset = STRATEGY_PRESETS[autoBestStrategyKey] || STRATEGY_PRESETS.year_desc_constraints;
    const lightUnscheduled = isLightUnscheduledCount(bestAttempt.unscheduled_count);
    const baseOrder = sortSectionsByStrategy(
      ctx.sections,
      variantPreset.sectionSort,
      scoreContext,
      `${termId}|multi_signal_accuracy|base`
    );
    const coreVariantCount = lightUnscheduled
      ? Math.min(rebalanceProfile.inScopeCoreVariants, 6)
      : rebalanceProfile.inScopeCoreVariants;
    const extendedVariantCount = lightUnscheduled ? 0 : rebalanceProfile.inScopeExtendedVariants;
    const coreVariants = buildInScopeOrderVariants(baseOrder, coreVariantCount, false);
    const extendedVariants = extendedVariantCount > 0
      ? buildInScopeOrderVariants(baseOrder, extendedVariantCount, true)
      : [];
    const variantOrders = [...coreVariants, ...extendedVariants];
    const seenOrderKeys = new Set();

    let attemptsTried = 0;
    const baseAttemptBudget = Math.min(
      rebalanceProfile.inScopeAttemptMax,
      rebalanceProfile.inScopeAttemptBase + Math.max(bestAttempt.unscheduled_count, 1) * rebalanceProfile.inScopeAttemptPerUnscheduled
    );
    const attemptBudget = lightUnscheduled
      ? Math.min(baseAttemptBudget, rebalanceProfile.inScopeAttemptBase + 8)
      : baseAttemptBudget;

    for (const sectionOrderOverride of variantOrders) {
      await assertNotCancelled(logId);
      if (attemptsTried >= attemptBudget) break;

      const orderKey = buildSectionOrderKey(sectionOrderOverride);
      if (!orderKey || seenOrderKeys.has(orderKey)) continue;
      seenOrderKeys.add(orderKey);

      const strategyId = autoBestStrategyKey;
      const strategyLabel = getStrategyLabel(strategyId);
      const strategyPreset = STRATEGY_PRESETS[strategyId] || STRATEGY_PRESETS.year_desc_constraints;

      const { finalAttempt, retried } = await runStrategyWithRetry({
        logId,
        termId,
        strategyId,
        strategyLabel,
        strategyPreset,
        priority: 2000 + attemptsTried,
        sections: ctx.sections,
        subjectsByCv: ctx.subjectsByCv,
        termSemester: ctx.termSemester,
        teachers: ctx.teachers,
        assignments: ctx.assignments,
        availability: ctx.availability,
        venues: ctx.venues,
        workingEntries,
        alreadyScheduled,
        regenerationMode,
        scoreContext,
        patternResolverOptions,
        seedBase: `${strategySeedPrefix}|${strategyId}|variant|${orderKey}|${attemptsTried + 1}`,
        baselineConflictCount,
        sectionOrderOverride,
        subjectOrderOverride: resolveSubjectOrderOverride(strategyId, subjectOrderOverride),
        precomputedSectionBoosts: sectionBoostsCache,
        staticIdx,
      });

      attemptsTried += retried ? 2 : 1;

      const heuristicScore = getStrategyHeuristicScore(strategyId, generationPressure);
      strategySummaries.push({
        ...toStrategySummary(finalAttempt, retried, heuristicScore),
        scoped_rebalance_type: 'whole_term_variant',
      });

      const chosenAttempt = chooseBetterStrategyAttempt(bestAttempt, finalAttempt);
      if (chosenAttempt !== bestAttempt) {
        bestAttempt = chosenAttempt;
        strategyUsed = strategyId;
      }

      if (isIdealStrategyAttempt(bestAttempt)) {
        break;
      }
    }
  }

  if (
    strategyKey === 'flex_rescue' &&
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    bestAttempt &&
    bestAttempt.unscheduled_count > 0
  ) {
    const variantPreset = STRATEGY_PRESETS[autoBestStrategyKey] || STRATEGY_PRESETS.year_desc_constraints;
    const unscheduledCount = Math.max(bestAttempt.unscheduled_count, 0);
    const lightUnscheduled = isLightUnscheduledCount(unscheduledCount);
    const baseOrder = sortSectionsByStrategy(
      ctx.sections,
      variantPreset.sectionSort,
      scoreContext,
      `${termId}|flex_rescue|base`
    );
    // Halved (2026-08-19 speed pass, round 2): instrumentation showed this
    // whole variant-search block at 55-58s (over half of total runtime) even
    // on runs where it still didn't fully close unscheduled on its own — the
    // later, much cheaper rescue tiers (full-term neighbor, single-entry
    // swap) ended up doing the final closing work regardless. Round 1 only
    // cut the lightUnscheduled (<=1) branch and barely moved the needle —
    // identical "attempts tried" before/after proved the real runs here were
    // landing in the >1 branch instead, which is the one actually cut now.
    // Fewer variant orderings tried is a bet that the later tiers already
    // cover the gap; re-verify 0-unscheduled after this change, and dial back
    // up if it doesn't hold.
    // Cut again (round 3): after the staticIdx/combineIdx fix across the four
    // rescue tiers, this block was still the single largest phase (~32s of a
    // ~69s total) and unlike full-term neighbor rescue (which used its full
    // attempt budget to reach 0 unscheduled — no slack there), this block was
    // not the one closing the last gaps; the rescue tiers were. Trimmed
    // further on the same bet as round 2.
    const coreVariantCount = Math.min(rebalanceProfile.inScopeCoreVariants, lightUnscheduled ? 1 : 2);
    const extendedVariantCount = lightUnscheduled ? 0 : Math.min(rebalanceProfile.inScopeExtendedVariants, 3);
    const coreVariants = buildInScopeOrderVariants(baseOrder, coreVariantCount, false);
    const extendedVariants = extendedVariantCount > 0
      ? buildInScopeOrderVariants(baseOrder, extendedVariantCount, true)
      : [];
    const variantOrders = [...coreVariants, ...extendedVariants];
    const hasDayCaps = generationPressure?.hasSectionDayCaps === true;

    if (hasDayCaps) {
      const dayCapPreset = STRATEGY_PRESETS.day_cap_tightest_first;
      const dayCapOrder = sortSectionsByStrategy(
        ctx.sections,
        dayCapPreset.sectionSort,
        scoreContext,
        `${termId}|flex_rescue|day_cap`
      );
      const dayCapCoreCount = Math.min(rebalanceProfile.inScopeCoreVariants, lightUnscheduled ? 1 : 2);
      const dayCapExtendedCount = lightUnscheduled ? 0 : Math.min(rebalanceProfile.inScopeExtendedVariants, 2);
      const dayCapCore = buildInScopeOrderVariants(dayCapOrder, dayCapCoreCount, false);
      const dayCapExtended = dayCapExtendedCount > 0
        ? buildInScopeOrderVariants(dayCapOrder, dayCapExtendedCount, true)
        : [];
      variantOrders.push(...dayCapCore, ...dayCapExtended);
    }
    const seenOrderKeys = new Set();

    let attemptsTried = 0;
    const baseAttemptBudget = Math.min(
      70,
      10 + Math.max(unscheduledCount, 1) * 6 + (hasDayCaps ? 8 : 0)
    );
    const attemptBudget = lightUnscheduled
      ? Math.min(baseAttemptBudget, 24)
      : baseAttemptBudget;

    for (const sectionOrderOverride of variantOrders) {
      await assertNotCancelled(logId);
      if (attemptsTried >= attemptBudget) break;

      const orderKey = buildSectionOrderKey(sectionOrderOverride);
      if (!orderKey || seenOrderKeys.has(orderKey)) continue;
      seenOrderKeys.add(orderKey);

      const strategyId = autoBestStrategyKey;
      const strategyLabel = getStrategyLabel(strategyId);
      const strategyPreset = STRATEGY_PRESETS[strategyId] || STRATEGY_PRESETS.year_desc_constraints;

      const baseRun = await runStrategyWithRetry({
        logId,
        termId,
        strategyId,
        strategyLabel,
        strategyPreset,
        priority: 3000 + attemptsTried,
        sections: ctx.sections,
        subjectsByCv: ctx.subjectsByCv,
        termSemester: ctx.termSemester,
        teachers: ctx.teachers,
        assignments: ctx.assignments,
        availability: ctx.availability,
        venues: ctx.venues,
        workingEntries,
        alreadyScheduled,
        regenerationMode,
        scoreContext,
        patternResolverOptions: basePatternResolverOptions,
        seedBase: `${strategySeedPrefix}|${strategyId}|variant|${orderKey}|${attemptsTried + 1}`,
        baselineConflictCount,
        sectionOrderOverride,
        subjectOrderOverride: resolveSubjectOrderOverride(strategyId, subjectOrderOverride),
        disableRetry: true,
        precomputedSectionBoosts: sectionBoostsCache,
        staticIdx,
      });

      let finalAttempt = baseRun.finalAttempt;
      let retried = baseRun.retried;
      let flexRescueApplied = false;

      if (finalAttempt.unscheduled_count > 0) {
        const rescueRun = await runStrategyWithRetry({
          logId,
          termId,
          strategyId,
          strategyLabel,
          strategyPreset,
          priority: 3000 + attemptsTried,
          sections: ctx.sections,
          subjectsByCv: ctx.subjectsByCv,
          termSemester: ctx.termSemester,
          teachers: ctx.teachers,
          assignments: ctx.assignments,
          availability: ctx.availability,
          venues: ctx.venues,
          workingEntries,
          alreadyScheduled,
          regenerationMode,
          scoreContext,
          patternResolverOptions: flexRescuePatternResolverOptions,
          seedBase: `${strategySeedPrefix}|${strategyId}|variant|${orderKey}|${attemptsTried + 1}|rescue`,
          baselineConflictCount,
          sectionOrderOverride,
          subjectOrderOverride: resolveSubjectOrderOverride(strategyId, subjectOrderOverride),
          disableRetry: true,
          precomputedSectionBoosts: sectionBoostsCache,
          staticIdx,
        });

        const rescuedAttempt = rescueRun.finalAttempt;
        if (chooseBetterFlexRescueAttempt(finalAttempt, rescuedAttempt) === rescuedAttempt) {
          finalAttempt = rescuedAttempt;
          retried = retried || rescueRun.retried;
          flexRescueApplied = true;
        }
      }

      attemptsTried += 1;

      const heuristicScore = getStrategyHeuristicScore(strategyId, generationPressure);
      strategySummaries.push({
        ...toStrategySummary(finalAttempt, retried, heuristicScore),
        scoped_rebalance_type: 'flex_rescue_variant',
        flex_rescue_applied: flexRescueApplied || undefined,
      });

      const chosenAttempt = chooseBetterFlexRescueAttempt(bestAttempt, finalAttempt);
      if (chosenAttempt !== bestAttempt) {
        bestAttempt = chosenAttempt;
        strategyUsed = strategyId;
        if (flexRescueApplied) {
          patternResolverOptions = flexRescuePatternResolverOptions;
        }
      }

      if (isIdealStrategyAttempt(bestAttempt)) {
        break;
      }
    }
  }
  mark('variant_search_ms');

  const blockerFocusInfo = {
    attempted: false,
    applied: false,
    blocker_counts: null,
    strategies_tried: [],
  };

  if (
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    bestAttempt &&
    bestAttempt.unscheduled_count > 0
  ) {
    const subjectLookup = buildSubjectLookup(ctx.subjectsByCv);
    const sectionLookup = buildSectionLookup(ctx.sections);
    const projectedEntries = [
      ...workingEntries,
      ...bestAttempt.blueprints.map(toProjectedEntry),
    ];
    const diagnostics = buildUnscheduledDiagnostics(
      (bestAttempt.unscheduled || []).slice(0, 6),
      {
        termId,
        subjectsById: subjectLookup,
        sectionsById: sectionLookup,
        teachers: ctx.teachers,
        assignments: ctx.assignments,
        availability: ctx.availability,
        venues: ctx.venues,
        existingEntries: projectedEntries,
      },
      patternResolverOptions
    );

    const blockerCounts = classifyUnscheduledBlockers(diagnostics);
    // Cut 3->2 in the same speed pass as the flex_rescue variant-search trim
    // above: this block only runs after that one still left unscheduled
    // items, and full-term neighbor rescue (which runs next) is the tier
    // that has consistently been closing the remaining gap.
    const focusLimit = isLightUnscheduledCount(bestAttempt.unscheduled_count) ? 1 : 2;
    const focusStrategies = selectBlockerFocusStrategies(blockerCounts, strategyUsed).slice(0, focusLimit);

    if (focusStrategies.length > 0) {
      blockerFocusInfo.attempted = true;
      blockerFocusInfo.blocker_counts = blockerCounts;
      blockerFocusInfo.strategies_tried = [...focusStrategies];
    }

    let attemptsTried = 0;
    for (const strategyCandidate of focusStrategies) {
      await assertNotCancelled(logId);

      const strategyPreset = STRATEGY_PRESETS[strategyCandidate] || STRATEGY_PRESETS.year_desc_constraints;
      const { finalAttempt, retried } = await runStrategyWithRetry({
        logId,
        termId,
        strategyId: strategyCandidate,
        strategyLabel: getStrategyLabel(strategyCandidate),
        strategyPreset,
        priority: 4000 + attemptsTried,
        sections: ctx.sections,
        subjectsByCv: ctx.subjectsByCv,
        termSemester: ctx.termSemester,
        teachers: ctx.teachers,
        assignments: ctx.assignments,
        availability: ctx.availability,
        venues: ctx.venues,
        workingEntries,
        alreadyScheduled,
        regenerationMode,
        scoreContext,
        patternResolverOptions,
        seedBase: `${termId}|blocker_focus|${strategyCandidate}|${attemptsTried + 1}`,
        baselineConflictCount,
        subjectOrderOverride: resolveSubjectOrderOverride(strategyCandidate, subjectOrderOverride),
        precomputedSectionBoosts: sectionBoostsCache,
        staticIdx,
      });

      attemptsTried += retried ? 2 : 1;

      const heuristicScore = getStrategyHeuristicScore(strategyCandidate, generationPressure);
      strategySummaries.push({
        ...toStrategySummary(finalAttempt, retried, heuristicScore),
        scoped_rebalance_type: 'blocker_focus',
      });

      const chosenAttempt = chooseBetterStrategyAttempt(bestAttempt, finalAttempt);
      if (chosenAttempt !== bestAttempt) {
        bestAttempt = chosenAttempt;
        strategyUsed = finalAttempt.strategy_id;
        blockerFocusInfo.applied = true;
      }

      if (isIdealStrategyAttempt(bestAttempt)) {
        break;
      }
    }
  }
  mark('blocker_focus_ms');

  const fallbackStrategyId = strategiesToRun[0] || 'year_desc_constraints';
  const fallbackStrategyPreset =
    STRATEGY_PRESETS[fallbackStrategyId] || STRATEGY_PRESETS.year_desc_constraints;

  let selectedAttempt = bestAttempt || {
    strategy_id: fallbackStrategyId,
    strategy_label: getStrategyLabel(fallbackStrategyId),
    section_sort: fallbackStrategyPreset.sectionSort,
    subject_order: fallbackStrategyPreset.subjectOrder || 'normal',
    reverse_sections: false,
    priority: 0,
    section_count: ctx.sections.length,
    blueprints: [],
    unscheduled: [],
    unscheduled_count: 0,
    sections_covered: 0,
    entries_created: 0,
    projected_conflicts: baselineConflictCount,
    projected_conflicts_delta: 0,
  };

  strategyUsed = selectedAttempt.strategy_id || strategyUsed || fallbackStrategyId;

  // baselineConflictCount above only reflects entries outside this run's
  // scope (workingEntries) — for a full regeneration that's always [], so it
  // was permanently 0 no matter what the primary strategy pass actually
  // produced. Every rescue tier below gates its own swaps on "does this make
  // things worse than baseline" — with a baseline stuck at 0, a single
  // pre-existing conflict already inside the selected attempt (e.g. a
  // max_teaching_days violation the pattern resolver accepted as a soft
  // fallback rather than leave something unscheduled) silently poisoned
  // every tier's gate: mergedConflictCount was never going to be <= 0, so
  // even a swap that was a strict improvement and had nothing to do with
  // that conflict got rejected. Refresh it now that selectedAttempt actually
  // exists, so each tier's before/after comparison reflects the real state
  // it's starting from.
  baselineConflictCount = detectAllConflicts([
    ...workingEntries,
    ...selectedAttempt.blueprints.map(toProjectedEntry),
  ]).length;


  const localRebalanceInfo = await runLocalSectionRebalance({
    logId,
    termId,
    scope,
    regenerationMode,
    selectedAttempt,
    ctx,
    workingEntries,
    scoreContext,
    patternResolverOptions,
    baselineConflictCount,
    staticIdx,
  });

  if (localRebalanceInfo.applied && localRebalanceInfo.attempt) {
    selectedAttempt = localRebalanceInfo.attempt;
  }
  mark('local_rebalance_ms');
  let fullTermNeighborRescueInfo = { attempted: false, applied: false };

  if (
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    selectedAttempt.unscheduled_count > 0
  ) {
    const rescueResult = await runFullTermNeighborRescue({
      logId,
      termId,
      selectedAttempt,
      ctx,
      workingEntries,
      patternResolverOptions,
      baselineConflictCount,
      strategiesToRun,
      scopedStrategyPool,
      strategyUsed,
      generationPressure,
      staticIdx,
    });

    fullTermNeighborRescueInfo = {
      attempted: rescueResult.attempted,
      applied: rescueResult.applied,
      attempts_tried: rescueResult.attempts_tried,
      candidate_sets_tried: rescueResult.candidate_sets_tried,
      rebalance_neighbors: rescueResult.rebalance_neighbors,
      target_before: rescueResult.target_before,
      target_after: rescueResult.target_after,
    };

    if (rescueResult.applied) {
      selectedAttempt = rescueResult.attempt;
      strategyUsed = rescueResult.strategy_id || strategyUsed;
      strategySummaries.push(rescueResult.summary_entry);
    }
  }
  mark('full_term_neighbor_rescue_ms');
  let singleEntrySwapRescueInfo = { attempted: false, applied: false };

  if (
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    selectedAttempt.unscheduled_count > 0
  ) {
    const swapResult = await runSingleEntrySwapRescue({
      logId,
      termId,
      selectedAttempt,
      ctx,
      workingEntries,
      patternResolverOptions,
      baselineConflictCount,
      generationPressure,
      staticIdx,
    });

    singleEntrySwapRescueInfo = {
      attempted: swapResult.attempted,
      applied: swapResult.applied,
      swaps: swapResult.swaps,
    };

    if (swapResult.applied) {
      selectedAttempt = swapResult.attempt;
      strategySummaries.push(swapResult.summary_entry);
    }
  }
  mark('single_entry_swap_rescue_ms');
  let venueCongestionRescueInfo = { attempted: false, applied: false };

  if (
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    selectedAttempt.unscheduled_count > 0
  ) {
    const congestionResult = await runVenueCongestionRescue({
      logId,
      termId,
      selectedAttempt,
      ctx,
      workingEntries,
      patternResolverOptions,
      baselineConflictCount,
      generationPressure,
      staticIdx,
    });

    venueCongestionRescueInfo = {
      attempted: congestionResult.attempted,
      applied: congestionResult.applied,
      swaps: congestionResult.swaps,
    };

    if (congestionResult.applied) {
      selectedAttempt = congestionResult.attempt;
      strategySummaries.push(congestionResult.summary_entry);
    }
  }
  mark('venue_congestion_rescue_ms');
  let splitLecLabVenueRescueInfo = { attempted: false, applied: false };

  if (
    SPLIT_LEC_LAB_VENUE_RESCUE_ENABLED &&
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    selectedAttempt.unscheduled_count > 0
  ) {
    const splitVenueResult = await runSplitLecLabVenueRescue({
      logId,
      termId,
      selectedAttempt,
      ctx,
      workingEntries,
      patternResolverOptions,
      baselineConflictCount,
      generationPressure,
      staticIdx,
    });

    splitLecLabVenueRescueInfo = {
      attempted: splitVenueResult.attempted,
      applied: splitVenueResult.applied,
      swaps: splitVenueResult.swaps,
    };

    if (splitVenueResult.applied) {
      selectedAttempt = splitVenueResult.attempt;
      strategySummaries.push(splitVenueResult.summary_entry);
    }
  }
  mark('split_lec_lab_venue_rescue_ms');
  let quotaRebalanceRescueInfo = { attempted: false, applied: false };

  // No unscheduled_count check here on purpose — see the comment inside
  // runQuotaRebalanceRescue itself for why this tier always gets a chance
  // to run, even when the item-placement tiers above couldn't fully clear
  // unscheduled_count to 0.
  if (
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration'
  ) {
    const rebalanceResult = await runQuotaRebalanceRescue({
      logId,
      termId,
      selectedAttempt,
      ctx,
      workingEntries,
      patternResolverOptions,
      baselineConflictCount,
      generationPressure,
      staticIdx,
    });

    quotaRebalanceRescueInfo = {
      attempted: rebalanceResult.attempted,
      applied: rebalanceResult.applied,
      swaps: rebalanceResult.swaps,
      debug: rebalanceResult.debug,
    };

    if (rebalanceResult.applied) {
      selectedAttempt = rebalanceResult.attempt;
      strategySummaries.push(rebalanceResult.summary_entry);
    }
  }
  mark('quota_rebalance_rescue_ms');
  let roomPreferenceRescueInfo = { attempted: false, applied: false };

  if (
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    selectedAttempt.unscheduled_count === 0
  ) {
    const roomResult = await runRoomPreferenceRescue({
      logId,
      termId,
      selectedAttempt,
      ctx,
      workingEntries,
      patternResolverOptions,
      baselineConflictCount,
      generationPressure,
      staticIdx,
    });

    roomPreferenceRescueInfo = {
      attempted: roomResult.attempted,
      applied: roomResult.applied,
      swaps: roomResult.swaps,
    };

    if (roomResult.applied) {
      selectedAttempt = roomResult.attempt;
      strategySummaries.push(roomResult.summary_entry);
    }
  }
  mark('room_preference_rescue_ms');
  let maxTeachingDaysRescueInfo = { attempted: false, applied: false };

  if (
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    selectedAttempt.unscheduled_count === 0
  ) {
    const maxDaysResult = await runMaxTeachingDaysRescue({
      logId,
      termId,
      selectedAttempt,
      ctx,
      workingEntries,
      patternResolverOptions,
      baselineConflictCount,
      generationPressure,
      staticIdx,
    });

    maxTeachingDaysRescueInfo = {
      attempted: maxDaysResult.attempted,
      applied: maxDaysResult.applied,
      swaps: maxDaysResult.swaps,
      debug: maxDaysResult.debug,
    };

    if (maxDaysResult.applied) {
      selectedAttempt = maxDaysResult.attempt;
      strategySummaries.push(maxDaysResult.summary_entry);
    }
  }
  mark('max_teaching_days_rescue_ms');
  // Preferred-room satisfaction, measured on the FINAL blueprints — after every
  // rescue tier, including the ones that run after room_preference_rescue and
  // can move a preferring entry back out of its room. Reporting only; it does
  // not gate or change any placement. Without this an unmet preference is
  // invisible in the report and only findable by eyeballing the schedule.
  const preferredRoomSatisfaction = (() => {
    const preferredByTeacherSubject = new Map(
      (ctx.assignments || [])
        .filter((a) => a.preferred_venue_id)
        .map((a) => [`${a.teacher_id}|${a.subject_id}`, a.preferred_venue_id])
    );
    if (preferredByTeacherSubject.size === 0) return null;

    const venuesById = new Map((ctx.venues || []).map((v) => [v.id, v]));
    const sectionsById = new Map((ctx.sections || []).map((s) => [s.id, s]));
    const teachersById = new Map((ctx.teachers || []).map((t) => [t.id, t]));
    const finalProjected = [...workingEntries, ...selectedAttempt.blueprints.map(toProjectedEntry)];

    let honored = 0;
    const misses = [];
    for (const bp of selectedAttempt.blueprints) {
      const preferredVenueId = preferredByTeacherSubject.get(`${bp.teacher_id}|${bp.subject_id}`);
      if (!preferredVenueId) continue;
      if (bp.venue_id === preferredVenueId) { honored += 1; continue; }

      // Name whatever actually held the preferred room at this exact slot, so
      // the report says WHY the preference lost rather than only that it did.
      const occupant = finalProjected.find(
        (e) =>
          e.venue_id === preferredVenueId &&
          Number(e.day) === Number(bp.day) &&
          isTimeOverlap(e.start_time, e.end_time, bp.start_time, bp.end_time)
      );
      const occupantSection = occupant ? sectionsById.get(occupant.section_id) : null;
      const teacher = teachersById.get(bp.teacher_id);

      misses.push({
        subject: getSubjectsForSection(sectionsById.get(bp.section_id), ctx.subjectsByCv, ctx.termSemester)
          .find((s) => s.id === bp.subject_id)?.subject_code || bp.subject_id,
        section: sectionsById.get(bp.section_id)?.section_code || bp.section_id,
        teacher: teacher ? `${teacher.first_name} ${teacher.last_name}` : bp.teacher_id,
        day: bp.day,
        start_time: bp.start_time,
        end_time: bp.end_time,
        preferred_venue: venuesById.get(preferredVenueId)?.name || preferredVenueId,
        placed_in_venue: venuesById.get(bp.venue_id)?.name || bp.venue_id,
        blocked_by: occupant
          ? `${occupant.subject?.subject_code || occupant.subject_id} (${occupantSection?.section_code || occupant.section_id})`
          : null,
      });
    }

    return { honored, missed: misses.length, misses };
  })();

  const targetSectionIds = new Set(ctx.sections.map((section) => section.id));
  const sectionsToClearAtCommit = regenerationMode === 'replace_section'
    ? new Set(ctx.sections.map((section) => section.id))
    : new Set();

  const scopedRebalanceInfo = {
    attempted: false,
    applied: false,
    in_scope: null,
    neighbor: null,
  };

  // Scoped in-scope rebalance: try alternate section orders before expanding neighbors.
  if (
    scope !== 'whole_term' &&
    regenerationMode === 'replace_section' &&
    selectedAttempt.unscheduled_count > 0
  ) {
    const scopedStrategyCandidates = getScopedRebalanceStrategyCandidatesWithPool(
      strategyUsed,
      strategiesToRun,
      scopedStrategyPool
    );
    const beforeSummary = summarizeAttemptForSectionSet(selectedAttempt, targetSectionIds);
    const selectedPreset = STRATEGY_PRESETS[strategyUsed] || STRATEGY_PRESETS.year_desc_constraints;
    const lightUnscheduled = isLightUnscheduledCount(beforeSummary.unscheduled_count);
    const baseOrder = sortSectionsByStrategy(
      ctx.sections,
      selectedPreset.sectionSort,
      scoreContext,
      `${termId}|in_scope_rebalance|base|${strategyUsed}`
    );
    const coreVariantCount = lightUnscheduled
      ? Math.min(rebalanceProfile.inScopeCoreVariants, 4)
      : rebalanceProfile.inScopeCoreVariants;
    const extendedVariantCount = lightUnscheduled ? 0 : rebalanceProfile.inScopeExtendedVariants;
    const coreVariants = buildInScopeOrderVariants(baseOrder, coreVariantCount, false);
    const extendedVariants = extendedVariantCount > 0
      ? buildInScopeOrderVariants(baseOrder, extendedVariantCount, true)
      : [];
    const seenOrderKeys = new Set();

    let attemptsTried = 0;
    const baseAttemptBudget = Math.min(
      rebalanceProfile.inScopeAttemptMax,
      rebalanceProfile.inScopeAttemptBase + Math.max(beforeSummary.unscheduled_count, 1) * rebalanceProfile.inScopeAttemptPerUnscheduled
    );
    const attemptBudget = lightUnscheduled
      ? Math.min(baseAttemptBudget, rebalanceProfile.inScopeAttemptBase + 8)
      : baseAttemptBudget;
    let bestInScopeAttempt = selectedAttempt;
    let usedExtendedTier = false;

    const evaluateVariants = async (variants, tier) => {
      for (const sectionOrderOverride of variants) {
        await assertNotCancelled(logId);
        if (attemptsTried >= attemptBudget) return;

        const orderKey = buildSectionOrderKey(sectionOrderOverride);
        if (!orderKey || seenOrderKeys.has(orderKey)) continue;

        seenOrderKeys.add(orderKey);
        if (tier === 'extended') usedExtendedTier = true;

        for (const strategyCandidate of scopedStrategyCandidates) {
          if (attemptsTried >= attemptBudget) return;

          const preset = STRATEGY_PRESETS[strategyCandidate] || STRATEGY_PRESETS.year_desc_constraints;
          const { finalAttempt, retried } = await runStrategyWithRetry({
            logId,
            termId,
            strategyId: strategyCandidate,
            strategyLabel: getStrategyLabel(strategyCandidate),
            strategyPreset: preset,
            priority: 1000 + attemptsTried,
            sections: ctx.sections,
            subjectsByCv: ctx.subjectsByCv,
            termSemester: ctx.termSemester,
            teachers: ctx.teachers,
            assignments: ctx.assignments,
            availability: ctx.availability,
            venues: ctx.venues,
            workingEntries,
            alreadyScheduled,
            regenerationMode,
            scoreContext,
            patternResolverOptions,
            seedBase: `${termId}|in_scope_rebalance|${strategyCandidate}|${tier}|${orderKey}|${attemptsTried + 1}`,
            baselineConflictCount,
            sectionOrderOverride,
            subjectOrderOverride: resolveSubjectOrderOverride(strategyCandidate, subjectOrderOverride),
            precomputedSectionBoosts: sectionBoostsCache,
            staticIdx,
          });

          attemptsTried += retried ? 2 : 1;

          const candidateSummary = summarizeAttemptForSectionSet(finalAttempt, targetSectionIds);
          const baselineSummary = summarizeAttemptForSectionSet(bestInScopeAttempt, targetSectionIds);

          if (!isScopedSummaryBetter(candidateSummary, baselineSummary)) {
            continue;
          }

          if (chooseBetterStrategyAttempt(bestInScopeAttempt, finalAttempt) !== finalAttempt) {
            continue;
          }

          bestInScopeAttempt = finalAttempt;
          strategyUsed = finalAttempt.strategy_id;

          if (isIdealStrategyAttempt(bestInScopeAttempt)) {
            return;
          }
        }
      }
    };

    await evaluateVariants(coreVariants, 'core');

    if (
      attemptsTried < attemptBudget &&
      !isIdealStrategyAttempt(bestInScopeAttempt) &&
      extendedVariants.length > 0
    ) {
      await evaluateVariants(extendedVariants, 'extended');
    }

    const applied = bestInScopeAttempt !== selectedAttempt;
    if (applied) {
      selectedAttempt = bestInScopeAttempt;
        const heuristicScore = getStrategyHeuristicScore(bestInScopeAttempt.strategy_id, generationPressure);
        strategySummaries.push({
          ...toStrategySummary(bestInScopeAttempt, false, heuristicScore),
        scoped_rebalance_tier: usedExtendedTier ? 'extended' : 'core',
        scoped_rebalance_type: 'in_scope',
      });
    }

    scopedRebalanceInfo.attempted = true;
    scopedRebalanceInfo.applied = scopedRebalanceInfo.applied || applied;
    scopedRebalanceInfo.in_scope = {
      attempted: true,
      applied,
      search_tier: usedExtendedTier ? 'extended' : 'core',
      attempt_budget: attemptBudget,
      attempts_tried: attemptsTried,
      order_variants_considered: seenOrderKeys.size,
      target_before: beforeSummary,
      target_after: summarizeAttemptForSectionSet(selectedAttempt, targetSectionIds),
    };
  }

  // Scoped neighbor rebalance: if still blocked, expand search with nearby sections.
  if (
    scope !== 'whole_term' &&
    regenerationMode === 'replace_section' &&
    selectedAttempt.unscheduled_count > 0
  ) {
    const beforeSummary = summarizeAttemptForSectionSet(selectedAttempt, targetSectionIds);
    const lightUnscheduled = isLightUnscheduledCount(beforeSummary.unscheduled_count);
    const maxNeighborSections = lightUnscheduled
      ? Math.min(rebalanceProfile.neighborMaxSections, 6)
      : rebalanceProfile.neighborMaxSections;
    const rankedNeighborIds = selectNeighborSectionIdsForRebalance({
      targetSections: ctx.sections,
      unscheduled: selectedAttempt.unscheduled,
      assignments: ctx.assignments,
      workingEntries,
      maxNeighborSections,
    });

    // See buildTeacherCoverageCandidateSets — computed here too (this path already
    // "affords to search wide" per the comment above runFullTermNeighborRescue, but the
    // same tie-break-starvation gap applies whenever a teacher's sections outnumber what
    // the generic ranked sampling happens to keep together in one set).
    const teacherCoverageSets = buildTeacherCoverageCandidateSets({
      targetSections: ctx.sections,
      unscheduled: selectedAttempt.unscheduled,
      assignments: ctx.assignments,
      workingEntries,
    });
    const teacherCoverageIds = new Set(teacherCoverageSets.flat());
    const fetchNeighborIds = [...new Set([...rankedNeighborIds, ...teacherCoverageIds])];

    let attemptsTried = 0;
    let candidateSetsTried = 0;
    let applied = false;
    let neighborSectionNames = [];

    if (fetchNeighborIds.length > 0) {
      const neighborPoolSectionsRaw = await fetchSectionsByIds(termId, ctx.termSemester, fetchNeighborIds, ctx.isSummer);
      const neighborPoolSections = applySectionDayCapsToSections(
        neighborPoolSectionsRaw,
        sectionDayCapByProgramYear
      );
      const neighborPoolById = new Map(
        neighborPoolSections.map((section) => [section.id, section])
      );

      const neighborCvIds = [
        ...new Set(neighborPoolSections.map((section) => section.curriculum_version_id).filter(Boolean)),
      ];
      const missingCvIds = neighborCvIds.filter((cvId) => !ctx.subjectsByCv[cvId]);
      const extraSubjectRows = await fetchSubjectsByCurriculumIds(missingCvIds);
      const mergedSubjectsByCv = mergeSubjectsByCv(ctx.subjectsByCv, extraSubjectRows);

      const sampledCandidateSets = buildNeighborCandidateSets(rankedNeighborIds, {
        maxSets: lightUnscheduled
          ? Math.min(rebalanceProfile.neighborCandidateSets, 12)
          : rebalanceProfile.neighborCandidateSets,
        maxNeighborSize: lightUnscheduled
          ? Math.min(rebalanceProfile.neighborMaxSize, 3)
          : rebalanceProfile.neighborMaxSize,
      });
      const sampledSetKeys = new Set(sampledCandidateSets.map((set) => buildNeighborSetKey(set)));
      const extraCoverageSets = teacherCoverageSets.filter(
        (set) => !sampledSetKeys.has(buildNeighborSetKey(set))
      );
      const candidateSets = [...extraCoverageSets, ...sampledCandidateSets];
      const scopedStrategyCandidates = getScopedRebalanceStrategyCandidatesWithPool(
        strategyUsed,
        strategiesToRun,
        scopedStrategyPool
      );

      const baseAttemptBudget = Math.min(
        rebalanceProfile.neighborAttemptMax,
        rebalanceProfile.neighborAttemptBase + Math.max(beforeSummary.unscheduled_count, 1) * rebalanceProfile.neighborAttemptPerUnscheduled
      );
      const attemptBudget = lightUnscheduled
        ? Math.min(baseAttemptBudget, rebalanceProfile.neighborAttemptBase + 8)
        : baseAttemptBudget;
      let bestNeighborAttempt = null;
      let bestNeighborSummary = beforeSummary;
      let bestNeighborIds = [];
      const seenSetKeys = new Set();

      for (const rawNeighborSet of candidateSets) {
        await assertNotCancelled(logId);
        if (attemptsTried >= attemptBudget) break;

        const neighborSet = rawNeighborSet.filter((sectionId) => neighborPoolById.has(sectionId));
        if (neighborSet.length === 0) continue;

        const setKey = buildNeighborSetKey(neighborSet);
        if (!setKey || seenSetKeys.has(setKey)) continue;

        seenSetKeys.add(setKey);
        candidateSetsTried += 1;

        const neighborSections = neighborSet
          .map((sectionId) => neighborPoolById.get(sectionId))
          .filter(Boolean);
        const neighborSetIds = new Set(neighborSections.map((section) => section.id));

        const combinedSectionsMap = new Map(
          [...ctx.sections, ...neighborSections].map((section) => [section.id, section])
        );
        const combinedSections = [...combinedSectionsMap.values()];

        const combinedWorkingEntries = workingEntries
          .filter((entry) => !neighborSetIds.has(entry.section_id));
        const combinedAlreadyScheduled = new Set(
          combinedWorkingEntries.map((entry) => `${entry.section_id}_${entry.subject_id}`)
        );

        const combinedScoreContext = {
          sectionConstraintScores: buildSectionConstraintScores(
            combinedSections,
            mergedSubjectsByCv,
            ctx.termSemester,
            ctx.assignments
          ),
          sectionVenuePressureScores: buildSectionVenuePressureScores(
            combinedSections,
            mergedSubjectsByCv,
            ctx.termSemester
          ),
          sectionBottleneckScores: buildSectionBottleneckScores(
            combinedSections,
            mergedSubjectsByCv,
            ctx.termSemester,
            ctx.assignments,
            ctx.teachers,
            ctx.availability
          ),
          sectionSessionDensityScores: buildSectionSessionDensityScores(
            combinedSections,
            mergedSubjectsByCv,
            ctx.termSemester
          ),
          sectionTeacherScarcityScores: buildSectionTeacherScarcityScores(
            combinedSections,
            mergedSubjectsByCv,
            ctx.termSemester,
            ctx.assignments
          ),
        };

        for (const strategyCandidate of scopedStrategyCandidates) {
          if (attemptsTried >= attemptBudget) break;

          const preset = STRATEGY_PRESETS[strategyCandidate] || STRATEGY_PRESETS.year_desc_constraints;
          const { finalAttempt, retried } = await runStrategyWithRetry({
            logId,
            termId,
            strategyId: strategyCandidate,
            strategyLabel: getStrategyLabel(strategyCandidate),
            strategyPreset: preset,
            priority: 2000 + attemptsTried,
            sections: combinedSections,
            subjectsByCv: mergedSubjectsByCv,
            termSemester: ctx.termSemester,
            teachers: ctx.teachers,
            assignments: ctx.assignments,
            availability: ctx.availability,
            venues: ctx.venues,
            workingEntries: combinedWorkingEntries,
            alreadyScheduled: combinedAlreadyScheduled,
            regenerationMode,
            scoreContext: combinedScoreContext,
            patternResolverOptions,
            seedBase: `${termId}|neighbor_rebalance|${strategyCandidate}|${setKey}|${attemptsTried + 1}`,
            baselineConflictCount,
            subjectOrderOverride: resolveSubjectOrderOverride(strategyCandidate, subjectOrderOverride),
            staticIdx,
          });

          attemptsTried += retried ? 2 : 1;

          const candidateSummary = summarizeAttemptForSectionSet(finalAttempt, targetSectionIds);
          if (!isScopedSummaryBetter(candidateSummary, bestNeighborSummary)) {
            continue;
          }

          if (chooseBetterStrategyAttempt(selectedAttempt, finalAttempt) !== finalAttempt) {
            continue;
          }

          bestNeighborSummary = candidateSummary;
          bestNeighborAttempt = finalAttempt;
          bestNeighborIds = [...neighborSetIds];
          strategyUsed = finalAttempt.strategy_id;

          if (isIdealStrategyAttempt(finalAttempt)) {
            break;
          }
        }

        if (bestNeighborAttempt && isIdealStrategyAttempt(bestNeighborAttempt)) {
          break;
        }
      }

      if (bestNeighborAttempt) {
        selectedAttempt = bestNeighborAttempt;
        applied = true;
        for (const sectionId of bestNeighborIds) {
          sectionsToClearAtCommit.add(sectionId);
        }

        neighborSectionNames = bestNeighborIds
          .map((sectionId) => neighborPoolById.get(sectionId)?.section_code)
          .filter(Boolean)
          .sort((left, right) => String(left).localeCompare(String(right)));

        const heuristicScore = getStrategyHeuristicScore(bestNeighborAttempt.strategy_id, generationPressure);
        strategySummaries.push({
          ...toStrategySummary(bestNeighborAttempt, false, heuristicScore),
          scoped_rebalance_type: 'neighbor',
          rebalance_neighbors: bestNeighborIds.length,
        });
      }
    }

    scopedRebalanceInfo.attempted = true;
    scopedRebalanceInfo.applied = scopedRebalanceInfo.applied || applied;
    scopedRebalanceInfo.neighbor = {
      attempted: true,
      applied,
      attempts_tried: attemptsTried,
      candidate_sets_tried: candidateSetsTried,
      rebalance_neighbors: neighborSectionNames,
      target_before: beforeSummary,
      target_after: summarizeAttemptForSectionSet(selectedAttempt, targetSectionIds),
    };
  }

  let bigRocksAbSummary = null;

  if (
    bigRocksAbTest &&
    scope === 'whole_term' &&
    regenerationMode === 'full_regeneration' &&
    selectedAttempt
  ) {
    const strategyPreset =
      STRATEGY_PRESETS[selectedAttempt.strategy_id] || STRATEGY_PRESETS.year_desc_constraints;

    const baselineAttempt = await runStrategyAttempt({
      logId,
      termId,
      strategyId: selectedAttempt.strategy_id,
      strategyLabel: selectedAttempt.strategy_label,
      strategyPreset,
      priority: -1,
      subjectOrder: selectedAttempt.subject_order,
      reverseSections: selectedAttempt.reverse_sections,
      sections: ctx.sections,
      subjectsByCv: ctx.subjectsByCv,
      termSemester: ctx.termSemester,
      teachers: ctx.teachers,
      assignments: ctx.assignments,
      availability: ctx.availability,
      venues: ctx.venues,
      workingEntries,
      alreadyScheduled,
      regenerationMode,
      scoreContext,
      patternResolverOptions,
      seedBase: `${strategySeedPrefix}|${selectedAttempt.strategy_id}|big_rocks_ab`,
      baselineConflictCount,
      enableBigRocks: false,
    });

    const bigRocksSummary = summarizeAttemptForSectionSet(selectedAttempt, targetSectionIds);
    const baselineSummary = summarizeAttemptForSectionSet(baselineAttempt, targetSectionIds);
    bigRocksAbSummary = {
      enabled: true,
      big_rocks: bigRocksSummary,
      baseline: baselineSummary,
      delta: {
        unscheduled: baselineSummary.unscheduled_count - bigRocksSummary.unscheduled_count,
        projected_conflicts: baselineSummary.projected_conflicts - bigRocksSummary.projected_conflicts,
        entries_created: bigRocksSummary.entries_created - baselineSummary.entries_created,
        sections_covered: bigRocksSummary.sections_covered - baselineSummary.sections_covered,
      },
    };
  }

  const earlyCutoffFallbackResult = await runEarlyCutoffFallbackRescue({
    logId,
    termId,
    selectedAttempt,
    ctx,
    workingEntries,
    patternResolverOptions,
    baselineConflictCount,
    staticIdx,
  });
  if (earlyCutoffFallbackResult.applied) {
    selectedAttempt = earlyCutoffFallbackResult.attempt;
  }
  mark('early_cutoff_fallback_ms');

  const breakOverlapFallbackResult = await runBreakOverlapFallbackRescue({
    logId,
    termId,
    selectedAttempt,
    ctx,
    workingEntries,
    patternResolverOptions,
    baselineConflictCount,
    staticIdx,
  });
  if (breakOverlapFallbackResult.applied) {
    selectedAttempt = breakOverlapFallbackResult.attempt;
  }
  mark('break_overlap_fallback_ms');

  const allBlueprints = selectedAttempt.blueprints;
  const unscheduled = selectedAttempt.unscheduled;
  const sectionsCovered = selectedAttempt.sections_covered;
  const earlyCutoffFlaggedCount = allBlueprints.filter((bp) => bp.early_cutoff_flagged).length;
  const breakOverlapFlaggedCount = allBlueprints.filter((bp) => bp.break_overlap_flagged).length;

  const strategyMeta = {
    enabled: true,
    mode: strategyKey,
    strategy_used: strategyUsed,
    attempts_considered: strategySummaries.length,
    selected: {
      id: selectedAttempt.strategy_id,
      label: selectedAttempt.strategy_label,
      section_sort: selectedAttempt.section_sort,
      subject_order: selectedAttempt.subject_order,
      reverse_sections: selectedAttempt.reverse_sections,
      section_count: selectedAttempt.section_count,
      unscheduled_count: selectedAttempt.unscheduled_count,
      projected_conflicts: selectedAttempt.projected_conflicts,
      projected_conflicts_delta: selectedAttempt.projected_conflicts_delta,
      entries_created: selectedAttempt.entries_created,
      sections_covered: sectionsCovered,
    },
    attempts: strategySummaries,
    scoped_rebalance: scopedRebalanceInfo,
    blocker_focus: blockerFocusInfo.attempted ? blockerFocusInfo : null,
    local_rebalance: localRebalanceInfo.attempted ? {
      applied: localRebalanceInfo.applied,
      target_sections: localRebalanceInfo.target_sections,
    } : null,
    full_term_neighbor_rescue: fullTermNeighborRescueInfo.attempted ? fullTermNeighborRescueInfo : null,
    single_entry_swap_rescue: singleEntrySwapRescueInfo.attempted ? singleEntrySwapRescueInfo : null,
    venue_congestion_rescue: venueCongestionRescueInfo.attempted ? venueCongestionRescueInfo : null,
    split_lec_lab_venue_rescue: splitLecLabVenueRescueInfo.attempted ? splitLecLabVenueRescueInfo : null,
    quota_rebalance_rescue: quotaRebalanceRescueInfo.attempted ? quotaRebalanceRescueInfo : null,
    room_preference_rescue: roomPreferenceRescueInfo.attempted ? roomPreferenceRescueInfo : null,
    preferred_room_satisfaction: preferredRoomSatisfaction,
    max_teaching_days_rescue: maxTeachingDaysRescueInfo.attempted ? maxTeachingDaysRescueInfo : null,
    early_cutoff_fallback: earlyCutoffFallbackResult.attempted ? {
      applied: earlyCutoffFallbackResult.applied,
      placed: earlyCutoffFallbackResult.placed,
    } : null,
    break_overlap_fallback: breakOverlapFallbackResult.attempted ? {
      applied: breakOverlapFallbackResult.applied,
      placed: breakOverlapFallbackResult.placed,
    } : null,
    zero_unassigned_zero_projected_conflicts: isIdealStrategyAttempt(selectedAttempt),
    big_rocks_ab: bigRocksAbSummary,
  };

  await assertNotCancelled(logId);
  mark('finalization_ms');

  // ── 6. Commit entries to DB ───────────────────────────────────
  if (regenerationMode === 'full_regeneration') {
    await clearEntriesForTerm(termId);
    await clearConflictsForTerm(termId);
    await clearPoolItemsForTerm(termId);
  } else if (regenerationMode === 'replace_section') {
    await clearEntriesForSections(termId, [...sectionsToClearAtCommit]);
    await clearConflictsForTerm(termId);
    await clearPoolItemsForSections(termId, [...sectionsToClearAtCommit]);
  } else {
    // generate_unscheduled: clear old conflicts, re-detect after new entries added
    await clearConflictsForTerm(termId);
  }

  const savedCount = await insertEntries(allBlueprints, termId, logId);

  // ── 7. Conflict detection — run on DB entries so IDs exist ───
  const entriesForConflict = await fetchEntriesForConflict(termId);
  const conflicts          = detectAllConflicts(entriesForConflict);
  await insertConflicts(conflicts, termId, logId);
  mark('db_commit_ms');

  // ── 8. Build summary ─────────────────────────────────────────
  const durationMs         = Date.now() - startTime;
  const conflictBySeverity = buildConflictBySeverity(conflicts);
  const subjectLookup = buildSubjectLookup(ctx.subjectsByCv);
  const sectionLookup = buildSectionLookup(ctx.sections);
  const unscheduledDiagnostics = buildUnscheduledDiagnostics(unscheduled, {
    termId,
    subjectsById: subjectLookup,
    sectionsById: sectionLookup,
    teachers: ctx.teachers,
    assignments: ctx.assignments,
    availability: ctx.availability,
    venues: ctx.venues,
    existingEntries: entriesForConflict,
  }, patternResolverOptions);
  const generationNotes    = buildGenerationNotes(
    unscheduled,
    conflicts,
    strategyMeta,
    unscheduledDiagnostics
  );

  return {
    entries_created    : savedCount,
    sections_covered   : sectionsCovered,
    sections_total     : selectedAttempt.section_count || ctx.sections.length,
    section_day_caps_applied_count: normalizedSectionDayCapRules.length,
    section_day_cap_rules: normalizedSectionDayCapRules,
    unscheduled_count  : unscheduled.length,
    conflicts_found    : conflicts.length,
    conflict_by_severity: conflictBySeverity,
    // Soft, reviewable Early Start/Early End and Break Override exceptions —
    // deliberately separate from conflicts_found above. See
    // early_cutoff_flagged / break_overlap_flagged on schedule_entries;
    // neither ever counts toward the real conflict total.
    early_cutoff_flagged_count: earlyCutoffFlaggedCount,
    break_overlap_flagged_count: breakOverlapFlaggedCount,
    generation_notes   : generationNotes,
    strategy_selected  : strategyMeta.selected,
    strategy_attempts  : strategySummaries,
    duration_ms        : durationMs,
    timings,
    error              : null,
  };
}
