import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import {
  normalizeProgramCode,
  normalizeProgramName,
  sortProgramsByCatalog,
} from "../utils/programCatalog";

const CODE_FORMAT = /^[A-Z0-9]{2,10}$/;

function createValidationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function assertUuid(id) {
  const value = String(id ?? "").trim();
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(value)) {
    throw createValidationError("Invalid program id.");
  }

  return value;
}

function sanitizeCreatePayload(payload) {
  const code = normalizeProgramCode(payload?.code);
  const name = normalizeProgramName(payload?.name);

  if (!code) throw createValidationError("Program code is required.");
  if (!CODE_FORMAT.test(code))
    throw createValidationError("Program code must be 2–10 uppercase letters or digits.");
  if (!name) throw createValidationError("Program name is required.");

  const result = { code, name };
  if ("logo_url" in (payload ?? {})) result.logo_url = payload.logo_url ?? null;
  return result;
}

function sanitizeUpdatePayload(payload) {
  const name = normalizeProgramName(payload?.name);
  if (!name) throw createValidationError("Program name is required.");
  const result = { name };
  if ("logo_url" in (payload ?? {})) result.logo_url = payload.logo_url ?? null;
  return result;
}

export function formatProgramError(error, fallbackMessage) {
  if (!error) return fallbackMessage;

  if (error.statusCode) {
    return error.message || fallbackMessage;
  }

  if (error.code === "23505") {
    if (error.message?.includes("programs_code_key")) {
      return "Program code already exists.";
    }
    if (error.message?.includes("programs_name_key")) {
      return "Program name already exists.";
    }
  }

  if (error.code === "23503") {
    return "Program is in use and cannot be deleted.";
  }

  return error.message || fallbackMessage;
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name, logo_url, created_at, updated_at")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return sortProgramsByCatalog(data ?? []);
}

export async function createProgram(payload) {
  const sanitized = sanitizeCreatePayload(payload);

  const { data, error } = await supabaseAdmin
    .from("programs")
    .insert(sanitized)
    .select("id, code, name, logo_url, created_at, updated_at")
    .single();

  if (error) throw error;
  return data;
}

export async function updateProgram(id, payload) {
  const programId = assertUuid(id);
  const sanitized = sanitizeUpdatePayload(payload);

  const { data, error } = await supabaseAdmin
    .from("programs")
    .update(sanitized)
    .eq("id", programId)
    .select("id, code, name, logo_url, created_at, updated_at")
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProgram(id) {
  const programId = assertUuid(id);

  // Fetched up front since there is nothing left to read back once the
  // program row itself is deleted below.
  const { data: program, error: fetchErr } = await supabaseAdmin
    .from("programs")
    .select("code, name")
    .eq("id", programId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  const { error } = await supabaseAdmin
    .from("programs")
    .delete()
    .eq("id", programId);

  if (error) throw error;

  return program;
}


