"use client";
import styles from "../page.module.css";

export const PALETTE = [
  { bg: "#dbeafe", border: "#3b82f6", text: "#1e3a8a" },
  { bg: "#fde68a", border: "#d97706", text: "#78350f" },
  { bg: "#bbf7d0", border: "#16a34a", text: "#14532d" },
  { bg: "#fecaca", border: "#ef4444", text: "#7f1d1d" },
  { bg: "#e9d5ff", border: "#9333ea", text: "#581c87" },
  { bg: "#fed7aa", border: "#ea580c", text: "#7c2d12" },
  { bg: "#bfdbfe", border: "#2563eb", text: "#1e40af" },
  { bg: "#d1fae5", border: "#059669", text: "#064e3b" },
  { bg: "#fce7f3", border: "#db2777", text: "#831843" },
  { bg: "#cffafe", border: "#0891b2", text: "#164e63" },
  { bg: "#fef9c3", border: "#ca8a04", text: "#713f12" },
  { bg: "#f0fdf4", border: "#4ade80", text: "#166534" },
];

export function colorFor(subjectId) {
  if (!subjectId) return PALETTE[0];
  const hash = String(subjectId).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return PALETTE[hash % PALETTE.length];
}

export default function ScheduleBlock({ entry, style, onClick }) {
  const subjectId = entry.subjects?.id ?? entry.subject_id;
  const color = colorFor(subjectId);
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
        borderColor: hasConflict ? "#dc2626" : color.border,
        color: color.text,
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
