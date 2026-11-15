import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export const SEMESTER_LABEL = {
  1: "1st Semester",
  2: "2nd Semester",
};

export async function getAllTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, start_date, end_date, is_active, is_locked, created_at, is_summer")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function createTerm(payload) {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateTerm(id, payload) {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .update(payload)
    .eq("id", id)
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error("Academic term not found.");
  return data;
}

export async function activateTerm(id) {
  await supabaseAdmin
    .from("academic_terms")
    .update({ is_active: false })
    .neq("id", id);
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_active: true, is_locked: false })
    .eq("id", id)
    .select("school_year, semester, is_summer")
    .single();
  if (error) throw error;
  return data;
}

export async function lockTerm(id) {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: true })
    .eq("id", id)
    .select("school_year, semester, is_summer")
    .single();
  if (error) throw error;
  return data;
}

export async function unlockTerm(id) {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: false })
    .eq("id", id)
    .select("school_year, semester, is_summer")
    .single();
  if (error) throw error;
  return data;
}

export async function carryOverTermData(sourceTermId, targetTermId, { availability, assignments }) {
  const results = { availability: 0, assignments: 0 };

  if (availability) {
    const { data: slots, error: fetchErr } = await supabaseAdmin
      .from("teacher_availability")
      .select("teacher_id, day_of_week, start_time, end_time")
      .eq("term_id", sourceTermId);
    if (fetchErr) throw fetchErr;

    if (slots?.length) {
      const { data: existing } = await supabaseAdmin
        .from("teacher_availability")
        .select("teacher_id, day_of_week")
        .eq("term_id", targetTermId);

      const existingSet = new Set(
        (existing ?? []).map((r) => `${r.teacher_id}:${r.day_of_week}`)
      );

      const toInsert = slots
        .filter((s) => !existingSet.has(`${s.teacher_id}:${s.day_of_week}`))
        .map((s) => ({ ...s, term_id: targetTermId }));

      if (toInsert.length) {
        const { error } = await supabaseAdmin.from("teacher_availability").insert(toInsert);
        if (error) throw error;
        results.availability = toInsert.length;
      }
    }
  }

  if (assignments) {
    const { data: rows, error: fetchErr } = await supabaseAdmin
      .from("teacher_subject_assignments")
      .select("teacher_id, subject_id, program_id")
      .eq("term_id", sourceTermId);
    if (fetchErr) throw fetchErr;

    if (rows?.length) {
      const { data: existing } = await supabaseAdmin
        .from("teacher_subject_assignments")
        .select("teacher_id, subject_id")
        .eq("term_id", targetTermId);

      const existingSet = new Set(
        (existing ?? []).map((r) => `${r.teacher_id}:${r.subject_id}`)
      );

      const toInsert = rows
        .filter((r) => !existingSet.has(`${r.teacher_id}:${r.subject_id}`))
        .map((r) => ({ ...r, term_id: targetTermId }));

      if (toInsert.length) {
        const { error } = await supabaseAdmin
          .from("teacher_subject_assignments")
          .insert(toInsert);
        if (error) throw error;
        results.assignments = toInsert.length;
      }
    }
  }

  return results;
}

async function deleteRowsByColumn(table, column, value) {
  const { error } = await supabaseAdmin.from(table).delete().eq(column, value);
  if (error) throw new Error(`Failed to delete from ${table}: ${error.message}`);
}

async function deleteRowsByColumnIn(table, column, values) {
  if (!values.length) return;
  const { error } = await supabaseAdmin.from(table).delete().in(column, values);
  if (error) throw new Error(`Failed to delete from ${table}: ${error.message}`);
}

export async function deleteTermCascade(id) {
  // Fetched up front since there is nothing left to read back once the
  // term row itself is deleted at the end of this function.
  const { data: term, error: termErr } = await supabaseAdmin
    .from("academic_terms")
    .select("school_year, semester, is_summer")
    .eq("id", id)
    .maybeSingle();
  if (termErr) throw termErr;

  // Row ids needed to scope deletes on tables not directly keyed by term_id
  const { data: offerings, error: offeringsErr } = await supabaseAdmin
    .from("class_offerings")
    .select("id")
    .eq("term_id", id);
  if (offeringsErr) throw offeringsErr;
  const offeringIds = offerings?.map((o) => o.id) ?? [];

  const { data: entries, error: entriesErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("id")
    .eq("term_id", id);
  if (entriesErr) throw entriesErr;
  const entryIds = entries?.map((e) => e.id) ?? [];

  // Grandchildren of class_offerings must go before class_offerings itself
  await deleteRowsByColumnIn("grades", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("grade_sheet_settings", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("grade_attendance_entries", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("grade_components", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("grade_audit_logs", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("class_students", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("classlist_import_logs", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("grade_export_logs", "class_offering_id", offeringIds);
  await deleteRowsByColumnIn("grade_period_settings", "class_offering_id", offeringIds);

  await deleteRowsByColumn("class_offerings", "term_id", id);

  // Children of schedule_entries / schedule_publications must go before either
  await deleteRowsByColumnIn("schedule_publication_items", "schedule_entry_id", entryIds);
  await deleteRowsByColumn("schedule_conflicts", "term_id", id);
  await deleteRowsByColumn("schedule_entries", "term_id", id);
  await deleteRowsByColumn("schedule_publications", "term_id", id);
  await deleteRowsByColumn("schedule_generation_logs", "term_id", id);

  // Other direct children of academic_terms
  await deleteRowsByColumn("teacher_availability", "term_id", id);
  await deleteRowsByColumn("teacher_subject_assignments", "term_id", id);
  await deleteRowsByColumn("academic_honors", "term_id", id);
  await deleteRowsByColumn("advising_plans", "term_id", id);

  // curriculum_versions may optionally point back at a term; unlink instead of deleting
  // the curriculum (deleting it would cascade into subjects, which is not intended here)
  const { error: cvErr } = await supabaseAdmin
    .from("curriculum_versions")
    .update({ effective_from_term_id: null })
    .eq("effective_from_term_id", id);
  if (cvErr) throw cvErr;

  // Summer sections' manually-assigned subject/teacher roster — no CASCADE
  // on its section_id FK, so this must go before the sections delete below.
  await deleteRowsByColumn("section_subject_offerings", "term_id", id);

  // Sections depend on class_offerings and schedule_entries being gone first
  await deleteRowsByColumn("sections", "term_id", id);

  // Finally, the term itself
  const { error } = await supabaseAdmin.from("academic_terms").delete().eq("id", id);
  if (error) throw error;

  return term;
}
