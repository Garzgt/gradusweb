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

const VALID_DAYS = new Set([1, 2, 3, 4, 5, 6]);

function validateSectionPayload(payload) {
  const yearLevel = Number(payload?.year_level);
  const semester = Number(payload?.semester);

  if (!VALID_YEAR_LEVELS.has(yearLevel)) {
    throw new Error("Year level must be between 1 and 4.");
  }

  if (!VALID_SEMESTERS.has(semester)) {
    throw new Error("Semester must be 1 or 2.");
  }

  const blockedDays = payload?.blocked_days;
  if (blockedDays !== undefined) {
    if (!Array.isArray(blockedDays) || blockedDays.some((d) => !VALID_DAYS.has(Number(d)))) {
      throw new Error("Blocked days must be integers between 1 (Monday) and 6 (Saturday).");
    }
    if (new Set(blockedDays.map(Number)).size >= 6) {
      throw new Error("At least one class day must remain unblocked.");
    }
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
    const created = await createSection(payload);
    revalidatePath("/super-admin/sections");
    return { success: true, section: created };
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
