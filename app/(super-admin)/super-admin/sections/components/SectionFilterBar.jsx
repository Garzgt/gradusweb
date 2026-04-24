"use client";

import styles from "../page.module.css";

const SEMESTER_LABEL = { 1: "1st Sem", 2: "2nd Sem", 3: "Summer" };
const YEAR_LEVEL_LABEL = {
  1: "1st Year", 2: "2nd Year", 3: "3rd Year",
  4: "4th Year", 5: "5th Year", 6: "6th Year",
};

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
      <select
        className={styles.filterSelect}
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

      <select
        className={styles.filterSelect}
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

      <select
        className={styles.filterSelect}
        value={filters.year_level}
        onChange={(e) => setFilter("year_level", e.target.value)}
        aria-label="Filter by year level"
      >
        <option value="">All Year Levels</option>
        {[1, 2, 3, 4, 5, 6].map((y) => (
          <option key={y} value={y}>
            {YEAR_LEVEL_LABEL[y]}
          </option>
        ))}
      </select>

      <select
        className={styles.filterSelect}
        value={filters.status}
        onChange={(e) => setFilter("status", e.target.value)}
        aria-label="Filter by status"
      >
        <option value="all">All Status</option>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </select>

      {hasFilters && (
        <button className={styles.filterClear} onClick={clearFilters}>
          Clear filters
        </button>
      )}
    </div>
  );
}
