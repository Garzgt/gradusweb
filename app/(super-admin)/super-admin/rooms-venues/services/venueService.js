import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";

export async function getVenues() {
  const { data, error } = await supabaseAdmin
    .from("venues")
    .select("id, name, venue_type, venue_subtype, capacity, is_active, created_at")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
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
