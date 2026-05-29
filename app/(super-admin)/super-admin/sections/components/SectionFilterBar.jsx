"use client";

import styles from "../page.module.css";

export default function SectionFilterBar({ search, setSearch, filters, setFilters, programs }) {
  function setFilter(key, value) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  return (
    <div className={styles.filterBar}>
      <div className={styles.filterRow}>

        {/* Search */}
        <div className={styles.filterSearchWrap}>
          <SearchIcon />
          <input
            className={styles.filterSearchInput}
            type="text"
            placeholder="Search section code…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search sections"
          />
          {search && (
            <button
              type="button"
              className={styles.filterSearchClear}
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              <ClearIcon />
            </button>
          )}
        </div>

        {/* Year Level */}
        <div className={`${styles.filterSelectWrap} ${filters.year_level ? styles.filterSelectActive : ""}`}>
          <select
            className={styles.filterSelect}
            value={filters.year_level}
            onChange={(e) => setFilter("year_level", e.target.value)}
            aria-label="Filter by year level"
          >
            <option value="">Year</option>
            <option value="1">1st Year</option>
            <option value="2">2nd Year</option>
            <option value="3">3rd Year</option>
            <option value="4">4th Year</option>
          </select>
          <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
        </div>

        {/* Program */}
        <div className={`${styles.filterSelectWrap} ${filters.program_id ? styles.filterSelectActive : ""}`}>
          <select
            className={styles.filterSelect}
            value={filters.program_id}
            onChange={(e) => setFilter("program_id", e.target.value)}
            aria-label="Filter by program"
          >
            <option value="">Program</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>{p.code}</option>
            ))}
          </select>
          <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
        </div>

        {/* Status */}
        <div className={`${styles.filterSelectWrap} ${filters.status !== "all" ? styles.filterSelectActive : ""}`}>
          <select
            className={styles.filterSelect}
            value={filters.status}
            onChange={(e) => setFilter("status", e.target.value)}
            aria-label="Filter by status"
          >
            <option value="all">Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
        </div>

      </div>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
