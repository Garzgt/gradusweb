export const SEMESTER_LABEL = {
  1: "1st Semester",
  2: "2nd Semester",
};

export function formatTermDate(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
