"use client";
import styles from "../page.module.css";

function normalizeHexColor(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "#3B82F6";
  const normalized = raw.startsWith("#") ? raw : `#${raw}`;
  if (!/^#[0-9A-Fa-f]{6}$/.test(normalized)) return "#3B82F6";
  return normalized.toUpperCase();
}

function getContrastText(hexColor) {
  const hex = normalizeHexColor(hexColor).slice(1);
  const r = Number.parseInt(hex.slice(0, 2), 16);
  const g = Number.parseInt(hex.slice(2, 4), 16);
  const b = Number.parseInt(hex.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55 ? "#111111" : "#FFFFFF";
}

export function colorForSubject(subject) {
  const bg = normalizeHexColor(subject?.color_hex);
  return { bg, text: getContrastText(bg) };
}

// Up to 2 initials + last name, e.g. "V. Maniago", "M.P Gonzales" (first_name
// alone is 2 words — middle_name isn't also added on top of that), "C.C
// Miclat" (first_name is 1 word, so middle_name fills the second slot).
export function formatTeacherShortName(teacher) {
  if (!teacher) return null;
  const firstWords = String(teacher.first_name ?? "").trim().split(/\s+/).filter(Boolean);
  const middle      = String(teacher.middle_name ?? "").trim();
  const lastName    = String(teacher.last_name ?? "").trim();

  let initials = [];
  if (firstWords.length >= 2) {
    initials = [firstWords[0][0], firstWords[1][0]];
  } else if (firstWords.length === 1) {
    initials = [firstWords[0][0]];
    if (middle) initials.push(middle[0]);
  }

  if (initials.length === 0) return lastName || null;
  const initialsStr = initials.length === 1
    ? `${initials[0].toUpperCase()}.`
    : `${initials[0].toUpperCase()}.${initials[1].toUpperCase()}`;
  return lastName ? `${initialsStr} ${lastName}` : initialsStr;
}

export default function ScheduleBlock({ entry, style }) {
  const color       = colorForSubject(entry.subjects);
  const hasConflict = entry.conflict_flag;
  const sectionCode = entry.sections?.section_code ?? null;
  const teacherName = formatTeacherShortName(entry.teachers);

  return (
    <div
      className={`${styles.block} ${hasConflict ? styles.blockConflict : ""} ${entry.is_manual ? styles.blockManual : ""}`}
      style={{
        ...style,
        backgroundColor: color.bg,
        borderColor: hasConflict ? "#dc2626" : "#111111",
        color: "#111111",
      }}
      title={`${entry.subjects?.title ?? "—"} · ${sectionCode ?? ""} · ${entry.start_time}–${entry.end_time}`}
    >
      {hasConflict && <span className={styles.blockConflictDot} />}
      <span className={styles.blockCode}>{entry.subjects?.subject_code ?? "—"}</span>
      <span className={styles.blockSection}>{sectionCode ?? "—"}</span>
      <span className={styles.blockTeacher}>{teacherName ?? "TBA"}</span>
    </div>
  );
}
