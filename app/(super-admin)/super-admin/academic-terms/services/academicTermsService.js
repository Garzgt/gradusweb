import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export const SEMESTER_LABEL = {
  1: "1st Semester",
  2: "2nd Semester",
};

export async function getAllTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, start_date, end_date, is_active, is_locked, created_at")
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
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_active: true, is_locked: false })
    .eq("id", id);
  if (error) throw error;
}

export async function lockTerm(id) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: true })
    .eq("id", id);
  if (error) throw error;
}

export async function unlockTerm(id) {
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .update({ is_locked: false })
    .eq("id", id);
  if (error) throw error;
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

export async function deleteTermCascade(id) {
  // 1. Get class offering IDs for this term (needed to cascade into grades)
  const { data: offerings } = await supabaseAdmin
    .from("class_offerings")
    .select("id")
    .eq("term_id", id);

  const offeringIds = offerings?.map((o) => o.id) ?? [];

  // 2. Delete grades linked to those offerings
  if (offeringIds.length > 0) {
    const { error } = await supabaseAdmin
      .from("grades")
      .delete()
      .in("class_offering_id", offeringIds);
    if (error) throw error;
  }

  // 3. Delete class offerings
  const { error: coErr } = await supabaseAdmin
    .from("class_offerings")
    .delete()
    .eq("term_id", id);
  if (coErr) throw coErr;

  // 4. Delete schedule conflicts
  const { error: scErr } = await supabaseAdmin
    .from("schedule_conflicts")
    .delete()
    .eq("term_id", id);
  if (scErr) throw scErr;

  // 5. Delete schedule publications
  const { error: spErr } = await supabaseAdmin
    .from("schedule_publications")
    .delete()
    .eq("term_id", id);
  if (spErr) throw spErr;

  // 6. Delete letters of intent
  const { error: loiErr } = await supabaseAdmin
    .from("letters_of_intent")
    .delete()
    .eq("term_id", id);
  if (loiErr) throw loiErr;

  // 7. Delete irregular plans
  const { error: ipErr } = await supabaseAdmin
    .from("irregular_plans")
    .delete()
    .eq("term_id", id);
  if (ipErr) throw ipErr;

  // 8. Delete sections
  const { error: secErr } = await supabaseAdmin
    .from("sections")
    .delete()
    .eq("term_id", id);
  if (secErr) throw secErr;

  // 9. Finally delete the term itself
  const { error } = await supabaseAdmin
    .from("academic_terms")
    .delete()
    .eq("id", id);
  if (error) throw error;
}
