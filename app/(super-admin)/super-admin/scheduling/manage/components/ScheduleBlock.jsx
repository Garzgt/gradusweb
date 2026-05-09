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
  const hex  = normalizeHexColor(hexColor).slice(1);
  const r    = Number.parseInt(hex.slice(0, 2), 16);
  const g    = Number.parseInt(hex.slice(2, 4), 16);
  const b    = Number.parseInt(hex.slice(4, 6), 16);
  const lum  = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? "#111111" : "#FFFFFF";
}

export function colorForSubject(subject) {
  const bg = normalizeHexColor(subject?.color_hex);
  return { bg, border: bg, text: getContrastText(bg) };
}

export default function ScheduleBlock({
  entry,
  style,
  onClick,
  isPending,
  isLocked,
  onVenueEdit,
}) {
  const color       = colorForSubject(entry.subjects);
  const hasConflict = entry.conflict_flag;
  const teacherName = entry.teachers?.last_name ?? null;

  function handleVenueEditClick(e) {
    e.stopPropagation();
    e.preventDefault();
    if (!onVenueEdit) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onVenueEdit(entry, rect);
  }

  return (
    <div
      className={[
        styles.block,
        hasConflict ? styles.blockConflict : "",
        entry.is_manual ? styles.blockManual : "",
        isPending    ? styles.blockPending  : "",
        isLocked     ? styles.blockLocked   : "",
      ].join(" ")}
      style={{
        ...style,
        backgroundColor: color.bg,
        borderColor:     hasConflict ? "#dc2626" : "#111111",
        color:           "#111111",
      }}
      onClick={onClick}
      title={`${entry.subjects?.title ?? "—"} · ${entry.start_time}–${entry.end_time}${isLocked ? " · Published (locked)" : ""}`}
    >
      {hasConflict && <span className={styles.blockConflictDot} />}

      {/* Published lock badge */}
      {isLocked && (
        <span className={styles.blockLockBadge} title="Published – locked">
          <svg width="7" height="7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>
          </svg>
        </span>
      )}

      <span className={styles.blockCode}>
        {entry.subjects?.subject_code ?? "—"}
      </span>
      <span className={styles.blockTeacher}>
        {teacherName ?? "TBA"}
      </span>
      <span className={styles.blockVenue}>
        {entry.venues?.name ?? "TBA"}
      </span>

      {/* Venue edit pencil – only on unlocked, non-OJT blocks */}
      {!isLocked && onVenueEdit && entry.subjects?.subject_type !== "ojt" && (
        <button
          className={styles.blockVenueEditBtn}
          onClick={handleVenueEditClick}
          title="Change venue"
          tabIndex={-1}
          type="button"
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </button>
      )}
    </div>
  );
}
