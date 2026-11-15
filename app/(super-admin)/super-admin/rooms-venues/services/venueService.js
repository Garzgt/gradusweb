import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import { isTimeOverlap } from "../../../../../lib/scheduling/timeSlotUtils";

// venue_program_restrictions is scoped per term — each semester keeps its own
// independent "Allowed Programs" configuration per venue. Fetched as a
// separate query (not a nested select) and merged in JS so venues with no
// restriction rows for THIS term still come back (as an unrestricted venue),
// rather than a PostgREST inner-join silently dropping them.
export async function getVenues(termId) {
  const [{ data: venues, error: venuesErr }, { data: restrictions, error: restrErr }] = await Promise.all([
    supabaseAdmin
      .from("venues")
      .select("id, name, venue_type, venue_subtype, is_active, created_at, lecture_fallback_enabled")
      .order("created_at", { ascending: false }),
    termId
      ? supabaseAdmin
          .from("venue_program_restrictions")
          .select("venue_id, program_id, is_allowed, restriction_type")
          .eq("term_id", termId)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (venuesErr) throw venuesErr;
  if (restrErr) throw restrErr;

  const restrictionsByVenue = new Map();
  for (const r of restrictions ?? []) {
    if (!restrictionsByVenue.has(r.venue_id)) restrictionsByVenue.set(r.venue_id, []);
    restrictionsByVenue.get(r.venue_id).push({
      program_id: r.program_id,
      is_allowed: r.is_allowed,
      restriction_type: r.restriction_type,
    });
  }

  return (venues ?? []).map((v) => ({
    ...v,
    venue_program_restrictions: restrictionsByVenue.get(v.id) ?? [],
  }));
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name")
    .order("code");
  if (error) throw error;
  return data ?? [];
}

export async function setVenueAllowedPrograms(venueId, programIds = [], restrictionType = "lecture", termId) {
  if (!termId) throw new Error("No active term — cannot save Allowed Programs without knowing which term they apply to.");

  const { error: delErr } = await supabaseAdmin
    .from("venue_program_restrictions")
    .delete()
    .eq("venue_id", venueId)
    .eq("restriction_type", restrictionType)
    .eq("term_id", termId);
  if (delErr) throw delErr;

  if (programIds.length === 0) return;

  const rows = programIds.map((program_id) => ({
    venue_id: venueId,
    program_id,
    is_allowed: true,
    restriction_type: restrictionType,
    term_id: termId,
  }));
  const { error: insErr } = await supabaseAdmin.from("venue_program_restrictions").insert(rows);
  if (insErr) throw insErr;
}

export async function createVenue(payload) {
  const { data, error } = await supabaseAdmin
    .from("venues")
    .insert([payload])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateVenue(id, payload) {
  const { data, error } = await supabaseAdmin
    .from("venues")
    .update({ ...payload, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteVenue(id) {
  // Fetched up front since there is nothing left to read back once the
  // venue row itself is deleted below.
  const { data: venue, error: fetchErr } = await supabaseAdmin
    .from("venues")
    .select("name")
    .eq("id", id)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  const { error } = await supabaseAdmin.from("venues").delete().eq("id", id);
  if (error) throw error;

  return venue;
}

export async function toggleVenueActive(id, isActive) {
  const { data, error } = await supabaseAdmin
    .from("venues")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("name")
    .single();
  if (error) throw error;
  return data;
}

function formatTeacherName(t) {
  if (!t) return "Unassigned";
  return [t.first_name, t.middle_name, t.last_name].filter(Boolean).join(" ");
}

// "Find Room Availability" — every active venue, tagged with whether it's
// free for the given day+time window this term, and (if not) exactly what's
// occupying it. Deliberately NOT subject/program-eligibility filtered like
// Manage's own getAvailableVenues (manageActions.js) — this answers "is this
// room physically free," a broader question than "is this room usable for
// subject X," useful for ad-hoc requests unrelated to any one subject.
// Off-campus venues are excluded entirely — this feature is for checking
// physical, on-campus rooms, not external sites.
export async function getVenueAvailabilityForSlot({ termId, dayOfWeek, startTime, endTime }) {
  if (!termId) return [];

  const [{ data: venues, error: venuesErr }, { data: entries, error: entriesErr }] = await Promise.all([
    supabaseAdmin
      .from("venues")
      .select("id, name, venue_type, venue_subtype")
      .eq("is_active", true)
      .neq("venue_type", "off_campus")
      .order("name"),
    supabaseAdmin
      .from("schedule_entries")
      .select(`
        venue_id, start_time, end_time,
        subjects!subject_id(subject_code, title, color_hex),
        sections!section_id(section_code, programs(code)),
        teachers!teacher_id(first_name, middle_name, last_name)
      `)
      .eq("term_id", termId)
      .eq("day_of_week", dayOfWeek),
  ]);
  if (venuesErr) throw venuesErr;
  if (entriesErr) throw entriesErr;

  const conflictsByVenue = new Map();
  for (const e of entries ?? []) {
    if (!e.venue_id || !isTimeOverlap(startTime, endTime, e.start_time, e.end_time)) continue;
    const list = conflictsByVenue.get(e.venue_id) ?? [];
    list.push({
      subjectCode: e.subjects?.subject_code ?? "—",
      subjectTitle: e.subjects?.title ?? "",
      colorHex: e.subjects?.color_hex ?? null,
      sectionCode: e.sections?.section_code ?? "—",
      programCode: e.sections?.programs?.code ?? "",
      teacherName: formatTeacherName(e.teachers),
      startTime: e.start_time,
      endTime: e.end_time,
    });
    conflictsByVenue.set(e.venue_id, list);
  }
  for (const list of conflictsByVenue.values()) list.sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (venues ?? []).map((v) => {
    const conflicts = conflictsByVenue.get(v.id) ?? [];
    return {
      id: v.id,
      name: v.name,
      venue_type: v.venue_type,
      venue_subtype: v.venue_subtype,
      isAvailable: conflicts.length === 0,
      conflicts,
    };
  });
}
