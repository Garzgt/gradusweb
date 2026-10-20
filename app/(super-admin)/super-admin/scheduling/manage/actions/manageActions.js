"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import {
  isTeacherAvailableOnDay,
  isWithinTeacherAvailability,
  getOverlappingTeacherBreak,
} from "../../../../../../lib/scheduling/restrictions.js";

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function timeOverlap(s1, e1, s2, e2) {
  return toMins(s1) < toMins(e2) && toMins(s2) < toMins(e1);
}

// Excludes 0, 1, or many ids from a schedule_entries query — used everywhere
// a candidate/availability check must ignore a subject's own row(s), e.g. a
// pool part's still-physically-present-but-pending-deletion source rows.
function excludeIdsFromQuery(query, excludeIds) {
  if (excludeIds.length === 1) return query.neq("id", excludeIds[0]);
  if (excludeIds.length > 1)  return query.not("id", "in", `(${excludeIds.join(",")})`);
  return query;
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
      subjects!subject_id(id, subject_code, title, color_hex, subject_type, delivery_pattern, required_venue_subtype, lec_units, lab_units, credit_units),
      teachers!teacher_id(id, first_name, middle_name, last_name),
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
    .select("id, subject_code, title, color_hex, subject_type, delivery_pattern, required_venue_subtype, lec_units, lab_units, credit_units")
    .eq("curriculum_version_id", section.curriculum_version_id)
    .eq("year_level", section.year_level)
    .eq("semester", section.semester)
    .order("subject_code");

  if (error) throw error;
  return data ?? [];
}

// Teachers eligible to claim an unscheduled subject (manual scheduling from
// the pool), plus how many sections of that subject each is already
// scheduled to teach term-wide, so the picker can hard-block anyone already
// at their max_sections cap — same convention as the Subject Assignments
// stepper (an unset max_sections means uncapped).
export async function getEligibleTeachersForSubjects({ subjectIds, termId }) {
  if (!subjectIds || subjectIds.length === 0) return {};

  const [assignmentsRes, entriesRes] = await Promise.all([
    supabaseAdmin
      .from("teacher_subject_assignments")
      .select("teacher_id, subject_id, max_sections, teachers!teacher_id(id, first_name, middle_name, last_name, employment_type)")
      .eq("term_id", termId)
      .in("subject_id", subjectIds),
    supabaseAdmin
      .from("schedule_entries")
      .select("teacher_id, subject_id, section_id")
      .eq("term_id", termId)
      .in("subject_id", subjectIds)
      .not("teacher_id", "is", null),
  ]);

  if (assignmentsRes.error) throw assignmentsRes.error;
  if (entriesRes.error) throw entriesRes.error;

  const sectionSetByKey = new Map();
  for (const e of entriesRes.data ?? []) {
    const key = `${e.teacher_id}_${e.subject_id}`;
    if (!sectionSetByKey.has(key)) sectionSetByKey.set(key, new Set());
    sectionSetByKey.get(key).add(e.section_id);
  }

  const result = {};
  for (const a of assignmentsRes.data ?? []) {
    if (!a.teachers) continue;
    const key = `${a.teacher_id}_${a.subject_id}`;
    const currentSections = sectionSetByKey.get(key)?.size ?? 0;
    const atCapacity = a.max_sections != null && currentSections >= a.max_sections;
    if (!result[a.subject_id]) result[a.subject_id] = [];
    result[a.subject_id].push({
      teacherId: a.teacher_id,
      teacher: a.teachers,
      maxSections: a.max_sections,
      currentSections,
      atCapacity,
    });
  }
  return result;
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

// Shared by checkDropConflicts (existing entry, looked up by id) and
// checkNewEntryConflicts (a not-yet-saved entry, e.g. a pool part being
// placed) — takes the candidate's identity directly instead of looking it
// up, and excludes a list of entry ids rather than just one (a split pair
// being placed needs to exclude both original rows, not just one).
async function computeConflictsForCandidate({
  termId, teacherId, venueId, sectionId, subjectType, excludeEntryIds,
  newDayOfWeek, newStartTime, newEndTime,
}) {
  const excludeIds = excludeEntryIds ?? [];

  // Build OR filter: candidates sharing teacher, venue, or section
  const orParts = [`section_id.eq.${sectionId}`];
  if (teacherId) orParts.push(`teacher_id.eq.${teacherId}`);
  if (venueId)   orParts.push(`venue_id.eq.${venueId}`);

  let candidatesQuery = supabaseAdmin
    .from("schedule_entries")
    .select("id, day_of_week, start_time, end_time, teacher_id, venue_id, section_id, subjects!subject_id(subject_type, title)")
    .eq("term_id", termId)
    .or(orParts.join(","));
  candidatesQuery = excludeIdsFromQuery(candidatesQuery, excludeIds);

  const { data: candidates, error: cErr } = await candidatesQuery;
  if (cErr) throw cErr;

  const conflicts = [];
  for (const c of candidates ?? []) {
    if (c.day_of_week !== newDayOfWeek) continue;
    if (!timeOverlap(newStartTime, newEndTime, c.start_time, c.end_time)) continue;

    if (teacherId && c.teacher_id === teacherId) {
      conflicts.push({ type: "teacher_overlap", severity: 1, description: "Teacher already has a class at this time slot" });
    }
    if (venueId && c.venue_id === venueId && subjectType !== "ojt") {
      conflicts.push({ type: "room_overlap", severity: 2, description: "Room is already booked at this time slot" });
    }
    if (c.section_id === sectionId) {
      conflicts.push({ type: "section_overlap", severity: 1, description: "Section already has a class at this time slot" });
    }
  }

  // Teacher availability + max teaching days checks
  if (teacherId) {
    let teacherDaysQuery = supabaseAdmin
      .from("schedule_entries")
      .select("day_of_week")
      .eq("term_id", termId)
      .eq("teacher_id", teacherId);
    teacherDaysQuery = excludeIdsFromQuery(teacherDaysQuery, excludeIds);

    const [teacherRes, teacherAvailRes, teacherDaysRes] = await Promise.all([
      supabaseAdmin.from("teachers").select("max_teaching_days").eq("id", teacherId).single(),
      supabaseAdmin
        .from("teacher_availability")
        .select("teacher_id, day_of_week, start_time, end_time, teacher_availability_breaks(start_time, end_time)")
        .eq("teacher_id", teacherId)
        .eq("term_id", termId),
      teacherDaysQuery,
    ]);

    const maxTeachingDays = teacherRes.data?.max_teaching_days ?? 6;
    const availSlots      = (teacherAvailRes.data ?? []).map(r => ({ ...r, breaks: r.teacher_availability_breaks ?? [] }));
    const teacherDays     = new Set((teacherDaysRes.data ?? []).map(r => r.day_of_week));

    // Teacher availability window + break check — shared with the generation
    // engine via lib/scheduling/restrictions.js so this never drifts out of
    // sync with what the auto-generator itself enforces.
    if (availSlots.length > 0) {
      const dayOpen = isTeacherAvailableOnDay(teacherId, newDayOfWeek, availSlots);
      const overlappingBreak = dayOpen
        ? getOverlappingTeacherBreak(teacherId, newDayOfWeek, newStartTime, newEndTime, availSlots)
        : null;
      const withinWindow = dayOpen && !overlappingBreak &&
        isWithinTeacherAvailability(teacherId, newDayOfWeek, newStartTime, newEndTime, availSlots);

      if (overlappingBreak) {
        conflicts.push({
          type:        "teacher_break",
          severity:    1,
          description: "Class time overlaps the teacher's break period",
        });
      } else if (!dayOpen || !withinWindow) {
        conflicts.push({
          type:        "teacher_unavailable",
          severity:    1,
          description: !dayOpen
            ? "Teacher has no availability set for this day"
            : "Class time is outside the teacher's available hours",
        });
      }
    }

    // Teacher max teaching days check — OJT is exempt, matching the
    // generation engine's own deliberate ignoreMaxDays exemption for it
    // (lib/scheduling/patternResolver.js resolveBSHMOjtSplit and
    // resolveOjt): BSHM's OJT alone needs 3 separate days for one subject,
    // which could easily push a teacher past a normal max-teaching-days cap.
    if (subjectType !== "ojt" && !teacherDays.has(newDayOfWeek) && teacherDays.size >= maxTeachingDays) {
      conflicts.push({
        type:        "teacher_max_days_violation",
        severity:    2,
        description: `Teacher already teaches on ${teacherDays.size} day(s) — max is ${maxTeachingDays}`,
      });
    }
  }

  // Deduplicate by type
  return conflicts.filter((c, i, arr) => arr.findIndex(x => x.type === c.type) === i);
}

export async function checkDropConflicts({ entryId, termId, newDayOfWeek, newStartTime, newEndTime }) {
  // Load the moved entry's teacher, venue, section
  const { data: movedEntry, error: meErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("id, teacher_id, venue_id, section_id, subject_id, subjects!subject_id(subject_type)")
    .eq("id", entryId)
    .single();
  if (meErr) throw meErr;

  return computeConflictsForCandidate({
    termId,
    teacherId:   movedEntry.teacher_id,
    venueId:     movedEntry.venue_id,
    sectionId:   movedEntry.section_id,
    subjectType: movedEntry.subjects?.subject_type,
    excludeEntryIds: [entryId],
    newDayOfWeek, newStartTime, newEndTime,
  });
}

// Same conflict check, for a candidate placement that has no existing
// schedule_entries row yet (e.g. a pool part being placed for the first
// time). excludeEntryIds lets a split-pair placement exclude both of the
// original (not-yet-deleted, not-yet-saved) sibling rows so they don't
// register as false self-conflicts.
export async function checkNewEntryConflicts({
  termId, teacherId, venueId, sectionId, subjectType, excludeEntryIds,
  dayOfWeek, startTime, endTime,
}) {
  return computeConflictsForCandidate({
    termId, teacherId, venueId, sectionId, subjectType,
    excludeEntryIds: excludeEntryIds ?? [],
    newDayOfWeek: dayOfWeek, newStartTime: startTime, newEndTime: endTime,
  });
}

export async function batchSaveEntryMoves({ termId, moves }) {
  // moves = [{ type: "move"|"unschedule"|"place", ... }] — type defaults to
  // "move" (existing entry repositioned) for callers that don't set it.
  // "unschedule": { entryIds } — delete these rows entirely (pool pull).
  // "place": { sectionId, subjectId, teacherId, venueId, dayOfWeek, startTime,
  //   endTime, sessionType, hasConflict, conflicts } — insert a brand-new row
  //   (pool part placed onto the grid for the first time).

  // Pre-resolve program_id/curriculum_version_id for any "place" moves' —
  // the client never has curriculum_version_id (manageService's sections
  // select doesn't include it), so it's looked up here instead of trusted
  // from the client.
  const placeSectionIds = [...new Set(
    moves.filter(m => (m.type ?? "move") === "place").map(m => m.sectionId)
  )];
  let sectionContextById = new Map();
  if (placeSectionIds.length > 0) {
    const { data: sectionRows, error: secErr } = await supabaseAdmin
      .from("sections")
      .select("id, program_id, curriculum_version_id")
      .in("id", placeSectionIds);
    if (secErr) throw secErr;
    sectionContextById = new Map((sectionRows ?? []).map(s => [s.id, s]));
  }

  for (const move of moves) {
    const type = move.type ?? "move";

    if (type === "unschedule") {
      const entryIds = move.entryIds ?? [];
      if (entryIds.length === 0) continue;

      const { error: delConflictErr } = await supabaseAdmin
        .from("schedule_conflicts")
        .delete()
        .eq("term_id", termId)
        .in("schedule_entry_id", entryIds);
      if (delConflictErr) throw delConflictErr;

      const { error: delEntryErr } = await supabaseAdmin
        .from("schedule_entries")
        .delete()
        .eq("term_id", termId)
        .in("id", entryIds);
      if (delEntryErr) throw delEntryErr;

      continue;
    }

    if (type === "place") {
      const sectionCtx = sectionContextById.get(move.sectionId);
      if (!sectionCtx) throw new Error("Section not found for placed entry.");

      const { data: inserted, error: insEntryErr } = await supabaseAdmin
        .from("schedule_entries")
        .insert({
          term_id:               termId,
          program_id:            sectionCtx.program_id,
          curriculum_version_id: sectionCtx.curriculum_version_id,
          section_id:            move.sectionId,
          subject_id:            move.subjectId,
          teacher_id:            move.teacherId ?? null,
          venue_id:              move.venueId ?? null,
          day_of_week:           move.dayOfWeek,
          start_time:            move.startTime,
          end_time:              move.endTime,
          session_type:          move.sessionType ?? null,
          schedule_status:       "draft",
          is_manual:             true,
          conflict_flag:         move.hasConflict === true,
        })
        .select("id")
        .single();
      if (insEntryErr) throw insEntryErr;

      if (move.hasConflict && move.conflicts?.length > 0) {
        const rows = move.conflicts.map(c => ({
          term_id:           termId,
          schedule_entry_id: inserted.id,
          conflict_type:     c.type,
          severity:          c.severity,
          description:       c.description,
          is_resolved:       false,
          metadata:          { source: "manual_pool_placement" },
        }));
        const { error: insConflictErr } = await supabaseAdmin
          .from("schedule_conflicts")
          .insert(rows);
        if (insConflictErr) throw insConflictErr;
      }

      continue;
    }

    // type === "move" — existing entry repositioned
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

    // Delete old schedule_conflicts rows tied to this entry
    // (position changed — previous conflicts no longer apply)
    const { error: delErr } = await supabaseAdmin
      .from("schedule_conflicts")
      .delete()
      .eq("term_id", termId)
      .eq("schedule_entry_id", move.entryId);
    if (delErr) throw delErr;

    // If admin overrode a conflict, insert fresh rows so the
    // Conflicts page shows them and admin can mark them resolved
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

// ── Pre-drag availability map ─────────────────────────────────────────────────
// Returns { "day-startRow": { status, currentVenueFree } } for all 126 slots.
// status: "available" | "venue-conflict" | "conflict-room" |
//         "conflict-teacher" | "conflict-section" | "conflict-teacher-break" |
//         "conflict-teacher-unavail" | "conflict-teacher-maxday" | "overflow"
export async function getEntryAvailabilityMap({
  termId, entryId, excludeEntryIds, teacherId, venueId, sectionId,
  subjectType, sessionType, programCode, deliveryPattern, requiredVenueSubtype, durationMinutes,
}) {
  const durMins    = durationMinutes ?? 30;
  const GRID_START = 3;
  const MAX_MINS   = 17 * 60 + 30;
  // For a pool part, entryId is a synthetic id that matches no real row —
  // excludeEntryIds carries the pool item's actual (still physically
  // present, pending-deletion) source rows instead, so the guide doesn't
  // show the teacher's own about-to-be-replaced session as a conflict.
  const excludeIds = excludeEntryIds ?? (entryId ? [entryId] : []);

  function minsToTimeStr(m) {
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  }

  const orParts = [`section_id.eq.${sectionId}`];
  if (teacherId) orParts.push(`teacher_id.eq.${teacherId}`);
  if (venueId)   orParts.push(`venue_id.eq.${venueId}`);

  let competingQuery = supabaseAdmin
    .from("schedule_entries")
    .select("day_of_week, start_time, end_time, teacher_id, venue_id, section_id")
    .eq("term_id", termId)
    .or(orParts.join(","));
  competingQuery = excludeIdsFromQuery(competingQuery, excludeIds);

  // All venue bookings for the term — needed to check if ANY alternate room
  // is free, not just whether the current one is busy.
  let allBookingsQuery = supabaseAdmin
    .from("schedule_entries")
    .select("day_of_week, start_time, end_time, venue_id")
    .eq("term_id", termId);
  allBookingsQuery = excludeIdsFromQuery(allBookingsQuery, excludeIds);

  const [competingRes, teacherRes, teacherAvailRes, allBookingsRes, venuesRes] = await Promise.all([
    competingQuery,
    teacherId
      ? supabaseAdmin.from("teachers").select("max_teaching_days").eq("id", teacherId).single()
      : { data: null },
    teacherId
      ? supabaseAdmin
          .from("teacher_availability")
          .select("teacher_id, day_of_week, start_time, end_time, teacher_availability_breaks(start_time, end_time)")
          .eq("teacher_id", teacherId)
          .eq("term_id", termId)
      : { data: [] },
    allBookingsQuery,
    supabaseAdmin
      .from("venues")
      .select("id, name, venue_type, venue_subtype")
      .eq("is_active", true),
  ]);

  if (competingRes.error) throw competingRes.error;

  const competing       = competingRes.data ?? [];
  const isOjt           = String(subjectType).toLowerCase() === "ojt";

  // Eligible alternate venues for this subject/session/program context.
  const eligibleVenueIds = filterVenuesByContext(
    venuesRes.data ?? [],
    subjectType,
    sessionType,
    programCode,
    deliveryPattern,
    requiredVenueSubtype
  ).map(v => v.id).filter(id => id !== venueId);

  const bookingsByDay = new Map();
  for (const b of allBookingsRes.data ?? []) {
    if (!b.venue_id) continue;
    if (!bookingsByDay.has(b.day_of_week)) bookingsByDay.set(b.day_of_week, []);
    bookingsByDay.get(b.day_of_week).push(b);
  }

  function hasAlternateVenue(day, startTime, endTime) {
    if (eligibleVenueIds.length === 0) return false;
    const dayBookings = bookingsByDay.get(day) ?? [];
    return eligibleVenueIds.some(vId =>
      !dayBookings.some(b => b.venue_id === vId && timeOverlap(startTime, endTime, b.start_time, b.end_time))
    );
  }

  // Teacher constraints
  const maxTeachingDays = teacherRes.data?.max_teaching_days ?? 6;
  const availSlots      = (teacherAvailRes.data ?? []).map(r => ({ ...r, breaks: r.teacher_availability_breaks ?? [] }));
  const hasAvail        = availSlots.length > 0;

  // Days the teacher already teaches (excluding the entry being moved)
  const teacherCurrentDays = new Set(
    competing.filter(e => e.teacher_id === teacherId).map(e => e.day_of_week)
  );

  const slots = {};

  for (let day = 1; day <= 6; day++) {
    for (let startRow = GRID_START; startRow <= 23; startRow++) {
      const startMins = 7 * 60 + (startRow - GRID_START) * 30;
      const endMins   = startMins + durMins;

      if (endMins > MAX_MINS) {
        slots[`${day}-${startRow}`] = { status: "overflow", currentVenueFree: false };
        continue;
      }

      const startTime = minsToTimeStr(startMins);
      const endTime   = minsToTimeStr(endMins);

      let teacherBusy = false;
      let sectionBusy = false;
      let venueBusy   = false;

      for (const e of competing) {
        if (e.day_of_week !== day) continue;
        if (!timeOverlap(startTime, endTime, e.start_time, e.end_time)) continue;
        if (teacherId && e.teacher_id === teacherId) teacherBusy = true;
        if (sectionId && e.section_id === sectionId) sectionBusy = true;
        if (venueId   && e.venue_id   === venueId)   venueBusy   = true;
      }

      // Teacher availability + break check — shared with the generation
      // engine via lib/scheduling/restrictions.js (see the matching check
      // in computeConflictsForCandidate above), so this can't drift out of
      // sync with what the auto-generator itself enforces.
      let teacherUnavail = false;
      let teacherOnBreak = false;
      if (teacherId && hasAvail && !teacherBusy) {
        const dayOpen = isTeacherAvailableOnDay(teacherId, day, availSlots);
        if (!dayOpen) {
          teacherUnavail = true; // teacher has no availability on this day
        } else {
          const overlappingBreak = getOverlappingTeacherBreak(teacherId, day, startTime, endTime, availSlots);
          if (overlappingBreak) {
            teacherOnBreak = true;
          } else if (!isWithinTeacherAvailability(teacherId, day, startTime, endTime, availSlots)) {
            teacherUnavail = true;
          }
        }
      }

      // Teacher max days: would moving here add a new day beyond the teacher's limit?
      // OJT is exempt — see the matching note in computeConflictsForCandidate.
      const isNewDayForTeacher = teacherId && !teacherCurrentDays.has(day);
      const teacherMaxDayViolation =
        !isOjt && isNewDayForTeacher && teacherCurrentDays.size >= maxTeachingDays;

      // A pool part with no venue yet (every claimed-but-unplaced part —
      // see getDefaultPartsForSubject — starts venueId: null, since day/time
      // isn't known until the admin picks a cell) never sets venueBusy above
      // (that check is keyed to a *specific* venueId). Without this, the
      // guide would show every slot as green regardless of whether a room
      // actually exists to auto-assign at placement time — exactly the "I
      // dropped on green but got TBA" bug this guards against.
      const noVenueAvailable = !venueId && !isOjt && !hasAlternateVenue(day, startTime, endTime);

      let status;
      if (teacherBusy || sectionBusy) {
        status = teacherBusy ? "conflict-teacher" : "conflict-section";
      } else if (teacherOnBreak) {
        status = "conflict-teacher-break";
      } else if (teacherUnavail) {
        status = "conflict-teacher-unavail";
      } else if (teacherMaxDayViolation) {
        status = "conflict-teacher-maxday";
      } else if (venueBusy && !isOjt) {
        status = hasAlternateVenue(day, startTime, endTime) ? "venue-conflict" : "conflict-room";
      } else if (noVenueAvailable) {
        status = "conflict-room";
      } else {
        status = "available";
      }

      slots[`${day}-${startRow}`] = { status, currentVenueFree: !venueBusy };
    }
  }

  return slots;
}

// ── Venue filtering helpers ───────────────────────────────────────────────────
const BSIT_COMLAB_NAMES = new Set([
  "COMLAB 1", "COMLAB 2", "COM LAB 1", "COM LAB 2", "CL 1", "CL 2", "CL1", "CL2",
]);
const BSHM_LAB_NAMES     = new Set(["KITCHEN", "FUNCTION HALL"]);
const BSHM_LECTURE_NAMES = new Set(["OLD CANTEEN"]);

function normVenueName(n) {
  return String(n || "").trim().toUpperCase().replace(/\s+/g, " ");
}

// Lecture rooms only, excluding program-restricted venues.
// OLD CANTEEN is a lecture room reserved exclusively for BSHM. The library is
// a normal lecture room available to every program.
function getGeneralLectureVenues(venues, prog) {
  return venues.filter(v => {
    if (v.venue_type !== "lecture") return false;
    const key = normVenueName(v.name);
    if (BSHM_LECTURE_NAMES.has(key) && prog !== "BSHM") return false;
    return !BSIT_COMLAB_NAMES.has(key) && !BSHM_LAB_NAMES.has(key);
  });
}

function filterVenuesByContext(venues, subjectType, sessionType, programCode, deliveryPattern, requiredVenueSubtype) {
  const prog       = normVenueName(programCode);
  const sType      = String(sessionType  || "").toLowerCase();
  const subjT      = String(subjectType  || "").toLowerCase();
  const pattern    = String(deliveryPattern || "").toLowerCase();
  const reqSubtype = String(requiredVenueSubtype || "").trim().toLowerCase();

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
      // A subject's explicit required_venue_subtype overrides BSHM's normal
      // kitchen/function-hall default. "Computer Lab" means this subject is
      // configured exactly like BSIT's own lab rule — comlab only, no
      // lecture-room fallback, no exceptions (same as the BSIT branch
      // above). Matches the generation engine's own
      // subject.required_venue_subtype handling for BSHM lab/combined
      // sessions (lib/scheduling/venueMapper.js lines 269-351).
      if (reqSubtype === "computer lab") {
        return venues.filter(v => BSIT_COMLAB_NAMES.has(normVenueName(v.name)));
      }
      const labVenues = reqSubtype === "kitchen"
        ? venues.filter(v => normVenueName(v.name) === "KITCHEN")
        : reqSubtype === "function hall"
          ? venues.filter(v => normVenueName(v.name) === "FUNCTION HALL")
          : venues.filter(v => BSHM_LAB_NAMES.has(normVenueName(v.name)));
      // BSHM's split lec/lab pattern schedules the lab half (typically 3h) as
      // its own session — unlike a combined lab block, it can also run in a
      // general lecture room instead of being locked to KITCHEN/FUNCTION
      // HALL. Only applies to the kitchen/function-hall/default cases above
      // — Computer Lab already returned early with no fallback.
      if (pattern === "split_lec_lab") {
        return [...labVenues, ...getGeneralLectureVenues(venues, prog)];
      }
      return labVenues;
    }
    // Other programs → all lab venues (excluding BSIT/BSHM-restricted ones)
    return venues.filter(v =>
      v.venue_type === "lab" &&
      !BSIT_COMLAB_NAMES.has(normVenueName(v.name)) &&
      !BSHM_LAB_NAMES.has(normVenueName(v.name))
    );
  }

  // Lecture (default)
  const lectureVenues = getGeneralLectureVenues(venues, prog);
  // BSIT's split lec/lab pattern (subject_type "lecture_lab") schedules the
  // lecture half (typically 2h) as its own session — it can also run in
  // COMLAB 1/2 instead of being locked to general lecture rooms. NOTE: for
  // subject_type "lecture_only", delivery_pattern "split_lec_lab" means
  // something unrelated — splitting a pure lecture subject into two 1.5h
  // lecture blocks — so subjT must be checked, not just the pattern string.
  if (prog === "BSIT" && subjT === "lecture_lab" && pattern === "split_lec_lab") {
    const comlabVenues = venues.filter(v => BSIT_COMLAB_NAMES.has(normVenueName(v.name)));
    return [...lectureVenues, ...comlabVenues];
  }
  return lectureVenues;
}

export async function getAvailableVenues({
  termId,
  dayOfWeek,
  startTime,
  endTime,
  excludeEntryId,
  excludeEntryIds,
  subjectType,
  sessionType,
  programCode,
  deliveryPattern,
  requiredVenueSubtype,
}) {
  // Same pool-part situation as getEntryAvailabilityMap: a not-yet-saved
  // pool part's own source rows are still physically present and must be
  // excluded, not just its synthetic id.
  const excludeIds = excludeEntryIds ?? (excludeEntryId ? [excludeEntryId] : []);

  let busyQuery = supabaseAdmin
    .from("schedule_entries")
    .select("venue_id, start_time, end_time")
    .eq("term_id", termId)
    .eq("day_of_week", dayOfWeek);
  busyQuery = excludeIdsFromQuery(busyQuery, excludeIds);

  const [venuesRes, busyRes] = await Promise.all([
    supabaseAdmin
      .from("venues")
      .select("id, name, venue_type, venue_subtype")
      .eq("is_active", true)
      .order("name"),
    busyQuery,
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
    programCode,
    deliveryPattern,
    requiredVenueSubtype
  );

  return filtered.map(v => ({ ...v, isAvailable: !busyIds.has(v.id) }));
}
