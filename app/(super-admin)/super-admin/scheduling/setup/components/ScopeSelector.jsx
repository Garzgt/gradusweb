"use client";
import styles from "../page.module.css";

const SCOPES = [
  {
    id: "full",
    title: "Full Schedule",
    desc: "Generate schedule for all sections in the active term.",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M9 21V9" />
      </svg>
    ),
  },
  {
    id: "per_program",
    title: "By Program",
    desc: "Generate for one or more selected programs only.",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    id: "per_section",
    title: "By Section",
    desc: "Target a specific section for generation or correction.",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
];

export default function ScopeSelector({ value, onChange, disabled }) {
  return (
    <div className={styles.optionGrid}>
      {SCOPES.map((s) => (
        <button
          key={s.id}
          type="button"
          disabled={disabled}
          onClick={() => onChange(s.id)}
          className={[
            styles.optionCard,
            value === s.id ? styles.optionCardActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className={styles.optionCardHeader}>
            <span className={styles.optionCardIcon}>{s.icon}</span>
            <span className={styles.optionCardTitle}>{s.title}</span>
          </div>
          <p className={styles.optionCardDesc}>{s.desc}</p>
        </button>
      ))}
    </div>
  );
}
