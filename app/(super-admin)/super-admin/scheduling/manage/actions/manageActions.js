"use server";
import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import { getSession } from "../../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../../lib/auditLog";
import {
  isTeacherAvailableOnDay,
  getTeacherAvailabilityWindow,
  getOverlappingTeacherBreak,
} from "../../../../../../lib/scheduling/restrictions.js";
import { checkTeacherEligibility } from "../../../../../../lib/scheduling/loadBalancer.js";
import { findFreeSlots } from "../../../../../../lib/scheduling/timeSlotUtils.js";
import { updateDayEndTime, getTermScheduleDisplayBounds, updateGridHourlyView, getIgnoreTeacherWindow } from "../../../../../../lib/schedulingHours.js";
import { getRowCount, rowToTime, GRID_ROW_START } from "../../../../../../lib/timeGrid.js";

async function logManageEvent(event, metadata) {
  const session = await getSession();
  await writeAuditLog(event, { userId: session?.user?.id ?? null, metadata });
}

function toMins(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

function timeOverlap(s1, e1, s2, e2) {
  return toMins(s1) < toMins(e2) && toMins(s2) < toMins(e1);
}

// Manage-only relaxation: a teacher's configured availability window has its
// own end time (often 17:30), which would re-block exactly the extended
// hours the admin-configurable day-end-time feature (lib/schedulingHours.js)
// was built to unlock. So in Manage — and only in Manage — the window's END
// bound is ignored; the START bound still applies. Breaks WERE also removed
// from Manage's checks at the same time (an earlier "remove on request"),
// but that was reversed on a later request — a break now behaves exactly
// like the window-start check right below it: shown as "teacher not
// available" in the drag color guide (conflict-teacher-unavail-roomok/
// conflict-blocked) and still hard-blocked at actual save time
// (checkDropConflicts' teacher_unavailable conflict), same as any other
// unavailability reason. The generator's own isWithinTeacherAvailability,
// lib/scheduling/restrictions.js, was never touched by either change — it
// has always enforced both bounds plus breaks for auto-generation.
//
// ignoreWindow mirrors the generator's own ignore_teacher_window setting
// (getIgnoreTeacherWindow, lib/schedulingHours.js) — without this, a class
// the generator placed before the teacher's own configured start time (the
// toggle was on during that run) could never be manually placed back at the
// same time in Manage: the generator's check is gated by the toggle, but
// this one previously always enforced the teacher's own start regardless of
// it, so removing such an entry and re-placing it looked like a hard rule
// that didn't actually exist. Day-level availability (isTeacherAvailableOnDay,
// whether the teacher has ANY row for this day at all) is unaffected by the
// toggle either way — only the within-day time window is.
function isAfterTeacherWindowStart(teacherId, day, startTime, availability, ignoreWindow = false) {
  if (ignoreWindow) return true;
  const window = getTeacherAvailabilityWindow(teacherId, day, availability);
  if (!window) return true; // dayOpen already gates this before it's called
  return toMins(startTime) >= toMins(window.start_time);
}

// Excludes 0, 1, or many ids from a schedule_entries query — used everywhere
// a candidate/availability check must ignore a subject's own row(s), e.g. a
// pool part's still-physically-present-but-pending-deletion source rows.
function excludeIdsFromQuery(query, excludeIds) {
  if (excludeIds.length === 1) return query.neq("id", excludeIds[0]);
  if (excludeIds.length > 1)  return query.not("id", "in", `(${excludeIds.join(",")})`);
  return query;
}

// Admin-configurable day end time (Manage-only — never touches the
// generator's own generation_end_time/generation_start_time window in
// lib/scheduling, though both are normally kept in sync via
// updateGenerationDayEndTime's own floor-raise). Absolute-value, not
// delta-based — the UI picks an exact value directly from a dropdown
// (see DraggableScheduleTable.jsx), same shape as Setup's
// setGenerationStartTime/setGenerationEndTime. Returns the resulting value
// so the client can update its own state, matching how every other
// mutation in this file works (no revalidatePath anywhere here — the
// client re-fetches or updates its own state after a successful call).
//
// Also re-fetches getTermScheduleDisplayBounds (now that it floors its own
// end on day_end_time — see that function's own comment) so the GRID's
// rendered height can update immediately too, without a full page reload.
// Recomputing client-side instead (e.g. max(old displayDayEndTime,
// newEndTime)) would be wrong on a LOWER: displayDayEndTime may already sit
// above newEndTime purely because of the OLD day_end_time floor, not real
// data, and a plain max() can only ever grow, never shrink back down to
// what the real data + new floor actually calls for.
export async function setDayEndTime(newEndTime, termId) {
  const result = await updateDayEndTime(newEndTime);
  if (!result.success) return result;
  await logManageEvent("manage_day_end_time_updated", { term_id: termId, new_time: newEndTime });
  const displayBounds = termId ? await getTermScheduleDisplayBounds(termId) : null;
  return {
    ...result,
    dayEndTime: newEndTime,
    displayDayStartTime: displayBounds?.dayStartTime,
    displayDayEndTime: displayBounds?.dayEndTime,
  };
}

// Plain re-fetch of the same bounds setDayEndTime above already returns as a
// side effect of its own write — needed standalone because displayDayStartTime/
// displayDayEndTime can also go stale from actions that don't touch
// day_end_time at all: any save (drop/pool-place/unschedule, all funneled
// through ManagePanel.jsx's autoSaveChange), a manual batch Save
// (handleSaveAll), or a schedule delete (handleScopedDelete) all change which
// schedule_entries exist for the term, which is exactly what
// getTermScheduleDisplayBounds reconstructs these bounds FROM. Without a
// refresh after those too, the client keeps using whatever bounds were true
// at page load while getEntryAvailabilityMap recomputes fresh on every drag
// — a real mismatch once entries actually differ, which silently shifts
// every row's color/tooltip to the wrong time (reported live: deleting a
// generated schedule and then dragging showed the color guide landing on
// the wrong hours, worse after a second drag once the entry set had changed
// again).
export async function getDisplayBounds(termId) {
  if (!termId) return { displayDayStartTime: undefined, displayDayEndTime: undefined };
  const displayBounds = await getTermScheduleDisplayBounds(termId);
  return {
    displayDayStartTime: displayBounds?.dayStartTime,
    displayDayEndTime: displayBounds?.dayEndTime,
  };
}

// Manage grid display toggle — global, no termId/recompute needed (unlike
// setDayEndTime, nothing else derives from this value). No revalidatePath,
// same as every other mutation in this file — the client updates its own
// state after a successful call.
export async function setGridHourlyView(value) {
  const result = await updateGridHourlyView(value);
  if (result.success) {
    await logManageEvent(value ? "manage_grid_hourly_view_enabled" : "manage_grid_hourly_view_disabled", {});
  }
  return result;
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
    .select("curriculum_version_id, year_level, semester, academic_terms(is_summer)")
    .eq("id", sectionId)
    .single();

  if (sErr || !section) return [];

  // Summer sections skip the curriculum join — their subjects are manually
  // picked per section (see SectionSubjectPicker.jsx / section_subject_offerings),
  // same branch the generation engine itself takes for these sections.
  if (section.academic_terms?.is_summer) {
    const { data, error } = await supabaseAdmin
      .from("section_subject_offerings")
      .select(
        `teacher_id,
         subjects:subject_id(id, subject_code, title, color_hex, subject_type, delivery_pattern, required_venue_subtype, lec_units, lab_units, credit_units),
         teachers:teacher_id(id, first_name, middle_name, last_name)`
      )
      .eq("section_id", sectionId);
    if (error) throw error;
    // The roster's own teacher pick is carried as _summerTeacherId/_summerTeacher
    // (prefixed — not a real subjects column) so Manage's unscheduled-pool
    // gap cards (ManagePanel.jsx's generationGapItems) can pre-fill the
    // teacher already decided in the picker instead of asking the admin to
    // re-claim one via "+ Claim Teacher" for something already settled.
    return (data ?? [])
      .filter((r) => r.subjects)
      .map((r) => ({ ...r.subjects, _summerTeacherId: r.teacher_id, _summerTeacher: r.teachers }))
      .sort((a, b) => a.subject_code.localeCompare(b.subject_code));
  }

  if (!section.curriculum_version_id) return [];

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

// Recolors one subject — reached from a block's own eye-icon menu
// (ViewSchedulePopover.jsx's "Change Subject Color"), not the Curriculum
// page's full updateSubject (curriculum/subjects/services/subjectService.js),
// which carries a whole form's worth of unrelated validation (prereqs,
// venue-type rules, curriculum-version checks) that doesn't apply to a
// plain color change. subjects.color_hex is a property of the subject
// itself, not of one block/section — this recolors it everywhere that
// subject appears, by design (see colorForSubject, ScheduleBlock.jsx).
export async function updateSubjectColor(subjectId, colorHex) {
  if (!subjectId) return { success: false, message: "Subject is required." };
  const normalized = String(colorHex ?? "").trim().toUpperCase();
  if (!/^#[0-9A-F]{6}$/.test(normalized)) {
    return { success: false, message: "Color must be a valid hex code like #3B82F6." };
  }

  const { data, error } = await supabaseAdmin
    .from("subjects")
    .update({ color_hex: normalized })
    .eq("id", subjectId)
    .select("subject_code")
    .single();

  if (error) {
    // Belt-and-suspenders — the regex above already rejects a malformed
    // hex before this ever reaches the DB, but mirrors the same
    // subjects_color_hex_chk mapping subjectService.js uses, in case the
    // DB constraint is ever stricter than this function's own check.
    if (error.code === "23514" && error.message?.includes("subjects_color_hex_chk")) {
      return { success: false, message: "Color must be a valid 6-digit hex value." };
    }
    return { success: false, message: error.message };
  }

  await logManageEvent("manage_subject_color_changed", {
    subject_id: subjectId,
    subject_code: data?.subject_code,
    color_hex: normalized,
  });

  return { success: true };
}

// Cross-section sibling of getSubjectsForSection above — instead of "what
// subjects does THIS section need," answers "which (section, subject) pairs
// is THIS teacher responsible for, across every section, that have no
// schedule_entries row yet at all." Powers the Teacher Schedule modal's own
// Unscheduled tray (ManagePanel.jsx), so the admin isn't stuck hunting
// section-by-section for everything blocking one teacher's own calendar.
//
// "Any row counts as scheduled" — the exact same rule gapSubjects already
// uses on the main page — so the two pools can never disagree about what
// still needs placing. That also means a partially-scheduled split subject
// (e.g. lecture placed, lab missing) reads as "done" here too, matching the
// main pool's own existing behavior rather than inventing stricter logic.
//
// Subject-type eligibility (POOL_ELIGIBLE_SUBJECT_TYPES) is intentionally
// left to the caller, same reasoning as leaving it off this function's own
// sibling — exactly one place decides what's poolable at all.
export async function getUnscheduledSubjectsForTeacherAcrossSections(teacherId, termId) {
  if (!teacherId || !termId) return [];

  const { data: term, error: termErr } = await supabaseAdmin
    .from("academic_terms")
    .select("is_summer")
    .eq("id", termId)
    .maybeSingle();
  if (termErr || !term) return [];

  const { data: assignments, error: asgErr } = await supabaseAdmin
    .from("teacher_subject_assignments")
    .select("subject_id")
    .eq("teacher_id", teacherId)
    .eq("term_id", termId);
  if (asgErr) throw asgErr;
  // No unique constraint on this table — dedupe defensively.
  const subjectIds = [...new Set((assignments ?? []).map((a) => a.subject_id))];
  if (subjectIds.length === 0) return [];

  const subjectCols = "id, subject_code, title, color_hex, subject_type, delivery_pattern, required_venue_subtype, lec_units, lab_units, credit_units";
  const candidates = []; // { sectionId, subject }

  if (term.is_summer) {
    // Summer offerings already carry their own per-section teacher pick —
    // more precise than teacher_subject_assignments alone, since a Summer
    // subject can be offered in several sections with different teachers.
    const { data, error } = await supabaseAdmin
      .from("section_subject_offerings")
      .select(`section_id, subjects:subject_id(${subjectCols})`)
      .in("subject_id", subjectIds)
      .eq("term_id", termId)
      .eq("teacher_id", teacherId);
    if (error) throw error;
    for (const row of data ?? []) {
      if (row.subjects) candidates.push({ sectionId: row.section_id, subject: row.subjects });
    }
  } else {
    const { data: subjects, error: subErr } = await supabaseAdmin
      .from("subjects")
      .select(`${subjectCols}, curriculum_version_id, year_level, semester`)
      .in("id", subjectIds);
    if (subErr) throw subErr;

    const { data: sections, error: secErr } = await supabaseAdmin
      .from("sections")
      .select("id, curriculum_version_id, year_level, semester")
      .eq("term_id", termId)
      .eq("is_active", true);
    if (secErr) throw secErr;

    for (const subject of subjects ?? []) {
      if (!subject.curriculum_version_id) continue;
      for (const section of (sections ?? [])) {
        if (
          section.curriculum_version_id === subject.curriculum_version_id &&
          section.year_level === subject.year_level &&
          section.semester === subject.semester
        ) {
          candidates.push({ sectionId: section.id, subject });
        }
      }
    }
  }
  if (candidates.length === 0) return [];

  const sectionIds = [...new Set(candidates.map((c) => c.sectionId))];
  const { data: existingEntries, error: entErr } = await supabaseAdmin
    .from("schedule_entries")
    .select("section_id, subject_id")
    .eq("term_id", termId)
    .in("section_id", sectionIds);
  if (entErr) throw entErr;
  const scheduledKeys = new Set((existingEntries ?? []).map((e) => `${e.section_id}:${e.subject_id}`));

  return candidates.filter((c) => !scheduledKeys.has(`${c.sectionId}:${c.subject.id}`));
}

// Smallest contiguous block a subject could ever need, used only as a cheap
// pre-screen for pool items (see getPoolCandidateTeachers below) — a lower
// bound, not exact per-pattern modeling. Replicating every pattern's precise
// minimum would mean reimplementing chunks of patternResolver.js's dispatch
// logic, which is out of scope for a signal whose whole point is "narrow the
// list," not "guarantee a fit" (the real check still runs at placement time).
function minSessionHoursForSubject(subject) {
  const type = String(subject?.subject_type ?? "").toLowerCase();
  if (type === "pe")  return 2;
  if (type === "ojt") return 3; // BSHM's smallest OJT block — a valid lower bound elsewhere too
  return 1.5; // smallest real session length used anywhere in the pattern system (a split lecture-only half)
}

// Every active teacher, for the Teacher Schedule modal's own "Switch
// Teacher" picker — system-wide, not scoped to this term's assignments or
// to any one subject (same scope the Reports > Teacher Schedules page's own
// teacher picker already uses), since this is just "let the admin look at a
// different teacher's calendar," not a claim/assignment flow.
export async function getActiveTeachersForSwitch() {
  const { data, error } = await supabaseAdmin
    .from("teachers")
    .select("id, first_name, middle_name, last_name, department_tags")
    .eq("is_active", true)
    .order("last_name", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// Teachers who can claim an unscheduled subject from the pool. Deliberately
// NOT gated by teacher_subject_assignments — unlike every other teacher
// picker in this app (including the placed-block substitute picker,
// getSubstituteTeachers below), Manage's pool lets an admin claim ANY active
// teacher in ANY department for an unscheduled subject, not just one
// formally assigned to teach it. This is scoped to the pool only, by
// explicit request — nothing else changes. Section quota still applies
// wherever an assignment row happens to exist (same max_sections
// convention as the Subject Assignments stepper — unset/absent means
// uncapped), it's just no longer a prerequisite for showing up at all.
// A pool item also has no day/time yet, so there's no exact slot to check
// eligibility against by default — each teacher gets a GENERAL pre-screen
// instead: whether they have at least one day this term with a real
// contiguous free block big enough for the subject's shortest possible
// session. The admin can still narrow this to an exact day/time of their
// own choosing (e.g. "who's free Monday 7-9am") via the picker's own
// client-side check against availabilityWindows/bookedEntries below —
// that's a UI-only refinement on top of this same data, not a second query.
export async function getPoolCandidateTeachers({ termId, subjectId }) {
  const [subjectRes, teachersRes, assignmentsRes, entriesRes] = await Promise.all([
    supabaseAdmin.from("subjects").select("id, subject_type").eq("id", subjectId).single(),
    supabaseAdmin
      .from("teachers")
      .select("id, first_name, middle_name, last_name, department_tags")
      .eq("is_active", true),
    supabaseAdmin
      .from("teacher_subject_assignments")
      .select("teacher_id, max_sections")
      .eq("term_id", termId)
      .eq("subject_id", subjectId),
    supabaseAdmin
      .from("schedule_entries")
      .select("teacher_id, section_id")
      .eq("term_id", termId)
      .eq("subject_id", subjectId)
      .not("teacher_id", "is", null),
  ]);
  if (subjectRes.error)     throw subjectRes.error;
  if (teachersRes.error)    throw teachersRes.error;
  if (assignmentsRes.error) throw assignmentsRes.error;
  if (entriesRes.error)     throw entriesRes.error;

  const minHours = minSessionHoursForSubject(subjectRes.data);

  const sectionSetByTeacher = new Map();
  for (const e of (entriesRes.data ?? [])) {
    if (!sectionSetByTeacher.has(e.teacher_id)) sectionSetByTeacher.set(e.teacher_id, new Set());
    sectionSetByTeacher.get(e.teacher_id).add(e.section_id);
  }
  const maxSectionsByTeacher = new Map();
  for (const a of (assignmentsRes.data ?? [])) {
    maxSectionsByTeacher.set(a.teacher_id, a.max_sections);
  }

  const candidates = (teachersRes.data ?? []).map(teacher => {
    const maxSections     = maxSectionsByTeacher.get(teacher.id) ?? null;
    const currentSections = sectionSetByTeacher.get(teacher.id)?.size ?? 0;
    return {
      teacherId:  teacher.id,
      teacher,
      atCapacity: maxSections != null && currentSections >= maxSections,
      // Officially assigned to teach THIS subject per Teacher Subject
      // Assignments (teacher_subject_assignments), not just department-
      // tagged — maxSectionsByTeacher is keyed exactly by teachers who have
      // such a row for this subject+term, so this is free, no extra query.
      isAssigned: maxSectionsByTeacher.has(teacher.id),
    };
  });

  if (candidates.length === 0) return [];
  const candidateIds = candidates.map(c => c.teacherId);

  const [availRes, bookedRes] = await Promise.all([
    supabaseAdmin
      .from("teacher_availability")
      .select("teacher_id, day_of_week, start_time, end_time, teacher_availability_breaks(start_time, end_time)")
      .eq("term_id", termId)
      .in("teacher_id", candidateIds),
    supabaseAdmin
      .from("schedule_entries")
      .select("teacher_id, day_of_week, start_time, end_time")
      .eq("term_id", termId)
      .in("teacher_id", candidateIds),
  ]);
  if (availRes.error)  throw availRes.error;
  if (bookedRes.error) throw bookedRes.error;

  const availByTeacher = new Map();
  for (const row of (availRes.data ?? [])) {
    const enriched = { ...row, breaks: row.teacher_availability_breaks ?? [] };
    if (!availByTeacher.has(row.teacher_id)) availByTeacher.set(row.teacher_id, []);
    availByTeacher.get(row.teacher_id).push(enriched);
  }
  const bookedByTeacher = new Map();
  for (const e of (bookedRes.data ?? [])) {
    if (!bookedByTeacher.has(e.teacher_id)) bookedByTeacher.set(e.teacher_id, []);
    bookedByTeacher.get(e.teacher_id).push(e);
  }

  return candidates.map(c => {
    const windows = availByTeacher.get(c.teacherId) ?? [];
    const booked  = bookedByTeacher.get(c.teacherId) ?? [];
    let hasOpenTime = false;

    for (const window of windows) {
      const dayBooked = booked.filter(e => Number(e.day_of_week) === Number(window.day_of_week));
      const occupied  = [...dayBooked, ...window.breaks];
      // toMins, not raw string comparison — window.start_time/end_time come
      // straight from a Postgres `time` column and round-trip as "HH:MM:SS",
      // while s.start/s.end are synthetic "HH:MM" (no seconds). Comparing
      // those as strings is wrong whenever a slot lines up exactly with the
      // window's own boundary ("07:00" >= "07:00:00" is false in JS, since a
      // string is always "less than" a longer string it's a prefix of),
      // which silently dropped that slot from the free list.
      const free = findFreeSlots(minHours, occupied).filter(
        s => toMins(s.start) >= toMins(window.start_time) && toMins(s.end) <= toMins(window.end_time)
      );
      if (free.length > 0) { hasOpenTime = true; break; }
    }

    return {
      teacherId:      c.teacherId,
      teacher:        c.teacher,
      departmentTags: c.teacher.department_tags ?? [],
      atCapacity:     c.atCapacity,
      isAssigned:     c.isAssigned,
      hasOpenTime,
      // Raw per-day windows/bookings, not just the single hasOpenTime
      // boolean above — lets the picker UI check "is this teacher free
      // Monday 7-9am" (or any other day/time the admin picks) instantly on
      // the client, with no extra round trip per change. Already fetched
      // above for the hasOpenTime scan, so this is free.
      availabilityWindows: windows.map(w => ({
        dayOfWeek: Number(w.day_of_week),
        startTime: w.start_time,
        endTime:   w.end_time,
        breaks:    w.breaks.map(b => ({ startTime: b.start_time, endTime: b.end_time })),
      })),
      bookedEntries: booked.map(e => ({
        dayOfWeek: Number(e.day_of_week),
        startTime: e.start_time,
        endTime:   e.end_time,
      })),
    };
  });
}

// Teachers qualified for a subject this term, each annotated with whether
// they're actually eligible for ONE specific day/time slot — reuses the
// generator's own eligibility cascade (qualification, availability/breaks,
// overlap) via checkTeacherEligibility instead of re-deriving any of those
// checks by hand. max_load is ignored, matching this project's system-wide
// default (see PATTERN_RESOLVER_OPTIONS.ignoreMaxLoad in
// lib/scheduling/engine.js). max_teaching_days is also ignored here, same as
// everywhere else in Manage — only the auto-generator enforces that cap.
export async function getSubstituteTeachers({
  termId, subjectId, sectionId, entryId, dayOfWeek, startTime, endTime,
}) {
  const [subjectRes, assignmentsRes] = await Promise.all([
    supabaseAdmin
      .from("subjects")
      .select("id, subject_type, credit_units")
      .eq("id", subjectId)
      .single(),
    supabaseAdmin
      .from("teacher_subject_assignments")
      .select("teacher_id, subject_id, term_id, teachers!teacher_id(id, first_name, middle_name, last_name, department_tags, max_teaching_days, max_load_units, is_active)")
      .eq("term_id", termId)
      .eq("subject_id", subjectId),
  ]);
  if (subjectRes.error)     throw subjectRes.error;
  if (assignmentsRes.error) throw assignmentsRes.error;

  const subject     = subjectRes.data;
  const assignments = assignmentsRes.data ?? [];
  const candidates  = assignments
    .filter(a => a.teachers?.is_active)
    .map(a => ({ teacherId: a.teacher_id, teacher: a.teachers }));

  if (candidates.length === 0) return [];

  const candidateIds = candidates.map(c => c.teacherId);
  const excludeIds   = entryId ? [entryId] : [];

  let entriesQuery = supabaseAdmin
    .from("schedule_entries")
    .select("teacher_id, day:day_of_week, start_time, end_time")
    .eq("term_id", termId)
    .in("teacher_id", candidateIds);
  entriesQuery = excludeIdsFromQuery(entriesQuery, excludeIds);

  const [availRes, entriesRes] = await Promise.all([
    supabaseAdmin
      .from("teacher_availability")
      .select("teacher_id, day_of_week, start_time, end_time, teacher_availability_breaks(start_time, end_time)")
      .eq("term_id", termId)
      .in("teacher_id", candidateIds),
    entriesQuery,
  ]);
  if (availRes.error)    throw availRes.error;
  if (entriesRes.error)  throw entriesRes.error;

  const availability    = (availRes.data ?? []).map(r => ({ ...r, breaks: r.teacher_availability_breaks ?? [] }));
  const existingEntries = entriesRes.data ?? [];

  return candidates.map(({ teacherId, teacher }) => {
    const { eligible, reason } = checkTeacherEligibility(
      teacher, subject, dayOfWeek, startTime, endTime, termId,
      assignments, availability, existingEntries,
      { ignoreMaxLoad: true, ignoreMaxDays: true, sectionId }, null
    );
    return {
      teacherId,
      firstName:      teacher.first_name,
      middleName:     teacher.middle_name,
      lastName:       teacher.last_name,
      departmentTags: teacher.department_tags ?? [],
      eligible,
      reason,
    };
  });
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

// Thin wrapper so every branch below (whole_term/program/single_section, each
// with its own early return) funnels through one logging point instead of
// repeating a writeAuditLog call at each return site.
export async function deleteSchedulesByScope(params) {
  const result = await deleteSchedulesByScopeInner(params);
  await logManageEvent("manage_schedules_deleted", {
    term_id: params.termId,
    scope: params.scope,
    program_id: params.programId ?? null,
    section_id: params.sectionId ?? null,
    deleted_entries: result.deleted_entries,
    deleted_conflicts: result.deleted_conflicts,
    affected_sections: result.affected_sections,
  });
  return result;
}

async function deleteSchedulesByScopeInner({ termId, scope, programId, sectionId }) {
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

  // Teacher availability check. Max teaching days is deliberately NOT
  // checked here — manual placement in Manage is allowed to exceed a
  // teacher's configured cap; only the auto-generator enforces that limit
  // (lib/scheduling/engine.js's runMaxTeachingDaysRescue tier and the
  // checkTeacherMaxDaysViolations ground-truth check), which this page does
  // not touch. The window's END bound is also ignored here — see
  // isAfterTeacherWindowStart's comment — only the START bound still
  // applies. Breaks ARE checked here (see the top-of-file comment on the
  // "Manage-only relaxation" for why this was brought back).
  if (teacherId) {
    const [{ data: teacherAvailData, error: availErr }, ignoreTeacherWindow] = await Promise.all([
      supabaseAdmin
        .from("teacher_availability")
        .select("teacher_id, day_of_week, start_time, end_time, teacher_availability_breaks(start_time, end_time)")
        .eq("teacher_id", teacherId)
        .eq("term_id", termId),
      getIgnoreTeacherWindow(),
    ]);
    if (availErr) throw availErr;

    const availSlots = (teacherAvailData ?? []).map(r => ({ ...r, breaks: r.teacher_availability_breaks ?? [] }));

    // Shared with the generation engine via lib/scheduling/restrictions.js
    // so this never drifts out of sync with what the auto-generator itself
    // enforces.
    if (availSlots.length > 0) {
      const dayOpen = isTeacherAvailableOnDay(teacherId, newDayOfWeek, availSlots);
      const withinWindow = dayOpen &&
        isAfterTeacherWindowStart(teacherId, newDayOfWeek, newStartTime, availSlots, ignoreTeacherWindow);
      const overlappingBreak = dayOpen && withinWindow
        ? getOverlappingTeacherBreak(teacherId, newDayOfWeek, newStartTime, newEndTime, availSlots)
        : null;

      if (!dayOpen || !withinWindow) {
        conflicts.push({
          type:        "teacher_unavailable",
          severity:    1,
          description: !dayOpen
            ? "Teacher has no availability set for this day"
            : "Class time is outside the teacher's available hours",
        });
      } else if (overlappingBreak) {
        conflicts.push({
          type:        "teacher_unavailable",
          severity:    1,
          description: "Teacher has a break scheduled during this time",
        });
      }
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

// Thin wrapper, same reasoning as deleteSchedulesByScope above — one audit
// entry per batch (not per move/not per DB statement inside the loop),
// summarized by type counts rather than resolved subject/section names, so
// logging adds no extra reads to this latency-sensitive drag-and-drop path.
export async function batchSaveEntryMoves(params) {
  const result = await batchSaveEntryMovesInner(params);
  const counts = { moved: 0, placed: 0, unscheduled: 0 };
  for (const move of params.moves ?? []) {
    const type = move.type ?? "move";
    if (type === "place") counts.placed += 1;
    else if (type === "unschedule") counts.unscheduled += (move.entryIds ?? []).length;
    else counts.moved += 1;
  }
  if (counts.moved + counts.placed + counts.unscheduled > 0) {
    await logManageEvent("manage_schedule_entries_saved", { term_id: params.termId, ...counts });
  }
  return result;
}

async function batchSaveEntryMovesInner({ termId, moves }) {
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
    if (move.venueId !== undefined)   upd.venue_id   = move.venueId;
    if (move.teacherId !== undefined) upd.teacher_id = move.teacherId;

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

// ── Unscheduled pool persistence ────────────────────────────────────────────
// A subject pulled out of the grid (handleDropToPool in ManagePanel.jsx)
// gets its old schedule_entries row deleted right away, but "this subject
// still needs a new session placed" used to live only in the browser's
// React state until it was placed back and saved — closing the tab,
// refreshing, or a dropped connection lost that fact completely, with no
// trace anywhere that the session ever existed. These two functions mirror
// the client's pooledSubjects array into this table instead, so that need
// survives independently of any one browser tab. poolItemId (already a
// crypto.randomUUID() generated client-side) IS this table's primary key —
// keeps upsert/delete keyed on the exact same id the client already uses,
// no separate mapping to maintain.

export async function getPoolItemsForTerm(termId) {
  const { data, error } = await supabaseAdmin
    .from("schedule_pool_items")
    .select(`
      id, section_id, subject_id, teacher_id, pattern, source_entry_ids, parts,
      subjects!subject_id(id, subject_code, title, subject_type, delivery_pattern, lec_units, lab_units, required_venue_subtype, color_hex),
      teachers!teacher_id(id, first_name, middle_name, last_name)
    `)
    .eq("term_id", termId);
  if (error) throw error;

  const rows      = data ?? [];
  const venueIds  = [...new Set(rows.flatMap(r => (r.parts ?? []).map(p => p.venueId).filter(Boolean)))];
  let venuesById  = new Map();
  if (venueIds.length > 0) {
    const { data: venues, error: vErr } = await supabaseAdmin
      .from("venues")
      .select("id, name, venue_type")
      .in("id", venueIds);
    if (vErr) throw vErr;
    venuesById = new Map((venues ?? []).map(v => [v.id, v]));
  }

  return rows.map(r => ({
    poolItemId:     r.id,
    subject:        r.subjects,
    sectionId:      r.section_id,
    teacherId:      r.teacher_id,
    teacher:        r.teachers,
    pattern:        r.pattern,
    sourceEntryIds: r.source_entry_ids ?? [],
    parts: (r.parts ?? []).map(p => ({
      ...p,
      venue: p.venueId ? (venuesById.get(p.venueId) ?? null) : null,
    })),
  }));
}

// Full replace for this term: upserts every item currently in pooledSubjects,
// then deletes any previously-saved row no longer present in that array —
// so a part re-placed and saved (removed from pooledSubjects client-side)
// is cleaned up here too, same as it always was in memory. Called from one
// debounced effect on every pooledSubjects change (see ManagePanel.jsx)
// instead of threaded into each individual pool-mutating handler, so none
// of that already-correct client logic had to change.
export async function savePoolItems({ termId, items }) {
  // Dedupe by id before building rows — a single upsert can't update the
  // same row twice in one statement (Postgres: "ON CONFLICT DO UPDATE
  // command cannot affect row a second time"), so two items sharing a
  // poolItemId would otherwise crash the whole save instead of just the
  // one redundant entry. Last occurrence wins, on the assumption it's the
  // most current state if a duplicate ever does slip through client-side.
  const deduped = new Map((items ?? []).map(item => [item.poolItemId, item]));
  const rows = [...deduped.values()].map(item => ({
    id:               item.poolItemId,
    term_id:          termId,
    section_id:       item.sectionId,
    subject_id:       item.subject?.id,
    teacher_id:       item.teacherId ?? null,
    pattern:          item.pattern,
    source_entry_ids: item.sourceEntryIds ?? [],
    parts: (item.parts ?? []).map(p => ({
      partId:          p.partId,
      sessionType:     p.sessionType,
      durationMinutes: p.durationMinutes,
      venueId:         p.venueId ?? null,
      placed:          !!p.placed,
    })),
    updated_at: new Date().toISOString(),
  }));
  const keepIds = new Set(rows.map(r => r.id));

  const { data: existing, error: existingErr } = await supabaseAdmin
    .from("schedule_pool_items")
    .select("id")
    .eq("term_id", termId);
  if (existingErr) throw existingErr;

  const idsToDelete = (existing ?? []).map(r => r.id).filter(id => !keepIds.has(id));

  if (rows.length > 0) {
    const { error: upsertErr } = await supabaseAdmin
      .from("schedule_pool_items")
      .upsert(rows, { onConflict: "id" });
    if (upsertErr) throw upsertErr;
  }
  if (idsToDelete.length > 0) {
    const { error: delErr } = await supabaseAdmin
      .from("schedule_pool_items")
      .delete()
      .in("id", idsToDelete);
    if (delErr) throw delErr;
  }

  return { saved: rows.length, deleted: idsToDelete.length };
}

// ── Pre-drag availability map ─────────────────────────────────────────────────
// Returns { slots, preciseFacts }.
// slots: { "day-startRow": { status, currentVenueFree } } for all 6 days ×
// however many 30-min rows currently fit between 07:00 and the admin-
// configurable day end time (see lib/schedulingHours.js) — no longer a
// fixed 126 (6 × 21) now that the grid can be extended past 17:30. Each
// entry reflects the FULL duration of whatever's actually being dragged.
// status: "available" | "venue-conflict" | "conflict-room" | "conflict-section" |
//         "conflict-teacher-roomok" | "conflict-teacher-unavail-roomok" |
//         "conflict-blocked" | "overflow"
// Teacher-side and room-side blocks are reported separately wherever
// possible (see the status cascade below) rather than collapsing into one
// generic conflict — "conflict-blocked" is reserved for when NEITHER the
// teacher nor a room works.
// preciseFacts: { "day-startRow": { teacherBlocked,
// sectionBusy } } — each computed against a fixed 30-minute window instead
// of the dragged duration, so these are the duration-independent ground
// truth for exactly that one row. Room availability is deliberately NOT
// included here — it's inherently about whether a room stays free for the
// whole dragged duration, not any single row, so there's no meaningful
// "is this one row's room available" fact independent of which candidate
// is being considered (see computeRowStatus's own comment for the full
// reasoning, and bgAvailMap in DraggableScheduleTable.jsx for how this
// gets used).
// (max teaching days is intentionally not checked here — see the note above
// the teacher-availability block below)
export async function getEntryAvailabilityMap({
  termId, entryId, excludeEntryIds, teacherId, venueId, sectionId,
  subjectType, sessionType, programCode, deliveryPattern, requiredVenueSubtype, durationMinutes,
}) {
  const durMins      = durationMinutes ?? 30;
  // Must match the CLIENT's own row numbering exactly, or every row key
  // this builds means a different time than what DraggableScheduleTable.jsx
  // thinks it means. The client's grid is always built from
  // getTermScheduleDisplayBounds (the term-wide reconstruction of real
  // schedule_entries — see that function's own comment), NOT the live
  // generation_start_time/day_end_time config, since Setup can be changed
  // without regenerating. This used to read getDayEndTime()/
  // getGenerationDayStartTime() instead — correct most of the time, but
  // silently wrong (shifted rows -> wrong colors on the wrong times)
  // whenever Setup had drifted from what was actually last generated.
  const [{ dayStartTime, dayEndTime }, ignoreTeacherWindow] = await Promise.all([
    getTermScheduleDisplayBounds(termId),
    getIgnoreTeacherWindow(),
  ]);
  const MAX_MINS   = toMins(dayEndTime);
  const lastRow    = GRID_ROW_START + getRowCount(dayEndTime, dayStartTime) - 1;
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

  const [competingRes, teacherAvailRes, allBookingsRes, venuesRes] = await Promise.all([
    competingQuery,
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

  // Teacher constraints. Max teaching days is deliberately not checked here
  // — see the matching note in computeConflictsForCandidate above.
  const availSlots = (teacherAvailRes.data ?? []).map(r => ({ ...r, breaks: r.teacher_availability_breaks ?? [] }));
  const hasAvail    = availSlots.length > 0;

  // The whole cascade — competing-entry checks, teacher availability, room
  // availability, and the status priority — lives in one place so it can be
  // run twice: once at whatever duration is actually being dragged (for
  // slots, below) and once at a fixed 30 minutes per row (for preciseFacts,
  // below). Without the second pass, a long block that merely TOUCHES a
  // short conflict somewhere in its span gets its WHOLE span's worth of
  // candidates flagged with that one conflict type, and the client then
  // paints that conflict color across the block's entire footprint — e.g. a
  // 30-min double-booking partway through a 3h candidate shows that single
  // reason for all 3 hours, not just the real overlapping half hour.
  // preciseFacts is the duration-independent
  // "what's actually true about exactly this 30-minute row" ground truth
  // the client uses to keep every conflict color pinned to its real window
  // (see bgAvailMap in DraggableScheduleTable.jsx).
  function computeRowStatus(day, startMins, windowDurMins) {
    const startTime = minsToTimeStr(startMins);
    const endMins   = startMins + windowDurMins;
    if (endMins > MAX_MINS) return { status: "overflow", currentVenueFree: false };
    const endTime = minsToTimeStr(endMins);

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

    // Teacher availability check — shared with the generation engine via
    // lib/scheduling/restrictions.js (see the matching check in
    // computeConflictsForCandidate above), so this can't drift out of sync
    // with what the auto-generator itself enforces. The window's END bound
    // is ignored in Manage (see isAfterTeacherWindowStart) — only the
    // START bound marks a slot unavailable here. A break overlap is treated
    // exactly like the window-start check: same teacherUnavail flag, same
    // "teacher not available" status/color/tooltip — this is also what
    // computeConflictsForCandidate blocks on at actual save time, so the
    // preview here can never show a warning the real drop wouldn't enforce.
    let teacherUnavail = false;
    if (teacherId && hasAvail && !teacherBusy) {
      const dayOpen = isTeacherAvailableOnDay(teacherId, day, availSlots);
      if (!dayOpen) {
        teacherUnavail = true; // teacher has no availability on this day
      } else if (!isAfterTeacherWindowStart(teacherId, day, startTime, availSlots, ignoreTeacherWindow)) {
        teacherUnavail = true;
      } else if (getOverlappingTeacherBreak(teacherId, day, startTime, endTime, availSlots)) {
        teacherUnavail = true;
      }
    }

    // Room availability, computed independently of teacher status (unlike
    // before, where a teacher-side block short-circuited before a room was
    // ever checked) — so the status cascade below can tell "teacher's
    // blocked but a room exists" apart from "room's unavailable but the
    // teacher's free" apart from "neither works", instead of collapsing
    // all three into one generic conflict. A pool part with no venue yet
    // (every claimed-but-unplaced part — see getDefaultPartsForSubject —
    // starts venueId: null, since day/time isn't known until the admin
    // picks a cell) never sets venueBusy above (that check is keyed to a
    // *specific* venueId), so it's handled by the venueId ? ... : ...
    // branch below — without this, the guide would show every slot as
    // green regardless of whether a room actually exists to auto-assign
    // at placement time — exactly the "I dropped on green but got TBA"
    // bug this guards against.
    const canSwitchRoom  = hasAlternateVenue(day, startTime, endTime);
    const roomAvailable  = isOjt || (venueId ? (!venueBusy || canSwitchRoom) : canSwitchRoom);
    const teacherBlocked = teacherBusy || teacherUnavail;

    // Priority order for this one candidate's single reported status,
    // final/settled version: section conflict is checked FIRST — it's the
    // one reason that has nothing to do with the teacher at all (the
    // section/students already have a different class then), so no teacher
    // swap ever fixes it, unlike every other status below. Then neither-
    // teacher-nor-room, then teacher-blocked-room-ok, then no-room-teacher-
    // free, then room-switch, with available last. checkDropConflicts/
    // checkNewEntryConflicts (the actual drop-time check, not this preview)
    // are untouched and still catch every real conflict regardless of this
    // ordering.
    let status;
    if (sectionBusy) {
      status = "conflict-section";
    } else if (teacherBlocked && !roomAvailable) {
      status = "conflict-blocked";
    } else if (teacherBlocked && roomAvailable) {
      status = teacherBusy ? "conflict-teacher-roomok" : "conflict-teacher-unavail-roomok";
    } else if (!roomAvailable) {
      status = "conflict-room";
    } else if (venueBusy && !isOjt) {
      status = "venue-conflict";
    } else {
      status = "available";
    }
    return { status, currentVenueFree: !venueBusy, teacherBlocked, sectionBusy };
  }

  const slots        = {};
  // Granular, duration-independent per-row facts — teacherBlocked/
  // sectionBusy are genuine point-in-time truths (checked against a fixed
  // 30-min window), unlike room availability, which is inherently about
  // whether a room stays free for the WHOLE length of whatever's being
  // dragged, not any single 30-min slice. There is no meaningful "is this
  // one row red/cyan" question for a room-driven conflict independent of
  // which candidate (which start position) is being considered, so only
  // the teacher/section side gets this precision — the client trusts each
  // candidate's own room conclusion, but only lets it paint a row where
  // that row's own teacher/section facts genuinely support it (see
  // bgAvailMap in DraggableScheduleTable.jsx).
  const preciseFacts = {};

  for (let day = 1; day <= 6; day++) {
    for (let startRow = GRID_ROW_START; startRow <= lastRow; startRow++) {
      const startMins = toMins(rowToTime(startRow, dayStartTime));
      const cellKey    = `${day}-${startRow}`;
      slots[cellKey] = computeRowStatus(day, startMins, durMins);

      const precise = computeRowStatus(day, startMins, 30);
      if (precise.status !== "overflow") {
        preciseFacts[cellKey] = {
          teacherBlocked: precise.teacherBlocked,
          sectionBusy:    precise.sectionBusy,
        };
      }
    }
  }

  return { slots, preciseFacts };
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
