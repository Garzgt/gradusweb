"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

export async function getEntriesForSection(sectionId, termId) {
  const { data, error } = await supabaseAdmin
    .from("schedule_entries")
    .select(`
      id, day_of_week, start_time, end_time, duration_minutes,
      section_id, subject_id, teacher_id, venue_id,
      schedule_status, is_manual, conflict_flag,
      subjects!subject_id(id, subject_code, title, color_hex, subject_type, lec_units, lab_units, credit_units),
      teachers!teacher_id(id, first_name, last_name),
      venues!venue_id(id, name, venue_type)
    `)
    .eq("section_id", sectionId)
    .eq("term_id", termId)
    .order("day_of_week")
    .order("start_time");

  if (error) throw error;
  return data ?? [];
}

export async function getSubjectsForSection(sectionId) {
  const { data: section, error: sErr } = await supabaseAdmin
    .from("sections")
    .select("curriculum_version_id, year_level, semester")
    .eq("id", sectionId)
    .single();

  if (sErr || !section?.curriculum_version_id) return [];

  const { data, error } = await supabaseAdmin
    .from("subjects")
    .select("id, subject_code, title, color_hex, subject_type, lec_units, lab_units, credit_units")
    .eq("curriculum_version_id", section.curriculum_version_id)
    .eq("year_level", section.year_level)
    .eq("semester", section.semester)
    .order("subject_code");

  if (error) throw error;
  return data ?? [];
}

function chunk(list, size = 500) {
  const out = [];
  for (let i = 0; i < list.length; i += size) {
    out.push(list.slice(i, i + size));
  }
  return out;
}

async function getRemainingCounts(termId) {
  const [entryCountRes, conflictCountRes] = await Promise.all([
    supabaseAdmin
      .from("schedule_entries")
      .select("*", { count: "exact", head: true })
      .eq("term_id", termId),
    supabaseAdmin
      .from("schedule_conflicts")
      .select("*", { count: "exact", head: true })
      .eq("term_id", termId)
      .eq("is_resolved", false),
  ]);

  if (entryCountRes.error) throw entryCountRes.error;
  if (conflictCountRes.error) throw conflictCountRes.error;

  return {
    remaining_entries: entryCountRes.count ?? 0,
    remaining_conflicts: conflictCountRes.count ?? 0,
  };
}

async function deleteBySectionIds(termId, sectionIds) {
  if (!sectionIds || sectionIds.length === 0) {
    const remaining = await getRemainingCounts(termId);
    return {
      deleted_entries: 0,
      deleted_conflicts: 0,
      affected_sections: 0,
      ...remaining,
    };
  }

  const { data: entryRows, error: entryRowsError } = await supabaseAdmin
    .from("schedule_entries")
    .select("id")
    .eq("term_id", termId)
    .in("section_id", sectionIds);

  if (entryRowsError) throw entryRowsError;

  const entryIds = (entryRows ?? []).map((r) => r.id);
  let deletedConflicts = 0;

  if (entryIds.length > 0) {
    for (const idChunk of chunk(entryIds, 500)) {
      const { data: conflictRows, error: conflictRowsError } = await supabaseAdmin
        .from("schedule_conflicts")
        .select("id")
        .eq("term_id", termId)
        .in("schedule_entry_id", idChunk);

      if (conflictRowsError) throw conflictRowsError;
      deletedConflicts += conflictRows?.length ?? 0;

      const { error: deleteConflictError } = await supabaseAdmin
        .from("schedule_conflicts")
        .delete()
        .eq("term_id", termId)
        .in("schedule_entry_id", idChunk);

      if (deleteConflictError) throw deleteConflictError;
    }
  }

  for (const sectionChunk of chunk(sectionIds, 500)) {
    const { error: deleteEntriesError } = await supabaseAdmin
      .from("schedule_entries")
      .delete()
      .eq("term_id", termId)
      .in("section_id", sectionChunk);

    if (deleteEntriesError) throw deleteEntriesError;
  }

  const remaining = await getRemainingCounts(termId);
  return {
    deleted_entries: entryIds.length,
    deleted_conflicts: deletedConflicts,
    affected_sections: sectionIds.length,
    ...remaining,
  };
}

export async function deleteSchedulesByScope({ termId, scope, programId, sectionId }) {
  if (!termId) throw new Error("Missing active term.");

  if (!["whole_term", "program", "single_section"].includes(scope)) {
    throw new Error("Invalid delete scope.");
  }

  if (scope === "whole_term") {
    const [entriesRes, conflictsRes] = await Promise.all([
      supabaseAdmin
        .from("schedule_entries")
        .select("id")
        .eq("term_id", termId),
      supabaseAdmin
        .from("schedule_conflicts")
        .select("id")
        .eq("term_id", termId),
    ]);

    if (entriesRes.error) throw entriesRes.error;
    if (conflictsRes.error) throw conflictsRes.error;

    const deletedEntries = entriesRes.data?.length ?? 0;
    const deletedConflicts = conflictsRes.data?.length ?? 0;

    const { error: deleteConflictsError } = await supabaseAdmin
      .from("schedule_conflicts")
      .delete()
      .eq("term_id", termId);
    if (deleteConflictsError) throw deleteConflictsError;

    const { error: deleteEntriesError } = await supabaseAdmin
      .from("schedule_entries")
      .delete()
      .eq("term_id", termId);
    if (deleteEntriesError) throw deleteEntriesError;

    const { data: sectionRows, error: sectionRowsError } = await supabaseAdmin
      .from("sections")
      .select("id")
      .eq("term_id", termId)
      .eq("is_active", true);

    if (sectionRowsError) throw sectionRowsError;

    const remaining = await getRemainingCounts(termId);
    return {
      deleted_entries: deletedEntries,
      deleted_conflicts: deletedConflicts,
      affected_sections: sectionRows?.length ?? 0,
      ...remaining,
    };
  }

  if (scope === "program") {
    if (!programId) throw new Error("Select a program to delete.");

    const { data: sectionRows, error: sectionRowsError } = await supabaseAdmin
      .from("sections")
      .select("id")
      .eq("term_id", termId)
      .eq("program_id", programId)
      .eq("is_active", true);

    if (sectionRowsError) throw sectionRowsError;

    const sectionIds = (sectionRows ?? []).map((s) => s.id);
    return deleteBySectionIds(termId, sectionIds);
  }

  if (!sectionId) throw new Error("Select a section to delete.");

  const { data: sectionRow, error: sectionRowError } = await supabaseAdmin
    .from("sections")
    .select("id")
    .eq("id", sectionId)
    .eq("term_id", termId)
    .eq("is_active", true)
    .maybeSingle();

  if (sectionRowError) throw sectionRowError;
  if (!sectionRow) throw new Error("Selected section is not active in this term.");

  return deleteBySectionIds(termId, [sectionRow.id]);
}
