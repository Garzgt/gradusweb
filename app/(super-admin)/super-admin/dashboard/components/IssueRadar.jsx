import styles from "./IssueRadar.module.css";

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" width="12" height="12" aria-hidden="true">
      <path d="M3 8l3.5 3.5L13 4" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12" aria-hidden="true">
      <path d="M8 6v3M8 11h.01" />
      <path d="M6.8 2.5L1 13h14L9.2 2.5a1.4 1.4 0 0 0-2.4 0z" />
    </svg>
  );
}

export default function IssueRadar({
  activeTerm,
  unresolvedConflicts,
  pendingLois,
  pendingIrregularPlans,
  hasPublishedSchedule,
}) {
  const checks = [
    {
      label: "Active term",
      status: activeTerm ? "ok" : "warn",
      detail: activeTerm
        ? `${activeTerm.school_year} — ${activeTerm.semesterLabel}`
        : "No term is currently active",
    },
    {
      label: "Schedule conflicts",
      status: unresolvedConflicts > 0 ? "warn" : "ok",
      detail:
        unresolvedConflicts > 0
          ? `${unresolvedConflicts} unresolved conflict${unresolvedConflicts !== 1 ? "s" : ""}`
          : "No conflicts detected",
    },
    {
      label: "Published schedule",
      status: hasPublishedSchedule ? "ok" : "warn",
      detail: hasPublishedSchedule
        ? "Schedule is published"
        : "No schedule published for active term",
    },
    {
      label: "LOI backlog",
      status: pendingLois > 0 ? "warn" : "ok",
      detail:
        pendingLois > 0
          ? `${pendingLois} pending LOI${pendingLois !== 1 ? "s" : ""} awaiting review`
          : "No pending escalations",
    },
    {
      label: "Irregular plan queue",
      status: pendingIrregularPlans > 0 ? "warn" : "ok",
      detail:
        pendingIrregularPlans > 0
          ? `${pendingIrregularPlans} plan${pendingIrregularPlans !== 1 ? "s" : ""} awaiting review`
          : "No pending escalations",
    },
    {
      label: "Term lock status",
      status: activeTerm?.is_locked ? "warn" : "ok",
      detail: activeTerm?.is_locked
        ? "Term is locked — grade changes restricted"
        : activeTerm
        ? "Term is open for updates"
        : "No active term",
    },
  ];

  return (
    <div className={styles.card}>
      <h2 className={styles.heading}>System Health</h2>
      <ul className={styles.list}>
        {checks.map((item) => (
          <li key={item.label} className={styles.item}>
            <span className={`${styles.dot} ${styles[item.status]}`}>
              {item.status === "ok" ? <CheckIcon /> : <WarnIcon />}
            </span>
            <span className={styles.itemBody}>
              <span className={styles.itemLabel}>{item.label}</span>
              <span className={styles.itemDetail}>{item.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
