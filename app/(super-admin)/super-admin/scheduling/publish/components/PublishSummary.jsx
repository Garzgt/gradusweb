"use client";
import styles from "../page.module.css";

export default function PublishSummary({ stats }) {
  if (!stats) return null;

  const tiles = [
    { value: stats.sectionCount,  label: "Sections" },
    { value: stats.entryCount,    label: "Schedule Entries" },
    { value: stats.teacherCount,  label: "Teachers Assigned" },
    { value: stats.hardConflictCount, label: "Hard Conflicts Left" },
  ];

  const canPublish  = stats.entryCount > 0 && stats.hardConflictCount === 0;
  const softOrMed   = stats.totalConflictCount - stats.hardConflictCount;

  const checks = [
    {
      ok:   stats.entryCount > 0,
      hard: false,
      text: "Schedule has been generated",
      note: stats.entryCount > 0 ? `${stats.entryCount} entr${stats.entryCount !== 1 ? "ies" : "y"}` : "No entries — run Generate first",
    },
    {
      ok:   stats.hardConflictCount === 0,
      hard: stats.hardConflictCount > 0,
      text: "No hard conflicts remaining",
      note: stats.hardConflictCount > 0
        ? `${stats.hardConflictCount} must be resolved`
        : "All clear",
    },
    {
      ok:   softOrMed === 0,
      hard: false,
      warn: softOrMed > 0,
      text: "Soft / medium conflicts",
      note: softOrMed > 0 ? `${softOrMed} remaining (safe to publish)` : "None",
    },
  ];

  return (
    <>
      <div className={styles.statsGrid}>
        {tiles.map((t) => (
          <div key={t.label} className={styles.statTile}>
            <span className={styles.statTileValue}>{t.value}</span>
            <span className={styles.statTileLabel}>{t.label}</span>
          </div>
        ))}
      </div>

      <div className={styles.readinessCard}>
        <div className={styles.readinessTitle}>Pre-publish checklist</div>
        {checks.map((c) => (
          <div key={c.text} className={styles.readinessItem}>
            <span className={`${styles.readinessIcon} ${
              c.hard ? styles.readinessIconBlock :
              c.warn ? styles.readinessIconWarn  :
                       styles.readinessIconOk
            }`}>
              {c.hard ? (
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              ) : c.warn ? (
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              ) : (
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
              )}
            </span>
            {c.text}
            <span className={`${styles.readinessNote} ${
              c.hard ? styles.readinessNoteBlock :
              c.warn ? styles.readinessNoteWarn  : ""
            }`}>
              {c.note}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
