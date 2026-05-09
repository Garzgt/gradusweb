"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function timeOverlap(s1, e1, s2, e2) {
  return toMins(s1) < toMins(e2) && toMins(s2) < toMins(e1);
}

function addMins(timeStr, mins) {
  const total = toMins(timeStr) + mins;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export async function getEntriesForSection(sectionId, termId) {
  const { data, error } = await supabaseAdmin
    .from("schedule_entries")
    .select(`
      id, day_of_week, start_time, end_time, duration_minutes,
      section_id, subject_id, teacher_id, venue_id,
      schedule_status, is_manual, conflict_flag, session_type,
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

// ── Drag & Drop server actions ────────────────────────────────────────────────

export async function checkDropConflicts({ entryId, termId, newDayOfWeek, newStartTime, newEndTime }) {
  // Load the moved entry's teacher, venue, section
  const { data: movedEntry, error: meErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("id, teacher_id, venue_id, section_id, subject_id, subjects!subject_id(subject_type)")
    .eq("id", entryId)
    .single();
  if (meErr) throw meErr;

  // Build OR filter: candidates sharing teacher, venue, or section
  const orParts = [`section_id.eq.${movedEntry.section_id}`];
  if (movedEntry.teacher_id) orParts.push(`teacher_id.eq.${movedEntry.teacher_id}`);
  if (movedEntry.venue_id)   orParts.push(`venue_id.eq.${movedEntry.venue_id}`);

  const { data: candidates, error: cErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("id, day_of_week, start_time, end_time, teacher_id, venue_id, section_id, subjects!subject_id(subject_type, title)")
    .eq("term_id", termId)
    .neq("id", entryId)
    .or(orParts.join(","));
  if (cErr) throw cErr;

  const conflicts = [];
  for (const c of candidates ?? []) {
    if (c.day_of_week !== newDayOfWeek) continue;
    if (!timeOverlap(newStartTime, newEndTime, c.start_time, c.end_time)) continue;

    if (movedEntry.teacher_id && c.teacher_id === movedEntry.teacher_id) {
      conflicts.push({ type: "teacher_overlap", severity: 1, description: "Teacher already has a class at this time slot" });
    }
    if (
      movedEntry.venue_id &&
      c.venue_id === movedEntry.venue_id &&
      movedEntry.subjects?.subject_type !== "ojt"
    ) {
      conflicts.push({ type: "room_overlap", severity: 2, description: "Room is already booked at this time slot" });
    }
    if (c.section_id === movedEntry.section_id) {
      conflicts.push({ type: "section_overlap", severity: 1, description: "Section already has a class at this time slot" });
    }
  }

  // Saturday violation
  if (newDayOfWeek === 6) {
    const { data: sec } = await supabaseAdmin
      .from("sections")
      .select("saturday_blocked, year_level")
      .eq("id", movedEntry.section_id)
      .single();
    if (sec && (Number(sec.year_level) === 1 || sec.saturday_blocked)) {
      conflicts.push({ type: "saturday_violation", severity: 2, description: "Saturday is blocked for this section" });
    }
  }

  // Same subject already on this day for this section (soft warning)
  if (movedEntry.subjects?.subject_type !== "ojt" && movedEntry.subject_id) {
    const { data: sameDayRows, error: sdErr } = await supabaseAdmin
      .from("schedule_entries")
      .select("id")
      .eq("term_id", termId)
      .eq("section_id", movedEntry.section_id)
      .eq("subject_id", movedEntry.subject_id)
      .eq("day_of_week", newDayOfWeek)
      .neq("id", entryId);
    if (sdErr) throw sdErr;
    if ((sameDayRows ?? []).length > 0) {
      conflicts.push({
        type:        "subject_day_repeat",
        severity:    3,
        description: "This subject is already scheduled on this day for this section",
      });
    }
  }

  // Deduplicate by type
  return conflicts.filter((c, i, arr) => arr.findIndex(x => x.type === c.type) === i);
}

export async function batchSaveEntryMoves({ termId, moves }) {
  // moves = [{ entryId, dayOfWeek, startTime, endTime, hasConflict, conflicts[], venueId? }]
  for (const move of moves) {
    // 1. Update entry position
    const upd = {
      day_of_week:   move.dayOfWeek,
      start_time:    move.startTime,
      end_time:      move.endTime,
      is_manual:     true,
      conflict_flag: move.hasConflict === true,
      updated_at:    new Date().toISOString(),
    };
    if (move.venueId !== undefined) upd.venue_id = move.venueId;

    const { error: updErr } = await supabaseAdmin
      .from("schedule_entries")
      .update(upd)
      .eq("id", move.entryId)
      .eq("term_id", termId);
    if (updErr) throw updErr;

    // 2. Delete old schedule_conflicts rows tied to this entry
    //    (position changed — previous conflicts no longer apply)
    const { error: delErr } = await supabaseAdmin
      .from("schedule_conflicts")
      .delete()
      .eq("term_id", termId)
      .eq("schedule_entry_id", move.entryId);
    if (delErr) throw delErr;

    // 3. If admin overrode a conflict, insert fresh rows so the
    //    Conflicts page shows them and admin can mark them resolved
    if (move.hasConflict && move.conflicts?.length > 0) {
      const rows = move.conflicts.map(c => ({
        term_id:           termId,
        schedule_entry_id: move.entryId,
        conflict_type:     c.type,
        severity:          c.severity,
        description:       c.description,
        is_resolved:       false,
        metadata:          { source: "manual_drag_override" },
      }));
      const { error: insErr } = await supabaseAdmin
        .from("schedule_conflicts")
        .insert(rows);
      if (insErr) throw insErr;
    }
  }
  return { saved: moves.length };
}

// ── Venue filtering helpers ───────────────────────────────────────────────────
const BSIT_COMLAB_NAMES = new Set([
  "COMLAB 1", "COMLAB 2", "COM LAB 1", "COM LAB 2", "CL 1", "CL 2", "CL1", "CL2",
]);
const BSHM_LAB_NAMES = new Set(["KITCHEN", "FUNCTION HALL"]);

function normVenueName(n) {
  return String(n || "").trim().toUpperCase().replace(/\s+/g, " ");
}

function filterVenuesByContext(venues, subjectType, sessionType, programCode) {
  const prog   = normVenueName(programCode);
  const sType  = String(sessionType  || "").toLowerCase();
  const subjT  = String(subjectType  || "").toLowerCase();

  // OJT never needs a venue
  if (subjT === "ojt") return [];

  // PE → open_area only
  if (subjT === "pe") return venues.filter(v => v.venue_type === "open_area");

  const isLabSession = sType === "lab" || sType === "combined";

  if (isLabSession) {
    if (prog === "BSIT") {
      return venues.filter(v => BSIT_COMLAB_NAMES.has(normVenueName(v.name)));
    }
    if (prog === "BSHM") {
      return venues.filter(v => BSHM_LAB_NAMES.has(normVenueName(v.name)));
    }
    // Other programs → all lab venues (excluding BSIT/BSHM-restricted ones)
    return venues.filter(v =>
      v.venue_type === "lab" &&
      !BSIT_COMLAB_NAMES.has(normVenueName(v.name)) &&
      !BSHM_LAB_NAMES.has(normVenueName(v.name))
    );
  }

  // Lecture (default) → lecture rooms only, excluding program-restricted ones
  return venues.filter(v => {
    if (v.venue_type !== "lecture") return false;
    // exclude restricted venues that belong to other programs
    const key  = normVenueName(v.name);
    const rule = BSIT_COMLAB_NAMES.has(key) || BSHM_LAB_NAMES.has(key);
    return !rule;
  });
}

export async function getAvailableVenues({
  termId,
  dayOfWeek,
  startTime,
  endTime,
  excludeEntryId,
  subjectType,
  sessionType,
  programCode,
}) {
  const [venuesRes, busyRes] = await Promise.all([
    supabaseAdmin
      .from("venues")
      .select("id, name, venue_type, venue_subtype, capacity")
      .eq("is_active", true)
      .order("name"),
    supabaseAdmin
      .from("schedule_entries")
      .select("venue_id, start_time, end_time")
      .eq("term_id", termId)
      .eq("day_of_week", dayOfWeek)
      .neq("id", excludeEntryId),
  ]);
  if (venuesRes.error) throw venuesRes.error;
  if (busyRes.error)   throw busyRes.error;

  const busyIds = new Set(
    (busyRes.data ?? [])
      .filter(e => timeOverlap(startTime, endTime, e.start_time, e.end_time))
      .map(e => e.venue_id)
      .filter(Boolean)
  );

  // Apply venue context filtering (lab/lecture/pe/ojt × program)
  const filtered = filterVenuesByContext(
    venuesRes.data ?? [],
    subjectType,
    sessionType,
    programCode
  );

  return filtered.map(v => ({ ...v, isAvailable: !busyIds.has(v.id) }));
}
