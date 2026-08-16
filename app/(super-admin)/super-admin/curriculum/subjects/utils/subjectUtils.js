export const SUBJECT_TYPE_OPTIONS = [
  { value: "lecture_only", label: "Lecture Only" },
  { value: "lecture_lab", label: "Lecture + Lab" },
  { value: "pe", label: "PE / PATHFit" },
  { value: "practicum", label: "Practicum" },
  { value: "ojt", label: "OJT" },
  { value: "internship", label: "Internship" },
  { value: "field_study", label: "Field Study" },
  { value: "nstp", label: "NSTP" },
];

export const DELIVERY_PATTERN_OPTIONS = [
  { value: "split_lec_lab", label: "Split Lec/Lab" },
  { value: "combined_lec_lab", label: "Combined Lec/Lab" },
  { value: "flexible", label: "Flexible" },
  { value: "single_day", label: "Single Day" },
];

export const DELIVERY_PATTERN_OPTIONS_BY_SUBJECT_TYPE = {
  lecture_only: [
    { value: "split_lec_lab", label: "Split Lecture (1.5h x 2 days)" },
    { value: "flexible", label: "Flexible (1 or 2 days)" },
    { value: "single_day", label: "Single Day" },
  ],
  lecture_lab: [
    { value: "split_lec_lab", label: "Split Lecture + Lab" },
    { value: "combined_lec_lab", label: "Combined Lecture + Lab" },
  ],
  pe: [{ value: "single_day", label: "Single Day" }],
  practicum: [{ value: "single_day", label: "Single Day" }],
  ojt: [{ value: "single_day", label: "No Delivery Pattern" }],
  internship: [{ value: "single_day", label: "Single Day" }],
  field_study: [{ value: "single_day", label: "Single Day" }],
  nstp: [{ value: "single_day", label: "Single Day" }],
};

export const VENUE_TYPE_OPTIONS = [
  { value: "lecture", label: "Lecture Room" },
  { value: "lab", label: "Laboratory" },
  { value: "open_area", label: "Open Area" },
  { value: "off_campus", label: "Off Campus" },
];

export const VENUE_SUBTYPE_OPTIONS_BY_TYPE = {
  lecture: [{ value: "General", label: "General" }],
  lab: [
    { value: "Computer Lab", label: "Computer Lab" },
    { value: "Kitchen", label: "Kitchen" },
    { value: "Function Hall", label: "Function Hall" },
  ],
  open_area: [
    { value: "PE Area", label: "PE Area" },
    { value: "Conference Hall", label: "Conference Hall" },
  ],
  off_campus: [{ value: "External", label: "External" }],
};

export const SEMESTER_OPTIONS = [
  { value: 1, label: "1st Semester" },
  { value: 2, label: "2nd Semester" },
];

export const YEAR_LEVEL_OPTIONS = [1, 2, 3, 4];

export const ACTIVE_FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active only" },
  { value: "inactive", label: "Inactive only" },
];

export const SUBJECT_PAGE_SIZE_OPTIONS = [10, 20, 40];

export const SUBJECT_TYPE_PRESETS = {
  pe: {
    lec_units: 2,
    lab_units: 0,
    credit_units: 2,
    delivery_pattern: "single_day",
  },
  nstp: {
    lec_units: 3,
    lab_units: 0,
    credit_units: 3,
    delivery_pattern: "single_day",
  },
};

export const SUBJECT_COLOR_PRESETS = [
  "#3b82f6",
  "#2563eb",
  "#0f766e",
  "#059669",
  "#16a34a",
  "#ca8a04",
  "#ea580c",
  "#dc2626",
  "#be123c",
  "#7c3aed",
  "#4338ca",
  "#334155",
];

const SUBJECT_TYPE_LABELS = SUBJECT_TYPE_OPTIONS.reduce((acc, item) => {
  acc[item.value] = item.label;
  return acc;
}, {});

const DELIVERY_PATTERN_LABELS = DELIVERY_PATTERN_OPTIONS.reduce((acc, item) => {
  acc[item.value] = item.label;
  return acc;
}, {});

const DELIVERY_PATTERN_LABEL_OVERRIDES_BY_SUBJECT_TYPE = {
  lecture_only: {
    split_lec_lab: "Split Lecture",
  },
  lecture_lab: {
    split_lec_lab: "Split Lecture + Lab",
    combined_lec_lab: "Combined Lecture + Lab",
  },
};

const SEMESTER_LABELS = SEMESTER_OPTIONS.reduce((acc, item) => {
  acc[item.value] = item.label;
  return acc;
}, {});

export function formatSubjectTypeLabel(value) {
  return SUBJECT_TYPE_LABELS[value] ?? "Unknown type";
}

export function formatDeliveryPatternLabel(value, subjectType = "") {
  const normalizedValue = String(value ?? "").trim();
  const normalizedSubjectType = String(subjectType ?? "").trim();

  const overrideLabel =
    DELIVERY_PATTERN_LABEL_OVERRIDES_BY_SUBJECT_TYPE[normalizedSubjectType]?.[normalizedValue];

  if (overrideLabel) {
    return overrideLabel;
  }

  return DELIVERY_PATTERN_LABELS[normalizedValue] ?? "Unknown pattern";
}

export function formatSemesterLabel(value) {
  return SEMESTER_LABELS[Number(value)] ?? `Semester ${value}`;
}

export function formatUnits(value) {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed)) return "0";

  const fixed = parsed.toFixed(2);
  return fixed.endsWith(".00") ? String(Math.trunc(parsed)) : fixed;
}

export function normalizeSubjectCode(value) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export function normalizeSubjectTitle(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export function normalizeVenueSubtype(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export function normalizeHexColor(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "#3b82f6";

  const normalized = raw.startsWith("#") ? raw : `#${raw}`;
  return normalized.toUpperCase();
}

export function sanitizeSearchText(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export function toBooleanActiveFilter(value) {
  if (value === "active") return true;
  if (value === "inactive") return false;
  return null;
}

export function fromBooleanActiveFilter(value) {
  if (value === true) return "active";
  if (value === false) return "inactive";
  return "all";
}

export function applySubjectTypePreset(payload) {
  const preset = SUBJECT_TYPE_PRESETS[payload?.subject_type];
  if (!preset) return payload;

  return {
    ...payload,
    lec_units: preset.lec_units,
    lab_units: preset.lab_units,
    credit_units: preset.credit_units,
    delivery_pattern: preset.delivery_pattern,
  };
}

export function getPageRangeMeta(page, pageSize, totalCount) {
  if (totalCount <= 0) {
    return { from: 0, to: 0 };
  }

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalCount);
  return { from, to };
}

export function getSubjectTypeByValue(value) {
  return SUBJECT_TYPE_OPTIONS.find((item) => item.value === value) ?? null;
}

export function getDeliveryPatternByValue(value) {
  return DELIVERY_PATTERN_OPTIONS.find((item) => item.value === value) ?? null;
}

export function getDeliveryPatternOptionsForSubjectType(subjectType) {
  const options = DELIVERY_PATTERN_OPTIONS_BY_SUBJECT_TYPE[subjectType];
  if (Array.isArray(options) && options.length > 0) {
    return options;
  }

  return DELIVERY_PATTERN_OPTIONS;
}

export function getVenueTypeByValue(value) {
  return VENUE_TYPE_OPTIONS.find((item) => item.value === value) ?? null;
}

export function getVenueSubtypeOptionsForType(venueType) {
  const options = VENUE_SUBTYPE_OPTIONS_BY_TYPE[venueType];
  if (Array.isArray(options) && options.length > 0) {
    return options;
  }

  return [];
}