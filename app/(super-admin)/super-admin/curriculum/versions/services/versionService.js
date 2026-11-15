import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";

function createValidationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function assertUuid(value, fieldName) {
  const normalized = String(value ?? "").trim();
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(normalized)) {
    throw createValidationError(`Invalid ${fieldName}.`);
  }

  return normalized;
}

function sanitizeVersionPayload(payload) {
  const programId = assertUuid(payload?.program_id, "program id");
  const name = String(payload?.name ?? "").trim().replace(/\s+/g, " ");

  if (!name) {
    throw createValidationError("Version name is required.");
  }

  const hasEffectiveTerm =
    payload?.effective_from_term_id !== null &&
    payload?.effective_from_term_id !== undefined &&
    String(payload.effective_from_term_id).trim() !== "";

  return {
    program_id: programId,
    name,
    effective_from_term_id: hasEffectiveTerm
      ? assertUuid(payload.effective_from_term_id, "effective term id")
      : null,
    is_active: payload?.is_active !== false,
  };
}

function mapById(rows) {
  const map = new Map();
  for (const row of rows ?? []) {
    map.set(row.id, row);
  }
  return map;
}

function sortPrograms(programs) {
  return [...(programs ?? [])].sort((a, b) => {
    const codeA = String(a?.code ?? "");
    const codeB = String(b?.code ?? "");
    return codeA.localeCompare(codeB);
  });
}

function sortTerms(terms) {
  return [...(terms ?? [])].sort((a, b) => {
    const dateA = new Date(a?.created_at ?? 0).getTime();
    const dateB = new Date(b?.created_at ?? 0).getTime();
    return dateB - dateA;
  });
}

function sortVersions(versions) {
  return [...(versions ?? [])].sort((a, b) => {
    const codeA = String(a?.program?.code ?? "");
    const codeB = String(b?.program?.code ?? "");

    if (codeA !== codeB) {
      return codeA.localeCompare(codeB);
    }

    const nameA = String(a?.name ?? "");
    const nameB = String(b?.name ?? "");
    return nameA.localeCompare(nameB);
  });
}

function enrichVersions(versions, programs, terms) {
  const programsById = mapById(programs);
  const termsById = mapById(terms);

  return sortVersions(
    (versions ?? []).map((version) => ({
      ...version,
      program: programsById.get(version.program_id) ?? null,
      effective_term: version.effective_from_term_id
        ? termsById.get(version.effective_from_term_id) ?? null
        : null,
    }))
  );
}

export function formatVersionError(error, fallbackMessage) {
  if (!error) return fallbackMessage;

  if (error.statusCode) {
    return error.message || fallbackMessage;
  }

  if (error.code === "23505") {
    return "Version name already exists for this department.";
  }

  if (error.code === "23503") {
    return "This version is already referenced and cannot be deleted.";
  }

  return error.message || fallbackMessage;
}

export async function getCurriculumVersionsPageData() {
  const [versionsResult, programsResult, termsResult] = await Promise.all([
    supabaseAdmin
      .from("curriculum_versions")
      .select(
        "id, program_id, name, effective_from_term_id, is_active, created_at, updated_at"
      ),
    supabaseAdmin
      .from("programs")
      .select("id, code, name, logo_url, created_at, updated_at"),
    supabaseAdmin
      .from("academic_terms")
      .select("id, school_year, semester, is_summer, is_active, created_at, updated_at"),
  ]);

  if (versionsResult.error) throw versionsResult.error;
  if (programsResult.error) throw programsResult.error;
  if (termsResult.error) throw termsResult.error;

  const programs = sortPrograms(programsResult.data ?? []);
  const terms = sortTerms(termsResult.data ?? []);
  const versions = enrichVersions(versionsResult.data ?? [], programs, terms);

  return {
    versions,
    programs,
    terms,
  };
}

export async function createVersion(payload) {
  const sanitized = sanitizeVersionPayload(payload);

  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .insert(sanitized)
    .select("id, program_id, name, effective_from_term_id, is_active, created_at, updated_at")
    .single();

  if (error) throw error;
  return data;
}

export async function updateVersion(id, payload) {
  const versionId = assertUuid(id, "version id");
  const sanitized = sanitizeVersionPayload(payload);

  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .update(sanitized)
    .eq("id", versionId)
    .select("id, program_id, name, effective_from_term_id, is_active, created_at, updated_at")
    .single();

  if (error) throw error;
  return data;
}

export async function setVersionActiveStatus(id, isActive) {
  const versionId = assertUuid(id, "version id");

  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .update({ is_active: Boolean(isActive) })
    .eq("id", versionId)
    .select("id, program_id, name, effective_from_term_id, is_active, created_at, updated_at")
    .single();

  if (error) throw error;
  return data;
}

export async function deleteVersion(id) {
  const versionId = assertUuid(id, "version id");

  // Fetched up front since there is nothing left to read back once the
  // version row itself is deleted below.
  const { data: version, error: fetchErr } = await supabaseAdmin
    .from("curriculum_versions")
    .select("name, program_id")
    .eq("id", versionId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  const { error } = await supabaseAdmin
    .from("curriculum_versions")
    .delete()
    .eq("id", versionId);

  if (error) throw error;

  return version;
}

