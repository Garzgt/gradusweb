"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
import {
  createSection,
  updateSection,
  deleteSection,
  toggleSectionActive,
} from "../services/sectionService";
import { getWeeklyClassDayCapForProgramYear } from "../../scheduling/setup/services/weeklyClassDaysService";

const VALID_YEAR_LEVELS = new Set([1, 2, 3, 4]);
const VALID_SEMESTERS = new Set([1, 2]);

const VALID_DAYS = new Set([1, 2, 3, 4, 5, 6]);

async function validateSectionPayload(payload) {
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
    const blockedCount = new Set(blockedDays.map(Number)).size;
    if (blockedCount >= 6) {
      throw new Error("At least one class day must remain unblocked.");
    }

    // Hard cross-check against this program+year's Weekly Class Days target
    // (Setup > Generation Configuration). Blocking more than 6 - target days
    // makes that target mathematically unreachable for this section — the
    // generator doesn't error on that today, it just silently falls back to
    // min(target, 6 - blockedDays) (see restrictions.js/engine.js's own
    // getSectionMaxClassDaysPerWeek / getEffectiveSectionDayCap), which
    // surfaces later as an unexplained unscheduled subject. This check is
    // the actual fix: refuse the save instead of letting a config that can
    // never hit its own target get created. A missing rule (no row for this
    // program+year) means no restriction, same as the rest of the app.
    const weeklyDaysCap = await getWeeklyClassDayCapForProgramYear(
      payload.term_id, payload.program_id, yearLevel
    );
    if (weeklyDaysCap != null) {
      const maxBlockable = 6 - weeklyDaysCap;
      if (blockedCount > maxBlockable) {
        throw new Error(
          `This program and year is set for ${weeklyDaysCap} weekly class day${weeklyDaysCap === 1 ? "" : "s"} — you can block at most ${maxBlockable} day${maxBlockable === 1 ? "" : "s"}.`
        );
      }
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
    await validateSectionPayload(payload);
    const created = await createSection(payload);
    const session = await getSession();
    await writeAuditLog("section_created", {
      userId: session?.user?.id ?? null,
      metadata: { section_id: created.id, section_code: created.section_code },
    });
    revalidatePath("/super-admin/sections");
    return { success: true, section: created };
  } catch (err) {
    console.error("[createSection]", err);
    return { success: false, message: friendlySectionErrorMessage(err, payload) };
  }
}

export async function updateSectionAction(id, payload) {
  try {
    await validateSectionPayload(payload);
    const updated = await updateSection(id, payload);
    const session = await getSession();
    await writeAuditLog("section_updated", {
      userId: session?.user?.id ?? null,
      metadata: { section_id: id, section_code: updated.section_code },
    });
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[updateSection]", err);
    return { success: false, message: friendlySectionErrorMessage(err, payload) };
  }
}

export async function deleteSectionAction(id) {
  try {
    const section = await deleteSection(id);
    const session = await getSession();
    await writeAuditLog("section_deleted", {
      userId: session?.user?.id ?? null,
      metadata: { section_id: id, section_code: section?.section_code },
    });
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[deleteSection]", err);
    return { success: false, message: err.message };
  }
}

export async function toggleSectionActiveAction(id, isActive) {
  try {
    const section = await toggleSectionActive(id, isActive);
    const session = await getSession();
    await writeAuditLog(isActive ? "section_activated" : "section_deactivated", {
      userId: session?.user?.id ?? null,
      metadata: { section_id: id, section_code: section?.section_code },
    });
    revalidatePath("/super-admin/sections");
    return { success: true };
  } catch (err) {
    console.error("[toggleSectionActive]", err);
    return { success: false, message: err.message };
  }
}
