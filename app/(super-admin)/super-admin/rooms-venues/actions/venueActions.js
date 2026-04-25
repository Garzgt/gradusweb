"use server";

import { revalidatePath } from "next/cache";
import {
  createVenue,
  updateVenue,
  deleteVenue,
  toggleVenueActive,
} from "../services/venueService";

export async function createVenueAction(payload) {
  try {
    await createVenue(payload);
    revalidatePath("/super-admin/rooms-venues");
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message ?? "Failed to create venue." };
  }
}

export async function updateVenueAction(id, payload) {
  try {
    await updateVenue(id, payload);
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
