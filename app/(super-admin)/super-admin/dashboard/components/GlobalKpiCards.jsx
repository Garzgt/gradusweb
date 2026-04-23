import styles from "./GlobalKpiCards.module.css";

function InboxIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="20" height="20" aria-hidden="true">
      <path d="M22 12h-6l-2 3H10l-2-3H2" />
      <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="20" height="20" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

function AlertTriangleIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="20" height="20" aria-hidden="true">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  );
}

function BarChartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="20" height="20" aria-hidden="true">
      <path d="M4 20V8M10 20V4M16 20v-7M22 20v-5" />
    </svg>
  );
}

export default function GlobalKpiCards({
  pendingLois,
  activeSections,
  unresolvedConflicts,
  gradePostingPct,
}) {
  const noTerm = pendingLois === 0 && activeSections === 0 && gradePostingPct === null;

  const cards = [
    {
      key: "loi",
      label: "Pending LOIs",
      value: noTerm ? "—" : String(pendingLois),
      sub: noTerm ? "No active term" : pendingLois === 1 ? "1 letter awaiting review" : `${pendingLois} letters awaiting review`,
      icon: <InboxIcon />,
      accent: pendingLois > 0 ? "amber" : "amberMuted",
    },
    {
      key: "sections",
      label: "Active Sections",
      value: noTerm ? "—" : String(activeSections),
      sub: noTerm ? "No active term" : `${activeSections} section${activeSections !== 1 ? "s" : ""} this term`,
      icon: <GridIcon />,
      accent: "blue",
    },
    {
      key: "conflicts",
      label: "Schedule Conflicts",
      value: noTerm ? "—" : String(unresolvedConflicts),
      sub: noTerm ? "No active term" : unresolvedConflicts === 0 ? "No conflicts detected" : `${unresolvedConflicts} unresolved`,
      icon: <AlertTriangleIcon />,
      accent: unresolvedConflicts > 0 ? "red" : "redMuted",
    },
    {
      key: "grades",
      label: "Grade Posting",
      value: gradePostingPct === null ? "—" : `${gradePostingPct}%`,
      sub: gradePostingPct === null ? "No active term" : gradePostingPct === 100 ? "All grades posted" : `${gradePostingPct}% of grades posted`,
      icon: <BarChartIcon />,
      accent: gradePostingPct === 100 ? "green" : gradePostingPct !== null ? "greenPartial" : "greenMuted",
    },
  ];

  return (
    <div className={styles.grid}>
      {cards.map((card) => (
        <div key={card.key} className={`${styles.card} ${styles[card.accent]}`}>
          <div className={styles.iconWrap}>{card.icon}</div>
          <div className={styles.body}>
            <span className={styles.label}>{card.label}</span>
            <span className={styles.value}>{card.value}</span>
            <span className={styles.sub}>{card.sub}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
