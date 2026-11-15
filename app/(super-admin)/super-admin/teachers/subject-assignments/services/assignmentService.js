import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getTerms() {
  const { data, error } = await supabaseAdmin
    .from("academic_terms")
    .select("id, school_year, semester, is_active, is_summer")
    .in("semester", [1, 2])
    .order("school_year", { ascending: false })
    .order("semester", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getTeachersSimple() {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select("id, first_name, middle_name, last_name, employee_no, employment_type, max_load_units, max_teaching_hours, department_tags, is_active")
    .order("last_name", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getAllAssignments() {
  const { data, error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("id, teacher_id, subject_id, term_id, program_id, max_sections, preferred_venue_id");
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Sections for this term — used to compute how many sections actually need
// a given subject, for the "N of M sections covered" quota badge.
export async function getSectionsForCoverage(termId) {
  if (!termId) return [];
  const { data, error } = await supabaseAdmin
    .from("sections")
    .select("id, section_code, curriculum_version_id, year_level, semester, is_active")
    .eq("term_id", termId)
    .eq("is_active", true);
  if (error) throw new Error(error.message);
  return data ?? [];
}

// Active venues for the Preferred Room picker — filtered client-side per
// subject's required_venue_type/subtype, same as the engine does.
export async function getVenuesForRoomPicker() {
  const { data, error } = await supabaseAdmin
    .from("venues")
    .select("id, name, venue_type, venue_subtype, is_active, lecture_fallback_enabled")
    .eq("is_active", true)
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getSubjects() {
  const { data, error } = await supabaseAdmin
    .from("subjects")
    .select("id, subject_code, title, year_level, semester, credit_units, lec_units, lab_units, subject_type, program_id, curriculum_version_id, color_hex, is_active")
    .eq("is_active", true)
    .order("year_level", { ascending: true })
    .order("semester", { ascending: true })
    .order("subject_code", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getCurriculumVersions() {
  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .select("id, name, program_id, is_active")
    .eq("is_active", true)
    .order("program_id")
    .order("name");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name")
    .order("code", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createAssignment({ teacher_id, subject_id, term_id }) {
  if (!teacher_id || !subject_id || !term_id) {
    return { success: false, message: "Teacher, subject, and term are required." };
  }

  const { data: existing } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("id")
    .eq("teacher_id", teacher_id)
    .eq("subject_id", subject_id)
    .eq("term_id", term_id)
    .maybeSingle();

  if (existing) {
    return { success: false, message: "This subject is already assigned to this teacher for the selected term." };
  }

  const { data: subjectRow } = await supabaseAdmin
    .from("subjects")
    .select("program_id")
    .eq("id", subject_id)
    .single();

  const { error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .insert({
      teacher_id,
      subject_id,
      term_id,
      program_id: subjectRow?.program_id ?? null,
    });

  if (error) return { success: false, message: error.message };
  return { success: true };
}

// Teacher-level load limits, edited inline from the Load Summary card.
// max_teaching_hours is nullable (null = use the 34/18 employment-type
// default); max_load_units is NOT NULL on the teachers table.
export async function updateTeacherLoadLimits(id, { max_teaching_hours, max_load_units } = {}) {
  const patch = {};

  if (max_teaching_hours !== undefined) {
    if (max_teaching_hours !== null && (!Number.isFinite(max_teaching_hours) || max_teaching_hours <= 0 || max_teaching_hours > 80)) {
      return { success: false, message: "Max teaching hours must be between 1 and 80, or blank for the default." };
    }
    patch.max_teaching_hours = max_teaching_hours;
  }

  if (max_load_units !== undefined) {
    if (!Number.isFinite(max_load_units) || max_load_units <= 0 || max_load_units > 99) {
      return { success: false, message: "Max load units must be between 1 and 99." };
    }
    patch.max_load_units = max_load_units;
  }

  if (Object.keys(patch).length === 0) return { success: true };

  const { error } = await supabaseAdmin
    .from("teachers")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) return { success: false, message: error.message };
  return { success: true };
}

export async function deleteAssignment(id) {
  // Fetched up front since there is nothing left to read back once the
  // assignment row itself is deleted below — the caller needs these for the
  // audit log.
  const { data: assignment } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("teacher_id, subject_id")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .delete()
    .eq("id", id);
  if (error) return { success: false, message: error.message };
  return { success: true, teacherId: assignment?.teacher_id ?? null, subjectId: assignment?.subject_id ?? null };
}

// "Other tasks" — non-subject weekly load (committee work, research load,
// guidance counseling, etc.) that still counts toward a teacher's Teaching
// Hours / Week cap but has no subject, department, units, sections, or room
// of its own. Loaded all-up-front and filtered client-side the same way
// assignments already are (see getAllAssignments/termAssignments in
// AssignmentList.jsx), so switching terms there doesn't need a refetch.
export async function getOtherTasks() {
  const { data, error } = await supabaseAdmin
    .from("teacher_other_tasks")
    .select("id, teacher_id, term_id, task_name, hours_per_week")
    .order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function createOtherTask({ teacher_id, term_id, task_name, hours_per_week }) {
  if (!teacher_id || !term_id) {
    return { success: false, message: "Teacher and term are required." };
  }
  const name = (task_name ?? "").trim();
  if (!name) {
    return { success: false, message: "Task name is required." };
  }
  const hrs = Number(hours_per_week);
  if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 80) {
    return { success: false, message: "Hours per week must be between 0 and 80." };
  }

  const { error } = await supabaseAdmin
    .from("teacher_other_tasks")
    .insert({ teacher_id, term_id, task_name: name, hours_per_week: hrs });

  if (error) return { success: false, message: error.message };
  return { success: true };
}

export async function deleteOtherTask(id) {
  // Fetched up front since there is nothing left to read back once the
  // task row itself is deleted below — the caller needs these for the
  // audit log.
  const { data: task } = await supabaseAdmin
    .from("teacher_other_tasks")
    .select("teacher_id, task_name")
    .eq("id", id)
    .maybeSingle();

  const { error } = await supabaseAdmin
    .from("teacher_other_tasks")
    .delete()
    .eq("id", id);
  if (error) return { success: false, message: error.message };
  return { success: true, teacherId: task?.teacher_id ?? null, taskName: task?.task_name ?? null };
}

// Optional per-assignment preferences — both nullable, both default to "no
// preference" (today's behavior). max_sections is a soft cap the engine
// prefers but can exceed rather than leave a subject unscheduled;
// preferred_venue_id is a room the engine tries first, falling back to the
// normal search if it's busy or doesn't match the subject's venue type.
export async function updateAssignment(id, { max_sections, preferred_venue_id } = {}) {
  // Partial update — only touches fields explicitly passed (undefined = leave
  // alone), so setting one field never silently clears the other. Pass
  // `null` explicitly to clear a field.
  const patch = {};

  if (max_sections !== undefined) {
    if (max_sections !== null && (!Number.isFinite(max_sections) || max_sections <= 0)) {
      return { success: false, message: "Max sections must be a positive number." };
    }
    patch.max_sections = max_sections;
  }

  if (preferred_venue_id !== undefined) {
    patch.preferred_venue_id = preferred_venue_id;
  }

  if (Object.keys(patch).length === 0) return { success: true };

  const { data, error } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .update(patch)
    .eq("id", id)
    .select("teacher_id, subject_id")
    .single();

  if (error) return { success: false, message: error.message };
  return { success: true, teacherId: data.teacher_id, subjectId: data.subject_id };
}
