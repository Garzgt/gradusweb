import { supabaseAdmin } from "@/lib/supabaseAdmin";

// Public academic recognition rankings — reads only from academic_honors,
// the system-populated publication record (see Rules/Website/LandingPage/
// Public-Achievers-Ranking.md §4). Recognition is automatic, not manually
// approved: once every subject a student is enrolled in for a term has a
// finalized (posted) grade on the Desktop app, the real criteria — GWA
// 1.00-1.25 for President's List, 1.26-1.75 for Dean's List, regular
// student, no Failed/INC/Dropped — decide eligibility with no human review
// step (see the Mobile app's RecognitionCriteria.jsx, the source of truth
// for these bands). This page intentionally does NOT compute rankings live
// from raw grades — that evaluation is meant to run once, automatically,
// wherever a subject's grade gets finalized, and academic_honors is where
// the result lands. That automatic-evaluation trigger doesn't exist in
// code yet, which is why this table is currently empty; until it's built,
// this correctly shows an honest "nothing published yet" result instead of
// guessing.

const HONOR_LABELS = {
  presidents_list: "President's Lister",
  deans_list: "Dean's Lister",
  top25_university: "Top 25 University-Wide",
};

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

function formatFullName(firstName, lastName) {
  return [firstName, lastName].map((part) => (part || "").trim()).filter(Boolean).join(" ");
}

// null when nothing has been published yet — the UI shows an "Updated:"
// timestamp only when there's an actual timestamp to show, rather than
// pairing that label with a contradictory "Not yet published" value.
function formatUpdatedAt(isoString) {
  if (!isoString) return null;
  return new Date(isoString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export async function getPublicAchieversData(filters = {}) {
  const { term: termFilter, year: yearFilter, program: programFilter } = filters;

  const [{ data: terms }, { data: programs }] = await Promise.all([
    supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester, is_active")
      .order("school_year", { ascending: false })
      .order("semester", { ascending: false }),
    supabaseAdmin.from("programs").select("id, code, name").order("code"),
  ]);

  const termList = terms ?? [];
  const activeTerm = termList.find((t) => t.is_active) ?? termList[0] ?? null;

  const termOptions = [...new Set(termList.map((t) => SEMESTER_LABEL[t.semester] ?? `Semester ${t.semester}`))];
  const yearOptions = [...new Set(termList.map((t) => t.school_year))];
  const programOptions = ["All Departments", ...(programs ?? []).map((p) => p.code)];

  // A term+year picked from the filter bar overrides the active term; picking
  // only a year (term left default) still narrows to that year's term.
  let selectedTerm = activeTerm;
  if (termFilter && yearFilter) {
    selectedTerm =
      termList.find(
        (t) => (SEMESTER_LABEL[t.semester] ?? `Semester ${t.semester}`) === termFilter && t.school_year === yearFilter
      ) ?? selectedTerm;
  } else if (yearFilter) {
    selectedTerm = termList.find((t) => t.school_year === yearFilter) ?? selectedTerm;
  }

  const isFiltered = Boolean(termFilter || yearFilter || (programFilter && programFilter !== "All Departments"));

  let achievers = [];
  let honorRoll = [];
  let updatedAt = null;

  if (selectedTerm) {
    // rank is only ever populated for top25_university — presidents_list/deans_list
    // qualify by GWA band, not by a numeric rank, so they must NOT be filtered out
    // by rank being null (that used to silently drop every non-Top25 honoree).
    const { data: honors } = await supabaseAdmin
      .from("academic_honors")
      .select(`
        id, honor_type, gwa, rank, awarded_at,
        students ( user_id, first_name, last_name, programs:program_id ( code ) )
      `)
      .eq("term_id", selectedTerm.id);

    let rows = honors ?? [];
    if (programFilter && programFilter !== "All Departments") {
      rows = rows.filter((h) => h.students?.programs?.code === programFilter);
    }

    // The profile photo isn't stored in public.profiles.avatar_url (that column
    // is unused) — the Mobile app's own Home dashboard reads it straight from
    // Supabase Auth's user_metadata (populated by Google Sign-In), so this has
    // to go through the Admin Auth API rather than a normal table query.
    const userIds = [...new Set(rows.map((h) => h.students?.user_id).filter(Boolean))];
    const avatarByUserId = {};
    await Promise.all(
      userIds.map(async (userId) => {
        const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
        const meta = data?.user?.user_metadata;
        avatarByUserId[userId] = meta?.avatar_url ?? meta?.picture ?? null;
      })
    );

    const toEntry = (h) => ({
      achieverId: h.id,
      rank: h.rank,
      displayName: formatFullName(h.students?.first_name, h.students?.last_name),
      avatarUrl: avatarByUserId[h.students?.user_id] ?? null,
      program: h.students?.programs?.code ?? "—",
      recognitionLabel: HONOR_LABELS[h.honor_type] ?? h.honor_type,
      termCode: SEMESTER_LABEL[selectedTerm.semester] ?? `Semester ${selectedTerm.semester}`,
      academicYear: selectedTerm.school_year,
    });

    // Top 25 keeps its existing ranked leaderboard treatment.
    achievers = rows
      .filter((h) => h.rank != null)
      .sort((a, b) => a.rank - b.rank)
      .map(toEntry);

    // President's/Dean's List have no rank to sort a leaderboard by — group
    // President's List first (the stricter GWA band), then Dean's List, and
    // order each group by GWA (lower is better) rather than inventing a rank.
    const HONOR_ROLL_ORDER = { presidents_list: 0, deans_list: 1 };
    honorRoll = rows
      .filter((h) => h.rank == null)
      .sort((a, b) => {
        const orderDiff = (HONOR_ROLL_ORDER[a.honor_type] ?? 99) - (HONOR_ROLL_ORDER[b.honor_type] ?? 99);
        return orderDiff !== 0 ? orderDiff : Number(a.gwa) - Number(b.gwa);
      })
      .map(toEntry);

    updatedAt = rows.reduce(
      (latest, h) => (h.awarded_at && (!latest || h.awarded_at > latest) ? h.awarded_at : latest),
      null
    );
  }

  return {
    controls: {
      termOptions: termOptions.length ? termOptions : ["1st Semester", "2nd Semester"],
      yearOptions: yearOptions.length ? yearOptions : [],
      programOptions,
      selectedTerm: termFilter || (selectedTerm ? SEMESTER_LABEL[selectedTerm.semester] ?? `Semester ${selectedTerm.semester}` : termOptions[0]),
      selectedYear: yearFilter || selectedTerm?.school_year || yearOptions[0],
      selectedProgram: programFilter || "All Departments",
    },
    activeTermLabel: selectedTerm
      ? `${SEMESTER_LABEL[selectedTerm.semester] ?? `Semester ${selectedTerm.semester}`}, A.Y. ${selectedTerm.school_year}`
      : null,
    isFiltered,
    updatedAt: formatUpdatedAt(updatedAt),
    criteriaUrl: "/legal/terms#recognition-criteria",
    disclaimer:
      "Public rankings are evaluated automatically from finalized grades — no manual review step. Draft records and sensitive identifiers are never shown.",
    achievers,
    honorRoll,
  };
}
