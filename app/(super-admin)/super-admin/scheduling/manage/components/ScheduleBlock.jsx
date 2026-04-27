"use client";
import styles from "../page.module.css";

export const PALETTE = [
  { bg: "#d6c8e8", border: "#5f5579", text: "#111111" },
  { bg: "#16a8e0", border: "#0a5074", text: "#0b1114" },
  { bg: "#14b85a", border: "#096f36", text: "#06150c" },
  { bg: "#f2ec00", border: "#8f8700", text: "#171500" },
  { bg: "#ff1d1d", border: "#851111", text: "#150000" },
  { bg: "#bcbcbc", border: "#595959", text: "#101010" },
  { bg: "#9ed3f1", border: "#3f6881", text: "#0f1215" },
  { bg: "#f5e59b", border: "#766c3f", text: "#17140a" },
  { bg: "#f7bdbd", border: "#7d4d4d", text: "#170a0a" },
  { bg: "#9fd2a3", border: "#416344", text: "#0e120f" },
  { bg: "#d4c8ac", border: "#6b6453", text: "#12110d" },
  { bg: "#bfd0ef", border: "#55637b", text: "#111215" },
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
