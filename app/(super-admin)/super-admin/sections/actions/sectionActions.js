"use server";

import { revalidatePath } from "next/cache";
import {
  createSection,
  updateSection,
  deleteSection,
  toggleSectionActive,
} from "../services/sectionService";

export async function createSectionAction(payload) {
  try {
    await createSection(payload);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[createSection]", err);
    return { success: false, message: err.message };
  }
}

export async function updateSectionAction(id, payload) {
  try {
    await updateSection(id, payload);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[updateSection]", err);
    return { success: false, message: err.message };
  }
}

export async function deleteSectionAction(id) {
  try {
    await deleteSection(id);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[deleteSection]", err);
    return { success: false, message: err.message };
  }
}

export async function toggleSectionActiveAction(id, isActive) {
  try {
    await toggleSectionActive(id, isActive);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[toggleSectionActive]", err);
    return { success: false, message: err.message };
  }
}
