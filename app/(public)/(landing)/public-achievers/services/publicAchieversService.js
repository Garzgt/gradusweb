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

// "A*** S***" style masking per the Terms & Recognition Criteria page —
// display names are masked by default unless a student has separately
// consented to full-name display (no such consent flag exists yet, so
// every entry is masked).
function maskName(firstName, lastName) {
  const maskWord = (word) => {
    const trimmed = (word || "").trim();
    if (!trimmed) return "";
    return `${trimmed[0].toUpperCase()}${"*".repeat(Math.max(trimmed.length - 1, 3))}`;
  };
  return [maskWord(firstName), maskWord(lastName)].filter(Boolean).join(" ");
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

export async function getPublicAchieversData() {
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

  let achievers = [];
  let updatedAt = null;

  if (activeTerm) {
    const { data: honors } = await supabaseAdmin
      .from("academic_honors")
      .select(`
        id, honor_type, gwa, rank, awarded_at,
        students ( first_name, last_name, programs:program_id ( code ) )
      `)
      .eq("term_id", activeTerm.id)
      .not("rank", "is", null)
      .order("rank", { ascending: true });

    const rows = honors ?? [];
    achievers = rows.map((h) => ({
      achieverId: h.id,
      rank: h.rank,
      displayName: maskName(h.students?.first_name, h.students?.last_name),
      program: h.students?.programs?.code ?? "—",
      recognitionLabel: HONOR_LABELS[h.honor_type] ?? h.honor_type,
      termCode: SEMESTER_LABEL[activeTerm.semester] ?? `Semester ${activeTerm.semester}`,
      academicYear: activeTerm.school_year,
    }));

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
    },
    activeTermLabel: activeTerm
      ? `${SEMESTER_LABEL[activeTerm.semester] ?? `Semester ${activeTerm.semester}`}, A.Y. ${activeTerm.school_year}`
      : null,
    updatedAt: formatUpdatedAt(updatedAt),
    criteriaUrl: "/legal/terms#recognition-criteria",
    disclaimer:
      "Public rankings are evaluated automatically from finalized grades — no manual review step. Draft records and sensitive identifiers are never shown.",
    achievers,
  };
}
