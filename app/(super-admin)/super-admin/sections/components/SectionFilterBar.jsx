"use client";

import styles from "../page.module.css";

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

export default function SectionFilterBar({ filters, setFilters, programs }) {
  function setFilter(key, value) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function clearFilters() {
    setFilters({ program_id: "", year_level: "", status: "all" });
  }

  const hasFilters = filters.program_id || filters.year_level || filters.status !== "all";

  return (
    <div className={styles.filterBar}>
      <div className={styles.sfFilterChipRows}>

        {/* ── Year ── */}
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
                onClick={() => setFilter("year_level", filters.year_level === opt.value ? "" : opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.sfFilterChipSep} aria-hidden="true" />

        {/* ── Department ── */}
        <div className={styles.sfFilterChipGroup}>
          <span className={styles.sfFilterChipLabel}>Dept</span>
          <div className={styles.sfFilterChips}>
            {programs.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`${styles.sfFilterChip} ${filters.program_id === p.id ? styles.sfFilterChipActive : ""}`}
                onClick={() => setFilter("program_id", filters.program_id === p.id ? "" : p.id)}
              >
                {p.code}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.sfFilterChipSep} aria-hidden="true" />

        {/* ── Status ── */}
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
