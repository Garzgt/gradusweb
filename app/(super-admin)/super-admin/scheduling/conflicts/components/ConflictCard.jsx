"use client";
import styles from "../page.module.css";
import ConflictTypeTag from "./ConflictTypeTag";

const DAY_LABELS = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat" };

const SEVERITY_META = {
  1: { label: "Critical", cls: styles.severityBadgeHard },
  2: { label: "Hard",     cls: styles.severityBadgeHard },
  3: { label: "Medium",   cls: styles.severityBadgeMedium },
  4: { label: "Low",      cls: styles.severityBadgeSoft },
  5: { label: "Info",     cls: styles.severityBadgeSoft },
};

function formatTime(t) {
  if (!t) return "";
  const [h, m] = t.split(":");
  const hour = parseInt(h, 10);
  const ampm = hour >= 12 ? "PM" : "AM";
  const display = hour % 12 || 12;
  return `${display}:${m} ${ampm}`;
}

export default function ConflictCard({ conflict, isResolving, onResolve }) {
  const sev  = SEVERITY_META[conflict.severity] ?? SEVERITY_META[3];
  const entry = conflict.schedule_entries;

  return (
    <div className={styles.conflictCard}>
      <div className={styles.conflictCardTop}>
        <div className={styles.conflictCardMeta}>
          <ConflictTypeTag type={conflict.conflict_type} />
          <span className={`${styles.severityBadge} ${sev.cls}`}>
            {sev.label}
          </span>
        </div>
        <button
          type="button"
          className={styles.resolveBtn}
          onClick={() => onResolve(conflict.id)}
          disabled={isResolving}
        >
          {isResolving ? (
            <span className={styles.resolveBtnSpinner} />
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12"/>
            </svg>
          )}
          {isResolving ? "Resolving…" : "Mark Resolved"}
        </button>
      </div>

      <p className={styles.conflictCardDesc}>{conflict.description}</p>

      {entry && (
        <div className={styles.conflictCardEntry}>
          {entry.subjects?.subject_code && (
            <span className={styles.conflictCardEntryChip}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
              {entry.subjects.subject_code} · {entry.subjects.title}
            </span>
          )}
          {entry.teachers?.last_name && (
            <span className={styles.conflictCardEntryChip}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              {entry.teachers.last_name}
            </span>
          )}
          {entry.venues?.name && (
            <span className={styles.conflictCardEntryChip}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>
              {entry.venues.name}
            </span>
          )}
          {entry.day_of_week && entry.start_time && (
            <span className={styles.conflictCardEntryChip}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              {DAY_LABELS[entry.day_of_week]} {formatTime(entry.start_time)}–{formatTime(entry.end_time)}
            </span>
          )}
          {entry.sections?.section_code && (
            <span className={styles.conflictCardEntryChip}>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              {entry.sections.section_code}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
