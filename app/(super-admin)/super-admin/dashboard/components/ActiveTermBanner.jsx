import styles from "./ActiveTermBanner.module.css";

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="20" height="20" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 10h18" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="14" height="14" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
  );
}

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="14" height="14" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

function CheckCircleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="14" height="14" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12l3 3 5-5" />
    </svg>
  );
}

function formatDate(dateStr) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ActiveTermBanner({ activeTerm }) {
  if (!activeTerm) {
    return (
      <div className={`${styles.banner} ${styles.inactive}`}>
        <div className={styles.left}>
          <span className={styles.iconWrap}>
            <CalendarIcon />
          </span>
          <div className={styles.body}>
            <span className={styles.label}>Academic Term</span>
            <span className={styles.value}>No active term configured</span>
          </div>
        </div>
        <div className={styles.right}>
          <span className={`${styles.statusBadge} ${styles.badgeInactive}`}>
            <AlertIcon />
            Inactive
          </span>
          <span className={styles.hint}>Go to Academic Terms to activate a term.</span>
        </div>
      </div>
    );
  }

  const startFmt = formatDate(activeTerm.start_date);
  const endFmt = formatDate(activeTerm.end_date);
  const dateRange = startFmt && endFmt ? `${startFmt} – ${endFmt}` : null;

  return (
    <div className={`${styles.banner} ${activeTerm.is_locked ? styles.locked : styles.active}`}>
      <div className={styles.left}>
        <span className={styles.iconWrap}>
          <CalendarIcon />
        </span>
        <div className={styles.body}>
          <span className={styles.label}>Active Academic Term</span>
          <span className={styles.value}>
            {activeTerm.school_year} — {activeTerm.semesterLabel}
          </span>
          {dateRange && <span className={styles.dates}>{dateRange}</span>}
        </div>
      </div>
      <div className={styles.right}>
        {activeTerm.is_locked ? (
          <span className={`${styles.statusBadge} ${styles.badgeLocked}`}>
            <LockIcon />
            Locked
          </span>
        ) : (
          <span className={`${styles.statusBadge} ${styles.badgeActive}`}>
            <CheckCircleIcon />
            Active
          </span>
        )}
      </div>
    </div>
  );
}
