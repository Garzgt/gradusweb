import { supabaseAdmin } from "../../../../../../lib/supabaseAdmin";
import {
  ACTIVE_FILTER_OPTIONS,
  DELIVERY_PATTERN_OPTIONS,
  SEMESTER_OPTIONS,
  SUBJECT_PAGE_SIZE_OPTIONS,
  SUBJECT_TYPE_OPTIONS,
  VENUE_TYPE_OPTIONS,
  YEAR_LEVEL_OPTIONS,
  applySubjectTypePreset,
  fromBooleanActiveFilter,
  getDeliveryPatternOptionsForSubjectType,
  getPageRangeMeta,
  getVenueSubtypeOptionsForType,
  normalizeHexColor,
  normalizeSubjectCode,
  normalizeSubjectTitle,
  normalizeVenueSubtype,
  sanitizeSearchText,
  toBooleanActiveFilter,
} from "../utils/subjectUtils";

const SUBJECT_TYPE_VALUES = new Set(SUBJECT_TYPE_OPTIONS.map((item) => item.value));
const DELIVERY_PATTERN_VALUES = new Set(DELIVERY_PATTERN_OPTIONS.map((item) => item.value));
const VENUE_TYPE_VALUES = new Set(VENUE_TYPE_OPTIONS.map((item) => item.value));
const SEMESTER_VALUES = new Set(SEMESTER_OPTIONS.map((item) => item.value));
const YEAR_LEVEL_VALUES = new Set(YEAR_LEVEL_OPTIONS);
const ACTIVE_FILTER_VALUES = new Set(ACTIVE_FILTER_OPTIONS.map((item) => item.value));
const FILTER_SEMESTER_VALUES = SEMESTER_VALUES;
const FILTER_YEAR_LEVEL_VALUES = YEAR_LEVEL_VALUES;

const SUBJECT_LIST_SELECT = [
  "id",
  "curriculum_version_id",
  "program_id",
  "subject_code",
  "title",
  "year_level",
  "semester",
  "lec_units",
  "lab_units",
  "credit_units",
  "subject_type",
  "delivery_pattern",
  "required_venue_type",
  "required_venue_subtype",
  "color_hex",
  "is_active",
  "created_at",
  "updated_at",
].join(", ");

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

function toInteger(value, fallback = 0) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toNumeric(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function uniqueIds(values) {
  return [...new Set(values)];
}

function parsePage(value) {
  const parsed = toInteger(value, 1);
  return parsed > 0 ? parsed : 1;
}

function parsePageSize(value) {
  const parsed = toInteger(value, SUBJECT_PAGE_SIZE_OPTIONS[0]);
  return SUBJECT_PAGE_SIZE_OPTIONS.includes(parsed)
    ? parsed
    : SUBJECT_PAGE_SIZE_OPTIONS[0];
}

function parseOptionalEnum(value, validValues) {
  const normalized = String(value ?? "").trim();
  if (!normalized) return "";
  return validValues.has(normalized) ? normalized : "";
}

function parseOptionalInteger(value, validValues) {
  if (value === undefined || value === null || value === "") return "";
  const parsed = toInteger(value, -1);
  return validValues.has(parsed) ? parsed : "";
}

function readParamValue(input, key) {
  if (!input) return "";

  if (typeof input.get === "function") {
    return input.get(key) ?? "";
  }

  const value = input[key];
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

function escapeLikeValue(value) {
  return String(value ?? "")
    .replaceAll("%", "\\%")
    .replaceAll("_", "\\_")
    .replaceAll(",", " ");
}

async function getPrograms() {
  const { data, error } = await supabaseAdmin
    .from("programs")
    .select("id, code, name")
    .order("code", { ascending: true });

  if (error) throw error;
  return data ?? [];
}

async function getVersions() {
  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .select("id, program_id, name, is_active, created_at")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data ?? [];
}

async function getPrerequisiteCatalog({ programId, curriculumVersionId }) {
  let query = supabaseAdmin
    .from("subjects")
    .select(
      "id, curriculum_version_id, program_id, subject_code, title, year_level, semester, color_hex, is_active"
    )
    .order("year_level", { ascending: true })
    .order("semester", { ascending: true })
    .order("normalized_subject_code", { ascending: true });

  if (curriculumVersionId) {
    query = query.eq("curriculum_version_id", curriculumVersionId);
  } else if (programId) {
    query = query.eq("program_id", programId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

function buildSubjectQuery(filters, selectClause = SUBJECT_LIST_SELECT, selectOptions = { count: "exact" }) {
  let query = supabaseAdmin
    .from("subjects")
    .select(selectClause, selectOptions)
    .order("year_level", { ascending: true })
    .order("semester", { ascending: true })
    .order("normalized_subject_code", { ascending: true });

  if (filters.programId) {
    query = query.eq("program_id", filters.programId);
  }

  if (filters.curriculumVersionId) {
    query = query.eq("curriculum_version_id", filters.curriculumVersionId);
  }

  if (filters.yearLevel) {
    query = query.eq("year_level", filters.yearLevel);
  }

  if (filters.semester) {
    query = query.eq("semester", filters.semester);
  }

  if (filters.subjectType) {
    query = query.eq("subject_type", filters.subjectType);
  }

  if (filters.activeState !== null) {
    query = query.eq("is_active", filters.activeState);
  }

  if (filters.searchText) {
    const escapedValue = escapeLikeValue(filters.searchText);
    query = query.or(`subject_code.ilike.%${escapedValue}%,title.ilike.%${escapedValue}%`);
  }

  return query;
}

async function getSubjectsPageSlice(filters, page, pageSize) {
  const offset = (page - 1) * pageSize;
  const upperBound = offset + pageSize - 1;

  const { data, error, count } = await buildSubjectQuery(filters).range(offset, upperBound);

  if (error) throw error;

  return {
    rows: data ?? [],
    totalCount: Number(count ?? 0),
  };
}

// Sum of credit_units across every subject matching the current filters —
// not just the current page, same scope as stats.totalCount.
async function getTotalUnitsForFilters(filters) {
  const { data, error } = await buildSubjectQuery(filters, "credit_units", {});
  if (error) throw error;
  return (data ?? []).reduce((sum, row) => sum + (Number(row.credit_units) || 0), 0);
}

function mapById(rows) {
  const map = new Map();

  for (const row of rows ?? []) {
    map.set(row.id, row);
  }

  return map;
}

async function getPrerequisitesForSubjects(subjectIds) {
  if (!subjectIds?.length) return new Map();

  const { data: links, error: linksError } = await supabaseAdmin
    .from("subject_prerequisites")
    .select("subject_id, prerequisite_subject_id, minimum_grade")
    .in("subject_id", subjectIds);

  if (linksError) throw linksError;

  const prerequisiteIds = uniqueIds((links ?? []).map((item) => item.prerequisite_subject_id));

  if (!prerequisiteIds.length) return new Map();

  const { data: prerequisiteSubjects, error: prerequisiteError } = await supabaseAdmin
    .from("subjects")
    .select("id, subject_code, title, year_level, semester")
    .in("id", prerequisiteIds);

  if (prerequisiteError) throw prerequisiteError;

  const prerequisiteMap = mapById(prerequisiteSubjects);
  const grouped = new Map();

  for (const link of links ?? []) {
    const prerequisite = prerequisiteMap.get(link.prerequisite_subject_id);
    if (!prerequisite) continue;

    if (!grouped.has(link.subject_id)) {
      grouped.set(link.subject_id, []);
    }

    grouped.get(link.subject_id).push({
      id: prerequisite.id,
      subject_code: prerequisite.subject_code,
      title: prerequisite.title,
      year_level: prerequisite.year_level,
      semester: prerequisite.semester,
      minimum_grade: link.minimum_grade,
    });
  }

  return grouped;
}

function parsePrerequisiteIds(value) {
  const rawArray = Array.isArray(value) ? value : [];

  const ids = uniqueIds(
    rawArray
      .map((item) => String(item ?? "").trim())
      .filter((item) => item.length > 0)
  );

  return ids.map((item) => assertUuid(item, "prerequisite id"));
}

async function fetchVersionById(curriculumVersionId) {
  const { data, error } = await supabaseAdmin
    .from("curriculum_versions")
    .select("id, program_id, name")
    .eq("id", curriculumVersionId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      throw createValidationError("Selected curriculum version does not exist.");
    }
    throw error;
  }

  return data;
}

function sanitizeSubjectPayload(payload) {
  const curriculumVersionId = assertUuid(payload?.curriculum_version_id, "curriculum version id");
  const subjectCode = normalizeSubjectCode(payload?.subject_code);
  const title = normalizeSubjectTitle(payload?.title);
  const yearLevel = toInteger(payload?.year_level, 0);
  const semester = toInteger(payload?.semester, 0);
  const subjectType = String(payload?.subject_type ?? "").trim();
  const deliveryPattern = String(payload?.delivery_pattern ?? "").trim();
  const lecUnits = toNumeric(payload?.lec_units, 0);
  const labUnits = toNumeric(payload?.lab_units, 0);
  const creditUnits = toNumeric(payload?.credit_units, 0);
  const requiredVenueType = String(payload?.required_venue_type ?? "").trim();
  const requiredVenueSubtype = normalizeVenueSubtype(payload?.required_venue_subtype);
  const colorHex = normalizeHexColor(payload?.color_hex);

  if (!subjectCode) throw createValidationError("Subject code is required.");
  if (!title) throw createValidationError("Subject title is required.");

  if (!YEAR_LEVEL_VALUES.has(yearLevel)) {
    throw createValidationError("Year level must be between 1 and 4.");
  }

  if (!SEMESTER_VALUES.has(semester)) {
    throw createValidationError("Semester must be 1 or 2.");
  }

  if (!SUBJECT_TYPE_VALUES.has(subjectType)) {
    throw createValidationError("Invalid subject type.");
  }

  if (!/^#[0-9A-Fa-f]{6}$/.test(colorHex)) {
    throw createValidationError("Color must be a valid hex value like #3B82F6.");
  }

  if (requiredVenueType && !VENUE_TYPE_VALUES.has(requiredVenueType)) {
    throw createValidationError("Invalid required venue type.");
  }

  if (requiredVenueSubtype.length > 120) {
    throw createValidationError("Required venue subtype must be 120 characters or fewer.");
  }

  let preparedPayload = applySubjectTypePreset({
    curriculum_version_id: curriculumVersionId,
    subject_code: subjectCode,
    title,
    year_level: yearLevel,
    semester,
    lec_units: Number(lecUnits.toFixed(2)),
    lab_units: Number(labUnits.toFixed(2)),
    credit_units: Number(creditUnits.toFixed(2)),
    subject_type: subjectType,
    delivery_pattern: deliveryPattern,
    required_venue_type: requiredVenueType || null,
    required_venue_subtype: requiredVenueSubtype || null,
    color_hex: colorHex,
    is_active: payload?.is_active !== false,
  });

  if (preparedPayload.subject_type === "nstp") {
    preparedPayload = {
      ...preparedPayload,
      required_venue_type: null,
      required_venue_subtype: null,
    };
  }

  if (preparedPayload.subject_type === "ojt") {
    preparedPayload = {
      ...preparedPayload,
      delivery_pattern: "single_day",
      required_venue_type: "off_campus",
      required_venue_subtype: "External",
    };
  }

  if (!DELIVERY_PATTERN_VALUES.has(preparedPayload.delivery_pattern)) {
    throw createValidationError("Invalid delivery pattern.");
  }

  const allowedDeliveryPatterns = getDeliveryPatternOptionsForSubjectType(
    preparedPayload.subject_type
  ).map((item) => item.value);

  if (!allowedDeliveryPatterns.includes(preparedPayload.delivery_pattern)) {
    throw createValidationError("Selected delivery pattern is not allowed for the subject type.");
  }

  if (preparedPayload.required_venue_type) {
    const allowedVenueSubtypes = getVenueSubtypeOptionsForType(
      preparedPayload.required_venue_type
    ).map((item) => item.value);

    if (!preparedPayload.required_venue_subtype) {
      throw createValidationError("Venue subtype is required when venue type is selected.");
    }

    if (!allowedVenueSubtypes.includes(preparedPayload.required_venue_subtype)) {
      throw createValidationError("Selected venue subtype is not valid for the venue type.");
    }
  } else if (preparedPayload.required_venue_subtype) {
    throw createValidationError("Select a venue type before choosing a venue subtype.");
  }

  if (
    !Number.isFinite(preparedPayload.lec_units) ||
    !Number.isFinite(preparedPayload.lab_units) ||
    !Number.isFinite(preparedPayload.credit_units) ||
    preparedPayload.lec_units < 0 ||
    preparedPayload.lab_units < 0 ||
    preparedPayload.credit_units <= 0
  ) {
    throw createValidationError("Units must be valid numbers and credit units must be above 0.");
  }

  return preparedPayload;
}

async function validateAndNormalizePrerequisites({
  prerequisiteIds,
  curriculumVersionId,
  programId,
  subjectId,
}) {
  if (!prerequisiteIds.length) return [];

  if (subjectId && prerequisiteIds.includes(subjectId)) {
    throw createValidationError("A subject cannot be its own prerequisite.");
  }

  const { data, error } = await supabaseAdmin
    .from("subjects")
    .select("id, curriculum_version_id, program_id")
    .in("id", prerequisiteIds);

  if (error) throw error;

  if ((data ?? []).length !== prerequisiteIds.length) {
    throw createValidationError("One or more prerequisites are invalid.");
  }

  for (const item of data ?? []) {
    if (item.curriculum_version_id !== curriculumVersionId || item.program_id !== programId) {
      throw createValidationError(
        "Prerequisites must belong to the same department and curriculum version."
      );
    }
  }

  return prerequisiteIds;
}

async function replaceSubjectPrerequisites(subjectId, prerequisiteIds) {
  const { error: deleteError } = await supabaseAdmin
    .from("subject_prerequisites")
    .delete()
    .eq("subject_id", subjectId);

  if (deleteError) throw deleteError;

  if (!prerequisiteIds.length) return;

  const payload = prerequisiteIds.map((prerequisiteId) => ({
    subject_id: subjectId,
    prerequisite_subject_id: prerequisiteId,
  }));

  const { error: insertError } = await supabaseAdmin
    .from("subject_prerequisites")
    .insert(payload);

  if (insertError) throw insertError;
}

export function parseSubjectSearchParams(rawInput) {
  const page = parsePage(readParamValue(rawInput, "page"));
  const pageSize = parsePageSize(readParamValue(rawInput, "pageSize"));
  const searchText = sanitizeSearchText(readParamValue(rawInput, "q"));

  const programIdRaw = String(readParamValue(rawInput, "programId") ?? "").trim();
  const curriculumVersionIdRaw = String(
    readParamValue(rawInput, "curriculumVersionId") ?? ""
  ).trim();

  const programId = programIdRaw ? assertUuid(programIdRaw, "program id") : "";
  const curriculumVersionId = curriculumVersionIdRaw
    ? assertUuid(curriculumVersionIdRaw, "curriculum version id")
    : "";

  const yearLevel = parseOptionalInteger(
    readParamValue(rawInput, "yearLevel"),
    FILTER_YEAR_LEVEL_VALUES
  ) || 1;
  const semester = parseOptionalInteger(readParamValue(rawInput, "semester"), FILTER_SEMESTER_VALUES) || 1;
  const subjectType = parseOptionalEnum(readParamValue(rawInput, "subjectType"), SUBJECT_TYPE_VALUES);
  const activeFilter = parseOptionalEnum(
    readParamValue(rawInput, "active"),
    ACTIVE_FILTER_VALUES
  ) || "all";

  return {
    page,
    pageSize,
    q: searchText,
    programId,
    curriculumVersionId,
    yearLevel,
    semester,
    subjectType,
    active: activeFilter,
  };
}

export function formatSubjectError(error, fallbackMessage) {
  if (!error) return fallbackMessage;

  if (error.statusCode) {
    return error.message || fallbackMessage;
  }

  if (error.code === "23505") {
    if (error.message?.includes("subjects_code_unique_per_curriculum")) {
      return "Subject code already exists in this curriculum version.";
    }

    if (error.message?.includes("subject_prerequisites_subject_id_prerequisite_subject_id_key")) {
      return "Duplicate prerequisite detected.";
    }
  }

  if (error.code === "23503") {
    return "Subject is in use and cannot be deleted.";
  }

  if (error.code === "23514") {
    if (error.message?.includes("subjects_nstp_rule_chk")) {
      return "NSTP must use 3 lec, 0 lab, 3 credit units, and single-day delivery.";
    }

    if (error.message?.includes("subjects_pe_rule_chk")) {
      return "PE must use 2 lec, 0 lab, 2 credit units, and single-day delivery.";
    }

    if (error.message?.includes("subjects_color_hex_chk")) {
      return "Color must be a valid 6-digit hex value.";
    }

    return "One or more subject values violate database constraints.";
  }

  return error.message || fallbackMessage;
}

export async function getCurriculumSubjectsPageData(queryState) {
  const filters = {
    page: queryState.page,
    pageSize: queryState.pageSize,
    searchText: queryState.q,
    programId: queryState.programId,
    curriculumVersionId: queryState.curriculumVersionId,
    yearLevel: queryState.yearLevel,
    semester: queryState.semester,
    subjectType: queryState.subjectType,
    activeState: toBooleanActiveFilter(queryState.active),
  };

  const [programs, versions] = await Promise.all([getPrograms(), getVersions()]);

  if (!filters.curriculumVersionId && versions.length > 0) {
    filters.curriculumVersionId = versions[0].id;
  }

  const versionMap = mapById(versions);

  if (filters.programId && !programs.some((program) => program.id === filters.programId)) {
    throw createValidationError("Selected department was not found.");
  }

  if (
    filters.curriculumVersionId &&
    !versions.some((version) => version.id === filters.curriculumVersionId)
  ) {
    throw createValidationError("Selected curriculum version was not found.");
  }

  if (
    filters.programId &&
    filters.curriculumVersionId &&
    versionMap.get(filters.curriculumVersionId)?.program_id !== filters.programId
  ) {
    throw createValidationError("Selected curriculum version does not belong to the selected department.");
  }

  let page = filters.page;
  const pageSize = filters.pageSize;

  const [pageSlice, totalUnits] = await Promise.all([
    getSubjectsPageSlice(filters, page, pageSize),
    getTotalUnitsForFilters(filters),
  ]);
  let { rows: subjects, totalCount } = pageSlice;

  const computedTotalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (page > computedTotalPages) {
    page = computedTotalPages;
    const fallbackSlice = await getSubjectsPageSlice(filters, page, pageSize);
    subjects = fallbackSlice.rows;
    totalCount = fallbackSlice.totalCount;
  }

  const subjectIds = subjects.map((subject) => subject.id);
  const prerequisitesBySubjectId = await getPrerequisitesForSubjects(subjectIds);
  const prerequisiteCatalog = await getPrerequisiteCatalog({
    programId: filters.programId,
    curriculumVersionId: filters.curriculumVersionId,
  });

  const programMap = mapById(programs);

  const enrichedVersions = versions.map((version) => ({
    ...version,
    program: programMap.get(version.program_id) ?? null,
  }));

  const enrichedSubjects = subjects.map((subject) => ({
    ...subject,
    program: programMap.get(subject.program_id) ?? null,
    curriculum_version: versionMap.get(subject.curriculum_version_id) ?? null,
    prerequisites: prerequisitesBySubjectId.get(subject.id) ?? [],
  }));

  const activeCount = enrichedSubjects.filter((subject) => subject.is_active).length;

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const range = getPageRangeMeta(page, pageSize, totalCount);

  return {
    subjects: enrichedSubjects,
    programs,
    versions: enrichedVersions,
    prerequisiteCatalog,
    stats: {
      visibleCount: enrichedSubjects.length,
      activeCount,
      totalCount,
      totalUnits,
    },
    pagination: {
      page,
      pageSize,
      totalCount,
      totalPages,
      from: range.from,
      to: range.to,
    },
    filters: {
      q: filters.searchText,
      programId: filters.programId,
      curriculumVersionId: filters.curriculumVersionId,
      yearLevel: filters.yearLevel,
      semester: filters.semester,
      subjectType: filters.subjectType,
      active: fromBooleanActiveFilter(filters.activeState),
    },
  };
}

export async function createSubject(payload) {
  const sanitized = sanitizeSubjectPayload(payload);
  const prerequisiteIds = parsePrerequisiteIds(payload?.prerequisite_ids);

  const selectedVersion = await fetchVersionById(sanitized.curriculum_version_id);

  const validatedPrerequisites = await validateAndNormalizePrerequisites({
    prerequisiteIds,
    curriculumVersionId: selectedVersion.id,
    programId: selectedVersion.program_id,
    subjectId: null,
  });

  const subjectInsertPayload = {
    ...sanitized,
    program_id: selectedVersion.program_id,
  };

  const { data, error } = await supabaseAdmin
    .from("subjects")
    .insert(subjectInsertPayload)
    .select(SUBJECT_LIST_SELECT)
    .single();

  if (error) throw error;

  await replaceSubjectPrerequisites(data.id, validatedPrerequisites);

  return data;
}

export async function checkSubjectCodeAvailability({
  curriculumVersionId,
  subjectCode,
  excludeSubjectId,
}) {
  const safeCurriculumVersionId = assertUuid(curriculumVersionId, "curriculum version id");
  const normalizedSubjectCode = normalizeSubjectCode(subjectCode);

  if (!normalizedSubjectCode) {
    throw createValidationError("Subject code is required.");
  }

  let query = supabaseAdmin
    .from("subjects")
    .select("id, subject_code, normalized_subject_code")
    .eq("curriculum_version_id", safeCurriculumVersionId);

  if (excludeSubjectId) {
    query = query.neq("id", assertUuid(excludeSubjectId, "subject id"));
  }

  const { data, error } = await query;
  if (error) throw error;

  const hasDuplicate = (data ?? []).some((item) => {
    const normalizedStoredCode = normalizeSubjectCode(
      item?.subject_code || item?.normalized_subject_code || ""
    );

    return normalizedStoredCode === normalizedSubjectCode;
  });

  return {
    available: !hasDuplicate,
    normalizedSubjectCode,
  };
}

export async function updateSubject(id, payload) {
  const subjectId = assertUuid(id, "subject id");
  const sanitized = sanitizeSubjectPayload(payload);
  const prerequisiteIds = parsePrerequisiteIds(payload?.prerequisite_ids);

  const selectedVersion = await fetchVersionById(sanitized.curriculum_version_id);

  const validatedPrerequisites = await validateAndNormalizePrerequisites({
    prerequisiteIds,
    curriculumVersionId: selectedVersion.id,
    programId: selectedVersion.program_id,
    subjectId,
  });

  const subjectUpdatePayload = {
    ...sanitized,
    program_id: selectedVersion.program_id,
  };

  const { data, error } = await supabaseAdmin
    .from("subjects")
    .update(subjectUpdatePayload)
    .eq("id", subjectId)
    .select(SUBJECT_LIST_SELECT)
    .single();

  if (error) throw error;

  await replaceSubjectPrerequisites(subjectId, validatedPrerequisites);

  return data;
}

export async function setSubjectActiveStatus(id, isActive) {
  const subjectId = assertUuid(id, "subject id");

  const { data, error } = await supabaseAdmin
    .from("subjects")
    .update({ is_active: Boolean(isActive) })
    .eq("id", subjectId)
    .select(SUBJECT_LIST_SELECT)
    .single();

  if (error) throw error;

  return data;
}

export async function deleteSubject(id) {
  const subjectId = assertUuid(id, "subject id");

  // Fetched up front since there is nothing left to read back once the
  // subject row itself is deleted below.
  const { data: subject, error: fetchErr } = await supabaseAdmin
    .from("subjects")
    .select("subject_code, title")
    .eq("id", subjectId)
    .maybeSingle();
  if (fetchErr) throw fetchErr;

  const { error } = await supabaseAdmin
    .from("subjects")
    .delete()
    .eq("id", subjectId);

  if (error) throw error;

  return subject;
}

