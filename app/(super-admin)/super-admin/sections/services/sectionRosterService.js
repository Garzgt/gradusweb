import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export async function getSectionRoster(sectionId) {
  const { data, error } = await supabaseAdmin
    .from("section_subject_offerings")
    .select("id, subject_id, teacher_id")
    .eq("section_id", sectionId);
  if (error) throw error;
  return data ?? [];
}

// Copies a Summer section's subject+teacher roster onto a newly-duplicated
// sibling section — used by "Duplicate" in SectionList.jsx. Only ever
// called with a newSectionId whose term_id matches sourceSectionId's own
// term (SectionForm.jsx locks the term field while duplicating specifically
// so this never has to reason about copying a roster across a term
// boundary). A no-op, not an error, if the source has nothing to copy yet.
export async function duplicateSectionRoster(sourceSectionId, newSectionId, termId) {
  const { data: existing, error } = await supabaseAdmin
    .from("section_subject_offerings")
    .select("subject_id, teacher_id")
    .eq("section_id", sourceSectionId);
  if (error) throw error;
  if (!existing || existing.length === 0) return;

  const rows = existing.map((r) => ({
    section_id: newSectionId,
    subject_id: r.subject_id,
    teacher_id: r.teacher_id,
    term_id: termId,
  }));
  const { error: insErr } = await supabaseAdmin
    .from("section_subject_offerings")
    .upsert(rows, { onConflict: "section_id,subject_id" });
  if (insErr) throw insErr;
}

export async function getActiveTeachersSimple() {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select("id, first_name, middle_name, last_name, department_tags")
    .eq("is_active", true)
    .order("last_name");
  if (error) throw error;
  return data ?? [];
}

// Who's already formally assigned to teach each subject this term (via the
// existing Teacher Subject Assignments table) — lets the picker surface
// "this teacher is already on record for this subject" instead of an
// undifferentiated alphabetical list of the whole faculty, and lets a
// single already-assigned pick auto-fill instead of making the admin
// re-choose someone who's already been decided elsewhere.
export async function getAssignedTeachersForTerm(termId) {
  const { data, error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("subject_id, teacher_id")
    .eq("term_id", termId);
  if (error) throw error;
  return data ?? [];
}

// No year/semester filter — backlog subjects can come from anywhere in the
// curriculum, which is the whole reason this picker exists instead of the
// normal curriculum_version_id/year_level/semester lookup. Scoped to ONE
// program (the section's own) though — confirmed against live data that
// the same subject_code/title (e.g. "MMW 103") exists as a separate row
// per program (BSHM, BSBA, BEED, ...), since Gen Ed subjects are
// independently duplicated per curriculum rather than shared. Without this
// filter a BSIT section's picker showed every OTHER program's unrelated
// subjects mixed in, including same-named duplicates that looked like a
// bug. Deliberately NOT filtered by curriculum_version_id — a retake
// student may need a subject from an older curriculum version of the same
// program, which this keeps reachable.
export async function getAllSubjectsForPicker(programId) {
  const { data, error } = await supabaseAdmin
    .from("subjects")
    .select(
      "id, subject_code, title, year_level, semester, credit_units, lec_units, lab_units, subject_type, program_id, curriculum_version_id, color_hex"
    )
    .eq("is_active", true)
    .eq("program_id", programId)
    // NSTP is intentionally skipped by the generation engine (never
    // auto-scheduled) — offering it here would let an admin pick a subject
    // for a Summer roster that can never actually be generated.
    .neq("subject_type", "nstp")
    .order("year_level")
    .order("semester")
    .order("subject_code");
  if (error) throw error;
  return data ?? [];
}

// Replaces this section's entire roster to match `items` exactly — matches
// the admin's own framing ("that subject only will put on that section"),
// not an incremental add. Removing a subject here does NOT retroactively
// touch teacher_subject_assignments — that table is deliberately term-wide,
// not section-scoped, so another section may still rely on the same row.
export async function saveSectionRoster(sectionId, termId, items) {
  const { data: existing, error: exErr } = await supabaseAdmin
    .from("section_subject_offerings")
    .select("id, subject_id")
    .eq("section_id", sectionId);
  if (exErr) throw exErr;

  const incoming = new Set(items.map((i) => i.subject_id));
  const toDelete = (existing ?? [])
    .filter((r) => !incoming.has(r.subject_id))
    .map((r) => r.id);
  if (toDelete.length) {
    const { error } = await supabaseAdmin
      .from("section_subject_offerings")
      .delete()
      .in("id", toDelete);
    if (error) throw error;
  }

  if (items.length) {
    const rows = items.map((i) => ({
      section_id: sectionId,
      subject_id: i.subject_id,
      teacher_id: i.teacher_id ?? null,
      term_id: termId,
    }));
    const { error } = await supabaseAdmin
      .from("section_subject_offerings")
      .upsert(rows, { onConflict: "section_id,subject_id" });
    if (error) throw error;
  }

  for (const { subject_id, teacher_id } of items.filter((i) => i.teacher_id)) {
    await ensureTeacherSubjectAssignment(teacher_id, subject_id, termId);
  }
}

// Seeds the generator's existing eligibility gate (teacher_subject_assignments
// has no section_id — it's term-wide, "this teacher can teach this subject
// somewhere this term") so a teacher picked here is recognized as qualified
// without that check itself needing any change. Mirrors the existing
// select-then-insert idiom in
// teachers/subject-assignments/services/assignmentService.js:createAssignment
// rather than a DB-level upsert, since teacher_subject_assignments has no
// unique constraint on (teacher_id, subject_id, term_id) to upsert against.
async function ensureTeacherSubjectAssignment(teacherId, subjectId, termId) {
  const { data: existing, error: exErr } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("id")
    .eq("teacher_id", teacherId)
    .eq("subject_id", subjectId)
    .eq("term_id", termId)
    .maybeSingle();
  if (exErr) throw exErr;
  if (existing) return;

  const { data: subjectRow } = await supabaseAdmin
    .from("subjects")
    .select("program_id")
    .eq("id", subjectId)
    .maybeSingle();

  const { error } = await supabaseAdmin.from("teacher_subject_assignments").insert({
    teacher_id: teacherId,
    subject_id: subjectId,
    term_id: termId,
    program_id: subjectRow?.program_id ?? null,
  });
  if (error) throw error;
}
