"use client";
import styles from "../page.module.css";

const MODES = [
  {
    id: "full",
    title: "Full Regeneration",
    desc: "Wipe all existing draft entries and regenerate from scratch.",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="1 4 1 10 7 10" />
        <path d="M3.51 15a9 9 0 1 0 .49-3.51" />
      </svg>
    ),
  },
  {
    id: "scoped",
    title: "Scoped Run",
    desc: "Regenerate only the programs or sections in the selected scope.",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    id: "targeted",
    title: "Targeted Correction",
    desc: "Repair specific conflicts without re-scheduling other entries.",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    ),
  },
];

export default function RegenerationModeSelector({ value, onChange, disabled }) {
  return (
    <div className={styles.optionGrid}>
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          disabled={disabled}
          onClick={() => onChange(m.id)}
          className={[
            styles.optionCard,
            value === m.id ? styles.optionCardActive : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <div className={styles.optionCardHeader}>
            <span className={styles.optionCardIcon}>{m.icon}</span>
            <span className={styles.optionCardTitle}>{m.title}</span>
          </div>
          <p className={styles.optionCardDesc}>{m.desc}</p>
        </button>
      ))}
    </div>
  );
}
