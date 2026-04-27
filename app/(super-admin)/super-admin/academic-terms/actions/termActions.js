"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { getSession } from "../../../../../lib/auth/sessionGuard";
import {
  createTerm,
  updateTerm,
  activateTerm,
  lockTerm,
  unlockTerm,
  deleteTermCascade,
} from "../services/academicTermsService";

export async function createTermAction(payload) {
  try {
    await createTerm(payload);
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[createTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function updateTermAction({ id, ...payload }) {
  try {
    if (!id) throw new Error("Term id is required.");
    await updateTerm(id, payload);
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[updateTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function activateTermAction(id) {
  try {
    await activateTerm(id);
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[activateTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function lockTermAction(id) {
  try {
    await lockTerm(id);
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[lockTerm]", err);
    return { success: false, message: err.message };
  }
}

export async function unlockTermAction(id) {
  try {
    await unlockTerm(id);
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[unlockTerm]", err);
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

    await deleteTermCascade(id);
    revalidatePath("/super-admin/academic-terms");
    return { success: true };
  } catch (err) {
    console.error("[deleteTerm]", err);
    return { success: false, message: err.message };
  }
}
