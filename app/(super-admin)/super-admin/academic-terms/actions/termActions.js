"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import { writeAuditLog } from "../../../../../lib/auditLog";
import {
  createTerm,
  updateTerm,
  activateTerm,
  lockTerm,
  unlockTerm,
  deleteTermCascade,
  carryOverTermData,
} from "../services/academicTermsService";

// Translates the raw Postgres duplicate-key error into a plain sentence —
// same reasoning as sectionActions.js's friendlySectionErrorMessage, so an
// admin sees "a term like this already exists" instead of a constraint name.
function friendlyTermErrorMessage(err, payload) {
  if (err?.code === "23505" && String(err.message || "").includes("academic_terms_school_year")) {
    const termKind = payload?.is_summer ? "Summer term" : "term";
    return `A ${termKind} for ${payload?.school_year ?? "that school year"} already exists.`;
  }
  return err.message;
}

export async function createTermAction(payload) {
  try {
    const session = await getSession();
    const term = await createTerm(payload);
    await writeAuditLog("academic_term_created", {
      userId: session?.user?.id ?? null,
      metadata: { term_id: term.id, school_year: term.school_year, semester: term.semester, is_summer: term.is_summer },
    });
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[createTerm]", err);
    return { success: false, message: friendlyTermErrorMessage(err, payload) };
  }
}

export async function updateTermAction({ id, ...payload }) {
  try {
    if (!id) throw new Error("Term id is required.");
    const session = await getSession();
    const term = await updateTerm(id, payload);
    await writeAuditLog("academic_term_updated", {
      userId: session?.user?.id ?? null,
      metadata: { term_id: id, school_year: term.school_year, semester: term.semester, is_summer: term.is_summer, changes: payload },
    });
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[updateTerm]", err);
    return { success: false, message: friendlyTermErrorMessage(err, payload) };
  }
}

export async function activateTermAction(id) {
  try {
    const session = await getSession();
    const term = await activateTerm(id);
    await writeAuditLog("academic_term_activated", {
      userId: session?.user?.id ?? null,
      metadata: { term_id: id, school_year: term?.school_year, semester: term?.semester, is_summer: term?.is_summer },
    });
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[activateTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function lockTermAction(id) {
  try {
    const session = await getSession();
    const term = await lockTerm(id);
    await writeAuditLog("academic_term_locked", {
      userId: session?.user?.id ?? null,
      metadata: { term_id: id, school_year: term?.school_year, semester: term?.semester, is_summer: term?.is_summer },
    });
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[lockTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function unlockTermAction(id) {
  try {
    const session = await getSession();
    const term = await unlockTerm(id);
    await writeAuditLog("academic_term_unlocked", {
      userId: session?.user?.id ?? null,
      metadata: { term_id: id, school_year: term?.school_year, semester: term?.semester, is_summer: term?.is_summer },
    });
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[unlockTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function carryOverTermAction({ sourceTermId, targetTermId, availability, assignments }) {
  try {
    if (!sourceTermId || !targetTermId) throw new Error("Source and target terms are required.");
    if (!availability && !assignments) throw new Error("Select at least one data type to carry over.");
    const session = await getSession();
    const results = await carryOverTermData(sourceTermId, targetTermId, { availability, assignments });
    await writeAuditLog("academic_term_carried_over", {
      userId: session?.user?.id ?? null,
      metadata: {
        source_term_id: sourceTermId,
        target_term_id: targetTermId,
        availability_copied: results.availability,
        assignments_copied: results.assignments,
      },
    });
    revalidatePath("/super-admin/academic-terms");
    return { success: true, results };
  } catch (err) {
    console.error("[carryOverTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function deleteTermAction({ id, password }) {
  try {
    // Verify the super admin's password before deleting
    const session = await getSession();
    if (!session) return { success: false, message: "Not authenticated." };

    const verifyClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const { error: authError } = await verifyClient.auth.signInWithPassword({
      email: session.user.email,
      password,
    });

    if (authError) return { success: false, message: "Incorrect password." };

    const term = await deleteTermCascade(id);
    await writeAuditLog("academic_term_deleted", {
      userId: session.user.id,
      metadata: { term_id: id, school_year: term?.school_year, semester: term?.semester, is_summer: term?.is_summer },
    });
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[deleteTerm]", err);
    return { success: false, message: err.message };
  }
}
