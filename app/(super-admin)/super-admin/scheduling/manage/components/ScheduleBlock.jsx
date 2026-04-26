"use client";
import styles from "../page.module.css";

const PALETTE = [
  { bg: "#eff6ff", border: "#93c5fd", text: "#1e40af" },
  { bg: "#f0fdf4", border: "#86efac", text: "#166534" },
  { bg: "#fdf4ff", border: "#d8b4fe", text: "#7e22ce" },
  { bg: "#fff7ed", border: "#fdba74", text: "#9a3412" },
  { bg: "#f0f9ff", border: "#7dd3fc", text: "#0c4a6e" },
  { bg: "#fefce8", border: "#fde047", text: "#713f12" },
  { bg: "#fef2f2", border: "#fca5a5", text: "#991b1b" },
  { bg: "#f5f3ff", border: "#c4b5fd", text: "#4c1d95" },
  { bg: "#ecfdf5", border: "#6ee7b7", text: "#065f46" },
  { bg: "#fff1f2", border: "#fda4af", text: "#9f1239" },
];

function colorFor(subjectId) {
  if (!subjectId) return PALETTE[0];
  const hash = subjectId.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return PALETTE[hash % PALETTE.length];
}

function formatTime(t) {
  if (!t) return "";
  const [h, m] = t.split(":");
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 || 12;
  return `${display}:${m} ${ampm}`;
}

export default function ScheduleBlock({ entry, style, onClick }) {
  const subjectId = entry.subjects?.id ?? entry.subject_id;
  const color = colorFor(subjectId);

  return (
    <div
      className={`${styles.block} ${entry.conflict_flag ? styles.blockConflict : ""} ${entry.is_manual ? styles.blockManual : ""}`}
      style={{
        ...style,
        backgroundColor: color.bg,
        borderColor: entry.conflict_flag ? "#dc2626" : color.border,
        color: color.text,
      }}
      onClick={onClick}
      title={`${entry.subjects?.name ?? "—"} · ${formatTime(entry.start_time)}–${formatTime(entry.end_time)}`}
    >
      {entry.conflict_flag && <span className={styles.blockConflictDot} />}
      <span className={styles.blockCode}>{entry.subjects?.code ?? "—"}</span>
      <span className={styles.blockTeacher}>
        {entry.teachers ? entry.teachers.last_name : "TBA"}
      </span>
      <span className={styles.blockVenue}>{entry.venues?.name ?? "TBA"}</span>
    </div>
  );
}
