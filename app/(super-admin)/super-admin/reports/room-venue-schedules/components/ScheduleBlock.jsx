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

export default function ScheduleBlock({ entry, style }) {
  const color       = colorForSubject(entry.subjects);
  const hasConflict = entry.conflict_flag;
  const sectionCode = entry.sections?.section_code ?? null;
  const teacherName = entry.teachers?.last_name ?? null;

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
