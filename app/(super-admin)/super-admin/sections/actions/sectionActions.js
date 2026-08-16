"use server";

import { revalidatePath } from "next/cache";
import {
  createSection,
  updateSection,
  deleteSection,
  toggleSectionActive,
} from "../services/sectionService";

const VALID_YEAR_LEVELS = new Set([1, 2, 3, 4]);
const VALID_SEMESTERS = new Set([1, 2]);

function validateSectionPayload(payload) {
  const yearLevel = Number(payload?.year_level);
  const semester = Number(payload?.semester);

  if (!VALID_YEAR_LEVELS.has(yearLevel)) {
    throw new Error("Year level must be between 1 and 4.");
  }

  if (!VALID_SEMESTERS.has(semester)) {
    throw new Error("Semester must be 1 or 2.");
  }
}

function friendlySectionErrorMessage(err, payload) {
  if (err?.code === "23505" && String(err.message || "").includes("sections_term_id_section_code_key")) {
    return `Section code "${payload?.section_code}" already exists for this term. Please choose a different code.`;
  }
  return err.message;
}

export async function createSectionAction(payload) {
  try {
    validateSectionPayload(payload);
    await createSection(payload);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[createSection]", err);
    return { success: false, message: friendlySectionErrorMessage(err, payload) };
  }
}

export async function updateSectionAction(id, payload) {
  try {
    validateSectionPayload(payload);
    await updateSection(id, payload);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[updateSection]", err);
    return { success: false, message: friendlySectionErrorMessage(err, payload) };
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
