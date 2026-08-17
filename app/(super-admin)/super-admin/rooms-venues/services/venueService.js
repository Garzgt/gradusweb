import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export async function getVenues() {
  const { data, error } = await supabaseAdmin
    .from("venues")
    .select(
      "id, name, venue_type, venue_subtype, capacity, is_active, created_at, lecture_fallback_enabled, venue_program_restrictions(program_id, is_allowed, restriction_type)"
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

export async function setVenueAllowedPrograms(venueId, programIds = [], restrictionType = "lecture") {
  const { error: delErr } = await supabaseAdmin
    .from("venue_program_restrictions")
    .delete()
    .eq("venue_id", venueId)
    .eq("restriction_type", restrictionType);
  if (delErr) throw delErr;

  if (programIds.length === 0) return;

  const rows = programIds.map((program_id) => ({
    venue_id: venueId,
    program_id,
    is_allowed: true,
    restriction_type: restrictionType,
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
