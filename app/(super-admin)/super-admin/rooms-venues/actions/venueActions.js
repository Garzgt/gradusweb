"use server";

import { revalidatePath } from "next/cache";
import {
  createVenue,
  updateVenue,
  deleteVenue,
  toggleVenueActive,
  setVenueAllowedPrograms,
  getVenueAvailabilityForSlot,
} from "../services/venueService";

export async function createVenueAction(payload) {
  try {
    const { allowed_program_ids, allowed_pe_program_ids, term_id, ...venuePayload } = payload;
    const venue = await createVenue(venuePayload);
    await setVenueAllowedPrograms(venue.id, allowed_program_ids ?? [], "lecture", term_id);
    await setVenueAllowedPrograms(venue.id, allowed_pe_program_ids ?? [], "pe", term_id);
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to create venue." };
  }
}

export async function updateVenueAction(id, payload) {
  try {
    const { allowed_program_ids, allowed_pe_program_ids, term_id, ...venuePayload } = payload;
    await updateVenue(id, venuePayload);
    await setVenueAllowedPrograms(id, allowed_program_ids ?? [], "lecture", term_id);
    await setVenueAllowedPrograms(id, allowed_pe_program_ids ?? [], "pe", term_id);
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to update venue." };
  }
}

export async function deleteVenueAction(id) {
  try {
    await deleteVenue(id);
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to delete venue." };
  }
}

export async function toggleVenueActiveAction(id, isActive) {
  try {
    await toggleVenueActive(id, isActive);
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
