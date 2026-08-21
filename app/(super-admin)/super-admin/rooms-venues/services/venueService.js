import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

// venue_program_restrictions is scoped per term — each semester keeps its own
// independent "Allowed Programs" configuration per venue. Fetched as a
// separate query (not a nested select) and merged in JS so venues with no
// restriction rows for THIS term still come back (as an unrestricted venue),
// rather than a PostgREST inner-join silently dropping them.
export async function getVenues(termId) {
  const [{ data: venues, error: venuesErr }, { data: restrictions, error: restrErr }] = await Promise.all([
    supabaseAdmin
      .from("venues")
      .select("id, name, venue_type, venue_subtype, capacity, is_active, created_at, lecture_fallback_enabled")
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
  const { error } = await supabaseAdmin.from("venues").delete().eq("id", id);
  if (error) throw error;
}

export async function toggleVenueActive(id, isActive) {
  const { error } = await supabaseAdmin
    .from("venues")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw error;
}
