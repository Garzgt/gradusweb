import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import {
  isSupportedProgramCode,
  normalizeProgramCode,
  normalizeProgramName,
  sortProgramsByCatalog,
} from "../utils/programCatalog";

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
  if (!isSupportedProgramCode(code)) {
    throw createValidationError("Unsupported program code.");
  }
  if (!name) throw createValidationError("Program name is required.");

  return { code, name };
}

function sanitizeUpdatePayload(payload) {
  const name = normalizeProgramName(payload?.name);
  if (!name) throw createValidationError("Program name is required.");
  return { name };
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

  if (error.code === "23514") {
    return "Program code must be one of BSIT, BSBA, BEED, or BSHM.";
  }

  return error.message || fallbackMessage;
}

export async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name, created_at, updated_at")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return sortProgramsByCatalog(data ?? []);
}

export async function createProgram(payload) {
  const sanitized = sanitizeCreatePayload(payload);

  const { data, error } = await supabaseAdmin
    .from("programs")
    .insert(sanitized)
    .select("id, code, name, created_at, updated_at")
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
    .select("id, code, name, created_at, updated_at")
    .single();

  if (error) throw error;
  return data;
}

export async function deleteProgram(id) {
  const programId = assertUuid(id);

  const { error } = await supabaseAdmin
    .from("programs")
    .delete()
    .eq("id", programId);

  if (error) throw error;
}


