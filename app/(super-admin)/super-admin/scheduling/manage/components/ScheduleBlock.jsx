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
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;
  return luminance > 0.55 ? "#111111" : "#FFFFFF";
}

export function colorForSubject(subject) {
  const bg = normalizeHexColor(subject?.color_hex);
  const text = getContrastText(bg);

  return {
    bg,
    border: bg,
    text,
  };
}

export default function ScheduleBlock({ entry, style, onClick }) {
  const color = colorForSubject(entry.subjects);
  const hasConflict = entry.conflict_flag;

  const teacherName = entry.teachers
    ? entry.teachers.last_name
    : null;

  return (
    <div
      className={`${styles.block} ${hasConflict ? styles.blockConflict : ""} ${entry.is_manual ? styles.blockManual : ""}`}
      style={{
        ...style,
        backgroundColor: color.bg,
        borderColor: hasConflict ? "#dc2626" : "#111111",
        color: "#111111",
      }}
      onClick={onClick}
      title={`${entry.subjects?.title ?? "—"} · ${entry.start_time}–${entry.end_time}`}
    >
      {hasConflict && <span className={styles.blockConflictDot} />}
      <span className={styles.blockCode}>
        {entry.subjects?.subject_code ?? "—"}
      </span>
      <span className={styles.blockTeacher}>
        {teacherName ?? "TBA"}
      </span>
      <span className={styles.blockVenue}>
        {entry.venues?.name ?? "TBA"}
      </span>
    </div>
  );
}
