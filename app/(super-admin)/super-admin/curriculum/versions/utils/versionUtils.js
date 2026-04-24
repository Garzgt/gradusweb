export const SEMESTER_LABELS = {
  1: "1st Semester",
  2: "2nd Semester",
  3: "Summer",
};

export function formatSemesterLabel(semester) {
  return SEMESTER_LABELS[semester] ?? `Semester ${semester}`;
}

export function formatTermLabel(term) {
  if (!term) return "Starts immediately";
  return `${term.school_year} - ${formatSemesterLabel(term.semester)}`;
}

export function formatVersionDate(value) {
  if (!value) return "Updated date unavailable";

  return new Date(value).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

const DEPARTMENT_LOGO_BY_CODE = {
  BSIT: "/images/departments/bsit-logo.png",
  BSBA: "/images/departments/bsba-logo.png",
  BEED: "/images/departments/beed-logo.png",
  BSHM: "/images/departments/bshm-logo.png",
};

export function getDepartmentLogoSrc(code) {
  const normalizedCode = String(code ?? "").trim().toUpperCase();
  if (!normalizedCode) return null;

  return (
    DEPARTMENT_LOGO_BY_CODE[normalizedCode] ??
    `/images/departments/${normalizedCode.toLowerCase()}-logo.png`
  );
}
