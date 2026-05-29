"use client";
import styles from "../page.module.css";

export default function ScheduleFilterBar({
  programs,
  sections,
  filterProgram,
  filterYear,
  selectedSectionId,
  onFilterProgram,
  onFilterYear,
  onSelectSection,
}) {
  const filteredSections = (filterProgram && filterYear !== null)
    ? sections.filter((s) => s.programs?.code === filterProgram && s.year_level === filterYear)
    : [];

  return (
    <div className={styles.filterBar}>
      <div className={styles.filterRow}>

        {/* Department */}
        <div className={`${styles.filterSelectWrap} ${filterProgram !== "" ? styles.filterSelectActive : ""}`}>
          <select
            className={styles.filterSelect}
            value={filterProgram}
            onChange={(e) => {
              onFilterProgram(e.target.value);
              onSelectSection("");
            }}
            aria-label="Filter by department"
          >
            <option value="">Department</option>
            {programs.map((p) => (
              <option key={p.id} value={p.code}>{p.code}</option>
            ))}
          </select>
          <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
        </div>

        {/* Year Level */}
        <div className={`${styles.filterSelectWrap} ${filterYear !== null ? styles.filterSelectActive : ""}`}>
          <select
            className={styles.filterSelect}
            value={filterYear ?? ""}
            onChange={(e) => {
              onFilterYear(e.target.value ? Number(e.target.value) : null);
              onSelectSection("");
            }}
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

        {/* Section */}
        <div className={`${styles.filterSelectWrap} ${styles.filterSelectMed} ${selectedSectionId !== "" ? styles.filterSelectActive : ""}`}>
          <select
            className={styles.filterSelect}
            value={selectedSectionId}
            onChange={(e) => onSelectSection(e.target.value)}
            disabled={filteredSections.length === 0}
            aria-label="Select section"
          >
            <option value="">
              {!filterProgram || filterYear === null
                ? "Section"
                : filteredSections.length === 0
                ? "No sections found"
                : "— Section —"}
            </option>
            {filteredSections.map((s) => (
              <option key={s.id} value={s.id}>{s.section_code}</option>
            ))}
          </select>
          <span className={styles.filterSelectIcon}><ChevronDownIcon /></span>
        </div>

      </div>
    </div>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}
