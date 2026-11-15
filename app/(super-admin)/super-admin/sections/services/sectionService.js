import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export const SEMESTER_LABEL = { 1: "1st Sem", 2: "2nd Sem" };
export const YEAR_LEVEL_LABEL = {
  1: "1st", 2: "2nd", 3: "3rd", 4: "4th",
};

export async function getSections() {
  const { data, error } = await supabaseAdmin
    .from("sections")
    .select(
      `id, term_id, program_id, curriculum_version_id,
       section_code, year_level, semester,
       blocked_days, is_active, created_at,
       programs (id, code, name),
       curriculum_versions (id, name),
       academic_terms (id, school_year, semester, is_summer)`
    )
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name")
    .order("code");
  if (error) throw error;
  return data ?? [];
}

export async function getTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_summer")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getCurriculumVersions() {
  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .select("id, program_id, name, is_active")
    .eq("is_active", true)
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function createSection(payload) {
  const { data, error } = await supabaseAdmin
    .from("sections")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateSection(id, payload) {
  const { data, error } = await supabaseAdmin
    .from("sections")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteSection(id) {
  // Fetched up front since there is nothing left to read back once the
  // section row itself is deleted below.
  const { data: section, error: fetchErr } = await supabaseAdmin
    .from("sections")
    .select("section_code")
    .eq("id", id)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  // Summer sections' manually-assigned roster has no CASCADE on its
  // section_id FK (this schema never uses CASCADE/SET NULL), so it must be
  // cleared before the section itself — harmless no-op for a regular
  // section, which never has rows here.
  const { error: rosterErr } = await supabaseAdmin
    .from("section_subject_offerings")
    .delete()
    .eq("section_id", id);
  if (rosterErr) throw rosterErr;

  const { error } = await supabaseAdmin.from("sections").delete().eq("id", id);
  if (error) throw error;

  return section;
}

export async function toggleSectionActive(id, isActive) {
  const { data, error } = await supabaseAdmin
    .from("sections")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("section_code")
    .single();
  if (error) throw error;
  return data;
}
