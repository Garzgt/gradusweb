"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
import { supabaseAdmin } from "../../../../../lib/supabaseAdmin";
import {
  getSectionRoster,
  getActiveTeachersSimple,
  getAllSubjectsForPicker,
  getAssignedTeachersForTerm,
  saveSectionRoster,
  duplicateSectionRoster,
} from "../services/sectionRosterService";

async function getSectionCode(sectionId) {
  const { data } = await supabaseAdmin.from("sections").select("section_code").eq("id", sectionId).maybeSingle();
  return data?.section_code ?? null;
}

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
    const [session, sectionCode] = await Promise.all([getSession(), getSectionCode(sectionId)]);
    await writeAuditLog("section_roster_saved", {
      userId: session?.user?.id ?? null,
      metadata: { section_id: sectionId, section_code: sectionCode, subject_count: items?.length ?? 0 },
    });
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
    const [session, sourceSectionCode, newSectionCode] = await Promise.all([
      getSession(),
      getSectionCode(sourceSectionId),
      getSectionCode(newSectionId),
    ]);
    await writeAuditLog("section_roster_duplicated", {
      userId: session?.user?.id ?? null,
      metadata: {
        source_section_id: sourceSectionId,
        source_section_code: sourceSectionCode,
        new_section_id: newSectionId,
        new_section_code: newSectionCode,
      },
    });
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[duplicateSectionRoster]", err);
    return { success: false, message: err.message };
  }
}
