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
};

// Top 25 entries used to all show the same flat "Campus Top 25" text,
// which told you nothing about the actual student — every one of them
// still has a real GWA, so it should say which honor tier that GWA
// actually falls into. Same bands as the Mobile app's RecognitionCriteria.jsx
// (the source of truth): President's List 1.00-1.25, Dean's List 1.26-1.75.
// A GWA genuinely outside both bands returns null — that entry doesn't
// qualify for a real honor and is excluded from the rankings entirely
// (see the achievers filter below), not shown with a fake fallback label.
function honorTierForGwa(gwa) {
  const n = Number(gwa);
  if (!Number.isFinite(n)) return null;
  if (n <= 1.25) return HONOR_LABELS.presidents_list;
  if (n <= 1.75) return HONOR_LABELS.deans_list;
  return null;
}

const SEMESTER_LABEL = { 1: "1st Semester", 2: "2nd Semester" };

// Student records are stored with whatever casing they were entered in —
// some "Ana Dizon", some "PATRICK CEPRES" — which reads as an inconsistent
// mess once names sit side by side in an aligned table. Normalize to Title
// Case for display only; the stored value is left untouched.
function toTitleCase(text) {
  return (text || "")
    .trim()
    .toLowerCase()
    .replace(/\b\p{L}/gu, (letter) => letter.toUpperCase());
}

function formatFullName(firstName, lastName) {
  return [firstName, lastName].map((part) => toTitleCase(part)).filter(Boolean).join(" ");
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
  const programOptions = ["Campus Top 25", ...(programs ?? []).map((p) => p.code)];

  // A term and/or year picked from the filter bar narrows to that exact
  // term. Falls back to the active term only when NO filter was picked at
  // all — when a specific term/year combination is picked but doesn't
  // match any real row in academic_terms (e.g. a semester that was never
  // created), this must resolve to null, not silently fall back to the
  // active term's data. That fallback used to leak the active term's
  // achievers under a completely different, nonexistent term/year filter.
  let selectedTerm = activeTerm;
  if (termFilter || yearFilter) {
    selectedTerm =
      termList.find((t) => {
        const label = SEMESTER_LABEL[t.semester] ?? `Semester ${t.semester}`;
        if (termFilter && label !== termFilter) return false;
        if (yearFilter && t.school_year !== yearFilter) return false;
        return true;
      }) ?? null;
  }

  const isFiltered = Boolean(termFilter || yearFilter || (programFilter && programFilter !== "Campus Top 25"));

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
    if (programFilter && programFilter !== "Campus Top 25") {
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
      gwa: Number(h.gwa),
      recognitionLabel:
        h.honor_type === "top25_university"
          ? honorTierForGwa(h.gwa)
          : HONOR_LABELS[h.honor_type] ?? h.honor_type,
      termCode: SEMESTER_LABEL[selectedTerm.semester] ?? `Semester ${selectedTerm.semester}`,
      academicYear: selectedTerm.school_year,
    });

    // Top 25 keeps its existing ranked leaderboard treatment. Capped at 25
    // — "Campus Top 25" was showing all 100 ranked rows, not the top 25,
    // since nothing here ever limited the list length. Filtering to one
    // department slices its top 25 members the same way, not the whole
    // roster.
    //
    // A ranked row whose GWA doesn't actually fall in President's/Dean's
    // List band (honorTierForGwa returns null) is excluded entirely rather
    // than shown with a generic fallback label — a rank number with no real
    // qualifying honor shouldn't appear in the rankings at all.
    achievers = rows
      .filter((h) => h.rank != null)
      .filter((h) => h.honor_type !== "top25_university" || honorTierForGwa(h.gwa) != null)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 25)
      .map(toEntry);

    // President's/Dean's List have no rank to sort a leaderboard by — group
    // President's List first (the stricter GWA band), then Dean's List, and
    // order each group by GWA (lower is better) rather than inventing a rank.
    // An exact GWA tie (possible even at 4-decimal precision) falls back to
    // last name alphabetically, so ties resolve the same way every time
    // instead of an arbitrary DB-query order.
    const HONOR_ROLL_ORDER = { presidents_list: 0, deans_list: 1 };
    honorRoll = rows
      .filter((h) => h.rank == null)
      .sort((a, b) => {
        const orderDiff = (HONOR_ROLL_ORDER[a.honor_type] ?? 99) - (HONOR_ROLL_ORDER[b.honor_type] ?? 99);
        if (orderDiff !== 0) return orderDiff;
        const gwaDiff = Number(a.gwa) - Number(b.gwa);
        if (gwaDiff !== 0) return gwaDiff;
        return (a.students?.last_name ?? "").localeCompare(b.students?.last_name ?? "");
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
      selectedProgram: programFilter || "Campus Top 25",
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
