"use client";

import styles from "../page.module.css";

const SEMESTER_LABEL = { 1: "1st Sem", 2: "2nd Sem" };

const YEAR_CHIPS = [
  { value: "1", label: "1st Year" },
  { value: "2", label: "2nd Year" },
  { value: "3", label: "3rd Year" },
  { value: "4", label: "4th Year" },
];

const STATUS_CHIPS = [
  { value: "all",      label: "All" },
  { value: "active",   label: "Active" },
  { value: "inactive", label: "Inactive" },
];

export default function SectionFilterBar({ filters, setFilters, programs, terms }) {
  function setFilter(key, value) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function clearFilters() {
    setFilters({ term_id: "", program_id: "", year_level: "", status: "all" });
  }

  const hasFilters =
    filters.term_id || filters.program_id || filters.year_level || filters.status !== "all";

  return (
    <div className={styles.filterBar}>

      {/* Row 1: dynamic selects */}
      <div className={styles.sfFilterTopRow}>
        <div className={styles.sfFilterSelectWrap}>
          <TermIcon />
          <select
            className={styles.sfFilterSelect}
            value={filters.term_id}
            onChange={(e) => setFilter("term_id", e.target.value)}
            aria-label="Filter by term"
          >
            <option value="">All Terms</option>
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.school_year} — {SEMESTER_LABEL[t.semester] ?? `Sem ${t.semester}`}
                {t.is_active ? " (Active)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.sfFilterSelectWrap}>
          <ProgramIcon />
          <select
            className={styles.sfFilterSelect}
            value={filters.program_id}
            onChange={(e) => setFilter("program_id", e.target.value)}
            aria-label="Filter by program"
          >
            <option value="">All Programs</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Divider */}
      <div className={styles.sfFilterDivider} />

      {/* Row 2: chip filters */}
      <div className={styles.sfFilterChipRows}>
        <div className={styles.sfFilterChipGroup}>
          <span className={styles.sfFilterChipLabel}>Year</span>
          <div className={styles.sfFilterChips}>
            <button
              type="button"
              className={`${styles.sfFilterChip} ${!filters.year_level ? styles.sfFilterChipActive : ""}`}
              onClick={() => setFilter("year_level", "")}
            >
              All
            </button>
            {YEAR_CHIPS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`${styles.sfFilterChip} ${filters.year_level === opt.value ? styles.sfFilterChipActive : ""}`}
                onClick={() => setFilter("year_level", opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.sfFilterChipSep} aria-hidden="true" />

        <div className={styles.sfFilterChipGroup}>
          <span className={styles.sfFilterChipLabel}>Status</span>
          <div className={styles.sfFilterChips}>
            {STATUS_CHIPS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`${styles.sfFilterChip} ${filters.status === opt.value ? styles.sfFilterChipActive : ""}`}
                onClick={() => setFilter("status", opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {hasFilters && (
          <button
            type="button"
            className={styles.sfFilterClearAll}
            onClick={clearFilters}
          >
            Clear all
          </button>
        )}
      </div>
    </div>
  );
}

function TermIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function ProgramIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}
