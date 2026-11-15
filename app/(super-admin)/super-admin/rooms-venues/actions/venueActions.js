"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
import {
  createVenue,
  updateVenue,
  deleteVenue,
  toggleVenueActive,
  setVenueAllowedPrograms,
  getVenueAvailabilityForSlot,
} from "../services/venueService";

async function logVenueEvent(event, metadata) {
  const session = await getSession();
  await writeAuditLog(event, { userId: session?.user?.id ?? null, metadata });
}

export async function createVenueAction(payload) {
  try {
    const { allowed_program_ids, allowed_pe_program_ids, term_id, ...venuePayload } = payload;
    const venue = await createVenue(venuePayload);
    await setVenueAllowedPrograms(venue.id, allowed_program_ids ?? [], "lecture", term_id);
    await setVenueAllowedPrograms(venue.id, allowed_pe_program_ids ?? [], "pe", term_id);
    await logVenueEvent("venue_created", {
      venue_id: venue.id,
      name: venue.name,
      venue_type: venue.venue_type,
    });
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to create venue." };
  }
}

export async function updateVenueAction(id, payload) {
  try {
    const { allowed_program_ids, allowed_pe_program_ids, term_id, ...venuePayload } = payload;
    const venue = await updateVenue(id, venuePayload);
    await setVenueAllowedPrograms(id, allowed_program_ids ?? [], "lecture", term_id);
    await setVenueAllowedPrograms(id, allowed_pe_program_ids ?? [], "pe", term_id);
    await logVenueEvent("venue_updated", {
      venue_id: id,
      name: venue.name,
      changes: venuePayload,
      allowed_program_count: allowed_program_ids?.length ?? 0,
      allowed_pe_program_count: allowed_pe_program_ids?.length ?? 0,
    });
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to update venue." };
  }
}

export async function deleteVenueAction(id) {
  try {
    const venue = await deleteVenue(id);
    await logVenueEvent("venue_deleted", { venue_id: id, name: venue?.name });
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to delete venue." };
  }
}

export async function toggleVenueActiveAction(id, isActive) {
  try {
    const venue = await toggleVenueActive(id, isActive);
    await logVenueEvent(isActive ? "venue_activated" : "venue_deactivated", {
      venue_id: id,
      name: venue?.name,
    });
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to update venue status." };
  }
}

// Pure read, no mutation — no revalidatePath needed, unlike every action above.
export async function getVenueAvailabilityForSlotAction({ termId, dayOfWeek, startTime, endTime }) {
  try {
    if (!termId) return { success: false, message: "No active term.", venues: [] };
    const venues = await getVenueAvailabilityForSlot({ termId, dayOfWeek, startTime, endTime });
    return { success: true, venues };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to check availability.", venues: [] };
  }
}
