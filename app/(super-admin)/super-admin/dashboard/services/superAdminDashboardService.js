import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester", 3: "Summer" };

export async function getDashboardData() {
  try {
    // ── 1. Active term ───────────────────────────────────────────
    const { data: activeTerm, error: termError } = await supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester, start_date, end_date, is_locked")
      .eq("is_active", true)
      .maybeSingle();

    if (termError) throw termError;

    if (!activeTerm) {
      return buildEmptyPayload();
    }

    const termId = activeTerm.id;

    // ── 2. Get class offering IDs for this term (needed for grade counts) ──
    const { data: classOfferings } = await supabaseAdmin
      .from("class_offerings")
      .select("id")
      .eq("term_id", termId)
      .eq("is_active", true);

    const coIds = classOfferings?.map((co) => co.id) ?? [];

    // ── 3. Run all remaining counts in parallel ──────────────────
    const [
      loiResult,
      irregularResult,
      sectionsResult,
      conflictsResult,
      totalGradesResult,
      postedGradesResult,
      publicationResult,
    ] = await Promise.all([
      // Pending LOIs for the active term
      supabaseAdmin
        .from("letters_of_intent")
        .select("id", { count: "exact", head: true })
        .eq("term_id", termId)
        .eq("status", "pending"),

      // Submitted irregular plans for the active term
      supabaseAdmin
        .from("irregular_plans")
        .select("id", { count: "exact", head: true })
        .eq("term_id", termId)
        .eq("status", "submitted"),

      // Active sections for the active term
      supabaseAdmin
        .from("sections")
        .select("id", { count: "exact", head: true })
        .eq("term_id", termId)
        .eq("is_active", true),

      // Unresolved schedule conflicts for the active term
      supabaseAdmin
        .from("schedule_conflicts")
        .select("id", { count: "exact", head: true })
        .eq("term_id", termId)
        .eq("is_resolved", false),

      // Total grade records for this term's offerings
      coIds.length > 0
        ? supabaseAdmin
            .from("grades")
            .select("id", { count: "exact", head: true })
            .in("class_offering_id", coIds)
        : Promise.resolve({ count: 0 }),

      // Posted grade records for this term's offerings
      coIds.length > 0
        ? supabaseAdmin
            .from("grades")
            .select("id", { count: "exact", head: true })
            .in("class_offering_id", coIds)
            .eq("status", "posted")
        : Promise.resolve({ count: 0 }),

      // Most recent published schedule for this term
      supabaseAdmin
        .from("schedule_publications")
        .select("id, published_at")
        .eq("term_id", termId)
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const totalGrades = totalGradesResult.count ?? 0;
    const postedGrades = postedGradesResult.count ?? 0;
    const gradePostingPct =
      totalGrades > 0 ? Math.round((postedGrades / totalGrades) * 100) : null;

    return {
      activeTerm: {
        ...activeTerm,
        semesterLabel: SEMESTER_LABEL[activeTerm.semester] ?? `Semester ${activeTerm.semester}`,
      },
      pendingLois: loiResult.count ?? 0,
      pendingIrregularPlans: irregularResult.count ?? 0,
      activeSections: sectionsResult.count ?? 0,
      unresolvedConflicts: conflictsResult.count ?? 0,
      gradePostingPct,
      totalGrades,
      postedGrades,
      hasPublishedSchedule: !!publicationResult.data,
      lastPublishedAt: publicationResult.data?.published_at ?? null,
    };
  } catch (err) {
    console.error("[dashboard] getDashboardData error:", err);
    return buildEmptyPayload();
  }
}

function buildEmptyPayload() {
  return {
    activeTerm: null,
    pendingLois: 0,
    pendingIrregularPlans: 0,
    activeSections: 0,
    unresolvedConflicts: 0,
    gradePostingPct: null,
    totalGrades: 0,
    postedGrades: 0,
    hasPublishedSchedule: false,
    lastPublishedAt: null,
  };
}
