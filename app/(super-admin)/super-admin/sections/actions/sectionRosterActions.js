"use server";

import { revalidatePath } from "next/cache";
import {
  getSectionRoster,
  getActiveTeachersSimple,
  getAllSubjectsForPicker,
  getAssignedTeachersForTerm,
  saveSectionRoster,
  duplicateSectionRoster,
} from "../services/sectionRosterService";

export async function getSectionRosterAction(sectionId, programId, termId) {
  try {
    const [roster, teachers, subjects, assignedTeachers] = await Promise.all([
      getSectionRoster(sectionId),
      getActiveTeachersSimple(),
      getAllSubjectsForPicker(programId),
      getAssignedTeachersForTerm(termId),
    ]);
    return { success: true, roster, teachers, subjects, assignedTeachers };
  } catch (err) {
    console.error("[getSectionRoster]", err);
    return { success: false, message: err.message };
  }
}

export async function saveSectionRosterAction(sectionId, termId, items) {
  try {
    await saveSectionRoster(sectionId, termId, items);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[saveSectionRoster]", err);
    return { success: false, message: err.message };
  }
}

export async function duplicateSectionRosterAction(sourceSectionId, newSectionId, termId) {
  try {
    await duplicateSectionRoster(sourceSectionId, newSectionId, termId);
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[duplicateSectionRoster]", err);
    return { success: false, message: err.message };
  }
}
