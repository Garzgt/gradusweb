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
  const filteredSections = sections.filter((s) => {
    if (filterProgram && s.programs?.code !== filterProgram) return false;
    if (filterYear !== null && s.year_level !== filterYear) return false;
    return true;
  });

  return (
    <div className={styles.filterCard}>
      <div className={styles.filterCardBody}>

        {/* Department chips */}
        <div className={styles.filterGroup}>
          <span className={styles.filterLabel}>Department</span>
          <div className={styles.filterChips}>
            <button
              type="button"
              className={`${styles.filterChip} ${filterProgram === "" ? styles.filterChipActive : ""}`}
              onClick={() => { onFilterProgram(""); onSelectSection(""); }}
            >
              All
            </button>
            {programs.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`${styles.filterChip} ${filterProgram === p.code ? styles.filterChipActive : ""}`}
                onClick={() => {
                  onFilterProgram(filterProgram === p.code ? "" : p.code);
                  onSelectSection("");
                }}
              >
                {p.code}
              </button>
            ))}
          </div>
        </div>

        {/* Year level chips */}
        <div className={styles.filterGroup}>
          <span className={styles.filterLabel}>Year Level</span>
          <div className={styles.filterChips}>
            <button
              type="button"
              className={`${styles.filterChip} ${filterYear === null ? styles.filterChipActive : ""}`}
              onClick={() => { onFilterYear(null); onSelectSection(""); }}
            >
              All
            </button>
            {[1, 2, 3, 4].map((yr) => (
              <button
                key={yr}
                type="button"
                className={`${styles.filterChip} ${filterYear === yr ? styles.filterChipActive : ""}`}
                onClick={() => {
                  onFilterYear(filterYear === yr ? null : yr);
                  onSelectSection("");
                }}
              >
                Yr {yr}
              </button>
            ))}
          </div>
        </div>

        {/* Section select */}
        <div className={`${styles.filterGroup} ${styles.filterGroupFill}`}>
          <div className={styles.sectionSelectHeader}>
            <span className={styles.filterLabel}>Section</span>
            <span className={`${styles.sectionCountBadge} ${filteredSections.length === 0 ? styles.sectionCountBadgeEmpty : ""}`}>
              {filteredSections.length} found
            </span>
          </div>
          <div className={styles.subSelectWrap}>
            <select
              className={styles.subSelect}
              value={selectedSectionId}
              onChange={(e) => onSelectSection(e.target.value)}
            >
              <option value="">— Select a section to view its timetable —</option>
              {filteredSections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.section_code} · Year {s.year_level} ({s.programs?.code ?? "—"})
                </option>
              ))}
            </select>
          </div>
        </div>

      </div>
    </div>
  );
}
