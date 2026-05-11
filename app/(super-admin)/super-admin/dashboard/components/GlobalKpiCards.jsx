import styles from "./GlobalKpiCards.module.css";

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
  activeSections,
  unresolvedConflicts,
  gradePostingPct,
  hasActiveTerm,
}) {
  const cards = [
    {
      key: "sections",
      label: "Active Sections",
      value: hasActiveTerm ? String(activeSections) : "—",
      sub: hasActiveTerm
        ? `${activeSections} section${activeSections !== 1 ? "s" : ""} this term`
        : "No active term",
      icon: <GridIcon />,
      accent: "blue",
    },
    {
      key: "conflicts",
      label: "Schedule Conflicts",
      value: hasActiveTerm ? String(unresolvedConflicts) : "—",
      sub: hasActiveTerm
        ? unresolvedConflicts === 0
          ? "No conflicts detected"
          : `${unresolvedConflicts} unresolved`
        : "No active term",
      icon: <AlertTriangleIcon />,
      accent: unresolvedConflicts > 0 ? "red" : "redMuted",
    },
    {
      key: "grades",
      label: "Grade Posting",
      value: !hasActiveTerm || gradePostingPct === null ? "—" : `${gradePostingPct}%`,
      sub: !hasActiveTerm
        ? "No active term"
        : gradePostingPct === null
        ? "No grades recorded yet"
        : gradePostingPct === 100
        ? "All grades posted"
        : `${gradePostingPct}% of grades posted`,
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
