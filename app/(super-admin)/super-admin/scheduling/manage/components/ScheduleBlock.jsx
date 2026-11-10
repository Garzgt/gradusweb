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

// Mixes a hex color toward white by `amount` (0-1) — used to derive the
// saving indicator's colors from the subject's own color instead of a
// fixed palette, so it always reads as "this subject's block," just lighter.
// Exported so ViewScheduleTable.jsx's own blocks (not rendered through this
// component) can show the identical saving-bar treatment.
export function lightenHexColor(hexColor, amount) {
  const hex = normalizeHexColor(hexColor).slice(1);
  const r   = Number.parseInt(hex.slice(0, 2), 16);
  const g   = Number.parseInt(hex.slice(2, 4), 16);
  const b   = Number.parseInt(hex.slice(4, 6), 16);
  const mix = (channel) => Math.round(channel + (255 - channel) * amount);
  return `rgb(${mix(r)}, ${mix(g)}, ${mix(b)})`;
}

// Timetable block teacher label — up to 2 initials + last name, e.g.
// "V. Maniago" (Vernon Maniago), "M.P Gonzales" (Maria Pamela Gonzales —
// first_name alone is 2 words, middle_name is not also added on top of
// that), "C.C Miclat" (Christopher [first_name, 1 word] + C [middle_name]).
// First name contributing 2 words already fills both initial slots; a
// middle name only kicks in when first_name is a single word.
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

export default function ScheduleBlock({
  entry,
  style,
  onClick,
  isPending,
  isSaving,
  isLocked,
  onVenueEdit,
  onViewSchedule,
}) {
  const color       = colorForSubject(entry.subjects);
  const hasConflict = entry.conflict_flag;
  const teacherName = formatTeacherShortName(entry.teachers);

  function handleVenueEditClick(e) {
    e.stopPropagation();
    e.preventDefault();
    if (!onVenueEdit) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onVenueEdit(entry, rect);
  }

  function handleViewScheduleClick(e) {
    e.stopPropagation();
    e.preventDefault();
    if (!onViewSchedule) return;
    const rect = e.currentTarget.getBoundingClientRect();
    onViewSchedule(entry, rect);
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

      {/* Saving indicator — a thin indeterminate loading line along the
          block's bottom edge, shown while this exact entry's drop/
          placement is mid-autoSaveChange. Colored from the subject's own
          color rather than a fixed palette, just lightened, so it still
          reads as "this subject," only paler. */}
      {isSaving && (
        <span
          className={styles.blockSavingBar}
          style={{ backgroundColor: lightenHexColor(color.bg, 0.75) }}
          aria-hidden="true"
        >
          <span
            className={styles.blockSavingBarFill}
            style={{ backgroundColor: lightenHexColor(color.bg, 0.3) }}
          />
        </span>
      )}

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

      {/* View schedule – unlike the pencils above, stays available even on
          locked/published blocks, since viewing is read-only and harmless.
          OJT's missing venue is handled inside the popover, not here. */}
      {onViewSchedule && (
        <button
          className={styles.blockViewScheduleBtn}
          onClick={handleViewScheduleClick}
          title="View teacher or room schedule"
          tabIndex={-1}
          type="button"
        >
          <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
            <circle cx="12" cy="12" r="3"/>
          </svg>
        </button>
      )}
    </div>
  );
}
